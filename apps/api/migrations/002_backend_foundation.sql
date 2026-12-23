BEGIN;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- Clients may read their own profile. All other application data goes through Hono.
DROP POLICY profiles_select_self ON public.profiles;
DROP POLICY profiles_update_self_limited ON public.profiles;
DROP POLICY profiles_admin_all ON public.profiles;
CREATE POLICY profiles_select_self ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);

REVOKE ALL ON public.profiles, public.eligible_google_accounts, public.courses,
  public.sections, public.lessons, public.admin_audit_events, public.daily_activity_events,
  public.authorized_video_open_events FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, email, full_name, role, status) ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles, public.eligible_google_accounts,
  public.admin_audit_events, public.daily_activity_events, public.authorized_video_open_events
  TO service_role;
GRANT USAGE ON SCHEMA resource_catalogue_private TO service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA resource_catalogue_private TO service_role;
GRANT UPDATE (is_published) ON resource_catalogue_private.resources TO service_role;
GRANT EXECUTE ON FUNCTION resource_catalogue_private.preserve_resource_identity() TO service_role;

DELETE FROM public.daily_activity_events a USING public.daily_activity_events b
WHERE (a.reporting_date_tokyo, a.user_id, a.event_type) = (b.reporting_date_tokyo, b.user_id, b.event_type)
  AND (a.occurred_at, a.id) > (b.occurred_at, b.id);
CREATE UNIQUE INDEX activity_day_user_event ON public.daily_activity_events
  (reporting_date_tokyo, user_id, event_type);
CREATE INDEX audit_latest ON public.admin_audit_events (created_at DESC, id);
CREATE INDEX profiles_created ON public.profiles (created_at, id);
CREATE INDEX catalogue_video_level ON resource_catalogue_private.resources (jlpt_level)
  WHERE resource_type = 'video';
CREATE INDEX catalogue_levels ON resource_catalogue_private.resources USING gin (jlpt_levels);
CREATE INDEX catalogue_public_filter ON resource_catalogue_private.resources (resource_type, category, public_resource_code)
  WHERE is_published;

ALTER TABLE resource_catalogue_private.search_index ADD COLUMN search_text text NOT NULL DEFAULT '';
UPDATE resource_catalogue_private.search_index SET search_text = array_to_string(normalized_terms, chr(10));
DO $$
DECLARE extension_schema text;
BEGIN
  SELECT n.nspname INTO extension_schema FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
  WHERE e.extname = 'pg_trgm';
  EXECUTE format('CREATE INDEX catalogue_search_trgm ON resource_catalogue_private.search_index USING gin (search_text %I.gin_trgm_ops)', extension_schema);
END;
$$;

CREATE VIEW resource_catalogue_private.api_resources WITH (security_invoker = true) AS
SELECT r.*,
  coalesce(s.private_storage_reference NOT IN ('null'::jsonb, '{}'::jsonb), false) AS has_storage_ref,
  (SELECT jsonb_object_agg(key, value) FROM jsonb_each(s.source_metadata) WHERE key IN (
    'jlpt_level', 'course_slug', 'course_title', 'source_lesson_id', 'section_id',
    'section_title', 'course_order', 'section_order', 'lesson_order', 'number_str',
    'pdf_open_status', 'repair_on_open', 'library_id', 'display_title'
  )) || jsonb_build_object('has_open_error', coalesce(nullif(s.source_metadata->>'open_error', ''), nullif(s.source_metadata->>'pdf_open_error', '')) IS NOT NULL) AS source_lesson
FROM resource_catalogue_private.resources r
LEFT JOIN resource_catalogue_private.resource_sources s USING (resource_id);
GRANT SELECT ON resource_catalogue_private.api_resources TO service_role;

