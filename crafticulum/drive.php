<?php
/*
 * Crafticulum: Google Drive, for looking at students' work (1.96). Super admins only, for now.
 *
 * One super admin connects their Google account once and chooses one folder. From then on every super admin can browse that
 * folder and what is inside it, open a file, and send it to Second Marker (1.97: one shared connection, not one each).
 * Students' work is read-only: nothing here can change, move or delete it. 1.98: marked work can be saved to Drive, into a
 * folder this app makes for itself ("Crafticulum marked work", then subject, level, unit, learner). Google's drive.file
 * permission means the app can only write to files and folders it created, so everything else in the Drive stays out of reach. Every request checks that the file or folder asked for really is inside the chosen folder.
 * The sign-in tokens are kept encrypted in data/_drive and never sent to a browser. Files are passed straight through
 * to the super admin who asked and are not kept on this server.
 */
declare(strict_types=1);
@ini_set('opcache.validate_timestamps', '1'); @ini_set('opcache.revalidate_freq', '0');   /* 2.01: always run the newest copy of each file after an update */
if (!is_file(__DIR__ . '/config.php')) { http_response_code(500); exit; }
require __DIR__ . '/config.php';
require __DIR__ . '/cc-auth-ffac1dd6cf.php';
ccSession();
$action = (string) ($_GET['a'] ?? '');
/* 1.99: full Drive access, so marked work can go back into the learner's own folder (Google only allows that with this one).
   This file still only ever reads, makes folders, uploads new files and copies: it never edits, moves or deletes anything,
   and every write is checked to be inside the chosen Student work folder or the app's own Crafticulum marked work folder. */
const DR_SCOPE = 'https://www.googleapis.com/auth/drive';
const DR_FULL = 'https://www.googleapis.com/auth/drive';
const DR_OUT = 'Crafticulum marked work';
const DR_FOLDER = 'application/vnd.google-apps.folder';
const DR_MAX = 40 * 1024 * 1024;
function drUrl(string $k): string { $d = ['AUTH' => 'https://accounts.google.com/o/oauth2/v2/auth', 'TOKEN' => 'https://oauth2.googleapis.com/token', 'API' => 'https://www.googleapis.com/drive/v3', 'REVOKE' => 'https://oauth2.googleapis.com/revoke', 'UPLOAD' => 'https://www.googleapis.com/upload/drive/v3']; $c = 'DRIVE_' . $k . '_URL'; return rtrim(defined($c) ? (string) constant($c) : $d[$k], '/'); }
function drDir(): string { $d = ccDataDir() . '/_drive'; if (!is_dir($d)) { @mkdir($d, 0700, true); @file_put_contents($d . '/.htaccess', "Require all denied\n"); } return $d; }
function drKey(): string { $f = drDir() . '/.key'; $k = (string) @file_get_contents($f); if (strlen($k) !== 32) { $k = random_bytes(32); @file_put_contents($f, $k, LOCK_EX); @chmod($f, 0600); } return $k; }
function drSeal(string $p): string { if ($p === '') return ''; $n = random_bytes(12); $tag = ''; $c = openssl_encrypt($p, 'aes-256-gcm', drKey(), OPENSSL_RAW_DATA, $n, $tag); return $c === false ? '' : 'v1:' . base64_encode($n . $tag . $c); }
function drOpen(string $s): string { if (strncmp($s, 'v1:', 3) !== 0) return ''; $b = base64_decode(substr($s, 3), true); if (!is_string($b) || strlen($b) < 29) return ''; $p = openssl_decrypt(substr($b, 28), 'aes-256-gcm', drKey(), OPENSSL_RAW_DATA, substr($b, 0, 12), substr($b, 12, 16)); return is_string($p) ? $p : ''; }
/* 1.97: one connection for the whole site, shared by its super admins. A connection made in 1.96 (one file per person) is adopted the first time */
function drFile(string $email = ''): string { return drDir() . '/shared.json'; }
function drAdopt(): void { $f = drFile(); if (is_file($f)) return; $best = null; foreach (glob(drDir() . '/*.json') ?: [] as $o) { $j = json_decode((string) @file_get_contents($o), true); if (is_array($j) && !empty($j['refresh']) && (!$best || (int) ($j['at'] ?? 0) > (int) ($best[1]['at'] ?? 0))) $best = [$o, $j]; }
    if ($best) { @file_put_contents($f, json_encode($best[1]), LOCK_EX); } foreach (glob(drDir() . '/*.json') ?: [] as $o) if ($o !== $f && $best) @unlink($o); }
