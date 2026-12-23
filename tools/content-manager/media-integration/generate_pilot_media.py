#!/usr/bin/env python3
"""Generate one original synthetic MP4 and one original synthetic PDF for the authorized pilot."""
from __future__ import annotations

import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "NeverLost_Recovery" / "media-integration" / "pilot"
FFMPEG_CANDIDATES = [
    Path(r"C:\Program Files\ShareX\ffmpeg.exe"),
    Path(r"C:\Program Files\Krita (x64)\bin\ffmpeg.exe"),
]


def ffmpeg() -> Path:
    for candidate in FFMPEG_CANDIDATES:
        if candidate.is_file():
            return candidate
    raise SystemExit("A local ffmpeg binary is required to generate the synthetic MP4.")


def write_pdf(path: Path) -> None:
    page = (
        "BT /F1 18 Tf 48 720 Td (Never Lost Japan synthetic pilot PDF) Tj "
        "0 -28 Td (Original local fixture. Not a catalogue document.) Tj ET"
    )
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        f"<< /Length {len(page)} >>\nstream\n{page}\nendstream",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    body = "%PDF-1.4\n"
    offsets = [0]
    for index, obj in enumerate(objects, start=1):
        offsets.append(len(body.encode("latin1")))
        body += f"{index} 0 obj\n{obj}\nendobj\n"
    xref = len(body.encode("latin1"))
    body += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n"
    body += "".join(f"{offset:010d} 00000 n \n" for offset in offsets[1:])
    body += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n"
    path.write_bytes(body.encode("latin1"))


def write_mp4(path: Path) -> None:
    command = [
        str(ffmpeg()),
        "-y",
        "-f", "lavfi",
        "-i", "testsrc=size=320x180:rate=10:duration=130",
        "-f", "lavfi",
        "-i", "sine=frequency=440:sample_rate=44100:duration=130",
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-shortest",
        "-movflags", "+faststart",
        str(path),
    ]
    subprocess.run(command, check=True, capture_output=True)


def digest(path: Path) -> dict:
    data = path.read_bytes()
    return {"name": path.name, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    video = OUT / "synthetic-pilot.mp4"
    pdf = OUT / "synthetic-pilot.pdf"
    write_mp4(video)
    write_pdf(pdf)
    manifest = {
        "uploaded": False,
        "shared": False,
        "approvalRequiredBeforeUploadOrShare": True,
        "files": [digest(video), digest(pdf)],
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"generated": True, "uploaded": False, "shared": False, "files": manifest["files"]}, indent=2))


if __name__ == "__main__":
    main()
