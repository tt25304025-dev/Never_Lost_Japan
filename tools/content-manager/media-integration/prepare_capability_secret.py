#!/usr/bin/env python3
"""Generate a capability secret into a gitignored file. Never print the secret."""
from __future__ import annotations

import secrets
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TARGET = ROOT / "apps" / "api" / ".dev.vars.media"


def main() -> None:
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    existing = TARGET.read_text(encoding="utf-8") if TARGET.is_file() else ""
    if "MEDIA_CAPABILITY_SECRET=" in existing and len(existing.split("MEDIA_CAPABILITY_SECRET=", 1)[1].strip()) >= 64:
        print("capability secret already prepared")
        return
    secret = secrets.token_hex(32)
    TARGET.write_text(
        "MEDIA_DELIVERY_ENABLED=false\n"
        "PDF_STORAGE_PROVIDER=local_filesystem\n"
        f"MEDIA_CAPABILITY_SECRET={secret}\n",
        encoding="utf-8",
    )
    print("capability secret prepared")
    print(f"bytes={len(secret)}")


if __name__ == "__main__":
    main()
