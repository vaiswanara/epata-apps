<?php
/**
 * e-PATA Study Reader - Chapters CRUD API
 * Single Source of Truth: /api/data/chapters.json
 */

require_once __DIR__ . '/config.php';

function normalizeChapterStatus($status) {
    $s = strtoupper(trim((string)$status));
    if ($s === 'OFF' || $s === 'DRAFT' || $s === 'INACTIVE' || $s === '0' || $s === 'FALSE') {
        return 'OFF';
    }
    return 'ON';
}

/**
 * Helper to read chapters from JSON with automatic migration from CSV if JSON doesn't exist
 */
function readChaptersFromJSON($filePath) {
    if (file_exists($filePath)) {
        $content = @file_get_contents($filePath);
        $data = json_decode($content, true);
        if (is_array($data)) {
            foreach ($data as &$c) {
                $c['status'] = normalizeChapterStatus($c['status'] ?? 'ON');
            }
            return $data;
        }
    }

    // Fallback: If JSON is not present, import from legacy CSV if it exists
    $csvPath = dirname($filePath) . '/chapters.csv';
    if (file_exists($csvPath)) {
        $lines = file($csvPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines && count($lines) >= 2) {
            $headers = str_getcsv(trim(array_shift($lines)));
            $headers = array_map(function($h) { return strtolower(trim($h)); }, $headers);
            $chapters = [];
            foreach ($lines as $line) {
                $line = trim($line);
                if ($line === '' || $line[0] === '#') continue;
                $values = str_getcsv($line);
                $entry = [];
                foreach ($headers as $index => $header) {
                    $entry[$header] = isset($values[$index]) ? trim($values[$index]) : '';
                }
                $entry['status'] = normalizeChapterStatus($entry['status'] ?? 'ON');
                $chapters[] = $entry;
            }
            // Save as JSON immediately
            writeChaptersToJSON($filePath, $chapters);
            return $chapters;
        }
    }

    return [];
}

/**
 * Helper to write chapters array to JSON with file locking and backup
 */
function writeChaptersToJSON($filePath, $chapters) {
    $dir = dirname($filePath);
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }

    // Create backup first
    if (file_exists($filePath)) {
        $backupPath = $dir . '/chapters.backup.json';
        @copy($filePath, $backupPath);
    }

    // Normalize all statuses before write
    foreach ($chapters as &$c) {
        $c['status'] = normalizeChapterStatus($c['status'] ?? 'ON');
    }

    $jsonContent = json_encode($chapters, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    $res = @file_put_contents($filePath, $jsonContent, LOCK_EX);

    if ($res === false) {
        $err = error_get_last();
        throw new Exception('Unable to open JSON file for writing: ' . ($err['message'] ?? 'Permission denied.'));
    }

    @chmod($filePath, 0664);

    // Auto-sync paired data file between root api/data and dist/api/data in local dev
    $altPaths = [
        dirname(dirname(__DIR__)) . '/api/data/chapters.json',
        dirname(dirname(__DIR__)) . '/dist/api/data/chapters.json'
    ];
    foreach ($altPaths as $alt) {
        $realAlt = realpath(dirname($alt));
        $realTarget = realpath(dirname($filePath));
        if ($realAlt && $realAlt !== $realTarget && is_dir($realAlt)) {
            @file_put_contents($realAlt . '/chapters.json', $jsonContent, LOCK_EX);
        }
    }

    return true;
}

$method = $_SERVER['REQUEST_METHOD'];

