import type { RealtimeChannel } from "@supabase/supabase-js";
import type { Message, Ping } from "../types";

// Ephemeral "look here" pings are broadcast (not persisted). App wires the live
// channel here so the map can fire pings without threading the channel through.
let pingChannel: RealtimeChannel | null = null;

export function setPingChannel(ch: RealtimeChannel | null) {
  pingChannel = ch;
}

export function broadcastPing(p: Ping) {
  pingChannel?.send({ type: "broadcast", event: "ping", payload: p });
}

// Campaign-wide chat broadcast — used for "General" messages so they reach
// everyone regardless of which scene they're viewing (Scene/Private stay on the
// RLS-filtered per-scene postgres feed).
let chatChannel: RealtimeChannel | null = null;

export function setChatChannel(ch: RealtimeChannel | null) {
  chatChannel = ch;
}

export function broadcastChat(m: Message) {
  chatChannel?.send({ type: "broadcast", event: "msg", payload: m });
}
