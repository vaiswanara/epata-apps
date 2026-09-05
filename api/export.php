<?php
/**
 * e-PATA Study Reader - Direct CSV Exporter with UTF-8 BOM
 * Exports all chapters from SQLite database into standard .csv file for Excel/Sheets.
 */

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

// Authenticate admin (supports ?token= query param, Bearer headers)
validateAdminAuth();

$chapters = [];

try {
    $db = getDB();
    $chapters = $db->query('
        SELECT language, subject, batch, chapter, title, docx_url, video_url, external_url, transcript_url, status 
        FROM chapters 
        ORDER BY sort_order ASC, id ASC
    ')->fetchAll(PDO::FETCH_ASSOC);
} catch (Exception $e) {
    error_log('Export DB query failed: ' . $e->getMessage());
}

// Fallback: If DB query returned 0 rows, check JSON files
if (empty($chapters)) {
    $dataDir = getDataDirectory();
    $candidates = [
        $dataDir . '/chapters.json',
        dirname(__DIR__) . '/epata_db/chapters.json',
        dirname(__DIR__) . '/api/data/chapters.json',
        __DIR__ . '/data/chapters.json'
    ];
    foreach ($candidates as $f) {
        if (file_exists($f)) {
            $data = json_decode(@file_get_contents($f), true);
            if (!empty($data) && is_array($data)) {
                $chapters = $data;
                break;
            }
        }
    }
}

$dateStr = date('Y-m-d');
$filename = "epata_chapters_{$dateStr}.csv";

// Clean any previous output buffer
if (ob_get_level()) {
    ob_end_clean();
}

// HTTP Headers for guaranteed .csv file download
header('Content-Type: text/csv; charset=UTF-8');
header('Content-Disposition: attachment; filename="' . $filename . '"');
header('Content-Description: File Transfer');
header('Content-Transfer-Encoding: binary');
header('Cache-Control: no-cache, no-store, must-revalidate');
header('Pragma: no-cache');
header('Expires: 0');

// Output UTF-8 Byte Order Mark (BOM) for Excel / Windows / Mac Unicode support
echo "\xEF\xBB\xBF";

$headers = ['language', 'subject', 'batch', 'chapter', 'title', 'docx_url', 'video_url', 'external_url', 'transcript_url', 'status'];
$out = fopen('php://output', 'w');
fputcsv($out, $headers);

foreach ($chapters as $row) {
    $line = [];
    foreach ($headers as $key) {
        $val = isset($row[$key]) ? $row[$key] : '';
        if ($key === 'docx_url' && empty($val)) {
            $val = $row['url'] ?? $row['doc_url'] ?? '';
        }
        if ($key === 'video_url' && empty($val) && !empty($row['youtube_url'])) {
            $val = $row['youtube_url'];
        }
        if ($key === 'external_url' && empty($val)) {
            $val = $row['pdf_url'] ?? $row['link_url'] ?? '';
        }
        if ($key === 'transcript_url' && empty($val)) {
            $val = $row['transcript'] ?? $row['subtitle_url'] ?? '';
        }
        if ($key === 'status') {
            $uVal = strtoupper(trim($val));
            $val = ($uVal === 'OFF' || $uVal === 'DRAFT' || $uVal === 'INACTIVE' || $uVal === '0') ? 'OFF' : 'ON';
        }
        $line[] = $val;
    }
    fputcsv($out, $line);
}

fclose($out);
exit();