function drLoad(string $email): array { drAdopt(); $j = json_decode((string) @file_get_contents(drFile($email)), true); return is_array($j) ? $j : []; }
function drSave(string $email, array $t): void { $t ? @file_put_contents(drFile($email), json_encode($t), LOCK_EX) : @unlink(drFile($email)); }
function drRedirect(): string { return ccHereUrl() . 'drive.php?a=cb'; }
function drHttp(string $method, string $url, ?array $form = null, string $bearer = '', ?array $json = null, ?array $raw = null): array {
    if (!function_exists('curl_init')) return ['ok' => false, 'code' => 0, 'data' => [], 'error' => 'This server cannot make outside requests.'];
    $ch = curl_init($url); $h = []; $o = [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 25, CURLOPT_CONNECTTIMEOUT => 10];
    if ($form !== null) { $o[CURLOPT_POSTFIELDS] = http_build_query($form); $h[] = 'Content-Type: application/x-www-form-urlencoded'; }
    if ($json !== null) { $o[CURLOPT_POSTFIELDS] = json_encode($json, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); $h[] = 'Content-Type: application/json; charset=UTF-8'; } if ($raw !== null) { $o[CURLOPT_POSTFIELDS] = $raw[1]; $h[] = 'Content-Type: ' . $raw[0]; $o[CURLOPT_TIMEOUT] = 110; } if ($bearer !== '') $h[] = 'Authorization: Bearer ' . $bearer;
    $o[CURLOPT_HTTPHEADER] = $h; curl_setopt_array($ch, $o); $res = curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch);
    $j = is_string($res) ? json_decode($res, true) : null; $ok = $code >= 200 && $code < 300;
    return ['ok' => $ok, 'code' => $code, 'data' => is_array($j) ? $j : [], 'error' => $ok ? '' : (string) ($j['error']['message'] ?? ($j['error_description'] ?? (is_string($j['error'] ?? null) ? $j['error'] : ($err ?: 'Google answered ' . $code . '.'))))];
}
/* an access token, refreshed when it has run out. '' means: connect again */
function drAccess(string $email): string {
    $t = drLoad($email); if (empty($t['refresh'])) return ''; if ((int) ($t['exp'] ?? 0) > time() + 60 && ($acc = drOpen((string) ($t['access'] ?? ''))) !== '') return $acc;
    $r = drHttp('POST', drUrl('TOKEN'), ['grant_type' => 'refresh_token', 'refresh_token' => drOpen((string) $t['refresh']), 'client_id' => ccGoogleId(), 'client_secret' => ccGoogleSecret()]);
    if (!$r['ok'] || empty($r['data']['access_token'])) { if (in_array($r['code'], [400, 401], true)) { unset($t['access'], $t['refresh'], $t['exp']); drSave($email, $t); } return ''; }
    $t['access'] = drSeal((string) $r['data']['access_token']); $t['exp'] = time() + (int) ($r['data']['expires_in'] ?? 3000); if (!empty($r['data']['refresh_token'])) $t['refresh'] = drSeal((string) $r['data']['refresh_token']); drSave($email, $t);
    return (string) $r['data']['access_token'];
}
function drId($v): string { $v = trim((string) $v); if (preg_match('#/folders/([A-Za-z0-9_-]{10,})#', $v, $m) || preg_match('#[?&]id=([A-Za-z0-9_-]{10,})#', $v, $m) || preg_match('#/d/([A-Za-z0-9_-]{10,})#', $v, $m)) return $m[1]; return preg_match('/^[A-Za-z0-9_-]{10,}$/', $v) ? $v : ''; }
function drMeta(string $tok, string $id): array { return drHttp('GET', drUrl('API') . '/files/' . rawurlencode($id) . '?' . http_build_query(['fields' => 'id,name,mimeType,size,modifiedTime,parents,webViewLink,trashed', 'supportsAllDrives' => 'true']), null, $tok); }
/* is this file or folder the chosen folder, or somewhere inside it? Walks up through its parents. Folders already checked are remembered for the session */
function drInside(string $tok, string $id, string $root, array $meta = null): bool {
    if ($id === $root) return true; $known = (array) ($GLOBALS['drKnown'] ?? []); if (isset($known[$id])) return true;
    $seen = []; $cur = $meta ?: (drMeta($tok, $id)['data'] ?? []);
    for ($i = 0; $i < 25; $i++) { $ps = (array) ($cur['parents'] ?? []); if (!$ps) return false; $p = (string) $ps[0]; if ($p === $root || isset($known[$p])) { foreach ($seen as $s) $known[$s] = 1; $GLOBALS['drKnown'] = $known; $GLOBALS['drKnownNew'] = array_merge((array) ($GLOBALS['drKnownNew'] ?? []), $seen); return true; }
        if (isset($seen[$p])) return false; $seen[$p] = $p; $r = drMeta($tok, $p); if (!$r['ok']) return false; $cur = $r['data']; }
    return false;
}
$page = function (string $title, string $text, bool $ok) { header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: no-store'); header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'");
    $h = fn($s) => htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    echo '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' . $h($title) . '</title><body style="font:17px/1.5 system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f5fb;color:#1F2330"><div style="max-width:440px;margin:16px;background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:28px"><h1 style="font-size:1.35rem;margin:0 0 8px;color:' . ($ok ? '#15803d' : '#b91c1c') . '">' . $h($title) . '</h1><p style="margin:0 0 18px">' . $h($text) . '</p><a href="' . $h(ccAppUrl(true)) . '" style="display:inline-block;background:#D4461E;color:#fff;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:600">Back to Crafticulum</a></div>'; exit; };
