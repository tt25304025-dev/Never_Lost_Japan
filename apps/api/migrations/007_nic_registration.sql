BEGIN;

-- Smart Sri Lankan NIC Registration System
-- Stores only HMAC-SHA256 fingerprint (for duplicate prevention) and last 4 chars (for admin display).
-- Never stores raw NIC numbers.

CREATE TABLE IF NOT EXISTS public.nic_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  nic_fingerprint text,
  nic_last4 text,
  nic_format text CHECK (nic_format IN ('old_9', 'new_12', 'other')),
  validation_status text NOT NULL
    CHECK (validation_status IN ('valid', 'pending_review', 'approved', 'rejected', 'correction_requested')),
  validation_reason text,
  approval_method text CHECK (approval_method IN ('auto_nic', 'manual_admin', 'eligible_allowlist')),
  terms_accepted_at timestamptz,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Atomic duplicate NIC prevention across claimed/active registrations
CREATE UNIQUE INDEX IF NOT EXISTS nic_registrations_claimed_fingerprint_idx
  ON public.nic_registrations (nic_fingerprint)
  WHERE nic_fingerprint IS NOT NULL
    AND validation_status IN ('valid', 'approved', 'pending_review', 'correction_requested');

CREATE INDEX IF NOT EXISTS nic_registrations_status_submitted_idx
  ON public.nic_registrations (validation_status, submitted_at DESC);

ALTER TABLE public.nic_registrations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.nic_registrations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nic_registrations TO service_role;

