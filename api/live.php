<?php
/**
 * e-PATA - Live Classes Management API
 * Handles Google Meet Live Sessions, Weekly Schedules, CSV Import & Export
 */

require_once __DIR__ . '/config.php';

$liveDataFilePath = __DIR__ . '/data/live_classes.json';
$distLiveFilePath = dirname(dirname(__DIR__)) . '/dist/api/data/live_classes.json';

function getLiveClasses() {
    global $liveDataFilePath;
    if (!file_exists($liveDataFilePath)) {
        return [];
    }
    $content = @file_get_contents($liveDataFilePath);
    $data = json_decode($content, true);
    return is_array($data) ? $data : [];
}

function saveLiveClasses($classes) {
    global $liveDataFilePath, $distLiveFilePath;
    $encoded = json_encode(array_values($classes), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    @file_put_contents($liveDataFilePath, $encoded, LOCK_EX);
    if (is_dir(dirname($distLiveFilePath))) {
        @file_put_contents($distLiveFilePath, $encoded, LOCK_EX);
    }
}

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

$method = $_SERVER['REQUEST_METHOD'];

// Handle GET: Public retrieval of active live classes
if ($method === 'GET') {
    $action = isset($_GET['action']) ? $_GET['action'] : '';

    if ($action === 'export_csv') {
        validateAdminAuth();
        $classes = getLiveClasses();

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
        'data' => getLiveClasses()
    ]);
    exit();
}

// Handle POST: Admin operations (Save, Delete, Reorder, Import CSV)
if ($method === 'POST') {
    try {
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

            saveLiveClasses($imported);
            echo json_encode(['success' => true, 'message' => count($imported) . ' live class sessions imported successfully.', 'count' => count($imported)]);
            exit();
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

            $classes = getLiveClasses();
            $id = !empty($item['id']) ? strtolower(trim($item['id'])) : ('live-' . time());
            $origId = isset($body['origId']) ? strtolower(trim($body['origId'])) : $id;
            $dayOfWeek = ucfirst(strtolower(trim($item['day_of_week'] ?? '')));

            $record = [
                'id' => $id,
                'title' => trim($item['title']),
                'subject' => strtolower(trim($item['subject'] ?? 'astrology')),
                'language' => strtolower(trim($item['language'] ?? 'kannada')),
                'batch' => trim($item['batch'] ?? '2025'),
                'day_of_week' => $dayOfWeek,
                'date' => normalizeDateStr(trim($item['date'] ?? ''), $dayOfWeek),
                'time' => trim($item['time'] ?? '07:30 AM'),
                'duration_minutes' => intval($item['duration_minutes'] ?? 90),
                'meet_url' => trim($item['meet_url'] ?? ''),
                'instructor' => trim($item['instructor'] ?? 'Vaiswanara'),
                'topic' => trim($item['topic'] ?? ''),
                'status' => strtolower(trim($item['status'] ?? 'active'))
            ];

            $found = false;
            foreach ($classes as $idx => $c) {
                if (strtolower($c['id']) === $origId) {
                    $classes[$idx] = $record;
                    $found = true;
                    break;
                }
            }

            if (!$found) {
                $classes[] = $record;
            }

            saveLiveClasses($classes);
            echo json_encode(['success' => true, 'message' => 'Live class session saved successfully.']);
            exit();
        }

        // 2. Delete
        if ($action === 'delete') {
            $id = isset($body['id']) ? strtolower(trim($body['id'])) : '';
            $classes = getLiveClasses();
            $filtered = array_values(array_filter($classes, function($c) use ($id) {
                return strtolower($c['id']) !== $id;
            }));

            saveLiveClasses($filtered);
            echo json_encode(['success' => true, 'message' => 'Live class deleted successfully.']);
            exit();
        }

        // 3. Reorder
        if ($action === 'reorder') {
            $items = isset($body['items']) ? $body['items'] : null;
            if (!is_array($items)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Items array required for reordering.']);
                exit();
            }
            saveLiveClasses($items);
            echo json_encode(['success' => true, 'message' => 'Live classes reordered successfully.']);
            exit();
        }

        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Unknown action.']);
    } catch (Throwable $e) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Server error: ' . $e->getMessage()]);
    }
}