$me = ccMe(); $top = $me && ($me['role'] ?? '') === 'superadmin' && empty($me['demo']);

/* ---------- connecting: off to Google and back ---------- */
if ($action === 'start') {
    if (!$top) $page('Not available', 'Only a super admin can connect Google Drive.', false);
    if (ccGoogleId() === '' || ccGoogleSecret() === '') $page('Google isn\'t set up', 'Add the Google client ID and client secret in Admin, Site, then try again.', false);
    $state = bin2hex(random_bytes(16)); $_SESSION['dr_state'] = $state . '|' . time(); session_write_close();
    header('Location: ' . drUrl('AUTH') . '?' . http_build_query(['client_id' => ccGoogleId(), 'redirect_uri' => drRedirect(), 'response_type' => 'code', 'scope' => DR_SCOPE, 'state' => $state, 'access_type' => 'offline', 'prompt' => 'consent', 'login_hint' => (string) $me['email']]), true, 302); exit;
}
if ($action === 'cb') {
    $st = explode('|', (string) ($_SESSION['dr_state'] ?? '')); unset($_SESSION['dr_state']); session_write_close();
    if (!$top || count($st) !== 2 || !hash_equals($st[0], (string) ($_GET['state'] ?? '')) || time() - (int) $st[1] > 900) $page('That didn\'t work', 'The sign-in took too long or was started somewhere else. Go back and press Connect again.', false);
    if (!empty($_GET['error']) || empty($_GET['code'])) $page('Not connected', 'You said no, or Google wouldn\'t allow it. Nothing has changed.', false);
    $r = drHttp('POST', drUrl('TOKEN'), ['grant_type' => 'authorization_code', 'code' => (string) $_GET['code'], 'redirect_uri' => drRedirect(), 'client_id' => ccGoogleId(), 'client_secret' => ccGoogleSecret()]);
    if (!$r['ok'] || empty($r['data']['access_token'])) { ccErr('integration', 'Google Drive would not finish connecting. ' . $r['error']); $page('Not connected', 'Google didn\'t accept it: ' . $r['error'] . ' Check this address is listed as a redirect URI in Google Cloud: ' . drRedirect(), false); }
    if (empty($r['data']['refresh_token'])) $page('Not connected', 'Google didn\'t give lasting access. Remove Crafticulum at myaccount.google.com/permissions, then press Connect again.', false);
    $sc = isset($r['data']['scope']) ? preg_split('/\s+/', (string) $r['data']['scope']) : [DR_FULL]; $full = in_array(DR_FULL, $sc, true);
    if (!$full && !in_array('https://www.googleapis.com/auth/drive.readonly', $sc, true)) $page('Not connected', 'The box to let Crafticulum see your Drive files wasn\'t ticked. Press Connect again and tick it.', false);
    $t = drLoad($me['email']); $t['access'] = drSeal((string) $r['data']['access_token']); $t['refresh'] = drSeal((string) $r['data']['refresh_token']); $t['exp'] = time() + (int) ($r['data']['expires_in'] ?? 3000); $t['at'] = time(); $t['full'] = $full; $t['write'] = $full || in_array('https://www.googleapis.com/auth/drive.file', $sc, true); if (empty($t['write'])) unset($t['out']); $t['by'] = ['email' => (string) $me['email'], 'name' => (string) ($me['name'] ?? '')]; drSave($me['email'], $t);
    try { if (function_exists('ccSecEvent')) ccSecEvent((string) $me['email'], 'Google Drive connected for all super admins'); } catch (\Throwable $x) {}
    header('Location: ' . ccAppUrl(true) . '#drive', true, 302); exit;
}
$drRootNow = (string) ((drLoad('')['folder']['id'] ?? '')); $kn = (array) ($_SESSION['dr_known'] ?? []); $known = (($kn['root'] ?? '') === $drRootNow && $drRootNow !== '') ? (array) ($kn['ids'] ?? []) : []; $GLOBALS['drKnown'] = $known; $GLOBALS['drRootNow'] = $drRootNow; session_write_close();
function drRemember(): void { $n = (array) ($GLOBALS['drKnownNew'] ?? []); if (!$n) return; if (session_status() !== PHP_SESSION_ACTIVE) @session_start(); $r = (string) ($GLOBALS['drRootNow'] ?? ''); $kn = (array) ($_SESSION['dr_known'] ?? []); $k = (($kn['root'] ?? '') === $r) ? (array) ($kn['ids'] ?? []) : []; foreach ($n as $id) $k[$id] = 1; if (count($k) > 600) $k = array_slice($k, -400, null, true); $_SESSION['dr_known'] = ['root' => $r, 'ids' => $k]; session_write_close(); }

