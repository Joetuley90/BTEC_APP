<?php
/*
 * 1.81: the qualifications that can be funded, from the Department for Education's Learning Aim Reference Service (LARS),
 * published on gov.uk under the Open Government Licence v3.0 (Find a learning aim, Download data).
 *
 * Once a month the server downloads the current LARS file, keeps each learning aim that has a funding validity running today
 * (16 to 19, adult skills, loans, apprenticeships and so on), and writes a small list: its reference, title, level, awarding
 * organisation, type and what it can be funded under. Searching reads that list, so nothing goes to gov.uk when people search.
 * It runs from the daily scheduled job (auth.php?a=pushcron), or when the super admin presses "Check for new data".
 */
declare(strict_types=1);
const QL_PAGE = 'https://submit-learner-data.service.gov.uk/find-a-learning-aim/DownloadData';
const QL_FILE = 'https://submit-learner-data.service.gov.uk/find-a-learning-aim/DownloadData/GetDownloadFileAsync?fileName=';
const QL_DAYS = 30;
function qlDir(): string { $d = ccDataDir() . '/_quals'; if (!is_dir($d)) @mkdir($d, 0700, true); return $d; }
function qlMeta(): array { $j = json_decode((string) @file_get_contents(qlDir() . '/meta.json'), true); return is_array($j) ? $j : []; }
function qlMetaSave(array $m): void { @file_put_contents(qlDir() . '/meta.json', json_encode($m, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), LOCK_EX); }
function qlBase(): array { return defined('LARS_BASE') ? [LARS_BASE, LARS_BASE . '?fileName='] : [QL_PAGE, QL_FILE]; }
function qlGet(string $url, string $to = ''): array { $test = defined('LARS_BASE'); if (!$test && strpos($url, 'https://') !== 0) return ['ok' => false, 'why' => 'The address has to be https.'];
    if (!function_exists('curl_init')) return ['ok' => false, 'why' => 'This server is missing PHP\'s curl extension.'];
    $fh = null; if ($to !== '') { $fh = @fopen($to, 'w'); if (!$fh) return ['ok' => false, 'why' => 'The data folder can\'t be written to.']; }
    $ch = curl_init($url); curl_setopt_array($ch, [CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 4, CURLOPT_TIMEOUT => 900, CURLOPT_CONNECTTIMEOUT => 20, CURLOPT_USERAGENT => 'Crafticulum funded qualifications (monthly)', CURLOPT_MAXFILESIZE => 400 * 1024 * 1024]);
    if (!$test && defined('CURLPROTO_HTTPS')) { curl_setopt($ch, CURLOPT_PROTOCOLS, CURLPROTO_HTTPS); curl_setopt($ch, CURLOPT_REDIR_PROTOCOLS, CURLPROTO_HTTPS); }
    if ($fh) curl_setopt($ch, CURLOPT_FILE, $fh); else curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    $r = curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch); if ($fh) fclose($fh);
    if ($r === false || $code !== 200) return ['ok' => false, 'why' => $code ? 'gov.uk answered ' . $code . '.' : mb_substr($err, 0, 160)];
    return ['ok' => true, 'body' => $fh ? '' : (string) $r]; }
/* the newest LearningDelivery CSV on the Download data page: its version changes each academic year (V012 from August 2026) */
function qlLatest(): array { [$page, $file] = qlBase(); $g = qlGet($page); if (!$g['ok']) return ['error' => 'page', 'why' => $g['why']];
    preg_match_all('#published(?:%2F|/)(\d+)(?:%2F|/)(LearningDelivery_V(\d+)_CSV\.zip)#i', $g['body'], $m, PREG_SET_ORDER); if (!$m) return ['error' => 'nofile', 'why' => 'The gov.uk page no longer lists a LearningDelivery CSV file.'];
    usort($m, fn($a, $b) => (int) $b[3] <=> (int) $a[3]); return ['ver' => (int) $m[0][3], 'url' => $file . rawurlencode('published/' . $m[0][1] . '/' . $m[0][2]), 'name' => $m[0][2]]; }
