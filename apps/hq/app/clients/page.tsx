import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { listClients } from "@/lib/clients";
import { createClientRecord } from "./actions";

export const metadata: Metadata = {
  title: "Clients — RVNW HQ",
};

const inputClass =
  "w-full rounded-[2px] border border-[#2A2A28] bg-[#0A0A0A] px-4 py-3 font-body text-[15px] text-paper placeholder:text-[#5A5A56] outline-none transition-colors focus:border-hero focus-visible:ring-2 focus-visible:ring-hero/40";

const labelClass =
  "mb-2 block font-display text-[13px] font-semibold tracking-[0.02em] text-paper";

export default async function ClientsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const clients = await listClients();

  return (
    <main className="mx-auto max-w-2xl px-6 py-16 sm:px-8">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-paper">
          Clients
        </h1>
        <Link
          href="/"
          className="font-mono text-xs tracking-[0.15em] text-grid uppercase"
        >
          ← Home
        </Link>
      </div>

      <ul className="mb-12 flex flex-col divide-y divide-[#2A2A28] border border-[#2A2A28]">
        {clients.length === 0 && (
          <li className="px-4 py-3 font-body text-sm text-grid">
            No clients yet.
          </li>
        )}
        {clients.map((client) => (
          <li key={client.id}>
            <Link
              href={`/clients/${client.id}`}
              className="flex items-center justify-between px-4 py-3 font-body text-sm text-paper transition-colors hover:bg-[#111110]"
            >
              <span>{client.name}</span>
              <span className="text-grid">{client.industry ?? ""}</span>
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="mb-4 font-display text-lg font-semibold text-paper">
        New client
      </h2>
      <form action={createClientRecord} className="flex flex-col gap-4">
        <div>
          <label htmlFor="name" className={labelClass}>
            Name
          </label>
          <input id="name" name="name" type="text" required className={inputClass} />
        </div>
        <div>
          <label htmlFor="industry" className={labelClass}>
            Industry
          </label>
          <input id="industry" name="industry" type="text" className={inputClass} />
        </div>
        <div>
          <label htmlFor="website" className={labelClass}>
            Website
          </label>
          <input id="website" name="website" type="text" className={inputClass} />
        </div>
        <div>
          <label htmlFor="location" className={labelClass}>
            Location
          </label>
          <input id="location" name="location" type="text" className={inputClass} />
        </div>
        <div>
          <label htmlFor="description" className={labelClass}>
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            className={inputClass}
          />
        </div>
        <button
          type="submit"
          className="flex min-h-[44px] items-center justify-center rounded-full bg-hero px-8 py-4 font-mono text-[15px] font-semibold tracking-[0.03em] text-ink transition-colors hover:bg-[var(--color-hero-hover)] self-start"
        >
          Create
        </button>
      </form>
    </main>
  );
}
