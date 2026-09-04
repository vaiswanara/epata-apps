<?php
/**
 * e-PATA - Live Classes Management API
 * High-Performance SQLite Backend with CSV Import & Export and JSON Backup Dual-Sync
 */

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

function getUpcomingDateForDay($dayName) {
    if (empty($dayName)) return '';
    try {
        $today = new DateTime('now', new DateTimeZone('Asia/Kolkata'));
        $targetDay = strtolower(trim($dayName));
        $dayMap = [
            'sunday' => 0, 'monday' => 1, 'tuesday' => 2, 'wednesday' => 3,
            'thursday' => 4, 'friday' => 5, 'saturday' => 6
        ];
        if (!isset($dayMap[$targetDay])) return '';
        $currentDay = (int)$today->format('w');
        $diff = ($dayMap[$targetDay] - $currentDay + 7) % 7;
        $today->modify("+{$diff} days");
        return $today->format('Y-m-d');
    } catch (Exception $e) {
        return '';
    }
}

function normalizeDateStr($dateStr, $fallbackDay = '') {
    if (empty($dateStr)) {
        return !empty($fallbackDay) ? getUpcomingDateForDay($fallbackDay) : '';
    }
    $str = trim($dateStr);
    // 1. ISO format: YYYY-MM-DD or YYYY/MM/DD
    if (preg_match('/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/', $str, $m)) {
        return sprintf('%04d-%02d-%02d', $m[1], $m[2], $m[3]);
    }
    // 2. Indian/UK format: DD-MM-YYYY or DD/MM/YYYY
    if (preg_match('/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/', $str, $m)) {
        return sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]);
    }
    $ts = strtotime($str);
    if ($ts !== false) {
        return date('Y-m-d', $ts);
    }
    return $str;
}

