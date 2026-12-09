<?php
/*
 * Official records, looked up from the server so nothing is typed from memory:
 *   - the Ofqual Register of Regulated Qualifications (a qualification's number, title, awarding organisation, level and whether it is still available)
 *   - the institution directory (see inst-lib.php)
 * Only signed-in staff can use it. What the register says is kept for a day so the same search isn't sent twice.
 */
declare(strict_types=1);
@ini_set('opcache.validate_timestamps', '1'); @ini_set('opcache.revalidate_freq', '0');   /* 2.01: always run the newest copy of each file after an update */
if (!is_file(__DIR__ . '/config.php')) { http_response_code(500); header('Content-Type: application/json; charset=utf-8'); echo json_encode(['error' => 'config.php is missing.']); exit; }
require __DIR__ . '/config.php';
require __DIR__ . '/cc-auth-ffac1dd6cf.php';
require __DIR__ . '/inst-lib.php';
require __DIR__ . '/quals-lib.php';
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
function out(int $code, array $data): void { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['error' => 'post']);
ccSession(); $me = ccMe(); if (!$me) out(401, ['error' => 'login']);
$now = time(); $_SESSION['reg'] = array_values(array_filter((array) ($_SESSION['reg'] ?? []), fn($t) => $t > $now - 3600)); if (count($_SESSION['reg']) >= 600) out(429, ['error' => 'slow']); $_SESSION['reg'][] = $now;
session_write_close();
$action = (string) ($_GET['a'] ?? ''); ccEnsureData();
$body = $action === 'instupload' ? [] : json_decode((string) file_get_contents('php://input', false, null, 0, 20000), true); if (!is_array($body)) $body = [];

if ($action === 'qual') {
    $q = trim((string) preg_replace('/\s+/', ' ', (string) ($body['q'] ?? ''))); if (mb_strlen($q) < 3 || mb_strlen($q) > 120) out(400, ['error' => 'short']);
    $base = defined('OFQUAL_URL') ? OFQUAL_URL : 'https://register-api.ofqual.gov.uk'; $dir = ccDataDir() . '/_register'; if (!is_dir($dir)) @mkdir($dir, 0700, true);
    $isNum = (bool) preg_match('#^\d{3}/?\d{4}/?[\dXx]$#', $q); $cf = $dir . '/q2-' . sha1(strtolower($q) . (!empty($body['all']) ? '|all' : '')) . '.json';   // q2: answers now keep the grading scale
    $c = json_decode((string) @file_get_contents($cf), true);
    if (!is_array($c) || empty($body['fresh']) && (int) ($c['at'] ?? 0) < $now - 86400 || !empty($body['fresh'])) {
        $url = $base . '/api/Qualifications' . ($isNum ? '/' . preg_replace('/[^0-9Xx]/', '', $q) : '?title=' . rawurlencode($q) . '&page=1&limit=25');
        $ch = curl_init($url); curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_HTTPHEADER => ['Accept: application/json'], CURLOPT_USERAGENT => 'Crafticulum qualification check']);
        $res = curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
        if ($res === false || ($code !== 200 && $code !== 404)) out(502, ['error' => 'register', 'detail' => $me['role'] === 'superadmin' ? 'The register answered ' . $code . '. Ask your web host whether outgoing connections to register-api.ofqual.gov.uk are allowed.' : '']);
        $j = $code === 404 ? [] : json_decode((string) $res, true); if (!is_array($j)) out(502, ['error' => 'register']);
        $j = array_change_key_case($j, CASE_LOWER); $rows = $isNum ? ($j ? [$j] : []) : (array) ($j['results'] ?? []); $o = [];
        foreach ($rows as $r) { if (!is_array($r)) continue; $r = array_change_key_case($r, CASE_LOWER); $d = fn(string $k): string => substr((string) ($r[$k] ?? ''), 0, 10); if (empty($r['qualificationnumber']) || empty($r['title'])) continue;
            $o[] = ['qn' => (string) $r['qualificationnumber'], 'title' => mb_substr((string) $r['title'], 0, 200), 'status' => (string) ($r['status'] ?? ''), 'org' => trim((string) ($r['organisationname'] ?? '')), 'acr' => trim((string) ($r['organisationacronym'] ?? '')), 'type' => (string) ($r['type'] ?? ''), 'level' => (string) ($r['level'] ?? ''), 'sub' => (string) ($r['sublevel'] ?? ''),
                'grading' => (string) ($r['gradingtype'] ?? ''), 'glh' => (int) ($r['glh'] ?? 0), 'opStart' => $d('operationalstartdate'), 'opEnd' => $d('operationalenddate'), 'certEnd' => $d('certificationenddate'), 'eng' => !empty($r['offeredinengland']), 'ni' => !empty($r['offeredinnorthernireland']),
                'spec' => preg_match('#^https://#', (string) ($r['linktospecification'] ?? '')) ? mb_substr((string) $r['linktospecification'], 0, 300) : '', 'updated' => $d('lastupdateddate'), 'scale' => mb_substr((string) ($r['gradingscale'] ?? ''), 0, 200)]; }
        $c = ['at' => $now, 'count' => $isNum ? count($o) : (int) ($j['count'] ?? count($o)), 'results' => $o]; @file_put_contents($cf, json_encode($c, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
        if (random_int(1, 40) === 1) foreach ((array) glob($dir . '/q-*.json') as $old) if (@filemtime((string) $old) < $now - 7 * 86400) @unlink((string) $old);
    }
    out(200, $c + ['source' => 'Ofqual Register of Regulated Qualifications', 'where' => 'https://www.gov.uk/find-a-regulated-qualification']);
}

