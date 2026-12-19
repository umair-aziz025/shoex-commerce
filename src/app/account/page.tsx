import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/api";

export const metadata: Metadata = { title: "shoeX | Account" };
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect("/signin?next=/account");

  return (
    <main className="auth-page">
      <div className="auth-card">
        <a className="logo" href="/">
          shoe<b>X</b>
        </a>
        <h1>
          Your account<span>.</span>
        </h1>
        <dl className="account-list">
          <div>
            <dt>Email</dt>
            <dd>{user.email ?? "—"}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>{user.role === "admin" ? "Store management" : "Customer"}</dd>
          </div>
        </dl>
        <div className="auth-actions">
          <a className="btn full" href="/">
            Back to store
          </a>
          {user.role === "admin" && (
            <a className="btn full dark" href="/admin">
              Store management
            </a>
          )}
          <form action="/api/auth/signout" method="post">
            <button className="link-btn" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
