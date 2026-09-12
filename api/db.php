<?php
/**
 * e-PATA Study Reader - SQLite Database Layer
 * Provides high-performance, ACID-compliant, concurrent database storage
 * with automatic migration and CSV/JSON backup synchronization.
 */

require_once __DIR__ . '/config.php';

function getDataDirectory() {
    static $resolvedDir = null;
    if ($resolvedDir !== null) return $resolvedDir;

    $docRoot = isset($_SERVER['DOCUMENT_ROOT']) ? $_SERVER['DOCUMENT_ROOT'] : '';
    $homeDir = $docRoot ? dirname($docRoot) : '';

    $candidates = [
        // 1. EXACT cPanel path on Live server with vaiswanara_db structure
        '/home/grcamp30/vaiswanara_db/epata_db',
        // 2. Relative to cPanel Document Root / User Home
        $homeDir ? ($homeDir . '/vaiswanara_db/epata_db') : null,
        dirname(dirname(dirname(dirname(__DIR__)))) . '/vaiswanara_db/epata_db',
        dirname(dirname(dirname(__DIR__))) . '/vaiswanara_db/epata_db',
        isset($_SERVER['HOME']) ? ($_SERVER['HOME'] . '/vaiswanara_db/epata_db') : null,
        // 3. Local development environment fallbacks
        dirname(__DIR__) . '/epata_db',
        dirname(dirname(__DIR__)) . '/epata_db',
        __DIR__ . '/data'
    ];

    // Priority 1: Pick directory that already contains epata.db or data files
    foreach ($candidates as $dir) {
        if ($dir && (@file_exists($dir . '/epata.db') || @file_exists($dir . '/chapters.json') || @file_exists($dir . '/chapters.csv'))) {
            $resolvedDir = realpath($dir) ?: $dir;
            return $resolvedDir;
        }
    }

    // Priority 2: Pick existing directory
    foreach ($candidates as $dir) {
        if ($dir && @is_dir($dir)) {
            $resolvedDir = realpath($dir) ?: $dir;
            return $resolvedDir;
        }
    }

    $defaultDir = __DIR__ . '/data';
    if (!is_dir($defaultDir)) {
        @mkdir($defaultDir, 0775, true);
    }
    $resolvedDir = realpath($defaultDir) ?: $defaultDir;
    return $resolvedDir;
}

function getDBPath() {
    return getDataDirectory() . '/epata.db';
}

function getDB() {
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    $dbFile = getDBPath();
    $isNew = !file_exists($dbFile) || filesize($dbFile) === 0;

    $pdo = new PDO('sqlite:' . $dbFile, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_TIMEOUT => 15
    ]);

    // WAL mode for high concurrency non-blocking reads & writes
    $pdo->exec('PRAGMA journal_mode = WAL;');
    $pdo->exec('PRAGMA synchronous = NORMAL;');
    $pdo->exec('PRAGMA foreign_keys = ON;');

    initDBSchema($pdo);

    $isMigrated = false;
    try {
        $stmt = $pdo->query("SELECT value FROM system_settings WHERE key = 'initial_migration_done'");
        $val = $stmt ? $stmt->fetchColumn() : null;
        $isMigrated = ($val === '1');
    } catch (Exception $e) {}

    if (!$isMigrated) {
        if ($isNew) {
            migrateFromLegacyFiles($pdo);
        } else {
            $count = (int)$pdo->query('SELECT COUNT(*) as c FROM chapters')->fetchColumn();
            if ($count == 0) {
                migrateFromLegacyFiles($pdo);
            }
        }
        try {
            $pdo->exec("INSERT OR REPLACE INTO system_settings (key, value) VALUES ('initial_migration_done', '1')");
        } catch (Exception $e) {}
    }

    return $pdo;
}

