<?php
/*
 * 1.83: security. Passkeys (WebAuthn), the places someone is signed in, their recent security activity, the institution's
 * security rules (two-step required, signing out after a time without use), and the headers every page and answer carries.
 *
 * Passkeys are checked here on the server with PHP's own OpenSSL: the browser and the person's device (Face ID, a fingerprint,
 * Windows Hello, a security key or a phone) do the signing, and only the public half of each key is kept. Nothing goes to an
 * outside service.
 */
declare(strict_types=1);

/* ---------- headers: no framing by other sites, no guessing file types, no leaking addresses, HTTPS remembered ---------- */
function ccSecHeaders(): void { if (headers_sent()) return;
    header('X-Content-Type-Options: nosniff'); header('X-Frame-Options: SAMEORIGIN'); header("Content-Security-Policy: frame-ancestors 'self'; base-uri 'self'; object-src 'none'");
    header('Referrer-Policy: strict-origin-when-cross-origin'); header('Permissions-Policy: geolocation=(), payment=(), usb=(), camera=(self), microphone=(self)'); header('Cross-Origin-Opener-Policy: same-origin-allow-popups');
    if (ccHttps()) header('Strict-Transport-Security: max-age=15552000'); }
/* a change sent from another website is refused: a browser always says where a request came from, and it has to be this site */
function ccSameOrigin(): bool { if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') return true; $o = (string) ($_SERVER['HTTP_ORIGIN'] ?? ''); if ($o === '' || $o === 'null') { $r = (string) ($_SERVER['HTTP_REFERER'] ?? ''); if ($r === '') return true; $o = $r; }
    /* 1.88: the site's own names, however the host reports them: the address in the browser, a proxy's forwarded name, the server's name and the site's
       set address, with or without www. A host behind a proxy or a CDN can report its name differently, and that turned every sign-in away. */
    $bare = fn($h) => preg_replace('/^www\./', '', preg_replace('/:\d+$/', '', strtolower(trim((string) $h))));
    $oh = $bare(parse_url($o, PHP_URL_HOST) ?? ''); if ($oh === '') return false;
    $names = [$_SERVER['HTTP_HOST'] ?? '', explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_HOST'] ?? ''))[0], $_SERVER['SERVER_NAME'] ?? ''];
    try { if (function_exists('ccAppUrl')) $names[] = parse_url(ccAppUrl(false), PHP_URL_HOST) ?? ''; } catch (Throwable $e) {}
    foreach ($names as $n) if ($bare($n) !== '' && $bare($n) === $oh) return true;
    error_log('Crafticulum: refused a change from ' . $oh . ' (this site is ' . $bare($_SERVER['HTTP_HOST'] ?? '') . ')'); return false; }

/* ---------- the person's own security record: where they're signed in, their devices, what happened ---------- */
function ccSecFile(string $email): string { $d = ccDataDir() . '/_sec'; if (!is_dir($d)) @mkdir($d, 0700, true); return $d . '/' . substr(hash('sha256', strtolower($email) . '|' . ccSiteId()), 0, 32) . '.json'; }
function ccSecRead(string $email): array { static $c = []; $k = strtolower($email); if (isset($c[$k])) return $c[$k]; $j = json_decode((string) @file_get_contents(ccSecFile($email)), true); $j = is_array($j) ? $j : []; $j += ['sessions' => [], 'revoked' => [], 'before' => 0, 'devices' => [], 'events' => []]; return $c[$k] = $j; }
function ccSecWrite(string $email, callable $fn): array { $f = ccSecFile($email); $h = @fopen($f, 'c+'); if (!$h) return []; flock($h, LOCK_EX); $raw = stream_get_contents($h); $j = json_decode((string) $raw, true); $j = is_array($j) ? $j : []; $j += ['sessions' => [], 'revoked' => [], 'before' => 0, 'devices' => [], 'events' => []];
    $j = $fn($j); $j['events'] = array_slice((array) $j['events'], -60); $j['revoked'] = array_slice(array_values(array_unique((array) $j['revoked'])), -200); $j['devices'] = array_slice(array_values(array_unique((array) $j['devices'])), -40);
    if (count($j['sessions']) > 30) { uasort($j['sessions'], fn($a, $b) => ($b['last'] ?? 0) <=> ($a['last'] ?? 0)); $j['sessions'] = array_slice($j['sessions'], 0, 30, true); }
    ftruncate($h, 0); rewind($h); fwrite($h, json_encode($j, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)); fflush($h); flock($h, LOCK_UN); fclose($h); return $j; }
/* a plain name for a browser on a device, from what it says it is: "Chrome on Windows", "Safari on iPhone" */
function ccDeviceName(string $ua = ''): string { $ua = $ua !== '' ? $ua : (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
    $os = preg_match('/iPhone/', $ua) ? 'iPhone' : (preg_match('/iPad/', $ua) ? 'iPad' : (preg_match('/Android/', $ua) ? 'Android' : (preg_match('/Windows/', $ua) ? 'Windows' : (preg_match('/CrOS/', $ua) ? 'Chromebook' : (preg_match('/Mac OS X|Macintosh/', $ua) ? 'Mac' : (preg_match('/Linux/', $ua) ? 'Linux' : 'a device'))))));
    $br = preg_match('/Edg\//', $ua) ? 'Edge' : (preg_match('/OPR\//', $ua) ? 'Opera' : (preg_match('/Firefox\//', $ua) ? 'Firefox' : (preg_match('/Chrome\/|CriOS/', $ua) ? 'Chrome' : (preg_match('/Safari\//', $ua) ? 'Safari' : 'A browser'))));
    return $br . ' on ' . $os; }
/* where from, roughly: the first parts of the address only, never the whole of it */
function ccRoughIp(): string { $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? ''); if (strpos($ip, ':') !== false) { $p = explode(':', $ip); return implode(':', array_slice($p, 0, 3)) . '::'; } $p = explode('.', $ip); return count($p) === 4 ? $p[0] . '.' . $p[1] . '.' . $p[2] . '.x' : ''; }
function ccSecEvent(string $email, string $what): void { if ($email === '' || $email === CC_DEMO_USER || $email === 'admin@password') return; $ev = ['at' => time(), 't' => mb_substr($what, 0, 120), 'dev' => ccDeviceName(), 'ip' => ccRoughIp()]; ccSecWrite($email, function ($j) use ($ev) { $j['events'][] = $ev; return $j; }); }
/* signed in: this session is recorded, and a device that's never been used before gets an email */
function ccSecArrive(string $email, string $via): void { if ($email === CC_DEMO_USER || $email === 'admin@password') return; $sid = bin2hex(random_bytes(12)); $_SESSION['sid'] = $sid; $_SESSION['at'] = time(); $_SESSION['seen'] = time();
    $dev = (string) ($_COOKIE['ccdev'] ?? ''); if (!preg_match('/^[a-f0-9]{32}$/', $dev)) { $dev = bin2hex(random_bytes(16)); if (!headers_sent()) setcookie('ccdev', $dev, ['expires' => time() + 400 * 86400, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => ccHttps()]); }
    $dh = substr(hash('sha256', $dev . '|' . ccSiteId()), 0, 24); $name = ccDeviceName(); $new = false;
    ccSecWrite($email, function ($j) use ($sid, $dh, $name, $via, &$new) { $new = !in_array($dh, $j['devices'], true) && count($j['devices']) > 0; $j['devices'][] = $dh;
        $j['sessions'][$sid] = ['dev' => $name, 'ip' => ccRoughIp(), 'at' => time(), 'last' => time(), 'via' => $via]; $j['events'][] = ['at' => time(), 't' => 'Signed in with ' . $via . ($new ? ', on a new device' : ''), 'dev' => $name, 'ip' => ccRoughIp()]; return $j; });
    if ($new && function_exists('ccMailReady') && ccMailReady()) { try { ccMail($email, 'New sign-in to Crafticulum', "Hello,\n\nSomeone just signed in to your Crafticulum account on a device it hasn't seen before:\n\n" . $name . ", " . date('j F Y \a\t H:i') . " (UK time)\n\nIf this was you, there's nothing to do.\n\nIf it wasn't, sign in, open Settings, Your account, press Sign out everywhere else, and change your password if you use one. Then tell whoever manages Crafticulum where you work.\n"); } catch (Throwable $e) {} } }
/* the institution's rules: two-step for nobody extra, for leaders, or for everyone; and signing out after a time without use */
const CC_SEC_TWO = ['off', 'leads', 'all']; const CC_SEC_IDLE = [0, 30, 60, 240, 480, 1440];
function ccSecPolicy(array $a, string $cid): array { $c = (array) ($a['colleges'][$cid] ?? []); $t = (string) ($c['secTwo'] ?? 'off'); $i = (int) ($c['secIdle'] ?? 0); return ['two' => in_array($t, CC_SEC_TWO, true) ? $t : 'off', 'idle' => in_array($i, CC_SEC_IDLE, true) ? $i : 0]; }
function ccHasSecond(array $u): bool { return !empty($u['totp']['on']) || !empty($u['passkeys']); }
function ccSecondWays(array $u): array { return ['code' => !empty($u['totp']['on']), 'passkey' => !empty($u['passkeys'])]; }
function ccMustSetup(array $pol, array $u): bool { if (ccHasSecond($u)) return false; if ($pol['two'] === 'all') return true; return $pol['two'] === 'leads' && in_array((string) ($u['role'] ?? ''), ['owner', 'hod', 'superadmin'], true); }
/* while someone still has to set up two-step, the only things they can do are set it up, see who they are, and sign out (and finish the sign-in that brought them here) */
function ccSetupAllowed(): bool { return basename((string) ($_SERVER['SCRIPT_NAME'] ?? '')) === 'auth.php' && in_array((string) ($_GET['a'] ?? ''), ['me', 'logout', 'totp_start', 'totp_on', 'pk_reg_begin', 'pk_reg_finish', 'sec', 'google', 'login', 'login2', 'magic_login', 'pk_auth_finish', 'ssochoose', 'signup', 'reset', 'password', 'g_cb', 'ms_cb', 'oidc_cb'], true); }
function ccSecKill(): void { $_SESSION = []; if (session_status() === PHP_SESSION_ACTIVE) { @session_destroy(); } if (!headers_sent()) setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => ccHttps()]); }
/* checked on every request by ccMe(): signed out from another device, signed out everywhere, or left too long */
function ccSecCheck(string $uid, array $pol): bool { if ($uid === CC_DEMO_USER || $uid === 'admin@password') return true; $s = ccSecRead($uid); $sid = (string) ($_SESSION['sid'] ?? '');
    if (($sid !== '' && in_array($sid, (array) $s['revoked'], true)) || (int) ($_SESSION['at'] ?? 0) < (int) $s['before']) { ccSecKill(); return false; }
    $seen = (int) ($_SESSION['seen'] ?? 0); if ($pol['idle'] > 0 && $seen > 0 && time() - $seen > $pol['idle'] * 60) { ccSecKill(); return false; }
    if (time() - $seen > 60) { $_SESSION['seen'] = time(); if ($sid !== '' && time() - (int) (($s['sessions'][$sid]['last'] ?? 0)) > 300) ccSecWrite($uid, function ($j) use ($sid) { if (isset($j['sessions'][$sid])) $j['sessions'][$sid]['last'] = time(); else $j['sessions'][$sid] = ['dev' => ccDeviceName(), 'ip' => ccRoughIp(), 'at' => (int) ($_SESSION['at'] ?? time()), 'last' => time(), 'via' => '']; return $j; }); }
    return true; }

