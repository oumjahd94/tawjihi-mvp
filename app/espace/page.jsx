"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLang, useT } from "../../components/LangProvider";
import { VerdictGauge } from "../../components/KhatamGauge";
import ConcoursRow from "../../components/ConcoursRow";
import FavButton from "../../components/FavButton";
import { IconGoogle, IconWhatsapp, IconBell, IconMail } from "../../components/Icons";
import { daysLeft } from "../../lib/concours";
import { useConcours, useSchools } from "../../components/ContentProvider";
import { verdict, TIER_META, bacAverage } from "../../lib/scoring";
import { formatDate } from "../../lib/format";
import { useAlertPrefs, useFavorites, useGrades, useUser } from "../../lib/store";
import { supabase } from "../../lib/supabase";
import { authMethods, authError, urlAuthError, moroccanPhone, toUser } from "../../lib/auth";

export default function Espace() {
  const [user, setUser] = useUser();
  const [ready, setReady] = useState(!supabase);

  // La session est synchronisée par <AuthSync /> ; on attend juste la première lecture
  // pour ne pas afficher le formulaire une fraction de seconde à un élève déjà connecté.
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) setUser(toUser(data.session.user));
      setReady(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function logout() {
    if (supabase) await supabase.auth.signOut();
    setUser(null);
  }

  if (!ready) return <div className="max-w-5xl mx-auto px-4 py-24"><div className="h-80 rounded-2xl bg-white animate-pulse" /></div>;
  return user ? <Dashboard user={user} onLogout={logout} /> : <Login onLogin={setUser} />;
}

/* ---------------- CONNEXION ---------------- */
const RESEND_AFTER = 60; // secondes avant de pouvoir redemander un code

