<?php
/**
 * e-PATA Study Reader - Direct CSV Exporter with UTF-8 BOM
 * Converts JSON chapters database into standard .csv file for Excel/Sheets export.
 */

require_once __DIR__ . '/config.php';

$jsonFile = DATA_FILE_PATH;
$chapters = [];

if (file_exists($jsonFile)) {
    $content = @file_get_contents($jsonFile);
    $data = json_decode($content, true);
    if (is_array($data)) {
        $chapters = $data;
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

$headers = ['language', 'subject', 'batch', 'chapter', 'title', 'docx_url', 'video_url', 'external_url', 'status'];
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