/* ---------- a file, passed straight through ---------- */
if ($action === 'file') {
    $fail = function (int $c, string $m) { http_response_code($c); header('Content-Type: text/plain; charset=utf-8'); header('Cache-Control: no-store'); echo $m; exit; };
    if (!$top) $fail(403, 'Only a super admin can open these files.');
    $t = drLoad($me['email']); $root = (string) ($t['folder']['id'] ?? ''); $id = drId($_GET['id'] ?? ''); if ($root === '' || $id === '') $fail(400, 'No folder has been chosen.');
    $tok = drAccess($me['email']); if ($tok === '') $fail(401, 'Google Drive needs connecting again.');
    $m = drMeta($tok, $id); if (!$m['ok']) $fail($m['code'] === 404 ? 404 : 502, 'Google couldn\'t find that file.'); $f = $m['data'];
    if (!empty($f['trashed']) || ($f['mimeType'] ?? '') === DR_FOLDER || !drInside($tok, $id, $root, $f)) $fail(403, 'That file isn\'t in your chosen folder.'); drRemember();
    $mt = (string) ($f['mimeType'] ?? ''); $as = (string) ($_GET['as'] ?? ''); $name = preg_replace('/[\x00-\x1f"\\\\\/]+/', ' ', (string) ($f['name'] ?? 'file')); $q = ['supportsAllDrives' => 'true'];
    if (strncmp($mt, 'application/vnd.google-apps.', 28) === 0) {
        $exp = ['pdf' => 'application/pdf', 'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']; $can = ['application/vnd.google-apps.document' => ['pdf', 'docx'], 'application/vnd.google-apps.presentation' => ['pdf'], 'application/vnd.google-apps.spreadsheet' => ['pdf'], 'application/vnd.google-apps.drawing' => ['pdf']];
        if (!isset($can[$mt])) $fail(415, 'That kind of Google file can\'t be opened here. Open it in Drive.'); if (!in_array($as, $can[$mt], true)) $as = 'pdf';
        $url = drUrl('API') . '/files/' . rawurlencode($id) . '/export?' . http_build_query(['mimeType' => $exp[$as]]); $type = $exp[$as]; if (!preg_match('/\.' . $as . '$/i', $name)) $name .= '.' . $as;
    } else { if ((int) ($f['size'] ?? 0) > DR_MAX) $fail(413, 'That file is over 40 MB. Open it in Drive.'); $url = drUrl('API') . '/files/' . rawurlencode($id) . '?' . http_build_query($q + ['alt' => 'media']); $type = $mt ?: 'application/octet-stream'; }
    $safe = ['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'text/plain', 'video/mp4', 'audio/mpeg']; $inline = in_array($type, $safe, true) && empty($_GET['dl']);
    @set_time_limit(120); $sent = false; $got = 0; $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $tok], CURLOPT_TIMEOUT => 110, CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_WRITEFUNCTION => function ($ch, $data) use (&$sent, &$got, $type, $name, $inline) { $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE); if ($code < 200 || $code >= 300) return -1; $got += strlen($data); if ($got > DR_MAX) return -1;
            if (!$sent) { $sent = true; header('Content-Type: ' . $type); header('X-Content-Type-Options: nosniff'); header('Cache-Control: private, no-store');
                header('Content-Disposition: ' . ($inline ? 'inline' : 'attachment') . '; filename="' . str_replace('"', '', $name) . '"; filename*=UTF-8\'\'' . rawurlencode($name)); }
            echo $data; flush(); return strlen($data); }]);
    curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    if (!$sent) $fail($code === 403 ? 403 : 502, $code === 403 ? 'Google wouldn\'t let that file be downloaded. Its owner may have turned downloads off.' : 'Google couldn\'t send that file (' . $code . ').');
    exit;
}

