import { useState } from "react";
import { useStore } from "../store";
import type { SceneRegion, RegionTrigger } from "../types";

const TRIGGER_LABELS: Record<RegionTrigger, string> = {
  damage: "Damage on Entry",
  handout: "Reveal Handout",
  sound: "Ambient Sound",
  teleport: "Teleport",
};

const TRIGGER_COLORS: Record<RegionTrigger, string> = {
  damage: "#ef4444",
  handout: "#f59e0b",
  sound: "#8b5cf6",
  teleport: "#3b82f6",
};

function RegionForm({ region, onSave, onCancel }: {
  region: Partial<SceneRegion>;
  onSave: (r: SceneRegion) => void;
  onCancel: () => void;
}) {
  const [label, setLabel] = useState(region.label ?? "");
  const [trigger, setTrigger] = useState<RegionTrigger>(region.trigger ?? "damage");
  const [dmgDice, setDmgDice] = useState(region.dmgDice ?? "2d6");
  const [dmgType, setDmgType] = useState(region.dmgType ?? "fire");
  const [handoutText, setHandoutText] = useState(region.handoutText ?? "");
  const [soundUrl, setSoundUrl] = useState(region.soundUrl ?? "");
  const [soundLoop, setSoundLoop] = useState(region.soundLoop ?? true);
  const [color, setColor] = useState(region.color ?? TRIGGER_COLORS[region.trigger ?? "damage"]);
  const [visible, setVisible] = useState(region.visible ?? false);
  const regions = useStore((s) => s.regions);
  const [teleportTo, setTeleportTo] = useState(region.teleportTo ?? "");

  const otherRegions = regions.filter((r) => r.id !== region.id);

  function submit() {
    onSave({
      id: region.id ?? "",
      points: region.points ?? [],
      label: label || undefined,
      trigger,
      dmgDice: trigger === "damage" ? dmgDice : undefined,
      dmgType: trigger === "damage" ? dmgType : undefined,
      handoutText: trigger === "handout" ? handoutText : undefined,
      soundUrl: trigger === "sound" ? soundUrl : undefined,
      soundLoop: trigger === "sound" ? soundLoop : undefined,
      teleportTo: trigger === "teleport" ? teleportTo : undefined,
      color,
      visible,
    });
  }

  return (
    <div className="flex flex-col gap-2 p-2 text-[12px]">
      <div>
        <label className="text-muted block mb-0.5">Label</label>
        <input
          className="w-full bg-panel2 border border-borderc rounded px-1.5 py-0.5 text-ink"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Lava Pool, Throne Room…"
        />
      </div>

      <div>
        <label className="text-muted block mb-0.5">Trigger</label>
        <select
          className="w-full bg-panel2 border border-borderc rounded px-1.5 py-0.5 text-ink"
          value={trigger}
          onChange={(e) => {
            const t = e.target.value as RegionTrigger;
            setTrigger(t);
            setColor(TRIGGER_COLORS[t]);
          }}
        >
          {(Object.keys(TRIGGER_LABELS) as RegionTrigger[]).map((t) => (
            <option key={t} value={t}>{TRIGGER_LABELS[t]}</option>
          ))}
        </select>
      </div>

      {trigger === "damage" && (
        <>
          <div>
            <label className="text-muted block mb-0.5">Damage Dice</label>
            <input
              className="w-full bg-panel2 border border-borderc rounded px-1.5 py-0.5 text-ink"
              value={dmgDice}
              onChange={(e) => setDmgDice(e.target.value)}
              placeholder="2d6"
            />
          </div>
          <div>
            <label className="text-muted block mb-0.5">Damage Type</label>
            <input
              className="w-full bg-panel2 border border-borderc rounded px-1.5 py-0.5 text-ink"
              value={dmgType}
              onChange={(e) => setDmgType(e.target.value)}
              placeholder="fire, acid, cold…"
            />
          </div>
        </>
      )}

      {trigger === "handout" && (
        <div>
          <label className="text-muted block mb-0.5">Handout Text</label>
          <textarea
            className="w-full bg-panel2 border border-borderc rounded px-1.5 py-0.5 text-ink resize-none"
            rows={3}
            value={handoutText}
            onChange={(e) => setHandoutText(e.target.value)}
            placeholder="What the players discover…"
          />
        </div>
      )}

      {trigger === "sound" && (
        <>
          <div>
            <label className="text-muted block mb-0.5">Audio URL</label>
            <input
              className="w-full bg-panel2 border border-borderc rounded px-1.5 py-0.5 text-ink"
              value={soundUrl}
              onChange={(e) => setSoundUrl(e.target.value)}
              placeholder="https://…/ambient.mp3"
            />
          </div>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={soundLoop} onChange={(e) => setSoundLoop(e.target.checked)} />
            <span className="text-inksoft">Loop</span>
          </label>
        </>
      )}

      {trigger === "teleport" && (
        <div>
          <label className="text-muted block mb-0.5">Destination Region</label>
          <select
            className="w-full bg-panel2 border border-borderc rounded px-1.5 py-0.5 text-ink"
            value={teleportTo}
            onChange={(e) => setTeleportTo(e.target.value)}
          >
            <option value="">— pick a region —</option>
            {otherRegions.map((r) => (
              <option key={r.id} value={r.id}>{r.label ?? `Region ${r.id.slice(0, 6)}`}</option>
            ))}
          </select>
        </div>
      )}

      <div className="flex items-center gap-2">
        <div>
          <label className="text-muted block mb-0.5">Color</label>
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)}
            className="w-8 h-6 rounded border border-borderc cursor-pointer bg-transparent p-0" />
        </div>
        <label className="flex items-center gap-1.5 cursor-pointer mt-3">
          <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
          <span className="text-inksoft">Visible to players</span>
        </label>
      </div>

      <div className="flex gap-2 mt-1">
        <button
          onClick={submit}
          className="flex-1 bg-maroon text-[#f7e9d5] rounded py-1 font-cinzel text-[11px]"
        >
          Save
        </button>
        <button
          onClick={onCancel}
          className="flex-1 bg-panel2 border border-borderc rounded py-1 text-[11px]"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function RegionPanel() {
  const regions = useStore((s) => s.regions);
  const saveRegion = useStore((s) => s.saveRegion);
  const removeRegion = useStore((s) => s.removeRegion);
  const clearAllRegions = useStore((s) => s.clearAllRegions);
  const isGm = useStore((s) => s.isGm);

  const [editing, setEditing] = useState<string | null>(null);

  if (!isGm) {
    const visible = regions.filter((r) => r.visible);
    if (!visible.length) return (
      <div className="p-3 text-muted text-[12px]">No visible regions in this scene.</div>
    );
    return (
      <div className="p-2 flex flex-col gap-1">
        {visible.map((r) => (
          <div key={r.id} className="flex items-center gap-2 px-2 py-1 rounded bg-panel2 border border-borderc text-[12px]">
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0"
              style={{ background: r.color ?? TRIGGER_COLORS[r.trigger] }} />
            <span className="text-ink">{r.label ?? TRIGGER_LABELS[r.trigger]}</span>
            <span className="text-muted ml-auto">{TRIGGER_LABELS[r.trigger]}</span>
          </div>
        ))}
      </div>
    );
  }

  if (regions.length === 0) {
    return (
      <div className="p-3 text-muted text-[12px] text-center">
        No regions. Draw a polygon on the map with the Region tool, then configure it here.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0.5 p-1.5 overflow-auto">
      <div className="flex items-center justify-between px-1 py-0.5 mb-1">
        <span className="font-cinzel text-[11px] text-muted uppercase tracking-wider">Scene Regions</span>
        {regions.length > 0 && (
          <button
            onClick={() => { if (confirm("Remove all regions?")) clearAllRegions(); }}
            className="text-[10px] text-muted hover:text-red-400 px-1"
          >
            Clear all
          </button>
        )}
      </div>

      {regions.map((r) => (
        <div key={r.id}>
          <div
            className="flex items-center gap-2 px-2 py-1 rounded bg-panel2 border border-borderc cursor-pointer hover:border-maroon text-[12px]"
            onClick={() => setEditing((v) => (v === r.id ? null : r.id))}
          >
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0"
              style={{ background: r.color ?? TRIGGER_COLORS[r.trigger] }} />
            <span className="flex-1 min-w-0 truncate text-ink">
              {r.label ?? TRIGGER_LABELS[r.trigger]}
            </span>
            <span className="text-muted flex-shrink-0">{r.points.length}pts</span>
            <button
              onClick={(e) => { e.stopPropagation(); removeRegion(r.id); }}
              className="text-muted hover:text-red-400 flex-shrink-0"
              title="Delete region"
            >
              ✕
            </button>
          </div>
          {editing === r.id && (
            <div className="border border-t-0 border-borderc rounded-b bg-panel mb-1">
              <RegionForm
                region={r}
                onSave={(updated) => { saveRegion(updated); setEditing(null); }}
                onCancel={() => setEditing(null)}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
