import { expect, test } from "@playwright/test";

const MINIMAL_PDF_BUFFER = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 300 144]/Parent 2 0 R/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length 56>>stream\nBT /F1 12 Tf 20 80 Td (Piaget acomodacao e assimilacao) Tj ET\nendstream\nendobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000347 00000 n \ntrailer<</Size 6/Root 1 0 R>>\nstartxref\n415\n%%EOF\n",
  "utf8",
);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function mockTurnstile(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    const callbacks = new Map<string, (token: string) => void>();
    (window as unknown as Record<string, unknown>).turnstile = {
      render(
        _container: HTMLElement,
        opts: { execution?: string; callback?: (token: string) => void },
      ) {
        const id = `mock-widget-${callbacks.size + 1}`;
        if (opts.callback) callbacks.set(id, opts.callback);
        if (opts.execution !== "execute" && opts.callback) {
          const cb = opts.callback;
          window.setTimeout(() => cb("mock-turnstile-token"), 10);
        }
        return id;
      },
      execute(id: string) {
        const cb = callbacks.get(id);
        if (cb) window.setTimeout(() => cb("mock-turnstile-token"), 10);
      },
      reset(id: string) {
        const cb = callbacks.get(id);
        if (cb) window.setTimeout(() => cb("mock-turnstile-token"), 10);
      },
      remove(id: string) {
        callbacks.delete(id);
      },
    };
  });
}