/* ---------- everything else answers in JSON ---------- */
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
function out(int $code, array $data): void { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
if (!$me) out(401, ['error' => 'login']); if (!$top) out(403, ['error' => 'noperm']);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['error' => 'post']);
$body = $action === 'save' ? [] : json_decode((string) file_get_contents('php://input', false, null, 0, 20000) ?: '{}', true); if (!is_array($body)) $body = [];
$email = (string) $me['email']; $t = drLoad($email);
$status = function () use ($email) { $t = drLoad($email); return ['ready' => ccGoogleId() !== '' && ccGoogleSecret() !== '', 'connected' => !empty($t['refresh']), 'folder' => isset($t['folder']['id']) ? ['id' => (string) $t['folder']['id'], 'name' => (string) ($t['folder']['name'] ?? '')] : null, 'redirect' => drRedirect(), 'since' => (int) ($t['at'] ?? 0), 'by' => !empty($t['refresh']) ? (string) (($t['by']['name'] ?? '') ?: ($t['by']['email'] ?? '')) : '', 'write' => !empty($t['refresh']) && !empty($t['write']), 'full' => !empty($t['refresh']) && !empty($t['full']), 'outName' => DR_OUT, 'mine' => !empty($t['refresh']) && strtolower((string) ($t['by']['email'] ?? $email)) === strtolower($email)]; };
if ($action === 'status') out(200, $status());
if ($action === 'off') { $rt = drOpen((string) ($t['refresh'] ?? '')); if ($rt !== '') drHttp('POST', drUrl('REVOKE'), ['token' => $rt]); drSave($email, []); try { if (function_exists('ccSecEvent')) ccSecEvent($email, 'Google Drive disconnected for all super admins'); } catch (\Throwable $x) {} out(200, $status()); }
$tok = drAccess($email); if ($tok === '') out(409, ['error' => 'connect', 'detail' => 'Google Drive needs connecting again.'] + $status());
if ($action === 'folder') {
    if (array_key_exists('clear', $body)) { $t = drLoad($email); unset($t['folder']); drSave($email, $t); out(200, $status()); }
    $id = drId($body['id'] ?? ''); if ($id === '') out(400, ['error' => 'link', 'detail' => 'That doesn\'t look like a Drive folder link. Open the folder in Drive and copy the address from the top of the browser.']);
    $m = drMeta($tok, $id); if (!$m['ok']) out(400, ['error' => 'find', 'detail' => $m['code'] === 404 ? 'Google couldn\'t find that folder with the account you connected. Check it\'s shared with that account.' : $m['error']]);
    if (($m['data']['mimeType'] ?? '') !== DR_FOLDER || !empty($m['data']['trashed'])) out(400, ['error' => 'kind', 'detail' => 'That link is a file, not a folder.']);
    $t = drLoad($email); $t['folder'] = ['id' => $id, 'name' => mb_substr((string) ($m['data']['name'] ?? 'Folder'), 0, 120)]; $t['folderBy'] = $email; drSave($email, $t); try { if (function_exists('ccSecEvent')) ccSecEvent($email, 'Student work folder changed'); } catch (\Throwable $x) {}
    if (session_status() !== PHP_SESSION_ACTIVE) @session_start(); unset($_SESSION['dr_known']); session_write_close(); out(200, $status());
}
/* ---------- 1.98: save one marked file into "Crafticulum marked work" / subject / level / unit / learner ---------- */
function drClean($v): string { $v = trim(preg_replace('/\s+/u', ' ', preg_replace('/[\x00-\x1f\x7f\/\\\\]+/u', ' ', (string) $v))); return mb_substr($v, 0, 100); }
function drQ(string $v): string { return str_replace(['\\', "'"], ['\\\\', "\\'"], $v); }
function drChild(string $tok, string $parent, string $name, bool $folder): array { $q = "name = '" . drQ($name) . "' and '" . $parent . "' in parents and trashed = false and mimeType " . ($folder ? '=' : '!=') . " '" . DR_FOLDER . "'";
    $r = drHttp('GET', drUrl('API') . '/files?' . http_build_query(['q' => $q, 'fields' => 'files(id,name,webViewLink)', 'pageSize' => '5', 'supportsAllDrives' => 'true', 'includeItemsFromAllDrives' => 'true']), null, $tok); return (array) (($r['data']['files'] ?? [])[0] ?? []); }
