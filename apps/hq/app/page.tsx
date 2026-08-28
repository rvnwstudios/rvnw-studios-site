import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { logout } from "./logout/actions";

// Session check happens here, in the Server Component itself — not in
// middleware. Per ADR-03, Netlify Edge middleware's Supabase cookie
// handling is best-effort, so no route may depend on it having run.
export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-3xl font-semibold text-[color:var(--color-hero)]">
        RVNW HQ
      </h1>
      <p className="text-sm text-[color:var(--color-grid)]">
        Signed in as {user.email}
      </p>
      <Link
        href="/clients"
        className="font-mono text-xs tracking-[0.15em] text-grid uppercase underline underline-offset-4"
      >
        Clients
      </Link>
      <form action={logout}>
        <button
          type="submit"
          className="rounded border border-[color:var(--color-grid)] px-3 py-2 text-sm"
        >
          Sign out
        </button>
      </form>
    </div>
  );
}
