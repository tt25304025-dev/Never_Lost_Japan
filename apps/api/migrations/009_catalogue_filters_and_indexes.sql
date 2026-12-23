BEGIN;

-- Scoped resource filters RPC so administrators can filter unpublished resources
-- while keeping nl_resource_filters(text) intact for backward compatibility.
CREATE OR REPLACE FUNCTION public.nl_resource_filters_scoped(
  kind text DEFAULT NULL,
  visible_only boolean DEFAULT true
) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  WITH visible AS (
    SELECT category, subcategory, course, jlpt_level
    FROM resource_catalogue_private.resources
    WHERE (NOT visible_only OR (is_published AND storage_provider <> 'synthetic'))
      AND (kind IS NULL OR resource_type = kind)
  )
  SELECT jsonb_build_object(
    'categories', coalesce((
      SELECT jsonb_agg(to_jsonb(c) ORDER BY category, subcategory)
      FROM (SELECT DISTINCT category, subcategory FROM visible WHERE category IS NOT NULL) c
    ), '[]'::jsonb),
    'courses', coalesce((
      SELECT jsonb_agg(to_jsonb(c) ORDER BY level, slug)
      FROM (
        SELECT DISTINCT course->>'slug' AS slug, course->>'title' AS title, jlpt_level AS level
        FROM visible
        WHERE course->>'slug' IS NOT NULL
      ) c
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.nl_resource_filters_scoped(text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nl_resource_filters_scoped(text, boolean) TO service_role;

-- Covering indexes for foreign keys identified by Supabase performance advisors.
CREATE INDEX IF NOT EXISTS admin_audit_events_actor_idx
  ON public.admin_audit_events (actor_user_id);

CREATE INDEX IF NOT EXISTS authorized_video_open_events_user_idx
  ON public.authorized_video_open_events (user_id);

CREATE INDEX IF NOT EXISTS daily_activity_events_user_idx
  ON public.daily_activity_events (user_id);

CREATE INDEX IF NOT EXISTS eligible_google_accounts_created_by_idx
  ON public.eligible_google_accounts (created_by);

CREATE INDEX IF NOT EXISTS nic_registrations_reviewed_by_idx
  ON public.nic_registrations (reviewed_by);

COMMIT;