try {
    // ==========================================
    // GET: Public or Filtered Chapters List
    // ==========================================
    if ($method === 'GET') {
        $chapters = readChaptersFromJSON(DATA_FILE_PATH);

        $lang = isset($_GET['lang']) ? strtolower(trim($_GET['lang'])) : (isset($_GET['language']) ? strtolower(trim($_GET['language'])) : '');
        $subject = isset($_GET['subject']) ? strtolower(trim($_GET['subject'])) : '';
        $batch = isset($_GET['batch']) ? strtolower(trim($_GET['batch'])) : '';
        $chapter = isset($_GET['chapter']) ? strtolower(trim($_GET['chapter'])) : '';
        $onlyPublished = isset($_GET['published']) ? filter_var($_GET['published'], FILTER_VALIDATE_BOOLEAN) : false;

        $filtered = array_values(array_filter($chapters, function($c) use ($lang, $subject, $batch, $chapter, $onlyPublished) {
            $cLang = strtolower(isset($c['language']) ? $c['language'] : (isset($c['lang']) ? $c['lang'] : ''));
            $cSub = strtolower(isset($c['subject']) ? $c['subject'] : '');
            $cBatch = strtolower(isset($c['batch']) ? $c['batch'] : '');
            $cChap = strtolower(isset($c['chapter']) ? $c['chapter'] : '');
            $cStatus = normalizeChapterStatus(isset($c['status']) ? $c['status'] : 'ON');

            if ($onlyPublished && $cStatus !== 'ON') return false;
            if ($lang && $cLang !== $lang) return false;
            if ($subject && $cSub !== $subject) return false;
            if ($batch && $cBatch !== $batch) return false;
            if ($chapter && $cChap !== $chapter) return false;

            return true;
        }));

        echo json_encode([
            'success' => true,
            'count' => count($filtered),
            'data' => $filtered
        ]);
        exit();
    }

    // ==========================================
    // WRITE OPERATIONS: REQUIRE ADMIN TOKEN
    // ==========================================
    validateAdminAuth();

    $rawInput = file_get_contents('php://input');
    $data = json_decode($rawInput, true);

    $chapters = readChaptersFromJSON(DATA_FILE_PATH);

    // ==========================================
    // POST: Create New Chapter, Reorder, Import CSV, or Delete Fallback
    // ==========================================
    if ($method === 'POST') {
        if (!$data) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid JSON input.']);
            exit();
        }

        // Action: Reorder
        if (isset($data['action']) && $data['action'] === 'reorder') {
            if (!isset($data['chapters']) || !is_array($data['chapters'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Chapters array is required for reordering.']);
                exit();
            }
            writeChaptersToJSON(DATA_FILE_PATH, $data['chapters']);
            echo json_encode(['success' => true, 'message' => 'Chapters reordered successfully.']);
            exit();
        }

        // Action: Import CSV into JSON
        if (isset($data['action']) && $data['action'] === 'import_csv') {
            if (empty($data['csvContent'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'CSV content is required for import.']);
                exit();
            }
            $lines = preg_split('/\r\n|\r|\n/', trim($data['csvContent']));
            if (count($lines) < 2) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'CSV file is empty or missing headers.']);
                exit();
            }
            $headers = str_getcsv(trim(array_shift($lines)));
            $headers = array_map(function($h) { return strtolower(trim($h)); }, $headers);
            $importedChapters = [];
            foreach ($lines as $line) {
                $line = trim($line);
                if ($line === '' || $line[0] === '#') continue;
                $values = str_getcsv($line);
                $entry = [];
                foreach ($headers as $index => $header) {
                    $entry[$header] = isset($values[$index]) ? trim($values[$index]) : '';
                }
                if (!empty($entry['chapter'])) {
                    $entry['status'] = normalizeChapterStatus($entry['status'] ?? 'ON');
                    if (empty($entry['docx_url'])) {
                        $entry['docx_url'] = $entry['url'] ?? $entry['doc_url'] ?? '';
                    }
                    if (empty($entry['video_url']) && !empty($entry['youtube_url'])) {
                        $entry['video_url'] = $entry['youtube_url'];
                    }
                    if (empty($entry['external_url'])) {
                        $entry['external_url'] = $entry['pdf_url'] ?? $entry['link_url'] ?? '';
                    }
                    unset($entry['url']);
                    unset($entry['doc_url']);
                    unset($entry['pdf_url']);
                    unset($entry['link_url']);
                    $importedChapters[] = $entry;
                }
            }
            writeChaptersToJSON(DATA_FILE_PATH, $importedChapters);

            // Automatically sync master data with newly imported chapters
            $masterFilePath = defined('MASTER_FILE_PATH') ? MASTER_FILE_PATH : (__DIR__ . '/data/master_data.json');
            $masterData = file_exists($masterFilePath) ? (json_decode(@file_get_contents($masterFilePath), true) ?: []) : [];
            if (syncMasterDataWithChapters($masterData, $importedChapters)) {
                @file_put_contents($masterFilePath, json_encode($masterData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
                $altMaster = dirname(dirname(__DIR__)) . '/dist/api/data/master_data.json';
                if (is_dir(dirname($altMaster))) {
                    @file_put_contents($altMaster, json_encode($masterData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
                }
            }

            echo json_encode(['success' => true, 'message' => count($importedChapters) . ' chapters imported successfully into JSON database.', 'count' => count($importedChapters)]);
            exit();
        }

        // Action: Delete (POST fallback)
        if (isset($data['action']) && $data['action'] === 'delete') {
            $lang = strtolower(trim($data['language'] ?? $data['lang'] ?? ''));
            $subject = strtolower(trim($data['subject'] ?? ''));
            $batch = strtolower(trim($data['batch'] ?? ''));
            $chapter = strtolower(trim($data['chapter'] ?? ''));

            if (!$chapter) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Chapter identifier is required to delete.']);
                exit();
            }

            $initialCount = count($chapters);
            $chapters = array_values(array_filter($chapters, function($c) use ($lang, $subject, $batch, $chapter) {
                $cLang = strtolower(trim($c['language'] ?? $c['lang'] ?? ''));
                $cSub = strtolower(trim($c['subject'] ?? ''));
                $cBatch = strtolower(trim($c['batch'] ?? ''));
                $cChap = strtolower(trim($c['chapter'] ?? ''));

                $matchLang = !$lang || $cLang === $lang;
                $matchSub = !$subject || $cSub === $subject;
                $matchBatch = !$batch || $cBatch === $batch;
                $matchChap = $cChap === $chapter;

                return !($matchLang && $matchSub && $matchBatch && $matchChap);
            }));

            if (count($chapters) === $initialCount) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Chapter not found to delete.']);
                exit();
            }

            writeChaptersToJSON(DATA_FILE_PATH, $chapters);
            echo json_encode(['success' => true, 'message' => 'Chapter deleted successfully.']);
            exit();
        }

        // Action: Create Chapter
        $language = strtolower(trim($data['language'] ?? $data['lang'] ?? ''));
        $subject = strtolower(trim($data['subject'] ?? ''));
        $batch = trim($data['batch'] ?? '');
        $chapter = trim($data['chapter'] ?? '');
        $title = trim($data['title'] ?? '');
        $docx_url = trim($data['docx_url'] ?? $data['url'] ?? $data['doc_url'] ?? '');
        $video_url = trim($data['video_url'] ?? $data['youtube_url'] ?? '');
        $external_url = trim($data['external_url'] ?? $data['pdf_url'] ?? $data['link_url'] ?? '');
        $status = normalizeChapterStatus($data['status'] ?? 'ON');

        if (!$language || !$subject || !$batch || !$chapter) {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'message' => 'Missing required fields: language, subject, batch, chapter.'
            ]);
            exit();
        }

        $external_links = isset($data['external_links']) && is_array($data['external_links']) ? $data['external_links'] : [];
        if (empty($external_links) && !empty($external_url)) {
            $defTitle = preg_match('/\.pdf(\?|$)/i', $external_url) ? 'PDF' : 'Study Resource';
            $external_links = [['title' => $defTitle, 'url' => $external_url]];
        }

        $newChapter = [
            'language' => $language,
            'subject' => $subject,
            'batch' => $batch,
            'chapter' => $chapter,
            'title' => $title,
            'docx_url' => $docx_url,
            'video_url' => $video_url,
            'external_url' => $external_url,
            'external_links' => $external_links,
            'status' => $status
        ];

        // Check duplicate on creating new chapter
        foreach ($chapters as $c) {
            $cLang = strtolower($c['language'] ?? $c['lang'] ?? '');
            $cSub = strtolower($c['subject'] ?? '');
            $cBatch = strtolower($c['batch'] ?? '');
            $cChap = strtolower($c['chapter'] ?? '');

            if ($cLang === $language && $cSub === $subject && $cBatch === strtolower($batch) && $cChap === strtolower($chapter)) {
                http_response_code(409);
                echo json_encode([
                    'success' => false,
                    'message' => "Chapter '{$chapter}' already exists for {$language} > {$subject} > {$batch}. Please choose a unique Chapter ID or Edit the existing one."
                ]);
                exit();
            }
        }

        $chapters[] = $newChapter;
        writeChaptersToJSON(DATA_FILE_PATH, $chapters);

        http_response_code(201);
        echo json_encode([
            'success' => true,
            'message' => "Chapter '{$chapter}' created successfully.",
            'data' => $newChapter
        ]);
        exit();
    }

    // ==========================================
    // PUT: Update Existing Chapter
    // ==========================================
    if ($method === 'PUT') {
        if (!$data || (!isset($data['original']) && !isset($data['chapter']))) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Original identifier and updated data are required.']);
            exit();
        }

        $orig = isset($data['original']) ? $data['original'] : $data;
        $updated = isset($data['updated']) ? $data['updated'] : $data;

        $origLang = strtolower(trim($orig['language'] ?? $orig['lang'] ?? ''));
        $origSub = strtolower(trim($orig['subject'] ?? ''));
        $origBatch = strtolower(trim($orig['batch'] ?? ''));
        $origChap = strtolower(trim($orig['chapter'] ?? ''));

        $foundIndex = -1;
        // Pass 1: exact match on all 4 fields
        foreach ($chapters as $index => $c) {
            $cLang = strtolower(trim($c['language'] ?? $c['lang'] ?? ''));
            $cSub = strtolower(trim($c['subject'] ?? ''));
            $cBatch = strtolower(trim($c['batch'] ?? ''));
            $cChap = strtolower(trim($c['chapter'] ?? ''));

            if ($cLang === $origLang && $cSub === $origSub && $cBatch === $origBatch && $cChap === $origChap) {
                $foundIndex = $index;
                break;
            }
        }

        // Pass 2: fallback match on chapter + batch
        if ($foundIndex === -1 && $origChap !== '') {
            foreach ($chapters as $index => $c) {
                $cChap = strtolower(trim($c['chapter'] ?? ''));
                $cBatch = strtolower(trim($c['batch'] ?? ''));
                if ($cChap === $origChap && (!$origBatch || $cBatch === $origBatch)) {
                    $foundIndex = $index;
                    break;
                }
            }
        }

        // Pass 3: fallback match on chapter only (if unique)
        if ($foundIndex === -1 && $origChap !== '') {
            foreach ($chapters as $index => $c) {
                $cChap = strtolower(trim($c['chapter'] ?? ''));
                if ($cChap === $origChap) {
                    $foundIndex = $index;
                    break;
                }
            }
        }

        if ($foundIndex === -1) {
            http_response_code(404);
            echo json_encode([
                'success' => false, 
                'message' => "Chapter '{$origChap}' to update was not found in registry."
            ]);
            exit();
        }

        $existing = $chapters[$foundIndex];

        $external_url = trim(isset($updated['external_url']) ? $updated['external_url'] : (isset($updated['pdf_url']) ? $updated['pdf_url'] : (isset($updated['link_url']) ? $updated['link_url'] : ($existing['external_url'] ?? $existing['pdf_url'] ?? $existing['link_url'] ?? ''))));
        $external_links = isset($updated['external_links']) && is_array($updated['external_links']) ? $updated['external_links'] : ($existing['external_links'] ?? []);
        if (empty($external_links) && !empty($external_url)) {
            $defTitle = preg_match('/\.pdf(\?|$)/i', $external_url) ? 'PDF' : 'Study Resource';
            $external_links = [['title' => $defTitle, 'url' => $external_url]];
        }

        $chapters[$foundIndex] = [
            'language' => strtolower(trim($updated['language'] ?? $updated['lang'] ?? $existing['language'] ?? $existing['lang'] ?? '')),
            'subject' => strtolower(trim($updated['subject'] ?? $existing['subject'] ?? '')),
            'batch' => trim($updated['batch'] ?? $existing['batch'] ?? ''),
            'chapter' => trim($updated['chapter'] ?? $existing['chapter'] ?? ''),
            'title' => trim($updated['title'] ?? $existing['title'] ?? ''),
            'docx_url' => trim(isset($updated['docx_url']) ? $updated['docx_url'] : (isset($updated['url']) ? $updated['url'] : (isset($updated['doc_url']) ? $updated['doc_url'] : ($existing['docx_url'] ?? $existing['url'] ?? $existing['doc_url'] ?? '')))),
            'video_url' => trim(isset($updated['video_url']) ? $updated['video_url'] : (isset($updated['youtube_url']) ? $updated['youtube_url'] : ($existing['video_url'] ?? $existing['youtube_url'] ?? ''))),
            'external_url' => $external_url,
            'external_links' => $external_links,
            'status' => normalizeChapterStatus($updated['status'] ?? $existing['status'] ?? 'ON')
        ];

        writeChaptersToJSON(DATA_FILE_PATH, $chapters);

        echo json_encode([
            'success' => true, 
            'message' => 'Chapter updated successfully.', 
            'data' => $chapters[$foundIndex]
        ]);
        exit();
    }

    // ==========================================
    // PATCH: Toggle Status (ON / OFF)
    // ==========================================
    if ($method === 'PATCH') {
        if (!$data || !isset($data['chapter']) || !isset($data['language']) || !isset($data['subject']) || !isset($data['batch'])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Identifiers are required to toggle status.']);
            exit();
        }

        $targetLang = strtolower(trim($data['language']));
        $targetSub = strtolower(trim($data['subject']));
        $targetBatch = strtolower(trim($data['batch']));
        $targetChap = strtolower(trim($data['chapter']));
        $newStatus = normalizeChapterStatus($data['status'] ?? 'ON');

        $found = false;
        foreach ($chapters as &$c) {
            if (strtolower($c['language']) === $targetLang &&
                strtolower($c['subject']) === $targetSub &&
                strtolower($c['batch']) === $targetBatch &&
                strtolower($c['chapter']) === $targetChap) {
                $c['status'] = $newStatus;
                $found = true;
                break;
            }
        }

        if (!$found) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Chapter not found.']);
            exit();
        }

        writeChaptersToJSON(DATA_FILE_PATH, $chapters);
        echo json_encode(['success' => true, 'message' => "Chapter status updated to {$newStatus}."]);
        exit();
    }

    // ==========================================
    // DELETE: Remove Chapter (HTTP DELETE method)
    // ==========================================
    if ($method === 'DELETE') {
        $lang = strtolower(trim($_GET['lang'] ?? $_GET['language'] ?? $data['language'] ?? $data['lang'] ?? ''));
        $subject = strtolower(trim($_GET['subject'] ?? $data['subject'] ?? ''));
        $batch = strtolower(trim($_GET['batch'] ?? $data['batch'] ?? ''));
        $chapter = strtolower(trim($_GET['chapter'] ?? $data['chapter'] ?? ''));

        if (!$chapter) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Chapter ID is required to delete.']);
            exit();
        }

        $initialCount = count($chapters);
        $chapters = array_values(array_filter($chapters, function($c) use ($lang, $subject, $batch, $chapter) {
            $cLang = strtolower(trim($c['language'] ?? $c['lang'] ?? ''));
            $cSub = strtolower(trim($c['subject'] ?? ''));
            $cBatch = strtolower(trim($c['batch'] ?? ''));
            $cChap = strtolower(trim($c['chapter'] ?? ''));

            $matchLang = !$lang || $cLang === $lang;
            $matchSub = !$subject || $cSub === $subject;
            $matchBatch = !$batch || $cBatch === $batch;
            $matchChap = $cChap === $chapter;

            return !($matchLang && $matchSub && $matchBatch && $matchChap);
        }));

        if (count($chapters) === $initialCount) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Chapter not found to delete.']);
            exit();
        }

        writeChaptersToJSON(DATA_FILE_PATH, $chapters);
        echo json_encode(['success' => true, 'message' => 'Chapter deleted successfully.']);
        exit();
    }

    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed.']);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error: ' . $e->getMessage()]);
}
