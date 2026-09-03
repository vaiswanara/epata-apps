<?php
/**
 * e-PATA Study Reader - Master Data API (Languages, Subjects, Batches)
 */

require_once __DIR__ . '/config.php';

if (!defined('MASTER_FILE_PATH')) {
    define('MASTER_FILE_PATH', __DIR__ . '/data/master_data.json');
}

function readMasterData() {
    $master = ['languages' => [], 'subjects' => [], 'batches' => []];
    if (file_exists(MASTER_FILE_PATH)) {
        $content = @file_get_contents(MASTER_FILE_PATH);
        $data = json_decode($content, true);
        if (is_array($data)) $master = $data;
    }

    $chaptersFilePath = defined('DATA_FILE_PATH') ? DATA_FILE_PATH : (__DIR__ . '/data/chapters.json');
    if (file_exists($chaptersFilePath)) {
        $cContent = @file_get_contents($chaptersFilePath);
        $chapters = json_decode($cContent, true) ?: [];
        if (syncMasterDataWithChapters($master, $chapters)) {
            writeMasterData($master);
        }
    }

    return $master;
}

function writeMasterData($data) {
    if (file_exists(MASTER_FILE_PATH)) {
        @copy(MASTER_FILE_PATH, dirname(MASTER_FILE_PATH) . '/master_data.backup.json');
    }
    file_put_contents(MASTER_FILE_PATH, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);

    // Auto-sync paired master data file in local dev
    $altPaths = [
        dirname(dirname(__DIR__)) . '/api/data/master_data.json',
        dirname(dirname(__DIR__)) . '/dist/api/data/master_data.json'
    ];
    foreach ($altPaths as $alt) {
        $realAlt = realpath(dirname($alt));
        $realTarget = realpath(dirname(MASTER_FILE_PATH));
        if ($realAlt && $realAlt !== $realTarget && is_dir($realAlt)) {
            @file_put_contents($realAlt . '/master_data.json', json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
        }
    }
    return true;
}

$method = $_SERVER['REQUEST_METHOD'];

try {
    // ==========================================
    // GET: Public Master Data
    // ==========================================
    if ($method === 'GET') {
        $master = readMasterData();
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
    $master = readMasterData();
    if (!isset($master[$entity])) {
        $master[$entity] = [];
    }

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
        $extra = [];

        if ($entity === 'subjects') {
            $extra['language'] = !empty($item['language']) ? strtolower(trim($item['language'])) : 'all';
        }
        if ($entity === 'batches') {
            $extra['language'] = !empty($item['language']) ? strtolower(trim($item['language'])) : 'all';
            $extra['subject'] = !empty($item['subject']) ? strtolower(trim($item['subject'])) : 'all';
        }

        $newItem = array_merge(['id' => $id, 'name' => $name, 'status' => $status], $extra);

        if ($origId) {
            // Edit existing
            $foundIndex = -1;
            foreach ($master[$entity] as $index => $row) {
                if (strtolower($row['id']) === strtolower($origId)) {
                    $foundIndex = $index;
                    break;
                }
            }
            if ($foundIndex !== -1) {
                $master[$entity][$foundIndex] = $newItem;
            } else {
                $master[$entity][] = $newItem;
            }
        } else {
            // Create new (check duplicate)
            foreach ($master[$entity] as $row) {
                if (strtolower($row['id']) === $id) {
                    http_response_code(409);
                    echo json_encode(['success' => false, 'message' => "An item with ID '{$id}' already exists."]);
                    exit();
                }
            }
            $master[$entity][] = $newItem;
        }

        writeMasterData($master);
        echo json_encode(['success' => true, 'message' => "{$entity} item saved successfully.", 'data' => $newItem]);
        exit();
    }

    // 2. TOGGLE STATUS
    if ($action === 'toggle_status') {
        $id = isset($body['id']) ? strtolower(trim($body['id'])) : '';
        $found = false;
        foreach ($master[$entity] as &$row) {
            if (strtolower($row['id']) === $id) {
                $row['status'] = (strtolower($row['status'] ?? 'active') === 'active') ? 'inactive' : 'active';
                $found = true;
                break;
            }
        }
        if (!$found) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Item not found.']);
            exit();
        }
        writeMasterData($master);
        echo json_encode(['success' => true, 'message' => 'Status updated successfully.']);
        exit();
    }

    // 3. DELETE
    if ($action === 'delete') {
        $id = isset($body['id']) ? strtolower(trim($body['id'])) : '';
        $initial = count($master[$entity]);
        $master[$entity] = array_values(array_filter($master[$entity], function($row) use ($id) {
            return strtolower($row['id']) !== $id;
        }));

        if (count($master[$entity]) === $initial) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Item not found to delete.']);
            exit();
        }

        writeMasterData($master);
        echo json_encode(['success' => true, 'message' => 'Item deleted successfully.']);
        exit();
    }

    // 4. REORDER (Update list sequence)
    if ($action === 'reorder') {
        $items = isset($body['items']) ? $body['items'] : null;
        if (!is_array($items)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Items array is required for reordering.']);
            exit();
        }
        $master[$entity] = array_values($items);
        writeMasterData($master);
        echo json_encode(['success' => true, 'message' => ucfirst($entity) . ' reordered successfully.']);
        exit();
    }

    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Unknown action.']);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error: ' . $e->getMessage()]);
}
