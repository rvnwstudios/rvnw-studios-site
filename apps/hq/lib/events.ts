import { createClient } from "@/lib/supabase/server";

type LogEventInput = {
  actor: string;
  verb: string;
  entityType: string;
  entityId: string;
  projectId?: string;
  clientId?: string;
  visibleToClient: boolean;
};

// The one function every server action calls when it mutates state.
// Feeds Today's "since you were away", the project Timeline, and the
// client portal activity feed — see roadmap §5.
export async function logEvent(input: LogEventInput): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("events").insert({
    actor: input.actor,
    verb: input.verb,
    entity_type: input.entityType,
    entity_id: input.entityId,
    project_id: input.projectId ?? null,
    client_id: input.clientId ?? null,
    visible_to_client: input.visibleToClient,
  });

  if (error) {
    throw new Error(`logEvent failed: ${error.message}`);
  }
}
