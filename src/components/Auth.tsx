import { useRef, useState } from "react";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import { supabase } from "../lib/supabase";
import { useStore } from "../store";
import { useLang } from "../hooks/useLang";
import Logo from "./Logo";

const SITE_KEY = (import.meta.env.VITE_HCAPTCHA_SITEKEY as string | undefined) || "";

export default function Auth() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const captchaRef = useRef<HCaptcha>(null);
  const lang = useStore((s) => s.lang);
  const setLang = useStore((s) => s.setLang);
  const t = useLang();

  const resetCaptcha = () => {
    setCaptchaToken("");
    captchaRef.current?.resetCaptcha();
  };

  const needCaptcha = () => {
    if (SITE_KEY && !captchaToken) {
      setErr(t("auth.captcha"));
      return true;
    }
    return false;
  };

  const submit = async () => {
    if (needCaptcha()) return;
    setBusy(true);
    setErr("");
    setNote("");
    const { error } =
      mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password: pw, options: SITE_KEY ? { captchaToken } : undefined })
        : await supabase.auth.signUp({
            email,
            password: pw,
            options: { ...(SITE_KEY ? { captchaToken } : {}), data: { username: name.trim() } },
          });
    if (error) setErr(error.message);
    else if (mode === "up") setNote(t("auth.signedUp"));
    resetCaptcha();
    setBusy(false);
  };

  const google = async () => {
    setBusy(true);
    setErr("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) {
      setErr(error.message + " (Enable the Google provider in Supabase → Authentication → Providers.)");
      setBusy(false);
    }
  };

  const guest = async () => {
    if (needCaptcha()) return;
    setBusy(true);
    setErr("");
    const { error } = await supabase.auth.signInAnonymously(
      SITE_KEY ? { options: { captchaToken } } : undefined
    );
    if (error)
      setErr(
        error.message +
          " (Enable Anonymous sign-ins in Supabase → Authentication → Providers.)"
      );
    resetCaptcha();
    setBusy(false);
  };

  return (
    <div className="h-screen grid place-items-center bg-bg">
      <div className="w-[360px] bg-panel border border-borderc rounded-2xl shadow-soft p-7">
        <div className="flex items-center gap-2.5 font-cinzel font-bold text-2xl tracking-wide justify-center mb-1">
          <Logo size={40} />
          ONLYRPG
        </div>
        <p className="text-center text-inksoft text-[13px] mb-3 font-cinzel tracking-wide">
          {mode === "in" ? t("auth.signInTitle") : t("auth.signUpTitle")}
        </p>
        <div className="flex justify-center mb-4">
          <button
            onClick={() => setLang(lang === "en" ? "tr" : "en")}
            className="font-cinzel text-[11px] px-3 py-1 rounded-md border border-borderc bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f] tracking-widest"
          >
            {t("nav.lang")}
          </button>
        </div>

        {mode === "up" && (
          <input
            type="text"
            placeholder={t("auth.displayName")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full mb-2.5 px-3 py-2.5 rounded-lg bg-panel2 border border-borderc outline-none text-sm"
          />
        )}
        <input
          type="email"
          placeholder={t("auth.email")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full mb-2.5 px-3 py-2.5 rounded-lg bg-panel2 border border-borderc outline-none text-sm"
        />
        <input
          type="password"
          placeholder={t("auth.password")}
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          className="w-full mb-3 px-3 py-2.5 rounded-lg bg-panel2 border border-borderc outline-none text-sm"
        />

        {SITE_KEY && (
          <div className="mb-3 flex justify-center">
            <HCaptcha
              ref={captchaRef}
              sitekey={SITE_KEY}
              onVerify={(token) => { setCaptchaToken(token); setErr(""); }}
              onExpire={() => setCaptchaToken("")}
            />
          </div>
        )}

        {err && <div className="text-bad text-xs mb-2.5">{err}</div>}
        {note && <div className="text-good text-xs mb-2.5">{note}</div>}

        <button
          onClick={submit}
          disabled={busy}
          className="w-full bg-maroon hover:bg-maroondk text-[#f7e9d5] py-2.5 rounded-lg font-cinzel text-sm disabled:opacity-60"
        >
          {busy ? "…" : mode === "in" ? t("auth.signIn") : t("auth.signUp")}
        </button>

        <button
          onClick={() => setMode(mode === "in" ? "up" : "in")}
          className="w-full mt-2.5 text-inksoft text-xs hover:text-ink"
        >
          {mode === "in" ? t("auth.needAccount") : t("auth.haveAccount")}
        </button>

        <div className="flex items-center gap-2 my-3 text-muted text-[11px]">
          <div className="flex-1 h-px bg-borderc" />
          OR
          <div className="flex-1 h-px bg-borderc" />
        </div>

        <button
          onClick={google}
          disabled={busy}
          className="w-full bg-panel2 border border-borderc hover:bg-orangerow hover:text-[#43240f] py-2.5 rounded-lg font-cinzel text-sm flex items-center justify-center gap-2 mb-2"
        >
          <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.7-2 5-4.4 6.6v5.5h7.1c4.1-3.8 6.6-9.4 6.6-16.1z" />
            <path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9h-7.3v5.6C8.1 41.1 15.4 46 24 46z" />
            <path fill="#FBBC05" d="M11.8 28.3c-.4-1.3-.7-2.7-.7-4.3s.2-2.9.7-4.3v-5.6H4.5C3 17.1 2 20.4 2 24s1 6.9 2.5 9.9l7.3-5.6z" />
            <path fill="#EA4335" d="M24 10.7c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.1 29.9 2 24 2 15.4 2 8.1 6.9 4.5 14.1l7.3 5.6c1.7-5.2 6.5-9 12.2-9z" />
          </svg>
          {t("auth.google")}
        </button>

        <button
          onClick={guest}
          disabled={busy}
          className="w-full bg-transparent border border-borderc text-inksoft hover:bg-panel2 py-2 rounded-lg font-cinzel text-[12px]"
          title={t("auth.guestTitle")}
        >
          {t("auth.guest")}
        </button>
      </div>
    </div>
  );
}
