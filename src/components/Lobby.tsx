import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useStore } from "../store";
import { useLang } from "../hooks/useLang";
import {
  createCampaign,
  getMyProfile,
  joinCampaign,
  listMyCampaigns,
  upsertMyProfile,
  type CampaignSummary,
} from "../lib/db";
import { track } from "../lib/monitoring";
import Logo from "./Logo";

interface Props {
  onEnter: (campaignId: string) => void;
}

export default function Lobby({ onEnter }: Props) {
  const [campaigns, setCampaigns] = useState<CampaignSummary[] | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [uid, setUid] = useState<string | null>(null);
  const [me, setMe] = useState<{ email: string | null; guest: boolean } | null>(null);
  const [myName, setMyName] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [upEmail, setUpEmail] = useState("");
  const [upPw, setUpPw] = useState("");
  const lang = useStore((s) => s.lang);
  const setLang = useStore((s) => s.setLang);
  const t = useLang();

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      const u = data.user;
      setUid(u?.id || null);
      setMe(u ? { email: u.email || null, guest: !!u.is_anonymous } : null);
      const p = await getMyProfile();
      setMyName(p?.username || (u?.user_metadata?.username as string) || "");
    });
    refresh();
  }, []);

  const saveName = async () => {
    try {
      await upsertMyProfile(nameDraft);
      setMyName(nameDraft.trim());
      setEditingName(false);
    } catch (e: any) {
      setErr(e?.message || "Could not save name");
    }
  };

  const upgrade = async () => {
    if (!upEmail.trim() || upPw.length < 6) {
      setErr("Enter an email and a password (6+ chars).");
      return;
    }
    setBusy(true);
    setErr("");
    setNote("");
    const { error } = await supabase.auth.updateUser({
      email: upEmail.trim(),
      password: upPw,
      data: { username: nameDraft.trim() || myName },
    });
    if (error) {
      setErr(error.message);
      setBusy(false);
      return;
    }
    try {
      await upsertMyProfile(nameDraft.trim() || myName);
    } catch {
      /* profile name is best-effort */
    }
    setMyName(nameDraft.trim() || myName);
    setMe((m) => (m ? { ...m, email: upEmail.trim(), guest: false } : m));
    setNote(t("lobby.upgraded"));
    setBusy(false);
  };

  const refresh = async () => {
    try {
      setCampaigns(await listMyCampaigns());
    } catch (e: any) {
      setErr(e?.message || "Could not load tables — did you run schema_v7.sql?");
      setCampaigns([]);
    }
  };

  const create = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setErr("");
    try {
      const id = await createCampaign(name.trim());
      track("create_campaign");
      onEnter(id);
    } catch (e: any) {
      setErr(e?.message || "Create failed");
    }
    setBusy(false);
  };

  const join = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setErr("");
    try {
      const id = await joinCampaign(code);
      track("join_campaign");
      onEnter(id);
    } catch (e: any) {
      setErr(e?.message?.includes("Invalid") ? "Invalid join code" : e?.message || "Join failed");
    }
    setBusy(false);
  };

  return (
    <div className="h-screen grid place-items-center bg-bg overflow-auto py-8">
      <div className="w-[420px] bg-panel border border-borderc rounded-2xl shadow-soft p-7">
        <div className="flex items-center gap-2.5 font-cinzel font-bold text-2xl tracking-wide justify-center mb-1">
          <Logo size={40} />
          ONLYRPG
        </div>
        <p className="text-center text-inksoft text-[13px] mb-2 font-cinzel tracking-wide">
          {t("lobby.subtitle")}
        </p>
        <div className="flex justify-center mb-4">
          <button
            onClick={() => setLang(lang === "en" ? "tr" : "en")}
            className="font-cinzel text-[11px] px-3 py-1 rounded-md border border-borderc bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f] tracking-widest"
          >
            {t("nav.lang")}
          </button>
        </div>

        {err && <div className="text-bad text-xs mb-3">{err}</div>}

        {me && (
          <div className="mb-5 bg-panel2 border border-borderc rounded-lg p-3">
            {me.guest ? (
              <>
                <div className="font-cinzel text-[13px] text-maroon mb-1">{t("lobby.guestTitle")}</div>
                <p className="text-[11.5px] text-inksoft mb-2.5">{t("lobby.guestDesc")}</p>
                <input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder={t("lobby.displayName")}
                  className="w-full mb-2 px-3 py-2 rounded-lg bg-panel border border-borderc outline-none text-sm"
                />
                <input
                  type="email"
                  value={upEmail}
                  onChange={(e) => setUpEmail(e.target.value)}
                  placeholder={t("lobby.email")}
                  className="w-full mb-2 px-3 py-2 rounded-lg bg-panel border border-borderc outline-none text-sm"
                />
                <input
                  type="password"
                  value={upPw}
                  onChange={(e) => setUpPw(e.target.value)}
                  placeholder={t("lobby.password")}
                  className="w-full mb-2 px-3 py-2 rounded-lg bg-panel border border-borderc outline-none text-sm"
                />
                {note && <div className="text-good text-xs mb-2">{note}</div>}
                <button
                  onClick={upgrade}
                  disabled={busy}
                  className="w-full bg-maroon hover:bg-maroondk text-[#f7e9d5] py-2 rounded-lg font-cinzel text-sm disabled:opacity-60"
                >
                  {busy ? "…" : t("lobby.createAccount")}
                </button>
              </>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="text-[12.5px] text-inksoft truncate">
                  {t("lobby.signedAs")} <b className="font-cinzel text-ink">{myName || me.email}</b>
                </div>
                {editingName ? (
                  <span className="flex gap-1 flex-none">
                    <input
                      autoFocus
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && saveName()}
                      placeholder={t("lobby.displayName")}
                      className="w-[120px] px-2 py-1 rounded-md bg-panel border border-borderc outline-none text-[12px]"
                    />
                    <button onClick={saveName} className="px-2 rounded-md bg-maroon text-[#f7e9d5] font-cinzel text-[11px]">{t("lobby.saveName")}</button>
                  </span>
                ) : (
                  <button
                    onClick={() => { setNameDraft(myName); setEditingName(true); }}
                    title="Edit your display name"
                    className="flex-none text-[11px] font-cinzel text-inksoft hover:text-ink border border-borderc rounded-md px-2 py-1"
                  >
                    {t("lobby.editName")}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <div className="mb-5">
          <div className="font-cinzel text-xs text-muted tracking-wide mb-2">{t("lobby.myTables")}</div>
          {campaigns === null ? (
            <div className="text-inksoft text-sm">{t("lobby.loading")}</div>
          ) : campaigns.length === 0 ? (
            <div className="text-inksoft text-sm italic">{t("lobby.noTables")}</div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {campaigns.map((c) => (
                <button
                  key={c.id}
                  onClick={() => onEnter(c.id)}
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-panel2 border border-borderc hover:bg-orangerow hover:text-[#43240f] text-left"
                >
                  <span className="font-cinzel text-sm">{c.name}</span>
                  <span className="text-[11px] text-muted font-cinzel">
                    {uid && c.gm === uid ? t("lobby.gm") : t("lobby.player")}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mb-5">
          <div className="font-cinzel text-xs text-muted tracking-wide mb-2">{t("lobby.newTable")}</div>
          <div className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && create()}
              placeholder={t("lobby.campaignPlaceholder")}
              className="flex-1 px-3 py-2.5 rounded-lg bg-panel2 border border-borderc outline-none text-sm"
            />
            <button
              onClick={create}
              disabled={busy || !name.trim()}
              className="px-4 bg-maroon hover:bg-maroondk text-[#f7e9d5] rounded-lg font-cinzel text-sm disabled:opacity-60"
            >
              {t("lobby.create")}
            </button>
          </div>
        </div>

        <div className="mb-5">
          <div className="font-cinzel text-xs text-muted tracking-wide mb-2">{t("lobby.joinSection")}</div>
          <div className="flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && join()}
              placeholder={t("lobby.codePlaceholder")}
              maxLength={6}
              className="flex-1 px-3 py-2.5 rounded-lg bg-panel2 border border-borderc outline-none text-sm font-mono tracking-widest"
            />
            <button
              onClick={join}
              disabled={busy || code.trim().length < 6}
              className="px-4 bg-panel2 border border-borderc hover:bg-orangerow hover:text-[#43240f] rounded-lg font-cinzel text-sm disabled:opacity-60"
            >
              {t("lobby.join")}
            </button>
          </div>
        </div>

        <button
          onClick={() => supabase.auth.signOut()}
          className="w-full text-inksoft text-xs hover:text-ink font-cinzel tracking-wide"
        >
          {t("lobby.signOut")}
        </button>
      </div>
    </div>
  );
}
