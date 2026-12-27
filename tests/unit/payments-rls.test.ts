import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const USER_C = "33333333-3333-4333-8333-333333333333";

let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  const shimSql = fs.readFileSync(
    path.resolve(process.cwd(), "tests/unit/fixtures/auth-shim.sql"),
    "utf8",
  );
  const m1Sql = fs.readFileSync(
    path.resolve(process.cwd(), "supabase/migrations/0001_init.sql"),
    "utf8",
  );
  const m2Sql = fs.readFileSync(
    path.resolve(process.cwd(), "supabase/migrations/0002_materials_payments.sql"),
    "utf8",
  );

  await db.exec(shimSql);
  await db.exec(m1Sql);

  // Simula usuario criado antes da 0002 (com email ainda null em profiles)
  await db.exec(`insert into auth.users (id, email) values ('${USER_A}', 'a@stude.now');`);

  await db.exec(m2Sql);

  // Novo usuario criado depois da 0002 (dispara trigger atualizado)
  await db.exec(`
    insert into auth.users (id, email) values
      ('${USER_B}', 'b@stude.now'),
      ('${USER_C}', 'c@stude.now');
  `);
});

afterAll(async () => {
  await db.close();
});

async function asRole(role: "anon" | "authenticated", userId: string | null, sql: string) {
  await db.exec("begin");
  try {
    await db.exec(`set local role ${role};`);
    if (userId) {
      await db.exec(`select set_config('request.jwt.claim.sub', '${userId}', true);`);
    } else {
      await db.exec(`select set_config('request.jwt.claim.sub', '', true);`);
    }
    const res = await db.exec(sql);
    await db.exec("commit");
    return res;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

async function asServiceRole(sql: string) {
  await db.exec("begin");
  try {
    await db.exec("set local role service_role;");
    const res = await db.exec(sql);
    await db.exec("commit");
    return res;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

describe("Migracao 0002: materials, payment_events, profiles.email e activate_plan_from_payment", () => {
  it("faz backfill de profiles.email e popula email no trigger de novos usuarios", async () => {
    const res = await db.exec(
      `select id, email from public.profiles where id in ('${USER_A}', '${USER_B}') order by email asc;`,
    );
    expect(res[0].rows).toEqual([
      { id: USER_A, email: "a@stude.now" },
      { id: USER_B, email: "b@stude.now" },
    ]);

    // Usuario autenticado continua impedido de mutar email, plan ou flags de notificacao
    await expect(
      asRole("authenticated", USER_A, "update public.profiles set email = 'hack@evil.com';"),
    ).rejects.toThrow(/permission denied/i);
    await expect(
      asRole("authenticated", USER_A, "update public.profiles set plan_ends_at = now() + interval '365 days';"),
    ).rejects.toThrow(/permission denied/i);
  });

  it("isola public.materials por usuario e vincula questions.material_id com on delete set null", async () => {
    const matId = "44444444-4444-4444-8444-444444444444";

    await asRole(
      "authenticated",
      USER_A,
      `insert into public.materials (id, user_id, kind, label, content_hash, excerpt, status)
       values ('${matId}', '${USER_A}', 'nota', 'Resumo Piaget', '${"a".repeat(64)}', 'Esquemas e acomodacao', 'ready');`,
    );

    await asRole(
      "authenticated",
      USER_A,
      `insert into public.questions (user_id, material_id, content_hash, title_tag, stem, hint, options, correct_index, explanation, source_excerpt, has_latex)
       values ('${USER_A}', '${matId}', '${"a".repeat(64)}', 'Piaget', 'Enunciado vinculado ao material.', 'Dica', '["A","B","C","D","E"]'::jsonb, 0, 'Exp', 'Trecho', false);`,
    );

    const bRows = await asRole("authenticated", USER_B, "select id from public.materials;");
    expect(bRows[bRows.length - 1].rows).toHaveLength(0);

    await expect(
      asRole(
        "authenticated",
        USER_B,
        `insert into public.materials (user_id, kind, label, content_hash)
         values ('${USER_A}', 'pdf', 'Invasao', '${"b".repeat(64)}');`,
      ),
    ).rejects.toThrow(/row-level security/i);

    await asRole("authenticated", USER_A, `delete from public.materials where id = '${matId}';`);
    const qAfter = await asRole("authenticated", USER_A, "select material_id from public.questions;");
    expect((qAfter[qAfter.length - 1].rows[0] as { material_id: string | null }).material_id).toBeNull();
  });

  it("payment_events: leitura somente pelo dono, bloqueio para anon e on delete set null ao excluir usuario", async () => {
    await asServiceRole(`
      insert into public.payment_events (external_id, user_id, plan_id, amount_cents, status, raw_payload)
      values ('bill_c_1', '${USER_C}', 'boost', 1490, 'pending', '{"status":"PENDING"}'::jsonb);
    `);

    const cOwn = await asRole("authenticated", USER_C, "select external_id, status from public.payment_events;");
    expect(cOwn[cOwn.length - 1].rows).toEqual([{ external_id: "bill_c_1", status: "pending" }]);

    const bOther = await asRole("authenticated", USER_B, "select external_id from public.payment_events;");
    expect(bOther[bOther.length - 1].rows).toHaveLength(0);

    await expect(
      asRole(
        "authenticated",
        USER_C,
        `insert into public.payment_events (external_id, user_id, plan_id, amount_cents, status)
         values ('bill_forged', '${USER_C}', 'anual', 11990, 'paid');`,
      ),
    ).rejects.toThrow(/permission denied/i);

    await expect(
      asRole("anon", null, "select * from public.payment_events;"),
    ).rejects.toThrow(/permission denied/i);

    // Exclusao LGPD do usuario C preserva registro financeiro anonimizado (user_id = null)
    await db.exec(`delete from auth.users where id = '${USER_C}';`);
    const audit = await asServiceRole(
      `select external_id, user_id from public.payment_events where external_id = 'bill_c_1';`,
    );
    expect(audit[audit.length - 1].rows).toEqual([{ external_id: "bill_c_1", user_id: null }]);
  });

  it("activate_plan_from_payment: bloqueado para authenticated, checa dono/plano, ativa e e idempotente", async () => {
    await expect(
      asRole(
        "authenticated",
        USER_A,
        `select public.activate_plan_from_payment('bill_hack', '${USER_A}', 'anual', 11990, 365);`,
      ),
    ).rejects.toThrow(/permission denied/i);

    // Cria linha pending pertencente a USER_A no plano 'mensal'
    await asServiceRole(`
      insert into public.payment_events (external_id, user_id, plan_id, amount_cents, status)
      values ('bill_a_mensal', '${USER_A}', 'mensal', 2490, 'pending');
    `);

    // Tentativa de ativar mesmo external_id para outro usuario ou outro plano falha (false)
    const wrongUser = await asServiceRole(
      `select public.activate_plan_from_payment('bill_a_mensal', '${USER_B}', 'mensal', 2490, 30) as ok;`,
    );
    expect((wrongUser[wrongUser.length - 1].rows[0] as { ok: boolean }).ok).toBe(false);

    const wrongPlan = await asServiceRole(
      `select public.activate_plan_from_payment('bill_a_mensal', '${USER_A}', 'anual', 2490, 365) as ok;`,
    );
    expect((wrongPlan[wrongPlan.length - 1].rows[0] as { ok: boolean }).ok).toBe(false);

    // Primeira ativacao legitima retorna true e define plan + plan_ends_at
    const first = await asServiceRole(
      `select public.activate_plan_from_payment('bill_a_mensal', '${USER_A}', 'mensal', 2490, 30, '{"event":"billing.paid"}'::jsonb) as ok;`,
    );
    expect((first[first.length - 1].rows[0] as { ok: boolean }).ok).toBe(true);

    const profileAfter1 = await db.exec(
      `select plan, plan_ends_at from public.profiles where id = '${USER_A}';`,
    );
    const row1 = profileAfter1[0].rows[0] as { plan: string; plan_ends_at: Date | string };
    expect(row1.plan).toBe("mensal");
    expect(row1.plan_ends_at).toBeTruthy();

    // Chamada duplicada com mesmo external_id retorna false e NAO estende plan_ends_at
    const dup = await asServiceRole(
      `select public.activate_plan_from_payment('bill_a_mensal', '${USER_A}', 'mensal', 2490, 30, '{"event":"billing.paid"}'::jsonb) as ok;`,
    );
    expect((dup[dup.length - 1].rows[0] as { ok: boolean }).ok).toBe(false);

    const profileAfter2 = await db.exec(
      `select plan_ends_at from public.profiles where id = '${USER_A}';`,
    );
    const row2 = profileAfter2[0].rows[0] as { plan_ends_at: Date | string };
    expect(new Date(row2.plan_ends_at).getTime()).toBe(new Date(row1.plan_ends_at).getTime());
  });
});
