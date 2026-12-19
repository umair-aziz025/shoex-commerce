import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export type AuthedUser = { id: string; email?: string | null; role: string };

export async function currentUser(): Promise<AuthedUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  return {
    id: session.user.id,
    email: session.user.email,
    role: session.user.role ?? "customer",
  };
}

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

export function fail(message: string, status = 400) {
  return json({ error: message }, status);
}

/** Wraps a route handler with auth + admin checks and a consistent error boundary. */
export function adminRoute(handler: (req: NextRequest, user: AuthedUser) => Promise<Response>) {
  return async (req: NextRequest) => {
    try {
      const user = await currentUser();
      if (!user) return fail("Sign in required", 401);
      if (user.role !== "admin") return fail("Administrator access required", 403);
      return await handler(req, user);
    } catch (error) {
      console.error(error);
      return fail("Unable to complete request. Please retry.", 500);
    }
  };
}

export function userRoute(handler: (req: NextRequest, user: AuthedUser) => Promise<Response>) {
  return async (req: NextRequest) => {
    try {
      const user = await currentUser();
      if (!user) return fail("Sign in required", 401);
      return await handler(req, user);
    } catch (error) {
      console.error(error);
      return fail("Unable to complete request. Please retry.", 500);
    }
  };
}