function qlDate(string $s): string { $s = trim($s); if ($s === '') return ''; foreach (['Y-m-d', 'Y-m-d H:i:s', 'd/m/Y', 'd/m/Y H:i:s', 'Y-m-d\TH:i:s'] as $f) { $d = DateTime::createFromFormat('!' . $f, $s); if ($d) return $d->format('Y-m-d'); } $t = strtotime($s); return $t ? date('Y-m-d', $t) : ''; }
/* reads one table out of the zip as rows keyed by column name, without loading it all */
function qlRows(ZipArchive $z, string $table, callable $each): bool { $name = '';
    for ($i = 0; $i < $z->numFiles; $i++) { $n = (string) $z->getNameIndex($i); if (preg_match('#(^|/)' . preg_quote($table, '#') . '\.csv$#i', $n)) { $name = $n; break; } }
    if ($name === '') return false; $fh = $z->getStream($name); if (!$fh) return false; $head = null;
    while (($r = fgetcsv($fh, 0, ',', '"', '\\')) !== false) { if ($r === [null]) continue; if ($head === null) { $head = array_map(fn($h) => strtolower(trim((string) preg_replace('/^\xEF\xBB\xBF/', '', (string) $h))), $r); continue; } $row = []; foreach ($head as $k => $h) $row[$h] = (string) ($r[$k] ?? ''); $each($row); }
    fclose($fh); return true; }
function qlLookup(ZipArchive $z, string $table, string $key, string $val): array { $o = []; qlRows($z, $table, function (array $r) use (&$o, $key, $val) { $k = $r[strtolower($key)] ?? ''; if ($k !== '') $o[$k] = trim($r[strtolower($val)] ?? ''); }); return $o; }
/* fetch, read and replace the list. $force skips the monthly check. */
function qlRefresh(bool $force = false, string $who = 'the monthly check'): array {
    $m = qlMeta(); if (!$force && !empty($m['at']) && time() - (int) $m['at'] < QL_DAYS * 86400) return ['ok' => true, 'skipped' => true] + $m;
    if (!class_exists('ZipArchive')) return ['error' => 'server', 'why' => 'This server is missing PHP\'s zip extension.'];
    $lock = @fopen(qlDir() . '/refresh.lock', 'c'); if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return ['error' => 'busy', 'why' => 'It\'s already being fetched. Give it a few minutes.'];
    @set_time_limit(1200); @ini_set('memory_limit', '512M'); ignore_user_abort(true);
    try {
        $l = qlLatest(); if (isset($l['error'])) { $m['tried'] = time(); $m['err'] = $l['why']; qlMetaSave($m); return $l; }
        $zf = qlDir() . '/lars.zip'; $g = qlGet($l['url'], $zf); if (!$g['ok']) { @unlink($zf); $m['tried'] = time(); $m['err'] = $g['why']; qlMetaSave($m); return ['error' => 'download', 'why' => $g['why']]; }
        $z = new ZipArchive(); if ($z->open($zf) !== true) { @unlink($zf); return ['error' => 'zip', 'why' => 'The file from gov.uk wasn\'t a zip.']; }
        $today = date('Y-m-d'); $ao = qlLookup($z, 'LARS_AwardOrgCode_Lookup', 'AwardOrgCode', 'AwardOrgName'); $cat = qlLookup($z, 'LARS_ValidityCategory_Lookup', 'ValidityCategory', 'ValidityCategoryDesc');
        $lv = qlLookup($z, 'LARS_NotionalNVQLevelv2_Lookup', 'NotionalNVQLevelv2', 'NotionalNVQLevelv2Desc'); $ty = qlLookup($z, 'LARS_LearnAimRefType_Lookup', 'LearnAimRefType', 'LearnAimRefTypeDesc');
        $valid = []; $okV = qlRows($z, 'LARS_Validity', function (array $r) use (&$valid, $today, $cat) { $ref = trim($r['learnaimref'] ?? ''); if ($ref === '') return; $s = qlDate($r['startdate'] ?? ''); $e = qlDate($r['enddate'] ?? ''); $ln = qlDate($r['lastnewstartdate'] ?? '');
            if (($s !== '' && $s > $today) || ($e !== '' && $e < $today) || ($ln !== '' && $ln < $today)) return; $c = trim($r['validitycategory'] ?? ''); $valid[$ref][$cat[$c] ?? $c] = 1; });
        if (!$okV) { $z->close(); @unlink($zf); return ['error' => 'table', 'why' => 'The gov.uk file has no LARS_Validity table.']; }
        $tmp = qlDir() . '/lars.tsv.tmp'; $out = fopen($tmp, 'w'); $n = 0;
        $okL = qlRows($z, 'LARS_LearningDelivery', function (array $r) use (&$n, $out, $valid, $ao, $lv, $ty) { $ref = trim($r['learnaimref'] ?? ''); if ($ref === '' || !isset($valid[$ref])) return; $clean = fn($s) => trim(str_replace(["\t", "\r", "\n"], ' ', (string) $s));
            $lvl = $r['notionalnvqlevelv2'] ?? ''; $t = $r['learnaimreftype'] ?? ''; $a = $r['awardorgcode'] ?? '';
            fwrite($out, implode("\t", [$clean($ref), $clean($r['learnaimreftitle'] ?? ''), $clean($lv[$lvl] ?? $lvl), $clean($ao[$a] ?? $a), $clean($ty[$t] ?? $t), $clean(implode('; ', array_keys($valid[$ref])))]) . "\n"); $n++; });
        fclose($out); $z->close(); @unlink($zf);
        if (!$okL || $n < 1) { @unlink($tmp); return ['error' => 'table', 'why' => 'Nothing could be read from the gov.uk file.']; }
        rename($tmp, qlDir() . '/lars.tsv'); $m = ['at' => time(), 'ver' => $l['ver'], 'file' => $l['name'], 'count' => $n, 'by' => $who, 'err' => '']; qlMetaSave($m); return ['ok' => true] + $m;
    } finally { flock($lock, LOCK_UN); fclose($lock); } }
