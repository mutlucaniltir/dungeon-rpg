import { useLayoutEffect, useRef, useState } from "react";
import { useStore } from "../store";
import { useLang } from "../hooks/useLang";
import { DEFAULT_VISION, SIZES, STATUSES } from "../types";
import { CONDITION_BY_ID } from "../data/srd";

interface Props {
  tokenId: string;
  x: number;
  y: number;
  onClose: () => void;
}

function NumField({
  label,
  val,
  setVal,
  disabled,
}: {
  label: string;
  val: number;
  setVal: (n: number) => void;
  disabled: boolean;
}) {
  return (
    <label className="flex flex-col items-center gap-0.5">
      <span className="text-[9px] tracking-wider text-muted uppercase">{label}</span>
      <input
        type="number"
        value={val}
        disabled={disabled}
        onChange={(e) => setVal(Number(e.target.value))}
        className="w-[52px] px-1 py-1 rounded-md bg-panel2 border border-borderc text-center text-[13px] outline-none disabled:opacity-50"
      />
    </label>
  );
}

export default function TokenMenu({ tokenId, x, y, onClose }: Props) {
  const c = useStore((s) => s.combatants.find((k) => k.id === tokenId));
  const canEdit = useStore((s) => s.canEdit(tokenId));
  const isGm = useStore((s) => s.isGm);
  const updateToken = useStore((s) => s.updateToken);
  const toggleStatus = useStore((s) => s.toggleStatus);
  const toggleTokenHidden = useStore((s) => s.toggleTokenHidden);
  const removeToken = useStore((s) => s.removeToken);
  const openSheet = useStore((s) => s.openSheet);
  const t = useLang();

  const [name, setName] = useState(c?.name ?? "");
  const [ac, setAc] = useState(c?.ac ?? 10);
  const [hp, setHp] = useState(c?.hp ?? 10);
  const [max, setMax] = useState(c?.max ?? 10);
  const [init, setInit] = useState(c?.init ?? 10);
  const [size, setSize] = useState(c?.size ?? 1);
  const [tempHp, setTempHp] = useState(c?.tempHp ?? 0);
  const [showName, setShowName] = useState(c?.showName ?? false);
  const [auraRadius, setAuraRadius] = useState(c?.aura?.radius ?? 0);
  const [auraColor, setAuraColor] = useState(c?.aura?.color ?? "#e0934a");
  const [vision, setVision] = useState(c?.vision ?? DEFAULT_VISION);
  const [darkvision, setDarkvision] = useState(c?.darkvision ?? 0);
  const [light, setLight] = useState(c?.light ?? 0);
  const [dimLight, setDimLight] = useState(c?.dimLight ?? 0);
  const [lightColor, setLightColor] = useState(c?.lightColor ?? "#ffa040");
  const [confirmRm, setConfirmRm] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x - 10, top: y - 10 });
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const parent = el.offsetParent as HTMLElement | null;
    const pw = parent?.clientWidth ?? window.innerWidth;
    const ph = parent?.clientHeight ?? window.innerHeight;
    setPos({
      left: Math.min(Math.max(6, x - 10), Math.max(6, pw - el.offsetWidth - 6)),
      top: Math.min(Math.max(6, y - 10), Math.max(6, ph - el.offsetHeight - 6)),
    });
  }, [x, y]);

  if (!c) return null;

  const save = () => {
    updateToken(tokenId, {
      name: name.trim() || c.name,
      ac: Number(ac) || 0,
      hp: Number(hp) || 0,
      max: Math.max(1, Number(max) || 1),
      init: Number(init) || 0,
      size,
      tempHp: Number(tempHp) || 0,
      showName,
      aura: auraRadius > 0 ? { radius: Number(auraRadius), color: auraColor } : null,
      vision: Number(vision) || 0,
      darkvision: Number(darkvision) || 0,
      light: Number(light) || 0,
      dimLight: Number(dimLight) || 0,
      lightColor: lightColor || undefined,
    });
    onClose();
  };

  return (
    <>
      <div
        className="absolute inset-0 z-40"
        onClick={onClose}
        onContextMenu={(e) => { e.preventDefault(); onClose(); }}
      />
      <div
        ref={menuRef}
        className="absolute z-50 w-[248px] max-h-[90%] overflow-y-auto bg-panel border border-borderc rounded-xl shadow-soft p-3"
        style={{ left: pos.left, top: pos.top }}
      >
        <div className="flex items-center justify-between mb-2">
          <span className="font-cinzel text-sm text-maroon font-semibold truncate">{c.name}</span>
          <button onClick={onClose} className="text-inksoft text-xs px-1 hover:text-ink">✕</button>
        </div>

        <input
          value={name}
          disabled={!canEdit}
          onChange={(e) => setName(e.target.value)}
          className="w-full mb-2 px-2 py-1.5 rounded-md bg-panel2 border border-borderc text-[13px] outline-none disabled:opacity-50"
          placeholder={t("token.name")}
        />

        <button
          onClick={() => { openSheet(tokenId); onClose(); }}
          className="w-full mb-2 py-1.5 rounded-md bg-panel2 border border-borderc text-inksoft font-cinzel text-[11px] hover:bg-orangerow hover:text-[#43240f] flex items-center justify-center gap-1.5"
        >
          {t("token.openSheet")}
        </button>

        <div className="flex justify-between mb-2">
          <NumField label={t("token.ac")} val={ac} setVal={setAc} disabled={!canEdit} />
          <NumField label={t("token.hp")} val={hp} setVal={setHp} disabled={!canEdit} />
          <NumField label={t("token.max")} val={max} setVal={setMax} disabled={!canEdit} />
          <NumField label={t("token.init")} val={init} setVal={setInit} disabled={!canEdit} />
        </div>

        <div className="flex items-end justify-between gap-2 mb-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] tracking-wider text-muted uppercase">{t("token.size")}</span>
            <div className="flex gap-0.5">
              {SIZES.map((s) => (
                <button
                  key={s.value}
                  disabled={!canEdit}
                  onClick={() => setSize(s.value)}
                  title={s.label}
                  className={
                    "w-7 h-7 rounded-md border text-[11px] font-cinzel disabled:opacity-50 " +
                    (size === s.value
                      ? "bg-orangerow border-maroon text-[#43240f]"
                      : "bg-panel2 border-borderc text-inksoft")
                  }
                >
                  {s.abbr}
                </button>
              ))}
            </div>
          </div>
          <NumField label={t("token.tempHp")} val={tempHp} setVal={setTempHp} disabled={!canEdit} />
          <label className="flex flex-col items-center gap-0.5 cursor-pointer">
            <span className="text-[9px] tracking-wider text-muted uppercase">{t("token.name")}</span>
            <input
              type="checkbox"
              checked={showName}
              disabled={!canEdit}
              onChange={(e) => setShowName(e.target.checked)}
              className="w-5 h-5 mt-1"
            />
          </label>
        </div>

        <div className="flex items-center gap-2 mb-2.5 text-[11px] text-inksoft">
          <span className="text-[9px] tracking-wider text-muted uppercase">{t("token.aura")}</span>
          <input
            type="number"
            min={0}
            step={5}
            value={auraRadius}
            disabled={!canEdit}
            onChange={(e) => setAuraRadius(Math.max(0, Number(e.target.value) || 0))}
            className="w-14 px-1.5 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none disabled:opacity-50"
          />
          <span className="text-muted">{t("token.ft")}</span>
          <input
            type="color"
            value={auraColor}
            disabled={!canEdit || auraRadius <= 0}
            onChange={(e) => setAuraColor(e.target.value)}
            className="w-7 h-7 rounded-md border border-borderc bg-panel2 disabled:opacity-50"
          />
          {auraRadius > 0 && canEdit && (
            <button onClick={() => setAuraRadius(0)} className="text-bad text-[11px] hover:underline">
              {t("token.auraOff")}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-2.5 text-[11px] text-inksoft">
          <span className="text-[9px] tracking-wider text-muted uppercase">{t("token.sight")}</span>
          <input
            type="number" min={0} step={5} value={vision} disabled={!canEdit}
            onChange={(e) => setVision(Math.max(0, Number(e.target.value) || 0))}
            className="w-14 px-1.5 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none disabled:opacity-50"
          />
          <span className="text-muted">{t("token.ft")}</span>
          <span className="text-[9px] tracking-wider text-muted uppercase ml-1">{t("token.darkvision")}</span>
          <input
            type="number" min={0} step={5} value={darkvision} disabled={!canEdit}
            onChange={(e) => setDarkvision(Math.max(0, Number(e.target.value) || 0))}
            title={t("token.dvTitle")}
            className="w-14 px-1.5 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none disabled:opacity-50"
          />
          <span className="text-muted">{t("token.ft")}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 mb-2.5 text-[11px] text-inksoft">
          <span className="text-[9px] tracking-wider text-muted uppercase">{t("token.bright")}</span>
          <input
            type="number" min={0} step={5} value={light} disabled={!canEdit}
            onChange={(e) => setLight(Math.max(0, Number(e.target.value) || 0))}
            title={t("token.brightTitle")}
            className="w-14 px-1.5 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none disabled:opacity-50"
          />
          <span className="text-muted">{t("token.ft")}</span>
          <span className="text-[9px] tracking-wider text-muted uppercase ml-1">{t("token.dim")}</span>
          <input
            type="number" min={0} step={5} value={dimLight} disabled={!canEdit}
            onChange={(e) => setDimLight(Math.max(0, Number(e.target.value) || 0))}
            title={t("token.dimTitle")}
            className="w-14 px-1.5 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none disabled:opacity-50"
          />
          <span className="text-muted">{t("token.ft")}</span>
          {light > 0 && canEdit && (
            <input
              type="color" value={lightColor} disabled={!canEdit}
              onChange={(e) => setLightColor(e.target.value)}
              title={t("token.lightColor")}
              className="w-7 h-7 rounded cursor-pointer border border-borderc bg-panel2 p-0.5 disabled:opacity-50"
            />
          )}
        </div>

        {canEdit && (
          <div className="flex items-center gap-2 mb-2.5 text-[11px] text-inksoft">
            <span className="text-[9px] tracking-wider text-muted uppercase">{t("token.facing")}</span>
            <button onClick={() => updateToken(tokenId, { rot: (c.rot ?? 0) - 45 })} title={t("token.rotLeft")} className="w-7 h-7 rounded-md bg-panel2 border border-borderc">⟲</button>
            <span className="w-10 text-center">{(((c.rot ?? 0) % 360) + 360) % 360}°</span>
            <button onClick={() => updateToken(tokenId, { rot: (c.rot ?? 0) + 45 })} title={t("token.rotRight")} className="w-7 h-7 rounded-md bg-panel2 border border-borderc">⟳</button>
            {(c.rot ?? 0) % 360 !== 0 && (
              <button onClick={() => updateToken(tokenId, { rot: 0 })} className="text-[10px] hover:text-maroon">{t("token.rotReset")}</button>
            )}
          </div>
        )}

        {isGm && (
          <button
            onClick={() => toggleTokenHidden(tokenId)}
            className={
              "w-full mb-2.5 py-1.5 rounded-md border font-cinzel text-[11px] flex items-center justify-center gap-1.5 " +
              (c.hidden
                ? "bg-[#efe9ff] border-[#7a5cff] text-[#3a2b8c]"
                : "bg-panel2 border-borderc text-inksoft hover:bg-orangerow hover:text-[#43240f]")
            }
            title={t("token.hiddenTitle")}
          >
            {c.hidden ? t("token.revealBtn") : t("token.hideBtn")}
          </button>
        )}

        <div className="text-[9px] tracking-wider text-muted uppercase mb-1">{t("token.conditions")}</div>
        <div className="grid grid-cols-4 gap-1 mb-2.5">
          {STATUSES.map((st) => {
            const on = (c.status ?? []).includes(st.key);
            return (
              <button
                key={st.key}
                title={st.label + (CONDITION_BY_ID[st.key] ? " — " + CONDITION_BY_ID[st.key].desc : "")}
                onClick={() => toggleStatus(tokenId, st.key)}
                className={
                  "h-8 rounded-md border text-base grid place-items-center " +
                  (on ? "bg-orangerow border-maroon" : "bg-panel2 border-borderc opacity-60 hover:opacity-100")
                }
              >
                {st.emoji}
              </button>
            );
          })}
        </div>

        {canEdit ? (
          <div className="flex gap-1.5">
            <button
              onClick={save}
              className="flex-1 py-1.5 rounded-md bg-maroon hover:bg-maroondk text-[#f7e9d5] font-cinzel text-[11px]"
            >
              {t("token.save")}
            </button>
            {!confirmRm ? (
              <button
                onClick={() => setConfirmRm(true)}
                className="px-2.5 py-1.5 rounded-md bg-panel2 border border-borderc text-bad font-cinzel text-[11px] hover:border-bad"
              >
                {t("token.remove")}
              </button>
            ) : (
              <button
                onClick={() => { removeToken(tokenId); onClose(); }}
                className="px-2.5 py-1.5 rounded-md bg-bad text-white font-cinzel text-[11px]"
              >
                {t("token.confirmRemove")}
              </button>
            )}
          </div>
        ) : (
          <div className="text-[11px] text-muted italic">
            {t("token.readOnly")}
          </div>
        )}
      </div>
    </>
  );
}
