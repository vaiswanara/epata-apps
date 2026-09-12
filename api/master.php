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
    $batches = $db->query('SELECT id, language_id as language, subject_id as subject, name, COALESCE(whatsapp_url, "") as whatsapp_url, COALESCE(start_date, "") as start_date, COALESCE(end_date, "") as end_date, sort_order, status FROM batches ORDER BY sort_order ASC, id ASC')->fetchAll();

    try {
        $db->exec("CREATE TABLE IF NOT EXISTS topics (
            id TEXT NOT NULL,
            name TEXT NOT NULL,
            language_id TEXT DEFAULT 'all',
            subject_id TEXT DEFAULT 'all',
            sort_order INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active',
            PRIMARY KEY (id, language_id, subject_id)
        );");

        $db->exec("CREATE TABLE IF NOT EXISTS sub_topics (
            id TEXT NOT NULL,
            topic_id TEXT NOT NULL,
            name TEXT NOT NULL,
            language_id TEXT DEFAULT 'all',
            subject_id TEXT DEFAULT 'all',
            sort_order INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active',
            PRIMARY KEY (id, topic_id)
        );");

        $topicCount = $db->query('SELECT COUNT(*) FROM topics')->fetchColumn();
        if ($topicCount == 0) {
            $db->exec("INSERT OR IGNORE INTO topics (id, name, language_id, subject_id, sort_order, status) VALUES ('General', 'General', 'all', 'all', 0, 'active')");
            $db->exec("INSERT OR IGNORE INTO sub_topics (id, topic_id, name, language_id, subject_id, sort_order, status) VALUES ('General', 'General', 'General', 'all', 'all', 0, 'active')");
        }

        $topics = $db->query('SELECT id, language_id as language, subject_id as subject, name, sort_order, status FROM topics ORDER BY sort_order ASC, id ASC')->fetchAll();
        $subTopics = $db->query('SELECT id, topic_id, language_id as language, subject_id as subject, name, sort_order, status FROM sub_topics ORDER BY sort_order ASC, id ASC')->fetchAll();
    } catch (Exception $e) {
        $topics = [['id' => 'General', 'name' => 'General', 'language' => 'all', 'subject' => 'all', 'sort_order' => 0, 'status' => 'active']];
        $subTopics = [['id' => 'General', 'topic_id' => 'General', 'name' => 'General', 'language' => 'all', 'subject' => 'all', 'sort_order' => 0, 'status' => 'active']];
    }

    $menuVisibility = null;
    try {
        $stmt = $db->query("SELECT value FROM system_settings WHERE key = 'menu_visibility'");
        $rawVis = $stmt ? $stmt->fetchColumn() : null;
        if ($rawVis) {
            $menuVisibility = json_decode($rawVis, true);
        }
    } catch (Exception $e) {}

    if (!$menuVisibility || !is_array($menuVisibility)) {
        $menuVisibility = [
            'sidebar' => [
                'home' => true,
                'dashboard' => true,
                'library' => true,
                'search' => true,
                'videos' => true,
                'live' => true,
                'register' => true,
                'faq' => true,
                'about' => true,
                'donate' => true,
                'install' => true
            ],
            'bottom' => [
                'menu' => true,
                'library' => true,
                'videos' => true,
                'live' => true,
                'search' => true
            ]
        ];
    }

    $pageAccess = null;
    try {
        $stmt = $db->query("SELECT value FROM system_settings WHERE key = 'page_access'");
        $rawAccess = $stmt ? $stmt->fetchColumn() : null;
        if ($rawAccess) {
            $pageAccess = json_decode($rawAccess, true);
        }
    } catch (Exception $e) {}

    if (!$pageAccess || !is_array($pageAccess)) {
        $pageAccess = [
            'dashboard' => true,
            'messages' => true,
            'live' => true
        ];
    }

    return [
        'languages' => $languages,
        'subjects' => $subjects,
        'batches' => $batches,
        'topics' => $topics,
        'sub_topics' => $subTopics,
        'menu_visibility' => $menuVisibility,
        'page_access' => $pageAccess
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
        echo json_encode(['success' => false, 'message' => 'Entity type is required.']);
        exit();
    }

    $entity = strtolower(trim($body['entity']));
    if ($entity === 'subtopics') $entity = 'sub_topics';

    // Handle Menu Visibility / General Settings
    if ($entity === 'menu_visibility' || $entity === 'settings') {
        $visData = isset($body['data']) ? $body['data'] : $body;
        $valStr = is_string($visData) ? $visData : json_encode($visData, JSON_UNESCAPED_UNICODE);
        $stmt = $db->prepare("INSERT OR REPLACE INTO system_settings (key, value) VALUES ('menu_visibility', ?)");
        $stmt->execute([$valStr]);
        syncSecondaryMasterBackups($db);

        // Also synchronize show_live_registration in students.db
        $parsed = is_array($visData) ? $visData : json_decode($valStr, true);
        if (isset($parsed['sidebar']['register'])) {
            try {
                $studentsDbPath = getDataDirectory() . '/students.db';
                if (file_exists($studentsDbPath)) {
                    $sdb = new PDO("sqlite:" . $studentsDbPath);
                    $sdb->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
                    $regVal = $parsed['sidebar']['register'] ? '1' : '0';
                    $sdb->prepare("INSERT OR REPLACE INTO registration_settings (key, value) VALUES ('show_live_registration', ?)")->execute([$regVal]);
                }
            } catch (Exception $e) {}
        }

        echo json_encode([
            'success' => true,
            'message' => 'Menu visibility settings saved successfully.',
            'data' => is_string($visData) ? json_decode($visData, true) : $visData
        ]);
        exit();
    }

    // Handle Page Access / Protected Pages Settings
    if ($entity === 'page_access' || $entity === 'page_protection') {
        $accessData = isset($body['data']) ? $body['data'] : $body;
        $valStr = is_string($accessData) ? $accessData : json_encode($accessData, JSON_UNESCAPED_UNICODE);
        $stmt = $db->prepare("INSERT OR REPLACE INTO system_settings (key, value) VALUES ('page_access', ?)");
        $stmt->execute([$valStr]);
        syncSecondaryMasterBackups($db);

        echo json_encode([
            'success' => true,
            'message' => 'Page access settings saved successfully.',
            'data' => is_string($accessData) ? json_decode($accessData, true) : $accessData
        ]);
        exit();
    }

    if (!in_array($entity, ['languages', 'subjects', 'batches', 'topics', 'sub_topics'])) {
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

        $id = trim($item['id']);
        $name = trim($item['name']);
        $status = isset($item['status']) ? strtolower(trim($item['status'])) : 'active';
        $origLang = isset($body['originalLanguage']) ? strtolower(trim($body['originalLanguage'])) : null;
        $origSub = isset($body['originalSubject']) ? strtolower(trim($body['originalSubject'])) : null;

        if ($entity === 'languages') {
            $id = strtolower($id);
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
            $id = strtolower($id);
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
            $sub = strtolower(trim($item['subject'] ?? 'ast-kn'));
            $waUrl = trim($item['whatsapp_url'] ?? '');
            $startDate = trim($item['start_date'] ?? '');
            $endDate = trim($item['end_date'] ?? '');
            $oldLang = $origLang ?: $lang;
            $oldSub = $origSub ?: $sub;

            if ($origId) {
                $stmt = $db->prepare('UPDATE batches SET id = ?, language_id = ?, subject_id = ?, name = ?, whatsapp_url = ?, start_date = ?, end_date = ?, status = ? WHERE id = ? AND language_id = ? AND subject_id = ?');
                $stmt->execute([$id, $lang, $sub, $name, $waUrl, $startDate, $endDate, $status, $origId, $oldLang, $oldSub]);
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

                $stmt = $db->prepare('INSERT INTO batches (id, language_id, subject_id, name, whatsapp_url, start_date, end_date, sort_order, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
                $stmt->execute([$id, $lang, $sub, $name, $waUrl, $startDate, $endDate, $maxOrder, $status]);
            }
        } elseif ($entity === 'topics') {
            $lang = strtolower(trim($item['language'] ?? 'all'));
            $sub = strtolower(trim($item['subject'] ?? 'all'));
            $oldLang = $origLang ?: $lang;
            $oldSub = $origSub ?: $sub;
            $hasSortOrder = isset($item['sort_order']) && is_numeric($item['sort_order']);
            $sortOrder = $hasSortOrder ? (int)$item['sort_order'] : null;

            if ($origId) {
                if ($hasSortOrder) {
                    $stmt = $db->prepare('UPDATE topics SET id = ?, language_id = ?, subject_id = ?, name = ?, status = ?, sort_order = ? WHERE id = ? AND language_id = ? AND subject_id = ?');
                    $stmt->execute([$id, $lang, $sub, $name, $status, $sortOrder, $origId, $oldLang, $oldSub]);
                } else {
                    $stmt = $db->prepare('UPDATE topics SET id = ?, language_id = ?, subject_id = ?, name = ?, status = ? WHERE id = ? AND language_id = ? AND subject_id = ?');
                    $stmt->execute([$id, $lang, $sub, $name, $status, $origId, $oldLang, $oldSub]);
                }

                if ($origId !== $id) {
                    $db->prepare('UPDATE sub_topics SET topic_id = ? WHERE topic_id = ?')->execute([$id, $origId]);
                }
            } else {
                $check = $db->prepare('SELECT COUNT(*) FROM topics WHERE id = ? AND language_id = ? AND subject_id = ?');
                $check->execute([$id, $lang, $sub]);
                if ($check->fetchColumn() > 0) {
                    http_response_code(409);
                    echo json_encode(['success' => false, 'message' => "Topic ID '{$id}' already exists for this scope."]);
                    exit();
                }
                if ($sortOrder === null) {
                    $orderStmt = $db->prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 FROM topics WHERE language_id = ? AND subject_id = ?');
                    $orderStmt->execute([$lang, $sub]);
                    $sortOrder = (int)$orderStmt->fetchColumn();
                }

                $stmt = $db->prepare('INSERT INTO topics (id, language_id, subject_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?, ?)');
                $stmt->execute([$id, $lang, $sub, $name, $sortOrder, $status]);
            }
        } elseif ($entity === 'sub_topics') {
            $topicId = trim($item['topic_id'] ?? $body['topic_id'] ?? 'General');
            $origTopicId = trim($body['originalTopicId'] ?? $topicId);
            $lang = strtolower(trim($item['language'] ?? 'all'));
            $sub = strtolower(trim($item['subject'] ?? 'all'));
            $hasSortOrder = isset($item['sort_order']) && is_numeric($item['sort_order']);
            $sortOrder = $hasSortOrder ? (int)$item['sort_order'] : null;

            if ($origId) {
                if ($hasSortOrder) {
                    $stmt = $db->prepare('UPDATE sub_topics SET id = ?, topic_id = ?, language_id = ?, subject_id = ?, name = ?, status = ?, sort_order = ? WHERE id = ? AND topic_id = ?');
                    $stmt->execute([$id, $topicId, $lang, $sub, $name, $status, $sortOrder, $origId, $origTopicId]);
                } else {
                    $stmt = $db->prepare('UPDATE sub_topics SET id = ?, topic_id = ?, language_id = ?, subject_id = ?, name = ?, status = ? WHERE id = ? AND topic_id = ?');
                    $stmt->execute([$id, $topicId, $lang, $sub, $name, $status, $origId, $origTopicId]);
                }
            } else {
                $check = $db->prepare('SELECT COUNT(*) FROM sub_topics WHERE id = ? AND topic_id = ?');
                $check->execute([$id, $topicId]);
                if ($check->fetchColumn() > 0) {
                    http_response_code(409);
                    echo json_encode(['success' => false, 'message' => "Sub-Topic ID '{$id}' already exists for Topic '{$topicId}'."]);
                    exit();
                }
                if ($sortOrder === null) {
                    $orderStmt = $db->prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 FROM sub_topics WHERE topic_id = ?');
                    $orderStmt->execute([$topicId]);
                    $sortOrder = (int)$orderStmt->fetchColumn();
                }

                $stmt = $db->prepare('INSERT INTO sub_topics (id, topic_id, language_id, subject_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?, ?, ?)');
                $stmt->execute([$id, $topicId, $lang, $sub, $name, $sortOrder, $status]);
            }
        }

        syncSecondaryMasterBackups($db);
        echo json_encode(['success' => true, 'message' => "{$entity} item saved successfully."]);
        exit();
    }

    // 2. TOGGLE STATUS
    if ($action === 'toggle_status') {
        $id = isset($body['id']) ? trim($body['id']) : '';
        $lang = isset($body['language']) ? strtolower(trim($body['language'])) : null;
        $sub = isset($body['subject']) ? strtolower(trim($body['subject'])) : null;

        if ($entity === 'languages') {
            $db->prepare("UPDATE languages SET status = CASE WHEN status = 'active' THEN 'inactive' ELSE 'active' END WHERE id = ?")->execute([strtolower($id)]);
        } elseif ($entity === 'subjects') {
            $db->prepare("UPDATE subjects SET status = CASE WHEN status = 'active' THEN 'inactive' ELSE 'active' END WHERE id = ? AND language_id = ?")->execute([strtolower($id), $lang]);
        } elseif ($entity === 'batches') {
            $db->prepare("UPDATE batches SET status = CASE WHEN status = 'active' THEN 'inactive' ELSE 'active' END WHERE id = ? AND language_id = ? AND subject_id = ?")->execute([$id, $lang, $sub]);
        } elseif ($entity === 'topics') {
            $db->prepare("UPDATE topics SET status = CASE WHEN status = 'active' THEN 'inactive' ELSE 'active' END WHERE id = ?")->execute([$id]);
        } elseif ($entity === 'sub_topics') {
            $topicId = trim($body['topic_id'] ?? '');
            if ($topicId) {
                $db->prepare("UPDATE sub_topics SET status = CASE WHEN status = 'active' THEN 'inactive' ELSE 'active' END WHERE id = ? AND topic_id = ?")->execute([$id, $topicId]);
            } else {
                $db->prepare("UPDATE sub_topics SET status = CASE WHEN status = 'active' THEN 'inactive' ELSE 'active' END WHERE id = ?")->execute([$id]);
            }
        }

        syncSecondaryMasterBackups($db);
        echo json_encode(['success' => true, 'message' => 'Status updated successfully.']);
        exit();
    }

    // 3. DELETE
    if ($action === 'delete') {
        $id = isset($body['id']) ? trim($body['id']) : '';
        $lang = isset($body['language']) ? strtolower(trim($body['language'])) : null;
        $sub = isset($body['subject']) ? strtolower(trim($body['subject'])) : null;

        if ($entity === 'languages') {
            $db->prepare("DELETE FROM languages WHERE id = ?")->execute([strtolower($id)]);
        } elseif ($entity === 'subjects') {
            $db->prepare("DELETE FROM subjects WHERE id = ? AND language_id = ?")->execute([strtolower($id), $lang]);
        } elseif ($entity === 'batches') {
            $db->prepare("DELETE FROM batches WHERE id = ? AND language_id = ? AND subject_id = ?")->execute([$id, $lang, $sub]);
        } elseif ($entity === 'topics') {
            $db->prepare("DELETE FROM topics WHERE id = ?")->execute([$id]);
            $db->prepare("DELETE FROM sub_topics WHERE topic_id = ?")->execute([$id]);
        } elseif ($entity === 'sub_topics') {
            $topicId = trim($body['topic_id'] ?? '');
            if ($topicId) {
                $db->prepare("DELETE FROM sub_topics WHERE id = ? AND topic_id = ?")->execute([$id, $topicId]);
            } else {
                $db->prepare("DELETE FROM sub_topics WHERE id = ?")->execute([$id]);
            }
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
                $id = trim($it['id'] ?? '');
                if ($entity === 'languages') {
                    $db->prepare('UPDATE languages SET sort_order = ? WHERE id = ?')->execute([$idx, strtolower($id)]);
                } elseif ($entity === 'subjects') {
                    $lang = strtolower(trim($it['language'] ?? ''));
                    $db->prepare('UPDATE subjects SET sort_order = ? WHERE id = ? AND language_id = ?')->execute([$idx, strtolower($id), $lang]);
                } elseif ($entity === 'batches') {
                    $lang = strtolower(trim($it['language'] ?? ''));
                    $sub = strtolower(trim($it['subject'] ?? ''));
                    $db->prepare('UPDATE batches SET sort_order = ? WHERE id = ? AND language_id = ? AND subject_id = ?')->execute([$idx, $id, $lang, $sub]);
                } elseif ($entity === 'topics') {
                    $db->prepare('UPDATE topics SET sort_order = ? WHERE id = ?')->execute([$idx, $id]);
                } elseif ($entity === 'sub_topics') {
                    $topicId = trim($it['topic_id'] ?? '');
                    if ($topicId) {
                        $db->prepare('UPDATE sub_topics SET sort_order = ? WHERE id = ? AND topic_id = ?')->execute([$idx, $id, $topicId]);
                    } else {
                        $db->prepare('UPDATE sub_topics SET sort_order = ? WHERE id = ?')->execute([$idx, $id]);
                    }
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
