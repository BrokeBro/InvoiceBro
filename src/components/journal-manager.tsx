"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { addJournalEntry, deleteJournalEntry } from "@/app/actions/journals";
import type { JournalEntry, ObservationTemplate } from "@/lib/types";

export function JournalManager({
  entries,
  templates,
}: {
  entries: JournalEntry[];
  templates: ObservationTemplate[];
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === entries.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(entries.map((e) => e.id)));
    }
  }

  function formatEntryForClipboard(entry: JournalEntry): string {
    const date = new Date(entry.createdAt);
    const ts = date.toLocaleString();
    const parts: string[] = [`[${ts}]`];

    if (entry.templateName) {
      parts.push(`Template: ${entry.templateName}`);
      const responses = Object.entries(entry.responses);
      if (responses.length > 0) {
        for (const [label, value] of responses) {
          parts.push(`  ${label}: ${value}`);
        }
      }
    }

    if (entry.note) {
      parts.push(entry.note);
    }

    return parts.join("\n");
  }

  async function copyEntryToClipboard(entry: JournalEntry) {
    const text = formatEntryForClipboard(entry);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
  }

  async function copySelected() {
    const selectedEntries = entries.filter((e) => selected.has(e.id));
    const text = selectedEntries.map(formatEntryForClipboard).join("\n\n---\n\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-lg font-semibold text-slate-900">Journal</h1>
        {selected.size > 0 && (
          <button
            type="button"
            onClick={copySelected}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            {copied
              ? "Copied!"
              : `Copy ${selected.size} note${selected.size === 1 ? "" : "s"}`}
          </button>
        )}
      </div>

      <JournalForm templates={templates} />

      {entries.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
          No journal entries yet. Add your first note above.
        </p>
      ) : (
        <>
          <div className="mt-6 mb-3 flex items-center gap-3">
            <button
              type="button"
              onClick={toggleAll}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
            >
              {selected.size === entries.length ? "Deselect all" : "Select all"}
            </button>
            {selected.size > 0 && (
              <span className="text-xs text-slate-500">
                {selected.size} selected
              </span>
            )}
          </div>

          <ul className="space-y-3">
            {entries.map((entry) => (
              <JournalCard
                key={entry.id}
                entry={entry}
                isSelected={selected.has(entry.id)}
                onToggle={() => toggleSelect(entry.id)}
                onCopy={() => copyEntryToClipboard(entry)}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function JournalForm({ templates }: { templates: ObservationTemplate[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [note, setNote] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [responses, setResponses] = useState<Record<string, string>>({});

  const template = templates.find((t) => t.id === selectedTemplateId);

  function handleTemplateChange(id: string) {
    setSelectedTemplateId(id);
    setResponses({});
  }

  function submit() {
    setError(null);
    const fd = new FormData();
    fd.set(
      "payload",
      JSON.stringify({
        note,
        templateId: selectedTemplateId || null,
        responses,
      }),
    );

    startTransition(async () => {
      const result = await addJournalEntry(fd);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNote("");
      setSelectedTemplateId("");
      setResponses({});
      router.refresh();
    });
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Note
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="Write a journal note..."
            className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:min-h-0 sm:py-2 sm:text-sm"
          />
        </div>

        {templates.length > 0 && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Observation template (optional)
            </label>
            <select
              value={selectedTemplateId}
              onChange={(e) => handleTemplateChange(e.target.value)}
              className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:min-h-0 sm:py-2 sm:text-sm"
            >
              <option value="">None</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {template && (
          <div className="space-y-4">
            {template.fields.map((field, fi) => (
              <div key={fi}>
                <p className="mb-1.5 text-sm font-medium text-slate-700">
                  {field.label}
                </p>
                <div className="flex flex-wrap gap-2">
                  {field.options.map((opt) => {
                    const isSelected = responses[field.label] === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setResponses((prev) => ({
                            ...prev,
                            [field.label]: opt,
                          }))
                        }
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                          isSelected
                            ? "border-blue-500 bg-blue-50 text-blue-700"
                            : "border-slate-300 text-slate-600 hover:border-slate-400"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {error && (
          <p className="rounded-md bg-red-50 px-3 py-1.5 text-xs text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={pending}
            onClick={submit}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            {pending ? "Saving..." : "Add entry"}
          </button>
        </div>
      </div>
    </div>
  );
}

function JournalCard({
  entry,
  isSelected,
  onToggle,
  onCopy,
}: {
  entry: JournalEntry;
  isSelected: boolean;
  onToggle: () => void;
  onCopy: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [justCopied, setJustCopied] = useState(false);

  function handleDelete() {
    if (!confirm("Delete this journal entry?")) return;
    startTransition(async () => {
      await deleteJournalEntry(entry.id);
      router.refresh();
    });
  }

  function handleCopy() {
    onCopy();
    setJustCopied(true);
    setTimeout(() => setJustCopied(false), 2000);
  }

  const responses = Object.entries(entry.responses);
  const date = new Date(entry.createdAt);

  return (
    <li
      className={`select-text rounded-xl border bg-white p-4 transition ${
        isSelected
          ? "border-blue-400 ring-2 ring-blue-100"
          : "border-slate-200"
      }`}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onToggle}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
        />

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-start justify-between gap-2">
            <p className="text-xs text-slate-400">
              {date.toLocaleDateString()} at{" "}
              {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </p>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="text-xs text-slate-400 transition hover:text-blue-600"
              >
                {justCopied ? "Copied!" : "Copy"}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={handleDelete}
                className="text-xs text-slate-400 transition hover:text-red-600 disabled:opacity-60"
              >
                Delete
              </button>
            </div>
          </div>

          {entry.templateName && (
            <p className="mb-1 text-xs font-medium text-slate-500">
              {entry.templateName}
            </p>
          )}

          {responses.length > 0 && (
            <dl className="mb-2 space-y-0.5">
              {responses.map(([label, value]) => (
                <div key={label} className="flex items-baseline gap-2 text-sm">
                  <dt className="text-slate-500">{label}:</dt>
                  <dd
                    className={`font-medium ${
                      value.toLowerCase() === "poor"
                        ? "text-red-600"
                        : value.toLowerCase() === "fair"
                          ? "text-amber-600"
                          : "text-slate-600"
                    }`}
                  >
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {entry.note && (
            <p className="whitespace-pre-wrap text-sm text-slate-700">
              {entry.note}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
