import { useState } from "react";
import { useStore } from "../store";
import { makeMacro, makeTable, rollOn, type Macro, type RollTable } from "../lib/macros";

interface Props {
  macros: Macro[];
  tables: RollTable[];
  setMacros: (m: Macro[]) => void;
  setTables: (t: RollTable[]) => void;
  onClose: () => void;
}

export default function MacroTablesManager({ macros, tables, setMacros, setTables, onClose }: Props) {
  const send = useStore((s) => s.send);
  const [tab, setTab] = useState<"macros" | "tables">("macros");

  // macro editor
  const [mLabel, setMLabel] = useState("");
  const [mText, setMText] = useState("");
  const [mEdit, setMEdit] = useState<string | null>(null);

  // table editor
  const [tName, setTName] = useState("");
  const [tBody, setTBody] = useState("");
  const [tEdit, setTEdit] = useState<string | null>(null);

  const saveMacro = () => {
    if (!mLabel.trim() || !mText.trim()) return;
    if (mEdit) setMacros(macros.map((m) => (m.id === mEdit ? { ...m, label: mLabel.trim(), text: mText.trim() } : m)));
    else setMacros([...macros, makeMacro(mLabel.trim(), mText.trim())]);
    setMLabel("");
    setMText("");
    setMEdit(null);
  };
  const editMacro = (m: Macro) => {
    setMEdit(m.id);
    setMLabel(m.label);
    setMText(m.text);
  };

  const saveTable = () => {
    const entries = tBody.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!tName.trim() || entries.length === 0) return;
    if (tEdit) setTables(tables.map((t) => (t.id === tEdit ? { ...t, name: tName.trim(), entries } : t)));
    else setTables([...tables, makeTable(tName.trim(), entries)]);
    setTName("");
    setTBody("");
    setTEdit(null);
  };
  const editTable = (t: RollTable) => {
    setTEdit(t.id);
    setTName(t.name);
    setTBody(t.entries.join("\n"));
  };

  const Tab = ({ id, label }: { id: "macros" | "tables"; label: string }) => (
    <button
      onClick={() => setTab(id)}
      className={
        "px-3.5 py-1.5 rounded-lg font-cinzel text-xs border border-borderc " +
        (tab === id ? "bg-orangerow text-[#43240f] font-semibold" : "bg-panel2 text-inksoft")
      }
    >
      {label}
    </button>
  );

  const fieldCls = "px-2.5 py-1.5 rounded-md bg-panel2 border border-borderc text-[12.5px] outline-none";

  return (
    <div className="fixed inset-0 z-[300] bg-black/50 grid place-items-center p-4" onClick={onClose}>
      <div
        className="w-[520px] max-w-full max-h-[90vh] bg-panel border border-borderc rounded-2xl shadow-soft flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-borderc">
          <div className="flex items-center gap-2">
            <span className="font-cinzel text-maroon text-lg font-semibold">🎲</span>
            <Tab id="macros" label="Macros" />
            <Tab id="tables" label="Tables" />
          </div>
          <button onClick={onClose} className="text-inksoft hover:text-ink text-sm px-2">✕</button>
        </div>

        <div className="overflow-auto p-4">
          {tab === "macros" ? (
            <>
              <p className="text-[11px] text-muted mb-2">
                A macro sends its text to chat; <code className="bg-panel2 px-1 rounded">{"{1d20+dex+prof}"}</code> rolls
                dice using your character's modifiers.
              </p>
              <div className="flex flex-col gap-1.5 mb-3">
                <input value={mLabel} onChange={(e) => setMLabel(e.target.value)} placeholder="Button label (e.g. Longbow)" className={fieldCls} />
                <input value={mText} onChange={(e) => setMText(e.target.value)} placeholder="Chat text (e.g. fires a longbow {1d20+dex+prof}, {1d8+dex} piercing)" className={fieldCls} />
                <div className="flex gap-1.5">
                  <button onClick={saveMacro} className="px-3 py-1.5 rounded-md bg-maroon text-[#f7e9d5] font-cinzel text-[11px] hover:bg-maroondk">
                    {mEdit ? "Save macro" : "+ Add macro"}
                  </button>
                  {mEdit && (
                    <button onClick={() => { setMEdit(null); setMLabel(""); setMText(""); }} className="px-3 py-1.5 rounded-md bg-panel2 border border-borderc font-cinzel text-[11px] text-inksoft">
                      Cancel
                    </button>
                  )}
                </div>
              </div>
              {macros.map((m) => (
                <div key={m.id} className="flex items-center gap-2 bg-panel2 border border-borderc rounded-lg px-2.5 py-1.5 mb-1 text-[12.5px]">
                  <button onClick={() => send(m.text)} title="Send to chat" className="font-cinzel px-2 py-0.5 rounded bg-panel border border-borderc hover:bg-orangerow hover:text-[#43240f]">
                    {m.label}
                  </button>
                  <span className="flex-1 min-w-0 truncate text-muted">{m.text}</span>
                  <button onClick={() => editMacro(m)} className="text-inksoft text-[11px] px-1 hover:text-maroon">✎</button>
                  <button onClick={() => setMacros(macros.filter((x) => x.id !== m.id))} className="text-bad text-xs px-1">✕</button>
                </div>
              ))}
            </>
          ) : (
            <>
              <p className="text-[11px] text-muted mb-2">Rolling a table posts a random entry to chat. One entry per line; entries can include {"{dice}"}.</p>
              <div className="flex flex-col gap-1.5 mb-3">
                <input value={tName} onChange={(e) => setTName(e.target.value)} placeholder="Table name (e.g. Minor Loot)" className={fieldCls} />
                <textarea value={tBody} onChange={(e) => setTBody(e.target.value)} placeholder={"One entry per line…\n{2d6} gp\na potion of healing"} className={fieldCls + " min-h-[96px] resize-none"} />
                <div className="flex gap-1.5">
                  <button onClick={saveTable} className="px-3 py-1.5 rounded-md bg-maroon text-[#f7e9d5] font-cinzel text-[11px] hover:bg-maroondk">
                    {tEdit ? "Save table" : "+ Add table"}
                  </button>
                  {tEdit && (
                    <button onClick={() => { setTEdit(null); setTName(""); setTBody(""); }} className="px-3 py-1.5 rounded-md bg-panel2 border border-borderc font-cinzel text-[11px] text-inksoft">
                      Cancel
                    </button>
                  )}
                </div>
              </div>
              {tables.map((t) => (
                <div key={t.id} className="flex items-center gap-2 bg-panel2 border border-borderc rounded-lg px-2.5 py-1.5 mb-1 text-[12.5px]">
                  <button onClick={() => send(`🎲 ${t.name}: ${rollOn(t)}`)} title="Roll on this table" className="font-cinzel px-2 py-0.5 rounded bg-panel border border-borderc hover:bg-orangerow hover:text-[#43240f]">
                    🎲 Roll
                  </button>
                  <span className="flex-1 min-w-0 truncate">{t.name}</span>
                  <span className="text-[10px] text-muted">{t.entries.length}</span>
                  <button onClick={() => editTable(t)} className="text-inksoft text-[11px] px-1 hover:text-maroon">✎</button>
                  <button onClick={() => setTables(tables.filter((x) => x.id !== t.id))} className="text-bad text-xs px-1">✕</button>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
