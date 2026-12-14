"""Build a separate PHP staging archive and a standalone, fictional-data demo."""
from pathlib import Path
import argparse, base64, json, re, zipfile, hashlib

here = Path(__file__).resolve().parent
source = here.parent / "crafticulum"
parser = argparse.ArgumentParser()
parser.add_argument("output", type=Path)
output = parser.parse_args().output.resolve()
if output == source or source in output.parents:
    raise SystemExit("Build outside the application directory")
output.mkdir(parents=True, exist_ok=True)
files = {}
for item in sorted(source.rglob("*")):
    rel = item.relative_to(source)
    if item.is_symlink() or rel.name in {"config.php", ".env"} or "data" in rel.parts:
        raise SystemExit(f"Unexpected local file or directory {rel}")
    if item.is_file():
        files[rel.as_posix()] = item.read_bytes()

digest = hashlib.sha256()
for name, data in files.items():
    digest.update(name.encode() + b"\0" + hashlib.sha256(data).digest())
tag = "300p1-" + digest.hexdigest()[:10]
for path in list(files):
    if path.startswith("app/") and path.endswith((".html", ".js")):
        files[path] = re.sub(rb'(\.(?:css|js)\?v=)300\b',lambda m:m[1]+tag.encode(),files[path])
files["sw.js"] = files["sw.js"].replace(b"cc-shell-v300", ("cc-shell-"+tag).encode())
# The preview copy retains the numeric baseline from its source package.
meta = json.loads(files["version.json"])
meta.update(preview="3.0 preview 1",build=tag)
files["version.json"] = (json.dumps(meta) + "\n").encode()
archive = output / "Crafticulum-3.0-preview-php.zip"
with zipfile.ZipFile(archive,"w") as package:
    for name,data in files.items():
        info = zipfile.ZipInfo(name,(2026,12,14,0,0,0))
        info.external_attr = 0o100644 << 16
        package.writestr(info,data,compress_type=zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(archive) as package:
    assert package.testzip() is None and set(package.namelist()) == set(files)
    assert all(package.read(key)==value for key,value in files.items())
print(f"Verified {len(files)} entries in {archive.name}, build {tag}")

# Reuse the teacher application's real modules. This demo has no server or sign-in.
imports = {}
for path,data in files.items():
    if not path.startswith("app/js/") or not path.endswith(".js"):
        continue
    js = data.decode()
    js = re.sub(r"""(["'])\./([\w.-]+\.js)(?:\?v=[\w.-]+)?\1""", r'\1cc/\2\1',js)
    if path.endswith("/main.js"):
        js = js.split('if("serviceWorker" in navigator)')[0]
        js = js.replace('<img src="../assets/nll-logo.svg?v=2" width="126" height="20" alt="Next Level Labs">','Next Level Labs')
    js = re.sub(r'\b(?:localStorage|sessionStorage)\.', 'window.previewStore.', js)
    if path.endswith("/core.js"):
        js = js.replace("cc_queue_v2:", "demo_queue_v2:").replace("cc_queue_v1", "demo_queue_v1")
        js = js.replace("!navigator.onLine", "false")
    imports["cc/"+Path(path).name] = "data:text/javascript;base64,"+base64.b64encode(js.encode()).decode()
html = files["app/index.html"].decode()
html = re.sub(r'<link\b[^>]*>', '',html)
html = re.sub(r'<script type="module".*?</script>', '',html)
policy = """<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'">"""
html = html.replace('<head>', '<head>\n'+policy)
style = files["app/next.css"].decode()
html = html.replace('</head>', '<style>'+style+"""
#demoNote{font:600 13px/1.5 var(--font);color:var(--ink);padding:10px 14px;margin:14px 16px;background:var(--chip);border-radius:9px}
</style></head>""")
html = html.replace('<main id="main"', '<div id="demoNote">Crafticulum 3.0 preview · Fictional records only. Changes reset on reload. Online services are unavailable.</div><main id="main"')
html = html.replace('</body>', '<script type="importmap">'+json.dumps({"imports":imports})+'</script>\n<script>'+
    (here/"sample.js").read_text(encoding="utf-8")+'</script>\n<script type="module">import "cc/main.js";</script>\n</body>')
(output / "Crafticulum-3.0-preview.html").write_text(html,encoding="utf-8")
