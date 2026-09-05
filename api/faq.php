<?php
/**
 * e-PATA FAQ & Q&A Management API
 * SQLite Backend with Automatic JSON Dual-Sync
 */

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

function formatFaqOutput($row) {
    $qid = trim($row['question_id'] ?? '');
    $row['question_id'] = !empty($qid) ? $qid : ($row['id'] ?? '');
    $rawLinks = trim($row['external_links'] ?? '');
    $links = [];
    if (!empty($rawLinks)) {
        $decoded = json_decode($rawLinks, true);
        if (is_array($decoded)) {
            $links = $decoded;
        }
    }
    if (empty($links)) {
        $extUrl = trim($row['external_url'] ?? '');
        if (!empty($extUrl)) {
            $defTitle = preg_match('/\.pdf(\?|$)/i', $extUrl) ? 'PDF' : 'Study Resource';
            $links = [['title' => $defTitle, 'url' => $extUrl]];
        }
    }
    $row['external_links'] = $links;
    return $row;
}

function fetchFaqsFromDB(PDO $db, $params = []) {
    $sql = 'SELECT id, question_id, language, subject, batch, chapter, topic, sub_topic, question, answer, student_name, youtube_url, start_time, end_time, docx_url, pdf_url, external_url, external_links, sort_order, status, updated_at 
            FROM faqs WHERE 1=1';
    $binds = [];

    if (!empty($params['language'])) {
        $sql .= ' AND LOWER(language) = :language';
        $binds[':language'] = strtolower(trim($params['language']));
    }
    if (!empty($params['subject'])) {
        $sql .= ' AND LOWER(subject) = :subject';
        $binds[':subject'] = strtolower(trim($params['subject']));
    }
    if (!empty($params['batch'])) {
        $sql .= ' AND LOWER(batch) = :batch';
        $binds[':batch'] = strtolower(trim($params['batch']));
    }
    if (!empty($params['chapter'])) {
        $sql .= ' AND LOWER(chapter) = :chapter';
        $binds[':chapter'] = strtolower(trim($params['chapter']));
    }
    if (!empty($params['status'])) {
        $sql .= ' AND LOWER(status) = :status';
        $binds[':status'] = strtolower(trim($params['status']));
    }
    if (!empty($params['id'])) {
        $sql .= ' AND id = :id';
        $binds[':id'] = trim($params['id']);
    }

    $sql .= ' ORDER BY sort_order ASC, id ASC';
    $stmt = $db->prepare($sql);
    $stmt->execute($binds);
    $rows = $stmt->fetchAll();
    return array_map('formatFaqOutput', $rows);
}

$method = $_SERVER['REQUEST_METHOD'];

