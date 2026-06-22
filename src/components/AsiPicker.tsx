import { useState } from "react";
import { useStore } from "../store";
import { ABILITY_KEYS, ABILITY_NAME, abilityMod } from "../types";
import type { AbilityKey } from "../types";
import { hitDieSize } from "../data/srd";

interface Props {
  tokenId: string;
}

type Mode = "asi" | "feat";
type AsiMode = "+2" | "+1+1";

// Feats with mechanical implementations we can apply.
const FEATS = [
  { name: "Resilient (CON)",  desc: "+1 CON, proficiency in CON saving throws.",          changes: { con: 1 } as Partial<Record<AbilityKey, number>>, feat: "Resilient (CON)" },
  { name: "Resilient (DEX)",  desc: "+1 DEX, proficiency in DEX saving throws.",          changes: { dex: 1 } as Partial<Record<AbilityKey, number>>, feat: "Resilient (DEX)" },
  { name: "Resilient (WIS)",  desc: "+1 WIS, proficiency in WIS saving throws.",          changes: { wis: 1 } as Partial<Record<AbilityKey, number>>, feat: "Resilient (WIS)" },
  { name: "Tough",            desc: "+2 max HP per character level (handled manually — record it here).", changes: {} as Partial<Record<AbilityKey, number>>, feat: "Tough" },
  { name: "War Caster",       desc: "Advantage on CON saves for concentration (note recorded).",           changes: {} as Partial<Record<AbilityKey, number>>, feat: "War Caster" },
  { name: "Alert",            desc: "+5 initiative (note recorded; add to init manually).",                changes: {} as Partial<Record<AbilityKey, number>>, feat: "Alert" },
  { name: "Lucky",            desc: "3 luck points per long rest (track separately).",    changes: {} as Partial<Record<AbilityKey, number>>, feat: "Lucky" },
  { name: "Skilled",          desc: "Gain proficiency in 3 skills (add via Edit Sheet → Skills).", changes: {} as Partial<Record<AbilityKey, number>>, feat: "Skilled" },
  { name: "Magic Initiate",   desc: "Learn 2 cantrips + 1 1st-level spell (add via Edit Sheet → Spells).", changes: {} as Partial<Record<AbilityKey, number>>, feat: "Magic Initiate" },
  { name: "Sharpshooter",     desc: "Ignore cover, no long-range penalty (note recorded).",changes: {} as Partial<Record<AbilityKey, number>>, feat: "Sharpshooter" },
];

