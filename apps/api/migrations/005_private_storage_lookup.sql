BEGIN;

-- Server-only lookup. Private storage references stay off public views and client roles.
CREATE OR REPLACE FUNCTION public.nl_private_storage(target uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT s.private_storage_reference
  FROM resource_catalogue_private.resource_sources s
  WHERE s.resource_id = target;
$$;

REVOKE ALL ON FUNCTION public.nl_private_storage(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nl_private_storage(uuid) TO service_role;

COMMIT;
