<?php
/**
 * e-PATA Study Reader - Chapters CRUD API
 * High-Performance SQLite Backend with Automatic CSV & JSON Dual-Sync
 */

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

function normalizeChapterStatus($status) {
    $s = strtoupper(trim((string)$status));
    if ($s === 'OFF' || $s === 'DRAFT' || $s === 'INACTIVE' || $s === '0' || $s === 'FALSE') {
        return 'OFF';
    }
    return 'ON';
}

function formatChapterOutput($row) {
    $row['status'] = normalizeChapterStatus($row['status'] ?? 'ON');
    $row['topic'] = trim($row['topic'] ?? '');
    $row['sub_topic'] = trim($row['sub_topic'] ?? '');
    $row['transcript_url'] = trim($row['transcript_url'] ?? '');
    $extUrl = trim($row['external_url'] ?? '');
    $links = [];
    if (!empty($extUrl)) {
        $defTitle = preg_match('/\.pdf(\?|$)/i', $extUrl) ? 'PDF' : 'Study Resource';
        $links = [['title' => $defTitle, 'url' => $extUrl]];
    }
    $row['external_links'] = $links;
    return $row;
}

$method = $_SERVER['REQUEST_METHOD'];

try {
    $db = getDB();

    // ==========================================
    // GET: Public or Filtered Chapters List
    // ==========================================
    if ($method === 'GET') {
        $lang = isset($_GET['lang']) ? strtolower(trim($_GET['lang'])) : (isset($_GET['language']) ? strtolower(trim($_GET['language'])) : '');
        $subject = isset($_GET['subject']) ? strtolower(trim($_GET['subject'])) : '';
        $batch = isset($_GET['batch']) ? strtolower(trim($_GET['batch'])) : '';
        $chapter = isset($_GET['chapter']) ? strtolower(trim($_GET['chapter'])) : '';
        $topic = isset($_GET['topic']) ? trim($_GET['topic']) : '';
        $subTopic = isset($_GET['sub_topic']) ? trim($_GET['sub_topic']) : '';
        $onlyPublished = isset($_GET['published']) ? filter_var($_GET['published'], FILTER_VALIDATE_BOOLEAN) : false;

        $sql = 'SELECT id, chapter, title, language, subject, batch, topic, sub_topic, docx_url, video_url, external_url, transcript_url, sort_order, status 
                FROM chapters WHERE 1=1';
        $params = [];

        if ($lang) {
            $sql .= ' AND LOWER(language) = :lang';
            $params[':lang'] = $lang;
        }
        if ($subject) {
            $sql .= ' AND LOWER(subject) = :subject';
            $params[':subject'] = $subject;
        }
        if ($batch) {
            $sql .= ' AND LOWER(batch) = :batch';
            $params[':batch'] = $batch;
        }
        if ($chapter) {
            $sql .= ' AND LOWER(chapter) = :chapter';
            $params[':chapter'] = $chapter;
        }
        if ($topic) {
            $sql .= ' AND LOWER(topic) = :topic';
            $params[':topic'] = strtolower($topic);
        }
        if ($subTopic) {
            $sql .= ' AND LOWER(sub_topic) = :sub_topic';
            $params[':sub_topic'] = strtolower($subTopic);
        }
        if ($onlyPublished) {
            $sql .= " AND status = 'ON'";
        }

        $sql .= ' ORDER BY sort_order ASC, id ASC';

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $formatted = array_map('formatChapterOutput', $rows);

        $response = [
            'success' => true,
            'count' => count($formatted),
            'data' => $formatted
        ];

        if (isset($_GET['debug'])) {
            $response['debug'] = [
                'resolved_data_dir' => getDataDirectory(),
                'db_path' => getDBPath(),
                'db_exists' => file_exists(getDBPath()),
                'db_size' => @filesize(getDBPath()),
                'doc_root' => $_SERVER['DOCUMENT_ROOT'] ?? '',
                'dir' => __DIR__
            ];
        }

        echo json_encode($response);
        exit();
    }

    // ==========================================
    // WRITE OPERATIONS: REQUIRE ADMIN TOKEN
    // ==========================================
    validateAdminAuth();

    $rawInput = file_get_contents('php://input');
    $data = json_decode($rawInput, true);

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

            $db->beginTransaction();
            try {
                $stmt = $db->prepare('
                    UPDATE chapters 
                    SET sort_order = :order 
                    WHERE LOWER(chapter) = :chapter 
                      AND LOWER(language) = :lang 
                      AND LOWER(subject) = :sub 
                      AND LOWER(batch) = :batch
                ');
                foreach ($data['chapters'] as $idx => $c) {
                    $stmt->execute([
                        ':order' => $idx,
                        ':chapter' => strtolower(trim($c['chapter'] ?? '')),
                        ':lang' => strtolower(trim($c['language'] ?? $c['lang'] ?? '')),
                        ':sub' => strtolower(trim($c['subject'] ?? '')),
                        ':batch' => strtolower(trim($c['batch'] ?? ''))
                    ]);
                }
                $db->commit();
                syncSecondaryBackups($db);
                echo json_encode(['success' => true, 'message' => 'Chapters reordered successfully.']);
                exit();
            } catch (Exception $e) {
                $db->rollBack();
                throw $e;
            }
        }

        // Action: Import CSV into SQLite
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
                    if (empty($entry['transcript_url'])) {
                        $entry['transcript_url'] = $entry['transcript'] ?? $entry['subtitle_url'] ?? $entry['subtitles'] ?? '';
                    }
                    $importedChapters[] = $entry;
                }
            }

            if (empty($importedChapters)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'No valid chapter rows found in CSV.']);
                exit();
            }

            $db->beginTransaction();
            try {
                // Clear existing and bulk insert in single transaction
                $db->exec('DELETE FROM chapters');
                $stmt = $db->prepare('
                    INSERT INTO chapters (chapter, title, language, subject, batch, topic, sub_topic, docx_url, video_url, external_url, transcript_url, sort_order, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ');
                foreach ($importedChapters as $idx => $c) {
                    $stmt->execute([
                        trim($c['chapter']),
                        trim($c['title'] ?? ''),
                        strtolower(trim($c['language'] ?? 'kannada')),
                        strtolower(trim($c['subject'] ?? 'ast-kn')),
                        trim($c['batch'] ?? '2025'),
                        trim($c['topic'] ?? ''),
                        trim($c['sub_topic'] ?? ''),
                        trim($c['docx_url'] ?? ''),
                        trim($c['video_url'] ?? ''),
                        trim($c['external_url'] ?? ''),
                        trim($c['transcript_url'] ?? ''),
                        $idx,
                        normalizeChapterStatus($c['status'] ?? 'ON')
                    ]);
                }
                $db->commit();
                syncSecondaryBackups($db);

                echo json_encode([
                    'success' => true,
                    'message' => count($importedChapters) . ' chapters imported successfully into SQLite database.',
                    'count' => count($importedChapters)
                ]);
                exit();
            } catch (Exception $e) {
                $db->rollBack();
                throw $e;
            }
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

            $delStmt = $db->prepare('
                DELETE FROM chapters 
                WHERE LOWER(chapter) = :chapter
                  AND (:lang = "" OR LOWER(language) = :lang)
                  AND (:sub = "" OR LOWER(subject) = :sub)
                  AND (:batch = "" OR LOWER(batch) = :batch)
            ');
            $delStmt->execute([
                ':chapter' => $chapter,
                ':lang' => $lang,
                ':sub' => $subject,
                ':batch' => $batch
            ]);

            if ($delStmt->rowCount() === 0) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Chapter not found to delete.']);
                exit();
            }

            syncSecondaryBackups($db);
            echo json_encode(['success' => true, 'message' => 'Chapter deleted successfully.']);
            exit();
        }

        // Action: Create Chapter
        $language = strtolower(trim($data['language'] ?? $data['lang'] ?? ''));
        $subject = strtolower(trim($data['subject'] ?? ''));
        $batch = trim($data['batch'] ?? '');
        $chapter = trim($data['chapter'] ?? '');
        $title = trim($data['title'] ?? '');
        $topic = trim($data['topic'] ?? '');
        $sub_topic = trim($data['sub_topic'] ?? '');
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

        // Duplicate check
        $checkStmt = $db->prepare('
            SELECT COUNT(*) FROM chapters 
            WHERE LOWER(language) = ? AND LOWER(subject) = ? AND LOWER(batch) = ? AND LOWER(chapter) = ?
        ');
        $checkStmt->execute([$language, $subject, strtolower($batch), strtolower($chapter)]);
        if ($checkStmt->fetchColumn() > 0) {
            http_response_code(409);
            echo json_encode([
                'success' => false,
                'message' => "Chapter '{$chapter}' already exists for {$language} > {$subject} > {$batch}. Please choose a unique Chapter ID or Edit the existing one."
            ]);
            exit();
        }

        // Max sort order
        $orderStmt = $db->prepare('
            SELECT COALESCE(MAX(sort_order), -1) + 1 FROM chapters 
            WHERE LOWER(language) = ? AND LOWER(subject) = ? AND LOWER(batch) = ?
        ');
        $orderStmt->execute([$language, $subject, strtolower($batch)]);
        $nextOrder = $orderStmt->fetchColumn();

        $insStmt = $db->prepare('
            INSERT INTO chapters (chapter, title, language, subject, batch, topic, sub_topic, docx_url, video_url, external_url, transcript_url, sort_order, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ');
        $insStmt->execute([
            $chapter,
            $title,
            $language,
            $subject,
            $batch,
            $topic,
            $sub_topic,
            $docx_url,
            $video_url,
            $external_url,
            $transcript_url,
            $nextOrder,
            $status
        ]);

        syncSecondaryBackups($db);

        $newChapter = formatChapterOutput([
            'id' => $db->lastInsertId(),
            'language' => $language,
            'subject' => $subject,
            'batch' => $batch,
            'chapter' => $chapter,
            'title' => $title,
            'topic' => $topic,
            'sub_topic' => $sub_topic,
            'docx_url' => $docx_url,
            'video_url' => $video_url,
            'external_url' => $external_url,
            'transcript_url' => $transcript_url,
            'status' => $status
        ]);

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

        // Find existing chapter
        $findStmt = $db->prepare('
            SELECT * FROM chapters 
            WHERE LOWER(chapter) = :chap 
              AND (:lang = "" OR LOWER(language) = :lang)
              AND (:sub = "" OR LOWER(subject) = :sub)
              AND (:batch = "" OR LOWER(batch) = :batch)
            LIMIT 1
        ');
        $findStmt->execute([
            ':chap' => $origChap,
            ':lang' => $origLang,
            ':sub' => $origSub,
            ':batch' => $origBatch
        ]);
        $existing = $findStmt->fetch();

        if (!$existing) {
            http_response_code(404);
            echo json_encode([
                'success' => false,
                'message' => "Chapter '{$origChap}' to update was not found in database."
            ]);
            exit();
        }

        $newLang = strtolower(trim($updated['language'] ?? $updated['lang'] ?? $existing['language']));
        $newSub = strtolower(trim($updated['subject'] ?? $existing['subject']));
        $newBatch = trim($updated['batch'] ?? $existing['batch']);
        $newChap = trim($updated['chapter'] ?? $existing['chapter']);
        $newTitle = trim($updated['title'] ?? $existing['title']);
        $newTopic = trim(isset($updated['topic']) ? $updated['topic'] : ($existing['topic'] ?? ''));
        $newSubTopic = trim(isset($updated['sub_topic']) ? $updated['sub_topic'] : ($existing['sub_topic'] ?? ''));
        $newDocx = trim(isset($updated['docx_url']) ? $updated['docx_url'] : (isset($updated['url']) ? $updated['url'] : (isset($updated['doc_url']) ? $updated['doc_url'] : $existing['docx_url'])));
        $newVideo = trim(isset($updated['video_url']) ? $updated['video_url'] : (isset($updated['youtube_url']) ? $updated['youtube_url'] : $existing['video_url']));
        $newExt = trim(isset($updated['external_url']) ? $updated['external_url'] : (isset($updated['pdf_url']) ? $updated['pdf_url'] : (isset($updated['link_url']) ? $updated['link_url'] : $existing['external_url'])));
        $newTranscript = trim(isset($updated['transcript_url']) ? $updated['transcript_url'] : ($existing['transcript_url'] ?? ''));
        $newStatus = normalizeChapterStatus($updated['status'] ?? $existing['status']);

        $updStmt = $db->prepare('
            UPDATE chapters 
            SET language = ?, subject = ?, batch = ?, chapter = ?, title = ?, topic = ?, sub_topic = ?, docx_url = ?, video_url = ?, external_url = ?, transcript_url = ?, status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        ');
        $updStmt->execute([
            $newLang, $newSub, $newBatch, $newChap, $newTitle, $newTopic, $newSubTopic, $newDocx, $newVideo, $newExt, $newTranscript, $newStatus, $existing['id']
        ]);

        syncSecondaryBackups($db);

        $savedChapter = formatChapterOutput([
            'id' => $existing['id'],
            'language' => $newLang,
            'subject' => $newSub,
            'batch' => $newBatch,
            'chapter' => $newChap,
            'title' => $newTitle,
            'topic' => $newTopic,
            'sub_topic' => $newSubTopic,
            'docx_url' => $newDocx,
            'video_url' => $newVideo,
            'external_url' => $newExt,
            'transcript_url' => $newTranscript,
            'status' => $newStatus
        ]);

        echo json_encode([
            'success' => true,
            'message' => 'Chapter updated successfully.',
            'data' => $savedChapter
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

        $patchStmt = $db->prepare('
            UPDATE chapters 
            SET status = :status, updated_at = CURRENT_TIMESTAMP
            WHERE LOWER(language) = :lang 
              AND LOWER(subject) = :sub 
              AND LOWER(batch) = :batch 
              AND LOWER(chapter) = :chap
        ');
        $patchStmt->execute([
            ':status' => $newStatus,
            ':lang' => $targetLang,
            ':sub' => $targetSub,
            ':batch' => $targetBatch,
            ':chap' => $targetChap
        ]);

        if ($patchStmt->rowCount() === 0) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Chapter not found.']);
            exit();
        }

        syncSecondaryBackups($db);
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

        $delStmt = $db->prepare('
            DELETE FROM chapters 
            WHERE LOWER(chapter) = :chapter
              AND (:lang = "" OR LOWER(language) = :lang)
              AND (:sub = "" OR LOWER(subject) = :sub)
              AND (:batch = "" OR LOWER(batch) = :batch)
        ');
        $delStmt->execute([
            ':chapter' => $chapter,
            ':lang' => $lang,
            ':sub' => $subject,
            ':batch' => $batch
        ]);

        if ($delStmt->rowCount() === 0) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Chapter not found to delete.']);
            exit();
        }

        syncSecondaryBackups($db);
        echo json_encode(['success' => true, 'message' => 'Chapter deleted successfully.']);
        exit();
    }

    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed.']);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error: ' . $e->getMessage()]);
}
