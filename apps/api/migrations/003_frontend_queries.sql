BEGIN;

CREATE FUNCTION public.nl_catalogue_subcategory(
  visible_only boolean DEFAULT true, kind text DEFAULT NULL, level text DEFAULT NULL,
  category_filter text DEFAULT NULL, code text DEFAULT NULL, terms text[] DEFAULT '{}',
  course_slug text DEFAULT NULL, subcategory_filter text DEFAULT NULL, page_offset integer DEFAULT 0, page_limit integer DEFAULT 20
) RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  WITH matched AS (
    SELECT r.* FROM resource_catalogue_private.api_resources r
    LEFT JOIN resource_catalogue_private.search_index s USING (resource_id)
    WHERE (NOT visible_only OR (r.is_published AND r.storage_provider <> 'synthetic'))
      AND (kind IS NULL OR r.resource_type = kind)
      AND (level IS NULL OR r.jlpt_level = level OR r.jlpt_levels @> ARRAY[level])
      AND (category_filter IS NULL OR r.category = category_filter)
      AND (subcategory_filter IS NULL OR r.subcategory = subcategory_filter)
      AND (code IS NULL OR r.public_resource_code = code)
      AND (course_slug IS NULL OR r.course->>'slug' = course_slug OR r.source_lesson->>'course_slug' = course_slug)
      AND (cardinality(terms) = 0 OR EXISTS (
        SELECT FROM unnest(terms) q
        WHERE s.search_text LIKE '%' || replace(replace(replace(q, chr(92), chr(92)||chr(92)),
          '%', chr(92)||'%'), '_', chr(92)||'_') || '%'
      ))
  ), page AS (
    SELECT m.* FROM matched m ORDER BY m.public_resource_code
    OFFSET page_offset LIMIT page_limit
  )
  SELECT jsonb_build_object('total', (SELECT count(*) FROM matched), 'items',
    coalesce((SELECT jsonb_agg(to_jsonb(page) ORDER BY public_resource_code) FROM page), '[]'::jsonb));
$$;

CREATE OR REPLACE FUNCTION public.nl_statistics(day date) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object(
    'totalUsers', (SELECT count(*) FROM public.profiles),
    'pendingUsers', (SELECT count(*) FROM public.profiles WHERE status IN ('pending_eligibility', 'authenticated')),
    'approvedUsers', (SELECT count(*) FROM public.profiles WHERE status IN ('approved', 'administrator')),
    'bannedUsers', (SELECT count(*) FROM public.profiles WHERE status = 'banned'),
    'eligibleGoogleAccounts', (SELECT count(*) FROM public.eligible_google_accounts),
    'dailyActiveUsers', (SELECT count(DISTINCT user_id) FROM public.daily_activity_events WHERE reporting_date_tokyo = day),
    'authorizedVideoOpensToday', (SELECT count(*) FROM public.authorized_video_open_events WHERE reporting_date_tokyo = day),
    'authorizedVideoOpensTotal', (SELECT count(*) FROM public.authorized_video_open_events),
    'resources', (SELECT jsonb_build_object('total', count(*),
      'videos', count(*) FILTER (WHERE resource_type = 'video'),
      'pdfs', count(*) FILTER (WHERE resource_type = 'pdf'),
      'published', count(*) FILTER (WHERE is_published),
      'pendingReview', count(*) FILTER (WHERE review_status = 'pending_review'),
      'publicationEligible', count(*) FILTER (WHERE publication_eligible))
      FROM resource_catalogue_private.resources)
  );
$$;

CREATE FUNCTION public.nl_resource_filters(kind text DEFAULT NULL) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  WITH visible AS (
    SELECT category, subcategory, course, jlpt_level FROM resource_catalogue_private.resources
    WHERE is_published AND storage_provider <> 'synthetic' AND (kind IS NULL OR resource_type = kind)
  )
  SELECT jsonb_build_object(
    'categories', coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY category, subcategory)
      FROM (SELECT DISTINCT category, subcategory FROM visible WHERE category IS NOT NULL) c), '[]'::jsonb),
    'courses', coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY level, slug)
      FROM (SELECT DISTINCT course->>'slug' AS slug, course->>'title' AS title, jlpt_level AS level
        FROM visible WHERE course->>'slug' IS NOT NULL) c), '[]'::jsonb)
  )
$$;

REVOKE ALL ON FUNCTION public.nl_resource_filters(text),
  public.nl_catalogue_subcategory(boolean,text,text,text,text,text[],text,text,integer,integer)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.nl_resource_filters(text),
  public.nl_catalogue_subcategory(boolean,text,text,text,text,text[],text,text,integer,integer)
  TO service_role;

COMMIT;
