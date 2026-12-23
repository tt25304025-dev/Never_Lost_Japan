BEGIN;

ALTER TABLE resource_catalogue_private.resources
  ADD COLUMN download_allowed boolean NOT NULL DEFAULT false;

CREATE OR REPLACE VIEW resource_catalogue_private.api_resources WITH (security_invoker = true) AS
SELECT r.resource_id, r.public_resource_code, r.resource_type, r.japanese_title, r.english_title,
  r.search_aliases, r.jlpt_level, r.jlpt_levels, r.category, r.subcategory, r.course, r.section,
  r.teaching_order, r.title_confidence, r.review_status, r.distribution_rights_status,
  r.publication_eligible, r.is_published, r.storage_provider,
  coalesce(s.private_storage_reference NOT IN ('null'::jsonb, '{}'::jsonb), false) AS has_storage_ref,
  (SELECT jsonb_object_agg(key, value) FROM jsonb_each(s.source_metadata) WHERE key IN (
    'jlpt_level', 'course_slug', 'course_title', 'source_lesson_id', 'section_id',
    'section_title', 'course_order', 'section_order', 'lesson_order', 'number_str',
    'pdf_open_status', 'repair_on_open', 'library_id', 'display_title'
  )) || jsonb_build_object('has_open_error', coalesce(nullif(s.source_metadata->>'open_error', ''), nullif(s.source_metadata->>'pdf_open_error', '')) IS NOT NULL) AS source_lesson,
  r.download_allowed
FROM resource_catalogue_private.resources r
LEFT JOIN resource_catalogue_private.resource_sources s USING (resource_id);

CREATE OR REPLACE FUNCTION public.nl_record_media(actor uuid, code text, op text, granted boolean, provider text, day date)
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
        (op = 'read' AND resource_type = 'pdf') OR (op = 'download' AND download_allowed)) FOR SHARE;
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

COMMIT;
