import { login } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6">
      <h1 className="text-2xl font-semibold text-[color:var(--color-hero)]">
        RVNW HQ
      </h1>
      <form action={login} className="flex w-full max-w-xs flex-col gap-3">
        <input
          type="email"
          name="email"
          placeholder="Email"
          required
          className="rounded border border-[color:var(--color-grid)] px-3 py-2"
        />
        <input
          type="password"
          name="password"
          placeholder="Password"
          required
          className="rounded border border-[color:var(--color-grid)] px-3 py-2"
        />
        {error && (
          <p className="text-sm text-red-600">
            Couldn&apos;t sign in. Check your credentials and try again.
          </p>
        )}
        <button
          type="submit"
          className="rounded bg-[color:var(--color-hero)] px-3 py-2 font-medium text-white"
        >
          Sign in
        </button>
      </form>
    </div>
  );
}
