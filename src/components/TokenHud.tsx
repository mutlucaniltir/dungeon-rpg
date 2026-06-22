import { useEffect, useMemo, useState } from "react";
import { useStore } from "../store";
import { abilityMod, STATUSES } from "../types";
import type { SheetAttack } from "../types";
import { loadSpells, type SrdSpell } from "../data/srd";
import GameIcon from "./GameIcon";

// What a drag from the HUD will resolve to when released on a target.
export type DragAction =
  | { kind: "attack"; atk: SheetAttack }
  | { kind: "spell"; spell: SrdSpell; slot: number };

interface Props {
  tokenId: string;
  x: number; // token centre, screen px within the map wrapper
  yTop: number; // token top edge, screen px
  yBottom: number; // token bottom edge, screen px
  boundsW: number;
  onBeginDrag: (attackerId: string, action: DragAction, clientX: number, clientY: number) => void;
}

const sgn = (n: number) => (n >= 0 ? "+" + n : String(n));

// Foundry-style token HUD: a quick-action cluster that floats by the selected
// token — HP nudge, weapon/spell attack pickers (drag a row onto a target),
// open sheet, conditions, facing, and (GM) hide.
export default function TokenHud({ tokenId, x, yTop, yBottom, boundsW, onBeginDrag }: Props) {
  const c = useStore((s) => s.combatants.find((k) => k.id === tokenId));
  const isGm = useStore((s) => s.isGm);
  const changeHP = useStore((s) => s.changeHP);
  const openSheet = useStore((s) => s.openSheet);
  const toggleStatus = useStore((s) => s.toggleStatus);
  const toggleTokenHidden = useStore((s) => s.toggleTokenHidden);
  const updateToken = useStore((s) => s.updateToken);
  const select = useStore((s) => s.select);
  const [pop, setPop] = useState<"cond" | "atk" | "spell" | null>(null);
  const [allSpells, setAllSpells] = useState<SrdSpell[] | null>(null);

  const sheet = c?.sheet;

  useEffect(() => {
    if (pop === "spell" && sheet?.spells?.length && !allSpells) loadSpells().then(setAllSpells);
  }, [pop, sheet, allSpells]);

  const attacks: SheetAttack[] = useMemo(() => {
    if (!sheet) return [];
    const inv = (sheet.inventory ?? [])
      .filter((it) => it.kind === "weapon" && it.equipped && it.dmg)
      .map((it) => ({
        id: "eq-" + it.id,
        name: it.name,
        ability: it.ability ?? ("str" as const),
        proficient: true,
        dmg: it.dmg!,
        dmgType: it.dmgType ?? "",
        addAbilityToDmg: true,
        range: it.range,
      }));
    return [...sheet.attacks, ...inv];
  }, [sheet]);

  const knownSpells = useMemo(
    () => (allSpells && sheet ? allSpells.filter((sp) => sheet.spells.includes(sp.id)).sort((a, b) => a.level - b.level) : []),
    [allSpells, sheet],
  );

  if (!c) return null;

  const lowestSlotFor = (sp: SrdSpell): number => {
    if (!sheet || sp.level === 0) return 0;
    for (let l = sp.level; l <= 9; l++) {
      const s = sheet.slots[String(l)];
      if (s && s.used < s.max) return l;
    }
    return -1;
  };

  const hasSpells = (sheet?.spells?.length ?? 0) > 0;
  const above = yTop > 64;
  const left = Math.max(40, Math.min(boundsW - 40, x));
  const top = above ? yTop - 8 : yBottom + 8;

  const Btn = ({ title, onClick, children, on = false }: { title: string; onClick: () => void; children: React.ReactNode; on?: boolean }) => (
    <button
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      title={title}
      aria-label={title}
      className={
        "w-7 h-7 rounded-md grid place-items-center text-[13px] border " +
        (on ? "bg-maroon text-[#f7e9d5] border-maroon" : "bg-panel2 text-inksoft border-borderc hover:bg-orangerow hover:text-[#43240f]")
      }
    >
      {children}
    </button>
  );

  const popBox = "bg-panel/95 border border-borderc rounded-lg shadow-soft p-1.5 w-[230px] max-h-[200px] overflow-auto";

  return (
    <div
      className="absolute z-20 -translate-x-1/2"
      style={{ left, top, transform: `translate(-50%, ${above ? "-100%" : "0"})` }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center gap-1 bg-panel/95 border border-borderc rounded-lg shadow-soft px-1.5 py-1">
          <Btn title="Damage 1" onClick={() => changeHP(c.id, -1)}>−</Btn>
          <span className="min-w-[44px] text-center font-cinzel text-[12px] text-ink leading-none">
            {c.hp}<span className="text-muted">/{c.max}</span>
          </span>
          <Btn title="Heal 1" onClick={() => changeHP(c.id, 1)}>＋</Btn>
          <span className="w-px h-5 bg-borderc mx-0.5" />
          {attacks.length > 0 && <Btn title="Weapon attack — pick one, then drag to a target" on={pop === "atk"} onClick={() => setPop((p) => (p === "atk" ? null : "atk"))}>⚔️</Btn>}
          {hasSpells && <Btn title="Cast a spell — pick one, then drag to a target" on={pop === "spell"} onClick={() => setPop((p) => (p === "spell" ? null : "spell"))}>✨</Btn>}
          <Btn title="Open character sheet" onClick={() => openSheet(c.id)}><GameIcon iconKey="scroll" size={15} color="currentColor" /></Btn>
          <Btn title="Conditions" on={pop === "cond"} onClick={() => setPop((p) => (p === "cond" ? null : "cond"))}>✦</Btn>
          <Btn title="Rotate left" onClick={() => updateToken(c.id, { rot: (c.rot ?? 0) - 45 })}>⟲</Btn>
          <Btn title="Rotate right" onClick={() => updateToken(c.id, { rot: (c.rot ?? 0) + 45 })}>⟳</Btn>
          {isGm && (
            <Btn title={c.hidden ? "Reveal to players" : "Hide from players"} on={c.hidden} onClick={() => toggleTokenHidden(c.id)}>
              {c.hidden ? "🙈" : "👁️"}
            </Btn>
          )}
          <span className="w-px h-5 bg-borderc mx-0.5" />
          <Btn title="Deselect" onClick={() => select("")}>✕</Btn>
        </div>

        {pop === "cond" && (
          <div className="grid grid-cols-6 gap-1 bg-panel/95 border border-borderc rounded-lg shadow-soft p-1.5 max-w-[228px]">
            {STATUSES.map((st) => {
              const on = (c.status ?? []).includes(st.key);
              return (
                <button
                  key={st.key}
                  title={st.label}
                  onClick={(e) => { e.stopPropagation(); toggleStatus(c.id, st.key); }}
                  className={"w-7 h-7 rounded-md grid place-items-center text-[15px] border " + (on ? "bg-orangerow border-maroon" : "bg-panel2 border-borderc opacity-60 hover:opacity-100")}
                >
                  {st.emoji}
                </button>
              );
            })}
          </div>
        )}

        {pop === "atk" && (
          <div className={popBox}>
            <div className="text-[9px] tracking-wider text-muted uppercase px-1 pb-1">Drag a weapon to a target</div>
            {attacks.map((a) => {
              const mod = (sheet ? abilityMod(sheet.abilities[a.ability]) : 0) + (a.proficient && sheet ? sheet.prof : 0);
              return (
                <button
                  key={a.id}
                  onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); onBeginDrag(c.id, { kind: "attack", atk: a }, e.clientX, e.clientY); setPop(null); }}
                  className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md mb-0.5 text-[12px] bg-panel2 border border-borderc hover:bg-bad hover:text-white cursor-grab touch-none"
                >
                  <span className="font-semibold truncate">⚔️ {a.name}</span>
                  <span className="opacity-80 flex-none">{sgn(mod)} · {a.dmg}{a.range ? ` · ${a.range}` : ""}</span>
                </button>
              );
            })}
          </div>
        )}

        {pop === "spell" && (
          <div className={popBox}>
            <div className="text-[9px] tracking-wider text-muted uppercase px-1 pb-1">Drag a spell to a target</div>
            {!allSpells ? (
              <div className="text-[11px] text-muted italic p-1">Loading spellbook…</div>
            ) : knownSpells.length === 0 ? (
              <div className="text-[11px] text-muted italic p-1">No spells known.</div>
            ) : (
              knownSpells.map((sp) => {
                const slot = lowestSlotFor(sp);
                const ok = slot !== -1;
                const tag = sp.level === 0 ? "cantrip" : ok ? "slot " + slot : "no slots";
                return (
                  <button
                    key={sp.id}
                    disabled={!ok}
                    title={ok ? sp.range : "No spell slot available"}
                    onPointerDown={ok ? (e) => { e.preventDefault(); e.stopPropagation(); onBeginDrag(c.id, { kind: "spell", spell: sp, slot }, e.clientX, e.clientY); setPop(null); } : undefined}
                    className={
                      "w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md mb-0.5 text-[12px] border " +
                      (ok ? "bg-panel2 border-borderc hover:bg-maroon hover:text-[#f7e9d5] cursor-grab touch-none" : "bg-panel2 border-borderc opacity-40 cursor-not-allowed")
                    }
                  >
                    <span className="font-semibold truncate">✨ {sp.name}</span>
                    <span className="opacity-80 flex-none">{tag}</span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
