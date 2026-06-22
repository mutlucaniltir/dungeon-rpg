import { useState } from "react";
import GameIcon from "./GameIcon";
import { useStore } from "../store";
import type { Mods } from "../types";
import { abilityMod, ABILITY_KEYS } from "../types";
import { CLASS_PRESETS, presetToSheet } from "../data/srd";

const COLORS = ["#caa6c9", "#7aa37a", "#b3a6c2", "#c2a6a0", "#a8c2a0", "#c2b39a", "#d39a6a", "#8a6da0"];

export default function CharacterBuilder({ onClose }: { onClose: () => void }) {
  const createCharacter = useStore((s) => s.createCharacter);
  const [name, setName] = useState("");
  const [className, setClassName] = useState<string>("Fighter");
  const [color, setColor] = useState(COLORS[0]);

  const preset = CLASS_PRESETS[className];
  const sgn = (n: number) => (n >= 0 ? "+" : "") + n;

  const create = () => {
    const sheet = presetToSheet(className);
    const mods: Mods = {
      str: abilityMod(sheet.abilities.str),
      dex: abilityMod(sheet.abilities.dex),
      con: abilityMod(sheet.abilities.con),
      int: abilityMod(sheet.abilities.int),
      wis: abilityMod(sheet.abilities.wis),
      cha: abilityMod(sheet.abilities.cha),
      prof: sheet.prof,
    };
    createCharacter({
      name: name.trim() || className,
      className,
      emoji: preset.emoji,
      color,
      ac: preset.ac,
      hp: preset.hp,
      mods,
      sheet,
    });
    onClose();
  };

  return (
    // Backdrop scrolls when the modal is taller than the window, so the top
    // of the form is always reachable.
    <div className="fixed inset-0 z-[300] bg-black/40 overflow-y-auto" onClick={onClose}>
      <div className="min-h-full flex items-center justify-center p-4">
      <div
        className="w-[480px] max-w-full bg-panel border border-borderc rounded-2xl shadow-soft p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-cinzel text-xl text-maroon font-semibold">Create a Character</h2>
          <button onClick={onClose} className="text-muted hover:text-ink text-lg">✕</button>
        </div>

        <label className="block text-[11px] tracking-wider text-muted uppercase mb-1">Name</label>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && create()}
          placeholder="e.g. Aria Nightwind"
          className="w-full mb-4 px-3 py-2.5 rounded-lg bg-panel2 border border-borderc outline-none text-sm"
        />

        <label className="block text-[11px] tracking-wider text-muted uppercase mb-1">
          Class (D&D 5e SRD, level 1)
        </label>
        <div className="grid grid-cols-4 gap-2 mb-4">
          {Object.entries(CLASS_PRESETS).map(([cls, p]) => (
            <button
              key={cls}
              onClick={() => setClassName(cls)}
              className={
                "py-2 rounded-lg border font-cinzel text-[11px] flex flex-col items-center gap-0.5 " +
                (className === cls
                  ? "bg-orangerow text-[#43240f] border-orange font-semibold"
                  : "bg-panel2 text-inksoft border-borderc hover:bg-panel3")
              }
            >
              <GameIcon emoji={p.emoji} size={22} color={className === cls ? "#43240f" : "#7a5c43"} />
              {cls}
            </button>
          ))}
        </div>

        <label className="block text-[11px] tracking-wider text-muted uppercase mb-1">Token color</label>
        <div className="flex gap-2 mb-4">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              style={{ background: c }}
              className={
                "w-7 h-7 rounded-full border-2 " +
                (color === c ? "border-maroon" : "border-panel")
              }
            />
          ))}
        </div>

        <div className="bg-panel2 border border-borderc rounded-lg p-3 mb-3">
          <div className="flex justify-between text-[13px] text-inksoft mb-2">
            <span>{preset.ac} AC</span>
            <span>{preset.hp} HP</span>
            <span className="font-cinzel">{className}</span>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {ABILITY_KEYS.map((k) => (
              <div key={k} className="bg-panel border border-borderc rounded-md text-center py-1">
                <div className="text-[9px] uppercase text-muted">{k}</div>
                <div className="font-cinzel text-sm font-semibold">{preset.scores[k]}</div>
                <div className="text-[10px] text-inksoft">{sgn(abilityMod(preset.scores[k]))}</div>
              </div>
            ))}
          </div>
          <div className="text-[11.5px] text-inksoft mt-2 leading-relaxed">
            <div>
              <b>⚔️ Weapons:</b>{" "}
              {preset.weapons.map((w) => w.replace(/-/g, " ")).join(", ")}
            </div>
            <div>
              <b>✨ Spells:</b>{" "}
              {preset.spells?.length
                ? preset.spells.map((s) => s.replace(/-/g, " ")).join(", ") +
                  (preset.slots1 ? ` · ${preset.slots1}× level-1 slots` : "")
                : "none (martial class — add any later via the sheet editor)"}
            </div>
          </div>
        </div>

        <p className="text-[11px] text-muted mb-4">
          Attacks and spells land on the character sheet — fine-tune everything later
          via ✎ on the character card.
        </p>

        <button
          onClick={create}
          className="w-full bg-maroon hover:bg-maroondk text-[#f7e9d5] py-2.5 rounded-lg font-cinzel text-sm"
        >
          Create Character
        </button>
      </div>
      </div>
    </div>
  );
}