async function dismissOnboardingIfPresent(page: import("@playwright/test").Page) {
  const alreadyOnboarded = await page
    .evaluate(() => localStorage.getItem("studenow:onboarded:v1") === "1")
    .catch(() => false);
  const modal = page.getByTestId("onboarding-modal");
  const appeared = await modal
    .waitFor({ state: "visible", timeout: alreadyOnboarded ? 300 : 4000 })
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
    await mockTurnstile(page);
    await page.route("**/api/generate", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ mode: "demo", questions: [] }),
      });
    });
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

    await page.reload({ waitUntil: "networkidle" });
    const saved = await page.evaluate(() => localStorage.getItem("caderno:v1"));
    expect(saved).toBeTruthy();
    expect(saved).toContain("demo-psi-1");

    await expect(page.getByTestId("start-quiz-btn")).toBeEnabled();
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
    await page.addInitScript(() => {
      localStorage.setItem("studenow:onboarded:v1", "1");
    });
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
    await mockTurnstile(page);
    await page.route("**/api/generate", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ mode: "demo", questions: [] }),
      });
    });
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await mockTurnstile(page);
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
    await mockTurnstile(page);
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
      "R$ 34,90",
      "R$ 89,90",
      "R$ 99,00",
      "R$ 149,90",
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
    await expect(page.locator("aside").getByText("1d")).toBeVisible();
  });

  test("onda 1 entrega QuizSession no Inicio, onda 2 nao reseta selecao, UUIDs salvos e agregador em /estudar + contraste escuro >= 4.5:1", async ({
    page,
  }) => {
    await mockTurnstile(page);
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

    await mockTurnstile(page);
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

test.describe("M4 Overhaul: IP compliance, responsiveness, 10-language i18n, global checkout & Duolingo gamification", () => {
  test("zero Duolingo IP/trademarks, original SVG mascot, and ascending BRL + USD plans with Pix & Global buttons", async ({
    page,
  }) => {
    for (const route of ["/", "/estudar", "/conta"]) {
      await page.goto(route);
      await dismissOnboardingIfPresent(page);

      const audit = await page.evaluate(() => {
        const bodyText = document.body.innerText || "";
        const htmlText = document.documentElement.innerHTML || "";
        const cssTexts: string[] = [];
        for (const sheet of Array.from(document.styleSheets)) {
          try {
            for (const rule of Array.from(sheet.cssRules)) {
              cssTexts.push(rule.cssText);
            }
          } catch {
            // cross-origin stylesheet if any
          }
        }
        const combinedStyles = cssTexts.join("\n");
        const svgs = Array.from(document.querySelectorAll("svg"));
        const svgMarkup = svgs.map((s) => s.outerHTML).join("\n");

        return {
          bodyText,
          htmlText,
          combinedStyles,
          svgCount: svgs.length,
          svgMarkup,
          computedBodyFont: getComputedStyle(document.body).fontFamily,
        };
      });

      const forbiddenPattern = /\b(Duolingo|Lingots|Super Duolingo|Duolingo Max|Feather Bold)\b|rascunho|Trial Reverso|Bloco II/i;
      expect(audit.bodyText).not.toMatch(forbiddenPattern);
      expect(audit.combinedStyles).not.toMatch(/Feather\s*Bold|Duolingo/i);
      expect(audit.computedBodyFont).not.toMatch(/Feather/i);
      expect(audit.svgCount).toBeGreaterThan(0);
      expect(audit.svgMarkup).not.toMatch(/\b(owl|duo|beak|feathers?|bird)\b/i);
    }

    // Verify /conta plan order & both Pix + Global buttons in pt-BR and en
    await page.goto("/conta");
    await dismissOnboardingIfPresent(page);

    const expectedPlanIds = ["boost", "mensal", "semestral", "turma", "anual"];
    const cardIds = await page
      .locator("[data-testid^='plan-card-']")
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute("data-testid")?.replace("plan-card-", "")),
      );
    expect(cardIds).toEqual(expectedPlanIds);

    const brlPrices = await page
      .locator("[data-testid^='plan-card-'] p.font-serif")
      .allTextContents();
    expect(brlPrices).toEqual(["R$ 14,90", "R$ 34,90", "R$ 89,90", "R$ 99,00", "R$ 149,90"]);

    await expect(page.locator("[data-testid^='plan-pix-']")).toHaveCount(5);
    await expect(page.locator("[data-testid^='plan-global-']")).toHaveCount(5);

    // Click global checkout cleanly without crashing when env keys are absent
    await page.getByTestId("plan-global-boost").click();
    await expect(page.getByTestId("checkout-status")).toBeVisible({ timeout: 5000 });

    // Switch to English -> USD ascending prices
    await page.locator("main").getByTestId("language-selector").selectOption("en");
    const usdPrices = await page
      .locator("[data-testid^='plan-card-'] p.font-serif")
      .allTextContents();
    expect(usdPrices).toEqual(["$3.90", "$8.90", "$24.90", "$29.90", "$39.90"]);

    await page.getByTestId("plan-pix-mensal").click();
    await expect(page.getByTestId("checkout-status")).toBeVisible({ timeout: 5000 });
  });

  test("full responsiveness across 320x568, 390x844, and 1280x800 on /, /estudar, /conta, and active quiz", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.addInitScript(() => {
      localStorage.setItem("studenow:onboarded:v1", "1");
    });

    const viewports = [
      { width: 320, height: 568 },
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);

      for (const route of ["/", "/estudar", "/estudar?praticar=1", "/conta"]) {
        await page.goto(route);
        await page.waitForLoadState("domcontentloaded");
        await dismissOnboardingIfPresent(page);

        const navCount =
          vp.width >= 1024
            ? await page
                .getByRole("navigation", { name: "Navegação principal" })
                .getByRole("link")
                .count()
            : await page
                .getByRole("navigation", { name: "Navegação inferior" })
                .getByRole("link")
                .count();
        expect(navCount).toBe(3);

        const check = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
          const interactive = Array.from(
            document.querySelectorAll("button, header a[href], nav a[href], main a[href]"),
          );
          const undersized = interactive
            .map((el) => {
              const rect = el.getBoundingClientRect();
              return {
                tag: el.tagName,
                text: (el.textContent || "").trim().slice(0, 30),
                w: Math.round(rect.width),
                h: Math.round(rect.height),
              };
            })
            .filter((item) => item.w > 0 && item.h > 0 && item.h < 44);
          return { overflow, undersized };
        });

        expect(
          check.overflow,
          `Horizontal overflow at ${vp.width}x${vp.height} on ${route}`,
        ).toBe(false);
        expect(
          check.undersized,
          `Tap targets < 44px at ${vp.width}x${vp.height} on ${route}`,
        ).toEqual([]);
      }
    }
  });

  test("switches languages (pt-BR -> en -> ja -> de), persists reload, and runs localized demo quiz", async ({
    page,
  }) => {
    await page.goto("/conta");
    await dismissOnboardingIfPresent(page);

    const selector = page.locator("main").getByTestId("language-selector");

    // pt-BR -> en
    await selector.selectOption("en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "Plans" })).toBeVisible();

    // Reload preserves en
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "Plans" })).toBeVisible();

    // en -> de
    await page.locator("main").getByTestId("language-selector").selectOption("de");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(page.getByRole("heading", { name: "Pläne" })).toBeVisible();

    // de -> ja and complete localized demo quiz
    await page.locator("main").getByTestId("language-selector").selectOption("ja");
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await expect(page.getByRole("heading", { name: "プラン", exact: true })).toBeVisible();

    await page.goto("/estudar?praticar=1");
    await expect(page.getByTestId("question-stem")).toBeVisible({ timeout: 5000 });
    const jaStem = await page.getByTestId("question-stem").innerText();
    expect(jaStem).not.toMatch(/Piaget|acomodação|esquemas/i);
    expect(jaStem).toMatch(/[\u3040-\u30ff\u4e00-\u9faf]/);

    // Complete 5-question Japanese batch -> celebration + ShareResultCard
    for (let i = 0; i < 5; i++) {
      await page.getByTestId("option-0").click();
      await page.getByTestId("confirm-answer").click();
      await expect(page.getByTestId("answer-feedback")).toBeVisible();
      await expect(page.getByTestId("fsrs-bom")).toBeEnabled({ timeout: 5000 });
      await page.getByTestId("fsrs-bom").click();
    }

    await expect(page.getByTestId("batch-complete")).toBeVisible();
    await expect(page.getByTestId("batch-grade")).toHaveText(/^\d+\.\d$/);
    await expect(page.getByTestId("share-copy-btn")).toBeVisible();
    await expect(page.getByTestId("share-download-btn")).toBeVisible();

    // Switch cleanly back to pt-BR
    await page.goto("/conta");
    await page.locator("main").getByTestId("language-selector").selectOption("pt-BR");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  });

  test("Duolingo gamification: feedback drawer, XP pop, FSRS buttons, focus hearts, celebration & share card", async ({
    page,
  }) => {
    await page.goto("/estudar?praticar=1");
    await dismissOnboardingIfPresent(page);

    await expect(page.getByTestId("focus-hearts")).toContainText("5");

    for (let i = 0; i < 5; i++) {
      await page.getByTestId("option-1").click();
      await page.getByTestId("confirm-answer").click();

      const drawer = page.getByTestId("answer-feedback");
      await expect(drawer).toBeVisible();
      await expect(drawer).toContainText(/\+(10|5|15|25|30) XP/);
      await expect(page.getByTestId("source-excerpt")).toBeVisible();

      const fsrs = page.getByTestId("fsrs-buttons");
      await expect(fsrs.getByRole("button")).toHaveCount(4);
      await expect(page.getByTestId("fsrs-bom")).toBeEnabled({ timeout: 5000 });
      await page.getByTestId("fsrs-bom").click();
    }

    const complete = page.getByTestId("batch-complete");
    await expect(complete).toBeVisible();
    await expect(page.getByTestId("batch-grade")).toHaveText(/^\d+,\d$/);
    await expect(complete).toContainText(/\+\d+/);
    await expect(complete).toContainText("XP");

    await page.getByTestId("share-copy-btn").click();
    await expect(complete).toContainText(/Resumo copiado/i);
    await expect(page.getByTestId("share-download-btn")).toBeVisible();
  });
});

