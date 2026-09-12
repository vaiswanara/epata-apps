<?php
/**
 * e-PATA - In-App Messages Management API
 * High-Performance SQLite Backend with JSON Backup Dual-Sync
 */

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

function fetchMessagesFromDB(PDO $db) {
    return $db->query('
        SELECT id, title, content, type, language, subject, batch, action_url, action_label, is_popup, popup_duration, status, banner_url, views_count, created_at, expires_at 
        FROM messages 
        ORDER BY created_at DESC
    ')->fetchAll();
}

function syncSecondaryMessagesBackups(PDO $db) {
    try {
        $messages = fetchMessagesFromDB($db);
        $encoded = json_encode($messages, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

        $targets = [
            getDataDirectory() . '/messages.json',
            __DIR__ . '/data/messages.json',
            dirname(dirname(__DIR__)) . '/api/data/messages.json',
            dirname(dirname(__DIR__)) . '/dist/api/data/messages.json'
        ];

        $seen = [];
        foreach ($targets as $t) {
            $real = realpath(dirname($t));
            if ($real && is_dir($real)) {
                $targetFile = $real . '/' . basename($t);
                if (!isset($seen[$targetFile])) {
                    $seen[$targetFile] = true;
                    @file_put_contents($targetFile, $encoded);
                }
            }
        }
    } catch (Exception $e) {
        error_log('Failed to sync secondary messages backups: ' . $e->getMessage());
    }
}

try {
    $db = getDB();
    $method = $_SERVER['REQUEST_METHOD'];

    // 1. GET - Fetch Messages
    if ($method === 'GET') {
        $lang = isset($_GET['language']) ? strtolower(trim($_GET['language'])) : '';
        $batch = isset($_GET['batch']) ? strtolower(trim($_GET['batch'])) : '';
        $status = isset($_GET['status']) ? strtolower(trim($_GET['status'])) : '';

        $query = 'SELECT id, title, content, type, language, subject, batch, action_url, action_label, is_popup, popup_duration, status, banner_url, views_count, created_at, expires_at FROM messages';
        $clauses = [];
        $params = [];

        if ($status !== '') {
            $clauses[] = 'LOWER(status) = ?';
            $params[] = $status;
        }

        if (!empty($clauses)) {
            $query .= ' WHERE ' . implode(' AND ', $clauses);
        }

        $query .= ' ORDER BY created_at DESC';

        $stmt = $db->prepare($query);
        $stmt->execute($params);
        $messages = $stmt->fetchAll();

        // If client requested specific language or batch, filter accordingly (allowing 'all')
        if ($lang || $batch) {
            $messages = array_values(array_filter($messages, function($m) use ($lang, $batch) {
                $mLang = strtolower(trim($m['language'] ?? 'all'));
                $mBatch = strtolower(trim($m['batch'] ?? 'all'));

                $langMatch = ($mLang === 'all' || !$lang || $mLang === $lang);
                $batchMatch = ($mBatch === 'all' || !$batch || $mBatch === $batch);
                return $langMatch && $batchMatch;
            }));
        }

        echo json_encode([
            'success' => true,
            'data' => $messages,
            'total' => count($messages)
        ], JSON_UNESCAPED_UNICODE);
        exit();
    }

    // 2. POST - Create / Update / Delete / Record View
    if ($method === 'POST') {
        $input = file_get_contents('php://input');
        $body = json_decode($input, true);

        if (!$body || !is_array($body)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid JSON request payload.']);
            exit();
        }

        $action = isset($body['action']) ? strtolower(trim($body['action'])) : 'save';

        // Record student view of message
        if ($action === 'record_view') {
            $id = isset($body['id']) ? trim($body['id']) : '';
            if ($id) {
                $stmt = $db->prepare('UPDATE messages SET views_count = COALESCE(views_count, 0) + 1 WHERE id = ?');
                $stmt->execute([$id]);
                syncSecondaryMessagesBackups($db);
                echo json_encode(['success' => true, 'message' => 'View recorded.']);
                exit();
            }
        }

        // Save (Insert or Update)
        if ($action === 'save') {
            $item = isset($body['message']) ? $body['message'] : $body;
            $id = isset($item['id']) && trim($item['id']) !== '' ? trim($item['id']) : ('msg_' . time() . '_' . rand(1000, 9999));
            $title = trim($item['title'] ?? '');
            $content = trim($item['content'] ?? '');
            $type = strtolower(trim($item['type'] ?? 'announcement'));
            $language = strtolower(trim($item['language'] ?? 'all'));
            $subject = strtolower(trim($item['subject'] ?? 'all'));
            $batch = strtolower(trim($item['batch'] ?? 'all'));
            $actionUrl = trim($item['action_url'] ?? $item['actionUrl'] ?? '');
            $actionLabel = trim($item['action_label'] ?? $item['actionLabel'] ?? '');
            $isPopup = isset($item['is_popup']) ? intval($item['is_popup']) : (isset($item['isPopup']) ? ($item['isPopup'] ? 1 : 0) : 1);
            $popupDuration = intval($item['popup_duration'] ?? $item['popupDuration'] ?? 0);
            $status = strtolower(trim($item['status'] ?? 'active'));
            $bannerUrl = trim($item['banner_url'] ?? $item['bannerUrl'] ?? '');
            $viewsCount = intval($item['views_count'] ?? $item['viewsCount'] ?? 0);
            $createdAt = !empty($item['created_at']) ? $item['created_at'] : (!empty($item['createdAt']) ? $item['createdAt'] : date('Y-m-d H:i:s'));
            $expiresAt = !empty($item['expires_at']) ? $item['expires_at'] : (!empty($item['expiresAt']) ? $item['expiresAt'] : null);

            if ($title === '' || $content === '') {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Message title and content are required.']);
                exit();
            }

            $check = $db->prepare('SELECT COUNT(*) FROM messages WHERE id = ?');
            $check->execute([$id]);

            if ($check->fetchColumn() > 0) {
                $stmt = $db->prepare('
                    UPDATE messages 
                    SET title = ?, content = ?, type = ?, language = ?, subject = ?, batch = ?, action_url = ?, action_label = ?, is_popup = ?, popup_duration = ?, status = ?, banner_url = ?, expires_at = ?
                    WHERE id = ?
                ');
                $stmt->execute([$title, $content, $type, $language, $subject, $batch, $actionUrl, $actionLabel, $isPopup, $popupDuration, $status, $bannerUrl, $expiresAt, $id]);
            } else {
                $stmt = $db->prepare('
                    INSERT INTO messages (id, title, content, type, language, subject, batch, action_url, action_label, is_popup, popup_duration, status, banner_url, views_count, created_at, expires_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ');
                $stmt->execute([$id, $title, $content, $type, $language, $subject, $batch, $actionUrl, $actionLabel, $isPopup, $popupDuration, $status, $bannerUrl, $viewsCount, $createdAt, $expiresAt]);
            }

            syncSecondaryMessagesBackups($db);
            echo json_encode([
                'success' => true,
                'message' => 'In-app message saved successfully.',
                'data' => [
                    'id' => $id,
                    'title' => $title,
                    'content' => $content,
                    'type' => $type,
                    'language' => $language,
                    'subject' => $subject,
                    'batch' => $batch,
                    'action_url' => $actionUrl,
                    'action_label' => $actionLabel,
                    'is_popup' => $isPopup,
                    'popup_duration' => $popupDuration,
                    'status' => $status,
                    'banner_url' => $bannerUrl,
                    'views_count' => $viewsCount,
                    'created_at' => $createdAt,
                    'expires_at' => $expiresAt
                ]
            ], JSON_UNESCAPED_UNICODE);
            exit();
        }

        // Delete
        if ($action === 'delete') {
            $id = isset($body['id']) ? trim($body['id']) : '';
            if (!$id) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Message ID is required for deletion.']);
                exit();
            }

            $stmt = $db->prepare('DELETE FROM messages WHERE id = ?');
            $stmt->execute([$id]);

            syncSecondaryMessagesBackups($db);
            echo json_encode(['success' => true, 'message' => 'Message deleted successfully.']);
            exit();
        }

        // Toggle Status
        if ($action === 'toggle_status') {
            $id = isset($body['id']) ? trim($body['id']) : '';
            $newStatus = isset($body['status']) ? strtolower(trim($body['status'])) : 'active';

            if (!$id) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Message ID is required.']);
                exit();
            }

            $stmt = $db->prepare('UPDATE messages SET status = ? WHERE id = ?');
            $stmt->execute([$newStatus, $id]);

            syncSecondaryMessagesBackups($db);
            echo json_encode(['success' => true, 'message' => 'Message status updated successfully.']);
            exit();
        }

        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid action specified.']);
        exit();
    }

    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed.']);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error: ' . $e->getMessage()]);
}
