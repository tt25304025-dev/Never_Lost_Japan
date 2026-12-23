# Database recovery

Use a dedicated, confirmed Supabase project. The authoritative application migrations are `apps/api/migrations/001_init.sql` through `004_download_permission.sql`. Run `scripts/v1.ps1 -Action Database` before changing an existing project. Compare objects and dashboard migration history with the expected versions. A partially applied schema needs reconciliation before running later migrations. Record applied filenames, SHA-256 checksums, operator and UTC timestamp in the restricted deployment record. Use `Get-FileHash -Algorithm SHA256 apps/api/migrations/*.sql` to record checksums.

## Backup and restore

1. Use the authorized project connection details from **Supabase → Connect**. Set `PGSERVICE` or set standard libpq connection variables and a private password file. Confirm the project reference, host and database out of band. Use SSL and a matching PostgreSQL client version.
2. Run `./scripts/backup/Backup-Application.ps1 -BackupPath C:/PrivateBackups/nlj-before-release.dump`. The directory must already exist and be private. The script captures the application schema and data, including profiles and audit records. Keep the archive encrypted and access-restricted. The backup contains personal and private catalogue information.
3. Use the authorized Supabase backup procedure to capture the managed Auth identity state and roles as required. The application archive depends on matching `auth.users` UUIDs, managed roles and extensions. Preserve Google OAuth settings, Worker secrets and storage configuration through their respective secure stores. The archive does not include them.
4. Restore first into a disposable authorized environment. Restore managed dependencies and matching `auth.users` first. Compare the archive table of contents with the existing schemas using `pg_restore --list <archive>`. On an empty compatible target restore with `pg_restore --exit-on-error --single-transaction --no-owner --dbname=<database> <archive>`. On a target where application migrations already created the objects, use a reviewed data-only archive list. Avoid replacing managed schemas. Verify row counts, constraints, service-only grants, ownership, RLS, profile UUIDs and audit history before switching traffic.
5. For a catalogue-only rebuild, run the existing importer after migrations and then verify the total of 2,664 resources. The source catalogue cannot reconstruct account or audit history. Store original catalogue backups and checksums separately from application deployments.

The disposable PGlite test exercised a complete import twice, a data-directory snapshot and recovery into a new instance. Native `pg_dump` and hosted restore require a permitted PostgreSQL toolchain and destination. The production preflight is `./scripts/v1.ps1 -Action Database`.

[Supabase backup guidance](https://supabase.com/docs/guides/platform/backups) · [Supabase CLI database dump](https://supabase.com/docs/reference/cli/supabase-db-dump)
