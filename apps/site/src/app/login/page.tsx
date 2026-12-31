import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { RMark } from "@/components/RMark";

// The client portal isn't built yet. This route stays as a plain notice
// (no form, no password field) so anyone holding an old link lands
// somewhere honest instead of on a fake sign-in.
export const metadata: Metadata = {
  title: "Client Portal — RVNW Studios",
  description: "The RVNW Studios client portal isn't open yet.",
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <>
      <Nav />
      <main className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-ink px-6 pt-[104px] pb-20 sm:px-8 sm:pt-[128px] md:min-h-[calc(100vh-68px)] md:px-12 lg:px-20">
        <div className="w-full max-w-[440px] text-center">
          <RMark size={32} className="mx-auto mb-8 h-8 w-8" />
          <h1 className="mb-4 font-display text-2xl font-semibold text-balance text-paper sm:text-[28px]">
            The client portal isn&apos;t open yet.
          </h1>
          <p className="font-body text-base leading-relaxed text-grid">
            Current clients can reach Marcos directly at{" "}
            <a
              href="mailto:hello@rvnwstudios.com"
              className="text-paper underline underline-offset-4"
            >
              hello@rvnwstudios.com
            </a>
            .
          </p>
          <p className="mt-8 font-body text-sm text-grid">
            Not a client yet?{" "}
            <Link href="/start-a-project" className="text-paper underline underline-offset-4">
              Start a project
            </Link>
            .
          </p>
        </div>
      </main>
      <Footer showAvailableBadge={false} />
    </>
  );
}
