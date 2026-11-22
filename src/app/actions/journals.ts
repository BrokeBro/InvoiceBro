"use server";

import { revalidatePath } from "next/cache";

import { requireCurrentOrg } from "@/lib/auth";
import { getObservationTemplate } from "@/lib/data";
import { adminDb } from "@/lib/firebase/admin";

type Result = { ok: true; id?: string } | { ok: false; error: string };

export async function addJournalEntry(formData: FormData): Promise<Result> {
  const { org } = await requireCurrentOrg();

  const raw = formData.get("payload");
  if (typeof raw !== "string") return { ok: false, error: "Missing payload" };

  let payload: {
    note?: string;
    templateId?: string | null;
    responses?: Record<string, string>;
  };
  try {
    payload = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Invalid payload" };
  }

  const note = (payload.note ?? "").trim();
  if (!note && !payload.templateId) {
    return { ok: false, error: "Enter a note or select a template" };
  }

  let templateName: string | null = null;
  if (payload.templateId) {
    const template = await getObservationTemplate(org.id, payload.templateId);
    if (!template) return { ok: false, error: "Template not found" };
    templateName = template.name;
  }

  const now = new Date().toISOString();
  const created = await adminDb()
    .collection(`organizations/${org.id}/journalEntries`)
    .add({
      note,
      templateId: payload.templateId ?? null,
      templateName,
      responses: payload.responses ?? {},
      createdAt: now,
    });

  revalidatePath("/journals");
  return { ok: true, id: created.id };
}

export async function deleteJournalEntry(entryId: string): Promise<Result> {
  const { org } = await requireCurrentOrg();

  await adminDb()
    .doc(`organizations/${org.id}/journalEntries/${entryId}`)
    .delete();

  revalidatePath("/journals");
  return { ok: true };
}