function drMkdir(string $tok, string $parent, string $name): array { $r = drHttp('POST', drUrl('API') . '/files?' . http_build_query(['fields' => 'id,name,webViewLink', 'supportsAllDrives' => 'true']), null, $tok, ['name' => $name, 'mimeType' => DR_FOLDER] + ($parent !== '' ? ['parents' => [$parent]] : [])); return $r['ok'] ? $r['data'] : ['error' => $r['error']]; }
function drDated(string $name): string { $d = (new DateTime('now', new DateTimeZone(@date_default_timezone_get() ?: 'UTC')))->format('j M Y H.i.s'); return preg_match('/\.[A-Za-z0-9]{1,5}$/', $name) ? preg_replace('/(\.[A-Za-z0-9]{1,5})$/', ' (' . $d . ')$1', $name) : $name . ' (' . $d . ')'; }
/* 1.99: the "Marked" folder beside a learner's original file. The original must still be inside the chosen Student work folder */
function drMarkedName($sid): string { $sid = substr(preg_replace('/[^A-Za-z0-9_-]+/', '', (string) $sid), 0, 30); return $sid !== '' ? 'Marked (' . $sid . ')' : 'Marked'; }  /* 1.100: the learner's ID in the folder name */
function drMarked(string $tok, array $t, string $from, string $sid = ''): array { $mn = drMarkedName($sid);
    $root = (string) ($t['folder']['id'] ?? ''); if ($root === '') out(409, ['error' => 'folder', 'detail' => 'Choose the Student work folder first.']);
    $m = drMeta($tok, $from); if (!$m['ok'] || !empty($m['data']['trashed']) || ($m['data']['mimeType'] ?? '') === DR_FOLDER || !drInside($tok, $from, $root, $m['data'])) out(403, ['error' => 'outside', 'detail' => 'The original file isn\'t in the Student work folder any more, so there\'s nowhere to save it back to.']);
    $par = (string) (($m['data']['parents'] ?? [])[0] ?? ''); if ($par === '') out(403, ['error' => 'outside', 'detail' => 'Google didn\'t say which folder the original is in.']);
    $pn = $par === $root ? (string) ($t['folder']['name'] ?? 'Folder') : (string) ((drMeta($tok, $par)['data']['name'] ?? '') ?: 'Folder');
    $c = drChild($tok, $par, $mn, true); if (empty($c['id'])) { $c = drMkdir($tok, $par, $mn); if (empty($c['id'])) out(502, ['error' => 'google', 'detail' => 'Google wouldn\'t make the Marked folder. ' . ($c['error'] ?? '')]); }
    return [(string) $c['id'], [$pn, $mn], $m['data']];
}
$drNeedFull = fn() => out(409, ['error' => 'full', 'detail' => 'To save back into the learner\'s folder, Crafticulum needs full access to the connected Drive. Connect again and allow it.'] + $status());
if ($action === 'copy') {
    if (empty($t['full'])) $drNeedFull(); [$cur, $shown, $orig] = drMarked($tok, $t, drId($body['from'] ?? ''), (string) ($body['sid'] ?? ''));
    $name = drClean($orig['name'] ?? 'Original') ?: 'Original'; if (!empty(drChild($tok, $cur, $name, false)['id'])) $name = drDated($name);
    $r = drHttp('POST', drUrl('API') . '/files/' . rawurlencode((string) $orig['id']) . '/copy?' . http_build_query(['fields' => 'id,name,webViewLink', 'supportsAllDrives' => 'true']), null, $tok, ['name' => $name, 'parents' => [$cur]]);
    if (!$r['ok'] || empty($r['data']['id'])) out(502, ['error' => 'google', 'detail' => 'Google wouldn\'t copy the original. ' . $r['error']]);
    out(200, ['ok' => true, 'name' => (string) ($r['data']['name'] ?? $name), 'folder' => 'https://drive.google.com/drive/folders/' . $cur, 'path' => $shown]);
}
if ($action === 'save') {
    if (empty($t['write'])) out(409, ['error' => 'write', 'detail' => 'Google Drive is connected for looking only. Connect it again and allow Crafticulum to save files.'] + $status());
    $from = drId($_POST['from'] ?? ''); if ($from !== '' && empty($t['full'])) $drNeedFull();
    $parts = array_values(array_filter(array_map('drClean', (array) json_decode((string) ($_POST['path'] ?? '[]'), true)), fn($x) => $x !== '' && !preg_match('/^[.\s]+$/', $x))); if ($from === '' && (count($parts) < 1 || count($parts) > 6)) out(400, ['error' => 'path', 'detail' => 'The folder for this work couldn\'t be worked out. Check the unit and learner are filled in.']);
    $f = $_FILES['file'] ?? null; if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK || !is_uploaded_file((string) $f['tmp_name'])) out(400, ['error' => 'file', 'detail' => 'The file didn\'t arrive. It may be too big for this server.']);
    if ((int) $f['size'] > DR_MAX) out(413, ['error' => 'big', 'detail' => 'That file is over 40 MB.']); $name = drClean($_POST['name'] ?? $f['name']); if ($name === '' || !preg_match('/\.(pdf|docx)$/i', $name)) out(400, ['error' => 'kind', 'detail' => 'Only PDF and Word files can be saved.']);
    $type = preg_match('/\.pdf$/i', $name) ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    /* the app's own top folder: the one it made before if that's still there, otherwise a new one */
    if ($from !== '') { [$cur, $shown] = drMarked($tok, $t, $from, (string) ($_POST['sid'] ?? '')); } else {
    $top = (string) ($t['out'] ?? ''); if ($top !== '') { $m = drMeta($tok, $top); if (!$m['ok'] || !empty($m['data']['trashed']) || ($m['data']['mimeType'] ?? '') !== DR_FOLDER) $top = ''; }
    if ($top === '') { $n = drMkdir($tok, '', DR_OUT); if (empty($n['id'])) out(502, ['error' => 'google', 'detail' => 'Google wouldn\'t make the folder. ' . ($n['error'] ?? '')]); $top = (string) $n['id']; $t2 = drLoad($email); $t2['out'] = $top; drSave($email, $t2); }
    $cur = $top; foreach ($parts as $p) { $c = drChild($tok, $cur, $p, true); if (empty($c['id'])) { $c = drMkdir($tok, $cur, $p); if (empty($c['id'])) out(502, ['error' => 'google', 'detail' => 'Google wouldn\'t make the folder "' . $p . '". ' . ($c['error'] ?? '')]); } $cur = (string) $c['id']; }
    $shown = array_merge([DR_OUT], $parts); }
    /* never write over an earlier copy: a second save of the same name gets the date and time */
    if (!empty(drChild($tok, $cur, $name, false)['id'])) { $tz = new DateTimeZone(@date_default_timezone_get() ?: 'UTC'); $name = preg_replace('/(\.[A-Za-z]+)$/', ' (' . (new DateTime('now', $tz))->format('j M Y H.i.s') . ')$1', $name); }
    $bnd = 'cc' . bin2hex(random_bytes(12)); $body = "--$bnd\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" . json_encode(['name' => $name, 'parents' => [$cur]], JSON_UNESCAPED_UNICODE) . "\r\n--$bnd\r\nContent-Type: $type\r\n\r\n" . file_get_contents((string) $f['tmp_name']) . "\r\n--$bnd--";
    $r = drHttp('POST', drUrl('UPLOAD') . '/files?' . http_build_query(['uploadType' => 'multipart', 'fields' => 'id,name,webViewLink', 'supportsAllDrives' => 'true']), null, $tok, null, ['multipart/related; boundary=' . $bnd, $body]);
    if (!$r['ok'] || empty($r['data']['id'])) out(502, ['error' => 'google', 'detail' => 'Google wouldn\'t take the file. ' . $r['error']]);
    out(200, ['ok' => true, 'name' => (string) ($r['data']['name'] ?? $name), 'link' => (string) ($r['data']['webViewLink'] ?? ''), 'folder' => 'https://drive.google.com/drive/folders/' . $cur, 'path' => $shown]);
}
$root = (string) ($t['folder']['id'] ?? ''); if ($root === '') out(409, ['error' => 'folder', 'detail' => 'Choose a folder first.'] + $status());
if ($action === 'list') {
    $id = drId($body['id'] ?? '') ?: $root; $crumbs = [];
    if ($id !== $root) { $m = drMeta($tok, $id); if (!$m['ok'] || ($m['data']['mimeType'] ?? '') !== DR_FOLDER || !drInside($tok, $id, $root, $m['data'])) out(403, ['error' => 'outside', 'detail' => 'That folder isn\'t inside your chosen folder.']); $GLOBALS['drKnownNew'][] = $id; drRemember(); $name = (string) ($m['data']['name'] ?? ''); $up = (string) (($m['data']['parents'] ?? [])[0] ?? $root); }
    else { $name = (string) ($t['folder']['name'] ?? ''); $up = ''; }
    $q = ['q' => "'" . $id . "' in parents and trashed = false", 'fields' => 'nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink)', 'orderBy' => 'folder,name_natural', 'pageSize' => '200', 'supportsAllDrives' => 'true', 'includeItemsFromAllDrives' => 'true'];
    $search = trim(mb_substr((string) ($body['q'] ?? ''), 0, 80)); if ($search !== '') $q['q'] .= " and name contains '" . str_replace(['\\', "'"], ['\\\\', "\\'"], $search) . "'";
    $pt = (string) ($body['page'] ?? ''); if ($pt !== '' && preg_match('/^[\w~.=+\/-]{1,2000}$/', $pt)) $q['pageToken'] = $pt;
    $r = drHttp('GET', drUrl('API') . '/files?' . http_build_query($q), null, $tok); if (!$r['ok']) out(502, ['error' => 'google', 'detail' => $r['error']]);
    $files = []; foreach ((array) ($r['data']['files'] ?? []) as $f) { $mt = (string) ($f['mimeType'] ?? ''); $files[] = ['id' => (string) $f['id'], 'name' => (string) ($f['name'] ?? ''), 'folder' => $mt === DR_FOLDER, 'type' => $mt, 'size' => (int) ($f['size'] ?? 0), 'at' => (string) ($f['modifiedTime'] ?? ''), 'link' => (string) ($f['webViewLink'] ?? '')]; }
    out(200, ['id' => $id, 'name' => $name, 'root' => $id === $root, 'up' => $id === $root ? '' : $up, 'files' => $files, 'next' => (string) ($r['data']['nextPageToken'] ?? '')]);
}
/* 3.08: find files by name in a folder and every folder inside it. Google can't ask for "anywhere under this folder", so it asks for the name
   across what the connection can see and keeps the ones whose parents lead back to the folder. Folder details are looked up once each. */
