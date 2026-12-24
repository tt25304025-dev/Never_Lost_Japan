BEGIN;

-- 1. Learner per-resource state: completion, bookmark, resume position/page, history
CREATE TABLE IF NOT EXISTS public.learner_resource_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  resource_id text NOT NULL,
  resource_code text NOT NULL,
  resource_type text NOT NULL DEFAULT 'video' CHECK (resource_type IN ('video', 'pdf')),
  is_completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  is_bookmarked boolean NOT NULL DEFAULT false,
  bookmarked_at timestamptz,
  resume_position_seconds integer NOT NULL DEFAULT 0 CHECK (resume_position_seconds >= 0),
  video_duration_seconds integer CHECK (video_duration_seconds IS NULL OR video_duration_seconds >= 0),
  resume_page integer NOT NULL DEFAULT 1 CHECK (resume_page >= 1),
  pdf_total_pages integer CHECK (pdf_total_pages IS NULL OR pdf_total_pages >= 1),
  last_opened_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, resource_id)
);

CREATE INDEX IF NOT EXISTS learner_state_user_opened_idx
  ON public.learner_resource_state (user_id, last_opened_at DESC);
CREATE INDEX IF NOT EXISTS learner_state_user_continue_idx
  ON public.learner_resource_state (user_id, last_opened_at DESC)
  WHERE is_completed = false;
CREATE INDEX IF NOT EXISTS learner_state_user_bookmarked_idx
  ON public.learner_resource_state (user_id, bookmarked_at DESC)
  WHERE is_bookmarked = true;
CREATE INDEX IF NOT EXISTS learner_state_user_bookmarked_type_idx
  ON public.learner_resource_state (user_id, resource_type, bookmarked_at DESC)
  WHERE is_bookmarked = true;

-- 2. Threaded comments per resource
CREATE TABLE IF NOT EXISTS public.resource_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id text NOT NULL,
  resource_code text NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.resource_comments(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 2000),
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS resource_comments_resource_idx
  ON public.resource_comments (resource_id, created_at ASC)
  WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS resource_comments_parent_idx
  ON public.resource_comments (parent_id, created_at ASC)
  WHERE parent_id IS NOT NULL AND is_deleted = false;
CREATE INDEX IF NOT EXISTS resource_comments_user_idx
  ON public.resource_comments (user_id, created_at DESC)
  WHERE is_deleted = false;

-- 3. Private technical bug reports
CREATE TABLE IF NOT EXISTS public.technical_bug_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id text NOT NULL,
  resource_code text NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  issue_type text NOT NULL CHECK (issue_type IN (
    'video_wont_play', 'pdf_wont_open', 'audio_missing', 'buffering',
    'wrong_or_missing_file', 'unreadable_page', 'other'
  )),
  details text NOT NULL CHECK (char_length(trim(details)) BETWEEN 3 AND 2000),
  playback_time_seconds integer CHECK (playback_time_seconds IS NULL OR playback_time_seconds >= 0),
  pdf_page integer CHECK (pdf_page IS NULL OR pdf_page >= 1),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS technical_bug_reports_status_idx
  ON public.technical_bug_reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS technical_bug_reports_user_idx
  ON public.technical_bug_reports (user_id, created_at DESC);

-- 4. Learner resource submissions (upload state separate from review state; kept private until published)
CREATE TABLE IF NOT EXISTS public.resource_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  resource_type text NOT NULL CHECK (resource_type IN ('video', 'pdf')),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 200),
  jlpt_level text NOT NULL CHECK (jlpt_level IN ('N1', 'N2', 'N3', 'N4', 'N5', 'other')),
  collection_name text,
  subject_name text,
  description text,
  source_rights text NOT NULL CHECK (char_length(trim(source_rights)) BETWEEN 2 AND 500),
  permission_confirmed boolean NOT NULL DEFAULT false CHECK (permission_confirmed = true),
  filename text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  upload_status text NOT NULL DEFAULT 'pending_upload' CHECK (upload_status IN ('pending_upload', 'uploaded', 'upload_failed')),
  storage_provider text,
  storage_key text,
  uploaded_at timestamptz,
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'rejected', 'published')),
  review_note text,
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status IN ('pending_review', 'rejected') OR upload_status = 'uploaded')
);

CREATE INDEX IF NOT EXISTS resource_submissions_user_idx
  ON public.resource_submissions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS resource_submissions_status_idx
  ON public.resource_submissions (status, created_at DESC);
CREATE INDEX IF NOT EXISTS resource_submissions_reviewed_by_idx
  ON public.resource_submissions (reviewed_by)
  WHERE reviewed_by IS NOT NULL;

-- Row-Level Security: strict server-side service_role access only
ALTER TABLE public.learner_resource_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technical_bug_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_submissions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.learner_resource_state, public.resource_comments,
  public.technical_bug_reports, public.resource_submissions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.learner_resource_state, public.resource_comments,
  public.technical_bug_reports, public.resource_submissions TO service_role;

-- Helper: serialize learner_resource_state row
CREATE OR REPLACE FUNCTION public.nl_state_json(st public.learner_resource_state)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT jsonb_build_object(
    'id', st.id,
    'userId', st.user_id,
    'resourceId', st.resource_id,
    'resourceCode', st.resource_code,
    'resourceType', st.resource_type,
    'isCompleted', st.is_completed,
    'completedAt', st.completed_at,
    'isBookmarked', st.is_bookmarked,
    'bookmarkedAt', st.bookmarked_at,
    'resumePositionSeconds', st.resume_position_seconds,
    'videoDurationSeconds', st.video_duration_seconds,
    'resumePage', st.resume_page,
    'pdfTotalPages', st.pdf_total_pages,
    'lastOpenedAt', st.last_opened_at,
    'updatedAt', st.updated_at
  );
