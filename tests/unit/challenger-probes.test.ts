import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadLocalState, LOCAL_STORE_KEY, type StorageLike } from "@/services/local-store";

const ROOT = path.resolve(import.meta.dirname, "../..");
const USER_ID = "11111111-1111-4111-8111-111111111111";

function mockNextServer() {
  vi.doMock("next/server", () => ({
    NextResponse: {
      json: (body: unknown, init?: { status?: number }) =>
        new Response(JSON.stringify(body), {
          status: init?.status ?? 200,
          headers: { "Content-Type": "application/json" },
        }),
      next: () => {
        const headers = new Headers();
        return { headers };
      },
    },
  }));
}

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Challenger boundary & contract probes", () => {
  it("POST /api/checkout/pix returns 500 when Supabase payment_events upsert returns an error (matching /api/checkout/global)", async () => {
    mockNextServer();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "srv_test_key");
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "APP_USR-test-token");
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "mp_wh_test_secret");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://estudo-sistema.estudo-sistema.workers.dev");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            id: "pref_route_db_err",
            init_point: "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=pref_route_db_err",
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    vi.doMock("@/services/supabase-server", () => ({
      getSupabaseServer: vi.fn(async () => ({
        auth: {
          getUser: vi.fn(async () => ({
            data: { user: { id: USER_ID, email: "student@uni.edu" } },
          })),
        },
      })),
      getSupabaseAdmin: vi.fn(() => ({
        from: vi.fn(() => ({
          upsert: vi.fn(async () => ({
            data: null,
            error: { message: "permission denied for table payment_events" },
          })),
        })),
      })),
    }));

    const { POST } = await import("@/app/api/checkout/pix/route");
    const res = await POST(
      new Request("https://app.local/api/checkout/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: "boost" }),
      }),
    );

    expect(res.status).toBe(500);
    const json = (await res.json()) as { error?: string };
    expect(json.error).toBe("Erro interno ao registrar pagamento pendente.");
  });

  it("loadLocalState recovers cleanly from empty, corrupted JSON, and invalid version in localStorage", () => {
    const store = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
      removeItem: (k) => {
        store.delete(k);
      },
    };

    // Empty storage
    const emptyState = loadLocalState(storage);
    expect(emptyState.version).toBe(1);
    expect(emptyState.materials).toEqual([]);

    // Corrupted JSON
    storage.setItem(LOCAL_STORE_KEY, "{corrupted-json");
    const corruptedState = loadLocalState(storage);
    expect(corruptedState.version).toBe(1);
    expect(corruptedState.questions).toEqual([]);

    // Wrong schema version
    storage.setItem(LOCAL_STORE_KEY, JSON.stringify({ version: 999, materials: ["bad"] }));
    const wrongVersionState = loadLocalState(storage);
    expect(wrongVersionState.version).toBe(1);
    expect(wrongVersionState.materials).toEqual([]);
  });

  it("src/middleware.ts attaches all required security headers on SSR and API routes", async () => {
    mockNextServer();
    const { middleware } = await import("@/middleware");
    const res = middleware({} as never);

    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(res.headers.get("Permissions-Policy")).toBe(
      "camera=(self), microphone=(self), geolocation=()",
    );
    expect(res.headers.get("X-DNS-Prefetch-Control")).toBe("off");
  });

  it("generate-faceless-scripts.mjs validates 10 locales in --dry-run ignoring ELEVENLABS_API_KEY and rejects bad --locale/--id", () => {
    const scriptPath = path.join(ROOT, "marketing/automations/generate-faceless-scripts.mjs");
    expect(fs.existsSync(scriptPath)).toBe(true);

    const out = execFileSync(process.execPath, [scriptPath, "--dry-run"], {
      cwd: ROOT,
      env: { ...process.env, ELEVENLABS_API_KEY: "xi-dummy-key-should-be-ignored" },
      encoding: "utf8",
    });
    expect(out).toContain("DRY-RUN");
    expect(out).toContain("R$ 0");
    expect(out).toContain("10 locales (0 errors");

    expect(() =>
      execFileSync(process.execPath, [scriptPath, "--locale=xx-INVALID"], {
        cwd: ROOT,
        stdio: "pipe",
      }),
    ).toThrow();

    expect(() =>
      execFileSync(process.execPath, [scriptPath, "--id=does-not-exist"], {
        cwd: ROOT,
        stdio: "pipe",
      }),
    ).toThrow();
  });
});
