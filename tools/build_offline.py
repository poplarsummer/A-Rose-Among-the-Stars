"""Package the game as a single HTML file that opens directly from disk."""
import base64
import json
import mimetypes
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
GAME = ROOT / "game"
IMPORT = re.compile(r"(^\s*import\s+(?:[^\n]*?\s+from\s+)?['\"])(\.[^'\"]+)(['\"])", re.MULTILINE)
STYLE_LINK = re.compile(r'<link\s+rel="stylesheet"\s+href="([^"]+)"\s*/?>')
STYLE_URL = re.compile(r"url\(\s*(?P<quote>['\"]?)(?P<url>[^)'\"]+)(?P=quote)\s*\)")


def data_uri(content, mime):
    encoded = base64.b64encode(content).decode("ascii")
    return f"data:{mime};base64,{encoded}"


def rewrite_import(path, match):
    module = (path.parent / match[2]).resolve().relative_to(GAME / "src")
    return match[1] + "@rose/" + module.as_posix() + match[3]


def local_asset(directory, url):
    parsed = urlsplit(url)
    if parsed.scheme or parsed.netloc or parsed.path.startswith("/"):
        raise ValueError(f"Use a relative asset path: {url}")
    path = (directory / unquote(parsed.path)).resolve()
    path.relative_to(GAME)
    return path, parsed.fragment


def inline_stylesheet(match):
    stylesheet, _ = local_asset(GAME, match[1])

    def inline_url(asset_match):
        url = asset_match["url"].strip()
        if url.startswith(("data:", "#")):
            return asset_match[0]
        path, fragment = local_asset(stylesheet.parent, url)
        mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        uri = data_uri(path.read_bytes(), mime)
        if fragment:
            uri += "#" + fragment
        return f'url("{uri}")'

    css = STYLE_URL.sub(inline_url, stylesheet.read_text(encoding="utf-8"))
    return f"<style>\n{css}</style>"


def main():
    modules = {"three": data_uri((GAME / "vendor/three.module.js").read_bytes(), "text/javascript")}
    for path in sorted((GAME / "src").rglob("*.js")):
        content = IMPORT.sub(lambda match: rewrite_import(path, match), path.read_text(encoding="utf-8"))
        name = "@rose/" + path.relative_to(GAME / "src").as_posix()
        modules[name] = data_uri(content.encode("utf-8"), "text/javascript")
    html = (GAME / "index.html").read_text(encoding="utf-8")
    html = STYLE_LINK.sub(inline_stylesheet, html)
    html = re.sub(r'<script type="importmap">.*?</script>',
                  lambda _: '<script type="importmap">' + json.dumps({"imports": modules}) + '</script>', html)
    html = html.replace('<script type="module" src="./src/main.js"></script>',
                        '<script type="module">import "@rose/main.js";</script>')
    license_text = (GAME / "vendor/LICENSE").read_text(encoding="utf-8")
    output = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "试玩.html"
    output.write_text(f"<!--\n{license_text}\n-->\n{html}", encoding="utf-8")


if __name__ == "__main__":
    main()
