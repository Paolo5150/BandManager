"use client";

import { useState } from "react";
import { createSet, deleteSet, type BandSet } from "@/lib/backend/sets";
import type { Song } from "@/lib/backend/songs";
import { formatDateTime } from "@/lib/date-format";
import { formatTotalDuration } from "@/lib/duration-format";
import SetEditor from "./set-editor";
import LoadingSpinner from "../loading-spinner";
import { PencilIcon, PrinterIcon, TrashIcon } from "../icons";
import PageHeader from "../page-header";

export default function SetsClient({ initialSets, songs }: { initialSets: BandSet[]; songs: Song[]; isAdmin: boolean }) {
  const [sets, setSets] = useState(initialSets); const [open, setOpen] = useState(false); const [editingSet, setEditingSet] = useState<BandSet | null>(null); const [message, setMessage] = useState(""); const [saving, setSaving] = useState(false);
  function printSet(set: BandSet) {
    const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character] ?? character);
    const items = set.items.map((item, index) => {
      if (item.type === "break") return `<li class="break"><span>Break${item.label ? `: ${escapeHtml(item.label)}` : ""}</span><small>${item.break_minutes ?? 0} min</small></li>`;
      const song = item.song ?? songs.find((candidate) => candidate.id === item.song_id);
      return `<li><span><b>${index + 1}.</b> ${escapeHtml(song?.title ?? "Song unavailable")}${song?.artist ? `<small>${escapeHtml(song.artist)}</small>` : ""}</span>${song?.duration_seconds ? `<small>${formatTotalDuration(song.duration_seconds)}</small>` : ""}</li>`;
    }).join("");
    const printWindow = window.open("", "_blank");
    if (!printWindow) { setMessage("Please allow pop-ups to print a set."); return; }
    printWindow.document.write(`<!doctype html><html><head><title>${escapeHtml(set.name)}</title><style>body{font-family:Arial,sans-serif;color:#17202a;max-width:760px;margin:48px auto;padding:0 28px}h1{font-size:28px;margin:0 0 8px}p{color:#69727d;margin:0 0 28px}ol{list-style:none;padding:0;margin:0}li{display:flex;justify-content:space-between;gap:24px;border-bottom:1px solid #e8e1e9;padding:14px 0;font-size:16px}li small{display:block;color:#69727d;font-size:12px;margin-top:4px}.break{color:#a04420;background:#fff8f3;padding:10px 14px;margin:8px 0;border:0;border-radius:8px}.break small{color:#a04420}@media print{body{margin:0;max-width:none;padding:0}}</style></head><body><h1>${escapeHtml(set.name)}</h1><p>${set.items.filter((item) => item.type === "song").length} songs · ${formatTotalDuration(set.duration_seconds)}</p><ol>${items}</ol>${set.notes ? `<p style="margin-top:28px"><b>Notes:</b> ${escapeHtml(set.notes)}</p>` : ""}</body></html>`);
    printWindow.document.close();
    printWindow.onload = () => { printWindow.focus(); printWindow.print(); };
    printWindow.setTimeout(() => { printWindow.focus(); printWindow.print(); }, 500);
  }
  async function save(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); if (saving) return; setSaving(true); setMessage(""); try { const form = new FormData(event.currentTarget); form.set("items", "[]"); const result = await createSet(form); if (result.error) setMessage(result.error); else { setOpen(false); window.location.reload(); } } finally { setSaving(false); } }
  async function remove(set: BandSet) { if (saving || !window.confirm(`Remove "${set.name}"?`)) return; setSaving(true); setMessage(""); try { const data = new FormData(); data.set("setId", set.id); const result = await deleteSet(data); if (result.error) setMessage(result.error); else setSets((current) => current.filter((item) => item.id !== set.id)); } finally { setSaving(false); } }
  return <>
    <div className={editingSet ? "hidden sm:block" : "block"}><PageHeader title="Sets" description="Group songs in performance order, with breaks and notes." action={!editingSet && <button type="button" onClick={() => { setMessage(""); setOpen(true); }} className="rounded-xl bg-[#ff6b35] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e95a27]">Create set</button>} /></div>
    {message && <p className="mt-5 rounded-xl bg-[#fff4ed] px-4 py-3 text-sm text-[#a04420]">{message}</p>}
    {editingSet && <SetEditor set={editingSet} songs={songs} onClose={() => setEditingSet(null)} />}
    {!editingSet && (!sets.length ? <div className="mt-8 rounded-2xl border border-dashed border-[#d9d1c9] bg-white px-5 py-12 text-center text-sm text-[#69727d]">No sets yet.</div> : <div className="mt-8 space-y-4">{sets.map((set) => <section key={set.id} className="rounded-2xl border border-[#e8e1e9] bg-white p-5"><div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-semibold text-[#17202a]">{set.name}</h2><p className="mt-1 text-sm text-[#69727d]">{set.items.filter((item) => item.type === "song").length} songs · {formatTotalDuration(set.duration_seconds)}</p>{set.notes && <p className="mt-2 text-sm text-[#69727d]">{set.notes}</p>}{set.last_modified && <p className="mt-2 text-xs text-[#69727d]">Last modified by {set.modifier_name ?? "Band member"} on {formatDateTime(set.last_modified)}</p>}</div><div className="flex gap-4"><button type="button" onClick={() => setEditingSet(set)} aria-label={`Edit ${set.name}`} title="Modify set" className="flex h-12 w-12 items-center justify-center rounded-xl text-[#e95a27] hover:bg-[#fff1e9] sm:h-10 sm:w-10"><PencilIcon className="h-6 w-6" /></button><button type="button" onClick={() => printSet(set)} aria-label={`Print ${set.name}`} title="Print or save as PDF" className="flex h-12 w-12 items-center justify-center rounded-xl text-[#303942] hover:bg-[#f8f5f1] sm:h-10 sm:w-10"><PrinterIcon className="h-6 w-6" /></button><button type="button" onClick={() => void remove(set)} aria-label={`Remove ${set.name}`} title="Delete set" className="flex h-12 w-12 items-center justify-center rounded-xl text-[#a04420] hover:bg-[#fff4ed] sm:h-10 sm:w-10"><TrashIcon className="h-6 w-6" /></button></div></div></section>)}</div>)}
    {!editingSet && open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-5"><form onSubmit={save} className="w-full max-w-lg space-y-4 rounded-3xl bg-white p-7 shadow-2xl"><div className="flex items-center justify-between"><h2 className="text-2xl font-semibold">Create set</h2><button type="button" onClick={() => setOpen(false)} className="text-2xl">&times;</button></div><input name="name" required placeholder="Set name" className="h-11 w-full rounded-xl border px-3" /><textarea name="notes" placeholder="Notes" className="w-full rounded-xl border px-3 py-2" /><button type="submit" disabled={saving} className="flex h-11 w-full items-center justify-center rounded-xl bg-[#ff6b35] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{saving ? <LoadingSpinner label="Saving..." /> : "Create empty set"}</button></form></div>}
  </>;
}