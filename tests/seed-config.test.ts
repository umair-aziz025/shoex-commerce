import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { getSeedConfig } from "../prisma/seed-config";

const secret = () => randomBytes(24).toString("base64url");
const adminEnv = () => ({ ADMIN_EMAIL: "owner@example.test", ADMIN_PASSWORD: secret() });

describe("explicit account seed configuration", () => {
  it("requires configured admin credentials", () => {
    expect(() => getSeedConfig({})).toThrow(/ADMIN_EMAIL/);
    expect(() => getSeedConfig({ ADMIN_EMAIL: "owner@example.test" })).toThrow(/ADMIN_PASSWORD/);
  });

  it("does not create a default customer or rotate passwords", () => {
    const result = getSeedConfig(adminEnv());
    expect(result.accounts.map((a) => a.role)).toEqual(["admin"]);
    expect(result.rotatePasswords).toBe(false);
  });

  it("accepts an explicitly configured customer and normalizes email", () => {
    const result = getSeedConfig({ ...adminEnv(), CUSTOMER_EMAIL: " Shopper@Example.Test ", CUSTOMER_PASSWORD: secret() });
    expect(result.accounts[1]).toMatchObject({ email: "shopper@example.test", role: "customer" });
  });

  it("rejects incomplete customer configuration", () => {
    expect(() => getSeedConfig({ ...adminEnv(), CUSTOMER_EMAIL: "shopper@example.test" })).toThrow(/CUSTOMER_PASSWORD/);
    expect(() => getSeedConfig({ ...adminEnv(), CUSTOMER_PASSWORD: secret() })).toThrow(/CUSTOMER_EMAIL/);
  });

  it("rejects invalid email and short or oversized passwords", () => {
    expect(() => getSeedConfig({ ...adminEnv(), ADMIN_EMAIL: "invalid" })).toThrow(/email/);
    expect(() => getSeedConfig({ ...adminEnv(), ADMIN_PASSWORD: "short" })).toThrow(/12/);
    expect(() => getSeedConfig({ ...adminEnv(), ADMIN_PASSWORD: "é".repeat(37) })).toThrow(/72/);
  });

  it("rejects shared email addresses and shared passwords", () => {
    const env = adminEnv();
    expect(() => getSeedConfig({ ...env, CUSTOMER_EMAIL: "OWNER@example.test", CUSTOMER_PASSWORD: secret() })).toThrow(/different email/);
    expect(() => getSeedConfig({ ...env, CUSTOMER_EMAIL: "other@example.test", CUSTOMER_PASSWORD: env.ADMIN_PASSWORD })).toThrow(/different passwords/);
  });

  it("enables rotation only with explicit consent", () => {
    expect(getSeedConfig({ ...adminEnv(), SEED_ROTATE_PASSWORDS: "true" }).rotatePasswords).toBe(true);
    expect(() => getSeedConfig({ ...adminEnv(), SEED_ROTATE_PASSWORDS: "yes" })).toThrow(/true or false/);
  });
});
