import { createClient } from "@/lib/supabase/server";

export type Client = {
  id: string;
  name: string;
  industry: string | null;
  website: string | null;
  location: string | null;
  description: string | null;
  logo_url: string | null;
  created_at: string;
};

const CLIENT_COLUMNS =
  "id, name, industry, website, location, description, logo_url, created_at";

export async function listClients(): Promise<Client[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .select(CLIENT_COLUMNS)
    .order("name");

  if (error) {
    throw new Error(`listClients failed: ${error.message}`);
  }

  return data;
}

export async function getClient(id: string): Promise<Client | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .select(CLIENT_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`getClient failed: ${error.message}`);
  }

  return data;
}
