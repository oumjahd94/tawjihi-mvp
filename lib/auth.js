"use client";
import { supabase } from "./supabase";

// Connexion des élèves : méthodes disponibles, profil local, messages d'erreur lisibles.

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let cache = null;

// Demande à Supabase quelles méthodes sont activées (Authentication > Sign In / Providers),
// pour n'afficher que les boutons qui fonctionnent vraiment.
export function authMethods() {
  if (!supabase) return Promise.resolve({ google: true, email: true, phone: true, demo: true });
  if (!cache) {
    cache = fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((s) => ({ google: !!s.external?.google, email: !!s.external?.email, phone: !!s.external?.phone }))
      .catch(() => ({ google: false, email: true, phone: false }));
  }
  return cache;
}

const normPhone = (p) => (p ? "+" + String(p).replace(/\D/g, "") : null);

// Utilisateur Supabase -> objet léger gardé dans le navigateur (affichage uniquement)
export function toUser(u) {
  if (!u) return null;
  const meta = u.user_metadata || {};
  const email = u.email || null;
  return {
    id: u.id,
    name: meta.full_name || meta.name || (email ? email.split("@")[0] : null) || normPhone(u.phone),
    email,
    phone: normPhone(u.phone),
    avatar: meta.avatar_url || meta.picture || null,
    via: u.app_metadata?.provider || (u.phone ? "phone" : "email")
  };
}

// "06 12 34 56 78" / "+212612345678" / "212612345678" -> "+212612345678" (null si invalide)
export function moroccanPhone(input) {
  const d = String(input || "").replace(/\D/g, "").replace(/^00/, "");
  const local = d.startsWith("212") ? d.slice(3) : d.replace(/^0/, "");
  return /^[5-7]\d{8}$/.test(local) ? "+212" + local : null;
}

// Messages Supabase (en anglais) -> message clair pour l'élève
export function authError(error, t) {
  const m = String(error?.message || error || "");
  if (/rate limit|security purposes|after \d+ seconds|too many/i.test(m))
    return t({ ar: "طلبات كثيرة. انتظر دقيقة ثم أعد المحاولة.", fr: "Trop de demandes. Attends une minute puis réessaie." });
  if (/expired|invalid.*(token|otp|code)|token.*invalid/i.test(m))
    return t({ ar: "الرمز غير صحيح أو انتهت صلاحيته. اطلب رمزًا جديدًا.", fr: "Code incorrect ou expiré. Demande un nouveau code." });
  if (/not authorized|smtp|sending.*email|error sending/i.test(m))
    return t({ ar: "إرسال البريد غير متاح حاليًا. جرّب لاحقًا أو استعمل Google.", fr: "L'envoi d'email n'est pas disponible pour le moment. Réessaie plus tard ou utilise Google." });
  if (/unable to validate email|invalid.*email|email.*invalid/i.test(m))
    return t({ ar: "عنوان البريد غير صحيح.", fr: "Adresse email invalide." });
  if (/provider is not enabled|unsupported provider/i.test(m))
    return t({ ar: "طريقة الدخول هذه غير مفعلة بعد.", fr: "Cette méthode de connexion n'est pas encore activée." });
  if (/sms|phone|twilio|whatsapp/i.test(m))
    return t({ ar: "إرسال الرمز عبر واتساب غير متاح حاليًا.", fr: "L'envoi du code par WhatsApp n'est pas disponible pour le moment." });
  if (/network|fetch/i.test(m))
    return t({ ar: "مشكلة في الاتصال. تحقق من الإنترنت.", fr: "Problème de connexion. Vérifie ton internet." });
  return t({ ar: "حدث خطأ، أعد المحاولة.", fr: "Une erreur est survenue, réessaie." }) + (m ? ` (${m})` : "");
}

// Erreur renvoyée dans l'URL après un retour Google ou un lien email (?error_description=… ou #error_description=…)
export function urlAuthError() {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(window.location.search);
  const h = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const e = q.get("error_description") || h.get("error_description");
  if (e) window.history.replaceState(null, "", window.location.pathname);
  return e ? e.replace(/\+/g, " ") : null;
}
