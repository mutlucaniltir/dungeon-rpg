import { useEffect, useRef } from "react";
import { useStore } from "../store";
import type { AudioPlay } from "../types";

// Invisible component that turns the synced `nowPlaying` state into real audio.
// Two looping channels (music + ambient) plus fire-and-forget SFX. Playback only
// starts after the user unlocks audio (browser autoplay policy) via enableAudio().
export default function AudioEngine() {
  const playlist = useStore((s) => s.playlist);
  const nowPlaying = useStore((s) => s.nowPlaying);
  const audioEnabled = useStore((s) => s.audioEnabled);
  const audioMuted = useStore((s) => s.audioMuted);
  const masterVol = useStore((s) => s.masterVol);

  const musicRef = useRef<HTMLAudioElement | null>(null);
  const ambientRef = useRef<HTMLAudioElement | null>(null);
  // Seed to "now" so a pre-existing SFX in synced state doesn't fire on load /
  // when the user first enables audio — only SFX triggered afterwards play.
  const lastSfx = useRef(Date.now());

  useEffect(() => {
    const m = new Audio();
    m.loop = true;
    const a = new Audio();
    a.loop = true;
    musicRef.current = m;
    ambientRef.current = a;
    return () => {
      m.pause();
      a.pause();
    };
  }, []);

  const urlFor = (id: string) => playlist.find((t) => t.id === id)?.url;

  const drive = (el: HTMLAudioElement | null, play: AudioPlay | null) => {
    if (!el) return;
    const url = play ? urlFor(play.trackId) : undefined;
    if (!audioEnabled || !play || !url) {
      if (!el.paused) el.pause();
      return;
    }
    if (el.src !== url) el.src = url;
    // Re-seek when a (re)start happens, so late joiners line up with the table.
    if (el.dataset.startedAt !== String(play.startedAt)) {
      el.dataset.startedAt = String(play.startedAt);
      const offset = Math.max(0, (Date.now() - play.startedAt) / 1000);
      const seek = () => {
        if (isFinite(el.duration) && el.duration > 0) el.currentTime = offset % el.duration;
      };
      if (el.readyState >= 1) seek();
      else el.addEventListener("loadedmetadata", seek, { once: true });
    }
    el.volume = (audioMuted ? 0 : masterVol) * play.volume;
    if (play.paused) el.pause();
    else el.play().catch(() => {});
  };

  useEffect(() => {
    drive(musicRef.current, nowPlaying.music);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowPlaying.music, audioEnabled, audioMuted, masterVol, playlist]);

  useEffect(() => {
    drive(ambientRef.current, nowPlaying.ambient);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowPlaying.ambient, audioEnabled, audioMuted, masterVol, playlist]);

  useEffect(() => {
    const sfx = nowPlaying.sfx;
    if (!sfx || !audioEnabled || sfx.at <= lastSfx.current) return;
    lastSfx.current = sfx.at;
    const url = urlFor(sfx.trackId);
    if (!url) return;
    const el = new Audio(url);
    el.volume = audioMuted ? 0 : masterVol;
    el.play().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowPlaying.sfx, audioEnabled, audioMuted, masterVol, playlist]);

  return null;
}