if ($action === 'search') {
    $under = drId($body['id'] ?? '') ?: $root;
    if ($under !== $root) { $m = drMeta($tok, $under); if (!$m['ok'] || ($m['data']['mimeType'] ?? '') !== DR_FOLDER || !drInside($tok, $under, $root, $m['data'])) out(403, ['error' => 'outside', 'detail' => 'That folder isn\'t inside your chosen folder.']); }
    $search = trim(mb_substr((string) ($body['q'] ?? ''), 0, 80)); if (mb_strlen($search) < 2) out(200, ['files' => [], 'more' => false]);
    $q = ['q' => "name contains '" . drQ($search) . "' and trashed = false", 'fields' => 'files(id,name,mimeType,size,modifiedTime,webViewLink,parents)', 'orderBy' => 'modifiedTime desc', 'pageSize' => '100', 'supportsAllDrives' => 'true', 'includeItemsFromAllDrives' => 'true'];
    $r = drHttp('GET', drUrl('API') . '/files?' . http_build_query($q), null, $tok); if (!$r['ok']) out(502, ['error' => 'google', 'detail' => $r['error']]);
    $raw = (array) ($r['data']['files'] ?? []); $dirs = []; $looked = 0; $files = [];
    foreach ($raw as $f) { if (count($files) >= 40) break; $id = (string) ($f['id'] ?? ''); if ($id === '' || $id === $under) continue;
        $trail = []; $cur = (string) (((array) ($f['parents'] ?? []))[0] ?? ''); $ok = false;
        for ($i = 0; $i < 12 && $cur !== ''; $i++) { if ($cur === $under) { $ok = true; break; }
            if (!array_key_exists($cur, $dirs)) { if ($looked >= 150) break; $looked++; $m = drMeta($tok, $cur); $dirs[$cur] = $m['ok'] ? ['name' => (string) ($m['data']['name'] ?? ''), 'up' => (string) (((array) ($m['data']['parents'] ?? []))[0] ?? '')] : null; }
            if (!$dirs[$cur]) break; array_unshift($trail, ['id' => $cur, 'name' => $dirs[$cur]['name']]); $cur = $dirs[$cur]['up']; }
        if (!$ok) continue; $mt = (string) ($f['mimeType'] ?? '');
        $files[] = ['id' => $id, 'name' => (string) ($f['name'] ?? ''), 'folder' => $mt === DR_FOLDER, 'type' => $mt, 'size' => (int) ($f['size'] ?? 0), 'at' => (string) ($f['modifiedTime'] ?? ''), 'link' => (string) ($f['webViewLink'] ?? ''), 'where' => implode(' / ', array_map(function ($t) { return $t['name']; }, $trail)), 'trail' => $trail]; }
    out(200, ['files' => $files, 'more' => count($raw) >= 100]);
}
out(404, ['error' => 'unknown']);