CREATE FUNCTION public.nl_catalogue(
  visible_only boolean DEFAULT true, kind text DEFAULT NULL, level text DEFAULT NULL,
  category_filter text DEFAULT NULL, code text DEFAULT NULL, terms text[] DEFAULT '{}',
  course_slug text DEFAULT NULL, page_offset integer DEFAULT 0, page_limit integer DEFAULT 20
) RETURNS jsonb LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  WITH matched AS (
    SELECT r.* FROM resource_catalogue_private.api_resources r
    LEFT JOIN resource_catalogue_private.search_index s USING (resource_id)
    WHERE (NOT visible_only OR (r.is_published AND r.storage_provider <> 'synthetic'))
      AND (kind IS NULL OR r.resource_type = kind)
      AND (level IS NULL OR r.jlpt_level = level OR r.jlpt_levels @> ARRAY[level])
      AND (category_filter IS NULL OR r.category = category_filter)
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

CREATE FUNCTION public.nl_profile(subject uuid, account_email text, account_name text, google_sub_id text,
  active_day date) RETURNS public.profiles LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE profile public.profiles;
BEGIN
  -- Serialize eligibility operations and first sign-in for this address.
  PERFORM pg_advisory_xact_lock(hashtextextended(account_email, 0));
  SELECT * INTO profile FROM public.profiles WHERE id = subject FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.profiles (id, email, full_name, status, google_sub, approved_at)
    SELECT subject, account_email, account_name,
      CASE WHEN e.email IS NULL THEN 'pending_eligibility' ELSE 'approved' END,
      google_sub_id, CASE WHEN e.email IS NULL THEN NULL ELSE now() END
    FROM (VALUES (1)) AS seed(n)
    LEFT JOIN public.eligible_google_accounts e ON e.email = account_email
    RETURNING * INTO profile;
    INSERT INTO public.admin_audit_events (actor_user_id, action, resource, details)
    VALUES (subject, 'user.created', subject::text, jsonb_build_object('status', profile.status));
  ELSIF profile.email <> account_email OR profile.google_sub IS DISTINCT FROM google_sub_id THEN
    RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'Account identity has changed';
  END IF;
  IF profile.status IN ('approved', 'administrator') THEN
    INSERT INTO public.daily_activity_events (user_id, event_type, reporting_date_tokyo)
    VALUES (subject, 'session_active', active_day) ON CONFLICT DO NOTHING;
  END IF;
  RETURN profile;
END;
$$;

CREATE FUNCTION public.nl_users(search text, page_offset integer, page_limit integer) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  WITH matched AS (
    SELECT * FROM public.profiles
    WHERE strpos(lower(email), search) > 0 OR strpos(lower(full_name), search) > 0
      OR strpos(id::text, search) > 0 OR search = ''
  ), page AS (
    SELECT * FROM matched ORDER BY created_at, id OFFSET page_offset LIMIT page_limit
  )
  SELECT jsonb_build_object('total', (SELECT count(*) FROM matched),
    'items', coalesce((SELECT jsonb_agg(to_jsonb(page) ORDER BY created_at, id) FROM page), '[]'::jsonb));
$$;

CREATE FUNCTION public.nl_admin_change(actor uuid, operation text, target text, input jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE result jsonb;
DECLARE profile public.profiles;
DECLARE requested_status text := input->>'status';
BEGIN
  -- Serialize admin mutations so actor and target locks cannot deadlock each other.
  PERFORM pg_advisory_xact_lock(913705120);
  PERFORM 1 FROM public.profiles WHERE id = actor AND role = 'admin'
    AND status = 'administrator' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'Administrator access required'; END IF;

  CASE operation
    WHEN 'user.status' THEN
      IF actor::text = target THEN
        RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Cannot change your own status';
      END IF;
      IF requested_status IS NULL OR requested_status NOT IN ('approved', 'banned', 'pending_eligibility') THEN
        RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Invalid user status';
      END IF;
      UPDATE public.profiles p SET status = CASE WHEN requested_status = 'approved' AND role = 'admin'
        THEN 'administrator' ELSE requested_status END, updated_at = now(),
        banned_at = CASE WHEN requested_status = 'banned' THEN now() END,
        banned_reason = CASE WHEN requested_status = 'banned' THEN coalesce(input->>'reason', 'Banned by administrator') END,
        approved_at = CASE WHEN requested_status = 'approved' THEN now() ELSE approved_at END
      WHERE id = target::uuid RETURNING p.* INTO profile;
      result := CASE WHEN FOUND THEN to_jsonb(profile) END;
      operation := operation || '.' || requested_status;
    WHEN 'eligible_account.upsert' THEN
      PERFORM pg_advisory_xact_lock(hashtextextended(target, 0));
      INSERT INTO public.eligible_google_accounts AS e (email, note, created_by)
      VALUES (target, input->>'note', actor)
      ON CONFLICT (email) DO UPDATE SET note = excluded.note
      RETURNING to_jsonb(e) INTO result;
      UPDATE public.profiles SET status = CASE WHEN role = 'admin' THEN 'administrator' ELSE 'approved' END,
        approved_at = now(), updated_at = now()
      WHERE email = target AND status IN ('pending_eligibility', 'authenticated');
    WHEN 'eligible_account.remove' THEN
      PERFORM pg_advisory_xact_lock(hashtextextended(target, 0));
      DELETE FROM public.eligible_google_accounts WHERE email = target RETURNING 'true'::jsonb INTO result;
    WHEN 'resource.publication' THEN
      UPDATE resource_catalogue_private.resources r SET is_published = (input->>'is_published')::boolean
      WHERE public_resource_code = target AND (NOT (input->>'is_published')::boolean OR (
        publication_eligible AND distribution_rights_status = 'verified_approved' AND review_status <> 'pending_review'
      )) RETURNING to_jsonb(r) INTO result;
      IF result IS NULL AND EXISTS (SELECT FROM resource_catalogue_private.resources WHERE public_resource_code = target) THEN
        RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Resource is not publication-eligible';
      END IF;
    ELSE RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Unknown operation';
  END CASE;
  IF result IS NULL THEN RAISE EXCEPTION USING ERRCODE = 'PT404', MESSAGE = 'Record not found'; END IF;
  INSERT INTO public.admin_audit_events (actor_user_id, action, resource, details)
  VALUES (actor, operation, target, input);
  RETURN result;
END;
$$;

CREATE FUNCTION public.nl_audit(page_offset integer, page_limit integer) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('total', (SELECT count(*) FROM public.admin_audit_events), 'items', coalesce((
    SELECT jsonb_agg(jsonb_build_object('id', id, 'actorUserId', actor_user_id, 'action', action,
      'resource', resource, 'details', details, 'ip', ip, 'userAgent', user_agent, 'createdAt', created_at)
      ORDER BY created_at DESC, id)
    FROM (SELECT * FROM public.admin_audit_events ORDER BY created_at DESC, id
      OFFSET page_offset LIMIT page_limit) page
  ), '[]'::jsonb));
$$;

CREATE FUNCTION public.nl_eligible_accounts() RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY email), '[]'::jsonb) FROM public.eligible_google_accounts e;
$$;