$$;

-- Profile display name update
CREATE OR REPLACE FUNCTION public.nl_update_profile_name(p_user_id uuid, p_full_name text)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_name text := trim(p_full_name);
  v_row public.profiles;
BEGIN
  IF char_length(v_name) < 2 OR char_length(v_name) > 80 THEN
    RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Display name must be between 2 and 80 characters';
  END IF;
  UPDATE public.profiles
  SET full_name = v_name, updated_at = now()
  WHERE id = p_user_id
  RETURNING * INTO v_row;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT404', MESSAGE = 'Profile not found';
  END IF;
  RETURN to_jsonb(v_row);
END;
$$;

-- Get single resource state
CREATE OR REPLACE FUNCTION public.nl_get_learner_state(p_user_id uuid, p_resource_id text)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  SELECT public.nl_state_json(st)
  FROM public.learner_resource_state st
  WHERE st.user_id = p_user_id AND st.resource_id = p_resource_id
  LIMIT 1;
$$;

-- Atomic upsert with stale-write protection
CREATE OR REPLACE FUNCTION public.nl_upsert_learner_state(
  p_user_id uuid,
  p_resource_id text,
  p_resource_code text,
  p_resource_type text,
  p_is_completed boolean DEFAULT NULL,
  p_is_bookmarked boolean DEFAULT NULL,
  p_resume_position_seconds integer DEFAULT NULL,
  p_video_duration_seconds integer DEFAULT NULL,
  p_resume_page integer DEFAULT NULL,
  p_pdf_total_pages integer DEFAULT NULL,
  p_touch_opened boolean DEFAULT false,
  p_client_updated_at timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_existing public.learner_resource_state;
  v_now timestamptz := now();
  v_row public.learner_resource_state;
BEGIN
  SELECT * INTO v_existing
  FROM public.learner_resource_state
  WHERE user_id = p_user_id AND resource_id = p_resource_id
  FOR UPDATE;

  IF FOUND THEN
    IF p_client_updated_at IS NOT NULL AND p_client_updated_at < v_existing.updated_at THEN
      RETURN public.nl_state_json(v_existing);
    END IF;

    UPDATE public.learner_resource_state
    SET
      resource_code = p_resource_code,
      resource_type = COALESCE(p_resource_type, resource_type),
      is_completed = COALESCE(p_is_completed, is_completed),
      completed_at = CASE
        WHEN p_is_completed IS NULL THEN completed_at
        WHEN p_is_completed THEN v_now
        ELSE NULL
      END,
      is_bookmarked = COALESCE(p_is_bookmarked, is_bookmarked),
      bookmarked_at = CASE
        WHEN p_is_bookmarked IS NULL THEN bookmarked_at
        WHEN p_is_bookmarked THEN v_now
        ELSE NULL
      END,
      resume_position_seconds = CASE
        WHEN p_resume_position_seconds IS NOT NULL AND p_resume_position_seconds >= 0 THEN p_resume_position_seconds
        ELSE resume_position_seconds
      END,
      video_duration_seconds = CASE
        WHEN p_video_duration_seconds IS NOT NULL AND p_video_duration_seconds >= 0 THEN p_video_duration_seconds
        ELSE video_duration_seconds
      END,
      resume_page = CASE
        WHEN p_resume_page IS NOT NULL AND p_resume_page >= 1 THEN p_resume_page
        ELSE resume_page
      END,
      pdf_total_pages = CASE
        WHEN p_pdf_total_pages IS NOT NULL AND p_pdf_total_pages >= 1 THEN p_pdf_total_pages
        ELSE pdf_total_pages
      END,
      last_opened_at = CASE WHEN p_touch_opened THEN v_now ELSE last_opened_at END,
      updated_at = v_now
    WHERE id = v_existing.id
    RETURNING * INTO v_row;

    RETURN public.nl_state_json(v_row);
  END IF;

  INSERT INTO public.learner_resource_state (
    user_id, resource_id, resource_code, resource_type,
    is_completed, completed_at,
    is_bookmarked, bookmarked_at,
    resume_position_seconds, video_duration_seconds,
    resume_page, pdf_total_pages,
    last_opened_at, created_at, updated_at
  ) VALUES (
    p_user_id,
    p_resource_id,
    p_resource_code,
    COALESCE(p_resource_type, 'video'),
    COALESCE(p_is_completed, false),
    CASE WHEN COALESCE(p_is_completed, false) THEN v_now ELSE NULL END,
    COALESCE(p_is_bookmarked, false),
    CASE WHEN COALESCE(p_is_bookmarked, false) THEN v_now ELSE NULL END,
    GREATEST(0, COALESCE(p_resume_position_seconds, 0)),
    CASE WHEN p_video_duration_seconds IS NOT NULL AND p_video_duration_seconds >= 0 THEN p_video_duration_seconds ELSE NULL END,
    GREATEST(1, COALESCE(p_resume_page, 1)),
    CASE WHEN p_pdf_total_pages IS NOT NULL AND p_pdf_total_pages >= 1 THEN p_pdf_total_pages ELSE NULL END,
    v_now,
    v_now,
    v_now
  )
  RETURNING * INTO v_row;

  RETURN public.nl_state_json(v_row);
END;
$$;

-- Continue learning (top N unfinished authorized resources)
CREATE OR REPLACE FUNCTION public.nl_list_continue_learning(
  p_user_id uuid,
  p_include_unpublished boolean DEFAULT false,
  p_limit integer DEFAULT 3
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  SELECT coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'state', public.nl_state_json(st),
      'resource', to_jsonb(r)
    ) ORDER BY st.last_opened_at DESC)
    FROM (
      SELECT st.*
      FROM public.learner_resource_state st
      JOIN resource_catalogue_private.api_resources r ON r.resource_id::text = st.resource_id
      WHERE st.user_id = p_user_id
        AND st.is_completed = false
        AND (p_include_unpublished OR (r.is_published AND r.storage_provider <> 'synthetic'))
      ORDER BY st.last_opened_at DESC
      LIMIT p_limit
    ) st
    JOIN resource_catalogue_private.api_resources r ON r.resource_id::text = st.resource_id
  ), '[]'::jsonb);
