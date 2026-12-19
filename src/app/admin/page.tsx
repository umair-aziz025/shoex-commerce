import { AdminShell } from "@/components/admin/AdminShell";
import { currentUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await currentUser();

  if (!user) {
    return (
      <div className="gate">
        <h2>Admin access required.</h2>
        <p>Sign in with the store management account.</p>
        <a href="/signin?next=/admin">Sign in ↗</a>
      </div>
    );
  }

  if (user.role !== "admin") {
    return (
      <div className="gate">
        <h2>Admin access required.</h2>
        <p>This account does not have store management access.</p>
        <a href="/">Back to store ↗</a>
      </div>
    );
  }

  return <AdminShell />;
}
