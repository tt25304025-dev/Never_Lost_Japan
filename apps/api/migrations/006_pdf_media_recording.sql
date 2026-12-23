BEGIN;

-- PDF delivery records the pdf_storage adapter, while catalogue rows keep their storage provider.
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
      AND (
        storage_provider = provider
        OR (provider = 'pdf_storage' AND resource_type = 'pdf' AND storage_provider IN ('local_filesystem', 'google_drive', 'pdf_storage'))
      )
      AND ((op = 'watch' AND resource_type = 'video') OR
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
