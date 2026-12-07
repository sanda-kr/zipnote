"""Render the live report HTML with WeasyPrint 68.1 when Chromium is unavailable.

Dependencies: weasyprint==68.1, PyMuPDF for verification; Korean Noto CJK fonts.
Run: python scripts/export-reports.py [--region 11440 | --monthly-only | --guide-only]
     [--output public/reports]
The temporary Next server and renderer share one process namespace. No email is sent.
"""
import argparse
import json
import logging
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time
from urllib.request import urlopen

import fitz
from weasyprint import CSS, HTML

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)
parser = argparse.ArgumentParser()
parser.add_argument("--region")
parser.add_argument("--output", default="public/reports")
parser.add_argument("--month", default="2026-12")
scope = parser.add_mutually_exclusive_group()
scope.add_argument("--legacy-only", action="store_true")
scope.add_argument("--monthly-only", action="store_true")
scope.add_argument("--guide-only", action="store_true")
args = parser.parse_args()
regions = json.loads(subprocess.check_output([
    "node", "--import", "tsx", "--input-type=module", "-e",
    "import {monthlyRegions} from './src/lib/monthly/regions.ts'; console.log(JSON.stringify(monthlyRegions))",
], text=True))
if args.region and args.region not in [region["code"] for region in regions]:
    raise SystemExit("Unknown supported region")
targets = [(f"/monthly/{args.month}/{region['code']}", f"monthly-{args.month}-{region['code']}.pdf")
           for region in regions if not args.region or args.region == region["code"]]
if args.region and (args.legacy_only or args.guide_only):
    parser.error("--region cannot be combined with --legacy-only or --guide-only")
if args.legacy_only or args.guide_only:
    targets = []
if not args.region and not args.monthly_only and not args.guide_only:
    targets += [("/market/sample", "mapo-2026-11.pdf"), ("/weekly/2026-12-07", "weekly-2026-12-07.pdf")]
if not args.region and not args.monthly_only and not args.legacy_only:
    targets += [("/guide/sample", "guide-mapo-seongdong-2026-12.pdf")]
output = Path(args.output).resolve()
output.mkdir(parents=True, exist_ok=True)
base = "http://127.0.0.1:3064"
origin = "https://zipnote-alpha.vercel.app"
logging.getLogger("weasyprint").setLevel(logging.ERROR)
with tempfile.TemporaryFile(mode="w+") as log:
    server = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", "3064"], stdout=log, stderr=subprocess.STDOUT)
    try:
        for attempt in range(50):
            try:
                with urlopen(base + targets[0][0], timeout=30) as response:
                    if response.status == 200:
                        break
            except Exception:
                if server.poll() is not None:
                    log.seek(0)
                    raise RuntimeError(log.read())
                time.sleep(.3)
        else:
            raise RuntimeError("Next report server did not become ready")
        for route, filename in targets:
            with urlopen(base + route, timeout=60) as response:
                markup = response.read().decode("utf-8")
            if not re.search(r'class="[^"]*\b(?:report-chapter-head|guide-document)\b', markup):
                raise RuntimeError(f"Missing report content: {route}")
            # Keep asset URLs local for rendering; PDF annotations lead to the public service.
            markup = re.sub(r'(<a\b[^>]*\bhref=)([\"\'])(/[^\"\']*)\2',
                            lambda match: match[1] + match[2] + origin + match[3] + match[2], markup)
            target = output / filename
            # The website uses a small WOFF2 subset of Noto Serif. Re-subsetting an
            # already subset CFF font can lose glyph drawing in PDF renderers.
            # The local full Noto face has the same design and embeds correctly.
            print_fonts = CSS(string=':root { --serif: "Noto Serif CJK KR", serif !important; }')
            HTML(string=markup, base_url=base).write_pdf(target, stylesheets=[print_fonts], optimize_images=True, jpeg_quality=86, dpi=160, pdf_tags=True)
            with fitz.open(target) as document:
                if len(document) < 2 or "집노트" not in "".join(page.get_text() for page in document):
                    raise RuntimeError(f"PDF content check failed: {filename}")
                print(f"{filename}: {len(document)} pages, {target.stat().st_size} bytes", flush=True)
    finally:
        server.terminate()
        try:
            server.wait(timeout=10)
        except subprocess.TimeoutExpired:
            server.kill()
