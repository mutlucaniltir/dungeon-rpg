import { useState, useMemo } from "react";
import { useStore } from "../store";
import { useLang } from "../hooks/useLang";
import type { NpcCategory, NpcTemplate } from "../types";
import { ABILITY_KEYS, ABILITY_NAME } from "../types";
import { PREMADE_NPCS, NPC_CATEGORIES } from "../data/npcs";

interface Props {
  onClose: () => void;
}

const CATEGORY_COLOR: Record<NpcCategory, string> = {
  "Merchants & Traders":  "bg-amber-900/40  border-amber-700/60  text-amber-300",
  "Guards & Military":    "bg-blue-900/40   border-blue-700/60   text-blue-300",
  "Nobles & Royalty":     "bg-purple-900/40 border-purple-700/60 text-purple-300",
  "Clergy & Mystics":     "bg-yellow-900/40 border-yellow-700/60 text-yellow-300",
  "Criminals & Rogues":   "bg-red-900/40    border-red-700/60    text-red-300",
  "Commoners & Laborers": "bg-stone-800/40  border-stone-600/60  text-stone-300",
  "Scholars & Mages":     "bg-teal-900/40   border-teal-700/60   text-teal-300",
  "Innkeepers & Service": "bg-orange-900/40 border-orange-700/60 text-orange-300",
  "Custom":               "bg-green-900/40  border-green-700/60  text-green-300",
};

const CATEGORY_DOT: Record<NpcCategory, string> = {
  "Merchants & Traders":  "#d97706",
  "Guards & Military":    "#3b82f6",
  "Nobles & Royalty":     "#a855f7",
  "Clergy & Mystics":     "#eab308",
  "Criminals & Rogues":   "#ef4444",
  "Commoners & Laborers": "#a8a29e",
  "Scholars & Mages":     "#14b8a6",
  "Innkeepers & Service": "#f97316",
  "Custom":               "#22c55e",
};

const SHORT_CAT_EN: Record<NpcCategory, string> = {
  "Merchants & Traders":  "Merchant",
  "Guards & Military":    "Guard",
  "Nobles & Royalty":     "Noble",
  "Clergy & Mystics":     "Clergy",
  "Criminals & Rogues":   "Criminal",
  "Commoners & Laborers": "Commoner",
  "Scholars & Mages":     "Scholar",
  "Innkeepers & Service": "Inn",
  "Custom":               "Custom",
};

const SHORT_CAT_TR: Record<NpcCategory, string> = {
  "Merchants & Traders":  "Tüccar",
  "Guards & Military":    "Muhafız",
  "Nobles & Royalty":     "Asil",
  "Clergy & Mystics":     "Din Adam.",
  "Criminals & Rogues":   "Suçlu",
  "Commoners & Laborers": "Halk",
  "Scholars & Mages":     "Akadem.",
  "Innkeepers & Service": "Hancı",
  "Custom":               "Özel",
};

const CAT_LABEL_EN: Record<NpcCategory, string> = {
  "Merchants & Traders":  "Merchants & Traders",
  "Guards & Military":    "Guards & Military",
  "Nobles & Royalty":     "Nobles & Royalty",
  "Clergy & Mystics":     "Clergy & Mystics",
  "Criminals & Rogues":   "Criminals & Rogues",
  "Commoners & Laborers": "Commoners & Laborers",
  "Scholars & Mages":     "Scholars & Mages",
  "Innkeepers & Service": "Innkeepers & Service",
  "Custom":               "Custom",
};

const CAT_LABEL_TR: Record<NpcCategory, string> = {
  "Merchants & Traders":  "Tüccarlar & Esnaf",
  "Guards & Military":    "Muhafızlar & Asker",
  "Nobles & Royalty":     "Asiller & Kraliyet",
  "Clergy & Mystics":     "Din Adamları & Mistikler",
  "Criminals & Rogues":   "Suçlular & Haydutlar",
  "Commoners & Laborers": "Halk & İşçiler",
  "Scholars & Mages":     "Akademisyenler & Büyücüler",
  "Innkeepers & Service": "Hancılar & Hizmet",
  "Custom":               "Özel",
};

function newId() {
  return "cnpc" + Date.now() + Math.random().toString(36).slice(2, 6);
}

