import { useMemo, useRef, useState } from "react";
import { useStore } from "../store";
import { useLang } from "../hooks/useLang";
import { uploadAsset } from "../lib/storage";
import {
  createJournalEntry,
  deleteJournalEntry,
  updateJournalEntry,
} from "../lib/db";
import type { JournalEntry } from "../types";

interface Props {
  onClose: () => void;
}

export default function Journal({ onClose }: Props) {
  const t = useLang();
  const isGm = useStore((s) => s.isGm);
  const campaignId = useStore((s) => s.campaignId);
  const journal = useStore((s) => s.journal);
  const combatants = useStore((s) => s.combatants);
  const names = useStore((s) => s.names);
  const showToast = useStore((s) => s.showToast);

  const [selectedId, setSelectedId] = useState<string | null>(journal[0]?.id ?? null);
  const [mode, setMode] = useState<"view" | "edit" | "new">("view");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const imgInput = useRef<HTMLInputElement>(null);

  const shareTargets = useMemo(
    () =>
      combatants
        .filter((c) => c.player && c.owner)
        .map((c) => ({ id: c.id, uid: c.owner as string, name: c.name })),
    [combatants]
  );

  const selected = journal.find((j) => j.id === selectedId) || null;

  const startNew = () => { setMode("new"); setSelectedId(null); setTitle(""); setBody(""); setImageUrl(null); };
  const startEdit = (e: JournalEntry) => { setMode("edit"); setTitle(e.title); setBody(e.body); setImageUrl(e.imageUrl ?? null); };

  const save = async () => {
    if (!campaignId) return;
    setBusy(true);
    try {
      if (mode === "new") {
        const id = await createJournalEntry(campaignId, { title: title.trim() || "Untitled", body, imageUrl });
        setSelectedId(id);
        showToast(t("journal.toastCreated"));
      } else if (mode === "edit" && selected) {
        await updateJournalEntry(selected.id, { title: title.trim() || "Untitled", body, imageUrl });
        showToast(t("journal.toastSaved"));
      }
      setMode("view");
    } catch (e: any) {
      showToast("Save failed: " + (e?.message || "did you run schema_v10.sql?"));
    }
    setBusy(false);
  };

  const remove = async (e: JournalEntry) => {
    if (!confirm(t("journal.confirmDelete", { title: e.title }))) return;
    await deleteJournalEntry(e.id);
    if (selectedId === e.id) setSelectedId(null);
    setMode("view");
  };

  const uploadImage = async (f: File) => {
    setBusy(true);
    try {
      setImageUrl(await uploadAsset(f));
    } catch (e: any) {
      showToast("Upload failed: " + (e?.message || "check storage setup"));
    }
    setBusy(false);
  };

  const toggleShareAll = (e: JournalEntry) => updateJournalEntry(e.id, { shareAll: !e.shareAll });
  const togglePlayer = (e: JournalEntry, uid: string) => {
    const next = e.sharedWith.includes(uid)
      ? e.sharedWith.filter((u) => u !== uid)
      : [...e.sharedWith, uid];
    updateJournalEntry(e.id, { sharedWith: next });
  };

  const shareSummary = (e: JournalEntry) =>
    e.shareAll
      ? t("journal.shareAll")
      : e.sharedWith.length
      ? t("journal.sharePlayers", { n: String(e.sharedWith.length) })
      : t("journal.shareGm");

  const editing = mode === "edit" || mode === "new";

  return (
    <div className="fixed inset-0 z-[300] bg-black/50 grid place-items-center p-4" onClick={onClose}>
      <div
        className="w-[860px] max-w-full h-[560px] max-h-[90vh] bg-panel border border-borderc rounded-2xl shadow-soft flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-borderc">
          <div className="font-cinzel text-maroon text-lg font-semibold flex items-center gap-2">
            📜 {t("journal.title")}
          </div>
          <button onClick={onClose} className="text-inksoft hover:text-ink text-sm px-2">✕</button>
        </div>

        <div className="flex-1 flex min-h-0">
          <div className="w-[260px] border-r border-borderc flex flex-col min-h-0">
            {isGm && (
              <button onClick={startNew} className="m-2.5 py-2 rounded-lg bg-maroon text-[#f7e9d5] hover:bg-maroondk font-cinzel text-[12px]">
                {t("journal.newEntry")}
              </button>
            )}
            <div className="flex-1 overflow-auto px-2 pb-2">
              {journal.length === 0 ? (
                <div className="text-inksoft text-[13px] italic p-2">
                  {isGm ? t("journal.noEntriesGm") : t("journal.noEntriesPlayer")}
                </div>
              ) : (
                journal.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => { setSelectedId(e.id); setMode("view"); }}
                    className={
                      "w-full text-left px-3 py-2 rounded-lg mb-1 " +
                      (e.id === selectedId ? "bg-orangerow text-[#43240f]" : "hover:bg-panel2")
                    }
                  >
                    <div className="font-cinzel text-[13px] truncate flex items-center gap-1">
                      {e.imageUrl && <span>🖼️</span>}
                      {e.title}
                    </div>
                    {isGm && <div className="text-[10px] text-muted">{shareSummary(e)}</div>}
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="flex-1 flex flex-col min-h-0">
            {editing ? (
              <div className="flex-1 overflow-auto p-4 flex flex-col gap-3">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("journal.titlePlaceholder")}
                  className="px-3 py-2 rounded-lg bg-panel2 border border-borderc outline-none font-cinzel"
                />
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={t("journal.bodyPlaceholder")}
                  className="flex-1 min-h-[180px] px-3 py-2 rounded-lg bg-panel2 border border-borderc outline-none text-[14px] resize-none leading-relaxed"
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => imgInput.current?.click()}
                    disabled={busy}
                    className="px-3 py-1.5 rounded-lg bg-panel2 border border-borderc font-cinzel text-[11px] text-inksoft hover:bg-orangerow hover:text-[#43240f] disabled:opacity-50"
                  >
                    {imageUrl ? t("journal.replaceImage") : t("journal.attachImage")}
                  </button>
                  {imageUrl && (
                    <button onClick={() => setImageUrl(null)} className="text-[11px] text-bad font-cinzel hover:underline">
                      {t("journal.removeImage")}
                    </button>
                  )}
                  <input ref={imgInput} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadImage(f); e.target.value = ""; }} />
                </div>
                {imageUrl && <img src={imageUrl} alt="handout" className="max-h-40 rounded-lg border border-borderc object-contain self-start" />}
                <div className="flex gap-2">
                  <button onClick={save} disabled={busy} className="px-4 py-1.5 rounded-lg bg-maroon text-[#f7e9d5] hover:bg-maroondk font-cinzel text-[12px] disabled:opacity-60">
                    {busy ? "…" : t("journal.saveBtn")}
                  </button>
                  <button onClick={() => setMode("view")} className="px-4 py-1.5 rounded-lg bg-panel2 border border-borderc font-cinzel text-[12px] text-inksoft">
                    {t("journal.cancelBtn")}
                  </button>
                </div>
              </div>
            ) : selected ? (
              <div className="flex-1 overflow-auto p-4">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <h2 className="font-cinzel text-xl text-ink">{selected.title}</h2>
                  {isGm && (
                    <div className="flex gap-1.5 flex-shrink-0">
                      <button onClick={() => startEdit(selected)} className="px-2.5 py-1 rounded-md bg-panel2 border border-borderc font-cinzel text-[11px] text-inksoft hover:bg-orangerow hover:text-[#43240f]">
                        {t("journal.editBtn")}
                      </button>
                      <button onClick={() => remove(selected)} className="px-2.5 py-1 rounded-md bg-panel2 border border-borderc font-cinzel text-[11px] text-bad hover:border-bad">
                        {t("journal.deleteBtn")}
                      </button>
                    </div>
                  )}
                </div>
                {selected.imageUrl && <img src={selected.imageUrl} alt={selected.title} className="max-h-72 rounded-lg border border-borderc mb-3 object-contain" />}
                <div className="text-[14px] leading-relaxed whitespace-pre-wrap text-ink">
                  {selected.body || <span className="text-muted italic">{t("journal.noText")}</span>}
                </div>
                {isGm && (
                  <div className="mt-5 pt-4 border-t border-borderc">
                    <div className="font-cinzel text-[11px] tracking-widest text-muted mb-2">{t("journal.sharing")}</div>
                    <label className="flex items-center gap-2 mb-2 text-[13px] cursor-pointer">
                      <input type="checkbox" checked={selected.shareAll} onChange={() => toggleShareAll(selected)} />
                      {t("journal.shareEveryone")}
                    </label>
                    {!selected.shareAll && (
                      <div className="flex flex-col gap-1">
                        {shareTargets.length === 0 ? (
                          <div className="text-[12px] text-muted italic">{t("journal.noPlayers")}</div>
                        ) : (
                          shareTargets.map((tgt) => (
                            <label key={tgt.id} className="flex items-center gap-2 text-[13px] cursor-pointer">
                              <input type="checkbox" checked={selected.sharedWith.includes(tgt.uid)} onChange={() => togglePlayer(selected, tgt.uid)} />
                              {tgt.name}
                              {names[tgt.uid] && <span className="text-muted text-[11px]">({names[tgt.uid]})</span>}
                            </label>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 grid place-items-center text-muted text-[13px] font-cinzel">
                {t("journal.selectEntry")}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
