BEGIN;

-- Allow administrators to preview unpublished/unverified resources while keeping
-- approved students strictly gated on published, rights-approved resources.
CREATE OR REPLACE FUNCTION public.nl_record_media(
  actor uuid,
  code text,
  op text,
  granted boolean,
  provider text,
  day date
)
RETURNS void
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_resource_id uuid;
  v_status text;
  v_role text;
  v_is_admin boolean;
BEGIN
  SELECT status, role INTO v_status, v_role
  FROM public.profiles
  WHERE id = actor AND status IN ('approved', 'administrator')
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'Account access denied';
  END IF;

  v_is_admin := (v_status = 'administrator' AND v_role = 'admin');

  IF granted THEN
    SELECT r.resource_id INTO v_resource_id
    FROM resource_catalogue_private.resources r
    WHERE public_resource_code = code
      AND (
        v_is_admin
        OR (
          is_published
          AND publication_eligible
          AND distribution_rights_status = 'verified_approved'
          AND review_status <> 'pending_review'
        )
      )
      AND (
        storage_provider = provider
        OR (provider = 'pdf_storage' AND resource_type = 'pdf' AND storage_provider IN ('local_filesystem', 'google_drive', 'pdf_storage'))
      )
      AND (
        (op = 'watch' AND resource_type = 'video')
        OR (op = 'read' AND resource_type = 'pdf')
        OR (op = 'download' AND download_allowed)
      )
    FOR SHARE;

    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'Resource access denied';
    END IF;

    IF op = 'watch' THEN
      INSERT INTO public.authorized_video_open_events (user_id, resource_id, resource_code, reporting_date_tokyo)
      VALUES (actor, v_resource_id, code, day);
    END IF;
  END IF;

  INSERT INTO public.admin_audit_events (actor_user_id, action, resource, details)
  VALUES (
    actor,
    'media.' || op || CASE WHEN granted THEN '.allowed' ELSE '.denied' END,
    code,
    jsonb_build_object('provider', provider, 'adminPreview', v_is_admin)
  );
END;
$$;

-- Bulk-publish ONLY distribution-rights-cleared educational videos.
-- Never modifies unverified videos, PDFs, or download_allowed flags.
CREATE OR REPLACE FUNCTION public.nl_bulk_publish_rights_cleared_videos(actor uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM 1
  FROM public.profiles
  WHERE id = actor AND status = 'administrator' AND role = 'admin'
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'Administrator access required';
  END IF;

  WITH updated AS (
    UPDATE resource_catalogue_private.resources
    SET is_published = true
    WHERE resource_type = 'video'
      AND storage_provider = 'google_drive'
      AND distribution_rights_status = 'verified_approved'
      AND publication_eligible = true
      AND review_status <> 'pending_review'
      AND is_published = false
    RETURNING resource_id
  )
  SELECT count(*) INTO v_count FROM updated;

  INSERT INTO public.admin_audit_events (actor_user_id, action, resource, details)
  VALUES (
    actor,
    'resource.bulk_publish_videos',
    'videos',
    jsonb_build_object('publishedCount', v_count)
  );

  RETURN jsonb_build_object('publishedCount', v_count);
END;
$$;

REVOKE ALL ON FUNCTION public.nl_bulk_publish_rights_cleared_videos(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nl_bulk_publish_rights_cleared_videos(uuid) TO service_role;

COMMIT;
