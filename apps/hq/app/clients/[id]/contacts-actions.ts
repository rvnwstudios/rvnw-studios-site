"use server";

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

export async function createContact(clientId: string, formData: FormData) {
  const name = field(formData, "name");
  if (!name) {
    throw new Error("Contact name is required");
  }

  const supabase = await createClient();
  const actor = await currentActor(supabase);

  const { data, error } = await supabase
    .from("contacts")
    .insert({
      client_id: clientId,
      name,
      email: field(formData, "email"),
      phone: field(formData, "phone"),
      role: field(formData, "role"),
      is_primary: false,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(`createContact failed: ${error.message}`);
  }

  await logEvent({
    actor,
    verb: "created",
    entityType: "contact",
    entityId: data.id,
    clientId,
    visibleToClient: false,
  });

  revalidatePath(`/clients/${clientId}`);
}

export async function updateContact(
  clientId: string,
  contactId: string,
  formData: FormData,
) {
  const name = field(formData, "name");
  if (!name) {
    throw new Error("Contact name is required");
  }

  const supabase = await createClient();
  const actor = await currentActor(supabase);

  const { error } = await supabase
    .from("contacts")
    .update({
      name,
      email: field(formData, "email"),
      phone: field(formData, "phone"),
      role: field(formData, "role"),
    })
    .eq("id", contactId);

  if (error) {
    throw new Error(`updateContact failed: ${error.message}`);
  }

  await logEvent({
    actor,
    verb: "updated",
    entityType: "contact",
    entityId: contactId,
    clientId,
    visibleToClient: false,
  });

  revalidatePath(`/clients/${clientId}`);
}

// Exclusivity (only one primary contact per client) is enforced here, not
// by a DB constraint — Phase 1 has no partial-unique-index migration for
// it yet. Two sequential updates, not atomic, acceptable for a
// single-admin internal tool.
export async function setPrimaryContact(clientId: string, contactId: string) {
  const supabase = await createClient();
  const actor = await currentActor(supabase);

  const { error: clearError } = await supabase
    .from("contacts")
    .update({ is_primary: false })
    .eq("client_id", clientId)
    .neq("id", contactId);

  if (clearError) {
    throw new Error(`setPrimaryContact failed: ${clearError.message}`);
  }

  const { error: setError } = await supabase
    .from("contacts")
    .update({ is_primary: true })
    .eq("id", contactId);

  if (setError) {
    throw new Error(`setPrimaryContact failed: ${setError.message}`);
  }

  await logEvent({
    actor,
    verb: "set_primary",
    entityType: "contact",
    entityId: contactId,
    clientId,
    visibleToClient: false,
  });

  revalidatePath(`/clients/${clientId}`);
}