test.describe("M4 Audit: Legal compliance, security headers, 5s UX, CaptureBox loader & real-browser checks", () => {
  test("zero console errors, pageerror, or 5xx responses + exact security headers across routes", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const serverErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });
    page.on("response", (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    const headerRoutes = new Set(["/", "/privacidade", "/termos", "/conta"]);
    const routes = ["/", "/estudar", "/conta", "/privacidade", "/termos", "/t/minha-turma"];

    for (const route of routes) {
      const response = await page.goto(route);
      expect(response, `Expected response for ${route}`).not.toBeNull();
      expect(response!.status(), `Unexpected status for ${route}`).toBe(200);

      if (headerRoutes.has(route)) {
        const headers = response!.headers();
        expect(headers["x-content-type-options"], `${route} nosniff`).toBe("nosniff");
        expect(headers["x-frame-options"], `${route} DENY`).toBe("DENY");
        expect(headers["referrer-policy"], `${route} referrer-policy`).toBe(
          "strict-origin-when-cross-origin",
        );
        expect(headers["permissions-policy"], `${route} permissions-policy`).toContain(
          "microphone=(self)",
        );
        expect(headers["permissions-policy"], `${route} permissions-policy`).toContain(
          "geolocation=()",
        );
      }

      await dismissOnboardingIfPresent(page);
    }

    expect(consoleErrors, "Console errors detected").toEqual([]);
    expect(pageErrors, "Uncaught page errors detected").toEqual([]);
    expect(serverErrors, "Unexpected 5xx responses detected").toEqual([]);
  });

  test("legal routes (/privacidade, /termos) suppress auto-onboarding, switch locales, and link discretely from / footer", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // Fresh context without studenow:onboarded:v1: legal pages must NOT auto-open onboarding
    const privacyRes = await page.goto("/privacidade", { waitUntil: "networkidle" });
    expect(privacyRes?.status()).toBe(200);
    await expect(page.getByTestId("onboarding-modal")).toHaveCount(0);
    await expect(page.getByTestId("legal-privacy-page")).toBeVisible();
    await expect(page.getByTestId("legal-privacy-page")).toContainText(/LGPD/);
    await expect(page.getByTestId("legal-privacy-page")).toContainText(/Marco Civil/);
    await expect(page.getByTestId("legal-privacy-page")).toContainText(/Uso Limitado|Limited Use/i);
    await expect(page.getByTestId("legal-privacy-page")).toContainText("oi@stude.now");

    const sidebarLocale = page.locator("aside").getByTestId("language-selector");
    await sidebarLocale.selectOption("en");
    await expect(page.getByRole("heading", { name: "Privacy Policy" })).toBeVisible();
    await expect(page.getByTestId("legal-privacy-page")).toContainText("oi@stude.now");

    await sidebarLocale.selectOption("ja");
    await expect(page.getByRole("heading", { name: "プライバシーポリシー" })).toBeVisible();

    await sidebarLocale.selectOption("es");
    await expect(page.getByRole("heading", { name: "Política de privacidad" })).toBeVisible();

    await sidebarLocale.selectOption("pt-BR");

    const termsRes = await page.goto("/termos", { waitUntil: "networkidle" });
    expect(termsRes?.status()).toBe(200);
    await expect(page.getByTestId("onboarding-modal")).toHaveCount(0);
    await expect(page.getByTestId("legal-terms-page")).toBeVisible();
    await expect(page.getByTestId("legal-terms-page")).toContainText(/7 dias/);
    await expect(page.getByTestId("legal-terms-page")).toContainText(/CDC/);
    await expect(page.getByTestId("legal-terms-page")).toContainText(/renovação automática/i);
    await expect(page.getByTestId("legal-terms-page")).toContainText("oi@stude.now");

    await page.locator("aside").getByTestId("language-selector").selectOption("en");
    await expect(page.getByRole("heading", { name: "Terms of Service" })).toBeVisible();
    await page.locator("aside").getByTestId("language-selector").selectOption("pt-BR");

    // On /, discrete footer links to /privacidade and /termos exist outside <nav> while <nav> keeps strictly 3 tabs
    await mockTurnstile(page);
    await page.goto("/");
    await dismissOnboardingIfPresent(page);
    const footer = page.locator("footer");
    await expect(footer.locator('a[href="/privacidade"]')).toBeVisible();
    await expect(footer.locator('a[href="/termos"]')).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link"),
    ).toHaveCount(3);
  });

  test("/conta privacy, JSON portability, safe deletion, 5 plans & mocked Pix/Global checkout + controls", async ({
    page,
  }) => {
    const serverErrors: string[] = [];
    page.on("response", (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.route("**/api/checkout/*", async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: "Entre com Google para assinar um plano." }),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/conta");
    await dismissOnboardingIfPresent(page);

    // Legal links, refund notice, and Privacy & Terms card visible
    await expect(page.getByTestId("link-privacidade")).toHaveAttribute("href", "/privacidade");
    await expect(page.getByTestId("link-termos")).toHaveAttribute("href", "/termos");
    await expect(page.getByTestId("legal-refund-notice")).toBeVisible();
    await expect(page.getByTestId("legal-refund-notice")).toContainText("oi@stude.now");

    // JSON portability download produces valid JSON
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("export-json-btn").click(),
    ]);
    expect(download.suggestedFilename()).toBe("studenow-dados-lgpd.json");
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();
    const fs = await import("node:fs");
    const exported = JSON.parse(fs.readFileSync(downloadPath!, "utf8")) as {
      app?: string;
      exportedAt?: string;
      localState?: Record<string, unknown>;
    };
    expect(exported.app).toBe("stude.now");
    expect(exported.exportedAt).toBeTruthy();
    expect(exported.localState).toBeTruthy();
    await expect(page.getByTestId("export-json-status")).toBeVisible();

    // Exact 5 plans order + Pix/Global checkout triggers clean status
    const planIds = await page
      .locator("[data-testid^='plan-card-']")
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute("data-testid")?.replace("plan-card-", "")),
      );
    expect(planIds).toEqual(["boost", "mensal", "semestral", "turma", "anual"]);

    await page.getByTestId("plan-pix-boost").click();
    await expect(page.getByTestId("checkout-status")).toContainText(/Entre com Google/i);

    await page.getByTestId("plan-global-mensal").click();
    await expect(page.getByTestId("checkout-status")).toContainText(/Entre com Google/i);

    // Tactile settings controls: theme, sound, daily goal, reminder button
    const beforeTheme = await page.evaluate(() =>
      document.documentElement.getAttribute("data-theme"),
    );
    await page.locator("aside").getByRole("button", { name: /Ativar modo/i }).click();
    const afterTheme = await page.evaluate(() =>
      document.documentElement.getAttribute("data-theme"),
    );
    expect(afterTheme).not.toBe(beforeTheme);

    await page.getByTestId("sound-toggle-btn").click();
    await expect(page.getByTestId("sound-toggle-btn")).toContainText(/Sons desativados/i);
    await page.getByTestId("sound-toggle-btn").click();

    await page.getByTestId("daily-goal-10").click();
    await page.getByRole("button", { name: "Lembretes" }).click();

    // Delete privacy disclosure stays hidden until trigger is clicked, then deletes local state safely
    await expect(page.getByText("Privacidade e exclusão (LGPD)")).toBeHidden();
    await page.getByRole("button", { name: "Exclua sua conta" }).click();
    await expect(page.getByText("Privacidade e exclusão (LGPD)")).toBeVisible();
    await page.getByRole("button", { name: "Confirmar exclusão" }).click();
    await expect(page.getByText("Sua conta e seus materiais foram excluídos.")).toBeVisible();

    expect(serverErrors).toEqual([]);
  });

  test("5-second UX value cues, all 4 CaptureBox tabs, CaptureBox loader during busy, quiz/share & Estudar Anki export", async ({
    page,
  }) => {
    await page.route("**/api/generate", async (route) => {
      const body = route.request().postDataJSON() as { wave?: number };
      if (body.wave === 1) {
        await new Promise((r) => setTimeout(r, 900));
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            mode: "live",
            questions: [
              {
                title_tag: "Memória",
                stem: "Qual processo consolida esquemas novos segundo Piaget?",
                hint: "Pense na alteração dos esquemas.",
                options: ["Assimilação", "Acomodação", "Reflexo", "Extinção", "Habituação"],
                correct_index: 1,
                explanation: "A acomodação modifica esquemas existentes diante de novos dados.",
                source_excerpt: "acomodação modifica esquemas",
                has_latex: false,
              },
            ],
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ mode: "live", questions: [] }),
      });
    });

    await mockTurnstile(page);
    await page.goto("/");
    await dismissOnboardingIfPresent(page);

    // 5-second material-first CaptureBox with 0 area cards
    await expect(page.getByRole("tablist")).toBeVisible();
    await expect(page.locator("[data-testid^='area-btn-']")).toHaveCount(0);

    // Click through all 4 capture tabs cleanly
    for (const tabName of ["PDF", "Foto", "Áudio", "Nota"]) {
      const tab = page.getByRole("tab", { name: tabName });
      await tab.click();
      await expect(tab).toHaveAttribute("aria-selected", "true");
    }

    // Submit note -> CaptureBox loader appears while busy -> transitions to quiz
    await page
      .getByPlaceholder(/Cole seu resumo/i)
      .fill("Na teoria de Piaget, a acomodação modifica esquemas diante de dados novos.");
    await page.getByRole("button", { name: "Criar questões" }).click();

    await expect(page.getByTestId("capture-loader")).toBeVisible({ timeout: 2000 });
    await expect(page.getByTestId("question-stem")).toContainText("Piaget", { timeout: 6000 });

    // Quiz hint, answer, FSRS, and ShareResultCard
    await page.getByRole("button", { name: "Ver pista" }).click();
    await expect(page.getByRole("button", { name: "Esconder pista" })).toBeVisible();
    await page.getByTestId("option-1").click();
    await page.getByTestId("confirm-answer").click();
    await expect(page.getByTestId("answer-feedback")).toBeVisible();
    await expect(page.getByTestId("fsrs-bom")).toBeEnabled({ timeout: 5000 });
    await page.getByTestId("fsrs-bom").click();

    await expect(page.getByTestId("batch-complete")).toBeVisible();
    await page.getByTestId("share-copy-btn").click();
    await expect(page.getByTestId("batch-complete")).toContainText(/Resumo copiado/i);

    // Navigate to /estudar -> verify material deck + Anki CSV export download
    await page.goto("/estudar");
    await expect(page.locator("[data-testid^='respond-material-']").first()).toBeVisible();

    const [ankiDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Exportar Anki (CSV)" }).click(),
    ]);
    expect(ankiDownload.suggestedFilename()).toBe("studenow-anki.csv");
  });

  test("responsive overflow (scrollWidth <= clientWidth) and >= 44px tap targets on /, /estudar, /conta, /privacidade, /termos across 320x568, 390x844, 1280x800", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.addInitScript(() => {
      localStorage.setItem("studenow:onboarded:v1", "1");
    });

    const viewports = [
      { width: 320, height: 568 },
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ];
    const routes = ["/", "/estudar", "/conta", "/privacidade", "/termos"];

    for (const vp of viewports) {
      await page.setViewportSize(vp);

      for (const route of routes) {
        await page.goto(route);
        await page.waitForLoadState("domcontentloaded");
        await dismissOnboardingIfPresent(page);

        const audit = await page.evaluate(() => {
          const overflow =
            document.documentElement.scrollWidth > document.documentElement.clientWidth;
          const interactive = Array.from(
            document.querySelectorAll(
              "button, header a[href], nav a[href], main a[href], footer a[href]",
            ),
          );
          const undersized = interactive
            .map((el) => {
              const rect = el.getBoundingClientRect();
              return {
                tag: el.tagName,
                text: (el.textContent || "").trim().slice(0, 32),
                w: Math.round(rect.width),
                h: Math.round(rect.height),
              };
            })
            .filter((item) => item.w > 0 && item.h > 0 && (item.h < 44 || item.w < 44));
          return { overflow, undersized };
        });

        expect(
          audit.overflow,
          `Horizontal overflow at ${vp.width}x${vp.height} on ${route}`,
        ).toBe(false);
        expect(
          audit.undersized,
          `Interactive target < 44px at ${vp.width}x${vp.height} on ${route}`,
        ).toEqual([]);
      }
    }
  });
});

