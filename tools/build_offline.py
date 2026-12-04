"""Package the game as a single HTML file that opens directly from disk."""
import base64
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
GAME = ROOT / "game"
IMPORT = re.compile(r"(^\s*import\s+(?:[^\n]*?\s+from\s+)?['\"])(\.[^'\"]+)(['\"])", re.MULTILINE)


def data_uri(content, mime):
    encoded = base64.b64encode(content).decode("ascii")
    return f"data:{mime};base64,{encoded}"


def rewrite_import(path, match):
    module = (path.parent / match[2]).resolve().relative_to(GAME / "src")
    return match[1] + "@rose/" + module.as_posix() + match[3]


def main():
    modules = {"three": data_uri((GAME / "vendor/three.module.js").read_bytes(), "text/javascript")}
    for path in sorted((GAME / "src").rglob("*.js")):
        content = IMPORT.sub(lambda match: rewrite_import(path, match), path.read_text(encoding="utf-8"))
        name = "@rose/" + path.relative_to(GAME / "src").as_posix()
        modules[name] = data_uri(content.encode("utf-8"), "text/javascript")
    html = (GAME / "index.html").read_text(encoding="utf-8")
    css = (GAME / "style.css").read_text(encoding="utf-8")
    css = css.replace("./paper.svg", data_uri((GAME / "paper.svg").read_bytes(), "image/svg+xml"))
    html = html.replace('<link rel="stylesheet" href="./style.css">', f"<style>\n{css}</style>")
    html = re.sub(r'<script type="importmap">.*?</script>',
                  '<script type="importmap">' + json.dumps({"imports": modules}) + '</script>', html)
    html = html.replace('<script type="module" src="./src/main.js"></script>',
                        '<script type="module">import "@rose/main.js";</script>')
    license_text = (GAME / "vendor/LICENSE").read_text(encoding="utf-8")
    output = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "试玩.html"
    output.write_text(f"<!--\n{license_text}\n-->\n{html}", encoding="utf-8")


if __name__ == "__main__":
    main()
