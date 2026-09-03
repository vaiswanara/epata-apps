<?php
/**
 * e-PATA Study Reader - One-Click Full Backup & Restore API
 */

require_once __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'];

$chaptersFilePath = __DIR__ . '/data/chapters.json';
$masterFilePath = __DIR__ . '/data/master_data.json';

try {
    // ==========================================
    // GET: Export Full System Backup (Chapters + Master Data)
    // ==========================================
    if ($method === 'GET') {
        validateAdminAuth();

        $chapters = [];
        if (file_exists($chaptersFilePath)) {
            $cContent = @file_get_contents($chaptersFilePath);
            $chapters = json_decode($cContent, true) ?: [];
        }

        $masterData = ['languages' => [], 'subjects' => [], 'batches' => []];
        if (file_exists($masterFilePath)) {
            $mContent = @file_get_contents($masterFilePath);
            $masterData = json_decode($mContent, true) ?: $masterData;
        }

        // Auto-sync master data with chapters before generating backup snapshot
        if (syncMasterDataWithChapters($masterData, $chapters)) {
            file_put_contents($masterFilePath, json_encode($masterData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
        }

        $liveFilePath = __DIR__ . '/data/live_classes.json';
        $liveClasses = file_exists($liveFilePath) ? (json_decode(@file_get_contents($liveFilePath), true) ?: []) : [];

        $backup = [
            'app' => 'epata-reader',
            'version' => '2.0',
            'exported_at' => date('c'),
            'summary' => [
                'total_chapters' => count($chapters),
                'total_languages' => count($masterData['languages'] ?? []),
                'total_subjects' => count($masterData['subjects'] ?? []),
                'total_batches' => count($masterData['batches'] ?? []),
                'total_live_classes' => count($liveClasses)
            ],
            'chapters' => $chapters,
            'master_data' => $masterData,
            'live_classes' => $liveClasses
        ];

        // If requested as download attachment
        if (isset($_GET['download']) && $_GET['download'] === 'true') {
            $dateStr = date('Y-m-d');
            $filename = "epata_full_backup_{$dateStr}.json";
            if (ob_get_level()) {
                ob_end_clean();
            }
            header('Content-Type: application/json; charset=UTF-8');
            header('Content-Disposition: attachment; filename="' . $filename . '"');
            header('Content-Description: File Transfer');
            header('Content-Transfer-Encoding: binary');
            header('Cache-Control: no-cache, no-store, must-revalidate');
            header('Pragma: no-cache');
            header('Expires: 0');
            echo json_encode($backup, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
            exit();
        }

        echo json_encode([
            'success' => true,
            'data' => $backup
        ], JSON_UNESCAPED_UNICODE);
        exit();
    }

    // ==========================================
    // POST: Restore Full System Backup
    // ==========================================
    if ($method === 'POST') {
        validateAdminAuth();

        $input = file_get_contents('php://input');
        $payload = json_decode($input, true);

        if (!$payload || !is_array($payload)) {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'message' => 'Invalid backup payload. JSON object expected.'
            ]);
            exit();
        }

        $chapters = $payload['chapters'] ?? null;
        $masterData = $payload['master_data'] ?? null;

        if (!is_array($chapters) && !is_array($masterData)) {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'message' => 'Backup payload must contain "chapters" array or "master_data" object.'
            ]);
            exit();
        }

        // Helper to update chapters.csv
        $syncCsv = function($csvPath, $chapList) {
            $csvDir = dirname($csvPath);
            if (!is_dir($csvDir)) {
                @mkdir($csvDir, 0777, true);
            }
            $fp = @fopen($csvPath, 'w');
            if ($fp) {
                fwrite($fp, "\xEF\xBB\xBF");
                $headers = ['language', 'subject', 'batch', 'chapter', 'title', 'docx_url', 'video_url', 'external_url', 'status'];
                fputcsv($fp, $headers);
                foreach ($chapList as $row) {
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
                            $uVal = strtoupper(trim((string)$val));
                            $val = ($uVal === 'OFF' || $uVal === 'DRAFT' || $uVal === 'INACTIVE' || $uVal === '0') ? 'OFF' : 'ON';
                        }
                        $line[] = $val;
                    }
                    fputcsv($fp, $line);
                }
                fclose($fp);
            }
        };

        $restoredChaptersCount = 0;
        $restoredMasterSummary = [];

        // 1. Restore Chapters if provided
        if (is_array($chapters)) {
            $chapDir = dirname($chaptersFilePath);
            if (!is_dir($chapDir)) {
                @mkdir($chapDir, 0777, true);
            }
            if (file_exists($chaptersFilePath)) {
                @copy($chaptersFilePath, $chapDir . '/chapters.pre_restore_backup.json');
            }
            file_put_contents($chaptersFilePath, json_encode($chapters, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
            $syncCsv($chapDir . '/chapters.csv', $chapters);

            // Sync to paired directory in dev
            $altChaptersPaths = [
                dirname(dirname(__DIR__)) . '/api/data/chapters.json',
                dirname(dirname(__DIR__)) . '/dist/api/data/chapters.json'
            ];
            foreach ($altChaptersPaths as $alt) {
                $dir = dirname($alt);
                if (is_dir($dir) && realpath($dir) !== realpath($chapDir)) {
                    @file_put_contents($dir . '/chapters.json', json_encode($chapters, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
                    $syncCsv($dir . '/chapters.csv', $chapters);
                }
            }
            $restoredChaptersCount = count($chapters);
        }

        // 2. Restore Master Data if provided or load existing to sync
        if (!is_array($masterData)) {
            if (file_exists($masterFilePath)) {
                $masterData = json_decode(@file_get_contents($masterFilePath), true) ?: [];
            } else {
                $masterData = ['languages' => [], 'subjects' => [], 'batches' => []];
            }
        }

        // Always sync master data with all chapters (both restored and existing)
        $allChaptersForSync = is_array($chapters) ? $chapters : [];
        if (empty($allChaptersForSync) && file_exists($chaptersFilePath)) {
            $allChaptersForSync = json_decode(@file_get_contents($chaptersFilePath), true) ?: [];
        }
        syncMasterDataWithChapters($masterData, $allChaptersForSync);

        $masterDir = dirname($masterFilePath);
        if (!is_dir($masterDir)) {
            @mkdir($masterDir, 0777, true);
        }
        if (file_exists($masterFilePath)) {
            @copy($masterFilePath, $masterDir . '/master_data.pre_restore_backup.json');
        }
        file_put_contents($masterFilePath, json_encode($masterData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);

        // Sync to paired directory in dev
        $altMasterPaths = [
            dirname(dirname(__DIR__)) . '/api/data/master_data.json',
            dirname(dirname(__DIR__)) . '/dist/api/data/master_data.json'
        ];
        foreach ($altMasterPaths as $alt) {
            $dir = dirname($alt);
            if (is_dir($dir) && realpath($dir) !== realpath($masterDir)) {
                @file_put_contents($dir . '/master_data.json', json_encode($masterData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
            }
        }

        // 3. Restore Live Classes if provided
        $restoredLiveCount = 0;
        if (isset($body['live_classes']) && is_array($body['live_classes'])) {
            $liveFilePath = __DIR__ . '/data/live_classes.json';
            $liveJson = json_encode(array_values($body['live_classes']), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
            @file_put_contents($liveFilePath, $liveJson, LOCK_EX);
            $distLive = dirname(dirname(__DIR__)) . '/dist/api/data/live_classes.json';
            if (is_dir(dirname($distLive))) {
                @file_put_contents($distLive, $liveJson, LOCK_EX);
            }
            $restoredLiveCount = count($body['live_classes']);
        }

        $restoredMasterSummary = [
            'languages' => count($masterData['languages'] ?? []),
            'subjects' => count($masterData['subjects'] ?? []),
            'batches' => count($masterData['batches'] ?? []),
            'live_classes' => $restoredLiveCount
        ];

        echo json_encode([
            'success' => true,
            'message' => "Backup restored successfully: {$restoredChaptersCount} chapters, " . 
                         ($restoredMasterSummary['languages'] ?? 0) . " languages, " . 
                         ($restoredMasterSummary['subjects'] ?? 0) . " subjects, " . 
                         ($restoredMasterSummary['batches'] ?? 0) . " batches.",
            'data' => [
                'restored_chapters' => $restoredChaptersCount,
                'restored_master' => $restoredMasterSummary
            ]
        ], JSON_UNESCAPED_UNICODE);
        exit();
    }

    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method Not Allowed']);

} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Server error during backup operation: ' . $e->getMessage()
    ]);
}
