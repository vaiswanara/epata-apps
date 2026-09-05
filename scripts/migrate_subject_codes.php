<?php
/**
 * Migration Script: Migrate Subject Codes to Language-Specific Unique IDs
 * - Telugu Astrology  -> ast-te
 * - Kannada Astrology -> ast-kn
 * - Telugu Psychology -> ms-te
 * - Kannada Psychology -> ms-kn
 */

require_once __DIR__ . '/../api/config.php';
require_once __DIR__ . '/../api/db.php';

echo "=== E-PATA SUBJECT CODE MIGRATION START ===\n";

$dataDir = getDataDirectory();
echo "Active Data Directory: {$dataDir}\n";

// 1. Create Timestamped Backup Directory
$backupDir = $dataDir . '/backup_pre_subj_mig_' . date('Ymd_His');
if (!is_dir($backupDir)) {
    mkdir($backupDir, 0775, true);
}
echo "Creating backup in: {$backupDir}\n";

$filesToBackup = ['epata.db', 'master_data.json', 'chapters.json', 'chapters.csv', 'live_classes.json', 'faqs.json'];
foreach ($filesToBackup as $f) {
    if (file_exists($dataDir . '/' . $f)) {
        copy($dataDir . '/' . $f, $backupDir . '/' . $f);
        echo " - Backed up: {$f}\n";
    }
}

$db = getDB();

// 2. Pre-check counts
$preChapterCount = $db->query("SELECT COUNT(*) FROM chapters")->fetchColumn();
echo "Pre-migration total chapters: {$preChapterCount}\n";

$db->beginTransaction();