function initDBSchema(PDO $pdo) {
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS system_settings (
            key TEXT PRIMARY KEY,
            value TEXT
        );

        CREATE TABLE IF NOT EXISTS languages (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            sort_order INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active'
        );

        CREATE TABLE IF NOT EXISTS subjects (
            id TEXT NOT NULL,
            language_id TEXT NOT NULL,
            name TEXT NOT NULL,
            sort_order INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active',
            PRIMARY KEY (id, language_id)
        );

        CREATE TABLE IF NOT EXISTS batches (
            id TEXT NOT NULL,
            language_id TEXT NOT NULL,
            subject_id TEXT NOT NULL,
            name TEXT NOT NULL,
            whatsapp_url TEXT DEFAULT '',
            start_date TEXT DEFAULT '',
            end_date TEXT DEFAULT '',
            sort_order INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active',
            PRIMARY KEY (id, language_id, subject_id)
        );

        CREATE TABLE IF NOT EXISTS chapters (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chapter TEXT NOT NULL,
            title TEXT NOT NULL,
            language TEXT NOT NULL,
            subject TEXT NOT NULL,
            batch TEXT NOT NULL,
            topic TEXT DEFAULT '',
            sub_topic TEXT DEFAULT '',
            docx_url TEXT DEFAULT '',
            video_url TEXT DEFAULT '',
            external_url TEXT DEFAULT '',
            transcript_url TEXT DEFAULT '',
            sort_order INTEGER DEFAULT 0,
            status TEXT DEFAULT 'ON',
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_chapters_scope ON chapters (language, subject, batch);
        CREATE INDEX IF NOT EXISTS idx_chapters_code ON chapters (chapter);
        CREATE INDEX IF NOT EXISTS idx_chapters_order ON chapters (sort_order);

        CREATE TABLE IF NOT EXISTS live_classes (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            subject TEXT NOT NULL,
            language TEXT NOT NULL,
            batch TEXT NOT NULL,
            day_of_week TEXT DEFAULT '',
            date TEXT DEFAULT '',
            time TEXT DEFAULT '07:30 AM',
            duration_minutes INTEGER DEFAULT 90,
            meet_url TEXT DEFAULT '',
            instructor TEXT DEFAULT 'Vaiswanara',
            topic TEXT DEFAULT '',
            sort_order INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active',
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS faqs (
            id TEXT PRIMARY KEY,
            question_id TEXT DEFAULT '',
            language TEXT NOT NULL,
            subject TEXT NOT NULL,
            batch TEXT NOT NULL,
            chapter TEXT DEFAULT '',
            topic TEXT NOT NULL,
            sub_topic TEXT DEFAULT '',
            question TEXT NOT NULL,
            answer TEXT DEFAULT '',
            student_name TEXT DEFAULT '',
            youtube_url TEXT DEFAULT '',
            start_time TEXT DEFAULT '',
            end_time TEXT DEFAULT '',
            docx_url TEXT DEFAULT '',
            pdf_url TEXT DEFAULT '',
            external_url TEXT DEFAULT '',
            external_links TEXT DEFAULT '',
            sort_order INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active',
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS topics (
            id TEXT NOT NULL,
            name TEXT NOT NULL,
            language_id TEXT DEFAULT 'all',
            subject_id TEXT DEFAULT 'all',
            sort_order INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active',
            PRIMARY KEY (id, language_id, subject_id)
        );

        CREATE TABLE IF NOT EXISTS sub_topics (
            id TEXT NOT NULL,
            topic_id TEXT NOT NULL,
            name TEXT NOT NULL,
            language_id TEXT DEFAULT 'all',
            subject_id TEXT DEFAULT 'all',
            sort_order INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active',
            PRIMARY KEY (id, topic_id)
        );

        CREATE INDEX IF NOT EXISTS idx_sub_topics_parent ON sub_topics (topic_id);

        CREATE TABLE IF NOT EXISTS messages (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            type TEXT DEFAULT 'announcement',
            language TEXT DEFAULT 'all',
            subject TEXT DEFAULT 'all',
            batch TEXT DEFAULT 'all',
            action_url TEXT DEFAULT '',
            action_label TEXT DEFAULT '',
            is_popup INTEGER DEFAULT 1,
            popup_duration INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active',
            banner_url TEXT DEFAULT '',
            views_count INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            expires_at DATETIME
        );
        CREATE INDEX IF NOT EXISTS idx_messages_scope ON messages (language, batch, status);
        CREATE INDEX IF NOT EXISTS idx_messages_created ON messages (created_at);

        CREATE TABLE IF NOT EXISTS books (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            author TEXT DEFAULT '',
            language TEXT NOT NULL,
            category TEXT DEFAULT 'Astrology Classical',
            batch TEXT DEFAULT 'all',
            drive_id TEXT DEFAULT '',
            drive_url TEXT DEFAULT '',
            description TEXT DEFAULT '',
            cover_image TEXT DEFAULT '',
            pages INTEGER DEFAULT 0,
            year TEXT DEFAULT 'Classic',
            tags TEXT DEFAULT '',
            sort_order INTEGER DEFAULT 0,
            status TEXT DEFAULT 'active',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_books_scope ON books (language, category, status);
        CREATE INDEX IF NOT EXISTS idx_books_order ON books (sort_order);
    ");

    // Auto-migrate messages table columns if they do not exist
    try {
        $msgCols = $pdo->query("PRAGMA table_info(messages)")->fetchAll(PDO::FETCH_ASSOC);
        $msgColNames = array_map(function($c) { return strtolower($c['name']); }, $msgCols);
        if (!in_array('banner_url', $msgColNames)) {
            $pdo->exec("ALTER TABLE messages ADD COLUMN banner_url TEXT DEFAULT ''");
        }
        if (!in_array('views_count', $msgColNames)) {
            $pdo->exec("ALTER TABLE messages ADD COLUMN views_count INTEGER DEFAULT 0");
        }
    } catch (Exception $e) {}

    // Auto-migrate chapters table columns if they do not exist
    try {
        $chapCols = $pdo->query("PRAGMA table_info(chapters)")->fetchAll(PDO::FETCH_ASSOC);
        $chapColNames = array_map(function($c) { return strtolower($c['name']); }, $chapCols);
        if (!in_array('topic', $chapColNames)) {
            $pdo->exec("ALTER TABLE chapters ADD COLUMN topic TEXT DEFAULT ''");
        }
        if (!in_array('sub_topic', $chapColNames)) {
            $pdo->exec("ALTER TABLE chapters ADD COLUMN sub_topic TEXT DEFAULT ''");
        }
        if (!in_array('transcript_url', $chapColNames)) {
            $pdo->exec("ALTER TABLE chapters ADD COLUMN transcript_url TEXT DEFAULT ''");
        }
        $pdo->exec("CREATE INDEX IF NOT EXISTS idx_chapters_topic ON chapters (topic, sub_topic);");
    } catch (Exception $e) {}

    // Auto-migrate faqs table columns if they do not exist
    try {
        $cols = $pdo->query("PRAGMA table_info(faqs)")->fetchAll(PDO::FETCH_ASSOC);
        $colNames = array_map(function($c) { return strtolower($c['name']); }, $cols);
        if (!in_array('question_id', $colNames)) {
            $pdo->exec("ALTER TABLE faqs ADD COLUMN question_id TEXT DEFAULT ''");
        }
        if (!in_array('external_links', $colNames)) {
            $pdo->exec("ALTER TABLE faqs ADD COLUMN external_links TEXT DEFAULT ''");
        }
    } catch (Exception $e) {}

    // Auto-migrate batches table columns if they do not exist
    try {
        $bCols = $pdo->query("PRAGMA table_info(batches)")->fetchAll(PDO::FETCH_ASSOC);
        $bColNames = array_map(function($c) { return strtolower($c['name']); }, $bCols);
        if (!in_array('whatsapp_url', $bColNames)) {
            $pdo->exec("ALTER TABLE batches ADD COLUMN whatsapp_url TEXT DEFAULT ''");
        }
        if (!in_array('start_date', $bColNames)) {
            $pdo->exec("ALTER TABLE batches ADD COLUMN start_date TEXT DEFAULT ''");
        }
        if (!in_array('end_date', $bColNames)) {
            $pdo->exec("ALTER TABLE batches ADD COLUMN end_date TEXT DEFAULT ''");
        }
    } catch (Exception $e) {}

    try {
        $topicCount = $pdo->query('SELECT COUNT(*) FROM topics')->fetchColumn();
        if ($topicCount == 0) {
            $pdo->exec("INSERT OR IGNORE INTO topics (id, name, language_id, subject_id, sort_order, status) VALUES ('General', 'General', 'all', 'all', 0, 'active')");
            $pdo->exec("INSERT OR IGNORE INTO sub_topics (id, topic_id, name, language_id, subject_id, sort_order, status) VALUES ('General', 'General', 'General', 'all', 'all', 0, 'active')");
        }
    } catch (Exception $e) {}
}

function migrateFromLegacyFiles(PDO $pdo) {
    $dataDir = getDataDirectory();
    $pdo->beginTransaction();
    try {
        // 1. Migrate Master Data
        $masterFile = file_exists($dataDir . '/master_data.json') ? ($dataDir . '/master_data.json') : (__DIR__ . '/data/master_data.json');
        if (file_exists($masterFile)) {
            $master = json_decode(file_get_contents($masterFile), true) ?: [];

            // Languages
            if (!empty($master['languages'])) {
                $stmt = $pdo->prepare('INSERT OR REPLACE INTO languages (id, name, sort_order, status) VALUES (?, ?, ?, ?)');
                foreach ($master['languages'] as $idx => $l) {
                    $id = strtolower(trim($l['id'] ?? ''));
                    $name = trim($l['name'] ?? ucfirst($id));
                    $status = strtolower(trim($l['status'] ?? 'active'));
                    if ($id) $stmt->execute([$id, $name, $idx, $status]);
                }
            }

            // Subjects
            if (!empty($master['subjects'])) {
                $stmt = $pdo->prepare('INSERT OR REPLACE INTO subjects (id, language_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?)');
                foreach ($master['subjects'] as $idx => $s) {
                    $id = strtolower(trim($s['id'] ?? ''));
                    $lang = strtolower(trim($s['language'] ?? 'kannada'));
                    $name = trim($s['name'] ?? ucfirst($id));
                    $status = strtolower(trim($s['status'] ?? 'active'));
                    if ($id && $lang) $stmt->execute([$id, $lang, $name, $idx, $status]);
                }
            }

            // Batches
            if (!empty($master['batches'])) {
                $stmt = $pdo->prepare('INSERT OR REPLACE INTO batches (id, language_id, subject_id, name, whatsapp_url, start_date, end_date, sort_order, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
                foreach ($master['batches'] as $idx => $b) {
                    $id = trim($b['id'] ?? '');
                    $lang = strtolower(trim($b['language'] ?? 'kannada'));
                    $sub = strtolower(trim($b['subject'] ?? 'ast-kn'));
                    $name = trim($b['name'] ?? $id);
                    $waUrl = trim($b['whatsapp_url'] ?? '');
                    $startDate = trim($b['start_date'] ?? '');
                    $endDate = trim($b['end_date'] ?? '');
                    $status = strtolower(trim($b['status'] ?? 'active'));
                    if ($id && $lang && $sub) $stmt->execute([$id, $lang, $sub, $name, $waUrl, $startDate, $endDate, $idx, $status]);
                }
            }
            // Topics
            if (!empty($master['topics'])) {
                $stmt = $pdo->prepare('INSERT OR REPLACE INTO topics (id, language_id, subject_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?, ?)');
                foreach ($master['topics'] as $idx => $t) {
                    $id = trim($t['id'] ?? $t['name'] ?? '');
                    $name = trim($t['name'] ?? $id);
                    $lang = strtolower(trim($t['language'] ?? 'all'));
                    $sub = strtolower(trim($t['subject'] ?? 'all'));
                    $status = strtolower(trim($t['status'] ?? 'active'));
                    if ($id) $stmt->execute([$id, $lang, $sub, $name, $idx, $status]);
                }
            }

            // Sub-Topics
            if (!empty($master['sub_topics'])) {
                $stmt = $pdo->prepare('INSERT OR REPLACE INTO sub_topics (id, topic_id, language_id, subject_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?, ?, ?)');
                foreach ($master['sub_topics'] as $idx => $st) {
                    $id = trim($st['id'] ?? $st['name'] ?? '');
                    $topicId = trim($st['topic_id'] ?? 'General');
                    $name = trim($st['name'] ?? $id);
                    $lang = strtolower(trim($st['language'] ?? 'all'));
                    $sub = strtolower(trim($st['subject'] ?? 'all'));
                    $status = strtolower(trim($st['status'] ?? 'active'));
                    if ($id) $stmt->execute([$id, $topicId, $lang, $sub, $name, $idx, $status]);
                }
            }
        }

        // 2. Migrate Chapters
        $chaptersFile = file_exists($dataDir . '/chapters.json') ? ($dataDir . '/chapters.json') : (__DIR__ . '/data/chapters.json');
        if (file_exists($chaptersFile)) {
            $chapters = json_decode(file_get_contents($chaptersFile), true) ?: [];
            if (!empty($chapters)) {
                $stmt = $pdo->prepare('
                    INSERT INTO chapters (chapter, title, language, subject, batch, topic, sub_topic, docx_url, video_url, external_url, sort_order, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ');
                foreach ($chapters as $idx => $c) {
                    $stmt->execute([
                        trim($c['chapter'] ?? ''),
                        trim($c['title'] ?? ''),
                        strtolower(trim($c['language'] ?? 'kannada')),
                        strtolower(trim($c['subject'] ?? 'ast-kn')),
                        trim($c['batch'] ?? '2025'),
                        trim($c['topic'] ?? ''),
                        trim($c['sub_topic'] ?? ''),
                        trim($c['docx_url'] ?? $c['url'] ?? ''),
                        trim($c['video_url'] ?? ''),
                        trim($c['external_url'] ?? ''),
                        $idx,
                        (strtoupper($c['status'] ?? 'ON') === 'OFF' ? 'OFF' : 'ON')
                    ]);
                }
            }
        }

        // 3. Migrate Live Classes
        $liveFile = file_exists($dataDir . '/live_classes.json') ? ($dataDir . '/live_classes.json') : (__DIR__ . '/data/live_classes.json');
        if (!file_exists($liveFile) || filesize($liveFile) < 10) {
            $distLive = dirname(dirname(__DIR__)) . '/dist/api/data/live_classes.json';
            if (file_exists($distLive)) $liveFile = $distLive;
        }
        if (file_exists($liveFile)) {
            $live = json_decode(file_get_contents($liveFile), true) ?: [];
            if (!empty($live)) {
                $stmt = $pdo->prepare('
                    INSERT OR REPLACE INTO live_classes (id, title, subject, language, batch, day_of_week, date, time, duration_minutes, meet_url, instructor, topic, sort_order, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ');
                foreach ($live as $idx => $l) {
                    $id = trim($l['id'] ?? ('live-' . ($idx + 1)));
                    $stmt->execute([
                        $id,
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
            }
        }

        // 4. Migrate FAQs
        $faqsFile = file_exists($dataDir . '/faqs.json') ? ($dataDir . '/faqs.json') : (__DIR__ . '/data/faqs.json');
        if (!file_exists($faqsFile) || filesize($faqsFile) < 10) {
            $distFaqs = dirname(dirname(__DIR__)) . '/dist/api/data/faqs.json';
            if (file_exists($distFaqs)) $faqsFile = $distFaqs;
        }
        if (file_exists($faqsFile)) {
            $faqsList = json_decode(file_get_contents($faqsFile), true) ?: [];
            if (!empty($faqsList)) {
                $stmt = $pdo->prepare('
                    INSERT OR REPLACE INTO faqs (id, language, subject, batch, chapter, topic, sub_topic, question, answer, student_name, youtube_url, start_time, end_time, docx_url, pdf_url, external_url, sort_order, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ');
                foreach ($faqsList as $idx => $f) {
                    $id = trim($f['id'] ?? ('faq-' . ($idx + 1)));
                    $stmt->execute([
                        $id,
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
            }
        }

        $pdo->commit();
        syncSecondaryBackups($pdo);
    } catch (Exception $e) {
        $pdo->rollBack();
        error_log('Migration to SQLite failed: ' . $e->getMessage());
    }
}

/**
 * Dump database records back to CSV and JSON files for external backup and download
 */
function syncSecondaryBackups(PDO $pdo) {
    try {
        $chapters = $pdo->query('SELECT * FROM chapters ORDER BY sort_order ASC, id ASC')->fetchAll();

        // 1. Format for chapters.json
        $jsonRecords = array_map(function($c) {
            return [
                'language' => $c['language'],
                'subject' => $c['subject'],
                'batch' => $c['batch'],
                'chapter' => $c['chapter'],
                'title' => $c['title'],
                'topic' => $c['topic'] ?? '',
                'sub_topic' => $c['sub_topic'] ?? '',
                'docx_url' => $c['docx_url'],
                'video_url' => $c['video_url'],
                'external_url' => $c['external_url'],
                'transcript_url' => $c['transcript_url'] ?? '',
                'status' => $c['status']
            ];
        }, $chapters);

        $jsonStr = json_encode($jsonRecords, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

        // 2. Format for chapters.csv
        $headers = ['language', 'subject', 'batch', 'chapter', 'title', 'topic', 'sub_topic', 'docx_url', 'video_url', 'external_url', 'transcript_url', 'status'];
        $csvLines = [implode(',', $headers)];
        foreach ($jsonRecords as $r) {
            $line = [];
            foreach ($headers as $h) {
                $val = (string)($r[$h] ?? '');
                if (strpos($val, ',') !== false || strpos($val, '"') !== false || strpos($val, "\n") !== false || strpos($val, "\r") !== false) {
                    $val = '"' . str_replace('"', '""', $val) . '"';
                }
                $line[] = $val;
            }
            $csvLines[] = implode(',', $line);
        }
        $csvStr = implode("\r\n", $csvLines);

        // 3. Save copies in primary data directory (e.g. /epata_db or local) and dist
        $targets = [
            getDataDirectory(),
            __DIR__ . '/data',
            dirname(dirname(__DIR__)) . '/api/data',
            dirname(dirname(__DIR__)) . '/dist/api/data'
        ];

        $seen = [];
        foreach ($targets as $t) {
            $real = realpath($t);
            if ($real && !isset($seen[$real]) && is_dir($real)) {
                $seen[$real] = true;
                @file_put_contents($real . '/chapters.json', $jsonStr, LOCK_EX);
                @file_put_contents($real . '/chapters.csv', $csvStr, LOCK_EX);

                // Copy epata.db if target differs
                $currentDb = getDBPath();
                if (realpath($currentDb) !== realpath($real . '/epata.db')) {
                    @copy($currentDb, $real . '/epata.db');
                }
            }
        }
    } catch (Exception $e) {
        error_log('Secondary backup sync failed: ' . $e->getMessage());
    }
}

/**
 * Dump FAQ database records back to faqs.json for backup and static fallback
 */
function syncSecondaryFaqBackups(PDO $pdo) {
    try {
        $faqs = $pdo->query('SELECT * FROM faqs ORDER BY sort_order ASC, id ASC')->fetchAll();
        $jsonStr = json_encode($faqs, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

        $targets = [
            getDataDirectory(),
            __DIR__ . '/data',
            dirname(dirname(__DIR__)) . '/api/data',
            dirname(dirname(__DIR__)) . '/dist/api/data'
        ];

        $seen = [];
        foreach ($targets as $t) {
            $real = realpath($t);
            if ($real && !isset($seen[$real]) && is_dir($real)) {
                $seen[$real] = true;
                @file_put_contents($real . '/faqs.json', $jsonStr, LOCK_EX);
            }
        }
    } catch (Exception $e) {
        error_log('Secondary FAQ backup sync failed: ' . $e->getMessage());
    }
}

