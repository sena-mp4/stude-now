import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";

let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  const shimSql = fs.readFileSync(
    path.resolve(process.cwd(), "tests/unit/fixtures/auth-shim.sql"),
    "utf8",
  );
  const migrationSql = fs.readFileSync(
    path.resolve(process.cwd(), "supabase/migrations/0001_init.sql"),
    "utf8",
  );
  await db.exec(shimSql);
  await db.exec(migrationSql);

  await db.exec(`
    insert into auth.users (id, email) values
      ('${USER_A}', 'a@exemplo.com'),
      ('${USER_B}', 'b@exemplo.com');
  `);
});

afterAll(async () => {
  await db.close();
});

async function asUser(userId: string, sql: string) {
  await db.exec("begin");
  try {
    await db.exec(`set local role authenticated; select set_config('request.jwt.claim.sub', '${userId}', true);`);
    const res = await db.exec(sql);
    await db.exec("commit");
    return res;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

describe("RLS & consume_credit (PGlite)", () => {
  it("isola questions entre usuario A e usuario B", async () => {
    await asUser(
      USER_A,
      `insert into public.questions (user_id, title_tag, stem, hint, options, correct_index, explanation, source_excerpt, has_latex)
       values ('${USER_A}', 'Piaget basico', 'Enunciado de teste do usuario A.', 'Dica', '["A","B","C","D","E"]'::jsonb, 1, 'Explicacao', 'Trecho', false);`,
    );

    const bSelect = await asUser(USER_B, "select id from public.questions;");
    expect(bSelect[bSelect.length - 1].rows).toHaveLength(0);

    const bUpdate = await asUser(
      USER_B,
      "update public.questions set title_tag = 'Invadido' returning id;",
    );
    expect(bUpdate[bUpdate.length - 1].rows).toHaveLength(0);
  });

  it("bloqueia leitura de question_caches para usuario autenticado", async () => {
    await expect(
      asUser(USER_B, "select * from public.question_caches;"),
    ).rejects.toThrow(/permission denied/i);
  });

  it("impede usuario de alterar a propria coluna plan em profiles", async () => {
    await expect(
      asUser(USER_A, "update public.profiles set plan = 'anual';"),
    ).rejects.toThrow(/permission denied/i);
  });

  it("consume_credit respeita limite, idempotencia por generation_id e refund_credit unico", async () => {
    const gen1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const gen2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

    // Move trial de B para o passado (Soft Wall)
    await db.exec(
      `update public.profiles set trial_ends_at = now() - interval '2 days', credits_used = 0, credits_period_start = now() where id = '${USER_B}';`,
    );

    const first = await asUser(USER_B, `select public.consume_credit('${gen1}', '${"a".repeat(64)}', 'psicologia') as ok;`);
    expect((first[first.length - 1].rows[0] as { ok: boolean }).ok).toBe(true);

    // Mesma generation_id nao cobra credito de novo e autoriza onda 2
    const idemp = await asUser(USER_B, `select public.consume_credit('${gen1}', '${"a".repeat(64)}', 'psicologia') as ok;`);
    expect((idemp[idemp.length - 1].rows[0] as { ok: boolean }).ok).toBe(true);

    const authOk = await asUser(USER_B, `select public.verify_generation_auth('${gen1}', '${"a".repeat(64)}', 'psicologia') as ok;`);
    expect((authOk[authOk.length - 1].rows[0] as { ok: boolean }).ok).toBe(true);

    // Outro envio no Soft Wall e bloqueado
    const second = await asUser(USER_B, `select public.consume_credit('${gen2}', '${"b".repeat(64)}', 'psicologia') as ok;`);
    expect((second[second.length - 1].rows[0] as { ok: boolean }).ok).toBe(false);

    // Estorno unico devolve 1 credito
    const refund1 = await asUser(USER_B, `select public.refund_credit('${gen1}') as ok;`);
    expect((refund1[refund1.length - 1].rows[0] as { ok: boolean }).ok).toBe(true);
    const refund2 = await asUser(USER_B, `select public.refund_credit('${gen1}') as ok;`);
    expect((refund2[refund2.length - 1].rows[0] as { ok: boolean }).ok).toBe(false);

    const retry = await asUser(USER_B, `select public.consume_credit('${gen2}', '${"b".repeat(64)}', 'psicologia') as ok;`);
    expect((retry[retry.length - 1].rows[0] as { ok: boolean }).ok).toBe(true);
  });
});
