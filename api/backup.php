<?php
/**
 * e-PATA Study Reader - One-Click Full Backup & Restore API
 * High-Performance SQLite Backend with Dual-Sync JSON/CSV
 */

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

function fetchMasterDataForBackup(PDO $db) {
    $languages = $db->query('SELECT id, name, sort_order, status FROM languages ORDER BY sort_order ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC);
    $subjects = $db->query('SELECT id, language_id as language, name, sort_order, status FROM subjects ORDER BY language_id ASC, sort_order ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC);
    $batches = $db->query('SELECT id, language_id as language, subject_id as subject, name, COALESCE(whatsapp_url, "") as whatsapp_url, COALESCE(start_date, "") as start_date, COALESCE(end_date, "") as end_date, sort_order, status FROM batches ORDER BY language_id ASC, subject_id ASC, sort_order ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC);
    $topics = $db->query('SELECT id, language_id as language, subject_id as subject, name, sort_order, status FROM topics ORDER BY sort_order ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC);
    $subTopics = $db->query('SELECT id, topic_id, language_id as language, subject_id as subject, name, sort_order, status FROM sub_topics ORDER BY sort_order ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC);

    $menuVisibility = null;
    try {
        $stmt = $db->query("SELECT value FROM system_settings WHERE key = 'menu_visibility'");
        $rawVis = $stmt ? $stmt->fetchColumn() : null;
        if ($rawVis) {
            $menuVisibility = json_decode($rawVis, true);
        }
    } catch (Exception $e) {}

    $pageAccess = null;
    try {
        $stmt = $db->query("SELECT value FROM system_settings WHERE key = 'page_access'");
        $rawAccess = $stmt ? $stmt->fetchColumn() : null;
        if ($rawAccess) {
            $pageAccess = json_decode($rawAccess, true);
        }
    } catch (Exception $e) {}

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

$method = $_SERVER['REQUEST_METHOD'];

try {
    $db = getDB();

    // ==========================================
    // GET: Export Full System Backup (Chapters + Master Data + Live + FAQs)
    // ==========================================
    if ($method === 'GET') {
        validateAdminAuth();

        // 1. Chapters
        $chapters = $db->query('
            SELECT language, subject, batch, chapter, title, topic, sub_topic, docx_url, video_url, external_url, transcript_url, status 
            FROM chapters 
            ORDER BY sort_order ASC, id ASC
        ')->fetchAll(PDO::FETCH_ASSOC);

        // 2. Master Data
        $masterData = fetchMasterDataForBackup($db);

        // 3. Live Classes
        $liveClasses = $db->query('
            SELECT id, title, subject, language, batch, day_of_week, date, time, duration_minutes, meet_url, instructor, topic, sort_order, status 
            FROM live_classes 
            ORDER BY sort_order ASC, id ASC
        ')->fetchAll(PDO::FETCH_ASSOC);

        // 4. FAQs
        $faqs = $db->query('
            SELECT id, question_id, language, subject, batch, chapter, topic, sub_topic, question, answer, student_name, youtube_url, start_time, end_time, docx_url, pdf_url, external_url, sort_order, status 
            FROM faqs 
            ORDER BY sort_order ASC, id ASC
        ')->fetchAll(PDO::FETCH_ASSOC);

        // Fallback to data files if DB tables happen to be empty
        $dataDir = getDataDirectory();
        if (empty($chapters) && file_exists($dataDir . '/chapters.json')) {
            $chapters = json_decode(@file_get_contents($dataDir . '/chapters.json'), true) ?: [];
        }
        if (empty($masterData['languages']) && file_exists($dataDir . '/master_data.json')) {
            $masterData = json_decode(@file_get_contents($dataDir . '/master_data.json'), true) ?: $masterData;
        }
        if (empty($liveClasses) && file_exists($dataDir . '/live_classes.json')) {
            $liveClasses = json_decode(@file_get_contents($dataDir . '/live_classes.json'), true) ?: [];
        }
        if (empty($faqs) && file_exists($dataDir . '/faqs.json')) {
            $faqs = json_decode(@file_get_contents($dataDir . '/faqs.json'), true) ?: [];
        }

        // 5. In-App Messages
        $messages = [];
        try {
            $msgStmt = $db->query('
                SELECT id, title, content, type, language, subject, batch, action_url, action_label, is_popup, popup_duration, status, banner_url, views_count, created_at, expires_at 
                FROM messages 
                ORDER BY created_at DESC
            ');
            if ($msgStmt) {
                $messages = $msgStmt->fetchAll(PDO::FETCH_ASSOC);
            }
        } catch (Exception $e) {}
        if (empty($messages) && file_exists($dataDir . '/messages.json')) {
            $messages = json_decode(@file_get_contents($dataDir . '/messages.json'), true) ?: [];
        }

        // 6. Enrolled Students & Registration Settings (students.db)
        $students = [];
        $registrationSettings = [];
        $studentsDbPath = $dataDir . '/students.db';
        if (file_exists($studentsDbPath)) {
            try {
                $sdb = new PDO('sqlite:' . $studentsDbPath, null, null, [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
                ]);
                $stStmt = $sdb->query('SELECT * FROM students ORDER BY id ASC');
                if ($stStmt) {
                    $students = $stStmt->fetchAll(PDO::FETCH_ASSOC);
                }
                $regStmt = $sdb->query('SELECT key, value FROM registration_settings');
                if ($regStmt) {
                    $regRows = $regStmt->fetchAll(PDO::FETCH_ASSOC);
                    foreach ($regRows as $r) {
                        $registrationSettings[$r['key']] = $r['value'];
                    }
                }
            } catch (Exception $e) {}
        }

        $backup = [
            'app' => 'epata-reader',
            'version' => '2.1',
            'exported_at' => date('c'),
            'summary' => [
                'total_chapters' => count($chapters),
                'total_languages' => count($masterData['languages'] ?? []),
                'total_subjects' => count($masterData['subjects'] ?? []),
                'total_batches' => count($masterData['batches'] ?? []),
                'total_topics' => count($masterData['topics'] ?? []),
                'total_sub_topics' => count($masterData['sub_topics'] ?? []),
                'total_live_classes' => count($liveClasses),
                'total_faqs' => count($faqs),
                'total_messages' => count($messages),
                'total_students' => count($students)
            ],
            'chapters' => $chapters,
            'master_data' => $masterData,
            'live_classes' => $liveClasses,
            'faqs' => $faqs,
            'messages' => $messages,
            'students' => $students,
            'registration_settings' => $registrationSettings
        ];

        // If requested as direct download attachment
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

        $action = $payload['action'] ?? $_GET['action'] ?? '';

        // ----------------------------------------------------
        // Action: Clear Database (Wipe all records)
        // Requires double confirmation & admin password verification
        // ----------------------------------------------------
        if ($action === 'clear_database') {
            $providedHash = '';
            if (!empty($payload['passwordHash'])) {
                $providedHash = strtolower(trim($payload['passwordHash']));
            } elseif (!empty($payload['password'])) {
                $providedHash = hash('sha256', trim($payload['password']));
            }

            if (!$providedHash || !hash_equals(ADMIN_PASSWORD_HASH, $providedHash)) {
                http_response_code(401);
                echo json_encode([
                    'success' => false,
                    'message' => 'Incorrect admin password. Database clear aborted.'
                ]);
                exit();
            }

            // 1. Safety Backup: automatic snapshot before wiping
            $dataDir = getDataDirectory();
            $backupDir = $dataDir . '/backups';
            if (!is_dir($backupDir)) {
                @mkdir($backupDir, 0775, true);
            }
            $currentDb = getDBPath();
            $preClearFile = 'epata_pre_clear_' . date('Ymd_His') . '.db';
            if (file_exists($currentDb)) {
                @copy($currentDb, $backupDir . '/' . $preClearFile);
            }
            $studentsDb = $dataDir . '/students.db';
            if (file_exists($studentsDb)) {
                @copy($studentsDb, $backupDir . '/students_pre_clear_' . date('Ymd_His') . '.db');
            }

            // 2. Wipe SQLite tables inside transaction
            $db->beginTransaction();
            try {
                $db->exec('DELETE FROM chapters');
                $db->exec('DELETE FROM sub_topics');
                $db->exec('DELETE FROM topics');
                $db->exec('DELETE FROM batches');
                $db->exec('DELETE FROM subjects');
                $db->exec('DELETE FROM languages');
                $db->exec('DELETE FROM live_classes');
                $db->exec('DELETE FROM faqs');
                $db->exec("DELETE FROM sqlite_sequence WHERE name IN ('chapters', 'languages', 'subjects', 'batches', 'topics', 'sub_topics', 'live_classes', 'faqs')");
                // Ensure initial_migration_done remains '1' so db.php won't auto-seed
                $db->exec("INSERT OR REPLACE INTO system_settings (key, value) VALUES ('initial_migration_done', '1')");
                $db->commit();

                // Clear students.db as well
                if (file_exists($studentsDb)) {
                    try {
                        $sdb = new PDO('sqlite:' . $studentsDb);
                        $sdb->exec('DELETE FROM students');
                    } catch (Exception $e) {}
                }
            } catch (Exception $e) {
                if ($db->inTransaction()) {
                    $db->rollBack();
                }
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'message' => 'Failed to clear database: ' . $e->getMessage()
                ]);
                exit();
            }

            // Optional VACUUM
            try {
                $db->exec('VACUUM');
            } catch (Exception $e) {}

            // 3. Sync empty states to secondary files (CSV & JSON)
            syncSecondaryBackups($db);
            if (function_exists('syncSecondaryFaqBackups')) {
                syncSecondaryFaqBackups($db);
            }

            $targets = [getDataDirectory(), __DIR__ . '/data', dirname(dirname(__DIR__)) . '/api/data', dirname(dirname(__DIR__)) . '/dist/api/data'];
            
            // Empty master data sync
            $emptyMaster = [
                'languages' => [],
                'subjects' => [],
                'batches' => [],
                'topics' => [],
                'sub_topics' => []
            ];
            $encodedMaster = json_encode($emptyMaster, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
            $seen = [];
            foreach ($targets as $t) {
                $real = realpath($t);
                if ($real && !isset($seen[$real]) && is_dir($real)) {
                    $seen[$real] = true;
                    @file_put_contents($real . '/master_data.json', $encodedMaster, LOCK_EX);
                }
            }

            // Empty live classes sync
            $encodedLive = json_encode([], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
            $seen = [];
            foreach ($targets as $t) {
                $real = realpath($t);
                if ($real && !isset($seen[$real]) && is_dir($real)) {
                    $seen[$real] = true;
                    @file_put_contents($real . '/live_classes.json', $encodedLive, LOCK_EX);
                }
            }

            echo json_encode([
                'success' => true,
                'message' => 'Database successfully cleared. All chapters, master data, live classes, and FAQs have been wiped.',
                'safety_backup' => $preClearFile
            ], JSON_UNESCAPED_UNICODE);
            exit();
        }

        $chapters = $payload['chapters'] ?? null;
        $masterData = $payload['master_data'] ?? null;
        $liveClasses = $payload['live_classes'] ?? $payload['live'] ?? null;
        $faqs = $payload['faqs'] ?? $payload['faq'] ?? null;
        $messages = $payload['messages'] ?? null;
        $students = $payload['students'] ?? null;
        $registrationSettings = $payload['registration_settings'] ?? null;

        if (!is_array($chapters) && !is_array($masterData) && !is_array($liveClasses) && !is_array($faqs) && !is_array($messages) && !is_array($students)) {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'message' => 'Backup payload must contain at least "chapters", "master_data", "live_classes", "faqs", "messages", or "students".'
            ]);
            exit();
        }

        $mode = strtolower(trim($payload['mode'] ?? 'update'));
        $isUpdateMode = in_array($mode, ['update', 'merge']);

        // Consistency Check: Validate and auto-heal taxonomy relationships
        $knownLanguages = [];
        $knownSubjects = [];
        $knownBatches = [];

        if (is_array($masterData)) {
            foreach ($masterData['languages'] ?? [] as $l) {
                if (!empty($l['id'])) $knownLanguages[strtolower(trim($l['id']))] = true;
            }
            foreach ($masterData['subjects'] ?? [] as $s) {
                if (!empty($s['id'])) $knownSubjects[strtolower(trim($s['id']))] = true;
            }
            foreach ($masterData['batches'] ?? [] as $b) {
                if (!empty($b['id'])) $knownBatches[trim($b['id'])] = true;
            }
        }

        // Auto-heal taxonomy from chapters if missing
        if (is_array($chapters)) {
            if (!isset($masterData['languages']) || !is_array($masterData['languages'])) $masterData['languages'] = [];
            if (!isset($masterData['subjects']) || !is_array($masterData['subjects'])) $masterData['subjects'] = [];
            if (!isset($masterData['batches']) || !is_array($masterData['batches'])) $masterData['batches'] = [];

            foreach ($chapters as $c) {
                $lang = strtolower(trim($c['language'] ?? ''));
                $sub = strtolower(trim($c['subject'] ?? ''));
                $bat = trim($c['batch'] ?? '');
                if ($lang && !isset($knownLanguages[$lang])) {
                    $knownLanguages[$lang] = true;
                    $masterData['languages'][] = ['id' => $lang, 'name' => ucfirst($lang), 'sort_order' => 99, 'status' => 'active'];
                }
                if ($sub && !isset($knownSubjects[$sub])) {
                    $knownSubjects[$sub] = true;
                    $masterData['subjects'][] = ['id' => $sub, 'language_id' => ($lang ?: 'kannada'), 'name' => ucfirst($sub), 'sort_order' => 99, 'status' => 'active'];
                }
                if ($bat && !isset($knownBatches[$bat])) {
                    $knownBatches[$bat] = true;
                    $masterData['batches'][] = ['id' => $bat, 'language_id' => ($lang ?: 'kannada'), 'subject_id' => ($sub ?: 'ast-kn'), 'name' => $bat, 'sort_order' => 99, 'status' => 'active'];
                }
            }
        }

        // Safety: Backup existing database before restoring
        $dataDir = getDataDirectory();
        $backupDir = $dataDir . '/backups';
        if (!is_dir($backupDir)) {
            @mkdir($backupDir, 0775, true);
        }
        $preRestoreBackup = $backupDir . '/epata_pre_restore_' . date('Ymd_His') . '.db';
        $currentDb = getDBPath();
        if (file_exists($currentDb)) {
            @copy($currentDb, $preRestoreBackup);
        }
        $studentsDbPath = $dataDir . '/students.db';
        if (file_exists($studentsDbPath)) {
            @copy($studentsDbPath, $backupDir . '/students_pre_restore_' . date('Ymd_His') . '.db');
        }

        $db->beginTransaction();
        try {
            $restoredChaptersCount = 0;
            $updatedChaptersCount = 0;
            $newChaptersCount = 0;
            $restoredMasterSummary = [
                'languages' => 0, 'subjects' => 0, 'batches' => 0, 'topics' => 0, 'sub_topics' => 0
            ];
            $restoredLiveCount = 0;
            $restoredFaqCount = 0;

            // 1. Restore Chapters
            if (is_array($chapters)) {
                if (!$isUpdateMode) {
                    $db->exec('DELETE FROM chapters');
                }

                $findStmt = $db->prepare('SELECT id FROM chapters WHERE chapter = ? AND language = ? AND subject = ? AND batch = ? LIMIT 1');
                $updateStmt = $db->prepare('
                    UPDATE chapters 
                    SET title = ?, topic = ?, sub_topic = ?, docx_url = ?, video_url = ?, external_url = ?, transcript_url = ?, sort_order = ?, status = ?, updated_at = CURRENT_TIMESTAMP 
                    WHERE id = ?
                ');
                $insertStmt = $db->prepare('
                    INSERT INTO chapters (chapter, title, language, subject, batch, topic, sub_topic, docx_url, video_url, external_url, transcript_url, sort_order, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ');

                foreach ($chapters as $idx => $c) {
                    $ch = trim($c['chapter'] ?? '');
                    $title = trim($c['title'] ?? '');
                    $lang = strtolower(trim($c['language'] ?? 'kannada'));
                    $sub = strtolower(trim($c['subject'] ?? 'ast-kn'));
                    $bat = trim($c['batch'] ?? '2025');
                    $top = trim($c['topic'] ?? '');
                    $subTop = trim($c['sub_topic'] ?? '');
                    $docx = trim($c['docx_url'] ?? $c['url'] ?? '');
                    $vid = trim($c['video_url'] ?? '');
                    $ext = trim($c['external_url'] ?? '');
                    $transcript = trim($c['transcript_url'] ?? $c['transcript'] ?? $c['subtitle_url'] ?? '');
                    $status = (strtoupper($c['status'] ?? 'ON') === 'OFF' ? 'OFF' : 'ON');

                    if ($isUpdateMode) {
                        $findStmt->execute([$ch, $lang, $sub, $bat]);
                        $existingId = $findStmt->fetchColumn();
                        if ($existingId) {
                            $updateStmt->execute([$title, $top, $subTop, $docx, $vid, $ext, $transcript, $idx, $status, $existingId]);
                            $updatedChaptersCount++;
                        } else {
                            $insertStmt->execute([$ch, $title, $lang, $sub, $bat, $top, $subTop, $docx, $vid, $ext, $transcript, $idx, $status]);
                            $newChaptersCount++;
                        }
                    } else {
                        $insertStmt->execute([$ch, $title, $lang, $sub, $bat, $top, $subTop, $docx, $vid, $ext, $transcript, $idx, $status]);
                        $newChaptersCount++;
                    }
                }
                $restoredChaptersCount = count($chapters);
            }

            // 2. Restore Master Data
            if (is_array($masterData)) {
                if (!empty($masterData['languages']) && is_array($masterData['languages'])) {
                    if (!$isUpdateMode) {
                        $db->exec('DELETE FROM languages');
                    }
                    $ins = $db->prepare('INSERT OR REPLACE INTO languages (id, name, sort_order, status) VALUES (?, ?, ?, ?)');
                    foreach ($masterData['languages'] as $idx => $l) {
                        $ins->execute([
                            strtolower(trim($l['id'] ?? '')),
                            trim($l['name'] ?? ''),
                            intval($l['sort_order'] ?? $idx),
                            strtolower(trim($l['status'] ?? 'active'))
                        ]);
                    }
                    $restoredMasterSummary['languages'] = count($masterData['languages']);
                }

                if (!empty($masterData['subjects']) && is_array($masterData['subjects'])) {
                    if (!$isUpdateMode) {
                        $db->exec('DELETE FROM subjects');
                    }
                    $ins = $db->prepare('INSERT OR REPLACE INTO subjects (id, language_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?)');
                    foreach ($masterData['subjects'] as $idx => $s) {
                        $ins->execute([
                            strtolower(trim($s['id'] ?? '')),
                            strtolower(trim($s['language'] ?? $s['language_id'] ?? 'kannada')),
                            trim($s['name'] ?? ''),
                            intval($s['sort_order'] ?? $idx),
                            strtolower(trim($s['status'] ?? 'active'))
                        ]);
                    }
                    $restoredMasterSummary['subjects'] = count($masterData['subjects']);
                }

                if (!empty($masterData['batches']) && is_array($masterData['batches'])) {
                    if (!$isUpdateMode) {
                        $db->exec('DELETE FROM batches');
                    }
                    $ins = $db->prepare('INSERT OR REPLACE INTO batches (id, language_id, subject_id, name, whatsapp_url, start_date, end_date, sort_order, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
                    foreach ($masterData['batches'] as $idx => $b) {
                        $ins->execute([
                            trim($b['id'] ?? ''),
                            strtolower(trim($b['language'] ?? $b['language_id'] ?? 'kannada')),
                            strtolower(trim($b['subject'] ?? $b['subject_id'] ?? 'ast-kn')),
                            trim($b['name'] ?? ''),
                            trim($b['whatsapp_url'] ?? ''),
                            trim($b['start_date'] ?? ''),
                            trim($b['end_date'] ?? ''),
                            intval($b['sort_order'] ?? $idx),
                            strtolower(trim($b['status'] ?? 'active'))
                        ]);
                    }
                    $restoredMasterSummary['batches'] = count($masterData['batches']);
                }

                if (!empty($masterData['topics']) && is_array($masterData['topics'])) {
                    if (!$isUpdateMode) {
                        $db->exec('DELETE FROM topics');
                    }
                    $ins = $db->prepare('INSERT OR REPLACE INTO topics (id, language_id, subject_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?, ?)');
                    foreach ($masterData['topics'] as $idx => $t) {
                        $ins->execute([
                            trim($t['id'] ?? $t['name'] ?? ''),
                            strtolower(trim($t['language'] ?? $t['language_id'] ?? 'all')),
                            strtolower(trim($t['subject'] ?? $t['subject_id'] ?? 'all')),
                            trim($t['name'] ?? ''),
                            intval($t['sort_order'] ?? $idx),
                            strtolower(trim($t['status'] ?? 'active'))
                        ]);
                    }
                    $restoredMasterSummary['topics'] = count($masterData['topics']);
                }

                if (!empty($masterData['sub_topics']) && is_array($masterData['sub_topics'])) {
                    if (!$isUpdateMode) {
                        $db->exec('DELETE FROM sub_topics');
                    }
                    $ins = $db->prepare('INSERT OR REPLACE INTO sub_topics (id, topic_id, language_id, subject_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?, ?, ?)');
                    foreach ($masterData['sub_topics'] as $idx => $st) {
                        $ins->execute([
                            trim($st['id'] ?? $st['name'] ?? ''),
                            trim($st['topic_id'] ?? 'General'),
                            strtolower(trim($st['language'] ?? $st['language_id'] ?? 'all')),
                            strtolower(trim($st['subject'] ?? $st['subject_id'] ?? 'all')),
                            trim($st['name'] ?? ''),
                            intval($st['sort_order'] ?? $idx),
                            strtolower(trim($st['status'] ?? 'active'))
                        ]);
                    }
                    $restoredMasterSummary['sub_topics'] = count($masterData['sub_topics']);
                }

                if (!empty($masterData['menu_visibility'])) {
                    $visVal = is_string($masterData['menu_visibility']) ? $masterData['menu_visibility'] : json_encode($masterData['menu_visibility'], JSON_UNESCAPED_UNICODE);
                    $stmt = $db->prepare("INSERT OR REPLACE INTO system_settings (key, value) VALUES ('menu_visibility', ?)");
                    $stmt->execute([$visVal]);

                    // Also synchronize show_live_registration in students.db if present
                    $parsedVis = is_array($masterData['menu_visibility']) ? $masterData['menu_visibility'] : json_decode($visVal, true);
                    if (isset($parsedVis['sidebar']['register'])) {
                        try {
                            $studentsDbPath = getDataDirectory() . '/students.db';
                            if (file_exists($studentsDbPath)) {
                                $sdb = new PDO("sqlite:" . $studentsDbPath);
                                $regVal = $parsedVis['sidebar']['register'] ? '1' : '0';
                                $sdb->prepare("INSERT OR REPLACE INTO registration_settings (key, value) VALUES ('show_live_registration', ?)")->execute([$regVal]);
                            }
                        } catch (Exception $e) {}
                    }
                }
                if (!empty($masterData['page_access'])) {
                    $accVal = is_string($masterData['page_access']) ? $masterData['page_access'] : json_encode($masterData['page_access'], JSON_UNESCAPED_UNICODE);
                    $stmt = $db->prepare("INSERT OR REPLACE INTO system_settings (key, value) VALUES ('page_access', ?)");
                    $stmt->execute([$accVal]);
                }
            }

            // 3. Restore Live Classes
            if (is_array($liveClasses)) {
                if (!$isUpdateMode) {
                    $db->exec('DELETE FROM live_classes');
                }
                $ins = $db->prepare('
                    INSERT OR REPLACE INTO live_classes (id, title, subject, language, batch, day_of_week, date, time, duration_minutes, meet_url, instructor, topic, sort_order, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ');
                foreach ($liveClasses as $idx => $l) {
                    $ins->execute([
                        trim($l['id'] ?? ('live-' . ($idx + 1))),
                        trim($l['title'] ?? ''),
                        strtolower(trim($l['subject'] ?? 'ast-kn')),
                        strtolower(trim($l['language'] ?? 'kannada')),
                        trim($l['batch'] ?? '2025'),
                        trim($l['day_of_week'] ?? ''),
                        trim($l['date'] ?? ''),
                        trim($l['time'] ?? '07:30 AM'),
                        intval($l['duration_minutes'] ?? 90),
                        trim($l['meet_url'] ?? ''),
                        trim($l['instructor'] ?? 'Vaiswanara'),
                        trim($l['topic'] ?? ''),
                        $idx,
                        strtolower(trim($l['status'] ?? 'active'))
                    ]);
                }
                $restoredLiveCount = count($liveClasses);
            }

            // 4. Restore FAQs
            if (is_array($faqs)) {
                if (!$isUpdateMode) {
                    $db->exec('DELETE FROM faqs');
                }
                $ins = $db->prepare('
                    INSERT OR REPLACE INTO faqs (id, question_id, language, subject, batch, chapter, topic, sub_topic, question, answer, student_name, youtube_url, start_time, end_time, docx_url, pdf_url, external_url, sort_order, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ');
                foreach ($faqs as $idx => $f) {
                    $ins->execute([
                        trim($f['id'] ?? ('faq-' . ($idx + 1))),
                        trim($f['question_id'] ?? ''),
                        strtolower(trim($f['language'] ?? 'telugu')),
                        trim($f['subject'] ?? 'General'),
                        trim($f['batch'] ?? 'General'),
                        trim($f['chapter'] ?? 'General'),
                        trim($f['topic'] ?? 'General'),
                        trim($f['sub_topic'] ?? 'General'),
                        trim($f['question'] ?? ''),
                        trim($f['answer'] ?? ''),
                        trim($f['student_name'] ?? ''),
                        trim($f['youtube_url'] ?? ''),
                        trim($f['start_time'] ?? ''),
                        trim($f['end_time'] ?? ''),
                        trim($f['docx_url'] ?? ''),
                        trim($f['pdf_url'] ?? ''),
                        trim($f['external_url'] ?? ''),
                        $idx,
                        strtolower(trim($f['status'] ?? 'active'))
                    ]);
                }
                $restoredFaqCount = count($faqs);
            }

            // 5. Restore In-App Messages
            $restoredMessagesCount = 0;
            if (is_array($messages)) {
                if (!$isUpdateMode) {
                    $db->exec('DELETE FROM messages');
                }
                $insMsg = $db->prepare('
                    INSERT OR REPLACE INTO messages (id, title, content, type, language, subject, batch, action_url, action_label, is_popup, popup_duration, status, banner_url, views_count, created_at, expires_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ');
                foreach ($messages as $idx => $m) {
                    $insMsg->execute([
                        trim($m['id'] ?? ('msg-' . time() . '-' . $idx)),
                        trim($m['title'] ?? ''),
                        trim($m['content'] ?? ''),
                        trim($m['type'] ?? 'announcement'),
                        strtolower(trim($m['language'] ?? 'all')),
                        strtolower(trim($m['subject'] ?? 'all')),
                        trim($m['batch'] ?? 'all'),
                        trim($m['action_url'] ?? ''),
                        trim($m['action_label'] ?? ''),
                        intval($m['is_popup'] ?? 0),
                        intval($m['popup_duration'] ?? 0),
                        strtolower(trim($m['status'] ?? 'active')),
                        trim($m['banner_url'] ?? ''),
                        intval($m['views_count'] ?? 0),
                        trim($m['created_at'] ?? date('c')),
                        trim($m['expires_at'] ?? '')
                    ]);
                }
                $restoredMessagesCount = count($messages);
            }

            $db->commit();

            // Sync database records back to all secondary backup files
            syncSecondaryBackups($db);

            // Sync master data to JSON files
            $encodedMaster = json_encode(fetchMasterDataForBackup($db), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
            $targets = [getDataDirectory(), __DIR__ . '/data', dirname(dirname(__DIR__)) . '/api/data', dirname(dirname(__DIR__)) . '/dist/api/data'];
            $seen = [];
            foreach ($targets as $t) {
                $real = realpath($t);
                if ($real && !isset($seen[$real]) && is_dir($real)) {
                    $seen[$real] = true;
                    @file_put_contents($real . '/master_data.json', $encodedMaster, LOCK_EX);
                }
            }

            // Sync live classes to JSON files
            $liveAll = $db->query('SELECT id, title, subject, language, batch, day_of_week, date, time, duration_minutes, meet_url, instructor, topic, sort_order, status FROM live_classes ORDER BY sort_order ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC);
            $encodedLive = json_encode($liveAll, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
            $seen = [];
            foreach ($targets as $t) {
                $real = realpath($t);
                if ($real && !isset($seen[$real]) && is_dir($real)) {
                    $seen[$real] = true;
                    @file_put_contents($real . '/live_classes.json', $encodedLive, LOCK_EX);
                }
            }

            // Sync FAQs to JSON files
            if (function_exists('syncSecondaryFaqBackups')) {
                syncSecondaryFaqBackups($db);
            }

            // Sync messages to secondary JSON files
            if ($restoredMessagesCount > 0) {
                try {
                    $allMsgs = $db->query('SELECT id, title, content, type, language, subject, batch, action_url, action_label, is_popup, popup_duration, status, banner_url, views_count, created_at, expires_at FROM messages ORDER BY created_at DESC')->fetchAll(PDO::FETCH_ASSOC);
                    $encodedMsgs = json_encode($allMsgs, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
                    foreach ($targets as $t) {
                        $real = realpath($t);
                        if ($real && !isset($seen[$real . '/messages.json']) && is_dir($real)) {
                            $seen[$real . '/messages.json'] = true;
                            @file_put_contents($real . '/messages.json', $encodedMsgs, LOCK_EX);
                        }
                    }
                } catch (Exception $e) {}
            }

            // 6. Restore Students & Registration Settings (in students.db)
            $restoredStudentsCount = 0;
            if (is_array($students) || is_array($registrationSettings)) {
                try {
                    $studentsDbPath = getDataDirectory() . '/students.db';
                    $sdb = new PDO('sqlite:' . $studentsDbPath, null, null, [
                        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
                    ]);
                    if (file_exists(__DIR__ . '/students.php')) {
                        require_once __DIR__ . '/students.php';
                        if (function_exists('initStudentsDBSchema')) {
                            initStudentsDBSchema($sdb);
                        }
                    }
                    if (is_array($students)) {
                        if (!$isUpdateMode) {
                            $sdb->exec('DELETE FROM students');
                        }
                        $insStudent = $sdb->prepare('
                            INSERT OR REPLACE INTO students (
                                id, whatsapp_number, country_code, phone, first_name, last_name, dob, age,
                                batch, batch_name, city, address, additional_info, status, registered_at,
                                updated_at, last_login_at, last_active_at, login_count, device_info
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        ');
                        foreach ($students as $st) {
                            $insStudent->execute([
                                !empty($st['id']) ? intval($st['id']) : null,
                                trim($st['whatsapp_number'] ?? ''),
                                trim($st['country_code'] ?? '+91'),
                                trim($st['phone'] ?? ''),
                                trim($st['first_name'] ?? ''),
                                trim($st['last_name'] ?? ''),
                                trim($st['dob'] ?? ''),
                                isset($st['age']) ? intval($st['age']) : null,
                                trim($st['batch'] ?? ''),
                                trim($st['batch_name'] ?? ''),
                                trim($st['city'] ?? ''),
                                trim($st['address'] ?? ''),
                                trim($st['additional_info'] ?? ''),
                                strtolower(trim($st['status'] ?? 'pending')),
                                trim($st['registered_at'] ?? date('c')),
                                trim($st['updated_at'] ?? date('c')),
                                trim($st['last_login_at'] ?? ''),
                                trim($st['last_active_at'] ?? ''),
                                isset($st['login_count']) ? intval($st['login_count']) : 0,
                                trim($st['device_info'] ?? '')
                            ]);
                        }
                        $restoredStudentsCount = count($students);
                    }

                    if (is_array($registrationSettings)) {
                        $insReg = $sdb->prepare('INSERT OR REPLACE INTO registration_settings (key, value) VALUES (?, ?)');
                        foreach ($registrationSettings as $k => $v) {
                            $insReg->execute([$k, is_array($v) ? json_encode($v) : strval($v)]);
                        }
                    }
                } catch (Exception $e) {
                    error_log('Error restoring students in backup: ' . $e->getMessage());
                }
            }

            $modeText = $isUpdateMode ? 'Updated & Merged' : 'Overwritten & Restored';
            $chapterDetail = $isUpdateMode
                ? "{$newChaptersCount} new, {$updatedChaptersCount} updated"
                : "{$restoredChaptersCount} total";

            echo json_encode([
                'success' => true,
                'message' => "Backup {$modeText} successfully ({$chapterDetail} chapters, " .
                             "{$restoredMasterSummary['languages']} languages, " .
                             "{$restoredMasterSummary['subjects']} subjects, " .
                             "{$restoredMasterSummary['batches']} batches, " .
                             "{$restoredMasterSummary['topics']} topics, " .
                             "{$restoredMasterSummary['sub_topics']} sub-topics, " .
                             "{$restoredLiveCount} live classes, {$restoredFaqCount} FAQs, " .
                             "{$restoredMessagesCount} messages, {$restoredStudentsCount} students).",
                'data' => [
                    'mode' => $isUpdateMode ? 'update' : 'overwrite',
                    'restored_chapters' => $restoredChaptersCount,
                    'new_chapters' => $newChaptersCount,
                    'updated_chapters' => $updatedChaptersCount,
                    'restored_master' => $restoredMasterSummary,
                    'restored_messages' => $restoredMessagesCount,
                    'restored_students' => $restoredStudentsCount
                ]
            ], JSON_UNESCAPED_UNICODE);
            exit();

        } catch (Exception $e) {
            $db->rollBack();
            throw $e;
        }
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
