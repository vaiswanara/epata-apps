<?php
/**
 * e-PATA Study Reader - Master Data API (Languages, Subjects, Batches)
 * High-Performance SQLite Backend with Dual-Sync Backups
 */

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

function fetchMasterDataFromDB(PDO $db) {
    $languages = $db->query('SELECT id, name, sort_order, status FROM languages ORDER BY sort_order ASC, id ASC')->fetchAll();
    $subjects = $db->query('SELECT id, language_id as language, name, sort_order, status FROM subjects ORDER BY sort_order ASC, id ASC')->fetchAll();
    $batches = $db->query('SELECT id, language_id as language, subject_id as subject, name, sort_order, status FROM batches ORDER BY sort_order ASC, id ASC')->fetchAll();

    return [
        'languages' => $languages,
        'subjects' => $subjects,
        'batches' => $batches
    ];
}

function syncSecondaryMasterBackups(PDO $db) {
    try {
        $master = fetchMasterDataFromDB($db);
        $encoded = json_encode($master, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

        $targets = [
            getDataDirectory() . '/master_data.json',
            __DIR__ . '/data/master_data.json',
            dirname(dirname(__DIR__)) . '/api/data/master_data.json',
            dirname(dirname(__DIR__)) . '/dist/api/data/master_data.json'
        ];

        $seen = [];
        foreach ($targets as $t) {
            $dir = dirname($t);
            $realDir = realpath($dir);
            if ($realDir && !isset($seen[$realDir]) && is_dir($realDir)) {
                $seen[$realDir] = true;
                @file_put_contents($realDir . '/master_data.json', $encoded, LOCK_EX);
            }
        }
    } catch (Exception $e) {
        error_log('Master data secondary backup failed: ' . $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

try {
    $db = getDB();

    // ==========================================
    // GET: Public Master Data
    // ==========================================
    if ($method === 'GET') {
        $master = fetchMasterDataFromDB($db);
        echo json_encode([
            'success' => true,
            'data' => $master
        ]);
        exit();
    }

    // ==========================================
    // WRITE: Requires Admin Authentication
    // ==========================================
    validateAdminAuth();

    $rawInput = file_get_contents('php://input');
    $body = json_decode($rawInput, true);

    if (!$body || !isset($body['entity'])) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Entity type (languages, subjects, batches) is required.']);
        exit();
    }

    $entity = strtolower(trim($body['entity']));
    if (!in_array($entity, ['languages', 'subjects', 'batches'])) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid entity type.']);
        exit();
    }

    $action = isset($body['action']) ? strtolower(trim($body['action'])) : 'save';

    // 1. SAVE (Add or Edit)
    if ($action === 'save') {
        $item = isset($body['data']) ? $body['data'] : null;
        $origId = isset($body['originalId']) ? trim($body['originalId']) : null;

        if (!$item || empty($item['id']) || empty($item['name'])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'ID and Name are required.']);
            exit();
        }

        $id = strtolower(trim($item['id']));
        $name = trim($item['name']);
        $status = isset($item['status']) ? strtolower(trim($item['status'])) : 'active';
        $origLang = isset($body['originalLanguage']) ? strtolower(trim($body['originalLanguage'])) : null;
        $origSub = isset($body['originalSubject']) ? strtolower(trim($body['originalSubject'])) : null;

        if ($entity === 'languages') {
            if ($origId) {
                $stmt = $db->prepare('UPDATE languages SET id = ?, name = ?, status = ? WHERE id = ?');
                $stmt->execute([$id, $name, $status, $origId]);
            } else {
                $check = $db->prepare('SELECT COUNT(*) FROM languages WHERE id = ?');
                $check->execute([$id]);
                if ($check->fetchColumn() > 0) {
                    http_response_code(409);
                    echo json_encode(['success' => false, 'message' => "Language ID '{$id}' already exists."]);
                    exit();
                }
                $maxOrder = $db->query('SELECT COALESCE(MAX(sort_order), -1) + 1 FROM languages')->fetchColumn();
                $stmt = $db->prepare('INSERT INTO languages (id, name, sort_order, status) VALUES (?, ?, ?, ?)');
                $stmt->execute([$id, $name, $maxOrder, $status]);
            }
        } elseif ($entity === 'subjects') {
            $lang = strtolower(trim($item['language'] ?? 'kannada'));
            $oldLang = $origLang ?: $lang;
            if ($origId) {
                $stmt = $db->prepare('UPDATE subjects SET id = ?, language_id = ?, name = ?, status = ? WHERE id = ? AND language_id = ?');
                $stmt->execute([$id, $lang, $name, $status, $origId, $oldLang]);
            } else {
                $check = $db->prepare('SELECT COUNT(*) FROM subjects WHERE id = ? AND language_id = ?');
                $check->execute([$id, $lang]);
                if ($check->fetchColumn() > 0) {
                    http_response_code(409);
                    echo json_encode(['success' => false, 'message' => "Subject ID '{$id}' already exists for language '{$lang}'."]);
                    exit();
                }
                $orderStmt = $db->prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 FROM subjects WHERE language_id = ?');
                $orderStmt->execute([$lang]);
                $maxOrder = $orderStmt->fetchColumn();

                $stmt = $db->prepare('INSERT INTO subjects (id, language_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?)');
                $stmt->execute([$id, $lang, $name, $maxOrder, $status]);
            }
        } elseif ($entity === 'batches') {
            $lang = strtolower(trim($item['language'] ?? 'kannada'));
            $sub = strtolower(trim($item['subject'] ?? 'astrology'));
            $oldLang = $origLang ?: $lang;
            $oldSub = $origSub ?: $sub;

            if ($origId) {
                $stmt = $db->prepare('UPDATE batches SET id = ?, language_id = ?, subject_id = ?, name = ?, status = ? WHERE id = ? AND language_id = ? AND subject_id = ?');
                $stmt->execute([$id, $lang, $sub, $name, $status, $origId, $oldLang, $oldSub]);
            } else {
                $check = $db->prepare('SELECT COUNT(*) FROM batches WHERE id = ? AND language_id = ? AND subject_id = ?');
                $check->execute([$id, $lang, $sub]);
                if ($check->fetchColumn() > 0) {
                    http_response_code(409);
                    echo json_encode(['success' => false, 'message' => "Batch ID '{$id}' already exists for this language and subject."]);
                    exit();
                }
                $orderStmt = $db->prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 FROM batches WHERE language_id = ? AND subject_id = ?');
                $orderStmt->execute([$lang, $sub]);
                $maxOrder = $orderStmt->fetchColumn();

                $stmt = $db->prepare('INSERT INTO batches (id, language_id, subject_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?, ?)');
                $stmt->execute([$id, $lang, $sub, $name, $maxOrder, $status]);
            }
        }

        syncSecondaryMasterBackups($db);
        echo json_encode(['success' => true, 'message' => "{$entity} item saved successfully."]);
        exit();
    }

    // 2. TOGGLE STATUS
    if ($action === 'toggle_status') {
        $id = isset($body['id']) ? strtolower(trim($body['id'])) : '';
        $lang = isset($body['language']) ? strtolower(trim($body['language'])) : null;
        $sub = isset($body['subject']) ? strtolower(trim($body['subject'])) : null;

        if ($entity === 'languages') {
            $db->prepare("UPDATE languages SET status = CASE WHEN status = 'active' THEN 'inactive' ELSE 'active' END WHERE id = ?")->execute([$id]);
        } elseif ($entity === 'subjects') {
            $db->prepare("UPDATE subjects SET status = CASE WHEN status = 'active' THEN 'inactive' ELSE 'active' END WHERE id = ? AND language_id = ?")->execute([$id, $lang]);
        } elseif ($entity === 'batches') {
            $db->prepare("UPDATE batches SET status = CASE WHEN status = 'active' THEN 'inactive' ELSE 'active' END WHERE id = ? AND language_id = ? AND subject_id = ?")->execute([$id, $lang, $sub]);
        }

        syncSecondaryMasterBackups($db);
        echo json_encode(['success' => true, 'message' => 'Status updated successfully.']);
        exit();
    }

    // 3. DELETE
    if ($action === 'delete') {
        $id = isset($body['id']) ? strtolower(trim($body['id'])) : '';
        $lang = isset($body['language']) ? strtolower(trim($body['language'])) : null;
        $sub = isset($body['subject']) ? strtolower(trim($body['subject'])) : null;

        if ($entity === 'languages') {
            $db->prepare("DELETE FROM languages WHERE id = ?")->execute([$id]);
        } elseif ($entity === 'subjects') {
            $db->prepare("DELETE FROM subjects WHERE id = ? AND language_id = ?")->execute([$id, $lang]);
        } elseif ($entity === 'batches') {
            $db->prepare("DELETE FROM batches WHERE id = ? AND language_id = ? AND subject_id = ?")->execute([$id, $lang, $sub]);
        }

        syncSecondaryMasterBackups($db);
        echo json_encode(['success' => true, 'message' => 'Item deleted successfully.']);
        exit();
    }

    // 4. REORDER
    if ($action === 'reorder') {
        $items = isset($body['items']) ? $body['items'] : null;
        if (!is_array($items)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Items array is required for reordering.']);
            exit();
        }

        $db->beginTransaction();
        try {
            foreach ($items as $idx => $it) {
                $id = strtolower(trim($it['id'] ?? ''));
                if ($entity === 'languages') {
                    $db->prepare('UPDATE languages SET sort_order = ? WHERE id = ?')->execute([$idx, $id]);
                } elseif ($entity === 'subjects') {
                    $lang = strtolower(trim($it['language'] ?? ''));
                    $db->prepare('UPDATE subjects SET sort_order = ? WHERE id = ? AND language_id = ?')->execute([$idx, $id, $lang]);
                } elseif ($entity === 'batches') {
                    $lang = strtolower(trim($it['language'] ?? ''));
                    $sub = strtolower(trim($it['subject'] ?? ''));
                    $db->prepare('UPDATE batches SET sort_order = ? WHERE id = ? AND language_id = ? AND subject_id = ?')->execute([$idx, $id, $lang, $sub]);
                }
            }
            $db->commit();
            syncSecondaryMasterBackups($db);
            echo json_encode(['success' => true, 'message' => ucfirst($entity) . ' reordered successfully.']);
            exit();
        } catch (Exception $e) {
            $db->rollBack();
            throw $e;
        }
    }

    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Unknown action.']);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error: ' . $e->getMessage()]);
}
