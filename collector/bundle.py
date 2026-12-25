"""Build one self-contained HTML document for fast first paint and offline delivery."""
from base64 import b64encode
import json
from pathlib import Path
import re
from shutil import copyfile

DOCS = Path(__file__).resolve().parent.parent / "docs"


def bundle():
    def read(name):
        return (DOCS / name).read_text(encoding="utf-8")
    payload = json.dumps(json.loads(read("brief.json")), ensure_ascii=False,
                         allow_nan=False, separators=(",", ":")).replace("<", "\\u003c")
    logo = "data:image/svg+xml;base64," + b64encode((DOCS / "mark.svg").read_bytes()).decode()
    html = read("index.html").replace("./mark.svg", logo)
    scripts = []
    for name in ("art.js", "app.js"):
        scripts.append(read(name))
        html, count = re.subn(r'<script defer src="\./'+re.escape(name)+r'(?:\?v=\d+)?"></script>', "", html)
        if count != 1:
            raise ValueError(f"Missing script {name}")
    css = read("style.css")
    html, count = re.subn(r'<link rel="stylesheet" href="\./style\.css(?:\?v=\d+)?">',
                          lambda _: "<style>"+css+"</style>", html)
    js = "\n".join(scripts)
    if count != 1 or "</script" in js.lower() or "</style" in css.lower():
        raise ValueError("Cannot inline the page assets")
    return html.replace("</body>", '<script type="application/json" id="brief">'+payload+
                        "</script><script>"+js+"</script></body>")


if __name__ == "__main__":
    out = DOCS.parent / "public"
    out.mkdir(exist_ok=True)
    (out / "index.html").write_text(bundle(), encoding="utf-8")
    copyfile(DOCS / "brief.json", out / "brief.json")