/* searching: every word has to be in the title, reference or awarding organisation */
function qlSearch(string $q, string $level = '', int $limit = 25): array { $f = qlDir() . '/lars.tsv'; if (!is_file($f)) return []; $words = array_values(array_filter(preg_split('/\s+/', mb_strtolower(trim($q))) ?: [], fn($w) => $w !== ''));
    if (!$words) return []; $fh = fopen($f, 'r'); $hits = [];
    while (($line = fgets($fh)) !== false) { $p = explode("\t", rtrim($line, "\n")); if (count($p) < 6) continue; $hay = mb_strtolower($p[0] . ' ' . $p[1] . ' ' . $p[3] . ' ' . $p[4]);
        foreach ($words as $w) if (strpos($hay, $w) === false) continue 2; if ($level !== '' && stripos($p[2], $level) === false) continue;
        $score = (stripos($p[1], $q) !== false ? 0 : 1) * 1000 + mb_strlen($p[1]); $hits[] = [$score, $p]; if (count($hits) > 4000) break; }
    fclose($fh); usort($hits, fn($a, $b) => $a[0] <=> $b[0]);
    return array_map(function ($h) { $p = $h[1]; $qn = preg_match('/^\d{7}[\dX]$/i', $p[0]) ? substr($p[0], 0, 3) . '/' . substr($p[0], 3, 4) . '/' . substr($p[0], 7, 1) : '';
        return ['ref' => $p[0], 'qn' => strtoupper($qn), 'title' => $p[1], 'level' => $p[2], 'ao' => $p[3], 'type' => $p[4], 'funding' => array_values(array_filter(explode('; ', $p[5])))]; }, array_slice($hits, 0, $limit)); }
/* for the daily scheduled job: fetch when the list is a month old, and not more than once a day if it fails */
function qlAuto(): int { $m = qlMeta(); if (!empty($m['at']) && time() - (int) $m['at'] < QL_DAYS * 86400) return 0; if (!empty($m['tried']) && time() - (int) $m['tried'] < 86400) return 0; $r = qlRefresh(true); return empty($r['ok']) ? 0 : 1; }