DROP POLICY IF EXISTS nic_registrations_select_self ON public.nic_registrations;
CREATE POLICY nic_registrations_select_self ON public.nic_registrations
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Atomic registration + auto-approval or manual-review submission
CREATE OR REPLACE FUNCTION public.nl_register_nic(
  p_user_id uuid,
  p_nic_fingerprint text,
  p_nic_last4 text,
  p_nic_format text,
  p_is_valid boolean,
  p_validation_reason text,
  p_terms_accepted_at timestamptz,
  p_auto_approve boolean
) RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_profile public.profiles;
  v_reg public.nic_registrations;
  v_effective_fp text := p_nic_fingerprint;
  v_status text;
  v_reason text := p_validation_reason;
  v_approval_method text := NULL;
  v_reviewed_at timestamptz := NULL;
  v_conflict boolean := false;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT404', MESSAGE = 'Profile not found';
  END IF;

  IF v_profile.status = 'banned' THEN
    RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'Account is banned';
  END IF;

  IF v_profile.status IN ('approved', 'administrator') THEN
    SELECT * INTO v_reg FROM public.nic_registrations WHERE user_id = p_user_id;
    RETURN jsonb_build_object(
      'profile', to_jsonb(v_profile),
      'registration', CASE WHEN v_reg.id IS NOT NULL THEN to_jsonb(v_reg) - 'nic_fingerprint' ELSE NULL END,
      'alreadyApproved', true
    );
  END IF;

  IF v_effective_fp IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(v_effective_fp, 1));
    SELECT EXISTS (
      SELECT 1 FROM public.nic_registrations r
      WHERE r.nic_fingerprint = v_effective_fp
        AND r.user_id <> p_user_id
        AND r.validation_status IN ('valid', 'approved', 'pending_review', 'correction_requested')
    ) INTO v_conflict;
  END IF;

  IF v_conflict THEN
    v_effective_fp := NULL;
    v_status := 'pending_review';
    v_reason := 'duplicate_nic';
  ELSIF p_is_valid AND p_auto_approve THEN
    v_status := 'approved';
    v_reason := 'valid';
    v_approval_method := 'auto_nic';
    v_reviewed_at := now();
  ELSE
    v_status := 'pending_review';
    v_reason := coalesce(nullif(p_validation_reason, ''), 'other_validation_issue');
  END IF;

  INSERT INTO public.nic_registrations (
    user_id, nic_fingerprint, nic_last4, nic_format, validation_status,
    validation_reason, approval_method, terms_accepted_at, submitted_at,
    reviewed_at, reviewed_by, updated_at
  ) VALUES (
    p_user_id, v_effective_fp, p_nic_last4, p_nic_format, v_status,
    v_reason, v_approval_method, p_terms_accepted_at, now(),
    v_reviewed_at, NULL, now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    nic_fingerprint = excluded.nic_fingerprint,
    nic_last4 = excluded.nic_last4,
    nic_format = excluded.nic_format,
    validation_status = excluded.validation_status,
    validation_reason = excluded.validation_reason,
    approval_method = excluded.approval_method,
    terms_accepted_at = coalesce(excluded.terms_accepted_at, public.nic_registrations.terms_accepted_at),
    submitted_at = now(),
    reviewed_at = excluded.reviewed_at,
    reviewed_by = NULL,
    updated_at = now()
  RETURNING * INTO v_reg;

  IF v_status = 'approved' THEN
    UPDATE public.profiles
    SET status = CASE WHEN role = 'admin' THEN 'administrator' ELSE 'approved' END,
        approved_at = coalesce(approved_at, now()),
        updated_at = now()
    WHERE id = p_user_id
    RETURNING * INTO v_profile;
  END IF;

  INSERT INTO public.admin_audit_events (actor_user_id, action, resource, details)
  VALUES (
    p_user_id,
    CASE WHEN v_status = 'approved' THEN 'registration.auto_approved' ELSE 'registration.pending_review' END,
    p_user_id::text,
    jsonb_build_object(
      'validationStatus', v_status,
      'validationReason', v_reason,
      'nicFormat', p_nic_format
    )
  );

  RETURN jsonb_build_object(
    'profile', to_jsonb(v_profile),
    'registration', to_jsonb(v_reg) - 'nic_fingerprint',
    'alreadyApproved', false
  );
END;
$$;

-- Fetch current user's registration without exposing nic_fingerprint
CREATE OR REPLACE FUNCTION public.nl_my_registration(p_user_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  SELECT CASE
    WHEN r.id IS NULL THEN NULL
    ELSE jsonb_build_object(
      'id', r.id,
      'userId', r.user_id,
      'nicLast4', r.nic_last4,
      'nicFormat', r.nic_format,
      'validationStatus', r.validation_status,
      'validationReason', r.validation_reason,
      'approvalMethod', r.approval_method,
      'termsAcceptedAt', r.terms_accepted_at,
      'submittedAt', r.submitted_at,
      'reviewedAt', r.reviewed_at,
      'reviewedBy', r.reviewed_by,
      'updatedAt', r.updated_at
    )
  END
  FROM public.nic_registrations r
  WHERE r.user_id = p_user_id;
$$;

-- Admin list of registrations (never exposes nic_fingerprint)
CREATE OR REPLACE FUNCTION public.nl_admin_registrations(
  p_status text DEFAULT NULL,
  p_search text DEFAULT '',
  p_page_offset integer DEFAULT 0,
  p_page_limit integer DEFAULT 20
) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  WITH matched AS (
    SELECT
      r.id,
      r.user_id AS "userId",
      p.email,
      p.full_name AS "fullName",
      p.status AS "userStatus",
      p.role AS "userRole",
      r.nic_last4 AS "nicLast4",
      r.nic_format AS "nicFormat",
      r.validation_status AS "validationStatus",
      r.validation_reason AS "validationReason",
      r.approval_method AS "approvalMethod",
      r.terms_accepted_at AS "termsAcceptedAt",
      r.submitted_at AS "submittedAt",
      r.reviewed_at AS "reviewedAt",
      r.reviewed_by AS "reviewedBy",
      r.updated_at AS "updatedAt"
    FROM public.nic_registrations r
    JOIN public.profiles p ON p.id = r.user_id
    WHERE (p_status IS NULL OR p_status = '' OR p_status = 'all' OR r.validation_status = p_status)
      AND (
        p_search = ''
        OR strpos(lower(p.email), lower(p_search)) > 0
        OR strpos(lower(p.full_name), lower(p_search)) > 0
        OR strpos(r.user_id::text, lower(p_search)) > 0
        OR strpos(lower(coalesce(r.nic_last4, '')), lower(p_search)) > 0
      )
  ), page AS (
    SELECT * FROM matched
    ORDER BY
      CASE WHEN "validationStatus" = 'pending_review' THEN 0
           WHEN "validationStatus" = 'correction_requested' THEN 1
           ELSE 2 END,
      "submittedAt" DESC
    OFFSET p_page_offset LIMIT p_page_limit
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'items', coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page), '[]'::jsonb)
  );
$$;

