import type { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getClient } from "@/lib/clients";
import { listContactsForClient } from "@/lib/contacts";
import { updateClientRecord } from "../actions";
import { ContactsSection } from "./ContactsSection";

export const metadata: Metadata = {
  title: "Client — RVNW HQ",
};

const inputClass =
  "w-full rounded-[2px] border border-[#2A2A28] bg-[#0A0A0A] px-4 py-3 font-body text-[15px] text-paper placeholder:text-[#5A5A56] outline-none transition-colors focus:border-hero focus-visible:ring-2 focus-visible:ring-hero/40";

const labelClass =
  "mb-2 block font-display text-[13px] font-semibold tracking-[0.02em] text-paper";

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const client = await getClient(id);
  if (!client) {
    notFound();
  }

  const contacts = await listContactsForClient(id);

  const updateWithId = updateClientRecord.bind(null, id);

  return (
    <main className="mx-auto max-w-2xl px-6 py-16 sm:px-8">
      <Link
        href="/clients"
        className="mb-8 inline-block font-mono text-xs tracking-[0.15em] text-grid uppercase"
      >
        ← Clients
      </Link>
      <h1 className="mb-8 font-display text-2xl font-semibold text-paper">
        {client.name}
      </h1>

      <form action={updateWithId} className="flex flex-col gap-4">
        <div>
          <label htmlFor="name" className={labelClass}>
            Name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            defaultValue={client.name}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="industry" className={labelClass}>
            Industry
          </label>
          <input
            id="industry"
            name="industry"
            type="text"
            defaultValue={client.industry ?? ""}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="website" className={labelClass}>
            Website
          </label>
          <input
            id="website"
            name="website"
            type="text"
            defaultValue={client.website ?? ""}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="location" className={labelClass}>
            Location
          </label>
          <input
            id="location"
            name="location"
            type="text"
            defaultValue={client.location ?? ""}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="description" className={labelClass}>
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            defaultValue={client.description ?? ""}
            className={inputClass}
          />
        </div>
        <button
          type="submit"
          className="flex min-h-[44px] items-center justify-center rounded-full bg-hero px-8 py-4 font-mono text-[15px] font-semibold tracking-[0.03em] text-ink transition-colors hover:bg-[var(--color-hero-hover)] self-start"
        >
          Save
        </button>
      </form>

      <ContactsSection clientId={id} contacts={contacts} />
    </main>
  );
}