function Login({ onLogin }) {
  const t = useT();
  const [methods, setMethods] = useState(null);
  const [step, setStep] = useState("choose"); // choose | phone | code
  const [channel, setChannel] = useState("email"); // email | phone
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const codeRef = useRef(null);

  useEffect(() => {
    authMethods().then(setMethods);
    const e = urlAuthError();
    if (e) setError(authError(e, t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);
  useEffect(() => { if (step === "code") codeRef.current?.focus(); }, [step]);

  const fullPhone = moroccanPhone(phone);
  const cleanEmail = email.trim().toLowerCase();
  const back = () => { setStep("choose"); setError(""); setCode(""); };

  async function google() {
    setError("");
    if (!supabase) return onLogin({ id: "demo", name: "Élève démo", via: "google" });
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + "/espace", queryParams: { prompt: "select_account" } }
    });
    if (error) { setBusy(false); setError(authError(error, t)); }
  }

  async function sendEmail(e) {
    e?.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) return setError(t({ ar: "عنوان البريد غير صحيح.", fr: "Adresse email invalide." }));
    setBusy(true);
    if (supabase) {
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: { shouldCreateUser: true, emailRedirectTo: window.location.origin + "/espace" }
      });
      if (error) { setBusy(false); return setError(authError(error, t)); }
    }
    setBusy(false); setChannel("email"); setCode(""); setWait(RESEND_AFTER); setStep("code");
  }

  async function sendPhone(e) {
    e?.preventDefault();
    setError("");
    if (!fullPhone) return setError(t({ ar: "رقم غير صحيح (مثال: 0612345678)", fr: "Numéro invalide (ex. 06 12 34 56 78)" }));
    setBusy(true);
    if (supabase) {
      const { error } = await supabase.auth.signInWithOtp({ phone: fullPhone, options: { channel: "whatsapp" } });
      if (error) { setBusy(false); return setError(authError(error, t)); }
    }
    setBusy(false); setChannel("phone"); setCode(""); setWait(RESEND_AFTER); setStep("code");
  }

  async function verify(e) {
    e?.preventDefault();
    setError("");
    if (code.length < 6) return setError(t({ ar: "أدخل الرمز كاملًا.", fr: "Entre le code complet." }));
    if (!supabase) return onLogin({ id: "demo", name: channel === "email" ? cleanEmail.split("@")[0] : fullPhone, via: channel, phone: channel === "phone" ? fullPhone : null });
    setBusy(true);
    const { data, error } = channel === "email"
      ? await supabase.auth.verifyOtp({ email: cleanEmail, token: code, type: "email" })
      : await supabase.auth.verifyOtp({ phone: fullPhone, token: code, type: "sms" });
    setBusy(false);
    if (error) return setError(authError(error, t));
    onLogin(toUser(data.user));
  }

  const benefits = [
    { ar: "تابع المدارس التي تهمك في مكان واحد", fr: "Suis les écoles qui t'intéressent, au même endroit" },
    { ar: "رزنامة شخصية بمواعيد مدارسك فقط", fr: "Un calendrier perso avec les dates de TES écoles" },
    { ar: "تنبيه قبل كل أجل (اختياري)", fr: "Une alerte avant chaque date limite (si tu le souhaites)" },
    { ar: "احتفظ بنقطك ونتائج المحاكي على كل أجهزتك", fr: "Tes notes et écoles retrouvées sur tous tes appareils" }
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 md:py-16">
      <div className="grid md:grid-cols-2 rounded-2xl overflow-hidden shadow-lift border border-line">
        {/* Pourquoi créer un compte */}
        <div className="hero-bg text-white p-8 md:p-10 flex flex-col">
          <h1 className="text-3xl font-semibold leading-tight">{t({ ar: "مرحبًا بك في سبيلي", fr: "Bienvenue sur Sabili" })}</h1>
          <p className="mt-3 text-white/75 leading-relaxed">{t({ ar: "حساب مجاني يكفي لتنظيم توجيهك.", fr: "Un compte gratuit pour organiser ton orientation." })}</p>
          <ul className="mt-8 grid gap-4">
            {benefits.map((b) => (
              <li key={b.fr} className="flex items-start gap-3">
                <span className="mt-0.5 h-6 w-6 shrink-0 rounded-full bg-gold-400 text-brand-950 grid place-items-center text-sm font-bold">✓</span>
                <span className="leading-snug">{t(b)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-auto pt-10 text-sm text-white/60">{t({ ar: "لا نبيع معطياتك أبدًا.", fr: "Nous ne revendons jamais tes données." })}</p>
        </div>

        {/* Connexion */}
        <div className="bg-white p-8 md:p-10 flex flex-col justify-center">
          <h2 className="text-2xl font-semibold">{t({ ar: "تسجيل الدخول أو إنشاء حساب", fr: "Se connecter ou créer un compte" })}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t({ ar: "بدون كلمة مرور. نفس الخطوات للحساب الجديد.", fr: "Sans mot de passe. Mêmes étapes si tu n'as pas encore de compte." })}</p>

          <div className="mt-7">
            {step === "choose" && !methods && <div className="grid gap-3">{[0, 1].map((i) => <div key={i} className="h-12 rounded-xl bg-paper animate-pulse" />)}</div>}

            {step === "choose" && methods && (
              <div className="grid gap-3">
                {methods.google && (
                  <button onClick={google} disabled={busy} className="btn-ghost w-full !py-3.5"><IconGoogle /> {t({ ar: "المتابعة مع Google", fr: "Continuer avec Google" })}</button>
                )}
                {methods.google && methods.email && (
                  <div className="flex items-center gap-3 text-xs font-semibold text-ink-faint"><span className="h-px flex-1 bg-line" />{t({ ar: "أو", fr: "ou" })}<span className="h-px flex-1 bg-line" /></div>
                )}
                {methods.email && (
                  <form onSubmit={sendEmail} className="grid gap-2">
                    <label htmlFor="email" className="text-sm font-semibold">{t({ ar: "بريدك الإلكتروني", fr: "Ton adresse email" })}</label>
                    <input id="email" type="email" dir="ltr" className="input" autoComplete="email" inputMode="email" placeholder="prenom@gmail.com"
                      value={email} onChange={(e) => setEmail(e.target.value)} />
                    <button disabled={busy} className="btn-primary w-full !py-3.5"><IconMail width={18} height={18} /> {busy ? t({ ar: "جارٍ الإرسال…", fr: "Envoi…" }) : t({ ar: "توصل برمز الدخول", fr: "Recevoir un code par email" })}</button>
                  </form>
                )}
                {methods.phone && (
                  <button onClick={() => { setStep("phone"); setError(""); }} className="btn w-full !py-3.5 bg-[#25D366] text-white hover:brightness-95">
                    <IconWhatsapp /> {t({ ar: "المتابعة عبر واتساب", fr: "Continuer avec WhatsApp" })}
                  </button>
                )}
                {!methods.google && !methods.email && !methods.phone && (
                  <p className="rounded-xl bg-paper p-4 text-sm text-ink-soft">{t({ ar: "تسجيل الدخول غير متاح مؤقتًا.", fr: "La connexion est momentanément indisponible." })}</p>
                )}
              </div>
            )}

            {step === "phone" && (
              <form onSubmit={sendPhone}>
                <label className="text-sm font-semibold" htmlFor="phone">{t({ ar: "رقم هاتفك", fr: "Ton numéro" })}</label>
                <div className="mt-1.5 flex gap-2" dir="ltr">
                  <span className="input !w-auto font-semibold text-ink-soft">+212</span>
                  <input id="phone" className="input" inputMode="tel" autoComplete="tel-national" placeholder="6 12 34 56 78" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <button disabled={busy} className="btn w-full mt-4 bg-[#25D366] text-white">
                  {t({ ar: "أرسل الرمز على واتساب", fr: "Recevoir le code sur WhatsApp" })}
                </button>
              </form>
            )}

            {step === "code" && (
              <form onSubmit={verify}>
                <p className="text-sm">
                  {t({ ar: "أرسلنا رمزًا إلى", fr: "Code envoyé à" })} <b dir="ltr">{channel === "email" ? cleanEmail : fullPhone}</b>
                </p>
                {channel === "email" && <p className="mt-1 text-xs text-ink-faint">{t({ ar: "تحقق أيضًا من مجلد الرسائل غير المرغوب فيها. يمكنك أيضًا الضغط على الرابط داخل الرسالة.", fr: "Pense à regarder dans les spams. Tu peux aussi cliquer sur le lien dans l'email." })}</p>}
                <input ref={codeRef} id="code" className="input mt-3 text-center text-2xl tracking-[.4em] font-bold" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={10}
                  aria-label={t({ ar: "الرمز", fr: "Code" })} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="••••••" />
                <button disabled={busy} className="btn-primary w-full mt-4">{busy ? t({ ar: "جارٍ التحقق…", fr: "Vérification…" }) : t({ ar: "تأكيد", fr: "Valider" })}</button>
                <button type="button" disabled={wait > 0 || busy} onClick={channel === "email" ? sendEmail : sendPhone}
                  className="mt-3 w-full text-sm font-semibold text-brand-700 disabled:text-ink-faint">
                  {wait > 0 ? t({ ar: `إعادة الإرسال بعد ${wait} ث`, fr: `Renvoyer le code dans ${wait} s` }) : t({ ar: "إعادة إرسال الرمز", fr: "Renvoyer le code" })}
                </button>
                {!supabase && <p className="mt-2 text-xs text-ink-faint text-center">{t({ ar: "وضع تجريبي: أي 6 أرقام", fr: "Mode démo : n'importe quels 6 chiffres" })}</p>}
              </form>
            )}

            {error && <p role="alert" className="mt-3 text-sm font-semibold text-coral">{error}</p>}
            {step !== "choose" && (
              <button onClick={back} className="mt-4 text-sm font-semibold text-ink-soft hover:text-ink">
                {step === "code" && channel === "email" ? t({ ar: "تغيير البريد", fr: "Changer d'adresse email" }) : t({ ar: "رجوع", fr: "Retour" })}
              </button>
            )}
          </div>

          <p className="mt-8 text-xs text-ink-faint leading-relaxed">
            {t({ ar: "بالمتابعة، أنت توافق على", fr: "En continuant, tu acceptes la" })}{" "}
            <Link href="/confidentialite" className="underline hover:text-brand-700">{t({ ar: "سياسة الخصوصية", fr: "politique de confidentialité" })}</Link>.{" "}
            {t({ ar: "التنبيهات تفعل لاحقًا باختيارك. أقل من 18 سنة: بموافقة أحد الوالدين.", fr: "Les alertes s'activent ensuite, seulement si tu le choisis. Moins de 18 ans : avec l'accord d'un parent." })}
          </p>
          <Link href="/" className="mt-4 text-sm font-semibold text-brand-700 hover:underline">{t({ ar: "المتابعة بدون حساب", fr: "Continuer sans compte" })}</Link>
        </div>
      </div>
    </div>
  );
}

/* ---------------- TABLEAU DE BORD ---------------- */
function Dashboard({ user, onLogout }) {
  const t = useT();
  const { lang } = useLang();
  const [favs, setFavs] = useFavorites();
  const [grades] = useGrades();
  const [prefs, setPrefs] = useAlertPrefs();
  const online = !!(supabase && user.id && user.id !== "demo");
  const [phone, setPhone] = useState(user.phone || null); // numéro qui recevra les alertes WhatsApp
  const [phoneMsg, setPhoneMsg] = useState("");

  // Compte connecté : la base fait foi (préférences d'alerte) et les écoles suivies
  // avant la connexion sont ajoutées au compte.
  useEffect(() => {
    if (!online) return;
    (async () => {
      const [{ data: profile }, { data: remoteFavs }] = await Promise.all([
        supabase.from("profiles").select("phone, whatsapp_optin, alert_prefs").eq("id", user.id).maybeSingle(),
        supabase.from("favorites").select("school_slug").eq("user_id", user.id)
      ]);
      if (profile) {
        setPrefs((p) => ({ ...p, ...(profile.alert_prefs || {}), whatsapp: !!(profile.whatsapp_optin && profile.phone) }));
        if (profile.phone) setPhone(profile.phone.startsWith("+") ? profile.phone : "+" + profile.phone);
      }
      const remote = (remoteFavs || []).map((f) => f.school_slug);
      // Lecture de la valeur locale au moment de la fusion (et non au premier rendu)
      let local = [];
      setFavs((current) => { local = current; return [...new Set([...remote, ...current])]; });
      const missing = local.filter((slug) => !remote.includes(slug));
      if (missing.length) await supabase.from("favorites").upsert(missing.map((school_slug) => ({ user_id: user.id, school_slug })));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, user.id]);

  async function toggle(k) {
    if (k === "whatsapp" && !prefs.whatsapp && !phone) {
      return setPhoneMsg(t({ ar: "أضف رقم واتساب أولًا.", fr: "Ajoute d'abord ton numéro WhatsApp ci-dessous." }));
    }
    const next = { ...prefs, [k]: !prefs[k] };
    setPrefs(next);
    if (!online) return;
    const { whatsapp, ...rest } = next;
    const row = { alert_prefs: rest };
    if (k === "whatsapp") Object.assign(row, { whatsapp_optin: !!whatsapp, whatsapp_optin_at: whatsapp ? new Date().toISOString() : null });
    await supabase.from("profiles").update(row).eq("id", user.id);
  }
  const allSchools = useSchools();
  const schools = favs.map((slug) => allSchools.find((s) => s.slug === slug)).filter(Boolean);
  // Échéances de mes écoles (un établissement suit les dates de son réseau) + échéances générales
  const keys = new Set(schools.map((s) => s.network || s.slug));
  const { active } = useConcours();
  const myDeadlines = active.filter((c) => c.school === null || keys.has(c.school));
  const dateOf = (c) => (c.status === "upcoming" ? c.start : c.end || c.start);
  const next = myDeadlines.find((c) => c.school && c.status !== "ongoing" && dateOf(c));
  const avg = bacAverage(grades);

  // Regroupement par mois pour le calendrier
  const byMonth = myDeadlines.reduce((acc, d) => {
    const k = d.status === "ongoing" ? "0000-00" : (dateOf(d) || "0000-00").slice(0, 7);
    (acc[k] ||= []).push(d);
    return acc;
  }, {});

  const toggles = [
    { k: "whatsapp", ar: "تنبيهات واتساب", fr: "Alertes WhatsApp" },
    { k: "opening", ar: "عند فتح التسجيل", fr: "À l'ouverture des inscriptions" },
    { k: "j7", ar: "7 أيام قبل الأجل", fr: "7 jours avant la clôture" },
    { k: "j1", ar: "يوم قبل الأجل", fr: "La veille de la clôture" }
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{t({ ar: "فضائي", fr: "Mon espace" })}</p>
          <h1 className="mt-1 text-3xl font-bold">{t({ ar: "مرحبًا", fr: "Salut" })} {user.name?.split(" ")[0]} 👋</h1>
          {(user.email || user.phone) && (
            <p className="mt-1 text-sm text-ink-soft">
              {t({ ar: "متصل عبر", fr: "Connecté via" })} {user.via === "google" ? "Google" : user.via === "phone" ? "WhatsApp" : "email"} · <span dir="ltr">{user.email || user.phone}</span>
            </p>
          )}
        </div>
        <button onClick={onLogout} className="text-sm font-semibold text-ink-soft hover:text-coral">{t({ ar: "تسجيل الخروج", fr: "Se déconnecter" })}</button>
      </div>

      {/* BANDEAU PROCHAINE ÉCHÉANCE */}
      {next && (
        <div className="mt-6 rounded-xl2 bg-brand-600 text-white p-6 flex flex-col md:flex-row md:items-center gap-4 justify-between">
          <div>
            <p className="text-white/70 text-sm font-semibold">{t({ ar: "الأجل القادم", fr: "Ta prochaine échéance" })}</p>
            <p className="mt-1 text-xl font-bold">{t(next)}</p>
            <p className="text-white/80 text-sm mt-1">{formatDate(dateOf(next), lang)}</p>
          </div>
          <div className="text-center rounded-xl bg-white/10 ring-1 ring-white/20 px-6 py-3">
            <p className="text-4xl font-bold" dir="ltr">{daysLeft(dateOf(next))}</p>
            <p className="text-sm text-white/80">{t({ ar: "يوم متبقي", fr: "jours restants" })}</p>
          </div>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-8 items-start">
        <div className="grid gap-8 min-w-0">
          {/* ÉCOLES SUIVIES */}
          <section>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">{t({ ar: "مدارسي المفضلة", fr: "Mes écoles suivies" })} <span className="text-ink-faint">({schools.length})</span></h2>
              <Link href="/ecoles" className="text-sm font-semibold text-brand-600 hover:underline">+ {t({ ar: "إضافة", fr: "Ajouter" })}</Link>
            </div>
            {schools.length === 0 ? (
              <div className="card p-8 mt-4 text-center">
                <p className="font-semibold">{t({ ar: "لم تتابع أي مدرسة بعد.", fr: "Tu ne suis encore aucune école." })}</p>
                <p className="text-sm text-ink-soft mt-1">{t({ ar: "اضغط ♡ على أي مدرسة لتظهر هنا مع مواعيدها.", fr: "Appuie sur ♡ sur une école : elle apparaîtra ici avec ses dates." })}</p>
                <Link href="/simulateur" className="btn-primary mt-4">{t({ ar: "ابدأ بالمحاكي", fr: "Commencer par le simulateur" })}</Link>
              </div>
            ) : (
              <ul className="mt-4 grid sm:grid-cols-2 gap-3">
                {schools.map((s) => {
                  const c = verdict(s, grades.bac, grades);
                  const m = TIER_META[c.tier];
                  return (
                    <li key={s.slug} className="card p-4 flex items-center gap-4">
                      <VerdictGauge v={c} meta={m} size={60} t={t} />
                      <Link href={`/ecoles/${s.slug}`} className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-brand-600">{s.acronym}</p>
                        <p className="font-semibold truncate">{t(s)}</p>
                        <p className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${m.cls}`}>{t(m)}</p>
                      </Link>
                      <FavButton slug={s.slug} compact />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* CALENDRIER PERSONNALISÉ */}
          <section>
            <h2 className="text-xl font-bold">{t({ ar: "رزنامتي", fr: "Mon calendrier" })}</h2>
            <div className="mt-4 grid gap-5">
              {Object.entries(byMonth).map(([month, items]) => (
                <div key={month}>
                  <p className="text-sm font-bold text-ink-soft mb-2">{month === "0000-00" ? t({ ar: "جارٍ حاليًا", fr: "En cours" }) : formatDate(month + "-01", lang, { month: "long", year: "numeric" })}</p>
                  <div className="card divide-y divide-line overflow-hidden">{items.map((d) => <ConcoursRow key={d.id} c={d} />)}</div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* PROFIL + ALERTES */}
        <aside className="grid gap-4 lg:sticky lg:top-24">
          <section className="card p-5">
            <h2 className="font-bold">{t({ ar: "ملفي", fr: "Mon profil" })}</h2>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-ink-soft">{t({ ar: "الباك", fr: "Bac" })}</span><b>{grades.bac}</b>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-ink-soft">{t({ ar: "المعدل", fr: "Moyenne" })}</span><b dir="ltr">{avg != null ? avg.toFixed(2) : "—"}</b>
            </div>
            <Link href="/simulateur" className="btn-ghost w-full mt-4 !py-2.5 text-sm">{t({ ar: "تعديل نقطي", fr: "Modifier mes notes" })}</Link>
          </section>

          <section className="card p-5">
            <div className="flex items-center gap-2"><IconBell width={20} height={20} className="text-brand-600" /><h2 className="font-bold">{t({ ar: "تنبيهاتي", fr: "Mes alertes" })}</h2></div>
            <ul className="mt-4 grid gap-3">
              {toggles.map((o) => (
                <li key={o.k} className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">{t(o)}</span>
                  <button role="switch" aria-checked={!!prefs[o.k]} onClick={() => toggle(o.k)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${prefs[o.k] ? "bg-brand-600" : "bg-line"}`}>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${prefs[o.k] ? "start-[22px]" : "start-0.5"}`} />
                  </button>
                </li>
              ))}
            </ul>
            <PhoneForAlerts t={t} online={online} userId={user.id} phone={phone} msg={phoneMsg}
              onSaved={(p) => { setPhone(p); setPhoneMsg(""); if (!p) setPrefs((x) => ({ ...x, whatsapp: false })); }} />
          </section>
          {online && <DeleteAccount t={t} onDone={onLogout} />}
        </aside>
      </div>
    </div>
  );
}

/* Numéro WhatsApp pour les alertes (comptes Google / email, ou changement de numéro) */
function PhoneForAlerts({ t, online, userId, phone, msg, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    const p = moroccanPhone(value);
    if (!p) return setErr(t({ ar: "رقم غير صحيح (مثال: 0612345678)", fr: "Numéro invalide (ex. 06 12 34 56 78)" }));
    setBusy(true); setErr("");
    if (online) {
      const { error } = await supabase.from("profiles").update({ phone: p }).eq("id", userId);
      if (error) { setBusy(false); return setErr(t({ ar: "تعذر الحفظ، أعد المحاولة.", fr: "Impossible d'enregistrer, réessaie." })); }
    }
    setBusy(false); setEditing(false); setValue(""); onSaved(p);
  }
  async function remove() {
    if (online) await supabase.from("profiles").update({ phone: null, whatsapp_optin: false, whatsapp_optin_at: null }).eq("id", userId);
    onSaved(null);
  }

  if (!editing) {
    return (
      <div className="mt-4 rounded-xl bg-paper p-3 text-xs leading-relaxed">
        {phone ? (
          <>
            <p className="text-ink-soft">{t({ ar: "التنبيهات على واتساب إلى", fr: "Alertes WhatsApp envoyées au" })} <b dir="ltr" className="text-ink">{phone}</b></p>
            <div className="mt-1.5 flex gap-4 font-semibold">
              <button onClick={() => setEditing(true)} className="text-brand-700">{t({ ar: "تغيير", fr: "Changer" })}</button>
              <button onClick={remove} className="text-ink-soft hover:text-coral">{t({ ar: "حذف", fr: "Retirer" })}</button>
            </div>
          </>
        ) : (
          <>
            <p className="text-ink-soft">{t({ ar: "أضف رقمك لتصلك التنبيهات على واتساب.", fr: "Ajoute ton numéro pour recevoir les alertes sur WhatsApp." })}</p>
            <button onClick={() => setEditing(true)} className="mt-1.5 font-semibold text-brand-700">+ {t({ ar: "إضافة رقم واتساب", fr: "Ajouter mon numéro WhatsApp" })}</button>
          </>
        )}
        {msg && <p className="mt-1.5 font-semibold text-coral">{msg}</p>}
      </div>
    );
  }
  return (
    <form onSubmit={save} className="mt-4 rounded-xl bg-paper p-3">
      <div className="flex gap-2" dir="ltr">
        <span className="input !w-auto !py-2 text-sm font-semibold text-ink-soft">+212</span>
        <input className="input !py-2 text-sm" inputMode="tel" autoComplete="tel-national" placeholder="6 12 34 56 78" autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      <p className="mt-2 text-[11px] text-ink-faint leading-relaxed">{t({ ar: "رقمك يستعمل فقط للتنبيهات التي تختارها، ويمكنك حذفه في أي وقت.", fr: "Ton numéro sert uniquement aux alertes que tu choisis. Tu peux le retirer à tout moment." })}</p>
      {err && <p className="mt-1 text-xs font-semibold text-coral">{err}</p>}
      <div className="mt-2 flex gap-3 text-sm font-semibold">
        <button disabled={busy} className="text-brand-700">{t({ ar: "حفظ", fr: "Enregistrer" })}</button>
        <button type="button" onClick={() => { setEditing(false); setErr(""); }} className="text-ink-soft">{t({ ar: "إلغاء", fr: "Annuler" })}</button>
      </div>
    </form>
  );
}

/* Suppression du compte (droit à l'effacement, loi 09-08) */
function DeleteAccount({ t, onDone }) {
  const [step, setStep] = useState(0);
  const [err, setErr] = useState("");
  async function confirmDelete() {
    setErr("");
    const { error } = await supabase.rpc("delete_my_account");
    if (error) return setErr(/function|schema cache/i.test(error.message)
      ? t({ ar: "الحذف غير متاح بعد. راسلنا عبر صفحة الاتصال.", fr: "Suppression pas encore disponible. Écris-nous via la page Contact." })
      : error.message);
    try { ["user", "favorites", "grades", "alerts"].forEach((k) => window.localStorage.removeItem("tw:" + k)); } catch {}
    onDone();
  }
  return (
    <div className="px-1 text-xs">
      {step === 0 ? (
        <button onClick={() => setStep(1)} className="font-semibold text-ink-faint hover:text-coral">{t({ ar: "حذف حسابي", fr: "Supprimer mon compte" })}</button>
      ) : (
        <div className="card p-4 border-coral/40">
          <p className="font-semibold">{t({ ar: "حذف الحساب نهائيًا؟", fr: "Supprimer définitivement ton compte ?" })}</p>
          <p className="mt-1 text-ink-soft">{t({ ar: "ستحذف مدارسك المتابعة وتنبيهاتك ورقمك. لا يمكن التراجع.", fr: "Tes écoles suivies, tes alertes et ton numéro seront effacés. C'est irréversible." })}</p>
          {err && <p className="mt-2 font-semibold text-coral">{err}</p>}
          <div className="mt-3 flex gap-4 font-semibold">
            <button onClick={confirmDelete} className="text-coral">{t({ ar: "نعم، احذف", fr: "Oui, supprimer" })}</button>
            <button onClick={() => setStep(0)} className="text-ink-soft">{t({ ar: "إلغاء", fr: "Annuler" })}</button>
          </div>
        </div>
      )}
    </div>
  );
}
