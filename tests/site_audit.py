from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import json
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
origin = "https://chariotfinancialservices.com"
errors = []
class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.h1 = 0
        self.canonical = []
        self.links = []
        self.nav = []
        self.in_header = False
        self.json = False
        self.data = ""
        self.noindex = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "h1": self.h1 += 1
        if tag == "header" and "cf-header" in a.get("class", "").split(): self.in_header = True
        if tag == "link" and a.get("rel") == "canonical": self.canonical.append(a.get("href"))
        if tag == "meta" and a.get("name") == "robots" and "noindex" in a.get("content", ""): self.noindex = True
        for key in ("href", "src"):
            if a.get(key): self.links.append(a[key])
        if self.in_header and tag == "a": self.nav.append(a.get("href"))
        if tag == "script" and a.get("type") == "application/ld+json": self.json = True; self.data = ""
    def handle_data(self, data):
        if self.json: self.data += data
    def handle_endtag(self, tag):
        if tag == "header": self.in_header = False
        if tag == "script" and self.json:
            try: json.loads(self.data)
            except ValueError as e: errors.append(str(e))
            self.json = False

pages = sorted(root.rglob("index.html"))
expected = set()
reference = None
for path in pages:
    p = Page()
    p.feed(path.read_text(encoding="utf-8"))
    rel = path.relative_to(root).as_posix().removesuffix("index.html")
    url = origin + "/" + rel
    if p.h1 != 1: errors.append(f"{rel}: expected one H1")
    if p.canonical != [url]: errors.append(f"{rel}: canonical mismatch")
    if not p.noindex: expected.add(url)
    if reference is None: reference = p.nav
    if not p.nav or p.nav != reference: errors.append(f"{rel}: inconsistent header navigation")
    for link in p.links:
        u = urlsplit(link)
        if link.startswith("/") and not link.startswith("//") or u.netloc == urlsplit(origin).netloc:
            target = root / unquote(u.path).lstrip("/")
            if not target.exists() or target.is_dir() and not (target / "index.html").exists():
                errors.append(f"{rel}: missing destination {link}")
actual = [x.text for x in ET.parse(root / "sitemap.xml").findall("{*}url/{*}loc")]
if set(actual) != expected or len(actual) != len(set(actual)): errors.append("Sitemap differs from indexable pages or contains duplicates")
if errors: raise SystemExit("\n".join(errors))
print(f"Passed source checks for {len(pages)} pages and {len(actual)} sitemap URLs")