/* 1.81: the qualifications that can be funded, from gov.uk's monthly LARS file (see quals-lib.php) */
if ($action === 'lars') { $q = trim((string) preg_replace('/\s+/', ' ', (string) ($body['q'] ?? ''))); if (mb_strlen($q) > 120) out(400, ['error' => 'long']); $m = qlMeta();
    out(200, ['results' => mb_strlen($q) >= 3 ? qlSearch($q, mb_substr((string) ($body['level'] ?? ''), 0, 40)) : [], 'meta' => ['at' => (int) ($m['at'] ?? 0), 'count' => (int) ($m['count'] ?? 0), 'ver' => (int) ($m['ver'] ?? 0), 'err' => $me['role'] === 'superadmin' ? (string) ($m['err'] ?? '') : ''], 'super' => $me['role'] === 'superadmin',
        'source' => 'Learning Aim Reference Service, Department for Education (Open Government Licence v3.0)', 'where' => 'https://submit-learner-data.service.gov.uk/find-a-learning-aim/']); }
if ($action === 'larsrefresh') { if ($me['role'] !== 'superadmin') out(403, ['error' => 'noperm']); $who = (string) (($me['name'] ?? '') ?: $me['email']);
    if (empty($body['wait']) && function_exists('fastcgi_finish_request')) { echo json_encode(['started' => true]); @fastcgi_finish_request(); qlRefresh(true, $who); exit; }   // big file: answer first, then fetch
    $r = qlRefresh(true, $who); if (isset($r['error'])) out(502, $r); out(200, $r); }
if ($action === 'inst') { $log = ccInstLog(); out(200, ['results' => ccInstSearch((string) ($body['q'] ?? ''), in_array($body['nation'] ?? '', ['eng', 'wal', 'sco', 'ni'], true) ? (string) $body['nation'] : ''), 'ready' => !empty($log['sources']), 'nations' => array_values(array_unique(array_map(fn($s) => (string) $s['nation'], (array) $log['sources'])))]); }

/* a person's own education profile: read and saved here, as rows in the profile tables */
if ($action === 'profileget') out(200, ['profile' => ccProfileGet($me['email']), 'tables' => (bool) ccInstDb()]);
if ($action === 'profileset') { if (!empty($me['demo'])) out(403, ['error' => 'demo']); if (!is_array($body['profile'] ?? null)) out(400, ['error' => 'profile']); out(200, ['profile' => ccProfileSet($me['email'], $body['profile'])]); }

