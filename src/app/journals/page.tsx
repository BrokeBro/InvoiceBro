import { requireCurrentOrg } from "@/lib/auth";
import { listJournalEntries, listObservationTemplates } from "@/lib/data";
import { AppShell } from "@/components/app-shell";
import { JournalManager } from "@/components/journal-manager";

export default async function JournalsPage() {
  const { org, user } = await requireCurrentOrg();
  const [entries, templates] = await Promise.all([
    listJournalEntries(org.id),
    listObservationTemplates(org.id),
  ]);

  return (
    <AppShell org={org} user={user} current="/journals">
      <JournalManager entries={entries} templates={templates} />
    </AppShell>
  );
}
