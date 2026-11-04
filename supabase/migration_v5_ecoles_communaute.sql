-- ============================================================
-- MIGRATION V5 — Écoles, salons, modération, réglages, alertes
-- À exécuter APRÈS migration_v4_contenus.sql (SQL Editor Supabase).
-- Le fichier peut être relancé sans erreur.
-- ============================================================

-- 1. Écoles modifiées ou ajoutées depuis l'admin
--    - slug d'une école existante : "data" remplace les champs modifiés
--    - nouveau slug : nouvelle école
--    - hidden = true : l'école disparaît du site
CREATE TABLE IF NOT EXISTS ecoles (
  slug       TEXT PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  data       JSONB NOT NULL DEFAULT '{}'::jsonb,
  hidden     BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Salons de la communauté
CREATE TABLE IF NOT EXISTS rooms (
  slug       TEXT PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title_fr   TEXT NOT NULL,
  title_ar   TEXT,
  school     TEXT,
  sort       INT NOT NULL DEFAULT 0,
  visible    BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ DEFAULT now()
);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['ecoles','rooms'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I_touch ON %I', t, t);
    EXECUTE format('CREATE TRIGGER %I_touch BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at()', t, t);
  END LOOP;
END $$;

ALTER TABLE ecoles ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms  ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public reads ecoles" ON ecoles;
CREATE POLICY "public reads ecoles" ON ecoles FOR SELECT USING (true);
DROP POLICY IF EXISTS "public reads rooms" ON rooms;
CREATE POLICY "public reads rooms" ON rooms FOR SELECT USING (visible OR public.is_admin());
DROP POLICY IF EXISTS "admins write ecoles" ON ecoles;
CREATE POLICY "admins write ecoles" ON ecoles FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "admins write rooms" ON rooms;
CREATE POLICY "admins write rooms" ON rooms FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 3. Modération des salons
ALTER TABLE messages ADD COLUMN IF NOT EXISTS reviewed BOOLEAN NOT NULL DEFAULT false;

DROP POLICY IF EXISTS "admins read all messages" ON messages;
CREATE POLICY "admins read all messages" ON messages FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS "admins moderate messages" ON messages;
CREATE POLICY "admins moderate messages" ON messages FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "admins delete messages" ON messages;
CREATE POLICY "admins delete messages" ON messages FOR DELETE USING (public.is_admin());
DROP POLICY IF EXISTS "admins delete reports" ON waitlist_reports;
CREATE POLICY "admins delete reports" ON waitlist_reports FOR DELETE USING (public.is_admin());

-- Un signalement par élève et par message ; masqué automatiquement à 3 signalements
CREATE TABLE IF NOT EXISTS message_reports (
  message_id BIGINT REFERENCES messages(id) ON DELETE CASCADE,
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (message_id, user_id)
);
ALTER TABLE message_reports ENABLE ROW LEVEL SECURITY;  -- écriture uniquement via report_message()

CREATE OR REPLACE FUNCTION public.report_message(mid BIGINT) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  INSERT INTO message_reports (message_id, user_id) VALUES (mid, auth.uid()) ON CONFLICT DO NOTHING;
  IF FOUND THEN
    UPDATE messages SET reports = reports + 1, reviewed = false, hidden = hidden OR reports + 1 >= 3 WHERE id = mid;
  END IF;
END $$;
GRANT EXECUTE ON FUNCTION public.report_message(BIGINT) TO authenticated;

-- 4. Alertes WhatsApp : le journal pointe vers la table "concours"
ALTER TABLE notifications_log ADD COLUMN IF NOT EXISTS concours_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_notif_concours
  ON notifications_log (user_id, concours_id, trigger, channel) WHERE concours_id IS NOT NULL;

-- 5. Chiffres du tableau de bord (agrégats uniquement, réservés aux admins)
CREATE OR REPLACE FUNCTION public.admin_stats() RETURNS json
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Accès refusé'; END IF;
  RETURN json_build_object(
    'accounts',          (SELECT count(*) FROM auth.users),
    'accounts_7d',       (SELECT count(*) FROM auth.users WHERE created_at > now() - interval '7 days'),
    'whatsapp_optin',    (SELECT count(*) FROM profiles WHERE whatsapp_optin AND phone IS NOT NULL),
    'favorites',         (SELECT count(*) FROM favorites),
    'top_schools',       (SELECT coalesce(json_agg(x), '[]'::json) FROM (SELECT school_slug, count(*) AS n FROM favorites GROUP BY 1 ORDER BY 2 DESC LIMIT 8) x),
    'messages_7d',       (SELECT count(*) FROM messages WHERE created_at > now() - interval '7 days'),
    'messages_to_review',(SELECT count(*) FROM messages WHERE reports > 0 AND NOT reviewed),
    'waitlist_7d',       (SELECT count(*) FROM waitlist_reports WHERE created_at > now() - interval '7 days'),
    'alerts_sent_30d',   (SELECT count(*) FROM notifications_log WHERE status = 'sent' AND sent_at > now() - interval '30 days')
  );
END $$;
GRANT EXECUTE ON FUNCTION public.admin_stats() TO authenticated;
