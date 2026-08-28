"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { logEvent } from "@/lib/events";

function field(formData: FormData, key: string): string | null {
  const value = formData.get(key);
  if (typeof value !== "string" || value.trim() === "") return null;
  return value.trim();
}

async function currentActor(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.email ?? "unknown";
}

export async function createClientRecord(formData: FormData) {
  const name = field(formData, "name");
  if (!name) {
    throw new Error("Client name is required");
  }

  const supabase = await createClient();
  const actor = await currentActor(supabase);

  const { data, error } = await supabase
    .from("clients")
    .insert({
      name,
      industry: field(formData, "industry"),
      website: field(formData, "website"),
      location: field(formData, "location"),
      description: field(formData, "description"),
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(`createClientRecord failed: ${error.message}`);
  }

  await logEvent({
    actor,
    verb: "created",
    entityType: "client",
    entityId: data.id,
    visibleToClient: false,
  });

  revalidatePath("/clients");
  redirect(`/clients/${data.id}`);
}

export async function updateClientRecord(id: string, formData: FormData) {
  const name = field(formData, "name");
  if (!name) {
    throw new Error("Client name is required");
  }

  const supabase = await createClient();
  const actor = await currentActor(supabase);

  const { error } = await supabase
    .from("clients")
    .update({
      name,
      industry: field(formData, "industry"),
      website: field(formData, "website"),
      location: field(formData, "location"),
      description: field(formData, "description"),
    })
    .eq("id", id);

  if (error) {
    throw new Error(`updateClientRecord failed: ${error.message}`);
  }

  await logEvent({
    actor,
    verb: "updated",
    entityType: "client",
    entityId: id,
    visibleToClient: false,
  });

  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
}