-- Admin review decision for a registration
CREATE OR REPLACE FUNCTION public.nl_admin_review_registration(
  p_actor uuid,
  p_target_user_id uuid,
  p_decision text,
  p_reason text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_profile public.profiles;
  v_reg public.nic_registrations;
BEGIN
  PERFORM pg_advisory_xact_lock(913705120);
  PERFORM 1 FROM public.profiles WHERE id = p_actor AND role = 'admin' AND status = 'administrator' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'Administrator access required';
  END IF;

  IF p_actor = p_target_user_id THEN
    RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Cannot review your own registration';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = p_target_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT404', MESSAGE = 'User not found';
  END IF;

  SELECT * INTO v_reg FROM public.nic_registrations WHERE user_id = p_target_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT404', MESSAGE = 'Registration not found';
  END IF;

  IF p_decision = 'approve' THEN
    IF v_profile.status = 'banned' THEN
      RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Cannot approve a banned account';
    END IF;
    IF v_reg.validation_reason = 'duplicate_nic' THEN
      RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Cannot approve duplicate NIC without resolving ownership conflict';
    END IF;
    UPDATE public.nic_registrations
    SET validation_status = 'approved',
        approval_method = 'manual_admin',
        validation_reason = coalesce(nullif(p_reason, ''), validation_reason),
        reviewed_at = now(),
        reviewed_by = p_actor,
        updated_at = now()
    WHERE user_id = p_target_user_id
    RETURNING * INTO v_reg;

    UPDATE public.profiles
    SET status = CASE WHEN role = 'admin' THEN 'administrator' ELSE 'approved' END,
        approved_at = coalesce(approved_at, now()),
        updated_at = now()
    WHERE id = p_target_user_id
    RETURNING * INTO v_profile;
  ELSIF p_decision = 'reject' THEN
    UPDATE public.nic_registrations
    SET validation_status = 'rejected',
        nic_fingerprint = NULL,
        validation_reason = coalesce(nullif(p_reason, ''), 'Rejected by administrator'),
        reviewed_at = now(),
        reviewed_by = p_actor,
        updated_at = now()
    WHERE user_id = p_target_user_id
    RETURNING * INTO v_reg;

    IF v_profile.status <> 'banned' THEN
      UPDATE public.profiles
      SET status = 'pending_eligibility', updated_at = now()
      WHERE id = p_target_user_id
      RETURNING * INTO v_profile;
    END IF;
  ELSIF p_decision = 'request_correction' THEN
    UPDATE public.nic_registrations
    SET validation_status = 'correction_requested',
        nic_fingerprint = NULL,
        validation_reason = coalesce(nullif(p_reason, ''), 'Please correct and resubmit your registration details'),
        reviewed_at = now(),
        reviewed_by = p_actor,
        updated_at = now()
    WHERE user_id = p_target_user_id
    RETURNING * INTO v_reg;

    IF v_profile.status <> 'banned' THEN
      UPDATE public.profiles
      SET status = 'pending_eligibility', updated_at = now()
      WHERE id = p_target_user_id
      RETURNING * INTO v_profile;
    END IF;
  ELSE
    RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Invalid review decision';
  END IF;

  INSERT INTO public.admin_audit_events (actor_user_id, action, resource, details)
  VALUES (
    p_actor,
    'registration.' || p_decision,
    p_target_user_id::text,
    jsonb_build_object('decision', p_decision, 'reason', p_reason)
  );

  RETURN jsonb_build_object(
    'profile', to_jsonb(v_profile),
    'registration', to_jsonb(v_reg) - 'nic_fingerprint'
  );
END;
$$;

-- Extend nl_statistics with registration metrics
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
    'registrations', (SELECT jsonb_build_object(
      'total', count(*),
      'autoApproved', count(*) FILTER (WHERE validation_status = 'approved' AND approval_method = 'auto_nic'),
      'manualApproved', count(*) FILTER (WHERE validation_status = 'approved' AND approval_method = 'manual_admin'),
      'pendingReview', count(*) FILTER (WHERE validation_status = 'pending_review'),
      'rejected', count(*) FILTER (WHERE validation_status = 'rejected'),
      'correctionRequested', count(*) FILTER (WHERE validation_status = 'correction_requested')
    ) FROM public.nic_registrations),
    'resources', (SELECT jsonb_build_object('total', count(*),
      'videos', count(*) FILTER (WHERE resource_type = 'video'),
      'pdfs', count(*) FILTER (WHERE resource_type = 'pdf'),
      'published', count(*) FILTER (WHERE is_published),
      'pendingReview', count(*) FILTER (WHERE review_status = 'pending_review'),
      'publicationEligible', count(*) FILTER (WHERE publication_eligible))
      FROM resource_catalogue_private.resources)
  );
$$;

REVOKE ALL ON FUNCTION
  public.nl_register_nic(uuid,text,text,text,boolean,text,timestamptz,boolean),
  public.nl_my_registration(uuid),
  public.nl_admin_registrations(text,text,integer,integer),
  public.nl_admin_review_registration(uuid,uuid,text,text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.nl_register_nic(uuid,text,text,text,boolean,text,timestamptz,boolean),
  public.nl_my_registration(uuid),
  public.nl_admin_registrations(text,text,integer,integer),
  public.nl_admin_review_registration(uuid,uuid,text,text)
  TO service_role;

COMMIT;
