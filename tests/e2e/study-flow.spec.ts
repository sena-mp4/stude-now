import { expect, test } from "@playwright/test";

const MINIMAL_PDF_BUFFER = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 300 144]/Parent 2 0 R/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length 56>>stream\nBT /F1 12 Tf 20 80 Td (Piaget acomodacao e assimilacao) Tj ET\nendstream\nendobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000347 00000 n \ntrailer<</Size 6/Root 1 0 R>>\nstartxref\n415\n%%EOF\n",
  "utf8",
);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

test.describe("Fluxo stude.now MVP, agregador Estudar e planos Pix", () => {
  test("marca stude.now em /, /estudar, /conta, title e manifest.webmanifest sem Rascunho", async ({
    page,
  }) => {
    const manifestRes = await page.request.get("/manifest.webmanifest");
    expect(manifestRes.ok()).toBe(true);
    const manifest = (await manifestRes.json()) as { name?: string; short_name?: string };
    expect(manifest.name).toBe("stude.now");
    expect(manifest.short_name).toBe("stude.now");
    expect(JSON.stringify(manifest)).not.toMatch(/rascunho/i);

    for (const route of ["/", "/estudar", "/conta"]) {
      await page.goto(route);
      await dismissOnboardingIfPresent(page);

      const title = await page.title();
      expect(title).toContain("stude.now");
      expect(title).not.toMatch(/rascunho/i);

      await expect(page.getByText("stude.now").first()).toBeVisible();
      const bodyText = await page.locator("body").innerText();
      expect(bodyText).not.toMatch(/rascunho/i);
    }
  });

  test("onboarding -> Inicio abre direto na CaptureBox sem cards de area nem aba raciocinio -> material pendente -> Estudar", async ({
    page,
  }) => {
    await page.goto("/");

    const modal = page.getByTestId("onboarding-modal");
    await expect(modal).toBeVisible();
    await page.getByTestId("onboarding-next").click();
    await page.getByTestId("onboarding-next").click();
    await page.getByTestId("onboarding-next").click();
    await expect(modal).toBeHidden();

    // CaptureBox tabs visible directly on Home
    await expect(page.getByRole("tab", { name: "Nota" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "PDF" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Foto" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Áudio" })).toBeVisible();

    // Zero colored area cards and zero "raciocinio" tabs
    await expect(page.locator("[data-testid^='area-btn-']")).toHaveCount(0);
    await expect(page.getByRole("tab", { name: /raciocínio/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^(Psicologia|Ciências Sociais|Humanas|Exatas)$/i })).toHaveCount(0);

    await expect(
      page.getByText("Não envie dados pessoais reais de pacientes ou terceiros."),
    ).toBeVisible();

    // Submit note -> demo mode saves pending material + links to /estudar
    await page
      .getByPlaceholder(/Cole seu resumo/i)
      .fill("Na teoria de Piaget, a acomodação modifica esquemas diante de dados novos.");
    await page.getByRole("button", { name: "Criar questões" }).click();

    await expect(page.getByTestId("capture-status")).toContainText(/Material salvo localmente/i, {
      timeout: 10000,
    });
    await expect(page.getByTestId("home-pending-card")).toBeVisible();

    await page.getByTestId("home-go-estudar").click();
    await expect(page).toHaveURL(/\/estudar/);
    await expect(page.getByTestId("materials-aggregate")).toContainText(/Nota:/);
  });

  test("Estudar permite praticar com teclado, FSRS, reload e modo offline", async ({
    page,
    context,
  }) => {
    await page.goto("/estudar");
    await dismissOnboardingIfPresent(page);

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

    for (const url of ["/", "/estudar", "/estudar?praticar=1", "/conta"]) {
      await page.goto(url);
      await page.waitForLoadState("domcontentloaded");
      await dismissOnboardingIfPresent(page);

      const metrics = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
        const buttons = Array.from(
          document.querySelectorAll("button, header a[href], nav a[href], main a[href]"),
        );
        const tooSmall = buttons
          .map((el) => {
            const rect = el.getBoundingClientRect();
            return {
              text: (el.textContent || "").trim().slice(0, 30),
              height: Math.round(rect.height),
              width: Math.round(rect.width),
            };
          })
          .filter((b) => b.width > 0 && b.height > 0 && b.height < 44);
        return { overflow, tooSmall };
      });

      expect(metrics.overflow).toBe(false);
      expect(metrics.tooSmall).toEqual([]);
    }
  });

  test("alternancia claro/escuro e renderizacao KaTeX em /estudar", async ({ page }) => {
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

  test("Home aceita upload de PDF em modo demo sem erro", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");
    await dismissOnboardingIfPresent(page);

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

  test("navegacao com 3 abas e Conta com 5 planos ativos crescentes via Pix + exclusao expansivel", async ({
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
    await expect(page.getByTestId("materials-aggregate")).toBeVisible();

    await bottomNav.getByRole("link", { name: "Conta" }).click();
    await expect(page).toHaveURL(/\/conta/);
    await expect(page.getByRole("button", { name: "Outro truque" })).toBeVisible();
    await expect(page.getByText(/Trial Reverso|Bloco II/i)).toHaveCount(0);

    // 5 plans active with "Assinar via Pix" ordered cheapest -> most expensive
    const pixButtons = page.locator("[data-testid^='plan-pix-']");
    await expect(pixButtons).toHaveCount(5);
    for (const btn of await pixButtons.all()) {
      await expect(btn).toBeEnabled();
      await expect(btn).toContainText("Assinar via Pix");
    }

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

    // Clicking Pix button calls /api/checkout/pix and surfaces status cleanly when unauthenticated/unconfigured
    await page.getByTestId("plan-pix-boost").click();
    await expect(page.getByTestId("checkout-status")).toBeVisible({ timeout: 5000 });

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
    await page.goto("/estudar?praticar=1");
    await dismissOnboardingIfPresent(page);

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
    await expect(page.locator("aside").getByText("1 dia")).toBeVisible();
  });

  test("onda 1 entrega QuizSession no Inicio, onda 2 nao reseta selecao, UUIDs salvos e agregador em /estudar + contraste escuro >= 4.5:1", async ({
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

    await page.goto("/");
    await dismissOnboardingIfPresent(page);

    // Submit note on Home -> Wave 1 opens QuizSession directly
    await page
      .getByPlaceholder(/Cole seu resumo/i)
      .fill("Na teoria de Piaget, a acomodação modifica esquemas diante de dados novos.");
    await page.getByRole("button", { name: "Criar questões" }).click();

    await expect(page.getByTestId("question-stem")).toContainText("onda 1", { timeout: 5000 });
    await page.getByTestId("option-1").click();
    await expect(page.getByTestId("option-1")).toHaveAttribute("aria-pressed", "true");

    // Wait for Wave 2 -> active selection and stem remain intact
    await page.waitForTimeout(550);
    await expect(page.getByTestId("question-stem")).toContainText("onda 1");
    await expect(page.getByTestId("option-1")).toHaveAttribute("aria-pressed", "true");

    // LocalMaterial and StoredQuestion IDs must be valid UUIDs
    const stored = await page.evaluate(() => {
      const raw = localStorage.getItem("caderno:v1");
      return raw ? JSON.parse(raw) : null;
    });
    expect(stored.materials.length).toBeGreaterThanOrEqual(1);
    expect(stored.materials[0].id).toMatch(UUID_RE);
    expect(stored.questions.length).toBe(2);
    for (const q of stored.questions) {
      expect(q.id).toMatch(UUID_RE);
      expect(q.materialId).toBe(stored.materials[0].id);
    }

    // Navigate to /estudar -> material + 2 questions aggregated
    await page.goto("/estudar");
    await expect(page.getByTestId(`material-card-${stored.materials[0].id}`)).toBeVisible();
    await expect(page.getByTestId(`respond-material-${stored.materials[0].id}`)).toContainText(
      "Responder lote (2)",
    );

    // Switch to dark mode and verify primary emerald button contrast >= 4.5:1
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await expect
      .poll(async () =>
        page.getByTestId("start-quiz-btn").evaluate((el) => {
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
        }),
      )
      .toBeGreaterThanOrEqual(4.5);
  });
});
