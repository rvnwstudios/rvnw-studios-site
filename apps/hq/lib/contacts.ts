import { createClient } from "@/lib/supabase/server";

export type Contact = {
  id: string;
  client_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string | null;
  is_primary: boolean;
};

export async function listContactsForClient(
  clientId: string,
): Promise<Contact[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contacts")
    .select("id, client_id, name, email, phone, role, is_primary")
    .eq("client_id", clientId)
    .order("is_primary", { ascending: false })
    .order("name");

  if (error) {
    throw new Error(`listContactsForClient failed: ${error.message}`);
  }

  return data;
}
