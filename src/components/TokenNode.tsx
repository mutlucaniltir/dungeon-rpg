import { useEffect, useState } from "react";
import { Group, Circle, Text, Rect, Path } from "react-konva";
import useImage from "use-image";
import type { Combatant, MapToken } from "../types";
import { STATUS_EMOJI } from "../types";
import { iconKeyForEmoji, iconPath } from "../data/icons";
import { isVideo } from "../utils/animated";
import type { KonvaEventObject } from "konva/lib/Node";

interface Props {
  combatant: Combatant;
  token: MapToken;
  cell: number; // px per grid square (scene grid size)
  offsetX: number;
  offsetY: number;
  isActive: boolean;
  draggable: boolean;
  onSelect: () => void;
  onDragStart?: (startCx: number, startCy: number) => void;
  onDragMove?: (curCx: number, curCy: number) => void;
  onDragEnd: (cx: number, cy: number) => void;
  onContextMenu?: (screenX: number, screenY: number) => void;
}

export default function TokenNode({
  combatant: c,
  token,
  cell,
  offsetX,
  offsetY,
  isActive,
  draggable,
  onSelect,
  onDragStart,
  onDragMove,
  onDragEnd,
  onContextMenu,
}: Props) {
  // For video tokens (.webm/.mp4), create an HTMLVideoElement as the texture.
  const tokenIsVideo = isVideo(c.img ?? "");
  const [img] = useImage(tokenIsVideo ? "" : (c.img || ""), "anonymous");
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (!tokenIsVideo || !c.img) { setVideoEl(null); return; }
    const v = document.createElement("video");
    v.src = c.img;
    v.loop = true;
    v.muted = true;
    v.playsInline = true;
    v.crossOrigin = "anonymous";
    v.onloadedmetadata = () => setVideoEl(v);
    v.play().catch(() => {});
    return () => { v.pause(); v.src = ""; setVideoEl(null); };
  }, [c.img, tokenIsVideo]);

  // Unified image element (static or video) with natural dimensions.
  const tokenMedia = videoEl ?? img;
  const tokenW = videoEl ? videoEl.videoWidth : (img?.width ?? 0);
  const tokenH = videoEl ? videoEl.videoHeight : (img?.height ?? 0);
  // Anchored on the grid node (same convention as before) but offset-aware and
  // scaled with the grid so it stays sized to the square (R≈23 at the 64px default).
  // size 1/2/3 = Medium/Large/Huge — the radius scales with the footprint.
  const size = c.size ?? 1;
  const R = cell * 0.36 * size;
  const x = offsetX + token.cx * cell;
  const y = offsetY + token.cy * cell;
  const badge = `${c.hp}/${c.max}`;
  const statuses = (c.status ?? []).slice(0, 4);
  const tempHp = c.tempHp ?? 0;
  const aura = c.aura;
  const auraR = aura && aura.radius > 0 ? R + (aura.radius / 5) * cell : 0;
  // Authentic icon for this token (mapped from its emoji), else fall back to emoji.
  const iconKey = iconKeyForEmoji(c.emoji);
  const iconD = iconKey ? iconPath(iconKey) : null;
  const iconScale = (2 * R * 0.82) / 512;

  const handleDragStart = (e: KonvaEventObject<DragEvent>) => {
    const cx = Math.round((e.target.x() - offsetX) / cell);
    const cy = Math.round((e.target.y() - offsetY) / cell);
    onDragStart?.(cx, cy);
  };

  const handleDragMove = (e: KonvaEventObject<DragEvent>) => {
    const cx = Math.round((e.target.x() - offsetX) / cell);
    const cy = Math.round((e.target.y() - offsetY) / cell);
    onDragMove?.(cx, cy);
  };

  const handleDragEnd = (e: KonvaEventObject<DragEvent>) => {
    const nx = Math.round((e.target.x() - offsetX) / cell);
    const ny = Math.round((e.target.y() - offsetY) / cell);
    e.target.position({ x: offsetX + nx * cell, y: offsetY + ny * cell });
    onDragEnd(nx, ny);
  };

  const handleContext = (e: KonvaEventObject<PointerEvent>) => {
    e.evt.preventDefault();
    if (onContextMenu) onContextMenu(e.evt.offsetX, e.evt.offsetY);
  };

  return (
    <Group
      x={x}
      y={y}
      opacity={c.hidden ? 0.45 : 1}
      draggable={draggable}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onMouseDown={onSelect}
      onTap={onSelect}
      onContextMenu={handleContext}
    >
      {auraR > 0 && (
        <Circle radius={auraR} fill={aura!.color} opacity={0.16} stroke={aura!.color} strokeWidth={1.5} />
      )}
      {c.hidden && (
        <Circle radius={R + 3} stroke="#7a5cff" strokeWidth={2} dash={[5, 4]} />
      )}
      <Group rotation={c.rot ?? 0}>
        {tokenMedia && tokenW > 0 ? (
          <Circle
            radius={R}
            fillPatternImage={tokenMedia as unknown as HTMLImageElement}
            fillPatternScale={{ x: (2 * R) / tokenW, y: (2 * R) / tokenH }}
            fillPatternOffset={{ x: tokenW / 2, y: tokenH / 2 }}
            stroke="#f7efe1"
            strokeWidth={3}
          />
        ) : (
          <Circle radius={R} fill={c.color} stroke="#f7efe1" strokeWidth={3} />
        )}
        {(!tokenMedia || !tokenW) && iconD && (
          <Path
            data={iconD}
            fill="#3a2a20"
            x={-(512 * iconScale) / 2}
            y={-(512 * iconScale) / 2}
            scaleX={iconScale}
            scaleY={iconScale}
            listening={false}
          />
        )}
        {(!tokenMedia || !tokenW) && !iconD && (
          <Text
            text={c.emoji}
            fontSize={22 * size}
            width={2 * R}
            height={2 * R}
            offsetX={R}
            offsetY={R}
            align="center"
            verticalAlign="middle"
          />
        )}
      </Group>
      {isActive && <Circle radius={R + 3} stroke="#e0934a" strokeWidth={3} />}

      {/* active-effect pip (top-right) */}
      {(c.effects?.length ?? 0) > 0 && (
        <>
          <Circle x={R - 2} y={-R + 2} radius={7} fill="#2f8f4a" stroke="#f7efe1" strokeWidth={1.5} />
          <Text text={String(c.effects!.length)} x={R - 9} y={-R - 3} width={14} height={12} align="center" fontSize={9} fontStyle="bold" fill="#fff" />
        </>
      )}

      {/* condition markers arc above the token */}
      {statuses.map((key, i) => (
        <Text
          key={key}
          text={STATUS_EMOJI[key] || "❔"}
          fontSize={13}
          x={-R + i * 14}
          y={-R - 16}
        />
      ))}

      <Rect x={-18} y={R - 4} width={36} height={14} cornerRadius={7} fill="#8a2f29" />
      <Text
        text={badge}
        x={-18}
        y={R - 3}
        width={36}
        height={12}
        align="center"
        fontSize={9}
        fontStyle="bold"
        fill="#ffffff"
      />

      {/* temp HP pip, right of the HP bar */}
      {tempHp > 0 && (
        <>
          <Rect x={20} y={R - 4} width={22} height={14} cornerRadius={7} fill="#2f6fb3" />
          <Text
            text={"+" + tempHp}
            x={20}
            y={R - 3}
            width={22}
            height={12}
            align="center"
            fontSize={9}
            fontStyle="bold"
            fill="#ffffff"
          />
        </>
      )}

      {/* nameplate under the token */}
      {c.showName && (
        <>
          <Rect x={-44} y={R + 12} width={88} height={15} cornerRadius={4} fill="rgba(30,24,20,.78)" />
          <Text
            text={c.name}
            x={-44}
            y={R + 14}
            width={88}
            height={12}
            align="center"
            fontSize={10}
            fontFamily="Cinzel"
            fill="#f3e6d2"
            ellipsis
            wrap="none"
          />
        </>
      )}
    </Group>
  );
}