try {
    $db = getDB();

    // ==========================================
    // GET: Retrieve FAQs
    // ==========================================
    if ($method === 'GET') {
        $queryParams = [
            'language' => $_GET['lang'] ?? $_GET['language'] ?? '',
            'subject' => $_GET['subject'] ?? '',
            'batch' => $_GET['batch'] ?? '',
            'chapter' => $_GET['chapter'] ?? '',
            'status' => $_GET['status'] ?? '',
            'id' => $_GET['id'] ?? ''
        ];

        $faqs = fetchFaqsFromDB($db, $queryParams);

        // Fallback: If DB table is empty, seed from faqs.json if available
        if (empty($faqs) && empty($queryParams['language']) && empty($queryParams['subject'])) {
            $dataDir = getDataDirectory();
            $jsonFile = file_exists($dataDir . '/faqs.json') ? ($dataDir . '/faqs.json') : (__DIR__ . '/data/faqs.json');
            if (file_exists($jsonFile)) {
                $raw = json_decode(file_get_contents($jsonFile), true);
                if (!empty($raw) && is_array($raw)) {
                    $ins = $db->prepare('
                        INSERT OR REPLACE INTO faqs 
                        (id, question_id, language, subject, batch, chapter, topic, sub_topic, question, answer, student_name, youtube_url, start_time, end_time, docx_url, pdf_url, external_url, external_links, sort_order, status)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ');
                    foreach ($raw as $idx => $item) {
                        $fId = $item['id'] ?? ('faq_' . ($idx + 1));
                        $fQid = trim($item['question_id'] ?? '') ?: ('Q' . str_pad($idx + 1, 2, '0', STR_PAD_LEFT));
                        $extLinks = isset($item['external_links']) && is_array($item['external_links']) ? json_encode($item['external_links'], JSON_UNESCAPED_UNICODE) : '';
                        $ins->execute([
                            $fId,
                            $fQid,
                            strtolower($item['language'] ?? 'telugu'),
                            strtolower($item['subject'] ?? 'general'),
                            $item['batch'] ?? '2025',
                            $item['chapter'] ?? '',
                            $item['topic'] ?? 'General',
                            $item['sub_topic'] ?? '',
                            $item['question'] ?? '',
                            $item['answer'] ?? '',
                            $item['student_name'] ?? '',
                            $item['youtube_url'] ?? '',
                            $item['start_time'] ?? '',
                            $item['end_time'] ?? '',
                            $item['docx_url'] ?? '',
                            $item['pdf_url'] ?? '',
                            $item['external_url'] ?? '',
                            $extLinks,
                            $item['sort_order'] ?? ($idx + 1),
                            strtolower($item['status'] ?? 'active')
                        ]);
                    }
                    syncSecondaryFaqBackups($db);
                    $faqs = fetchFaqsFromDB($db, $queryParams);
                }
            }
        }

        echo json_encode([
            'success' => true,
            'count' => count($faqs),
            'data' => $faqs
        ]);
        exit();
    }

    // ==========================================
    // POST / PUT / DELETE: Admin Operations
    // ==========================================
    validateAdminAuth();

    $rawInput = file_get_contents('php://input');
    $body = json_decode($rawInput, true) ?: [];
    $action = $_GET['action'] ?? $body['action'] ?? '';

    if ($method === 'DELETE' || $action === 'delete') {
        $id = $_GET['id'] ?? $body['id'] ?? '';
        if (empty($id)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Missing question ID to delete.']);
            exit();
        }

        $stmt = $db->prepare('DELETE FROM faqs WHERE id = ?');
        $stmt->execute([$id]);
        syncSecondaryFaqBackups($db);

        echo json_encode([
            'success' => true,
            'message' => 'Question deleted successfully.'
        ]);
        exit();
    }

    if ($action === 'toggle_status') {
        $id = $body['id'] ?? '';
        $newStatus = strtolower(trim($body['status'] ?? ''));
        if (empty($id) || !in_array($newStatus, ['active', 'draft', 'inactive'])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid status toggle parameters.']);
            exit();
        }

        $stmt = $db->prepare('UPDATE faqs SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
        $stmt->execute([$newStatus, $id]);
        syncSecondaryFaqBackups($db);

        echo json_encode([
            'success' => true,
            'message' => "Question status updated to {$newStatus}."
        ]);
        exit();
    }

    if ($action === 'reorder') {
        $orderList = $body['order'] ?? [];
        if (!is_array($orderList)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid reorder array.']);
            exit();
        }

        $db->beginTransaction();
        try {
            $stmt = $db->prepare('UPDATE faqs SET sort_order = ? WHERE id = ?');
            foreach ($orderList as $idx => $id) {
                $stmt->execute([$idx + 1, $id]);
            }
            $db->commit();
            syncSecondaryFaqBackups($db);
            echo json_encode(['success' => true, 'message' => 'Questions reordered successfully.']);
        } catch (Exception $e) {
            $db->rollBack();
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Failed to update order: ' . $e->getMessage()]);
        }
        exit();
    }

    // CREATE or UPDATE Question
    $id = trim($body['id'] ?? '');
    $isUpdate = !empty($id) && ($action === 'update' || $method === 'PUT');

    if (!$isUpdate && empty($id)) {
        $id = 'faq_' . date('Ymd_His') . '_' . substr(md5(uniqid()), 0, 4);
    }

    $questionId = trim($body['question_id'] ?? '');
    if (empty($questionId)) {
        $questionId = $id;
    }

    $language = strtolower(trim($body['language'] ?? 'telugu'));
    $subject = strtolower(trim($body['subject'] ?? 'general'));
    $batch = trim($body['batch'] ?? '2025');
    $chapter = trim($body['chapter'] ?? '');
    $topic = trim($body['topic'] ?? 'General');
    $subTopic = trim($body['sub_topic'] ?? '');
    $question = trim($body['question'] ?? '');
    $answer = trim($body['answer'] ?? '');
    $studentName = trim($body['student_name'] ?? '');
    $youtubeUrl = trim($body['youtube_url'] ?? '');
    $startTime = trim($body['start_time'] ?? '');
    $endTime = trim($body['end_time'] ?? '');
    $docxUrl = trim($body['docx_url'] ?? '');
    $pdfUrl = trim($body['pdf_url'] ?? '');

    $extLinksArray = $body['external_links'] ?? [];
    if (!is_array($extLinksArray)) {
        $extLinksArray = [];
    }
    // Filter clean links
    $cleanLinks = [];
    foreach ($extLinksArray as $l) {
        if (is_array($l) && !empty($l['url'])) {
            $cleanLinks[] = [
                'title' => trim($l['title'] ?? ''),
                'url' => trim($l['url'])
            ];
        } else if (is_string($l) && !empty(trim($l))) {
            $cleanLinks[] = ['title' => 'Resource', 'url' => trim($l)];
        }
    }

    $externalUrl = trim($body['external_url'] ?? '');
    if (empty($externalUrl) && !empty($cleanLinks)) {
        $externalUrl = $cleanLinks[0]['url'];
    }
    if (empty($cleanLinks) && !empty($externalUrl)) {
        $defTitle = preg_match('/\.pdf(\?|$)/i', $externalUrl) ? 'PDF' : 'Study Resource';
        $cleanLinks = [['title' => $defTitle, 'url' => $externalUrl]];
    }
    $externalLinksJson = !empty($cleanLinks) ? json_encode($cleanLinks, JSON_UNESCAPED_UNICODE) : '';

    $sortOrder = intval($body['sort_order'] ?? 0);
    $status = strtolower(trim($body['status'] ?? 'active'));

    if (empty($question)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Question text is required.']);
        exit();
    }

    if ($isUpdate) {
        $stmt = $db->prepare('
            UPDATE faqs SET 
                question_id = ?, language = ?, subject = ?, batch = ?, chapter = ?, topic = ?, sub_topic = ?, 
                question = ?, answer = ?, student_name = ?, youtube_url = ?, start_time = ?, end_time = ?, 
                docx_url = ?, pdf_url = ?, external_url = ?, external_links = ?, sort_order = ?, status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        ');
        $stmt->execute([
            $questionId, $language, $subject, $batch, $chapter, $topic, $subTopic,
            $question, $answer, $studentName, $youtubeUrl, $startTime, $endTime,
            $docxUrl, $pdfUrl, $externalUrl, $externalLinksJson, $sortOrder, $status, $id
        ]);
        $msg = 'Question updated successfully.';
    } else {
        $stmt = $db->prepare('
            INSERT INTO faqs 
            (id, question_id, language, subject, batch, chapter, topic, sub_topic, question, answer, student_name, youtube_url, start_time, end_time, docx_url, pdf_url, external_url, external_links, sort_order, status, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ');
        $stmt->execute([
            $id, $questionId, $language, $subject, $batch, $chapter, $topic, $subTopic,
            $question, $answer, $studentName, $youtubeUrl, $startTime, $endTime,
            $docxUrl, $pdfUrl, $externalUrl, $externalLinksJson, $sortOrder, $status
        ]);
        $msg = 'Question created successfully.';
    }

    syncSecondaryFaqBackups($db);

    echo json_encode([
        'success' => true,
        'message' => $msg,
        'id' => $id
    ]);
    exit();

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Server error: ' . $e->getMessage()
    ]);
    exit();
}