$$;

-- Recently added resources
CREATE OR REPLACE FUNCTION public.nl_list_recently_added(
  p_include_unpublished boolean DEFAULT false,
  p_limit integer DEFAULT 3
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  SELECT coalesce((
    SELECT jsonb_agg(to_jsonb(r))
    FROM (
      SELECT *
      FROM resource_catalogue_private.api_resources
      WHERE (p_include_unpublished OR (is_published AND storage_provider <> 'synthetic'))
      ORDER BY public_resource_code ASC
      LIMIT p_limit
    ) r
  ), '[]'::jsonb);
$$;

-- Paginated history
CREATE OR REPLACE FUNCTION public.nl_list_learner_history(
  p_user_id uuid,
  p_include_unpublished boolean DEFAULT false,
  p_page_offset integer DEFAULT 0,
  p_page_limit integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  WITH matched AS (
    SELECT st.last_opened_at, public.nl_state_json(st) AS state_json, to_jsonb(r) AS resource_json
    FROM public.learner_resource_state st
    JOIN resource_catalogue_private.api_resources r ON r.resource_id::text = st.resource_id
    WHERE st.user_id = p_user_id
      AND (p_include_unpublished OR (r.is_published AND r.storage_provider <> 'synthetic'))
  ), page AS (
    SELECT * FROM matched
    ORDER BY last_opened_at DESC
    OFFSET p_page_offset LIMIT p_page_limit
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'state', page.state_json,
        'resource', page.resource_json
      ) ORDER BY page.last_opened_at DESC)
      FROM page
    ), '[]'::jsonb)
  );
$$;

-- Paginated bookmarks
CREATE OR REPLACE FUNCTION public.nl_list_learner_bookmarks(
  p_user_id uuid,
  p_include_unpublished boolean DEFAULT false,
  p_type text DEFAULT NULL,
  p_page_offset integer DEFAULT 0,
  p_page_limit integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  WITH matched AS (
    SELECT coalesce(st.bookmarked_at, st.updated_at) AS sort_at,
      public.nl_state_json(st) AS state_json,
      to_jsonb(r) AS resource_json
    FROM public.learner_resource_state st
    JOIN resource_catalogue_private.api_resources r ON r.resource_id::text = st.resource_id
    WHERE st.user_id = p_user_id
      AND st.is_bookmarked = true
      AND (p_type IS NULL OR r.resource_type = p_type)
      AND (p_include_unpublished OR (r.is_published AND r.storage_provider <> 'synthetic'))
  ), page AS (
    SELECT * FROM matched
    ORDER BY sort_at DESC
    OFFSET p_page_offset LIMIT p_page_limit
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'state', page.state_json,
        'resource', page.resource_json
      ) ORDER BY page.sort_at DESC)
      FROM page
    ), '[]'::jsonb)
  );
$$;

