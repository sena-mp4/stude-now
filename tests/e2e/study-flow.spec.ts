import { expect, test } from "@playwright/test";

const MINIMAL_PDF_BUFFER = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 300 144]/Parent 2 0 R/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length 56>>stream\nBT /F1 12 Tf 20 80 Td (Piaget acomodacao e assimilacao) Tj ET\nendstream\nendobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000347 00000 n \ntrailer<</Size 6/Root 1 0 R>>\nstartxref\n415\n%%EOF\n",
  "utf8",
);

test.describe("Fluxo de 5 segundos e degradacao local", () => {
  test("capa -> Psicologia -> responder com teclado -> feedback e FSRS -> reload mantem progresso", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await expect(page.getByText("Que matéria você vai estudar hoje?")).toBeVisible();

    await page.getByTestId("area-btn-psicologia").click();
    await expect(page).toHaveURL(/\/estudar\?area=psicologia/);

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
    await expect(page.getByTestId("question-stem")).toBeVisible();
    const saved = await page.evaluate(() => localStorage.getItem("caderno:v1"));
    expect(saved).toBeTruthy();
    expect(saved).toContain("demo-psi-1");

    await context.setOffline(true);
    await page.getByTestId("option-0").click();
    await page.getByTestId("confirm-answer").click();
    await expect(page.getByTestId("answer-feedback")).toBeVisible();
  });

  test("mobile 390x844 sem rolagem horizontal e com alvos >= 44px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    for (const url of ["/", "/estudar?area=psicologia"]) {
      await page.goto(url);
      await page.waitForLoadState("domcontentloaded");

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
    await page.goto("/estudar?area=exatas");
    await expect(page.getByTestId("question-stem")).toBeVisible();
    await expect(page.locator(".katex").first()).toBeVisible();

    const toggle = page.getByRole("button", { name: /Ativar modo/i });
    const before = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    await toggle.click();
    const after = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    expect(after).not.toBe(before);
    expect(["light", "dark"]).toContain(after);
  });

  test("painel aceita nota curta e upload de PDF em modo demo sem erro", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/painel");
    await expect(page.getByText(/não envie dados pessoais reais de pacientes/i)).toBeVisible();

    await page.getByPlaceholder(/Cole um trecho/i).fill(
      "Na teoria de Piaget, a acomodação modifica esquemas diante de dados novos.",
    );
    await page.getByRole("button", { name: /Gerar questões da anotação/i }).click();
    await expect(page.getByText(/Material salvo na fila local/i)).toBeVisible({ timeout: 10000 });

    await page.getByRole("tab", { name: "PDF" }).click();
    const fileInput = page.locator('input[type="file"][accept="application/pdf"]');
    await fileInput.setInputFiles({
      name: "exemplo-piaget.pdf",
      mimeType: "application/pdf",
      buffer: MINIMAL_PDF_BUFFER,
    });

    await expect(page.getByText(/exemplo-piaget\.pdf|Material salvo na fila local|Não foi possível ler/i).first()).toBeVisible({
      timeout: 15000,
    });
    expect(pageErrors).toEqual([]);
  });

  test("navegacao responsiva por abas (mobile bottom bar e desktop sidebar)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const bottomNav = page.getByRole("navigation", { name: "Navegação inferior" });
    await expect(bottomNav).toBeVisible();

    await bottomNav.getByRole("link", { name: "Cadernos" }).click();
    await expect(page).toHaveURL(/\/painel/);
    await expect(page.getByRole("button", { name: "Capturar material" })).toBeVisible();

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(mobileOverflow).toBe(false);

    await bottomNav.getByRole("link", { name: "Conta" }).click();
    await expect(page).toHaveURL(/\/conta/);
    await expect(page.getByText("Conta, exportação e privacidade")).toBeVisible();

    await page.setViewportSize({ width: 1280, height: 800 });
    const sidebarNav = page.getByRole("navigation", { name: "Navegação principal" });
    await expect(sidebarNav).toBeVisible();

    await sidebarNav.getByRole("link", { name: "Cadernos" }).click();
    await expect(page).toHaveURL(/\/painel/);
    await page.getByRole("button", { name: /Disciplinas e turmas/i }).click();
    await expect(page.getByPlaceholder("Ex.: Neuropsicologia")).toBeVisible();
  });
});
