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
        // 1. EXACT cPanel path on user server!
        '/home/grcamp30/epata_db',
        // 2. 4 levels up from /public_html/vaiswanara.in/epata/api
        dirname(dirname(dirname(dirname(__DIR__)))) . '/epata_db',
        // 3. Document root parent (cPanel standard)
        $homeDir ? ($homeDir . '/epata_db') : null,
        // 4. 3 levels up from public_html/epata/api
        dirname(dirname(dirname(__DIR__))) . '/epata_db',
        // 5. 2 levels up from subdomain/api or dist/api
        dirname(dirname(__DIR__)) . '/epata_db',
        // 6. 1 level up from api/
        dirname(__DIR__) . '/epata_db',
        // 7. User HOME
        isset($_SERVER['HOME']) ? ($_SERVER['HOME'] . '/epata_db') : null,
        // 8. Local data directory fallback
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

    if ($isNew) {
        migrateFromLegacyFiles($pdo);
    } else {
        // Verify if tables have data, if empty, migrate
        $count = $pdo->query('SELECT COUNT(*) as c FROM chapters')->fetchColumn();
        if ($count == 0) {
            migrateFromLegacyFiles($pdo);
        }
    }

    return $pdo;
}

function initDBSchema(PDO $pdo) {
    $pdo->exec("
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
            docx_url TEXT DEFAULT '',
            video_url TEXT DEFAULT '',
            external_url TEXT DEFAULT '',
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
    ");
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
                $stmt = $pdo->prepare('INSERT OR REPLACE INTO batches (id, language_id, subject_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?, ?)');
                foreach ($master['batches'] as $idx => $b) {
                    $id = trim($b['id'] ?? '');
                    $lang = strtolower(trim($b['language'] ?? 'kannada'));
                    $sub = strtolower(trim($b['subject'] ?? 'astrology'));
                    $name = trim($b['name'] ?? $id);
                    $status = strtolower(trim($b['status'] ?? 'active'));
                    if ($id && $lang && $sub) $stmt->execute([$id, $lang, $sub, $name, $idx, $status]);
                }
            }
        }

        // 2. Migrate Chapters
        $chaptersFile = file_exists($dataDir . '/chapters.json') ? ($dataDir . '/chapters.json') : (__DIR__ . '/data/chapters.json');
        if (file_exists($chaptersFile)) {
            $chapters = json_decode(file_get_contents($chaptersFile), true) ?: [];
            if (!empty($chapters)) {
                $stmt = $pdo->prepare('
                    INSERT INTO chapters (chapter, title, language, subject, batch, docx_url, video_url, external_url, sort_order, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ');
                foreach ($chapters as $idx => $c) {
                    $stmt->execute([
                        trim($c['chapter'] ?? ''),
                        trim($c['title'] ?? ''),
                        strtolower(trim($c['language'] ?? 'kannada')),
                        strtolower(trim($c['subject'] ?? 'astrology')),
                        trim($c['batch'] ?? '2025'),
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
                        strtolower(trim($l['subject'] ?? 'astrology')),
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
                'docx_url' => $c['docx_url'],
                'video_url' => $c['video_url'],
                'external_url' => $c['external_url'],
                'status' => $c['status']
            ];
        }, $chapters);

        $jsonStr = json_encode($jsonRecords, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

        // 2. Format for chapters.csv
        $headers = ['language', 'subject', 'batch', 'chapter', 'title', 'docx_url', 'video_url', 'external_url', 'status'];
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