-- Learning progress summary computed in SQL (avoids fetching all resources to Worker)
CREATE OR REPLACE FUNCTION public.nl_get_learner_progress(
  p_user_id uuid,
  p_include_unpublished boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  WITH visible AS (
    SELECT
      r.resource_id::text AS resource_id,
      r.public_resource_code,
      r.resource_type,
      coalesce(r.jlpt_level, 'other') AS lvl,
      coalesce(r.course->>'slug', r.source_lesson->>'course_slug') AS col_slug,
      coalesce(r.course->>'title', r.source_lesson->>'course_title', r.course->>'slug', r.source_lesson->>'course_slug') AS col_title,
      coalesce(r.section->>'id', r.source_lesson->>'section_id', 'all') AS sub_id,
      coalesce(r.section->>'title', r.source_lesson->>'section_title', 'All Lessons') AS sub_title,
      coalesce(st.is_completed, false) AS is_completed
    FROM resource_catalogue_private.api_resources r
    LEFT JOIN public.learner_resource_state st
      ON st.user_id = p_user_id AND st.resource_id = r.resource_id::text
    WHERE (p_include_unpublished OR (r.is_published AND r.storage_provider <> 'synthetic'))
  ),
  by_level AS (
    SELECT
      lvl AS level,
      count(*)::int AS total,
      count(*) FILTER (WHERE is_completed)::int AS completed,
      count(*) FILTER (WHERE resource_type = 'video')::int AS videos,
      count(*) FILTER (WHERE resource_type = 'pdf')::int AS pdfs
    FROM visible
    GROUP BY lvl
  ),
  by_subject AS (
    SELECT
      lvl AS level,
      col_slug AS "collectionSlug",
      col_title AS "collectionTitle",
      sub_id AS "subjectId",
      sub_title AS "subjectTitle",
      count(*)::int AS total,
      count(*) FILTER (WHERE is_completed)::int AS completed,
      min(public_resource_code) FILTER (WHERE NOT is_completed) AS "nextResourceCode"
    FROM visible
    WHERE resource_type = 'video' AND col_slug IS NOT NULL
    GROUP BY lvl, col_slug, col_title, sub_id, sub_title
    LIMIT 50
  ),
  user_states AS (
    SELECT jsonb_build_object(
      'resourceCode', st.resource_code,
      'isCompleted', st.is_completed,
      'isBookmarked', st.is_bookmarked,
      'resumePositionSeconds', st.resume_position_seconds,
      'resumePage', st.resume_page,
      'lastOpenedAt', st.last_opened_at
    ) AS state_obj
    FROM public.learner_resource_state st
    WHERE st.user_id = p_user_id
  )
  SELECT jsonb_build_object(
    'totalCompleted', (SELECT coalesce(sum(completed), 0)::int FROM by_level),
    'byLevel', coalesce((SELECT jsonb_agg(to_jsonb(b) ORDER BY level) FROM by_level b), '[]'::jsonb),
    'bySubject', coalesce((SELECT jsonb_agg(to_jsonb(s)) FROM by_subject s), '[]'::jsonb),
    'states', coalesce((SELECT jsonb_agg(state_obj) FROM user_states), '[]'::jsonb)
  );
$$;

-- Resource comments (top-level paginated + nested replies, author name only, never email/NIC)
CREATE OR REPLACE FUNCTION public.nl_list_resource_comments(
  p_resource_id text,
  p_page_offset integer DEFAULT 0,
  p_page_limit integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  WITH top_level AS (
    SELECT c.*, coalesce(nullif(trim(p.full_name), ''), 'Learner') AS author_name
    FROM public.resource_comments c
    JOIN public.profiles p ON p.id = c.user_id
    WHERE c.resource_id = p_resource_id AND c.parent_id IS NULL AND c.is_deleted = false
  ),
  paged AS (
    SELECT * FROM top_level
    ORDER BY created_at ASC
    OFFSET p_page_offset LIMIT p_page_limit
  ),
  replies AS (
    SELECT r.*, coalesce(nullif(trim(p.full_name), ''), 'Learner') AS author_name
    FROM public.resource_comments r
    JOIN public.profiles p ON p.id = r.user_id
    WHERE r.parent_id IN (SELECT id FROM paged) AND r.is_deleted = false
    ORDER BY r.created_at ASC
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM top_level),
    'items', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', t.id,
          'resourceId', t.resource_id,
          'resourceCode', t.resource_code,
          'userId', t.user_id,
          'authorName', t.author_name,
          'parentId', t.parent_id,
          'body', t.body,
          'isDeleted', t.is_deleted,
          'createdAt', t.created_at,
          'updatedAt', t.updated_at,
          'replies', coalesce((
            SELECT jsonb_agg(jsonb_build_object(
              'id', r.id,
              'resourceId', r.resource_id,
              'resourceCode', r.resource_code,
              'userId', r.user_id,
              'authorName', r.author_name,
              'parentId', r.parent_id,
              'body', r.body,
              'isDeleted', r.is_deleted,
              'createdAt', r.created_at,
              'updatedAt', r.updated_at
            ) ORDER BY r.created_at ASC)
            FROM replies r WHERE r.parent_id = t.id
          ), '[]'::jsonb)
        ) ORDER BY t.created_at ASC
      )
      FROM paged t
    ), '[]'::jsonb)
  );
$$;

-- Create comment / reply with cross-resource parent validation
CREATE OR REPLACE FUNCTION public.nl_create_resource_comment(
  p_user_id uuid,
  p_resource_id text,
  p_resource_code text,
  p_body text,
  p_parent_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_trimmed text := trim(p_body);
  v_author text;
  v_row public.resource_comments;
BEGIN
  IF char_length(v_trimmed) < 1 OR char_length(v_trimmed) > 2000 THEN
    RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Comment must be between 1 and 2000 characters';
  END IF;

  IF p_parent_id IS NOT NULL THEN
    PERFORM 1 FROM public.resource_comments
    WHERE id = p_parent_id AND resource_id = p_resource_id AND is_deleted = false;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Parent comment not found for this resource';
    END IF;
  END IF;

  SELECT coalesce(nullif(trim(full_name), ''), 'Learner') INTO v_author
  FROM public.profiles WHERE id = p_user_id;

  INSERT INTO public.resource_comments (resource_id, resource_code, user_id, parent_id, body)
  VALUES (p_resource_id, p_resource_code, p_user_id, p_parent_id, v_trimmed)
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'id', v_row.id,
    'resourceId', v_row.resource_id,
    'resourceCode', v_row.resource_code,
    'userId', v_row.user_id,
    'authorName', coalesce(v_author, 'Learner'),
    'parentId', v_row.parent_id,
    'body', v_row.body,
    'isDeleted', v_row.is_deleted,
    'createdAt', v_row.created_at,
    'updatedAt', v_row.updated_at
  );
END;
$$;