/* ---------- passkeys: CBOR, COSE keys and the checks WebAuthn asks for ---------- */
if (!function_exists('ccB64u')) { function ccB64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); } }   // also in push-lib.php
if (!function_exists('ccB64ud')) { function ccB64ud(string $s): string { $r = base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4), true); return $r === false ? '' : $r; } }
function ccCbor(string $s, int &$i) { if ($i >= strlen($s)) throw new RuntimeException('cbor'); $b = ord($s[$i++]); $mt = $b >> 5; $ai = $b & 31;
    if ($ai < 24) $n = $ai; elseif ($ai === 24) { $n = ord($s[$i]); $i += 1; } elseif ($ai === 25) { $n = unpack('n', substr($s, $i, 2))[1]; $i += 2; } elseif ($ai === 26) { $n = unpack('N', substr($s, $i, 4))[1]; $i += 4; } elseif ($ai === 27) { $n = unpack('J', substr($s, $i, 8))[1]; $i += 8; } else throw new RuntimeException('cbor');
    switch ($mt) { case 0: return $n; case 1: return -1 - $n; case 2: case 3: $v = substr($s, $i, $n); if (strlen($v) !== $n) throw new RuntimeException('cbor'); $i += $n; return $v;
        case 4: $o = []; for ($k = 0; $k < $n; $k++) $o[] = ccCbor($s, $i); return $o; case 5: $o = []; for ($k = 0; $k < $n; $k++) { $key = ccCbor($s, $i); $o[is_int($key) ? $key : (string) $key] = ccCbor($s, $i); } return $o;
        case 7: return $ai === 20 ? false : ($ai === 21 ? true : null); default: throw new RuntimeException('cbor'); } }