CREATE FUNCTION public.nl_statistics(day date) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object(
    'totalUsers', (SELECT count(*) FROM public.profiles),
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

CREATE FUNCTION public.nl_record_media(actor uuid, code text, op text, granted boolean, provider text, day date)
RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE resource_id uuid;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = actor AND status IN ('approved','administrator') FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'Account access denied'; END IF;
  IF granted THEN
    SELECT r.resource_id INTO resource_id FROM resource_catalogue_private.resources r
    WHERE public_resource_code = code AND is_published AND publication_eligible
      AND distribution_rights_status = 'verified_approved' AND review_status <> 'pending_review'
      AND storage_provider = provider AND ((op = 'watch' AND resource_type = 'video') OR
        (op IN ('read', 'download') AND resource_type = 'pdf')) FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'Resource access denied'; END IF;
    IF op = 'watch' THEN
      INSERT INTO public.authorized_video_open_events (user_id, resource_id, resource_code, reporting_date_tokyo)
      VALUES (actor, resource_id, code, day);
    END IF;
  END IF;
  INSERT INTO public.admin_audit_events (actor_user_id, action, resource, details)
  VALUES (actor, 'media.' || op || CASE WHEN granted THEN '.allowed' ELSE '.denied' END,
    code, jsonb_build_object('provider', provider));
END;
$$;

REVOKE ALL ON FUNCTION public.nl_catalogue(boolean,text,text,text,text,text[],text,integer,integer),
  public.nl_profile(uuid,text,text,text,date), public.nl_users(text,integer,integer), public.nl_admin_change(uuid,text,text,jsonb),
  public.nl_audit(integer,integer), public.nl_eligible_accounts(), public.nl_statistics(date), public.nl_record_media(uuid,text,text,boolean,text,date)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nl_catalogue(boolean,text,text,text,text,text[],text,integer,integer),
  public.nl_profile(uuid,text,text,text,date), public.nl_users(text,integer,integer), public.nl_admin_change(uuid,text,text,jsonb),
  public.nl_audit(integer,integer), public.nl_eligible_accounts(), public.nl_statistics(date), public.nl_record_media(uuid,text,text,boolean,text,date)
  TO service_role;

COMMIT;
