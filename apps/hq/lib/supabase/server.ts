import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Reads/writes the Supabase session via Next.js's cookies() API inside
// Server Components and Route Handlers only. Per ADR-03, Netlify Edge
// middleware cannot reliably refresh this session — every protected
// route must call getUser() itself rather than trusting middleware ran.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component that can't set cookies
            // (e.g. during static rendering). Safe to ignore as long as
            // a Server Action or Route Handler refreshes the session.
          }
        },
      },
    },
  );
}
