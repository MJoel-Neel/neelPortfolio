import { beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { adminChallenges, adminSessions, adminUsers } from "@/lib/db/schema";
import { MFA_MAX_ATTEMPTS, MFA_TTL_MS, RESET_TTL_MS, consumeResetToken, createMfaChallenge, createResetToken, isResetTokenValid, verifyMfaChallenge } from "@/lib/auth/challenges";
import { changePassword, resetPassword, setMfa } from "@/lib/auth/account";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSessionRecord, findSessionByToken } from "@/lib/auth/session-core";
import { buildMfaMail, buildResetMail } from "@/lib/mail";

const PASSWORD = "Ancien-Passe-2026!";
let userId = "";

beforeEach(async () => {
  await getDb().execute(sql`TRUNCATE admin_challenges, admin_sessions, admin_users RESTART IDENTITY CASCADE`);
  const [u] = await getDb().insert(adminUsers).values({ email: "admin@exemple.fr", passwordHash: await hashPassword(PASSWORD) }).returning();
  userId = u.id;
});

describe("MFA par e-mail", () => {
  it("accepte le bon code une seule fois", async () => {
    const c = await createMfaChallenge(userId);
    expect(c.code).toMatch(/^\d{6}$/);
    expect(await verifyMfaChallenge(c.token, c.code)).toEqual({ ok: true, userId });
    expect(await verifyMfaChallenge(c.token, c.code)).toEqual({ ok: false, reason: "expired" }); // usage unique
  });
  it("ne stocke ni le jeton ni le code en clair", async () => {
    const c = await createMfaChallenge(userId);
    const [row] = await getDb().select().from(adminChallenges);
    expect(JSON.stringify(row)).not.toContain(c.token);
    expect(JSON.stringify(row)).not.toContain(c.code);
  });
  it("refuse un mauvais code puis verrouille après trop d'essais", async () => {
    const c = await createMfaChallenge(userId);
    const wrong = c.code === "000000" ? "111111" : "000000";
    for (let i = 1; i < MFA_MAX_ATTEMPTS; i++) expect(await verifyMfaChallenge(c.token, wrong)).toEqual({ ok: false, reason: "invalid" });
    expect(await verifyMfaChallenge(c.token, wrong)).toEqual({ ok: false, reason: "locked" });
    // Même le bon code ne passe plus : le défi est détruit.
    expect(await verifyMfaChallenge(c.token, c.code)).toEqual({ ok: false, reason: "expired" });
  });
  it("expire après 10 minutes", async () => {
    const now = new Date();
    const c = await createMfaChallenge(userId, now);
    expect(await verifyMfaChallenge(c.token, c.code, new Date(now.getTime() + MFA_TTL_MS + 1000))).toEqual({ ok: false, reason: "expired" });
  });
  it("un nouveau défi invalide le précédent", async () => {
    const a = await createMfaChallenge(userId);
    const b = await createMfaChallenge(userId);
    expect((await verifyMfaChallenge(a.token, a.code)).ok).toBe(false);
    expect((await verifyMfaChallenge(b.token, b.code)).ok).toBe(true);
  });
  it("refuse un code mal formé et un jeton inconnu", async () => {
    const c = await createMfaChallenge(userId);
    expect((await verifyMfaChallenge(c.token, "abc")).ok).toBe(false);
    expect(await verifyMfaChallenge("inconnu", "123456")).toEqual({ ok: false, reason: "expired" });
  });
  it("les e-mails contiennent le code / le lien et échappent le nom du site", () => {
    expect(buildMfaMail("a@b.fr", "123456", "<b>Site</b>").html).not.toContain("<b>Site</b>");
    expect(buildMfaMail("a@b.fr", "123456", "Site").text).toContain("123456");
    expect(buildResetMail("a@b.fr", "https://x.fr/r?token=abc", "Site").text).toContain("https://x.fr/r?token=abc");
  });
});

describe("mot de passe oublié", () => {
  it("lien valable, à usage unique", async () => {
    const t = await createResetToken(userId);
    expect(await isResetTokenValid(t)).toBe(true);
    expect(await consumeResetToken(t)).toBe(userId);
    expect(await consumeResetToken(t)).toBeNull();
    expect(await isResetTokenValid(t)).toBe(false);
  });
  it("expire après 30 minutes", async () => {
    const now = new Date();
    const t = await createResetToken(userId, now);
    expect(await consumeResetToken(t, new Date(now.getTime() + RESET_TTL_MS + 1000))).toBeNull();
  });
  it("un nouveau lien remplace l'ancien", async () => {
    const a = await createResetToken(userId);
    const b = await createResetToken(userId);
    expect(await isResetTokenValid(a)).toBe(false);
    expect(await isResetTokenValid(b)).toBe(true);
  });
  it("la réinitialisation change le mot de passe et révoque les sessions", async () => {
    const { token } = await createSessionRecord(userId);
    expect(await findSessionByToken(token)).not.toBeNull();
    expect(await resetPassword(userId, "Nouveau-Passe-2027!", "Nouveau-Passe-2027!")).toEqual({ ok: true });
    expect(await findSessionByToken(token)).toBeNull();
    const [u] = await getDb().select().from(adminUsers).where(eq(adminUsers.id, userId));
    expect(await verifyPassword("Nouveau-Passe-2027!", u.passwordHash)).toBe(true);
    expect(await verifyPassword(PASSWORD, u.passwordHash)).toBe(false);
  });
  it("refuse un mot de passe faible ou une confirmation différente", async () => {
    expect((await resetPassword(userId, "court", "court")).ok).toBe(false);
    expect((await resetPassword(userId, "Nouveau-Passe-2027!", "Autre-Passe-2027!")).ok).toBe(false);
  });
});

describe("compte", () => {
  it("changement de mot de passe : exige l'actuel, révoque les sessions", async () => {
    const { token } = await createSessionRecord(userId);
    expect((await changePassword(userId, "faux", "Nouveau-Passe-2027!", "Nouveau-Passe-2027!")).ok).toBe(false);
    expect((await changePassword(userId, PASSWORD, PASSWORD, PASSWORD)).ok).toBe(false); // identique
    expect(await changePassword(userId, PASSWORD, "Nouveau-Passe-2027!", "Nouveau-Passe-2027!")).toEqual({ ok: true });
    expect(await findSessionByToken(token)).toBeNull();
    expect(await getDb().select().from(adminSessions)).toHaveLength(0);
  });
  it("MFA : exige le mot de passe, et le SMTP pour l'activer", async () => {
    expect((await setMfa(userId, true, "faux")).ok).toBe(false);
    expect((await setMfa(userId, true, PASSWORD)).ok).toBe(true); // SMTP simulé dans vitest.config
    expect((await getDb().select().from(adminUsers))[0].mfaEnabled).toBe(true);
    expect((await setMfa(userId, false, PASSWORD)).ok).toBe(true);
  });
});
