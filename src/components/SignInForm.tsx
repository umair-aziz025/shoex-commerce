"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";

/** Credentials form backed by Auth.js. Redirects to `next` after a successful sign-in. */
export function SignInForm({ next = "/" }: { next?: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const data = new FormData(e.currentTarget);
    const result = await signIn("credentials", {
      email: String(data.get("email")),
      password: String(data.get("password")),
      redirect: false,
    });
    if (result?.error) {
      setError("Email or password is incorrect.");
      setBusy(false);
      return;
    }
    window.location.href = next.startsWith("/") ? next : "/";
  }

  return (
    <form className="auth-form" onSubmit={submit} autoComplete="on">
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
      </label>
      <label>
        Password
        <input name="password" type="password" required autoComplete="current-password" placeholder="••••••••" />
      </label>
      <p className="error" role="alert">
        {error}
      </p>
      <button className="btn full" type="submit" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
