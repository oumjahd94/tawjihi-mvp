-- ============================================================
-- MIGRATION V6 — comptes élèves (à exécuter après v5)
-- • Suppression de compte par l'élève lui-même (droit à l'effacement, loi 09-08)
-- • Format du numéro WhatsApp contrôlé
-- Peut être relancée sans risque.
-- ============================================================

-- 1. Les simulations anonymisées ne doivent pas bloquer la suppression d'un profil
DO $$
BEGIN
  IF to_regclass('public.simulations') IS NOT NULL THEN
    ALTER TABLE public.simulations DROP CONSTRAINT IF EXISTS simulations_profile_id_fkey;
    ALTER TABLE public.simulations ADD CONSTRAINT simulations_profile_id_fkey
      FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 2. Suppression de son propre compte (profil, favoris, alertes suivent en cascade ;
--    les messages des salons restent mais deviennent anonymes)
CREATE OR REPLACE FUNCTION public.delete_my_account() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Non connecté'; END IF;
  IF public.is_admin() THEN RAISE EXCEPTION 'Un compte admin se supprime depuis Supabase'; END IF;
  DELETE FROM auth.users WHERE id = auth.uid();
END $$;
REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

-- 3. Numéro au format international (+212612345678). NOT VALID : n'échoue pas sur d'anciennes lignes.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_phone_format;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_phone_format
  CHECK (phone IS NULL OR phone ~ '^\+?[0-9]{8,15}$') NOT VALID;