function fetchLiveClassesFromDB(PDO $db) {
    return $db->query('
        SELECT id, title, subject, language, batch, day_of_week, date, time, duration_minutes, meet_url, instructor, topic, sort_order, status 
        FROM live_classes 
        ORDER BY sort_order ASC, id ASC
    ')->fetchAll();
}

function syncSecondaryLiveBackups(PDO $db) {
    try {
        $classes = fetchLiveClassesFromDB($db);
        $encoded = json_encode($classes, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

        $targets = [
            getDataDirectory() . '/live_classes.json',
            __DIR__ . '/data/live_classes.json',
            dirname(dirname(__DIR__)) . '/api/data/live_classes.json',
            dirname(dirname(__DIR__)) . '/dist/api/data/live_classes.json'
        ];

        $seen = [];
        foreach ($targets as $t) {
            $dir = dirname($t);
            $realDir = realpath($dir);
            if ($realDir && !isset($seen[$realDir]) && is_dir($realDir)) {
                $seen[$realDir] = true;
                @file_put_contents($realDir . '/live_classes.json', $encoded, LOCK_EX);
            }
        }
    } catch (Exception $e) {
        error_log('Live classes secondary backup failed: ' . $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

try {
    $db = getDB();

    // Handle GET: Public retrieval or CSV export
    if ($method === 'GET') {
        $action = isset($_GET['action']) ? $_GET['action'] : '';

        if ($action === 'export_csv') {
            validateAdminAuth();
            $classes = fetchLiveClassesFromDB($db);

            if (ob_get_level()) {
                ob_end_clean();
            }

            header('Content-Type: text/csv; charset=UTF-8');
            header('Content-Disposition: attachment; filename="live_classes_' . date('Y-m-d') . '.csv"');
            header('Content-Description: File Transfer');
            header('Content-Transfer-Encoding: binary');
            header('Cache-Control: no-cache, no-store, must-revalidate');

            // Output UTF-8 BOM for Excel Unicode support
            echo "\xEF\xBB\xBF";

            $out = fopen('php://output', 'w');
            fputcsv($out, ['id', 'title', 'subject', 'language', 'batch', 'day_of_week', 'date', 'time', 'duration_minutes', 'meet_url', 'instructor', 'topic', 'status']);
            foreach ($classes as $c) {
                $dayOfWeek = $c['day_of_week'] ?? '';
                $date = !empty($c['date']) ? $c['date'] : getUpcomingDateForDay($dayOfWeek);

                fputcsv($out, [
                    $c['id'] ?? '',
                    $c['title'] ?? '',
                    $c['subject'] ?? '',
                    $c['language'] ?? '',
                    $c['batch'] ?? '',
                    $dayOfWeek,
                    $date,
                    $c['time'] ?? '',
                    $c['duration_minutes'] ?? 90,
                    $c['meet_url'] ?? '',
                    $c['instructor'] ?? '',
                    $c['topic'] ?? '',
                    $c['status'] ?? 'active'
                ]);
            }
            fclose($out);
            exit();
        }

        echo json_encode([
            'success' => true,
            'data' => fetchLiveClassesFromDB($db)
        ]);
        exit();
    }

    // Handle POST: Admin operations (Save, Delete, Reorder, Import CSV)
    if ($method === 'POST') {
        validateAdminAuth();

        $rawInput = file_get_contents('php://input');
        $body = json_decode($rawInput, true);

        // Check if multipart CSV upload was sent
        if (isset($_FILES['csv_file'])) {
            $file = $_FILES['csv_file'];
            if ($file['error'] !== UPLOAD_ERR_OK) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'File upload error.']);
                exit();
            }
            $handle = fopen($file['tmp_name'], 'r');
            if (!$handle) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Unable to read uploaded CSV.']);
                exit();
            }

            $header = fgetcsv($handle);
            if (!$header) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Empty CSV file.']);
                exit();
            }

            $headerMap = [];
            foreach ($header as $idx => $col) {
                $colName = strtolower(trim(str_replace(['"', "'", "\xEF\xBB\xBF"], '', $col)));
                $headerMap[$colName] = $idx;
            }

            $imported = [];
            $rowNum = 1;
            while (($row = fgetcsv($handle)) !== false) {
                $rowNum++;
                if (empty(array_filter($row))) continue;

                $getVal = function($key) use ($headerMap, $row) {
                    return isset($headerMap[$key]) && isset($row[$headerMap[$key]]) ? trim($row[$headerMap[$key]]) : '';
                };

                $id = $getVal('id') ?: ('live-' . str_pad($rowNum, 2, '0', STR_PAD_LEFT));
                $title = $getVal('title') ?: 'Live Session';
                $subject = strtolower($getVal('subject') ?: 'astrology');
                $language = strtolower($getVal('language') ?: 'kannada');
                $batch = $getVal('batch') ?: '2025';
                $dayOfWeek = ucfirst(strtolower($getVal('day_of_week')));
                $date = $getVal('date');
                $time = $getVal('time') ?: '07:30 AM';
                $duration = intval($getVal('duration_minutes') ?: $getVal('duration') ?: 90);
                $meetUrl = $getVal('meet_url') ?: $getVal('url') ?: '';
                $instructor = $getVal('instructor') ?: 'Vaiswanara';
                $topic = $getVal('topic') ?: '';
                $rawStatus = strtolower($getVal('status') ?: 'active');
                if (in_array($rawStatus, ['cancelled', 'cancel'])) {
                    $status = 'cancelled';
                } elseif (in_array($rawStatus, ['postponed', 'postpone'])) {
                    $status = 'postponed';
                } elseif (in_array($rawStatus, ['completed', 'done', 'finished'])) {
                    $status = 'completed';
                } elseif (in_array($rawStatus, ['inactive', 'off', 'disabled'])) {
                    $status = 'inactive';
                } else {
                    $status = 'active';
                }

                $imported[] = [
                    'id' => $id,
                    'title' => $title,
                    'subject' => $subject,
                    'language' => $language,
                    'batch' => $batch,
                    'day_of_week' => $dayOfWeek,
                    'date' => normalizeDateStr($getVal('date'), $dayOfWeek),
                    'time' => $time,
                    'duration_minutes' => $duration > 0 ? $duration : 90,
                    'meet_url' => $meetUrl,
                    'instructor' => $instructor,
                    'topic' => $topic,
                    'status' => $status
                ];
            }
            fclose($handle);

            if (empty($imported)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'No valid live class rows found in CSV.']);
                exit();
            }

            $db->beginTransaction();
            try {
                $db->exec('DELETE FROM live_classes');
                $ins = $db->prepare('
                    INSERT INTO live_classes (id, title, subject, language, batch, day_of_week, date, time, duration_minutes, meet_url, instructor, topic, sort_order, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ');
                foreach ($imported as $idx => $l) {
                    $ins->execute([
                        $l['id'], $l['title'], $l['subject'], $l['language'], $l['batch'],
                        $l['day_of_week'], $l['date'], $l['time'], $l['duration_minutes'],
                        $l['meet_url'], $l['instructor'], $l['topic'], $idx, $l['status']
                    ]);
                }
                $db->commit();
                syncSecondaryLiveBackups($db);

                echo json_encode(['success' => true, 'message' => count($imported) . ' live class sessions imported successfully.', 'count' => count($imported)]);
                exit();
            } catch (Exception $e) {
                $db->rollBack();
                throw $e;
            }
        }

        $action = isset($body['action']) ? $body['action'] : '';

        // 1. Save (Create or Update)
        if ($action === 'save') {
            $item = isset($body['item']) ? $body['item'] : null;
            if (!$item || empty($item['title'])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Valid live class title is required.']);
                exit();
            }

            $id = !empty($item['id']) ? strtolower(trim($item['id'])) : ('live-' . time());
            $origId = isset($body['origId']) ? strtolower(trim($body['origId'])) : $id;
            $dayOfWeek = ucfirst(strtolower(trim($item['day_of_week'] ?? '')));

            $title = trim($item['title']);
            $subject = strtolower(trim($item['subject'] ?? 'astrology'));
            $language = strtolower(trim($item['language'] ?? 'kannada'));
            $batch = trim($item['batch'] ?? '2025');
            $date = normalizeDateStr(trim($item['date'] ?? ''), $dayOfWeek);
            $time = trim($item['time'] ?? '07:30 AM');
            $duration = intval($item['duration_minutes'] ?? 90);
            $meetUrl = trim($item['meet_url'] ?? '');
            $instructor = trim($item['instructor'] ?? 'Vaiswanara');
            $topic = trim($item['topic'] ?? '');
            $status = strtolower(trim($item['status'] ?? 'active'));

            $check = $db->prepare('SELECT COUNT(*) FROM live_classes WHERE id = ?');
            $check->execute([$origId]);

            if ($check->fetchColumn() > 0) {
                $stmt = $db->prepare('
                    UPDATE live_classes 
                    SET id = ?, title = ?, subject = ?, language = ?, batch = ?, day_of_week = ?, date = ?, time = ?, duration_minutes = ?, meet_url = ?, instructor = ?, topic = ?, status = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                ');
                $stmt->execute([$id, $title, $subject, $language, $batch, $dayOfWeek, $date, $time, $duration, $meetUrl, $instructor, $topic, $status, $origId]);
            } else {
                $maxOrder = $db->query('SELECT COALESCE(MAX(sort_order), -1) + 1 FROM live_classes')->fetchColumn();
                $stmt = $db->prepare('
                    INSERT INTO live_classes (id, title, subject, language, batch, day_of_week, date, time, duration_minutes, meet_url, instructor, topic, sort_order, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ');
                $stmt->execute([$id, $title, $subject, $language, $batch, $dayOfWeek, $date, $time, $duration, $meetUrl, $instructor, $topic, $maxOrder, $status]);
            }

            syncSecondaryLiveBackups($db);
            echo json_encode(['success' => true, 'message' => 'Live class session saved successfully.']);
            exit();
        }

        // 2. Delete
        if ($action === 'delete') {
            $id = isset($body['id']) ? strtolower(trim($body['id'])) : '';
            if (!$id) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Valid live class ID is required to delete.']);
                exit();
            }

            $stmt = $db->prepare('DELETE FROM live_classes WHERE id = ?');
            $stmt->execute([$id]);

            syncSecondaryLiveBackups($db);
            echo json_encode(['success' => true, 'message' => 'Live class session deleted successfully.']);
            exit();
        }

        // 3. Reorder
        if ($action === 'reorder') {
            $classes = isset($body['classes']) ? $body['classes'] : [];
            if (!is_array($classes)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Classes array required for reordering.']);
                exit();
            }

            $db->beginTransaction();
            try {
                $upd = $db->prepare('UPDATE live_classes SET sort_order = ? WHERE id = ?');
                foreach ($classes as $idx => $c) {
                    $upd->execute([$idx, $c['id'] ?? '']);
                }
                $db->commit();
                syncSecondaryLiveBackups($db);
                echo json_encode(['success' => true, 'message' => 'Live classes reordered successfully.']);
                exit();
            } catch (Exception $e) {
                $db->rollBack();
                throw $e;
            }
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
