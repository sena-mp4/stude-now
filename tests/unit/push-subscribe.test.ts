import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) =>
      new Response(JSON.stringify(body), {
        status: init?.status ?? 200,
        headers: { "Content-Type": "application/json" },
      }),
  },
}));

const supabaseMocks = vi.hoisted(() => ({
  getSupabaseServer: vi.fn(async () => null as unknown),
}));

vi.mock("@/services/supabase-server", () => supabaseMocks);

import { POST } from "@/app/api/push/subscribe/route";

function makePushRequest(endpoint: string) {
  return new Request("https://stude.now/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint,
      p256dh: "BOr4TestPublicKey1234567890abcdef",
      auth: "authSecret123",
    }),
  });
}

describe("POST /api/push/subscribe", () => {
  beforeEach(() => {
    supabaseMocks.getSupabaseServer.mockReset();
    supabaseMocks.getSupabaseServer.mockResolvedValue(null);
  });

  it.each([
    "https://[::127.0.0.1]/push",
    "https://[64:ff9b::127.0.0.1]/push",
    "https://[2002:7f00:0001::]/push",
    "https://[fec0::1]/push",
    "https://127.0.0.1.nip.io/push",
    "https://127-0-0-1.sslip.io/push",
    "https://localtest.me/push",
    "https://lvh.me/push",
    "https://0x7f000001/push",
    "https://user:pass@fcm.googleapis.com/x",
    "https://fcm.googleapis.com:8443/x",
  ])("rejeita endpoint SSRF/invalido com 400: %s", async (endpoint) => {
    const res = await POST(makePushRequest(endpoint));
    expect(res.status).toBe(400);
    expect(supabaseMocks.getSupabaseServer).not.toHaveBeenCalled();
  });

  it("aceita endpoint FCM valido e prossegue para verificacao Supabase (503 / 401 / 200)", async () => {
    const validEndpoint = "https://fcm.googleapis.com/fcm/send/abc1234567890";

    // 503 when Supabase is not configured
    supabaseMocks.getSupabaseServer.mockResolvedValueOnce(null);
    const res503 = await POST(makePushRequest(validEndpoint));
    expect(res503.status).toBe(503);

    // 401 when unauthenticated
    supabaseMocks.getSupabaseServer.mockResolvedValueOnce({
      auth: { getUser: vi.fn(async () => ({ data: { user: null } })) },
    });
    const res401 = await POST(makePushRequest(validEndpoint));
    expect(res401.status).toBe(401);

    // 200 when authenticated and upsert succeeds
    const upsert = vi.fn(async () => ({ error: null }));
    const from = vi.fn(() => ({ upsert }));
    supabaseMocks.getSupabaseServer.mockResolvedValueOnce({
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: { id: "11111111-1111-4111-8111-111111111111" } },
        })),
      },
      from,
    });
    const res200 = await POST(makePushRequest(validEndpoint));
    expect(res200.status).toBe(200);
    expect(from).toHaveBeenCalledWith("push_subscriptions");
    expect(upsert).toHaveBeenCalledTimes(1);
  });
});
