import { useState } from "react";
import { useStore } from "../store";
import { createScene, deleteScene, renameScene, setActiveScene } from "../lib/db";

// The chip in the top bar showing the live scene. For the GM it opens a menu to
// switch the whole table to another scene, or create / rename / delete scenes.
// Players just see the current scene name — the GM moves everyone.
export default function SceneSwitcher() {
  const isGm = useStore((s) => s.isGm);
  const scenes = useStore((s) => s.scenes);
  const sceneId = useStore((s) => s.sceneId);
  const campaignId = useStore((s) => s.campaignId);
  const setScenes = useStore((s) => s.setScenes);
  const showToast = useStore((s) => s.showToast);

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const current = scenes.find((s) => s.id === sceneId);
  const label = current?.name || "Scene";

  const switchTo = async (id: string) => {
    if (!campaignId || id === sceneId) return setOpen(false);
    setOpen(false);
    setBusy(true);
    await setActiveScene(campaignId, id); // realtime reloads everyone, including us
    setBusy(false);
  };

  const create = async () => {
    if (!campaignId) return;
    const name = prompt("New scene name?", `Scene ${scenes.length + 1}`)?.trim();
    if (!name) return;
    setOpen(false);
    setBusy(true);
    try {
      const id = await createScene(campaignId, name, sceneId); // carry player characters
      await setActiveScene(campaignId, id); // move the table to it
      showToast(`Created “${name}” — party moved`);
    } catch (e: any) {
      showToast("Create failed: " + (e?.message || "did you run schema_v10.sql?"));
    }
    setBusy(false);
  };

  const rename = async (id: string, oldName: string) => {
    const name = prompt("Rename scene", oldName)?.trim();
    if (!name || name === oldName) return;
    await renameScene(id, name);
    setScenes(scenes.map((s) => (s.id === id ? { ...s, name } : s)));
  };

  const remove = async (id: string, name: string) => {
    if (id === sceneId) return showToast("Switch to another scene before deleting this one");
    if (scenes.length <= 1) return showToast("A table needs at least one scene");
    if (!confirm(`Delete “${name}” and everything on it? This cannot be undone.`)) return;
    await deleteScene(id);
    setScenes(scenes.filter((s) => s.id !== id));
  };

  if (!isGm) {
    return (
      <span className="bg-maroon text-[#f7e9d5] px-3 py-1 rounded-md uppercase truncate max-w-[160px] inline-block" title={label}>
        {label}
      </span>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={busy}
        className="bg-maroon text-[#f7e9d5] px-3 py-1 rounded-md flex items-center gap-1.5 hover:bg-maroondk disabled:opacity-60"
        title="Switch the table to another scene"
      >
        <span className="uppercase truncate max-w-[160px]">{busy ? "…" : label}</span>
        <span className="text-[10px]">▾</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-[150]" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-[110%] z-[151] w-64 bg-panel border border-borderc rounded-xl shadow-soft p-2">
            <div className="font-cinzel text-[10px] text-muted tracking-widest px-2 pb-1.5">SCENES</div>
            <div className="flex flex-col gap-0.5 max-h-64 overflow-auto">
              {scenes.map((s) => {
                const live = s.id === sceneId;
                return (
                  <div
                    key={s.id}
                    className={
                      "group flex items-center gap-1 rounded-lg px-2 py-1.5 text-[13px] " +
                      (live ? "bg-orangerow text-[#43240f]" : "hover:bg-panel2 cursor-pointer")
                    }
                  >
                    <button
                      onClick={() => switchTo(s.id)}
                      className="flex-1 text-left truncate font-cinzel"
                      title={live ? "Current scene" : "Move the table here"}
                    >
                      {live && <span className="mr-1">●</span>}
                      {s.name}
                    </button>
                    <button
                      onClick={() => rename(s.id, s.name)}
                      title="Rename"
                      className="opacity-0 group-hover:opacity-100 text-[11px] px-1 hover:text-maroon"
                    >
                      ✎
                    </button>
                    <button
                      onClick={() => remove(s.id, s.name)}
                      title="Delete scene"
                      className="opacity-0 group-hover:opacity-100 text-[11px] px-1 hover:text-bad"
                    >
                      🗑
                    </button>
                  </div>
                );
              })}
            </div>
            <button
              onClick={create}
              className="w-full mt-1.5 py-1.5 rounded-lg bg-panel2 border border-borderc font-cinzel text-[12px] text-inksoft hover:bg-orangerow hover:text-[#43240f]"
            >
              ＋ New scene
            </button>
          </div>
        </>
      )}
    </div>
  );
}
