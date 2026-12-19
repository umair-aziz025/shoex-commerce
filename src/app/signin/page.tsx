import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { SignInForm } from "@/components/SignInForm";

export const metadata: Metadata = { title: "shoeX | Sign in" };
export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  const next = params.next?.startsWith("/") ? params.next : "/";
  const user = await currentUser();
  // A stale session can point at an account that no longer exists; don't trap the user in a redirect loop.
  if (user && (await prisma.user.findUnique({ where: { id: user.id }, select: { id: true } }))) redirect(next);

  return (
    <main className="auth-page">
      <div className="auth-card">
        <a className="logo" href="/">
          shoe<b>X</b>
        </a>
        <h1>
          Welcome back<span>.</span>
        </h1>
        <p>Sign in to check out, track orders and manage your saved picks.</p>
        <SignInForm next={next} />
        <a className="auth-link" href="/">
          Continue browsing ↗
        </a>
      </div>
    </main>
  );
}