try {
    // 3. Update Subjects Table
    $db->exec("DELETE FROM subjects");
    $stmtSub = $db->prepare("INSERT INTO subjects (id, language_id, name, sort_order, status) VALUES (?, ?, ?, ?, ?)");
    
    $newSubjects = [
        ['ast-kn', 'kannada', 'Astrology', 0, 'active'],
        ['ast-te', 'telugu', 'Astrology', 1, 'active'],
        ['ms-kn', 'kannada', 'Psychology', 2, 'active'],
        ['ms-te', 'telugu', 'Psychology', 3, 'active']
    ];
    foreach ($newSubjects as $s) {
        $stmtSub->execute($s);
    }
    echo "✔ Subjects table populated with 4 unique records.\n";

    // 4. Update Chapters Table
    $updChapKnAst = $db->exec("UPDATE chapters SET subject = 'ast-kn' WHERE LOWER(TRIM(language)) = 'kannada' AND LOWER(TRIM(subject)) IN ('astrology', 'ast-kn')");
    $updChapTeAst = $db->exec("UPDATE chapters SET subject = 'ast-te' WHERE LOWER(TRIM(language)) = 'telugu' AND LOWER(TRIM(subject)) IN ('astrology', 'ast-te')");
    $updChapKnMs  = $db->exec("UPDATE chapters SET subject = 'ms-kn' WHERE LOWER(TRIM(language)) = 'kannada' AND LOWER(TRIM(subject)) IN ('psychology', 'mana:shaastra', 'ms-kn')");
    $updChapTeMs  = $db->exec("UPDATE chapters SET subject = 'ms-te' WHERE LOWER(TRIM(language)) = 'telugu' AND LOWER(TRIM(subject)) IN ('psychology', 'mana:shaastra', 'ms-te')");
    echo "✔ Chapters updated: Kannada Astrology: {$updChapKnAst}, Telugu Astrology: {$updChapTeAst}, Kannada Psychology: {$updChapKnMs}, Telugu Psychology: {$updChapTeMs}\n";

    // 5. Update Batches Table
    $db->exec("UPDATE batches SET subject_id = 'ast-kn' WHERE LOWER(TRIM(language_id)) = 'kannada' AND LOWER(TRIM(subject_id)) IN ('astrology', 'ast-kn')");
    $db->exec("UPDATE batches SET subject_id = 'ast-te' WHERE LOWER(TRIM(language_id)) = 'telugu' AND LOWER(TRIM(subject_id)) IN ('astrology', 'ast-te')");
    $db->exec("UPDATE batches SET subject_id = 'ms-kn' WHERE LOWER(TRIM(language_id)) = 'kannada' AND LOWER(TRIM(subject_id)) IN ('psychology', 'mana:shaastra', 'ms-kn')");
    $db->exec("UPDATE batches SET subject_id = 'ms-te' WHERE LOWER(TRIM(language_id)) = 'telugu' AND LOWER(TRIM(subject_id)) IN ('psychology', 'mana:shaastra', 'ms-te')");

    // Ensure Telugu Astrology Batch 2025 exists
    $teBatchCheck = $db->query("SELECT COUNT(*) FROM batches WHERE language_id = 'telugu' AND subject_id = 'ast-te'")->fetchColumn();
    if ($teBatchCheck == 0) {
        $db->exec("INSERT OR IGNORE INTO batches (id, language_id, subject_id, name, sort_order, status) VALUES ('2025', 'telugu', 'ast-te', '2025', 0, 'active')");
        echo "✔ Added default 2025 batch for Telugu Astrology.\n";
    }
    echo "✔ Batches table updated.\n";

    // 6. Update Live Classes Table
    $db->exec("UPDATE live_classes SET subject = 'ast-kn' WHERE LOWER(TRIM(language)) = 'kannada' AND LOWER(TRIM(subject)) IN ('astrology', 'ast-kn')");
    $db->exec("UPDATE live_classes SET subject = 'ast-te' WHERE LOWER(TRIM(language)) = 'telugu' AND LOWER(TRIM(subject)) IN ('astrology', 'ast-te')");
    $db->exec("UPDATE live_classes SET subject = 'ms-kn' WHERE LOWER(TRIM(language)) = 'kannada' AND LOWER(TRIM(subject)) IN ('psychology', 'mana:shaastra', 'ms-kn')");
    $db->exec("UPDATE live_classes SET subject = 'ms-te' WHERE LOWER(TRIM(language)) = 'telugu' AND LOWER(TRIM(subject)) IN ('psychology', 'mana:shaastra', 'ms-te')");
    echo "✔ Live classes table updated.\n";

    // 7. Update Topics & Sub-Topics
    $db->exec("UPDATE topics SET subject_id = 'ast-kn' WHERE LOWER(TRIM(language_id)) = 'kannada' AND LOWER(TRIM(subject_id)) = 'astrology'");
    $db->exec("UPDATE topics SET subject_id = 'ast-te' WHERE LOWER(TRIM(language_id)) = 'telugu' AND LOWER(TRIM(subject_id)) = 'astrology'");
    $db->exec("UPDATE topics SET subject_id = 'ms-kn' WHERE LOWER(TRIM(language_id)) = 'kannada' AND LOWER(TRIM(subject_id)) = 'psychology'");
    $db->exec("UPDATE topics SET subject_id = 'ms-te' WHERE LOWER(TRIM(language_id)) = 'telugu' AND LOWER(TRIM(subject_id)) = 'psychology'");

    $db->exec("UPDATE sub_topics SET subject_id = 'ast-kn' WHERE LOWER(TRIM(language_id)) = 'kannada' AND LOWER(TRIM(subject_id)) = 'astrology'");
    $db->exec("UPDATE sub_topics SET subject_id = 'ast-te' WHERE LOWER(TRIM(language_id)) = 'telugu' AND LOWER(TRIM(subject_id)) = 'astrology'");
    $db->exec("UPDATE sub_topics SET subject_id = 'ms-kn' WHERE LOWER(TRIM(language_id)) = 'kannada' AND LOWER(TRIM(subject_id)) = 'psychology'");
    $db->exec("UPDATE sub_topics SET subject_id = 'ms-te' WHERE LOWER(TRIM(language_id)) = 'telugu' AND LOWER(TRIM(subject_id)) = 'psychology'");
    echo "✔ Topics & Sub-Topics updated.\n";

    $db->commit();
    echo "✔ Transaction committed successfully.\n";

} catch (Exception $e) {
    $db->rollBack();
    echo "❌ Migration failed and rolled back: " . $e->getMessage() . "\n";
    exit(1);
}