-- Update own comment
CREATE OR REPLACE FUNCTION public.nl_update_resource_comment(
  p_user_id uuid,
  p_comment_id uuid,
  p_body text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_trimmed text := trim(p_body);
  v_row public.resource_comments;
  v_author text;
BEGIN
  IF char_length(v_trimmed) < 1 OR char_length(v_trimmed) > 2000 THEN
    RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Comment must be between 1 and 2000 characters';
  END IF;

  SELECT * INTO v_row FROM public.resource_comments WHERE id = p_comment_id AND is_deleted = false FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT404', MESSAGE = 'Comment not found';
  END IF;
  IF v_row.user_id <> p_user_id THEN
    RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'You can only edit your own comments';
  END IF;

  UPDATE public.resource_comments
  SET body = v_trimmed, updated_at = now()
  WHERE id = p_comment_id
  RETURNING * INTO v_row;

  SELECT coalesce(nullif(trim(full_name), ''), 'Learner') INTO v_author
  FROM public.profiles WHERE id = v_row.user_id;

  RETURN jsonb_build_object(
    'id', v_row.id,
    'resourceId', v_row.resource_id,
    'resourceCode', v_row.resource_code,
    'userId', v_row.user_id,
    'authorName', coalesce(v_author, 'Learner'),
    'parentId', v_row.parent_id,
    'body', v_row.body,
    'isDeleted', v_row.is_deleted,
    'createdAt', v_row.created_at,
    'updatedAt', v_row.updated_at
  );
END;
$$;

-- Delete own comment (or admin moderation)
CREATE OR REPLACE FUNCTION public.nl_delete_resource_comment(
  p_user_id uuid,
  p_comment_id uuid,
  p_is_admin boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_row public.resource_comments;
BEGIN
  SELECT * INTO v_row FROM public.resource_comments WHERE id = p_comment_id AND is_deleted = false FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT404', MESSAGE = 'Comment not found';
  END IF;
  IF v_row.user_id <> p_user_id AND NOT p_is_admin THEN
    RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'You cannot delete this comment';
  END IF;

  UPDATE public.resource_comments
  SET is_deleted = true, updated_at = now()
  WHERE id = p_comment_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- List current learner's comments
CREATE OR REPLACE FUNCTION public.nl_list_my_comments(
  p_user_id uuid,
  p_include_unpublished boolean DEFAULT false,
  p_page_offset integer DEFAULT 0,
  p_page_limit integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  WITH matched AS (
    SELECT c.*, coalesce(nullif(trim(p.full_name), ''), 'Learner') AS author_name, to_jsonb(r) AS resource_json
    FROM public.resource_comments c
    JOIN public.profiles p ON p.id = c.user_id
    JOIN resource_catalogue_private.api_resources r ON r.resource_id::text = c.resource_id
    WHERE c.user_id = p_user_id AND c.is_deleted = false
      AND (p_include_unpublished OR (r.is_published AND r.storage_provider <> 'synthetic'))
  ), page AS (
    SELECT * FROM matched
    ORDER BY created_at DESC
    OFFSET p_page_offset LIMIT p_page_limit
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'comment', jsonb_build_object(
          'id', page.id,
          'resourceId', page.resource_id,
          'resourceCode', page.resource_code,
          'userId', page.user_id,
          'authorName', page.author_name,
          'parentId', page.parent_id,
          'body', page.body,
          'isDeleted', page.is_deleted,
          'createdAt', page.created_at,
          'updatedAt', page.updated_at
        ),
        'resource', page.resource_json
      ) ORDER BY page.created_at DESC)
      FROM page
    ), '[]'::jsonb)
  );
$$;

-- Technical bug reports
CREATE OR REPLACE FUNCTION public.nl_create_bug_report(
  p_user_id uuid,
  p_resource_id text,
  p_resource_code text,
  p_issue_type text,
  p_details text,
  p_playback_time_seconds integer DEFAULT NULL,
  p_pdf_page integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_details text := trim(p_details);
  v_row public.technical_bug_reports;
  v_title text;
  v_type text;
  v_level text;
BEGIN
  IF char_length(v_details) < 3 OR char_length(v_details) > 2000 THEN
    RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Please provide technical details (3–2000 characters)';
  END IF;

  INSERT INTO public.technical_bug_reports (
    resource_id, resource_code, user_id, issue_type, details, playback_time_seconds, pdf_page
  ) VALUES (
    p_resource_id, p_resource_code, p_user_id, p_issue_type, v_details, p_playback_time_seconds, p_pdf_page
  )
  RETURNING * INTO v_row;

  SELECT coalesce(japanese_title, english_title, public_resource_code), resource_type, jlpt_level
  INTO v_title, v_type, v_level
  FROM resource_catalogue_private.resources
  WHERE resource_id::text = p_resource_id;

  INSERT INTO public.admin_audit_events (actor_user_id, action, resource, details)
  VALUES (p_user_id, 'bug_report.created', p_resource_code, jsonb_build_object('issueType', p_issue_type, 'reportId', v_row.id));

  RETURN jsonb_build_object(
    'id', v_row.id,
    'resourceId', v_row.resource_id,
    'resourceCode', v_row.resource_code,
    'resourceTitle', coalesce(v_title, v_row.resource_code),
    'resourceType', v_type,
    'resourceLevel', v_level,
    'userId', v_row.user_id,
    'issueType', v_row.issue_type,
    'details', v_row.details,
    'playbackTimeSeconds', v_row.playback_time_seconds,
    'pdfPage', v_row.pdf_page,
    'status', v_row.status,
    'adminNote', v_row.admin_note,
    'createdAt', v_row.created_at,
    'updatedAt', v_row.updated_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.nl_list_admin_bug_reports(
  p_status text DEFAULT NULL,
  p_issue_type text DEFAULT NULL,
  p_page_offset integer DEFAULT 0,
  p_page_limit integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  WITH matched AS (
    SELECT b.*,
      coalesce(r.japanese_title, r.english_title, b.resource_code) AS resource_title,
      r.resource_type,
      r.jlpt_level AS resource_level
    FROM public.technical_bug_reports b
    LEFT JOIN resource_catalogue_private.resources r ON r.resource_id::text = b.resource_id
    WHERE (p_status IS NULL OR p_status = 'all' OR b.status = p_status)
      AND (p_issue_type IS NULL OR p_issue_type = 'all' OR b.issue_type = p_issue_type)
  ), page AS (
    SELECT * FROM matched
    ORDER BY created_at DESC
    OFFSET p_page_offset LIMIT p_page_limit
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', page.id,
        'resourceId', page.resource_id,
        'resourceCode', page.resource_code,
        'resourceTitle', page.resource_title,
        'resourceType', page.resource_type,
        'resourceLevel', page.resource_level,
        'userId', page.user_id,
        'issueType', page.issue_type,
        'details', page.details,
        'playbackTimeSeconds', page.playback_time_seconds,
        'pdfPage', page.pdf_page,
        'status', page.status,
        'adminNote', page.admin_note,
        'createdAt', page.created_at,
        'updatedAt', page.updated_at
      ) ORDER BY page.created_at DESC)
      FROM page
    ), '[]'::jsonb)
  );