function ccDerLen(int $n): string { if ($n < 128) return chr($n); $b = ''; while ($n > 0) { $b = chr($n & 255) . $b; $n >>= 8; } return chr(0x80 | strlen($b)) . $b; }
function ccDer(int $tag, string $v): string { return chr($tag) . ccDerLen(strlen($v)) . $v; }
function ccDerInt(string $v): string { $v = ltrim($v, "\0"); if ($v === '' || (ord($v[0]) & 0x80)) $v = "\0" . $v; return ccDer(0x02, $v); }
/* the public half of a passkey, as a key OpenSSL can check signatures with. ES256 (most devices) and RS256 (Windows Hello) */
function ccCoseToPem(array $k): ?array { $kty = $k[1] ?? null; $alg = $k[3] ?? null;
    if ($kty === 2 && $alg === -7 && ($k[-1] ?? null) === 1 && strlen((string) ($k[-2] ?? '')) === 32 && strlen((string) ($k[-3] ?? '')) === 32) { $der = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . "\x04" . $k[-2] . $k[-3]; }
    elseif ($kty === 3 && $alg === -257 && is_string($k[-1] ?? null) && is_string($k[-2] ?? null)) { $rsa = ccDer(0x30, ccDerInt($k[-1]) . ccDerInt($k[-2])); $der = ccDer(0x30, ccDer(0x30, ccDer(0x06, hex2bin('2a864886f70d010101')) . "\x05\x00") . ccDer(0x03, "\x00" . $rsa)); }
    else return null;
    return ['pem' => "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END PUBLIC KEY-----\n", 'alg' => $alg]; }
