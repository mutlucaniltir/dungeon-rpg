import { useState } from "react";
import { useStore } from "../store";
import { useLang } from "../hooks/useLang";
import { STATUS_EMOJI } from "../types";
import GameIcon from "./GameIcon";

export default function InitiativeTracker() {
  const [collapsed, setCollapsed] = useState(false);
  const combatants = useStore((s) => s.combatants);
  const selectedId = useStore((s) => s.selectedId);
  const activeId = useStore((s) => s.activeId);
  const round = useStore((s) => s.round);
  const select = useStore((s) => s.select);
  const advanceTurn = useStore((s) => s.advanceTurn);
  const active = useStore((s) => s.active());
  const isGm = useStore((s) => s.isGm);
  const onlineIds = useStore((s) => s.onlineIds);
  const canEdit = useStore((s) => s.canEdit);
  const toggleDelay = useStore((s) => s.toggleDelay);
  const actNow = useStore((s) => s.actNow);
  const updateToken = useStore((s) => s.updateToken);
  const t = useLang();

  const order = [...combatants].sort((a, b) => b.init - a.init);

  const hasLegendary = order.some((c) => (c.legendaryMax ?? 0) > 0);

  const lairInsertIdx = hasLegendary ? order.findIndex((c) => c.init <= 20) : -1;
  const activeIdx = order.findIndex((c) => c.id === activeId);
  const lairIsNow =
    hasLegendary &&
    round > 1 &&
    activeIdx >= 0 &&
    (activeIdx === lairInsertIdx || (lairInsertIdx < 0 && activeIdx === 0));

  return (
    <div className="h-full flex flex-col min-h-0">
      {!collapsed && (
        <div className="flex-1 min-h-0 overflow-auto p-1.5">
          {hasLegendary && lairInsertIdx === -1 && (
            <LairRow active={lairIsNow && activeIdx === 0} round={round} />
          )}

          {order.map((c, idx) => {
            const isActive = c.id === activeId;
            const isSel = c.id === selectedId;
            const canEditThis = canEdit(c.id);
            const legMax = c.legendaryMax ?? 0;
            const legLeft = c.legendaryActions ?? legMax;

            return (
              <div key={c.id}>
                {hasLegendary && idx === lairInsertIdx && (
                  <LairRow active={lairIsNow} round={round} />
                )}

                <div
                  onClick={() => select(c.id)}
                  className={
                    "flex items-center gap-2 px-1.5 py-1 rounded-lg mb-[2px] cursor-pointer " +
                    (c.dead || c.delayed ? "opacity-55 " : "") +
                    (isActive ? "bg-orangerow" : isSel ? "bg-orangesoft" : "hover:bg-panel2")
                  }
                >
                  <div
                    className="w-[28px] h-[28px] rounded-full grid place-items-center text-[14px] border-2 border-panel ring-1 ring-borderc flex-shrink-0 bg-cover bg-center"
                    style={{
                      background: c.img ? undefined : c.color,
                      backgroundImage: c.img ? `url(${c.img})` : undefined,
                    }}
                  >
                    {c.img ? "" : <GameIcon emoji={c.emoji} size={18} />}
                  </div>
                  <div className="flex-1 min-w-0 flex items-baseline gap-1.5">
                    <span className="font-semibold text-[13px] truncate">{c.name}</span>
                    {c.player && c.owner && onlineIds.includes(c.owner) && (
                      <span title="Online" className="w-2 h-2 rounded-full bg-good inline-block flex-shrink-0 self-center" />
                    )}
                    <span className="text-[10.5px] text-inksoft whitespace-nowrap">
                      {c.ac}AC {c.hp}/{c.max}{" "}
                      {(c.status ?? []).map((k) => STATUS_EMOJI[k] || "").join("")}
                    </span>
                  </div>

                  {(isGm || canEditThis) && !c.dead && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        updateToken(c.id, { reactionUsed: !c.reactionUsed });
                      }}
                      title={c.reactionUsed ? t("init.reactionUsed") : t("init.reaction")}
                      className={"text-[13px] flex-shrink-0 " + (c.reactionUsed ? "opacity-30" : "text-good")}
                    >
                      ⚡
                    </button>
                  )}

                  {(c.dead || c.delayed || (c.hp === 0 && c.player)) && (
                    <span className="text-[12px] flex-shrink-0" title={c.dead ? t("init.dead") : c.delayed ? t("init.delaying") : t("init.dying")}>
                      {c.dead ? "💀" : c.delayed ? "⏸" : "🩸"}
                    </span>
                  )}
                  {canEditThis && !c.dead && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        c.delayed ? actNow(c.id) : toggleDelay(c.id);
                      }}
                      title={c.delayed ? t("init.actNow") : t("init.delay")}
                      className="text-[11px] px-1 text-inksoft hover:text-maroon flex-shrink-0"
                    >
                      {c.delayed ? "▶" : "⏸"}
                    </button>
                  )}
                  <div
                    className={
                      "w-8 h-[24px] rounded-md font-cinzel font-bold text-[13px] grid place-items-center flex-shrink-0 " +
                      (isActive ? "bg-maroon text-[#f7e9d5]" : "bg-orangerow text-[#43240f]")
                    }
                  >
                    {c.init}
                  </div>
                </div>

                {legMax > 0 && !c.dead && (
                  <div className="flex items-center gap-1 pl-10 pb-1">
                    <span className="text-[9px] tracking-wider text-muted uppercase mr-0.5">{t("init.legendary")}</span>
                    {Array.from({ length: legMax }).map((_, pi) => (
                      <button
                        key={pi}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isGm) return;
                          if (pi < legLeft) {
                            updateToken(c.id, { legendaryActions: Math.max(0, legLeft - 1) });
                          }
                        }}
                        title={pi < legLeft ? t("init.legendaryUse") : t("init.legendarySpent")}
                        disabled={!isGm || pi >= legLeft}
                        className={
                          "text-[14px] leading-none transition-opacity " +
                          (pi < legLeft ? "text-amber-400 cursor-pointer" : "text-muted opacity-30 cursor-default")
                        }
                      >
                        ◆
                      </button>
                    ))}
                    <span className="text-[10px] text-muted ml-0.5">{legLeft}/{legMax}</span>
                    {isGm && legLeft < legMax && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          updateToken(c.id, { legendaryActions: legMax });
                        }}
                        title={t("init.legendaryRestore")}
                        className="text-[10px] text-muted hover:text-ink ml-1"
                      >
                        ↺
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 bg-panel2 border-t border-borderc px-2 py-1.5 flex-shrink-0">
        <button
          onClick={() => setCollapsed((v) => !v)}
          title={collapsed ? t("init.show") : t("init.hide")}
          className="font-cinzel text-[11px] text-inksoft hover:text-ink px-1"
        >
          {collapsed ? "▸" : "▾"} R{round}
        </button>
        <div className="flex items-center gap-2 text-[12.5px] text-inksoft min-w-0">
          <button
            onClick={() => advanceTurn(-1)}
            disabled={!isGm}
            title={isGm ? t("init.previous") : t("init.gmOnly")}
            className={
              "w-[26px] h-[22px] rounded-md bg-panel border border-borderc " +
              (isGm ? "" : "opacity-40 cursor-not-allowed")
            }
          >
            ‹
          </button>
          <span className="font-cinzel truncate">{active?.emoji} {active?.name}</span>
          <button
            onClick={() => advanceTurn(1)}
            disabled={!isGm}
            title={isGm ? t("init.next") : t("init.gmOnly")}
            className={
              "w-[26px] h-[22px] rounded-md bg-panel border border-borderc " +
              (isGm ? "" : "opacity-40 cursor-not-allowed")
            }
          >
            ›
          </button>
        </div>
      </div>
    </div>
  );
}

function LairRow({ active, round }: { active: boolean; round: number }) {
  if (round < 2 && !active) {
    return (
      <div className="flex items-center gap-1.5 px-2 py-0.5 mb-[2px] rounded-md border border-dashed border-borderc opacity-40">
        <span className="text-[11px] text-muted font-cinzel">⚡ Lair — Init 20</span>
      </div>
    );
  }
  return (
    <div
      className={
        "flex items-center gap-1.5 px-2 py-1 mb-[2px] rounded-md border " +
        (active
          ? "bg-[#2a1f0a] border-amber-600 text-amber-300 animate-pulse"
          : "border-dashed border-borderc text-muted opacity-60")
      }
    >
      <span className="text-[11px] font-cinzel">⚡ Lair Action — Init 20</span>
    </div>
  );
}