const DEFAULT_FORM: Omit<NpcTemplate, "id"> = {
  name: "",
  category: "Custom",
  race: "Human",
  occupation: "",
  background: "",
  personality: "",
  secret: "",
  emoji: "🧑",
  ac: 10,
  hp: 10,
  cr: "0",
  abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
};

export default function NpcLibrary({ onClose }: Props) {
  const t = useLang();
  const lang = useStore((s) => s.lang);
  const isGm = useStore((s) => s.isGm);
  const customNpcs = useStore((s) => s.customNpcs);
  const spawnNpc = useStore((s) => s.spawnNpc);
  const addCustomNpc = useStore((s) => s.addCustomNpc);
  const updateCustomNpc = useStore((s) => s.updateCustomNpc);
  const deleteCustomNpc = useStore((s) => s.deleteCustomNpc);

  const [search, setSearch] = useState("");
  const [cat, setCat] = useState<NpcCategory | "All">("All");
  const [selected, setSelected] = useState<NpcTemplate | null>(null);
  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [form, setForm] = useState<Omit<NpcTemplate, "id">>(DEFAULT_FORM);

  const shortCat = (c: NpcCategory) => lang === "tr" ? SHORT_CAT_TR[c] : SHORT_CAT_EN[c];
  const catLabel = (c: NpcCategory | "All") => {
    if (c === "All") return t("npc.catAll");
    return lang === "tr" ? CAT_LABEL_TR[c] : CAT_LABEL_EN[c];
  };

  const allNpcs = useMemo(() => [...PREMADE_NPCS, ...customNpcs], [customNpcs]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return allNpcs.filter((n) => {
      if (cat !== "All" && n.category !== cat) return false;
      if (!q) return true;
      return (
        n.name.toLowerCase().includes(q) ||
        n.race.toLowerCase().includes(q) ||
        n.occupation.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
      );
    });
  }, [allNpcs, cat, search]);

  const catCounts = useMemo(() => {
    const m: Partial<Record<NpcCategory | "All", number>> = { All: allNpcs.length };
    for (const n of allNpcs) m[n.category] = (m[n.category] ?? 0) + 1;
    return m;
  }, [allNpcs]);

  const isCustom = (npc: NpcTemplate) => customNpcs.some((c) => c.id === npc.id);

  const openCreate = () => { setForm(DEFAULT_FORM); setFormMode("create"); setSelected(null); };
  const openEdit = (npc: NpcTemplate) => { setForm({ ...npc }); setFormMode("edit"); };

  const saveForm = () => {
    if (!form.name.trim()) return;
    if (formMode === "create") {
      const npc: NpcTemplate = { ...form, id: newId(), category: form.category || "Custom" };
      addCustomNpc(npc);
      setSelected(npc);
    } else if (formMode === "edit" && selected) {
      const npc: NpcTemplate = { ...form, id: selected.id };
      updateCustomNpc(npc);
      setSelected(npc);
    }
    setFormMode(null);
  };

  const handleDelete = (npc: NpcTemplate) => {
    if (!confirm(t("npc.confirmDelete", { name: npc.name }))) return;
    deleteCustomNpc(npc.id);
    if (selected?.id === npc.id) setSelected(null);
  };

  const patchForm = (patch: Partial<Omit<NpcTemplate, "id">>) => setForm((f) => ({ ...f, ...patch }));
  const patchAbility = (key: string, val: number) =>
    setForm((f) => ({ ...f, abilities: { ...f.abilities!, [key]: val } as typeof f.abilities }));

  return (
    <div className="fixed inset-0 z-[300] bg-black/50 grid place-items-center p-4" onClick={onClose}>
      <div
        className="w-[960px] max-w-full h-[640px] max-h-[94vh] bg-panel border border-borderc rounded-2xl shadow-soft flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-3 border-b border-borderc shrink-0">
          <span className="text-xl">🧑‍🤝‍🧑</span>
          <h2 className="font-cinzel text-[15px] text-inksoft flex-1">{t("npc.title")}</h2>
          <span className="text-[11px] text-muted font-cinzel">{t("npc.count", { count: String(allNpcs.length) })}</span>
          {isGm && (
            <button onClick={openCreate} className="px-3 py-1.5 rounded-lg bg-maroon text-[#f7e9d5] hover:bg-maroondk font-cinzel text-[11px]">
              {t("npc.createBtn")}
            </button>
          )}
          <button onClick={onClose} className="text-muted hover:text-ink text-sm px-1">✕</button>
        </div>

        <div className="flex flex-1 min-h-0">
          <div className="w-[260px] border-r border-borderc flex flex-col shrink-0">
            <div className="px-3 py-2 border-b border-borderc shrink-0">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("npc.search")}
                className="w-full px-3 py-1.5 rounded-lg bg-panel2 border border-borderc outline-none text-[12px] placeholder:text-muted"
              />
            </div>
            <div className="flex flex-col gap-0.5 px-2 py-2 border-b border-borderc shrink-0 overflow-y-auto max-h-[200px]">
              {(["All", ...NPC_CATEGORIES] as (NpcCategory | "All")[]).map((c) => (
                <button
                  key={c}
                  onClick={() => setCat(c)}
                  className={
                    "flex items-center gap-2 px-2 py-1 rounded-lg text-[11px] font-cinzel text-left transition-colors " +
                    (cat === c ? "bg-maroon text-[#f7e9d5]" : "text-inksoft hover:bg-panel2")
                  }
                >
                  {c !== "All" && (
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: CATEGORY_DOT[c as NpcCategory] }} />
                  )}
                  <span className="flex-1 truncate">{catLabel(c)}</span>
                  <span className="text-[10px] text-muted ml-auto">{catCounts[c] ?? 0}</span>
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto py-1">
              {filtered.length === 0 && (
                <p className="text-center text-muted text-[11px] p-4">{t("npc.noFound")}</p>
              )}
              {filtered.map((npc) => (
                <button
                  key={npc.id}
                  onClick={() => { setSelected(npc); setFormMode(null); }}
                  className={
                    "w-full flex items-center gap-2 px-3 py-2 text-left transition-colors " +
                    (selected?.id === npc.id ? "bg-orangerow" : "hover:bg-panel2")
                  }
                >
                  <span className="text-lg shrink-0 w-7 text-center">{npc.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-semibold text-ink truncate">{npc.name}</div>
                    <div className="text-[10px] text-muted truncate">{npc.race} · {npc.occupation}</div>
                  </div>
                  <span
                    className="text-[9px] px-1.5 py-0.5 rounded border shrink-0 font-cinzel"
                    style={{ color: CATEGORY_DOT[npc.category], borderColor: CATEGORY_DOT[npc.category] + "60", background: CATEGORY_DOT[npc.category] + "20" }}
                  >
                    {shortCat(npc.category)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5">
            {formMode && isGm ? (
              <div className="flex flex-col gap-4">
                <h3 className="font-cinzel text-[14px] text-inksoft">
                  {formMode === "create" ? t("npc.formCreate") : t("npc.formEdit", { name: selected?.name ?? "" })}
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-muted font-cinzel uppercase tracking-wider">{t("npc.fieldName")}</span>
                    <input value={form.name} onChange={(e) => patchForm({ name: e.target.value })} placeholder="Aldric Stonemark" className="px-3 py-1.5 rounded-lg bg-panel2 border border-borderc outline-none text-[12px]" />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-muted font-cinzel uppercase tracking-wider">{t("npc.fieldRace")}</span>
                    <input value={form.race} onChange={(e) => patchForm({ race: e.target.value })} placeholder="Human" className="px-3 py-1.5 rounded-lg bg-panel2 border border-borderc outline-none text-[12px]" />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-muted font-cinzel uppercase tracking-wider">{t("npc.fieldOccupation")}</span>
                    <input value={form.occupation} onChange={(e) => patchForm({ occupation: e.target.value })} placeholder="Merchant" className="px-3 py-1.5 rounded-lg bg-panel2 border border-borderc outline-none text-[12px]" />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-muted font-cinzel uppercase tracking-wider">{t("npc.fieldCategory")}</span>
                    <select value={form.category} onChange={(e) => patchForm({ category: e.target.value as NpcCategory })} className="px-3 py-1.5 rounded-lg bg-panel2 border border-borderc outline-none text-[12px]">
                      {NPC_CATEGORIES.map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-muted font-cinzel uppercase tracking-wider">{t("npc.fieldEmoji")}</span>
                    <input value={form.emoji} onChange={(e) => patchForm({ emoji: e.target.value })} placeholder="🧑" className="px-3 py-1.5 rounded-lg bg-panel2 border border-borderc outline-none text-[12px] w-20" maxLength={4} />
                  </label>
                  <div className="flex gap-3">
                    <label className="flex flex-col gap-1 flex-1">
                      <span className="text-[10px] text-muted font-cinzel uppercase tracking-wider">AC</span>
                      <input type="number" value={form.ac} onChange={(e) => patchForm({ ac: +e.target.value })} min={1} max={30} className="px-3 py-1.5 rounded-lg bg-panel2 border border-borderc outline-none text-[12px]" />
                    </label>
                    <label className="flex flex-col gap-1 flex-1">
                      <span className="text-[10px] text-muted font-cinzel uppercase tracking-wider">HP</span>
                      <input type="number" value={form.hp} onChange={(e) => patchForm({ hp: +e.target.value })} min={1} max={999} className="px-3 py-1.5 rounded-lg bg-panel2 border border-borderc outline-none text-[12px]" />
                    </label>
                    <label className="flex flex-col gap-1 flex-1">
                      <span className="text-[10px] text-muted font-cinzel uppercase tracking-wider">CR</span>
                      <input value={form.cr ?? ""} onChange={(e) => patchForm({ cr: e.target.value })} placeholder="0" className="px-3 py-1.5 rounded-lg bg-panel2 border border-borderc outline-none text-[12px]" />
                    </label>
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-muted font-cinzel uppercase tracking-wider mb-1.5">{t("npc.fieldAbilities")}</div>
                  <div className="flex gap-2">
                    {ABILITY_KEYS.map((k) => (
                      <label key={k} className="flex flex-col items-center gap-1">
                        <span className="text-[9px] text-muted font-cinzel uppercase">{k}</span>
                        <input type="number" value={form.abilities?.[k] ?? 10} onChange={(e) => patchAbility(k, +e.target.value)} min={1} max={30} className="w-12 px-1 py-1 rounded-lg bg-panel2 border border-borderc outline-none text-[12px] text-center" />
                      </label>
                    ))}
                  </div>
                </div>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-muted font-cinzel uppercase tracking-wider">{t("npc.fieldBackground")}</span>
                  <textarea value={form.background} onChange={(e) => patchForm({ background: e.target.value })} placeholder={t("npc.placeholderBg")} rows={3} className="px-3 py-2 rounded-lg bg-panel2 border border-borderc outline-none text-[12px] resize-none leading-relaxed" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-muted font-cinzel uppercase tracking-wider">{t("npc.fieldPersonality")}</span>
                  <input value={form.personality} onChange={(e) => patchForm({ personality: e.target.value })} placeholder={t("npc.placeholderPersonality")} className="px-3 py-1.5 rounded-lg bg-panel2 border border-borderc outline-none text-[12px]" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-muted font-cinzel uppercase tracking-wider">{t("npc.fieldSecret")}</span>
                  <input value={form.secret ?? ""} onChange={(e) => patchForm({ secret: e.target.value })} placeholder={t("npc.placeholderSecret")} className="px-3 py-1.5 rounded-lg bg-panel2 border border-borderc outline-none text-[12px]" />
                </label>
                <div className="flex gap-2 pt-1">
                  <button onClick={saveForm} disabled={!form.name.trim()} className="px-5 py-2 rounded-lg bg-maroon text-[#f7e9d5] hover:bg-maroondk font-cinzel text-[12px] disabled:opacity-50">
                    {formMode === "create" ? t("npc.saveBtn") : t("npc.updateBtn")}
                  </button>
                  <button onClick={() => setFormMode(null)} className="px-4 py-2 rounded-lg bg-panel2 border border-borderc font-cinzel text-[12px] text-inksoft hover:bg-orangerow">
                    {t("npc.cancelBtn")}
                  </button>
                </div>
              </div>
            ) : selected ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-start gap-3">
                  <span className="text-4xl leading-none">{selected.emoji}</span>
                  <div className="flex-1">
                    <h3 className="font-cinzel text-[18px] text-ink leading-tight">{selected.name}</h3>
                    <p className="text-[12px] text-muted mt-0.5">{selected.race} · {selected.occupation}</p>
                    <span className={`inline-flex mt-1 text-[10px] px-2 py-0.5 rounded border font-cinzel ${CATEGORY_COLOR[selected.category]}`}>
                      {catLabel(selected.category)}
                    </span>
                  </div>
                  <div className="flex gap-3 text-center shrink-0">
                    <div className="flex flex-col items-center bg-panel2 border border-borderc rounded-xl px-3 py-2">
                      <span className="text-[10px] text-muted font-cinzel uppercase">AC</span>
                      <span className="font-cinzel text-[18px] text-inksoft">{selected.ac}</span>
                    </div>
                    <div className="flex flex-col items-center bg-panel2 border border-borderc rounded-xl px-3 py-2">
                      <span className="text-[10px] text-muted font-cinzel uppercase">HP</span>
                      <span className="font-cinzel text-[18px] text-inksoft">{selected.hp}</span>
                    </div>
                    {selected.cr !== undefined && (
                      <div className="flex flex-col items-center bg-panel2 border border-borderc rounded-xl px-3 py-2">
                        <span className="text-[10px] text-muted font-cinzel uppercase">CR</span>
                        <span className="font-cinzel text-[18px] text-inksoft">{selected.cr}</span>
                      </div>
                    )}
                  </div>
                </div>
                {selected.abilities && (
                  <div className="flex gap-2">
                    {ABILITY_KEYS.map((k) => {
                      const score = selected.abilities![k];
                      const mod = Math.floor((score - 10) / 2);
                      return (
                        <div key={k} className="flex-1 flex flex-col items-center bg-panel2 border border-borderc rounded-xl py-2 gap-0.5">
                          <span className="text-[9px] text-muted font-cinzel uppercase">{ABILITY_NAME[k].slice(0, 3)}</span>
                          <span className="font-cinzel text-[15px] text-ink">{score}</span>
                          <span className="text-[10px] text-muted">{mod >= 0 ? "+" : ""}{mod}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div>
                  <div className="text-[10px] text-muted font-cinzel uppercase tracking-wider mb-1">{t("npc.detailBackground")}</div>
                  <p className="text-[12px] text-inksoft leading-relaxed">{selected.background}</p>
                </div>
                <div>
                  <div className="text-[10px] text-muted font-cinzel uppercase tracking-wider mb-1">{t("npc.detailPersonality")}</div>
                  <p className="text-[12px] text-inksoft italic">"{selected.personality}"</p>
                </div>
                {isGm && selected.secret && (
                  <div className="bg-[#2a1a1a] border border-[#5a1a1a] rounded-xl px-3 py-2">
                    <div className="text-[10px] text-[#fca5a5] font-cinzel uppercase tracking-wider mb-1">{t("npc.detailSecret")}</div>
                    <p className="text-[12px] text-[#fca5a5]/80 leading-relaxed">{selected.secret}</p>
                  </div>
                )}
                <div className="flex gap-2 flex-wrap pt-1">
                  {isGm && (
                    <button onClick={() => { spawnNpc(selected); onClose(); }} className="px-5 py-2.5 rounded-xl bg-maroon text-[#f7e9d5] hover:bg-maroondk font-cinzel text-[13px] flex items-center gap-2">
                      {t("npc.spawnBtn")}
                    </button>
                  )}
                  {isGm && isCustom(selected) && (
                    <>
                      <button onClick={() => openEdit(selected)} className="px-4 py-2.5 rounded-xl bg-panel2 border border-borderc font-cinzel text-[12px] text-inksoft hover:bg-orangerow">
                        {t("npc.editBtn")}
                      </button>
                      <button onClick={() => handleDelete(selected)} className="px-4 py-2.5 rounded-xl bg-panel2 border border-[#5a1a1a] font-cinzel text-[12px] text-[#fca5a5] hover:bg-[#2a1010]">
                        {t("npc.deleteBtn")}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full grid place-items-center text-center">
                <div>
                  <div className="text-5xl mb-3">🧑‍🤝‍🧑</div>
                  <p className="font-cinzel text-[13px] text-muted">{t("npc.emptyState")}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
