# Never Lost Japan media integration

## Existing mappings

Hosted private storage references were already present. No duplicate mappings were inserted.

- Videos: 1937, provider `google_drive`, 1937 distinct Drive file IDs, all unpublished, download permission off.
- PDFs: 727, provider `local_filesystem`, 727 distinct SHA-256 values, all unpublished, download permission off.
- Catalogue video mapping checksum `d551fa9aad1a97b7e77b0593d0b22319` matches the hosted database.
- Catalogue PDF mapping checksum `677eb764d96074b0a951d07a28607d97` matches the hosted database.
- Previous Drive verification remains the identity evidence: 1937 checked, 0 differences. The full Drive verification was not repeated.

The deterministic plan covers all 1937 videos and 727 PDFs. Every record is already connected, so the plan action is skip. Stable UUIDs, resource codes, Drive file IDs, teaching order, review flags, rights status, and publication status are preserved. The plan does not publish resources or authorize playback.

## Provider

`GoogleDriveMediaProvider` is the reusable video provider. It resolves the private Drive reference server-side from the resource UUID and issues a 120-second HMAC capability. The capability URL contains the resource code and grant only.

When delivery is explicitly enabled and the server credential plus capability secret are configured, `/api/v1/media/drive/:code` proxies the object, forwards a single byte range, supports seeking, rechecks the current account, and requires `download_allowed` for downloads. Provider failures are mapped without returning Drive file IDs or credentials.

Real media delivery stays disabled by default (`MEDIA_DELIVERY_ENABLED` is false). Production was not redeployed.

PDF delivery remains denied. Provider selection is configurable with `PDF_STORAGE_PROVIDER`, default `local_filesystem`. Existing hashes are reused. OCR, full PDF upload, and paid storage were not used.

Migration `005_private_storage_lookup.sql` adds a service-role-only lookup for private references. It was verified locally with the API tests and was not applied to the hosted database, because delivery remains unauthorized.

## Pilot

No rights-cleared authorized test video exists. All 1937 catalogue videos remain rights-unverified. The pilot therefore used synthetic media and a rights-approved Drive fixture in automated tests.

Verified:

- Administrator approval can request a capability when delivery is enabled in the test environment.
- Resource lookup returns a capability without a Drive file ID.
- Playback returns media bytes.
- Seeking returns HTTP 206 with `Content-Range`.
- Mobile playback support is the `Accept-Ranges: bytes` and `video/mp4` range response.
- An expired capability is rejected.
- A pending account is denied.
- A banned account is denied, including after a grant was issued.
- Download is allowed only when `download_allowed` is true.
- Unpublished resources are denied before capability issuance.
- Default configuration keeps Drive delivery disabled.

## Blockers

- No rights-cleared authorized test video.
- All real resources remain unpublished and rights-unverified.
- Worker Drive credential and capability secret are not configured.
- `MEDIA_DELIVERY_ENABLED` remains false.
- Hosted migration 005 is not applied.
- PDF production delivery remains unauthorized, and the full collection was not uploaded.

## Commands

```powershell
cd "C:\Projects\Never Lost Japan"
python tools/content-manager/media-integration/media_integration.py inventory
python tools/content-manager/media-integration/media_integration.py validate
python tools/content-manager/media-integration/media_integration.py plan
python tools/content-manager/media-integration/media_integration.py dry-run
python tools/content-manager/media-integration/media_integration.py pilot
python tools/content-manager/media-integration/media_integration.py apply
python tools/content-manager/media-integration/media_integration.py apply --approve-write
python tools/content-manager/media-integration/media_integration.py verify
python tools/content-manager/media-integration/media_integration.py status
python tools/content-manager/media-integration/media_integration.py resume
python tools/content-manager/media-integration/media_integration.py rollback
python -m unittest discover -s tools/content-manager/media-integration -p "test_media_integration.py"
npm --prefix apps/api test
```

`apply` without `--approve-write` refuses remote writes. With approval and matching mappings, it records zero writes and does not publish.

## Verification

- API tests: 36 passed.
- API typecheck passed.
- Python tests: 4 passed.
- Inventory, validate, plan, dry-run, pilot, apply, verify, status, resume, and rollback completed.
- Validate result: ok, no problems.
- Plan result: 2664 already connected, 0 new mappings, 0 missing, 0 failed.
- Apply without approval refused writes. Apply with approval and zero required mappings wrote nothing and published nothing.
- Rollback recorded zero Drive changes.