/* the rest is for the super admin: filling and refreshing the directory */
if ($me['role'] !== 'superadmin') out(403, ['error' => 'noperm']);
$state = function (): array { $l = ccInstLog(); $files = []; foreach ((array) glob(ccInstDir() . '/import/*.{csv,xlsx,ods,txt}', GLOB_BRACE) as $f) if (strpos(basename((string) $f), '_dl-') !== 0) $files[] = basename((string) $f);
    return ['sources' => array_values((array) $l['sources']), 'runs' => array_slice((array) $l['runs'], 0, 12), 'files' => $files, 'tables' => (bool) ccInstDb(), 'cron' => ccSiteUrl() . 'auth.php?a=pushcron&k=' . substr(hash('sha256', 'cron|' . ccSiteId()), 0, 32), 'cronLast' => (int) @file_get_contents(ccInstDir() . '/_cron.txt'), 'presets' => array_map(fn($k) => ['id' => $k] + CC_INST_PRESETS[$k], array_keys(CC_INST_PRESETS))]; };
if ($action === 'inststate') out(200, $state());
if ($action === 'instimport') {
    $pre = CC_INST_PRESETS[(string) ($body['preset'] ?? '')] ?? null; $def = ['id' => (string) ($body['id'] ?? ($body['preset'] ?? '')), 'label' => (string) ($body['label'] ?? ($pre['label'] ?? '')), 'nation' => (string) ($body['nation'] ?? ($pre['nation'] ?? 'eng')),
        'url' => trim((string) ($body['url'] ?? ($pre['url'] ?? ''))), 'file' => (string) ($body['file'] ?? ''), 'map' => is_array($body['map'] ?? null) && array_filter($body['map']) ? array_map('strval', $body['map']) : ($pre['map'] ?? []), 'auto' => !empty($body['auto'])];
    if ($pre && !empty($pre['page']) && $def['file'] === '') { $def['page'] = trim((string) ($body['page'] ?? '')) ?: $pre['page']; $def['find'] = (string) $pre['find']; $def['many'] = !empty($pre['many']); $def['url'] = ''; if (defined('INST_TEST_HOST')) $def['page'] = 'http://' . INST_TEST_HOST . '/' . ($def['id'] === 'ni' ? 'ni-{ay}.html' : $def['id'] . '-page.html'); }   // these lists are found from the page they're published on (the test bench has its own copies)
    $r = ccInstImport($def, (string) (($me['name'] ?? '') ?: $me['email'])); if (isset($r['error'])) out(400, $r);
    ccLog($me['dept'], $me, 'read ' . $r['rows'] . ' institutions into the directory from', $def['label'] ?: $def['id']); out(200, $r + $state());
}
/* a file sent up from the super admin's own computer, a piece at a time so the host's upload limit doesn't matter */
if ($action === 'instupload') { $name = preg_replace('/[^A-Za-z0-9._-]+/', '-', basename((string) ($_GET['name'] ?? ''))); if (!preg_match('/\.(csv|xlsx|ods|txt)$/i', (string) $name) || strlen((string) $name) > 80) out(400, ['error' => 'type']);
    $dir = ccInstDir() . '/import'; if (!is_dir($dir) && !@mkdir($dir, 0700, true)) out(500, ['error' => 'save']); $f = $dir . '/' . $name; $i = (int) ($_GET['i'] ?? 0);
    $raw = (string) file_get_contents('php://input', false, null, 0, 1600001); if (strlen($raw) > 1600000) out(413, ['error' => 'big']); if ($i === 0) @unlink($f); elseif (!is_file($f)) out(400, ['error' => 'order']); if (@filesize($f) > 320 * 1024 * 1024) out(413, ['error' => 'big']);
    if (@file_put_contents($f, $raw, $i === 0 ? LOCK_EX : FILE_APPEND | LOCK_EX) === false) out(500, ['error' => 'save']); out(200, ['ok' => true, 'file' => $name, 'size' => (int) @filesize($f)]); }
if ($action === 'instdel') { $id = ccInstSlug((string) ($body['id'] ?? '')); if ($id === '') out(400, ['error' => 'id']); @unlink(ccInstDir() . '/' . $id . '.jsonl'); if ($db = ccInstDb()) $db->prepare('DELETE FROM institutions WHERE source = ?')->execute([$id]); $l = ccInstLog(); unset($l['sources'][$id]); ccInstLogSave($l); out(200, $state()); }
out(404, ['error' => 'Unknown action.']);
