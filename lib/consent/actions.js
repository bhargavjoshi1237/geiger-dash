"use server";

import { createAdminClient } from "@/utils/supabase/admin";
import { toConsentRecord } from "./record.mjs";

// Keeps proof of each analytics choice; anonymous visitors call this, so only known values are stored.
export async function recordConsentChoice(input) {
  const record = toConsentRecord(input);
  const supabase = createAdminClient();
  if (!record || !supabase) return { ok: false };

  const { error } = await supabase.from("consent_records").insert(record);
  if (error) console.error("[consent] insert failed", error.message);
  return { ok: !error };
}