// 8. Secondary Backups Sync (Files)
echo "Syncing dual-sync JSON & CSV backup files...\n";
syncSecondaryBackups($db);

// Sync Master Data
$master = [
    'languages' => $db->query('SELECT id, name, sort_order, status FROM languages ORDER BY sort_order ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC),
    'subjects' => $db->query('SELECT id, language_id as language, name, sort_order, status FROM subjects ORDER BY language_id ASC, sort_order ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC),
    'batches' => $db->query('SELECT id, language_id as language, subject_id as subject, name, sort_order, status FROM batches ORDER BY language_id ASC, subject_id ASC, sort_order ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC),
    'topics' => $db->query('SELECT id, language_id as language, subject_id as subject, name, sort_order, status FROM topics ORDER BY sort_order ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC),
    'sub_topics' => $db->query('SELECT id, topic_id, language_id as language, subject_id as subject, name, sort_order, status FROM sub_topics ORDER BY sort_order ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC)
];
$encodedMaster = json_encode($master, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

// Sync Live Classes
$live = $db->query('SELECT id, title, subject, language, batch, day_of_week, date, time, duration_minutes, meet_url, instructor, topic, sort_order, status FROM live_classes ORDER BY sort_order ASC, id ASC')->fetchAll(PDO::FETCH_ASSOC);
$encodedLive = json_encode($live, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

$targets = [
    getDataDirectory(),
    __DIR__ . '/../api/data',
    __DIR__ . '/../dist/api/data'
];

$seen = [];
foreach ($targets as $t) {
    $real = realpath($t);
    if ($real && !isset($seen[$real]) && is_dir($real)) {
        $seen[$real] = true;
        file_put_contents($real . '/master_data.json', $encodedMaster, LOCK_EX);
        file_put_contents($real . '/live_classes.json', $encodedLive, LOCK_EX);
        
        $currentDb = getDBPath();
        if (realpath($currentDb) !== realpath($real . '/epata.db')) {
            copy($currentDb, $real . '/epata.db');
        }
        echo "✔ Synced files to: {$real}\n";
    }
}

// 9. Post-verification
echo "\n=== POST-MIGRATION VERIFICATION ===\n";
$postChapterCount = $db->query("SELECT COUNT(*) FROM chapters")->fetchColumn();
echo "Post-migration total chapters: {$postChapterCount} (Matches pre-count: " . ($postChapterCount == $preChapterCount ? 'YES' : 'NO') . ")\n";

echo "Chapters grouped by (language, subject):\n";
$chapSummary = $db->query("SELECT language, subject, count(*) as c FROM chapters GROUP BY language, subject ORDER BY language, subject")->fetchAll(PDO::FETCH_ASSOC);
foreach ($chapSummary as $row) {
    echo " - [{$row['language']}] {$row['subject']}: {$row['c']} chapters\n";
}

echo "\nSubjects in DB:\n";
$subSummary = $db->query("SELECT id, language_id, name, status FROM subjects ORDER BY language_id, id")->fetchAll(PDO::FETCH_ASSOC);
foreach ($subSummary as $row) {
    echo " - ID: {$row['id']} | Lang: {$row['language_id']} | Name: {$row['name']}\n";
}

echo "\nBatches in DB:\n";
$batchSummary = $db->query("SELECT id, language_id, subject_id, name FROM batches ORDER BY language_id, subject_id")->fetchAll(PDO::FETCH_ASSOC);
foreach ($batchSummary as $row) {
    echo " - Batch: {$row['name']} | Lang: {$row['language_id']} | Subject: {$row['subject_id']}\n";
}

echo "\nLive Classes in DB:\n";
$liveSummary = $db->query("SELECT id, title, language, subject, batch FROM live_classes")->fetchAll(PDO::FETCH_ASSOC);
foreach ($liveSummary as $row) {
    echo " - Live: {$row['title']} | Lang: {$row['language']} | Subject: {$row['subject']}\n";
}

echo "\n=== MIGRATION COMPLETED SUCCESSFULLY! ===\n";
