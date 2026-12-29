import { expect, test, type Page } from "@playwright/test";

async function mockTurnstile(page: Page) {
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

async function seedOnboarded(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("studenow:onboarded:v1", "1");
  });
}

test.describe("Commitment flow, study filters, race conditions, resilience & responsive QA", () => {
  test("1. Duolingo commitment flow: onboarding -> /estudar card -> BottomSheet 14d & 10/dia -> toast -> reload persists", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");

    const modal = page.getByTestId("onboarding-modal");
    await expect(modal).toBeVisible();

    // Advance to step 2 (3rd step, index 2) where commitment selector lives
    await page.getByTestId("onboarding-next").click();
    await page.getByTestId("onboarding-next").click();

    await expect(page.getByTestId("onboarding-commitment-selector")).toBeVisible();
    await page.getByTestId("onboarding-target-30").click();
    await expect(page.getByTestId("onboarding-target-30")).toHaveAttribute("aria-checked", "true");

    // Finish onboarding
    await page.getByTestId("onboarding-next").click();
    await expect(modal).toBeHidden();

    // Go to /estudar and verify commitment-track-card is visible with 30d target
    await page.goto("/estudar");
    const card = page.getByTestId("commitment-track-card");
    await expect(card).toBeVisible();
    await expect(card).toContainText("0/30");
    await expect(card).toContainText("Próximo marco: 3 dias");

    // Open BottomSheet editor -> pick 14d + Stepper daily goal 10 -> save
    await page.getByTestId("commitment-edit-btn").click();
    const sheet = page.getByTestId("commitment-sheet");
    await expect(sheet).toBeVisible();

    await sheet.getByTestId("commitment-target-14").click();
    await expect(sheet.getByTestId("commitment-target-14")).toHaveAttribute("aria-checked", "true");

    // Default daily goal is 5; step is 5 -> clicking "Aumentar" once sets it to 10
    await sheet.getByRole("button", { name: "Aumentar" }).click();
    await expect(sheet).toContainText("10 questões/dia");

    await sheet.getByTestId("commitment-save-btn").click();
    await expect(sheet).toBeHidden();

    // Toast appears confirming save
    await expect(page.getByRole("status")).toContainText("14");
    await expect(page.getByRole("status")).toContainText("10");

    // Reload and verify persistence
    await page.reload({ waitUntil: "networkidle" });
    const reloadedCard = page.getByTestId("commitment-track-card");
    await expect(reloadedCard).toBeVisible();
    await expect(reloadedCard).toContainText("0/14");
    await expect(reloadedCard).toContainText("0/10");
    await expect(reloadedCard).toContainText("Próximo marco: 3 dias");

    const persisted = await page.evaluate(() => {
      const raw = localStorage.getItem("caderno:v1");
      return raw ? (JSON.parse(raw) as { commitmentTargetDays?: number; dailyGoal?: number }) : null;
    });
    expect(persisted?.commitmentTargetDays).toBe(14);
    expect(persisted?.dailyGoal).toBe(10);

    // Default 7d target at streak 0 uses singular "1 dia" (never "1 dias")
    await page.getByTestId("commitment-edit-btn").click();
    await expect(sheet).toBeVisible();
    await sheet.getByTestId("commitment-target-7").click();
    await sheet.getByTestId("commitment-save-btn").click();
    await expect(sheet).toBeHidden();
    await expect(reloadedCard).toContainText("Próximo marco: 1 dia");
    await expect(reloadedCard).not.toContainText("1 dias");
    expect(pageErrors).toEqual([]);
  });

  test("2. Airbnb search & filter chips on /estudar + Popover streak shield info", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem("studenow:onboarded:v1", "1");
      const matNoteId = "11111111-1111-4111-8111-111111111111";
      const matPdfId = "22222222-2222-4222-8222-222222222222";
      const now = new Date().toISOString();
      const today = now.slice(0, 10);
      const state = {
        version: 1,
        selectedArea: "psicologia",
        trialStartedAt: now,
        classes: [],
        materials: [
          {
            id: matNoteId,
            kind: "nota",
            label: "Resumo de Piaget e acomodação",
            contentHash: "hash-note-1",
            excerpt: "Acomodação modifica esquemas.",
            questionIds: [],
            status: "ready",
            createdAt: now,
          },
          {
            id: matPdfId,
            kind: "pdf",
            label: "Apostila de Cálculo Integral",
            contentHash: "hash-pdf-1",
            questionIds: [],
            status: "ready",
            createdAt: now,
          },
        ],
        questions: [],
        cards: {},
        wrongQuestionIds: [],
        pendingMaterials: [],
        streak: { count: 2, lastDay: today, freezeAvailable: true, freezeUsedDay: null },
        xp: 40,
        dailyGoal: 5,
        commitmentTargetDays: 7,
        commitmentSignedAt: now,
        answeredToday: { day: today, count: 2 },
        hasSeenLoginPrompt: true,
        theme: "system",
        locale: "pt-BR",
        soundEnabled: false,
      };
      if (!sessionStorage.getItem("__seeded_nudge")) {
        sessionStorage.setItem("__seeded_nudge", "1");
        localStorage.setItem("caderno:v1", JSON.stringify(state));
      }
    });

    await page.goto("/estudar");

    // Popover streak shield info opens cleanly and closes on Escape
    const shieldTrigger = page.getByTestId("commitment-track-card").locator('button[aria-expanded]');
    await expect(shieldTrigger).toHaveAttribute("aria-expanded", "false");
    await shieldTrigger.click();
    await expect(shieldTrigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(shieldTrigger).toHaveAttribute("aria-expanded", "false");

    // Airbnb-style search input & filter chips visible when materials exist
    const searchInput = page.getByTestId("study-search-input");
    const chips = page.getByTestId("study-filter-chips");
    await expect(searchInput).toBeVisible();
    await expect(chips).toBeVisible();

    await expect(page.getByText("Resumo de Piaget e acomodação")).toBeVisible();
    await expect(page.getByText("Apostila de Cálculo Integral")).toBeVisible();

    // Filter by PDF chip
    await chips.getByRole("button", { name: "PDF" }).click();
    await expect(page.getByText("Apostila de Cálculo Integral")).toBeVisible();
    await expect(page.getByText("Resumo de Piaget e acomodação")).toBeHidden();

    // Reset back to all via Todos chip, then filter by search query
    await chips.getByRole("button", { name: "Todos" }).click();
    await expect(page.getByText("Resumo de Piaget e acomodação")).toBeVisible();

    await searchInput.fill("Piaget");
    await expect(page.getByText("Resumo de Piaget e acomodação")).toBeVisible();
    await expect(page.getByText("Apostila de Cálculo Integral")).toBeHidden();

    // Non-matching search shows empty-filter state
    await searchInput.fill("termo-inexistente-xyz");
    await expect(page.getByText("Apostila de Cálculo Integral")).toBeHidden();
    await expect(page.getByText("Resumo de Piaget e acomodação")).toBeHidden();

    expect(pageErrors).toEqual([]);
  });

  test("3. Race conditions: double-click fsrs-bom advances strictly 1 question; double-click plan-pix-boost triggers 1 request", async ({
    page,
  }) => {
    await seedOnboarded(page);

    // 3a. Rapid double-click on fsrs-bom advances from question 1 -> 2 (not 3)
    await page.goto("/estudar?praticar=1");
    await expect(page.getByTestId("question-stem")).toBeVisible({ timeout: 5000 });
    await page.getByTestId("option-0").click();
    await page.getByTestId("confirm-answer").click();
    const bomBtn = page.getByTestId("fsrs-bom");
    await expect(bomBtn).toBeEnabled({ timeout: 5000 });

    await bomBtn.dblclick();
    await expect(page.getByText(/2 de 5 questões/)).toBeVisible();
    await expect(page.getByText(/3 de 5 questões/)).toHaveCount(0);

    // 3b. Rapid double-click on plan-pix-boost triggers strictly 1 network request
    let pixRequests = 0;
    await page.route("**/api/checkout/pix", async (route) => {
      pixRequests += 1;
      await new Promise((r) => setTimeout(r, 250));
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: "Entre com Google para assinar." }),
      });
    });

    await page.goto("/conta", { waitUntil: "networkidle" });
    const boostBtn = page.getByTestId("plan-pix-boost");
    await expect(boostBtn).toBeEnabled();
    await boostBtn.dblclick();
    await expect(page.getByTestId("checkout-status")).toBeVisible({ timeout: 5000 });
    expect(pixRequests).toBe(1);
  });

  test("4a. Captive portal HTML on /api/generate -> friendly error, note preserved, 0 pageerror", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await seedOnboarded(page);
    await mockTurnstile(page);
    await page.route("**/api/generate", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: "<!DOCTYPE html><html><body>Hotel Wi-Fi Login</body></html>",
      });
    });

    await page.goto("/", { waitUntil: "networkidle" });
    const noteText = "A memória operacional retém informações temporárias para manipulação ativa.";
    const textarea = page.getByPlaceholder(/Cole seu resumo/i);
    const submitBtn = page.getByRole("button", { name: "Criar questões" });
    await textarea.fill(noteText);
    await expect(submitBtn).toBeEnabled({ timeout: 5000 });
    await submitBtn.click();

    await expect(page.getByTestId("capture-status")).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("capture-status")).toContainText(/Wi-Fi|login|rede|conexão/i);
    await expect(textarea).toHaveValue(noteText);
    await expect(page.getByTestId("capture-retry-btn")).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("4b. AI provider down (503) on /api/generate -> saved locally / graceful message, no blank screen", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await seedOnboarded(page);
    await mockTurnstile(page);
    await page.route("**/api/generate", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Provedor de IA indisponível no momento." }),
      });
    });

    await page.goto("/", { waitUntil: "networkidle" });
    const noteText = "O reforço positivo aumenta a probabilidade de ocorrência do comportamento.";
    const textarea = page.getByPlaceholder(/Cole seu resumo/i);
    const submitBtn = page.getByRole("button", { name: "Criar questões" });
    await textarea.fill(noteText);
    await expect(submitBtn).toBeEnabled({ timeout: 5000 });
    await submitBtn.click();

    await expect(page.getByTestId("capture-status")).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("capture-status")).toContainText(
      /IA|indisponível|salvo localmente|tente novamente/i,
    );
    await expect(page.getByTestId("home-pending-card")).toBeVisible();
    await expect(page.getByRole("button", { name: "Criar questões" })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("4c. Session expired (401) on /api/generate -> friendly message, note STILL preserved", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await seedOnboarded(page);
    await mockTurnstile(page);
    await page.route("**/api/generate", async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: "Sessão expirada." }),
      });
    });

    await page.goto("/", { waitUntil: "networkidle" });
    const noteText = "A teoria sócio-histórica de Vygotsky enfatiza a mediação semiótica.";
    const textarea = page.getByPlaceholder(/Cole seu resumo/i);
    const submitBtn = page.getByRole("button", { name: "Criar questões" });
    await textarea.fill(noteText);
    await expect(submitBtn).toBeEnabled({ timeout: 5000 });
    await submitBtn.click();

    await expect(page.getByTestId("capture-status")).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("capture-status")).toContainText(/sessão|entrar|login/i);
    await expect(textarea).toHaveValue(noteText);
    expect(pageErrors).toEqual([]);
  });

  test("4d. Deleted/missing deep link /t/slug-que-nao-existe-999 -> clean UI, 0 pageerror", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await seedOnboarded(page);
    const res = await page.goto("/t/slug-que-nao-existe-999");
    expect(res).not.toBeNull();
    expect(res!.status()).toBe(200);

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("main")).toContainText("/t/slug-que-nao-existe-999");
    await expect(page.locator('main a[href="/"]')).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("4e. Post-payment offline (/conta?checkout=pago) -> shows checkout-verify-card + retry button", async ({
    page,
    context,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await seedOnboarded(page);
    // Load /conta online once so assets are cached, then switch offline and navigate to ?checkout=pago
    await page.goto("/conta?checkout=pago");
    const verifyCard = page.getByTestId("checkout-verify-card");
    const verifyBtn = page.getByTestId("checkout-verify-btn");
    await expect(verifyCard).toBeVisible();
    await expect(verifyBtn).toBeVisible();

    await context.setOffline(true);
    await verifyBtn.click();
    await expect(verifyCard).toBeVisible();
    await expect(verifyBtn).toBeEnabled({ timeout: 5000 });
    await context.setOffline(false);
    expect(pageErrors).toEqual([]);
  });

  test("5. Responsive 390x844 + 1280x800 (light & dark): zero horizontal overflow, targets >= 44px, 0 pageerror", async ({
    page,
  }) => {
    test.setTimeout(60000);
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await seedOnboarded(page);

    const viewports = [
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ];
    const themes = ["light", "dark"] as const;
    const routes = ["/", "/estudar", "/conta"];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const theme of themes) {
        for (const route of routes) {
          await page.goto(route);
          await page.evaluate(
            (t) => document.documentElement.setAttribute("data-theme", t),
            theme,
          );
          await page.waitForLoadState("domcontentloaded");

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
            `Horizontal overflow at ${vp.width}x${vp.height} (${theme}) on ${route}`,
          ).toBe(false);
          expect(
            check.undersized,
            `Tap targets < 44px at ${vp.width}x${vp.height} (${theme}) on ${route}`,
          ).toEqual([]);
        }
      }
    }

    expect(pageErrors).toEqual([]);
  });

  test("6. Local-first retention: smart-nudge-card dismiss persists on /estudar + smart-reminders-card on /conta at 390x844", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      localStorage.setItem("studenow:onboarded:v1", "1");
      const now = new Date().toISOString();
      const today = now.slice(0, 10);
      const state = {
        version: 1,
        selectedArea: "psicologia",
        trialStartedAt: now,
        classes: [],
        materials: [
          {
            id: "33333333-3333-4333-8333-333333333333",
            kind: "nota",
            label: "Resumo de Neuroplasticidade",
            contentHash: "hash-nudge-1",
            questionIds: ["q-nudge-1"],
            status: "ready",
            createdAt: now,
          },
        ],
        questions: [
          {
            id: "q-nudge-1",
            area: "psicologia",
            title_tag: "Neuroplasticidade",
            stem: "Qual mecanismo explica a reorganização sináptica após treino repetido?",
            hint: "Pense em adaptação neural.",
            options: ["A", "B", "C", "D", "E"],
            correct_index: 0,
            explanation: "A plasticidade sináptica reforça conexões ativas.",
            source_excerpt: "Treinamento contínuo reorganiza circuitos.",
            has_latex: false,
          },
        ],
        cards: {},
        wrongQuestionIds: [],
        pendingMaterials: [],
        streak: { count: 2, lastDay: today, freezeAvailable: true, freezeUsedDay: null },
        xp: 20,
        dailyGoal: 5,
        commitmentTargetDays: 7,
        commitmentSignedAt: now,
        answeredToday: { day: today, count: 0 },
        hasSeenLoginPrompt: true,
        theme: "system",
        locale: "pt-BR",
        soundEnabled: false,
        reminderPrefs: {
          reminderHour: 19,
          quietHoursEnabled: true,
          smartScheduling: true,
          nudgeDismissedUntil: null,
          studyHoursHistory: [],
        },
      };
      if (!sessionStorage.getItem("__seeded_nudge")) {
        sessionStorage.setItem("__seeded_nudge", "1");
        localStorage.setItem("caderno:v1", JSON.stringify(state));
      }
    });

    // Smart nudge appears on /estudar and dismissing persists across reload
    await page.goto("/estudar");
    const nudgeCard = page.getByTestId("smart-nudge-card");
    await expect(nudgeCard).toBeVisible();
    await expect(page.getByTestId("smart-nudge-cta")).toBeVisible();

    await page.getByTestId("smart-nudge-dismiss").click();
    await expect(nudgeCard).toBeHidden();
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("smart-nudge-card")).toBeHidden();

    // Smart reminders card on /conta persists hour & toggles with >=44px targets and zero overflow at 390x844
    await page.goto("/conta");
    const remindersCard = page.getByTestId("smart-reminders-card");
    await expect(remindersCard).toBeVisible();

    const hourSelect = page.getByTestId("reminder-hour-select");
    const quietToggle = page.getByTestId("quiet-hours-toggle");
    const smartToggle = page.getByTestId("smart-scheduling-toggle");

    await hourSelect.selectOption("20");
    await quietToggle.click();
    await smartToggle.click();

    await expect(hourSelect).toHaveValue("20");
    await expect(quietToggle).toHaveAttribute("aria-checked", "false");
    await expect(smartToggle).toHaveAttribute("aria-checked", "false");

    const layoutCheck = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
      const targets = Array.from(
        document.querySelectorAll('[data-testid="smart-reminders-card"] button, [data-testid="smart-reminders-card"] select'),
      ).map((el) => Math.round(el.getBoundingClientRect().height));
      return { overflow, targets };
    });
    expect(layoutCheck.overflow).toBe(false);
    for (const h of layoutCheck.targets) {
      expect(h).toBeGreaterThanOrEqual(44);
    }

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("reminder-hour-select")).toHaveValue("20");
    await expect(page.getByTestId("quiet-hours-toggle")).toHaveAttribute("aria-checked", "false");
    await expect(page.getByTestId("smart-scheduling-toggle")).toHaveAttribute("aria-checked", "false");
    expect(pageErrors).toEqual([]);
  });
});