function ccRpId(): string { return strtolower(preg_replace('/:\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? 'localhost'))); }
function ccOriginNow(): string { return (ccHttps() ? 'https' : 'http') . '://' . strtolower((string) ($_SERVER['HTTP_HOST'] ?? 'localhost')); }
function ccPkUserId(string $email): string { return substr(hash('sha256', 'pk|' . strtolower($email) . '|' . ccSiteId(), true), 0, 16); }
/* the browser's clientDataJSON: the right kind of request, our challenge, from this site */
function ccPkClient(string $cdj, string $type, string $challenge): bool { $c = json_decode($cdj, true); return is_array($c) && ($c['type'] ?? '') === $type && hash_equals(ccB64u($challenge), (string) ($c['challenge'] ?? '')) && hash_equals(ccOriginNow(), (string) ($c['origin'] ?? '')) && empty($c['crossOrigin']); }
/* the authenticator's data: made for this site, by someone who was there (user present) and proved it was them (user verified) */
function ccPkAuthData(string $ad): ?array { if (strlen($ad) < 37) return null; if (!hash_equals(hash('sha256', ccRpId(), true), substr($ad, 0, 32))) return null; $fl = ord($ad[32]); if (!($fl & 0x01) || !($fl & 0x04)) return null; return ['flags' => $fl, 'count' => unpack('N', substr($ad, 33, 4))[1], 'rest' => substr($ad, 37)]; }
function ccPkRegister(array $body, string $challenge): array { $cdj = ccB64ud((string) ($body['clientDataJSON'] ?? '')); $att = ccB64ud((string) ($body['attestationObject'] ?? ''));
    if ($cdj === '' || $att === '' || !ccPkClient($cdj, 'webauthn.create', $challenge)) return ['error' => 'check'];
    try { $i = 0; $o = ccCbor($att, $i); } catch (Throwable $e) { return ['error' => 'format']; } if (!is_array($o) || !is_string($o['authData'] ?? null)) return ['error' => 'format'];
    $ad = ccPkAuthData($o['authData']); if (!$ad || !($ad['flags'] & 0x40)) return ['error' => 'check']; $r = $ad['rest']; if (strlen($r) < 18) return ['error' => 'format'];
    $aaguid = bin2hex(substr($r, 0, 16)); $len = unpack('n', substr($r, 16, 2))[1]; $cid = substr($r, 18, $len); if (strlen($cid) !== $len || $len < 16 || $len > 1023) return ['error' => 'format'];
    try { $j = 0; $key = ccCbor(substr($r, 18 + $len), $j); } catch (Throwable $e) { return ['error' => 'format']; } $pk = is_array($key) ? ccCoseToPem($key) : null; if (!$pk) return ['error' => 'alg'];
    return ['id' => ccB64u($cid), 'pem' => $pk['pem'], 'alg' => $pk['alg'], 'n' => $ad['count'], 'aaguid' => $aaguid, 'backup' => (bool) ($ad['flags'] & 0x10)]; }
function ccPkVerify(array $cred, array $body, string $challenge): array { $cdj = ccB64ud((string) ($body['clientDataJSON'] ?? '')); $adr = ccB64ud((string) ($body['authenticatorData'] ?? '')); $sig = ccB64ud((string) ($body['signature'] ?? ''));
    if ($cdj === '' || $adr === '' || $sig === '' || !ccPkClient($cdj, 'webauthn.get', $challenge)) return ['error' => 'check']; $ad = ccPkAuthData($adr); if (!$ad) return ['error' => 'check'];
    if (openssl_verify($adr . hash('sha256', $cdj, true), $sig, (string) $cred['pem'], OPENSSL_ALGO_SHA256) !== 1) return ['error' => 'signature'];
    if ((int) ($cred['n'] ?? 0) > 0 && $ad['count'] > 0 && $ad['count'] <= (int) $cred['n']) return ['error' => 'clone'];   // a copied security key gives itself away by counting backwards
    return ['ok' => true, 'n' => $ad['count']]; }