$$;

CREATE OR REPLACE FUNCTION public.nl_update_admin_bug_report(
  p_actor uuid,
  p_report_id uuid,
  p_status text,
  p_admin_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_row public.technical_bug_reports;
  v_title text;
  v_type text;
  v_level text;
BEGIN
  UPDATE public.technical_bug_reports
  SET
    status = p_status,
    admin_note = CASE WHEN p_admin_note IS NOT NULL THEN p_admin_note ELSE admin_note END,
    updated_at = now()
  WHERE id = p_report_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT404', MESSAGE = 'Bug report not found';
  END IF;

  SELECT coalesce(japanese_title, english_title, public_resource_code), resource_type, jlpt_level
  INTO v_title, v_type, v_level
  FROM resource_catalogue_private.resources
  WHERE resource_id::text = v_row.resource_id;

  INSERT INTO public.admin_audit_events (actor_user_id, action, resource, details)
  VALUES (p_actor, 'bug_report.updated', v_row.resource_code, jsonb_build_object('reportId', p_report_id, 'status', p_status));

  RETURN jsonb_build_object(
    'id', v_row.id,
    'resourceId', v_row.resource_id,
    'resourceCode', v_row.resource_code,
    'resourceTitle', coalesce(v_title, v_row.resource_code),
    'resourceType', v_type,
    'resourceLevel', v_level,
    'userId', v_row.user_id,
    'issueType', v_row.issue_type,
    'details', v_row.details,
    'playbackTimeSeconds', v_row.playback_time_seconds,
    'pdfPage', v_row.pdf_page,
    'status', v_row.status,
    'adminNote', v_row.admin_note,
    'createdAt', v_row.created_at,
    'updatedAt', v_row.updated_at
  );
END;
$$;

-- User submissions & upload state
CREATE OR REPLACE FUNCTION public.nl_submission_json(sub public.resource_submissions, author_name text DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT jsonb_build_object(
    'id', sub.id,
    'userId', sub.user_id,
    'authorName', author_name,
    'resourceType', sub.resource_type,
    'title', sub.title,
    'jlptLevel', sub.jlpt_level,
    'collectionName', sub.collection_name,
    'subjectName', sub.subject_name,
    'description', sub.description,
    'sourceRights', sub.source_rights,
    'permissionConfirmed', sub.permission_confirmed,
    'filename', sub.filename,
    'mimeType', sub.mime_type,
    'sizeBytes', sub.size_bytes,
    'uploadStatus', sub.upload_status,
    'storageProvider', sub.storage_provider,
    'uploadedAt', sub.uploaded_at,
    'status', sub.status,
    'reviewNote', sub.review_note,
    'reviewedBy', sub.reviewed_by,
    'reviewedAt', sub.reviewed_at,
    'createdAt', sub.created_at,
    'updatedAt', sub.updated_at
  );
$$;

CREATE OR REPLACE FUNCTION public.nl_create_submission(
  p_user_id uuid,
  p_resource_type text,
  p_title text,
  p_jlpt_level text,
  p_collection_name text,
  p_subject_name text,
  p_description text,
  p_source_rights text,
  p_permission_confirmed boolean,
  p_filename text,
  p_mime_type text,
  p_size_bytes bigint,
  p_upload_status text DEFAULT 'pending_upload',
  p_storage_provider text DEFAULT NULL,
  p_storage_key text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_row public.resource_submissions;
  v_author text;
BEGIN
  IF NOT p_permission_confirmed THEN
    RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'You must confirm permission to share this file';
  END IF;

  INSERT INTO public.resource_submissions (
    user_id, resource_type, title, jlpt_level, collection_name, subject_name, description,
    source_rights, permission_confirmed, filename, mime_type, size_bytes,
    upload_status, storage_provider, storage_key,
    uploaded_at
  ) VALUES (
    p_user_id, p_resource_type, trim(p_title), p_jlpt_level,
    nullif(trim(coalesce(p_collection_name, '')), ''),
    nullif(trim(coalesce(p_subject_name, '')), ''),
    nullif(trim(coalesce(p_description, '')), ''),
    trim(p_source_rights), true, trim(p_filename), p_mime_type, p_size_bytes,
    p_upload_status, p_storage_provider, p_storage_key,
    CASE WHEN p_upload_status = 'uploaded' THEN now() ELSE NULL END
  )
  RETURNING * INTO v_row;

  SELECT full_name INTO v_author FROM public.profiles WHERE id = p_user_id;

  INSERT INTO public.admin_audit_events (actor_user_id, action, resource, details)
  VALUES (p_user_id, 'submission.created', v_row.id::text, jsonb_build_object(
    'resourceType', v_row.resource_type, 'jlptLevel', v_row.jlpt_level, 'uploadStatus', v_row.upload_status
  ));

  RETURN public.nl_submission_json(v_row, v_author);
END;
$$;

CREATE OR REPLACE FUNCTION public.nl_complete_submission_upload(
  p_user_id uuid,
  p_submission_id uuid,
  p_upload_status text,
  p_storage_provider text DEFAULT NULL,
  p_storage_key text DEFAULT NULL,
  p_size_bytes bigint DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_row public.resource_submissions;
  v_author text;
BEGIN
  SELECT * INTO v_row FROM public.resource_submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT404', MESSAGE = 'Submission not found';
  END IF;
  IF v_row.user_id <> p_user_id THEN
    RAISE EXCEPTION USING ERRCODE = 'PT403', MESSAGE = 'You can only update your own submission upload';
  END IF;

  UPDATE public.resource_submissions
  SET
    upload_status = p_upload_status,
    storage_provider = COALESCE(p_storage_provider, storage_provider),
    storage_key = COALESCE(p_storage_key, storage_key),
    size_bytes = COALESCE(p_size_bytes, size_bytes),
    uploaded_at = CASE WHEN p_upload_status = 'uploaded' THEN now() ELSE uploaded_at END,
    updated_at = now()
  WHERE id = p_submission_id
  RETURNING * INTO v_row;

  SELECT full_name INTO v_author FROM public.profiles WHERE id = v_row.user_id;
  RETURN public.nl_submission_json(v_row, v_author);
END;
$$;

CREATE OR REPLACE FUNCTION public.nl_list_my_submissions(
  p_user_id uuid,
  p_page_offset integer DEFAULT 0,
  p_page_limit integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  WITH matched AS (
    SELECT s.created_at, public.nl_submission_json(s, p.full_name) AS sub_json
    FROM public.resource_submissions s
    JOIN public.profiles p ON p.id = s.user_id
    WHERE s.user_id = p_user_id
  ), page AS (
    SELECT * FROM matched
    ORDER BY created_at DESC
    OFFSET p_page_offset LIMIT p_page_limit
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'items', coalesce((
      SELECT jsonb_agg(page.sub_json ORDER BY page.created_at DESC)
      FROM page
    ), '[]'::jsonb)
  );
$$;

CREATE OR REPLACE FUNCTION public.nl_list_admin_submissions(
  p_status text DEFAULT NULL,
  p_page_offset integer DEFAULT 0,
  p_page_limit integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  WITH matched AS (
    SELECT s.created_at, public.nl_submission_json(s, p.full_name) AS sub_json
    FROM public.resource_submissions s
    JOIN public.profiles p ON p.id = s.user_id
    WHERE (p_status IS NULL OR p_status = 'all' OR s.status = p_status)
  ), page AS (
    SELECT * FROM matched
    ORDER BY created_at DESC
    OFFSET p_page_offset LIMIT p_page_limit
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'items', coalesce((
      SELECT jsonb_agg(page.sub_json ORDER BY page.created_at DESC)
      FROM page
    ), '[]'::jsonb)
  );
$$;

CREATE OR REPLACE FUNCTION public.nl_review_admin_submission(
  p_actor uuid,
  p_submission_id uuid,
  p_decision text,
  p_review_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  v_row public.resource_submissions;
  v_author text;
  v_next_status text;
BEGIN
  SELECT * INTO v_row FROM public.resource_submissions WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'PT404', MESSAGE = 'Submission not found';
  END IF;

  IF p_decision = 'reject' AND (p_review_note IS NULL OR char_length(trim(p_review_note)) = 0) THEN
    RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Please provide a reason when rejecting a submission';
  END IF;

  IF p_decision = 'approve' AND v_row.upload_status <> 'uploaded' THEN
    RAISE EXCEPTION USING ERRCODE = 'PT400', MESSAGE = 'Cannot approve a submission whose file has not been uploaded';
  END IF;

  -- Approval does NOT auto-publish
  v_next_status := CASE WHEN p_decision = 'approve' THEN 'approved' ELSE 'rejected' END;

  UPDATE public.resource_submissions
  SET
    status = v_next_status,
    review_note = nullif(trim(coalesce(p_review_note, '')), ''),
    reviewed_by = p_actor,
    reviewed_at = now(),
    updated_at = now()
  WHERE id = p_submission_id
  RETURNING * INTO v_row;

  SELECT full_name INTO v_author FROM public.profiles WHERE id = v_row.user_id;

  INSERT INTO public.admin_audit_events (actor_user_id, action, resource, details)
  VALUES (p_actor, 'submission.' || p_decision, p_submission_id::text, jsonb_build_object('status', v_next_status));

  RETURN public.nl_submission_json(v_row, v_author);
END;
$$;

REVOKE ALL ON FUNCTION
  public.nl_state_json(public.learner_resource_state),
  public.nl_update_profile_name(uuid, text),
  public.nl_get_learner_state(uuid, text),
  public.nl_upsert_learner_state(uuid, text, text, text, boolean, boolean, integer, integer, integer, integer, boolean, timestamptz),
  public.nl_list_continue_learning(uuid, boolean, integer),
  public.nl_list_recently_added(boolean, integer),
  public.nl_list_learner_history(uuid, boolean, integer, integer),
  public.nl_list_learner_bookmarks(uuid, boolean, text, integer, integer),
  public.nl_get_learner_progress(uuid, boolean),
  public.nl_list_resource_comments(text, integer, integer),
  public.nl_create_resource_comment(uuid, text, text, text, uuid),
  public.nl_update_resource_comment(uuid, uuid, text),
  public.nl_delete_resource_comment(uuid, uuid, boolean),
  public.nl_list_my_comments(uuid, boolean, integer, integer),
  public.nl_create_bug_report(uuid, text, text, text, text, integer, integer),
  public.nl_list_admin_bug_reports(text, text, integer, integer),
  public.nl_update_admin_bug_report(uuid, uuid, text, text),
  public.nl_submission_json(public.resource_submissions, text),
  public.nl_create_submission(uuid, text, text, text, text, text, text, text, boolean, text, text, bigint, text, text, text),
  public.nl_complete_submission_upload(uuid, uuid, text, text, text, bigint),
  public.nl_list_my_submissions(uuid, integer, integer),
  public.nl_list_admin_submissions(text, integer, integer),
  public.nl_review_admin_submission(uuid, uuid, text, text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.nl_state_json(public.learner_resource_state),
  public.nl_update_profile_name(uuid, text),
  public.nl_get_learner_state(uuid, text),
  public.nl_upsert_learner_state(uuid, text, text, text, boolean, boolean, integer, integer, integer, integer, boolean, timestamptz),
  public.nl_list_continue_learning(uuid, boolean, integer),
  public.nl_list_recently_added(boolean, integer),
  public.nl_list_learner_history(uuid, boolean, integer, integer),
  public.nl_list_learner_bookmarks(uuid, boolean, text, integer, integer),
  public.nl_get_learner_progress(uuid, boolean),
  public.nl_list_resource_comments(text, integer, integer),
  public.nl_create_resource_comment(uuid, text, text, text, uuid),
  public.nl_update_resource_comment(uuid, uuid, text),
  public.nl_delete_resource_comment(uuid, uuid, boolean),
  public.nl_list_my_comments(uuid, boolean, integer, integer),
  public.nl_create_bug_report(uuid, text, text, text, text, integer, integer),
  public.nl_list_admin_bug_reports(text, text, integer, integer),
  public.nl_update_admin_bug_report(uuid, uuid, text, text),
  public.nl_submission_json(public.resource_submissions, text),
  public.nl_create_submission(uuid, text, text, text, text, text, text, text, boolean, text, text, bigint, text, text, text),
  public.nl_complete_submission_upload(uuid, uuid, text, text, text, bigint),
  public.nl_list_my_submissions(uuid, integer, integer),
  public.nl_list_admin_submissions(text, integer, integer),
  public.nl_review_admin_submission(uuid, uuid, text, text)
TO service_role;

COMMIT;

-- Rollback:
-- DROP FUNCTION IF EXISTS
--   public.nl_review_admin_submission(uuid, uuid, text, text),
--   public.nl_list_admin_submissions(text, integer, integer),
--   public.nl_list_my_submissions(uuid, integer, integer),
--   public.nl_complete_submission_upload(uuid, uuid, text, text, text, bigint),
--   public.nl_create_submission(uuid, text, text, text, text, text, text, text, boolean, text, text, bigint, text, text, text),
--   public.nl_submission_json(public.resource_submissions, text),
--   public.nl_update_admin_bug_report(uuid, uuid, text, text),
--   public.nl_list_admin_bug_reports(text, text, integer, integer),
--   public.nl_create_bug_report(uuid, text, text, text, text, integer, integer),
--   public.nl_list_my_comments(uuid, boolean, integer, integer),
--   public.nl_delete_resource_comment(uuid, uuid, boolean),
--   public.nl_update_resource_comment(uuid, uuid, text),
--   public.nl_create_resource_comment(uuid, text, text, text, uuid),
--   public.nl_list_resource_comments(text, integer, integer),
--   public.nl_get_learner_progress(uuid, boolean),
--   public.nl_list_learner_bookmarks(uuid, boolean, text, integer, integer),
--   public.nl_list_learner_history(uuid, boolean, integer, integer),
--   public.nl_list_recently_added(boolean, integer),
--   public.nl_list_continue_learning(uuid, boolean, integer),
--   public.nl_upsert_learner_state(uuid, text, text, text, boolean, boolean, integer, integer, integer, integer, boolean, timestamptz),
--   public.nl_get_learner_state(uuid, text),
--   public.nl_update_profile_name(uuid, text),
--   public.nl_state_json(public.learner_resource_state);
-- DROP TABLE IF EXISTS public.resource_submissions, public.technical_bug_reports, public.resource_comments, public.learner_resource_state;
