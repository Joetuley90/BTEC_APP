#!/usr/bin/env bash
# Checks a Crafticulum release before the live site is told to fetch it. Run by .github/workflows/deploy.yml.
# Nothing here needs a password or a key. It fails (and stops the deploy) if anything below isn't right.
set -euo pipefail
cd "$(dirname "$0")/.."
R=crafticulum; fail(){ echo "::error::$*"; exit 1; }
echo "1. No settings file in the release"
[ ! -e "$R/config.php" ] || fail "config.php is in the crafticulum folder"
unzip -l crafticulum-release.zip | grep -qE ' config\.php$' && fail "config.php is in the zip" || true
echo "2. The zip and the folder hold the same files"
diff <(unzip -Z1 crafticulum-release.zip | grep -v '/$' | sort) <(cd "$R" && find . -type f | sed 's#^\./##' | sort) || fail "the zip and the folder don't match"
echo "3. Every PHP file is valid, and everything it needs is there"
for f in $(find "$R" -name '*.php'); do php -l "$f" >/dev/null || fail "$f has a PHP error"; done
missing=""; for f in "$R"/*.php; do for need in $( { grep -oE "require(_once)?[ (]*__DIR__ *\. *'/[^']+'" "$f" || true; } | sed -E "s/.*'\/([^']+)'/\1/"); do [ "$need" = config.php ] || [ -e "$R/$need" ] || missing="$missing $(basename "$f") needs $need;"; done; done
[ -z "$missing" ] || fail "missing files:$missing"
echo "4. Every script is valid JavaScript"
for f in $(find "$R" -name '*.js' -not -path '*/assets/*'); do node --check "$f" 2>/dev/null || node -e "new Function(require('fs').readFileSync('$f','utf8'))" || fail "$f has a JavaScript error"; done
echo "5. The app page points at its code, and the code is there"
src=$( { grep -oE 'src="app\.js\?v=[0-9a-f]+"' "$R/app.html" || true; } | head -1 | sed -E 's/src="([^?]+).*/\1/')
[ -n "$src" ] && [ -s "$R/$src" ] || fail "app.html doesn't point at app.js, or app.js is missing"
grep -q "app.js?v=" "$R/sw.js" || fail "sw.js doesn't keep app.js for offline use"
echo "6. The version file is right"
php -r '$j=json_decode(file_get_contents("crafticulum/version.json"),true); if(!is_array($j)||!is_int($j["v"]??null)||empty($j["date"])) exit(1);' || fail "version.json isn't right"
echo "7. No real college named"
! grep -rliE 'mid ?kent|maidstone|medway' "$R" --include=*.html --include=*.js --include=*.php --include=*.txt --include=*.json || fail "a real college is named in the release"
echo "8. The site starts and answers"
tmp=$(mktemp -d); cp -r "$R"/. "$tmp/"; cp "$tmp/config.example.php" "$tmp/config.php"; mkdir -p "$tmp/data"
php -S 127.0.0.1:8123 -t "$tmp" >/tmp/php.log 2>&1 </dev/null & PHPPID=$!; trap 'kill $PHPPID 2>/dev/null || true' EXIT; sleep 1.5
for u in "" "app.html" "terms.html" "accessibility.html" "$src"; do c=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:8123/$u"); [ "$c" = 200 ] || fail "/$u answered $c"; done
h=$(curl -s "http://127.0.0.1:8123/auth.php?a=health"); echo "$h" | php -r 'exit(is_array(json_decode(stream_get_contents(STDIN),true))?0:1);' || fail "the health check didn't answer: $h"
echo "9. Offline saves and class list imports"
node --test .github/regression.test.mjs
echo "10. Workspace, data and module tests"
node --experimental-vm-modules --test .github/preview.test.mjs
echo "11. Build and verify the isolated preview"
python3 - <<'PY'
import json, zipfile, pathlib
root = pathlib.Path("crafticulum")
version = json.loads((root/"version.json").read_bytes())["v"]
archive = pathlib.Path("crafticulum-release.zip")
tagged = pathlib.Path(f"crafticulum-v{version//100}.{version%100:02d}.zip")
assert archive.read_bytes() == tagged.read_bytes(), "The two release archives differ"
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    for name in z.namelist():
        actual = (root/name).read_bytes()
        packaged = z.read(name)
        if b'\x00' not in actual:
            actual, packaged = (v.replace(b'\r\n', b'\n') for v in (actual, packaged))
        assert actual == packaged, f"Package mismatch in {name}"
    print("Release archives match source", version, len(z.namelist()), "files")
PY
out=$(mktemp -d)
python3 .github/preview.py "$out"
# Keep the preview fixture outside the deployable application.
python3 - "$out" "$tmp" <<'PY'
from pathlib import Path
import sys
page=(Path(sys.argv[1])/'Crafticulum-3.0-preview.html').read_text()
script=Path('.github/journeys.js').read_text()
(Path(sys.argv[2])/'preview.html').write_text(page.replace('</body>', '<script>'+script+'</script></body>'))
app=Path(sys.argv[2])/'app'
source=(app/'index.html').read_text()
sample=Path('.github/sample.js').read_text()
source='\n'.join(line for line in source.splitlines() if 'fonts.googleapis.com' not in line)
source=source.replace('<body>', '<body><script>'+sample+'</script>')
(app/'journey.html').write_text(source.replace('</body>', '<script>'+script+'</script></body>'))
PY
for width in 1440 390 1280; do
  target=app/journey.html
  if [ "$width" = 1280 ]; then target=preview.html; fi
  echo "Teacher journey, $target, ${width}px"
  google-chrome --headless --disable-gpu --user-data-dir="$out/chrome-$width" --window-size="$width,900" \
    --virtual-time-budget=18000 --dump-dom "http://127.0.0.1:8123/$target" > "$out/$width.html" 2>"$out/$width.log" || { tail -c 500 "$out/$width.log"; fail "Chrome did not start"; }
  grep -Eo '<body[^>]*>' "$out/$width.html" | head -c 500 || true
  grep -q '<body[^>]*data-result="passed"' "$out/$width.html" || fail "Teacher journey failed at ${width}px"
done
echo "All checks passed."

