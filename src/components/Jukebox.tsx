import { useRef, useState } from "react";
import { useStore } from "../store";
import { uploadAsset } from "../lib/storage";
import type { AudioChannel, TrackKind } from "../types";

interface Props {
  onClose: () => void;
}

// Synced audio: the GM builds a playlist and plays music/ambient/SFX; everyone
// hears the same thing (after unlocking audio once). Players get output controls only.
export default function Jukebox({ onClose }: Props) {
  const isGm = useStore((s) => s.isGm);
  const playlist = useStore((s) => s.playlist);
  const nowPlaying = useStore((s) => s.nowPlaying);
  const audioEnabled = useStore((s) => s.audioEnabled);
  const audioMuted = useStore((s) => s.audioMuted);
  const masterVol = useStore((s) => s.masterVol);
  const addTrack = useStore((s) => s.addTrack);
  const removeTrack = useStore((s) => s.removeTrack);
  const playTrack = useStore((s) => s.playTrack);
  const stopChannel = useStore((s) => s.stopChannel);
  const togglePauseChannel = useStore((s) => s.togglePauseChannel);
  const setChannelVolume = useStore((s) => s.setChannelVolume);
  const playSfx = useStore((s) => s.playSfx);
  const enableAudio = useStore((s) => s.enableAudio);
  const setMuted = useStore((s) => s.setMuted);
  const setMasterVol = useStore((s) => s.setMasterVol);
  const showToast = useStore((s) => s.showToast);

  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [kind, setKind] = useState<TrackKind>("music");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const trackById = (id?: string) => playlist.find((t) => t.id === id);

  const add = () => {
    if (!url.trim()) return showToast("Paste a track URL (or upload a file)");
    addTrack(title || "Untitled", url, kind);
    setTitle("");
    setUrl("");
  };

  const upload = async (f: File) => {
    setBusy(true);
    try {
      const u = await uploadAsset(f);
      setUrl(u);
      if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
    } catch (e: any) {
      showToast("Upload failed: " + (e?.message || "check storage setup"));
    }
    setBusy(false);
  };

  const ChannelStrip = ({ channel, label }: { channel: AudioChannel; label: string }) => {
    const play = nowPlaying[channel];
    const t = trackById(play?.trackId);
    return (
      <div className="bg-panel2 border border-borderc rounded-lg p-2.5 flex items-center gap-2">
        <span className="font-cinzel text-[11px] text-muted w-16">{label}</span>
        <span className="flex-1 text-[13px] truncate">{t ? t.title : <span className="text-muted italic">—</span>}</span>
        {isGm && play && (
          <>
            <button onClick={() => togglePauseChannel(channel)} title={play.paused ? "Resume" : "Pause"} className="px-2 py-1 rounded-md bg-panel border border-borderc text-[12px]">
              {play.paused ? "▶" : "⏸"}
            </button>
            <button onClick={() => stopChannel(channel)} title="Stop" className="px-2 py-1 rounded-md bg-panel border border-borderc text-[12px]">
              ⏹
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={play.volume}
              onChange={(e) => setChannelVolume(channel, Number(e.target.value))}
              title="Channel volume"
              className="w-20"
            />
          </>
        )}
      </div>
    );
  };

  const groups: { kind: TrackKind; label: string }[] = [
    { kind: "music", label: "Music" },
    { kind: "ambient", label: "Ambient" },
    { kind: "sfx", label: "Sound FX" },
  ];

  return (
    <div className="fixed inset-0 z-[300] bg-black/50 grid place-items-center p-4" onClick={onClose}>
      <div
        className="w-[560px] max-w-full max-h-[90vh] bg-panel border border-borderc rounded-2xl shadow-soft flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-borderc">
          <div className="font-cinzel text-maroon text-lg font-semibold flex items-center gap-2">🎵 Jukebox</div>
          <button onClick={onClose} className="text-inksoft hover:text-ink text-sm px-2">✕</button>
        </div>

        <div className="overflow-auto p-4 flex flex-col gap-3">
          {/* Output (everyone) */}
          <div className="flex items-center gap-3">
            {!audioEnabled ? (
              <button
                onClick={enableAudio}
                className="px-3 py-2 rounded-lg bg-maroon text-[#f7e9d5] hover:bg-maroondk font-cinzel text-[12px]"
                title="Browsers require a click before audio can play"
              >
                🔊 Enable sound
              </button>
            ) : (
              <button
                onClick={() => setMuted(!audioMuted)}
                className="px-3 py-2 rounded-lg bg-panel2 border border-borderc font-cinzel text-[12px] text-inksoft hover:bg-orangerow hover:text-[#43240f]"
              >
                {audioMuted ? "🔇 Muted" : "🔊 On"}
              </button>
            )}
            <span className="text-[11px] text-muted">Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={masterVol}
              onChange={(e) => setMasterVol(Number(e.target.value))}
              className="flex-1"
            />
          </div>

          {/* Now playing channels */}
          <ChannelStrip channel="music" label="Music" />
          <ChannelStrip channel="ambient" label="Ambient" />

          {/* GM: add + playlist */}
          {isGm && (
            <>
              <div className="border-t border-borderc pt-3">
                <div className="text-[10px] tracking-wider text-muted uppercase mb-1.5">Add track (paste a URL, e.g. Tabletop Audio / Incompetech, or upload)</div>
                <div className="flex gap-1.5 mb-1.5">
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Title"
                    className="w-32 px-2 py-1.5 rounded-md bg-panel2 border border-borderc text-[12.5px] outline-none"
                  />
                  <input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://…  (mp3 / ogg)"
                    className="flex-1 min-w-0 px-2 py-1.5 rounded-md bg-panel2 border border-borderc text-[12.5px] outline-none"
                  />
                </div>
                <div className="flex gap-1.5">
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as TrackKind)}
                    className="px-2 py-1.5 rounded-md bg-panel2 border border-borderc text-[12.5px] outline-none"
                  >
                    <option value="music">Music</option>
                    <option value="ambient">Ambient</option>
                    <option value="sfx">Sound FX</option>
                  </select>
                  <button
                    onClick={() => fileInput.current?.click()}
                    disabled={busy}
                    className="px-3 py-1.5 rounded-md bg-panel2 border border-borderc font-cinzel text-[11px] text-inksoft hover:bg-orangerow hover:text-[#43240f] disabled:opacity-50"
                  >
                    {busy ? "…" : "Upload"}
                  </button>
                  <input
                    ref={fileInput}
                    type="file"
                    accept="audio/*"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) upload(f);
                      e.target.value = "";
                    }}
                  />
                  <button onClick={add} className="flex-1 px-3 py-1.5 rounded-md bg-maroon text-[#f7e9d5] hover:bg-maroondk font-cinzel text-[11px]">
                    ＋ Add to playlist
                  </button>
                </div>
              </div>

              {groups.map((g) => {
                const tracks = playlist.filter((t) => t.kind === g.kind);
                if (tracks.length === 0) return null;
                return (
                  <div key={g.kind}>
                    <div className="text-[10px] tracking-wider text-muted uppercase mb-1">{g.label}</div>
                    {tracks.map((t) => {
                      const live =
                        (g.kind !== "sfx" && nowPlaying[g.kind as AudioChannel]?.trackId === t.id) || false;
                      return (
                        <div
                          key={t.id}
                          className={
                            "flex items-center gap-2 rounded-lg px-2.5 py-1.5 mb-1 text-[12.5px] border " +
                            (live ? "bg-orangerow border-maroon text-[#43240f]" : "bg-panel2 border-borderc")
                          }
                        >
                          <span className="flex-1 truncate">{live ? "♪ " : ""}{t.title}</span>
                          {t.kind === "sfx" ? (
                            <button onClick={() => playSfx(t.id)} className="px-2 py-1 rounded-md bg-panel border border-borderc text-[11px] hover:bg-orangerow hover:text-[#43240f]">
                              Play
                            </button>
                          ) : (
                            <button
                              onClick={() => playTrack(t.kind as AudioChannel, t.id)}
                              className="px-2 py-1 rounded-md bg-panel border border-borderc text-[11px] hover:bg-orangerow hover:text-[#43240f]"
                            >
                              ▶ Play
                            </button>
                          )}
                          <button onClick={() => removeTrack(t.id)} title="Remove" className="text-bad text-xs px-1">✕</button>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {playlist.length === 0 && (
                <div className="text-[12px] text-muted italic">
                  No tracks yet. Paste a direct audio URL above — free ambiences at tabletopaudio.com, music at incompetech.com.
                </div>
              )}
            </>
          )}

          {!isGm && (
            <div className="text-[11px] text-muted italic">
              The GM controls what plays. Click <b>Enable sound</b> and set your own volume.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
