# Media integration CLI

Read-only by default. Reuses the unified catalogue, Drive inventory, previous verification report, and PDF catalogue.

From the repository root:

```powershell
python tools/content-manager/media-integration/media_integration.py inventory
python tools/content-manager/media-integration/media_integration.py validate
python tools/content-manager/media-integration/media_integration.py plan
python tools/content-manager/media-integration/media_integration.py dry-run
python tools/content-manager/media-integration/media_integration.py pilot
python tools/content-manager/media-integration/media_integration.py apply
python tools/content-manager/media-integration/media_integration.py verify
python tools/content-manager/media-integration/media_integration.py status
python tools/content-manager/media-integration/media_integration.py resume
python tools/content-manager/media-integration/media_integration.py rollback
python -m unittest tools/content-manager/media-integration/test_media_integration.py
```

`apply` refuses remote writes unless `--approve-write` is supplied. Existing mappings are skipped. Publication and playback stay unchanged.

State is stored under `NeverLost_Recovery/media-integration/`.

Pilot operations read credentials from the environment and never print them:

```powershell
python tools/content-manager/media-integration/pilot_ops.py validate-credentials
python tools/content-manager/media-integration/pilot_ops.py upload-pilot
python tools/content-manager/media-integration/pilot_ops.py verify-access
python tools/content-manager/media-integration/pilot_ops.py register-pilot
python tools/content-manager/media-integration/pilot_ops.py smoke
python tools/content-manager/media-integration/pilot_ops.py status
python tools/content-manager/media-integration/pilot_ops.py rollback
```

`upload-pilot` refuses to upload unless `--approve-upload` is supplied, and it still does not upload until a service account is configured and the owner has authorized the private pilot folder.
