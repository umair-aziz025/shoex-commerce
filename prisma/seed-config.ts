type Env = Record<string, string | undefined>;

export type SeedAccount = {
  email: string;
  password: string;
  role: "admin" | "customer";
  name: string;
};

function account(env: Env, role: SeedAccount["role"], required: boolean): SeedAccount | null {
  const prefix = role === "admin" ? "ADMIN" : "CUSTOMER";
  const email = (env[`${prefix}_EMAIL`] ?? "").trim().toLowerCase();
  const password = env[`${prefix}_PASSWORD`] ?? "";

  if (!required && !email && !password) return null;
  if (!email || !password) throw new Error(`Set both ${prefix}_EMAIL and ${prefix}_PASSWORD before seeding.`);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`${prefix}_EMAIL must be a valid email address.`);
  if (password.trim().length < 12 || Buffer.byteLength(password, "utf8") > 72) {
    throw new Error(`${prefix}_PASSWORD must contain at least 12 non-padding characters and at most 72 UTF-8 bytes (bcrypt limit).`);
  }
  return { email, password, role, name: role === "admin" ? "Store Manager" : "Store Customer" };
}

/** Validate the complete configuration before any database writes. */
export function getSeedConfig(env: Env) {
  const admin = account(env, "admin", true)!;
  const customer = account(env, "customer", false);
  if (customer && admin.email === customer.email) {
    throw new Error("Admin and customer accounts must have different email addresses.");
  }
  if (customer && admin.password === customer.password) {
    throw new Error("Admin and customer accounts must use different passwords.");
  }
  const rotation = (env.SEED_ROTATE_PASSWORDS ?? "").trim().toLowerCase();
  if (rotation && rotation !== "true" && rotation !== "false") {
    throw new Error("SEED_ROTATE_PASSWORDS must be true or false.");
  }
  return { accounts: customer ? [admin, customer] : [admin], rotatePasswords: rotation === "true" };
}