function buildMultiPagePdfBuffer(pagesText: string[]): Buffer {
  const objects: string[] = [];
  const pageIds: number[] = [];
  const firstPageObjId = 3;

  for (let i = 0; i < pagesText.length; i += 1) {
    const pageObjId = firstPageObjId + i * 2;
    const contentObjId = pageObjId + 1;
    pageIds.push(pageObjId);

    const safeText = pagesText[i].replace(/[()\\]/g, " ");
    const lines: string[] = [];
    for (let pos = 0; pos < safeText.length; pos += 90) {
      lines.push(safeText.slice(pos, pos + 90));
    }
    const streamOps = [
      "BT",
      "/F1 10 Tf",
      "20 760 Td",
      ...lines.map((line, idx) => `${idx === 0 ? "" : "0 -12 Td "}(${line}) Tj`),
      "ET",
    ].join("\n");

    objects[pageObjId] =
      `${pageObjId} 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Contents ${contentObjId} 0 R/Resources<</Font<</F1 ${firstPageObjId + pagesText.length * 2} 0 R>>>>>>endobj\n`;
    objects[contentObjId] =
      `${contentObjId} 0 obj<</Length ${Buffer.byteLength(streamOps, "utf8")}>>stream\n${streamOps}\nendstream\nendobj\n`;
  }

  const fontObjId = firstPageObjId + pagesText.length * 2;
  objects[1] = "1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n";
  objects[2] =
    `2 0 obj<</Type/Pages/Count ${pagesText.length}/Kids[${pageIds.map((id) => `${id} 0 R`).join(" ")}]>>endobj\n`;
  objects[fontObjId] =
    `${fontObjId} 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n`;

  const chunks: Buffer[] = [Buffer.from("%PDF-1.4\n", "utf8")];
  const offsets: number[] = [0];
  let bytePos = chunks[0].length;

  for (let id = 1; id <= fontObjId; id += 1) {
    offsets[id] = bytePos;
    const buf = Buffer.from(objects[id], "utf8");
    chunks.push(buf);
    bytePos += buf.length;
  }

  const xrefOffset = bytePos;
  const xrefLines = [
    `xref\n0 ${fontObjId + 1}\n`,
    "0000000000 65535 f \n",
    ...offsets.slice(1).map((off) => `${String(off).padStart(10, "0")} 00000 n \n`),
    `trailer<</Size ${fontObjId + 1}/Root 1 0 R>>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  ];
  chunks.push(Buffer.from(xrefLines.join(""), "utf8"));
  return Buffer.concat(chunks);
}

test.describe("R1: Fazer outro lote gera novo lote sem repetir questoes", () => {
  test("PDF upload -> completar lote 0 -> Fazer outro lote envia batchIndex 1 e avoidStems e exibe novas questoes", async ({
    page,
  }) => {
    test.setTimeout(60000);
    const fs = await import("node:fs");
    const provaPdfPath = "C:\\Users\\casa\\Downloads\\prova teresinha 3.pdf";
    const useRealProva = fs.existsSync(provaPdfPath);
    const fallbackPdf = buildMultiPagePdfBuffer([
      "Pagina 1 psicologia cognitiva Piaget acomodacao assimilacao esquemas. ".repeat(360),
      "Pagina 2 psicologia sociohistorica Vygotsky zona de desenvolvimento proximal mediacao. ".repeat(360),
    ]);

    const requests: Array<{
      wave: number;
      batchIndex?: number;
      avoidStems?: string[];
      text?: string;
    }> = [];

    await mockTurnstile(page);
    await page.route("**/api/generate", async (route) => {
      const body = route.request().postDataJSON() as {
        wave: number;
        batchIndex?: number;
        avoidStems?: string[];
        text?: string;
      };
      requests.push(body);

      const batchIdx = body.batchIndex ?? 0;
      if (batchIdx === 0 && body.wave === 1) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            mode: "live",
            questions: [
              {
                title_tag: "Lote 0 A",
                stem: "Pergunta Lote 0 Onda 1 sobre Piaget e acomodacao cognitiva?",
                hint: "Pense em esquemas.",
                options: ["Op A", "Op B", "Op C", "Op D", "Op E"],
                correct_index: 0,
                explanation: "Acomodacao altera esquemas.",
                source_excerpt: "acomodacao",
                has_latex: false,
              },
            ],
          }),
        });
        return;
      }

      if (batchIdx === 0 && body.wave === 2) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            mode: "live",
            questions: [
              {
                title_tag: "Lote 0 B",
                stem: "Pergunta Lote 0 Onda 2 sobre desenvolvimento e aprendizagem?",
                hint: "Relacao social.",
                options: ["Op A", "Op B", "Op C", "Op D", "Op E"],
                correct_index: 1,
                explanation: "Aprendizagem impulsiona desenvolvimento.",
                source_excerpt: "desenvolvimento",
                has_latex: false,
              },
            ],
          }),
        });
        return;
      }

      if (batchIdx === 1 && body.wave === 1) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            mode: "live",
            questions: [
              {
                title_tag: "Lote 1 A",
                stem: "Pergunta INEDITA Lote 1 Onda 1 sobre mediacao simbolica?",
                hint: "Instrumentos e signos.",
                options: ["Op A", "Op B", "Op C", "Op D", "Op E"],
                correct_index: 2,
                explanation: "Signos medeiam funcoes psicologicas superiores.",
                source_excerpt: "mediacao",
                has_latex: false,
              },
            ],
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          mode: "live",
          questions: [
            {
              title_tag: "Lote 1 B",
              stem: "Pergunta INEDITA Lote 1 Onda 2 sobre zona proximal?",
              hint: "Nivel potencial.",
              options: ["Op A", "Op B", "Op C", "Op D", "Op E"],
              correct_index: 0,
              explanation: "ZDP liga nivel real e potencial.",
              source_excerpt: "zona proximal",
              has_latex: false,
            },
          ],
        }),
      });
    });

    await page.goto("/");
    await dismissOnboardingIfPresent(page);

    await page.getByRole("tab", { name: "PDF" }).click();
    const fileInput = page.locator('input[type="file"][accept="application/pdf"]');
    if (useRealProva) {
      await fileInput.setInputFiles(provaPdfPath);
    } else {
      await fileInput.setInputFiles({
        name: "multi-page-estudo.pdf",
        mimeType: "application/pdf",
        buffer: fallbackPdf,
      });
    }

    await expect(page.getByTestId("question-stem")).toContainText("Pergunta Lote 0 Onda 1", {
      timeout: 20000,
    });

    // Wait for Batch 0 Wave 2 so total questions in Batch 0 = 2
    await expect.poll(() => requests.filter((r) => (r.batchIndex ?? 0) === 0).length).toBe(2);

    // Complete both questions of Batch 0
    for (let i = 0; i < 2; i += 1) {
      await page.getByTestId("option-0").click();
      await page.getByTestId("confirm-answer").click();
      await expect(page.getByTestId("fsrs-bom")).toBeEnabled({ timeout: 5000 });
      await page.getByTestId("fsrs-bom").click();
    }

    await expect(page.getByTestId("batch-complete")).toBeVisible();
    await page.getByTestId("restart-batch-btn").click();

    await expect(page.getByTestId("question-stem")).toContainText("Pergunta INEDITA Lote 1 Onda 1", {
      timeout: 10000,
    });
    await expect(page.getByTestId("question-stem")).not.toContainText("Pergunta Lote 0");

    const batch1Wave1Req = requests.find((r) => r.batchIndex === 1 && r.wave === 1);
    expect(batch1Wave1Req).toBeDefined();
    expect(batch1Wave1Req?.avoidStems).toEqual(
      expect.arrayContaining([
        "Pergunta Lote 0 Onda 1 sobre Piaget e acomodacao cognitiva?",
        "Pergunta Lote 0 Onda 2 sobre desenvolvimento e aprendizagem?",
      ]),
    );
    const batch0Wave1Req = requests.find((r) => (r.batchIndex ?? 0) === 0 && r.wave === 1);
    expect(batch1Wave1Req?.text).toBeTruthy();
    expect(batch1Wave1Req?.text).not.toBe(batch0Wave1Req?.text);
  });

  test("Estudar: Fazer outro lote gera lote 1 e lote 2 sequencialmente sem oscilar", async ({
    page,
  }) => {
    const requests: Array<{ wave: number; batchIndex?: number; avoidStems?: string[] }> = [];

    await mockTurnstile(page);
    await page.route("**/api/generate", async (route) => {
      const body = route.request().postDataJSON() as {
        wave: number;
        batchIndex?: number;
        avoidStems?: string[];
      };
      requests.push(body);

      const batchIdx = body.batchIndex ?? 0;
      if (batchIdx === 0 && body.wave === 1) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            mode: "live",
            questions: [
              {
                title_tag: "Mat Lote 0",
                stem: "Questao inicial do material no lote 0?",
                hint: "Dica 0",
                options: ["A", "B", "C", "D", "E"],
                correct_index: 0,
                explanation: "Exp 0",
                source_excerpt: "trecho 0",
                has_latex: false,
              },
            ],
          }),
        });
        return;
      }

      if (batchIdx === 1 && body.wave === 1) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            mode: "live",
            questions: [
              {
                title_tag: "Mat Lote 1",
                stem: "Questao inedita do material no lote 1 em Estudar?",
                hint: "Dica 1",
                options: ["A", "B", "C", "D", "E"],
                correct_index: 1,
                explanation: "Exp 1",
                source_excerpt: "trecho 1",
                has_latex: false,
              },
            ],
          }),
        });
        return;
      }

      if (batchIdx === 2 && body.wave === 1) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            mode: "live",
            questions: [
              {
                title_tag: "Mat Lote 2",
                stem: "Questao inedita do material no lote 2 em Estudar?",
                hint: "Dica 2",
                options: ["A", "B", "C", "D", "E"],
                correct_index: 2,
                explanation: "Exp 2",
                source_excerpt: "trecho 2",
                has_latex: false,
              },
            ],
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ mode: "live", questions: [] }),
      });
    });

    await page.goto("/");
    await dismissOnboardingIfPresent(page);

    await page
      .getByPlaceholder(/Cole seu resumo/i)
      .fill("Resumo valido de psicologia sobre condicionamento operante e reforco positivo.");
    await page.getByRole("button", { name: "Criar questões" }).click();

    await expect(page.getByTestId("question-stem")).toContainText("Questao inicial do material", {
      timeout: 10000,
    });
    await expect.poll(() => requests.filter((r) => (r.batchIndex ?? 0) === 0).length).toBe(2);

    // Go to /estudar and run Batch 0 -> Fazer outro lote -> Batch 1 -> Fazer outro lote -> Batch 2
    await page.goto("/estudar");
    await page.locator("[data-testid^='respond-material-']").first().click();
    await expect(page.getByTestId("question-stem")).toContainText("Questao inicial do material");

    await page.getByTestId("option-0").click();
    await page.getByTestId("confirm-answer").click();
    await expect(page.getByTestId("fsrs-bom")).toBeEnabled({ timeout: 5000 });
    await page.getByTestId("fsrs-bom").click();

    await expect(page.getByTestId("batch-complete")).toBeVisible();
    await page.getByTestId("restart-batch-btn").click();

    await expect(page.getByTestId("question-stem")).toContainText(
      "Questao inedita do material no lote 1 em Estudar?",
      { timeout: 10000 },
    );
    await expect.poll(() => requests.filter((r) => r.batchIndex === 1).length).toBe(2);
    const matBatch1Req = requests.find((r) => r.batchIndex === 1 && r.wave === 1);
    expect(matBatch1Req).toBeDefined();
    expect(matBatch1Req?.avoidStems).toContain("Questao inicial do material no lote 0?");

    // Complete Batch 1 -> click Fazer outro lote -> must advance to Batch 2 (not oscillate back to Batch 0)
    await page.getByTestId("option-0").click();
    await page.getByTestId("confirm-answer").click();
    await expect(page.getByTestId("fsrs-bom")).toBeEnabled({ timeout: 5000 });
    await page.getByTestId("fsrs-bom").click();

    await expect(page.getByTestId("batch-complete")).toBeVisible();
    await page.getByTestId("restart-batch-btn").click();

    await expect(page.getByTestId("question-stem")).toContainText(
      "Questao inedita do material no lote 2 em Estudar?",
      { timeout: 10000 },
    );
    const matBatch2Req = requests.find((r) => r.batchIndex === 2 && r.wave === 1);
    expect(matBatch2Req).toBeDefined();
    expect(matBatch2Req?.avoidStems).toEqual(
      expect.arrayContaining([
        "Questao inicial do material no lote 0?",
        "Questao inedita do material no lote 1 em Estudar?",
      ]),
    );
  });

  test("Estudar modo demonstracao: Fazer outro lote avanca para novas questoes sem repetir o lote inicial", async ({
    page,
  }) => {
    await page.goto("/estudar?praticar=1");
    await dismissOnboardingIfPresent(page);

    const firstBatchStems: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      firstBatchStems.push(await page.getByTestId("question-stem").innerText());
      await page.getByTestId("option-0").click();
      await page.getByTestId("confirm-answer").click();
      await expect(page.getByTestId("fsrs-bom")).toBeEnabled({ timeout: 5000 });
      await page.getByTestId("fsrs-bom").click();
    }

    await expect(page.getByTestId("batch-complete")).toBeVisible();
    await page.getByTestId("restart-batch-btn").click();

    await expect(page.getByTestId("question-stem")).toBeVisible({ timeout: 5000 });
    const nextBatchStem = await page.getByTestId("question-stem").innerText();
    expect(firstBatchStems).not.toContain(nextBatchStem);
  });
});
