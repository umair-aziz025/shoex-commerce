import { HomeShell } from "@/components/HomeShell";

// The catalogue is read per request from PostgreSQL.
export const dynamic = "force-dynamic";

export default function HomePage() {
  return <HomeShell />;
}
