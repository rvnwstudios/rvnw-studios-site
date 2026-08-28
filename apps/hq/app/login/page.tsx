import type { Metadata } from "next";
import { RMark } from "@/components/RMark";
import { login } from "./actions";

export const metadata: Metadata = {
  title: "Sign In — RVNW HQ",
};

const inputClass =
  "w-full rounded-[2px] border border-[#2A2A28] bg-[#0A0A0A] px-4 py-3 font-body text-[15px] text-paper placeholder:text-[#5A5A56] outline-none transition-colors focus:border-hero focus-visible:ring-2 focus-visible:ring-hero/40";

const labelClass = "mb-2 block font-display text-[13px] font-semibold tracking-[0.02em] text-paper";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-ink px-6 py-20 sm:px-8">
      <div className="w-full max-w-[440px]">
        <div className="mb-10 flex flex-col items-center text-center">
          <RMark size={32} className="mb-6 h-8 w-8" />
          <span className="mb-3 block font-mono text-xs tracking-[0.15em] text-grid uppercase">
            Admin
          </span>
          <h1 className="font-display text-2xl font-semibold text-paper sm:text-[28px]">
            Sign In to RVNW HQ
          </h1>
        </div>

        <div className="border border-[#2A2A28] bg-[#111110] p-8 sm:p-10">
          <form action={login} className="flex flex-col gap-6">
            <div>
              <label htmlFor="email" className={labelClass}>
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="password" className={labelClass}>
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className={inputClass}
              />
            </div>

            {error && (
              <p className="font-body text-sm text-signal">
                Couldn&apos;t sign in. Check your credentials and try again.
              </p>
            )}

            <button
              type="submit"
              className="flex min-h-[44px] items-center justify-center rounded-full bg-hero px-8 py-4 font-mono text-[15px] font-semibold tracking-[0.03em] text-ink transition-colors hover:bg-[var(--color-hero-hover)]"
            >
              Sign In
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
