-- Never Lost Japan V1 — PostgreSQL / Supabase schema
-- Do not apply to an unidentified production database without owner approval.
BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE SCHEMA IF NOT EXISTS app_private;
CREATE SCHEMA IF NOT EXISTS resource_catalogue_private;

REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SCHEMA resource_catalogue_private FROM PUBLIC, anon, authenticated;

-- Profiles (auth.users is Supabase-managed)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  status text NOT NULL DEFAULT 'pending_eligibility'
    CHECK (status IN ('authenticated', 'pending_eligibility', 'approved', 'banned', 'administrator')),
  google_sub text,
  banned_at timestamptz,
  banned_reason text,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.eligible_google_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  note text,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level_code text NOT NULL CHECK (level_code IN ('N1', 'N2', 'N3', 'N4', 'N5')),
  slug text NOT NULL,
  title text NOT NULL,
  description text,
  image_url text,
  sort_order int NOT NULL DEFAULT 0,
  UNIQUE (level_code, slug)
);

CREATE TABLE IF NOT EXISTS public.sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  external_section_id text NOT NULL,
  title text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  UNIQUE (course_id, external_section_id)
);

CREATE TABLE IF NOT EXISTS public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
  resource_id uuid,
  external_lesson_id int NOT NULL,
  title text,
  number_str text,
  sort_order int NOT NULL DEFAULT 0,
  has_video boolean NOT NULL DEFAULT true,
  UNIQUE (section_id, external_lesson_id)
);

CREATE TABLE IF NOT EXISTS resource_catalogue_private.resources (
  resource_id uuid PRIMARY KEY,
  public_resource_code text NOT NULL UNIQUE,
  resource_type text NOT NULL CHECK (resource_type IN ('video', 'pdf')),
  japanese_title text,
  english_title text,
  search_aliases text[] NOT NULL DEFAULT '{}',
  jlpt_level text CHECK (jlpt_level IN ('N1', 'N2', 'N3', 'N4', 'N5')),
  jlpt_levels text[] NOT NULL DEFAULT '{}',
  category text,
  subcategory text,
  course jsonb,
  section jsonb,
  teaching_order jsonb,
  title_confidence text NOT NULL,
  review_status text NOT NULL,
  distribution_rights_status text NOT NULL DEFAULT 'unverified',
  publication_eligible boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  storage_provider text NOT NULL,
  CHECK (NOT publication_eligible OR (
    distribution_rights_status = 'verified_approved' AND review_status <> 'pending_review'
  )),
  CHECK (NOT is_published OR publication_eligible)
);

CREATE TABLE IF NOT EXISTS resource_catalogue_private.resource_sources (
  resource_id uuid PRIMARY KEY REFERENCES resource_catalogue_private.resources(resource_id) ON DELETE CASCADE,
  private_storage_reference jsonb NOT NULL,
  source_metadata jsonb NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS video_lesson_identity
  ON resource_catalogue_private.resource_sources
  ((source_metadata->>'jlpt_level'), (source_metadata->>'course_slug'), (source_metadata->>'source_lesson_id'))
  WHERE source_metadata ? 'source_lesson_id';

CREATE TABLE IF NOT EXISTS resource_catalogue_private.search_index (
  resource_id uuid PRIMARY KEY REFERENCES resource_catalogue_private.resources(resource_id) ON DELETE CASCADE,
  normalized_terms text[] NOT NULL
);

CREATE INDEX IF NOT EXISTS search_index_terms_gin
  ON resource_catalogue_private.search_index USING GIN (normalized_terms);

CREATE TABLE IF NOT EXISTS public.admin_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES public.profiles(id),
  action text NOT NULL,
  resource text,
  details jsonb NOT NULL DEFAULT '{}',
  ip text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.daily_activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  reporting_date_tokyo date NOT NULL
);

CREATE INDEX IF NOT EXISTS daily_activity_date_idx
  ON public.daily_activity_events (reporting_date_tokyo, user_id);

CREATE TABLE IF NOT EXISTS public.authorized_video_open_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  resource_id uuid NOT NULL,
  resource_code text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  reporting_date_tokyo date NOT NULL
);

CREATE INDEX IF NOT EXISTS video_open_date_idx
  ON public.authorized_video_open_events (reporting_date_tokyo);

-- Identity immutability
CREATE OR REPLACE FUNCTION resource_catalogue_private.preserve_resource_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF (NEW.resource_id, NEW.public_resource_code, NEW.resource_type) IS DISTINCT FROM
     (OLD.resource_id, OLD.public_resource_code, OLD.resource_type) THEN
    RAISE EXCEPTION 'Resource UUID, code, and type are immutable';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS preserve_resource_identity_before_update
  ON resource_catalogue_private.resources;
CREATE TRIGGER preserve_resource_identity_before_update
  BEFORE UPDATE ON resource_catalogue_private.resources
  FOR EACH ROW EXECUTE FUNCTION resource_catalogue_private.preserve_resource_identity();

-- RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eligible_google_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_activity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.authorized_video_open_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_catalogue_private.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_catalogue_private.resource_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_catalogue_private.search_index ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA resource_catalogue_private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA resource_catalogue_private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.status = 'administrator'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.status IN ('approved', 'administrator')
      AND p.status <> 'banned'
  );
$$;

DROP POLICY IF EXISTS profiles_select_self ON public.profiles;
CREATE POLICY profiles_select_self ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id OR public.is_admin());

DROP POLICY IF EXISTS profiles_update_self_limited ON public.profiles;
CREATE POLICY profiles_update_self_limited ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND role = (SELECT role FROM public.profiles WHERE id = (SELECT auth.uid()))
    AND status = (SELECT status FROM public.profiles WHERE id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
CREATE POLICY profiles_admin_all ON public.profiles
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS courses_public_read ON public.courses;
CREATE POLICY courses_public_read ON public.courses
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS sections_public_read ON public.sections;
CREATE POLICY sections_public_read ON public.sections
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS lessons_public_read ON public.lessons;
CREATE POLICY lessons_public_read ON public.lessons
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS eligible_admin_only ON public.eligible_google_accounts;
CREATE POLICY eligible_admin_only ON public.eligible_google_accounts
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS audit_admin_only ON public.admin_audit_events;
CREATE POLICY audit_admin_only ON public.admin_audit_events
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS activity_self_or_admin ON public.daily_activity_events;
CREATE POLICY activity_self_or_admin ON public.daily_activity_events
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin());

DROP POLICY IF EXISTS video_open_self_or_admin ON public.authorized_video_open_events;
CREATE POLICY video_open_self_or_admin ON public.authorized_video_open_events
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin());

COMMIT;