export default function AsiPicker({ tokenId }: Props) {
  const combatant = useStore((s) => s.combatants.find((c) => c.id === tokenId));
  const applyAsi = useStore((s) => s.applyAsi);
  const setAsiPending = useStore((s) => s.setAsiPending);

  const [mode, setMode] = useState<Mode>("asi");
  const [asiMode, setAsiMode] = useState<AsiMode>("+2");
  // +2: which single ability gets +2
  const [singlePick, setSinglePick] = useState<AbilityKey | null>(null);
  // +1+1: which two abilities each get +1
  const [twoPickA, setTwoPickA] = useState<AbilityKey | null>(null);
  const [twoPickB, setTwoPickB] = useState<AbilityKey | null>(null);
  const [featPick, setFeatPick] = useState<number | null>(null);

  if (!combatant) return null;
  const sheet = combatant.sheet;
  const abilities = sheet?.abilities ?? { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  const level = sheet?.level ?? 1;

  const canConfirm =
    mode === "feat"
      ? featPick !== null
      : asiMode === "+2"
      ? singlePick !== null
      : twoPickA !== null && twoPickB !== null && twoPickA !== twoPickB;

  const handleConfirm = () => {
    if (mode === "feat" && featPick !== null) {
      const f = FEATS[featPick];
      let changes = { ...f.changes };
      // Tough: +2 HP per level on max HP (apply as sheet note; actual max is on Combatant, not sheet).
      applyAsi(tokenId, changes, f.feat);
      return;
    }
    if (asiMode === "+2" && singlePick) {
      applyAsi(tokenId, { [singlePick]: 2 } as Partial<Record<AbilityKey, number>>);
    } else if (twoPickA && twoPickB) {
      applyAsi(tokenId, { [twoPickA]: 1, [twoPickB]: 1 } as Partial<Record<AbilityKey, number>>);
    }
  };

  const AbilityBtn = ({ k, picked, onPick, disabled: dis }: {
    k: AbilityKey;
    picked: boolean;
    onPick: () => void;
    disabled?: boolean;
  }) => {
    const score = abilities[k];
    const mod = abilityMod(score);
    const capped = score >= 20;
    return (
      <button
        onClick={onPick}
        disabled={dis || capped}
        className={
          "flex flex-col items-center rounded-xl border px-3 py-2 transition-colors " +
          (picked
            ? "bg-maroon border-maroon text-[#f7e9d5]"
            : capped
            ? "bg-panel2 border-borderc text-muted cursor-not-allowed opacity-50"
            : "bg-panel2 border-borderc text-inksoft hover:border-maroon/60 hover:bg-maroon/10")
        }
      >
        <span className="text-[9px] font-cinzel uppercase tracking-wider">{k}</span>
        <span className="font-cinzel text-[20px] leading-tight">{score}</span>
        <span className="text-[10px] opacity-75">{mod >= 0 ? "+" : ""}{mod}</span>
        {capped && <span className="text-[8px] text-muted">MAX</span>}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-[400] bg-black/70 grid place-items-center p-4">
      <div className="w-[520px] max-w-full bg-panel border border-borderc rounded-2xl shadow-soft flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-borderc">
          <span className="text-2xl">🌟</span>
          <div className="flex-1">
            <h2 className="font-cinzel text-[15px] text-ink">Ability Score Improvement</h2>
            <p className="text-[11px] text-muted mt-0.5">
              {combatant.name} reached level {level} — choose an improvement or feat
            </p>
          </div>
        </div>

        {/* Mode tabs */}
        <div className="flex border-b border-borderc shrink-0">
          {(["asi", "feat"] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={
                "flex-1 py-2.5 font-cinzel text-[12px] transition-colors " +
                (mode === m ? "text-ink border-b-2 border-maroon" : "text-muted hover:text-inksoft")
              }
            >
              {m === "asi" ? "Ability Score Improvement" : "Choose a Feat"}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto max-h-[60vh]">
          {mode === "asi" ? (
            <>
              {/* +2 / +1+1 toggle */}
              <div className="flex gap-2 mb-4">
                {(["+2", "+1+1"] as AsiMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => { setAsiMode(m); setSinglePick(null); setTwoPickA(null); setTwoPickB(null); }}
                    className={
                      "flex-1 py-2 rounded-lg font-cinzel text-[12px] border transition-colors " +
                      (asiMode === m
                        ? "bg-maroon border-maroon text-[#f7e9d5]"
                        : "bg-panel2 border-borderc text-inksoft hover:bg-orangerow hover:text-[#43240f]")
                    }
                  >
                    {m === "+2" ? "+2 to one ability" : "+1 to two abilities"}
                  </button>
                ))}
              </div>

              {asiMode === "+2" ? (
                <>
                  <p className="text-[11px] text-muted mb-3">Select one ability to increase by 2 (max 20):</p>
                  <div className="flex gap-2 flex-wrap justify-center">
                    {ABILITY_KEYS.map((k) => (
                      <AbilityBtn
                        key={k}
                        k={k}
                        picked={singlePick === k}
                        onPick={() => setSinglePick(singlePick === k ? null : k)}
                      />
                    ))}
                  </div>
                  {singlePick && (
                    <p className="text-[11px] text-maroon font-cinzel mt-3 text-center">
                      {ABILITY_NAME[singlePick]} {abilities[singlePick]} → {Math.min(20, abilities[singlePick] + 2)}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-[11px] text-muted mb-3">Select two different abilities to each increase by 1:</p>
                  <div className="flex gap-2 flex-wrap justify-center">
                    {ABILITY_KEYS.map((k) => (
                      <AbilityBtn
                        key={k}
                        k={k}
                        picked={twoPickA === k || twoPickB === k}
                        disabled={
                          (twoPickA !== null && twoPickB !== null && twoPickA !== k && twoPickB !== k)
                        }
                        onPick={() => {
                          if (twoPickA === k) { setTwoPickA(twoPickB); setTwoPickB(null); }
                          else if (twoPickB === k) setTwoPickB(null);
                          else if (twoPickA === null) setTwoPickA(k);
                          else setTwoPickB(k);
                        }}
                      />
                    ))}
                  </div>
                  {(twoPickA || twoPickB) && (
                    <p className="text-[11px] text-maroon font-cinzel mt-3 text-center">
                      {[twoPickA, twoPickB].filter(Boolean).map((k) =>
                        `${ABILITY_NAME[k!]} ${abilities[k!]} → ${Math.min(20, abilities[k!] + 1)}`
                      ).join("  ·  ")}
                    </p>
                  )}
                </>
              )}
            </>
          ) : (
            /* Feat list */
            <div className="flex flex-col gap-2">
              {FEATS.map((f, i) => (
                <button
                  key={f.name}
                  onClick={() => setFeatPick(i === featPick ? null : i)}
                  className={
                    "flex items-start gap-3 p-3 rounded-xl border text-left transition-colors " +
                    (featPick === i
                      ? "bg-maroon/20 border-maroon text-ink"
                      : "bg-panel2 border-borderc hover:border-maroon/50 text-inksoft")
                  }
                >
                  <span className="w-4 h-4 mt-0.5 shrink-0 rounded-full border-2 flex items-center justify-center border-current">
                    {featPick === i && <span className="w-2 h-2 rounded-full bg-maroon block" />}
                  </span>
                  <div>
                    <div className="font-cinzel text-[12px]">{f.name}</div>
                    <div className="text-[11px] text-muted mt-0.5">{f.desc}</div>
                    {Object.keys(f.changes).length > 0 && (
                      <div className="text-[10px] text-maroon font-cinzel mt-1">
                        {Object.entries(f.changes).map(([k, v]) => `${k.toUpperCase()} +${v}`).join(", ")}
                        {" "}· Prof save
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-borderc px-5 py-3 flex gap-2 items-center shrink-0">
          <button
            onClick={handleConfirm}
            disabled={!canConfirm}
            className="px-6 py-2 rounded-lg bg-maroon text-[#f7e9d5] hover:bg-maroondk font-cinzel text-[13px] disabled:opacity-50"
          >
            Confirm
          </button>
          <button
            onClick={() => setAsiPending(null)}
            className="px-4 py-2 rounded-lg bg-panel2 border border-borderc font-cinzel text-[12px] text-inksoft hover:bg-orangerow"
          >
            Decide Later
          </button>
          <span className="text-[10px] text-muted ml-auto">Level {level} · {hitDieSize(sheet?.className ?? "")}d HP</span>
        </div>
      </div>
    </div>
  );
}
