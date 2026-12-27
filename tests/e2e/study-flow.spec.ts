import { expect, test } from "@playwright/test";

const MINIMAL_PDF_BUFFER = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 300 144]/Parent 2 0 R/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length 56>>stream\nBT /F1 12 Tf 20 80 Td (Piaget acomodacao e assimilacao) Tj ET\nendstream\nendobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000347 00000 n \ntrailer<</Size 6/Root 1 0 R>>\nstartxref\n415\n%%EOF\n",
  "utf8",
);

async function dismissOnboardingIfPresent(page: import("@playwright/test").Page) {
  const modal = page.getByTestId("onboarding-modal");
  const appeared = await modal
    .waitFor({ state: "visible", timeout: 4000 })
    .then(() => true)
    .catch(() => false);
  if (appeared) {
    await modal.getByRole("button", { name: "Pular" }).click();
    await expect(modal).toBeHidden();
  }
}

test.describe("Fluxo redesenhado Rascunho e degradacao local", () => {
  test("onboarding -> capa temas -> Psicologia abre em Material -> responder com teclado -> FSRS -> reload e offline", async ({
    page,
    context,
  }) => {
    await page.goto("/");

    // Onboarding appears on first visit and explains the app cleanly
    const modal = page.getByTestId("onboarding-modal");
    await expect(modal).toBeVisible();
    await page.getByTestId("onboarding-next").click();
    await page.getByTestId("onboarding-next").click();
    await page.getByTestId("onboarding-next").click();
    await expect(modal).toBeHidden();

    // Broad themes visible on Home without giant filler heading
    await expect(page.getByTestId("area-btn-psicologia")).toBeVisible();
    await expect(page.getByTestId("area-btn-ciencias-sociais")).toContainText(
      "Ciências Sociais Humanizadas",
    );

    await page.getByTestId("area-btn-psicologia").click();
    await expect(page).toHaveURL(/\/estudar\?area=psicologia/);

    // Opens directly on Material view with subtle privacy line
    await expect(
      page.getByText("Não bote seus dados pessoais reais de pacientes."),
    ).toBeVisible();

    // Enter quiz mode
    await page.getByTestId("start-quiz-btn").click();
    await expect(page.getByTestId("question-stem")).toBeVisible({ timeout: 5000 });

    await page.keyboard.press("2");
    await page.keyboard.press("Enter");

    await expect(page.getByTestId("answer-feedback")).toBeVisible();
    await expect(page.getByTestId("source-excerpt")).toBeVisible();
    await expect(page.getByTestId("fsrs-buttons")).toBeVisible();
    await expect(page.getByTestId("fsrs-bom")).toBeEnabled({ timeout: 5000 });

    await expect(page.getByTestId("login-prompt")).toBeVisible();
    await expect(
      page.getByTestId("login-prompt").getByText(/Entrar com Google|modo demonstração/i),
    ).toBeVisible();

    await page.getByTestId("fsrs-bom").click();
    await expect(page.getByText(/2 de 5 questões/)).toBeVisible();

    await page.reload();
    const saved = await page.evaluate(() => localStorage.getItem("caderno:v1"));
    expect(saved).toBeTruthy();
    expect(saved).toContain("demo-psi-1");

    await context.setOffline(true);
    await page.getByTestId("start-quiz-btn").click();
    await page.getByTestId("option-0").click();
    await page.getByTestId("confirm-answer").click();
    await expect(page.getByTestId("answer-feedback")).toBeVisible();
  });

  test("mobile 390x844 sem rolagem horizontal e com alvos >= 44px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    for (const url of ["/", "/estudar?area=psicologia", "/estudar?area=psicologia&praticar=1", "/conta"]) {
      await page.goto(url);
      await page.waitForLoadState("domcontentloaded");
      await dismissOnboardingIfPresent(page);

      const metrics = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
        const buttons = Array.from(document.querySelectorAll("button, [data-testid^='area-btn-']"));
        const tooSmall = buttons
          .map((el) => ({
            text: (el.textContent || "").trim().slice(0, 30),
            height: Math.round(el.getBoundingClientRect().height),
          }))
          .filter((b) => b.height > 0 && b.height < 44);
        return { overflow, tooSmall };
      });

      expect(metrics.overflow).toBe(false);
      expect(metrics.tooSmall).toEqual([]);
    }
  });

  test("alternancia claro/escuro e renderizacao KaTeX em Exatas", async ({ page }) => {
    await page.goto("/estudar?area=exatas&praticar=1");
    await dismissOnboardingIfPresent(page);
    await expect(page.getByTestId("question-stem")).toBeVisible();
    await expect(page.locator(".katex").first()).toBeVisible();

    const toggle = page.getByRole("button", { name: /Ativar modo/i });
    const before = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    await toggle.click();
    const after = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    expect(after).not.toBe(before);
    expect(["light", "dark"]).toContain(after);
  });

  test("estudar aceita nota curta e upload de PDF em modo demo sem erro", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/estudar");
    await dismissOnboardingIfPresent(page);
    await expect(
      page.getByText("Não bote seus dados pessoais reais de pacientes."),
    ).toBeVisible();

    await page
      .getByPlaceholder(/Cole seu resumo/i)
      .fill("Na teoria de Piaget, a acomodação modifica esquemas diante de dados novos.");
    await page.getByRole("button", { name: "Criar questões" }).click();
    await expect(page.getByTestId("capture-status")).toContainText(/Material salvo localmente/i, {
      timeout: 10000,
    });

    await page.getByRole("tab", { name: "PDF" }).click();
    const fileInput = page.locator('input[type="file"][accept="application/pdf"]');
    await fileInput.setInputFiles({
      name: "exemplo-piaget.pdf",
      mimeType: "application/pdf",
      buffer: MINIMAL_PDF_BUFFER,
    });

    await expect(page.getByTestId("capture-status")).toContainText(
      /Material salvo localmente|Não foi possível ler|PDF escaneado/i,
      { timeout: 15000 },
    );
    expect(pageErrors).toEqual([]);
  });

  test("navegacao com exatamente 3 abas e conta com planos crescentes + exclusao expansivel", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await dismissOnboardingIfPresent(page);

    const bottomNav = page.getByRole("navigation", { name: "Navegação inferior" });
    await expect(bottomNav).toBeVisible();
    await expect(bottomNav.getByRole("link")).toHaveCount(3);

    await bottomNav.getByRole("link", { name: "Estudar" }).click();
    await expect(page).toHaveURL(/\/estudar/);
    await expect(page.getByTestId("mode-material")).toBeVisible();

    await bottomNav.getByRole("link", { name: "Conta" }).click();
    await expect(page).toHaveURL(/\/conta/);
    await expect(page.getByRole("button", { name: "Outro truque" })).toBeVisible();
    await expect(page.getByText(/Trial Reverso|Bloco II/i)).toHaveCount(0);

    // Plans ordered cheapest to most expensive
    const priceTexts = await page
      .locator("section", { hasText: "Planos" })
      .locator("p.font-serif")
      .allTextContents();
    expect(priceTexts).toEqual([
      "R$ 14,90",
      "R$ 24,90",
      "R$ 69,90",
      "R$ 99,00",
      "R$ 119,90",
    ]);

    // Privacy explanation appears only after clicking "Exclua sua conta"
    await expect(page.getByText("Privacidade e exclusão (LGPD)")).toBeHidden();
    await page.getByRole("button", { name: "Exclua sua conta" }).click();
    await expect(page.getByText("Privacidade e exclusão (LGPD)")).toBeVisible();

    // Desktop sidebar also has exactly 3 tabs
    await page.setViewportSize({ width: 1280, height: 800 });
    const sidebarNav = page.getByRole("navigation", { name: "Navegação principal" });
    await expect(sidebarNav).toBeVisible();
    await expect(sidebarNav.getByRole("link")).toHaveCount(3);
  });

  test("lote completo de 5 questoes fecha pista entre questoes, exibe nota e atualiza sequencia ao vivo", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/estudar?area=psicologia&praticar=1");
    await dismissOnboardingIfPresent(page);

    // Open hint on Q1 and verify it collapses automatically on Q2
    await page.getByRole("button", { name: "Ver pista" }).click();
    await expect(page.getByRole("button", { name: "Esconder pista" })).toBeVisible();

    for (let i = 0; i < 5; i++) {
      if (i === 1) {
        await expect(page.getByRole("button", { name: "Ver pista" })).toBeVisible();
      }
      await page.getByTestId("option-0").click();
      await page.getByTestId("confirm-answer").click();
      await expect(page.getByTestId("fsrs-bom")).toBeEnabled({ timeout: 5000 });
      await page.getByTestId("fsrs-bom").click();
    }

    await expect(page.getByTestId("batch-complete")).toBeVisible();
    await expect(page.getByTestId("batch-grade")).toHaveText(/^\d+,\d$/);

    // Sidebar StreakBadge updates live in the same tab without reload
    await expect(page.locator("aside").getByText("1 dia")).toBeVisible();
  });

  test("onda 2 em segundo plano nao reseta questao ativa e contraste escuro >= 4.5:1", async ({
    page,
  }) => {
    await page.route("**/api/generate", async (route) => {
      const body = route.request().postDataJSON() as { wave?: number };
      if (body.wave === 1) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            mode: "live",
            questions: [
              {
                title_tag: "Onda 1",
                stem: "Pergunta gerada na onda 1 sobre Piaget?",
                hint: "Pense em esquemas.",
                options: ["Op A", "Op B", "Op C", "Op D", "Op E"],
                correct_index: 1,
                explanation: "Acomodação altera esquemas.",
                source_excerpt: "acomodação modifica esquemas",
                has_latex: false,
              },
            ],
          }),
        });
        return;
      }

      // Delay wave 2 so user is already selecting an answer on wave 1
      await new Promise((r) => setTimeout(r, 350));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          mode: "live",
          questions: [
            {
              title_tag: "Onda 2",
              stem: "Pergunta gerada na onda 2 sobre Vygotsky?",
              hint: "Zona proximal.",
              options: ["V1", "V2", "V3", "V4", "V5"],
              correct_index: 0,
              explanation: "ZDP mede mediação.",
              source_excerpt: "zona de desenvolvimento",
              has_latex: false,
            },
          ],
        }),
      });
    });

    await page.goto("/estudar?area=psicologia");
    await dismissOnboardingIfPresent(page);

    // Switch to dark mode and verify primary emerald button contrast >= 4.5:1
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    const contrast = await page.getByTestId("start-quiz-btn").evaluate((el) => {
      const style = getComputedStyle(el);
      const parseRgb = (s: string) => {
        const m = s.match(/\d+/g);
        return m ? m.slice(0, 3).map(Number) : [0, 0, 0];
      };
      const lum = ([r, g, b]: number[]) => {
        const toLin = (c: number) => {
          const v = c / 255;
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
      };
      const l1 = lum(parseRgb(style.color));
      const l2 = lum(parseRgb(style.backgroundColor));
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);

    // Submit note -> wave 1 opens quiz -> select option -> wait past wave 2 -> still on wave 1 with selection preserved
    await page
      .getByPlaceholder(/Cole seu resumo/i)
      .fill("Na teoria de Piaget, a acomodação modifica esquemas diante de dados novos.");
    await page.getByRole("button", { name: "Criar questões" }).click();

    await expect(page.getByTestId("question-stem")).toContainText("onda 1", { timeout: 5000 });
    await page.getByTestId("option-1").click();
    await expect(page.getByTestId("option-1")).toHaveAttribute("aria-pressed", "true");

    // Wait for wave 2 to land and assert active question + selection were NOT reset
    await page.waitForTimeout(550);
    await expect(page.getByTestId("question-stem")).toContainText("onda 1");
    await expect(page.getByTestId("option-1")).toHaveAttribute("aria-pressed", "true");
  });
});
