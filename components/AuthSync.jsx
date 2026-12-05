"use client";
import { useEffect } from "react";
import { supabase } from "../lib/supabase";
import { toUser } from "../lib/auth";
import { useUser } from "../lib/store";

// Garde le menu et l'Espace alignés sur la vraie session Supabase, sur toutes les pages
// (connexion Google, lien email, expiration de session, déconnexion dans un autre onglet).
export default function AuthSync() {
  const [, setUser] = useUser();
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) setUser(toUser(data.session.user));
      else setUser((u) => (u && u.id !== "demo" ? null : u)); // session expirée : on nettoie
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) setUser(toUser(session.user));
      else if (event === "SIGNED_OUT") setUser(null);
    });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
