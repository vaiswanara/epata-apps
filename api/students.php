<?php
/**
 * e-PATA - Student Registration & Management API
 * Stores student records in a separate SQLite database (students.db).
 */

date_default_timezone_set('Asia/Kolkata');

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

function getStudentsDBPath() {
    return getDataDirectory() . '/students.db';
}

function getStudentsDB() {
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    $dbFile = getStudentsDBPath();
    $pdo = new PDO('sqlite:' . $dbFile, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_TIMEOUT => 15
    ]);

    $pdo->exec('PRAGMA journal_mode = WAL;');
    $pdo->exec('PRAGMA synchronous = NORMAL;');

    initStudentsDBSchema($pdo);
    return $pdo;
}

function initStudentsDBSchema(PDO $pdo) {
    // 1. Create registration_settings table for Admin-selected open batches
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS registration_settings (
            key TEXT PRIMARY KEY,
            value TEXT
        );
    ");

    // 2. Create students table if not exists (with default status 'pending')
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS students (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            whatsapp_number TEXT NOT NULL,
            country_code TEXT DEFAULT '+91',
            phone TEXT NOT NULL,
            first_name TEXT NOT NULL,
            last_name TEXT NOT NULL,
            dob DATE NOT NULL,
            age INTEGER,
            batch TEXT NOT NULL,
            batch_name TEXT DEFAULT '',
            city TEXT NOT NULL,
            address TEXT DEFAULT '',
            additional_info TEXT DEFAULT '',
            status TEXT DEFAULT 'pending',
            registered_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_students_batch ON students (batch);
        CREATE INDEX IF NOT EXISTS idx_students_status ON students (status);
    ");

    // 3. Deduplicate any existing duplicate entries by whatsapp_number (keeping latest record)
    try {
        $pdo->exec("
            DELETE FROM students 
            WHERE id NOT IN (
                SELECT MAX(id) FROM students GROUP BY whatsapp_number
            )
        ");
    } catch (Exception $e) {}

    // 4. Ensure UNIQUE index on whatsapp_number (1 WhatsApp number = 1 Student record)
    try {
        $pdo->exec("
            CREATE UNIQUE INDEX IF NOT EXISTS idx_students_unique_wa ON students (whatsapp_number);
        ");
    } catch (Exception $e) {}

    // 5. Ensure columns for app usage & activity tracking exist
    $columnsToAdd = [
        'last_login_at' => 'DATETIME',
        'last_active_at' => 'DATETIME',
        'login_count' => 'INTEGER DEFAULT 0',
        'device_info' => 'TEXT DEFAULT \'\''
    ];
    foreach ($columnsToAdd as $col => $type) {
        try {
            $pdo->exec("ALTER TABLE students ADD COLUMN {$col} {$type};");
        } catch (Exception $e) {
            // Column already exists or already migrated
        }
    }
}

function calculateAge($dobString) {
    if (empty($dobString)) return null;
    try {
        $dob = new DateTime($dobString);
        $today = new DateTime('today');
        return (int)$dob->diff($today)->y;
    } catch (Exception $e) {
        return null;
    }
}

function formatWhatsAppNumber($countryCode, $phone) {
    $cleanCode = preg_replace('/[^0-9+]/', '', trim((string)$countryCode));
    if (empty($cleanCode)) $cleanCode = '+91';
    if ($cleanCode[0] !== '+') $cleanCode = '+' . $cleanCode;

    $cleanPhone = preg_replace('/[^0-9]/', '', trim((string)$phone));
    $cleanPhone = ltrim($cleanPhone, '0');

    return [
        'country_code' => $cleanCode,
        'phone' => $cleanPhone,
        'whatsapp_number' => $cleanCode . $cleanPhone
    ];
}

$method = $_SERVER['REQUEST_METHOD'];
$action = isset($_GET['action']) ? strtolower(trim($_GET['action'])) : '';

try {
    $studentsDB = getStudentsDB();

    // ==========================================
    // PUBLIC ACTION 1: Fetch Public Active Batches (Filtered by Admin allowed_batches)
    // ==========================================
    if ($action === 'public_batches' && $method === 'GET') {
        $epataDB = getDB();
        $stmt = $epataDB->query("
            SELECT id, name, language_id, subject_id, whatsapp_url, COALESCE(start_date, '') as start_date, COALESCE(end_date, '') as end_date, status 
            FROM batches 
            WHERE status = 'active' OR status IS NULL OR status = ''
            ORDER BY sort_order ASC, name ASC
        ");
        $rawBatches = $stmt ? $stmt->fetchAll() : [];

        // Active date window filter: only batches active today (or with no date limits)
        $today = date('Y-m-d');
        $allBatches = array_values(array_filter($rawBatches, function($b) use ($today) {
            $startDate = trim($b['start_date'] ?? '');
            $endDate = trim($b['end_date'] ?? '');
            if ($startDate !== '' && $today < $startDate) {
                return false; // Upcoming / not yet started
            }
            if ($endDate !== '' && $today > $endDate) {
                return false; // Expired / already ended
            }
            return true;
        }));

        // Check if admin configured specific allowed batches
        $allowedStmt = $studentsDB->prepare("SELECT value FROM registration_settings WHERE key = 'allowed_batches' LIMIT 1");
        $allowedStmt->execute();
        $allowedVal = $allowedStmt->fetchColumn();
        $hasConfigured = ($allowedVal !== false && $allowedVal !== null);
        $allowedList = [];
        if ($hasConfigured) {
            $decoded = json_decode($allowedVal, true);
            if (is_array($decoded)) {
                $allowedList = array_map('strtolower', array_map('trim', $decoded));
            }
        }

        // Check if admin configured Admin WhatsApp Number
        $adminPhoneStmt = $studentsDB->prepare("SELECT value FROM registration_settings WHERE key = 'admin_whatsapp' LIMIT 1");
        $adminPhoneStmt->execute();
        $adminWhatsApp = $adminPhoneStmt->fetchColumn() ?: '';

        // Check if admin enabled Live Registration visibility
        $visStmt = $studentsDB->prepare("SELECT value FROM registration_settings WHERE key = 'show_live_registration' LIMIT 1");
        $visStmt->execute();
        $visVal = $visStmt->fetchColumn();
        $showLiveRegistration = ($visVal === null || $visVal === false || $visVal === '') ? true : ($visVal === '1' || $visVal === 1 || $visVal === 'true');

        // Filter batches if admin configured allowed_batches
        if ($hasConfigured) {
            if (empty($allowedList)) {
                // Admin unchecked all batches: 0 batches are open!
                $displayBatches = [];
            } else {
                $displayBatches = array_values(array_filter($allBatches, function($b) use ($allowedList) {
                    $bId = strtolower(trim($b['id'] ?? ''));
                    $bName = strtolower(trim($b['name'] ?? ''));
                    return in_array($bId, $allowedList) || in_array($bName, $allowedList);
                }));
            }
        } else {
            // Never configured yet: default to all batches
            $displayBatches = $allBatches;
        }

        echo json_encode([
            'success' => true,
            'batches' => $displayBatches,
            'all_batches' => $allBatches,
            'allowed_batch_ids' => $allowedList,
            'has_configured_batches' => $hasConfigured,
            'admin_whatsapp' => $adminWhatsApp,
            'show_live_registration' => $showLiveRegistration
        ]);
        exit();
    }

    // ==========================================
    // ACTION: Save Admin WhatsApp Contact Number
    // ==========================================
    if ($action === 'save_admin_whatsapp' && $method === 'POST') {
        requireAuth();
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);
        $phone = trim($data['admin_phone'] ?? $data['admin_whatsapp'] ?? '');
        $stmt = $studentsDB->prepare("INSERT OR REPLACE INTO registration_settings (key, value) VALUES ('admin_whatsapp', ?)");
        $stmt->execute([$phone]);
        echo json_encode(['success' => true, 'message' => 'Admin WhatsApp contact saved.', 'admin_whatsapp' => $phone]);
        exit();
    }

    // ==========================================
    // PUBLIC ACTION 2: Check Phone Registration Status (Live Lookup)
    // ==========================================
    if ($action === 'check_phone' && $method === 'GET') {
        $rawPhone = trim($_GET['phone'] ?? '');
        $countryCode = trim($_GET['country_code'] ?? '+91');

        if (empty($rawPhone) || strlen(preg_replace('/[^0-9]/', '', $rawPhone)) < 7) {
            echo json_encode(['success' => true, 'exists' => false]);
            exit();
        }

        $phoneObj = formatWhatsAppNumber($countryCode, $rawPhone);
        $stmt = $studentsDB->prepare("SELECT * FROM students WHERE whatsapp_number = ? LIMIT 1");
        $stmt->execute([$phoneObj['whatsapp_number']]);
        $student = $stmt->fetch();

        if ($student) {
            $status = strtolower($student['status'] ?: 'pending');
            $canEdit = ($status === 'pending');

            $msg = '';
            if ($status === 'pending') {
                $msg = "This WhatsApp number is already registered and is currently Pending Review. You can review or modify your details below.";
            } elseif ($status === 'active') {
                $msg = "This WhatsApp number is already registered and Active (verified). Online self-modification is disabled. If you need to make changes, please contact the class Admin via WhatsApp.";
            } elseif ($status === 'left') {
                $msg = "This WhatsApp number was previously registered and is marked as Left WA Group. Please contact the class Admin via WhatsApp to reactivate.";
            } else {
                $msg = "This WhatsApp number is currently marked as Inactive. Please contact the class Admin via WhatsApp.";
            }

            echo json_encode([
                'success' => true,
                'exists' => true,
                'can_edit' => $canEdit,
                'status' => $status,
                'student' => [
                    'id' => $student['id'],
                    'first_name' => $student['first_name'],
                    'last_name' => $student['last_name'],
                    'dob' => $student['dob'],
                    'age' => $student['age'],
                    'batch' => $student['batch'],
                    'batch_name' => $student['batch_name'],
                    'city' => $student['city'],
                    'address' => $student['address'],
                    'additional_info' => $student['additional_info'],
                    'status' => $student['status']
                ],
                'message' => $msg
            ]);
        } else {
            echo json_encode([
                'success' => true,
                'exists' => false
            ]);
        }
        exit();
    }

    // ==========================================
    // PUBLIC ACTION: Student Login (WhatsApp Number + Date of Birth)
    // ==========================================
    if (($action === 'login' || $action === 'student_login') && $method === 'POST') {
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);
        if (!$data && !empty($_POST)) {
            $data = $_POST;
        }

        $rawPhone = trim($data['phone'] ?? $data['whatsapp_number'] ?? '');
        $countryCode = trim($data['country_code'] ?? '+91');
        $dob = trim($data['dob'] ?? '');

        if (empty($rawPhone)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'WhatsApp phone number is required.']);
            exit();
        }

        if (empty($dob)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Date of birth is required.']);
            exit();
        }

        $phoneObj = formatWhatsAppNumber($countryCode, $rawPhone);

        // 1. Primary lookup by exact whatsapp_number (+91...)
        $stmt = $studentsDB->prepare("SELECT * FROM students WHERE whatsapp_number = ? LIMIT 1");
        $stmt->execute([$phoneObj['whatsapp_number']]);
        $student = $stmt->fetch();

        // 2. Secondary fallback lookup by raw phone digits if not matched
        if (!$student && strlen($phoneObj['phone']) >= 7) {
            $stmt = $studentsDB->prepare("SELECT * FROM students WHERE phone = ? OR whatsapp_number LIKE ? LIMIT 1");
            $stmt->execute([$phoneObj['phone'], '%' . $phoneObj['phone']]);
            $student = $stmt->fetch();
        }

        if (!$student) {
            http_response_code(404);
            echo json_encode([
                'success' => false,
                'message' => 'No enrolled student record found for this WhatsApp number. Please check your number or enroll as a new student.'
            ]);
            exit();
        }

        // 3. Validate Date of Birth (standardize both to YYYY-MM-DD)
        $inputTime = strtotime($dob);
        $storedTime = strtotime($student['dob']);
        $inputFormatted = $inputTime ? date('Y-m-d', $inputTime) : trim($dob);
        $storedFormatted = $storedTime ? date('Y-m-d', $storedTime) : trim($student['dob']);

        $dobMatches = ($inputFormatted === $storedFormatted) || ($dob === trim($student['dob']));

        if (!$dobMatches) {
            http_response_code(401);
            echo json_encode([
                'success' => false,
                'message' => 'Date of birth does not match the registered record. Please enter the correct date of birth.'
            ]);
            exit();
        }

        // 4. Verify account status & 90-day polite inactivity check
        $status = strtolower(trim($student['status'] ?: 'pending'));
        if ($status === 'left') {
            http_response_code(403);
            echo json_encode([
                'success' => false,
                'message' => 'This student record is marked as Left WA Group. Please contact the class Admin via WhatsApp to reactivate.'
            ]);
            exit();
        }

        if ($status === 'inactive') {
            http_response_code(403);
            echo json_encode([
                'success' => false,
                'message' => 'Your student account is currently inactive or paused. Please contact the teacher/admin via WhatsApp to easily reactivate your account.'
            ]);
            exit();
        }

        // Check if 90-Day Inactivity Rule is enabled by Admin
        $ruleStmt = $studentsDB->prepare("SELECT value FROM registration_settings WHERE key = 'enforce_90d_rule' LIMIT 1");
        $ruleStmt->execute();
        $enforceVal = $ruleStmt->fetchColumn();
        $is90dRuleEnabled = ($enforceVal === null || $enforceVal === false || $enforceVal === '' || $enforceVal === '1' || $enforceVal === 1 || $enforceVal === 'true');

        if ($is90dRuleEnabled) {
            // Polite 90-day inactivity check (only when rule is active)
            $lastActivityTimeStr = $student['last_active_at'] ?? $student['last_login_at'] ?? $student['registered_at'];
            if (!empty($lastActivityTimeStr)) {
                $lastActivityTime = strtotime($lastActivityTimeStr);
                if ($lastActivityTime && (time() - $lastActivityTime) > (90 * 86400)) {
                    // Gently pause account due to 90 days inactivity
                    $pauseStmt = $studentsDB->prepare("UPDATE students SET status = 'inactive', updated_at = datetime('now') WHERE id = ?");
                    $pauseStmt->execute([$student['id']]);

                    http_response_code(403);
                    echo json_encode([
                        'success' => false,
                        'is_inactivity_pause' => true,
                        'message' => 'Welcome back! We have missed you. Your account has been gently paused as it has been over 90 days since your last visit. Please contact the teacher/admin to easily reactivate your access and resume your learning.'
                    ]);
                    exit();
                }
            }
        }

        // 5. Update login timestamp and activity count
        $nowIST = date('Y-m-d H:i:s');
        $updLogin = $studentsDB->prepare("
            UPDATE students 
            SET last_login_at = ?,
                last_active_at = ?,
                login_count = COALESCE(login_count, 0) + 1,
                updated_at = ?
            WHERE id = ?
        ");
        $updLogin->execute([$nowIST, $nowIST, $nowIST, $student['id']]);
        $newLoginCount = (int)($student['login_count'] ?? 0) + 1;

        // 6. Success Response
        echo json_encode([
            'success' => true,
            'message' => 'Student login successful!',
            'student' => [
                'id' => (int)$student['id'],
                'first_name' => $student['first_name'],
                'last_name' => $student['last_name'],
                'full_name' => trim($student['first_name'] . ' ' . $student['last_name']),
                'whatsapp_number' => $student['whatsapp_number'],
                'country_code' => $student['country_code'] ?: '+91',
                'phone' => $student['phone'],
                'dob' => $student['dob'],
                'age' => (int)$student['age'],
                'batch' => $student['batch'],
                'batch_name' => $student['batch_name'] ?: '',
                'city' => $student['city'] ?: '',
                'address' => $student['address'] ?: '',
                'status' => $student['status'] ?: 'pending',
                'last_login_at' => $nowIST,
                'last_active_at' => $nowIST,
                'login_count' => $newLoginCount
            ]
        ]);
        exit();
    }

    // ==========================================
    // PUBLIC ACTION 3: Register / Update Student Record
    // ==========================================
    if ($action === 'register' && $method === 'POST') {
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);
        if (!$data && !empty($_POST)) {
            $data = $_POST;
        }

        if (!$data) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid registration data received.']);
            exit();
        }

        $firstName = trim($data['first_name'] ?? '');
        $lastName = trim($data['last_name'] ?? '');
        $rawPhone = trim($data['phone'] ?? '');
        $countryCode = trim($data['country_code'] ?? '+91');
        $dob = trim($data['dob'] ?? '');
        $batch = trim($data['batch'] ?? '');
        $city = trim($data['city'] ?? '');
        $address = trim($data['address'] ?? '');
        $additionalInfo = trim($data['additional_info'] ?? '');

        // Validations
        if (empty($firstName)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'First Name is required.']);
            exit();
        }
        if (empty($lastName)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Last Name is required.']);
            exit();
        }
        if (empty($rawPhone) || strlen(preg_replace('/[^0-9]/', '', $rawPhone)) < 7) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Valid WhatsApp Phone number is required.']);
            exit();
        }
        if (empty($dob)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Date of Birth is required.']);
            exit();
        }
        if (empty($batch)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Please select an Enrolling Batch.']);
            exit();
        }
        if (empty($city)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'City is required.']);
            exit();
        }

        $phoneObj = formatWhatsAppNumber($countryCode, $rawPhone);
        $age = calculateAge($dob);
        $nowIST = date('Y-m-d H:i:s');

        // Fetch batch details from epata.db for WhatsApp URL and human-readable name
        $batchName = $batch;
        $batchWhatsAppUrl = '';
        try {
            $epataDB = getDB();
            $batchStmt = $epataDB->prepare("SELECT name, whatsapp_url FROM batches WHERE id = ? OR name = ? LIMIT 1");
            $batchStmt->execute([$batch, $batch]);
            $bRow = $batchStmt->fetch();
            if ($bRow) {
                $batchName = $bRow['name'] ?: $batch;
                $batchWhatsAppUrl = $bRow['whatsapp_url'] ?: '';
            }
        } catch (Exception $e) {}

        // Validate batch against admin allowed_batches setting
        $chkAllowedStmt = $studentsDB->prepare("SELECT value FROM registration_settings WHERE key = 'allowed_batches' LIMIT 1");
        $chkAllowedStmt->execute();
        $chkAllowedVal = $chkAllowedStmt->fetchColumn();
        if ($chkAllowedVal !== false && $chkAllowedVal !== null) {
            $chkDecoded = json_decode($chkAllowedVal, true);
            $chkList = is_array($chkDecoded) ? array_map('strtolower', array_map('trim', $chkDecoded)) : [];
            if (empty($chkList) || (!in_array(strtolower($batch), $chkList) && !in_array(strtolower($batchName), $chkList))) {
                http_response_code(400);
                echo json_encode([
                    'success' => false,
                    'message' => 'Registrations for this batch are currently closed. Please select an active open batch.'
                ]);
                exit();
            }
        }

        // Check if student already registered with this exact WhatsApp number
        $checkStmt = $studentsDB->prepare("
            SELECT id, status, batch FROM students 
            WHERE whatsapp_number = ?
            LIMIT 1
        ");
        $checkStmt->execute([$phoneObj['whatsapp_number']]);
        $existing = $checkStmt->fetch();

        if ($existing) {
            $currentStatus = strtolower($existing['status'] ?: 'pending');

            // 1. If status is Active -> Block online self-edits!
            if ($currentStatus === 'active') {
                http_response_code(403);
                echo json_encode([
                    'success' => false,
                    'already_active' => true,
                    'message' => 'Your registration is already verified and Active. Online modification is locked. Please contact the class Admin via WhatsApp if you need to update any details.'
                ]);
                exit();
            }

            // 2. If status is Left or Inactive -> Block online self-edits!
            if ($currentStatus === 'left' || $currentStatus === 'inactive') {
                http_response_code(403);
                echo json_encode([
                    'success' => false,
                    'is_inactive' => true,
                    'message' => 'Your registration is currently marked as ' . ($currentStatus === 'left' ? 'Left WA Group' : 'Inactive') . '. Please contact the class Admin via WhatsApp to reactivate.'
                ]);
                exit();
            }

            // 3. Status is Pending -> Student is allowed to modify/update details!
            $upStmt = $studentsDB->prepare("
                UPDATE students SET
                    first_name = ?,
                    last_name = ?,
                    country_code = ?,
                    phone = ?,
                    dob = ?,
                    age = ?,
                    batch = ?,
                    batch_name = ?,
                    city = ?,
                    address = ?,
                    additional_info = ?,
                    status = 'pending',
                    updated_at = ?
                WHERE id = ?
            ");
            $upStmt->execute([
                $firstName, $lastName, $phoneObj['country_code'], $phoneObj['phone'],
                $dob, $age, $batch, $batchName, $city, $address, $additionalInfo,
                $nowIST, $existing['id']
            ]);

            echo json_encode([
                'success' => true,
                'is_update' => true,
                'status' => 'pending',
                'message' => 'Your registration details have been updated successfully! Your application is currently Pending Admin Review.',
                'student_id' => $existing['id'],
                'batch_name' => $batchName,
                'batch_whatsapp_url' => $batchWhatsAppUrl
            ]);
            exit();
        } else {
            // New student registration (Default status: 'pending')
            $insStmt = $studentsDB->prepare("
                INSERT INTO students (
                    whatsapp_number, country_code, phone, first_name, last_name,
                    dob, age, batch, batch_name, city, address, additional_info,
                    status, registered_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?,
                    'pending', ?, ?
                )
            ");
            $insStmt->execute([
                $phoneObj['whatsapp_number'], $phoneObj['country_code'], $phoneObj['phone'],
                $firstName, $lastName, $dob, $age, $batch, $batchName,
                $city, $address, $additionalInfo, $nowIST, $nowIST
            ]);
            $newId = $studentsDB->lastInsertId();

            echo json_encode([
                'success' => true,
                'is_update' => false,
                'status' => 'pending',
                'message' => 'Registration completed successfully! Your application is currently Pending Admin Review.',
                'student_id' => $newId,
                'batch_name' => $batchName,
                'batch_whatsapp_url' => $batchWhatsAppUrl
            ]);
            exit();
        }
    }

    // ==========================================
    // ADMIN ACTION 4: List Students (with filters & stats)
    // ==========================================
    if ($action === 'list' && $method === 'GET') {
        requireAuth();

        $batch = isset($_GET['batch']) ? trim($_GET['batch']) : 'all';
        $status = isset($_GET['status']) ? strtolower(trim($_GET['status'])) : 'all';
        $search = isset($_GET['search']) ? trim($_GET['search']) : '';

        $sql = "SELECT * FROM students WHERE 1=1";
        $params = [];

        if ($batch !== 'all' && !empty($batch)) {
            $sql .= " AND (batch = ? OR batch_name = ?)";
            $params[] = $batch;
            $params[] = $batch;
        }

        if ($status !== 'all' && !empty($status)) {
            $sql .= " AND status = ?";
            $params[] = $status;
        }

        if (!empty($search)) {
            $sql .= " AND (
                first_name LIKE ? OR 
                last_name LIKE ? OR 
                whatsapp_number LIKE ? OR 
                phone LIKE ? OR 
                city LIKE ? OR 
                batch_name LIKE ? OR
                batch LIKE ?
            )";
            $term = '%' . $search . '%';
            $params[] = $term;
            $params[] = $term;
            $params[] = $term;
            $params[] = $term;
            $params[] = $term;
            $params[] = $term;
            $params[] = $term;
        }

        $sql .= " ORDER BY registered_at DESC, id DESC";

        $stmt = $studentsDB->prepare($sql);
        $stmt->execute($params);
        $students = $stmt->fetchAll();

        // Overall stats counts
        $statStmt = $studentsDB->query("
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count,
                SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_count,
                SUM(CASE WHEN status = 'left' THEN 1 ELSE 0 END) as left_count,
                SUM(CASE WHEN status = 'inactive' THEN 1 ELSE 0 END) as inactive_count
            FROM students
        ");
        $statsRaw = $statStmt->fetch() ?: [];

        // Batch counts for quick summary pills
        $batchCounts = [];
        $batchCountStmt = $studentsDB->query("
            SELECT COALESCE(NULLIF(batch, ''), batch_name) as b_key, batch_name, COUNT(*) as cnt
            FROM students
            WHERE (batch IS NOT NULL AND batch != '') OR (batch_name IS NOT NULL AND batch_name != '')
            GROUP BY b_key
        ");
        if ($batchCountStmt) {
            while ($bRow = $batchCountStmt->fetch()) {
                if (!empty($bRow['b_key'])) {
                    $batchCounts[$bRow['b_key']] = (int)$bRow['cnt'];
                }
                if (!empty($bRow['batch_name'])) {
                    $batchCounts[$bRow['batch_name']] = (int)$bRow['cnt'];
                }
            }
        }

        // Also fetch allowed batches setting
        $allowedStmt = $studentsDB->prepare("SELECT value FROM registration_settings WHERE key = 'allowed_batches' LIMIT 1");
        $allowedStmt->execute();
        $allowedVal = $allowedStmt->fetchColumn();
        $hasConfiguredBatches = ($allowedVal !== false && $allowedVal !== null);
        $allowedBatches = $hasConfiguredBatches ? (json_decode($allowedVal, true) ?: []) : null;

        // Also fetch show_live_registration setting
        $visStmt = $studentsDB->prepare("SELECT value FROM registration_settings WHERE key = 'show_live_registration' LIMIT 1");
        $visStmt->execute();
        $visVal = $visStmt->fetchColumn();
        $showLiveRegistration = ($visVal === null || $visVal === false || $visVal === '') ? true : ($visVal === '1' || $visVal === 1 || $visVal === 'true');

        // Also fetch enforce_90d_rule setting
        $ruleStmt = $studentsDB->prepare("SELECT value FROM registration_settings WHERE key = 'enforce_90d_rule' LIMIT 1");
        $ruleStmt->execute();
        $enforceVal = $ruleStmt->fetchColumn();
        $is90dRuleEnabled = ($enforceVal === null || $enforceVal === false || $enforceVal === '') ? true : ($enforceVal === '1' || $enforceVal === 1 || $enforceVal === 'true');

        echo json_encode([
            'success' => true,
            'students' => $students,
            'stats' => [
                'total' => (int)($statsRaw['total'] ?? 0),
                'pending' => (int)($statsRaw['pending_count'] ?? 0),
                'active' => (int)($statsRaw['active_count'] ?? 0),
                'left' => (int)($statsRaw['left_count'] ?? 0),
                'inactive' => (int)($statsRaw['inactive_count'] ?? 0),
                'batch_counts' => $batchCounts,
                'app_users' => (int)$studentsDB->query("SELECT COUNT(*) FROM students WHERE COALESCE(login_count, 0) > 0 OR last_login_at IS NOT NULL")->fetchColumn(),
                'active_7d' => (int)$studentsDB->query("SELECT COUNT(*) FROM students WHERE last_active_at IS NOT NULL AND (julianday('now') - julianday(last_active_at)) <= 7")->fetchColumn(),
                'active_30d' => (int)$studentsDB->query("SELECT COUNT(*) FROM students WHERE last_active_at IS NOT NULL AND (julianday('now') - julianday(last_active_at)) <= 30")->fetchColumn(),
                'inactive_90d' => (int)$studentsDB->query("SELECT COUNT(*) FROM students WHERE status = 'active' AND (julianday('now') - julianday(COALESCE(last_active_at, last_login_at, registered_at))) > 90")->fetchColumn()
            ],
            'allowed_batches' => $allowedBatches,
            'has_configured_batches' => $hasConfiguredBatches,
            'show_live_registration' => $showLiveRegistration,
            'enforce_90d_rule' => $is90dRuleEnabled
        ]);
        exit();
    }

    // ==========================================
    // PUBLIC ACTION: Student Activity Heartbeat Ping
    // ==========================================
    if ($action === 'activity_ping' && ($method === 'POST' || $method === 'GET')) {
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true) ?: [];
        $studentId = (int)($data['student_id'] ?? $_GET['student_id'] ?? 0);
        $phone = trim($data['phone'] ?? $_GET['phone'] ?? '');

        if ($studentId > 0) {
            $stmt = $studentsDB->prepare("
                UPDATE students 
                SET last_active_at = datetime('now')
                WHERE id = ? AND status != 'inactive' AND status != 'left'
            ");
            $stmt->execute([$studentId]);
            echo json_encode(['success' => true]);
            exit();
        } elseif (!empty($phone)) {
            $cleanPhone = preg_replace('/[^0-9]/', '', $phone);
            $stmt = $studentsDB->prepare("
                UPDATE students 
                SET last_active_at = datetime('now')
                WHERE (phone = ? OR whatsapp_number LIKE ?) AND status != 'inactive' AND status != 'left'
            ");
            $stmt->execute([$cleanPhone, '%' . $cleanPhone]);
            echo json_encode(['success' => true]);
            exit();
        }

        echo json_encode(['success' => false, 'message' => 'Missing student identifier.']);
        exit();
    }

    // ==========================================
    // ADMIN ACTION: Pause / Deactivate Inactive Students (>90 Days)
    // ==========================================
    if ($action === 'deactivate_inactive' && $method === 'POST') {
        requireAuth();
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true) ?: [];
        $days = (int)($data['days'] ?? 90);
        if ($days < 1) $days = 90;

        $stmt = $studentsDB->prepare("
            UPDATE students 
            SET status = 'inactive', updated_at = datetime('now')
            WHERE status = 'active' 
              AND (julianday('now') - julianday(COALESCE(last_active_at, last_login_at, registered_at))) > ?
        ");
        $stmt->execute([$days]);
        $affected = $stmt->rowCount();

        echo json_encode([
            'success' => true,
            'count' => $affected,
            'message' => "Successfully paused {$affected} student account(s) with more than {$days} days of inactivity."
        ]);
        exit();
    }

    // ==========================================
    // ADMIN ACTION: Enable / Disable 90-Day Inactivity Rule
    // ==========================================
    if ($action === 'save_inactivity_rule' && $method === 'POST') {
        requireAuth();
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true) ?: [];
        $enabled = (isset($data['enabled']) && ($data['enabled'] === true || $data['enabled'] === '1' || $data['enabled'] === 1)) ? '1' : '0';

        $stmt = $studentsDB->prepare("
            INSERT OR REPLACE INTO registration_settings (key, value)
            VALUES ('enforce_90d_rule', ?)
        ");
        $stmt->execute([$enabled]);

        echo json_encode([
            'success' => true,
            'enabled' => ($enabled === '1'),
            'message' => ($enabled === '1') 
                ? '90-Day Inactivity Rule is now ENABLED.' 
                : '90-Day Inactivity Rule is now DISABLED (Unlimited Lifetime Access).'
        ]);
        exit();
    }

    // ==========================================
    // ADMIN ACTION 5: Save Allowed Registration Batches
    // ==========================================
    if ($action === 'save_allowed_batches' && $method === 'POST') {
        requireAuth();

        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);
        $batches = isset($data['batches']) && is_array($data['batches']) ? $data['batches'] : [];

        $jsonEncoded = json_encode(array_values(array_unique($batches)));
        $stmt = $studentsDB->prepare("
            INSERT OR REPLACE INTO registration_settings (key, value)
            VALUES ('allowed_batches', ?)
        ");
        $stmt->execute([$jsonEncoded]);

        echo json_encode([
            'success' => true,
            'message' => 'Allowed registration batches updated successfully.',
            'allowed_batches' => $batches
        ]);
        exit();
    }

    // ==========================================
    // ADMIN ACTION: Save Live Registration Visibility Setting
    // ==========================================
    if ($action === 'save_registration_visibility' && $method === 'POST') {
        requireAuth();

        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);
        $show = isset($data['show_live_registration']) ? (bool)$data['show_live_registration'] : true;

        $stmt = $studentsDB->prepare("
            INSERT OR REPLACE INTO registration_settings (key, value)
            VALUES ('show_live_registration', ?)
        ");
        $stmt->execute([$show ? '1' : '0']);

        echo json_encode([
            'success' => true,
            'message' => $show ? 'Live Registration menu is now visible.' : 'Live Registration menu is now hidden.',
            'show_live_registration' => $show
        ]);
        exit();
    }

    // ==========================================
    // ADMIN ACTION 6: Update Student Status
    // ==========================================
    if ($action === 'update_status' && $method === 'POST') {
        requireAuth();

        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);

        $id = $data['id'] ?? null;
        $newStatus = strtolower(trim($data['status'] ?? ''));

        if (!$id || !in_array($newStatus, ['pending', 'active', 'left', 'inactive'])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid student ID or status. Status must be pending, active, left, or inactive.']);
            exit();
        }

        $nowIST = date('Y-m-d H:i:s');
        $stmt = $studentsDB->prepare("
            UPDATE students 
            SET status = ?, updated_at = ? 
            WHERE id = ?
        ");
        $stmt->execute([$newStatus, $nowIST, $id]);

        echo json_encode([
            'success' => true,
            'message' => "Student status updated to '{$newStatus}' successfully.",
            'id' => $id,
            'status' => $newStatus
        ]);
        exit();
    }

    // ==========================================
    // ADMIN ACTION 6B: Bulk Update Student Status
    // ==========================================
    if ($action === 'bulk_update_status' && $method === 'POST') {
        requireAuth();

        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);

        $ids = isset($data['ids']) && is_array($data['ids']) ? $data['ids'] : [];
        $newStatus = strtolower(trim($data['status'] ?? ''));

        if (empty($ids) || !in_array($newStatus, ['pending', 'active', 'left', 'inactive'])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Please select at least one student and a valid status.']);
            exit();
        }

        $validIds = array_map('intval', $ids);
        $placeholders = implode(',', array_fill(0, count($validIds), '?'));
        $nowIST = date('Y-m-d H:i:s');
        $params = array_merge([$newStatus, $nowIST], $validIds);

        $stmt = $studentsDB->prepare("
            UPDATE students 
            SET status = ?, updated_at = ? 
            WHERE id IN ($placeholders)
        ");
        $stmt->execute($params);

        echo json_encode([
            'success' => true,
            'message' => count($validIds) . " student(s) updated to '{$newStatus}' successfully.",
            'count' => count($validIds),
            'status' => $newStatus
        ]);
        exit();
    }

    // ==========================================
    // ADMIN ACTION 7: Update Student Record
    // ==========================================
    if ($action === 'update' && $method === 'POST') {
        requireAuth();

        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);

        $id = $data['id'] ?? null;
        if (!$id) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Student ID is required.']);
            exit();
        }

        $firstName = trim($data['first_name'] ?? '');
        $lastName = trim($data['last_name'] ?? '');
        $rawPhone = trim($data['phone'] ?? '');
        $countryCode = trim($data['country_code'] ?? '+91');
        $dob = trim($data['dob'] ?? '');
        $batch = trim($data['batch'] ?? '');
        $batchName = trim($data['batch_name'] ?? $batch);
        $city = trim($data['city'] ?? '');
        $address = trim($data['address'] ?? '');
        $additionalInfo = trim($data['additional_info'] ?? '');
        $status = strtolower(trim($data['status'] ?? 'pending'));
        if (!in_array($status, ['pending', 'active', 'left', 'inactive'])) {
            $status = 'pending';
        }

        $phoneObj = formatWhatsAppNumber($countryCode, $rawPhone);
        $age = calculateAge($dob);
        $nowIST = date('Y-m-d H:i:s');

        $stmt = $studentsDB->prepare("
            UPDATE students SET
                first_name = ?,
                last_name = ?,
                whatsapp_number = ?,
                country_code = ?,
                phone = ?,
                dob = ?,
                age = ?,
                batch = ?,
                batch_name = ?,
                city = ?,
                address = ?,
                additional_info = ?,
                status = ?,
                updated_at = ?
            WHERE id = ?
        ");
        $stmt->execute([
            $firstName, $lastName, $phoneObj['whatsapp_number'], $phoneObj['country_code'],
            $phoneObj['phone'], $dob, $age, $batch, $batchName,
            $city, $address, $additionalInfo, $status, $nowIST, $id
        ]);

        echo json_encode([
            'success' => true,
            'message' => 'Student details updated successfully.'
        ]);
        exit();
    }

    // ==========================================
    // ADMIN ACTION 8: Delete Student Record
    // ==========================================
    if ($action === 'delete' && $method === 'POST') {
        requireAuth();

        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);
        $id = $data['id'] ?? null;

        if (!$id) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Student ID is required.']);
            exit();
        }

        $stmt = $studentsDB->prepare("DELETE FROM students WHERE id = ?");
        $stmt->execute([$id]);

        echo json_encode([
            'success' => true,
            'message' => 'Student deleted successfully.'
        ]);
        exit();
    }

    // ==========================================
    // ADMIN ACTION 8B: Bulk Delete Students
    // ==========================================
    if ($action === 'bulk_delete' && $method === 'POST') {
        requireAuth();

        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);
        $ids = isset($data['ids']) && is_array($data['ids']) ? $data['ids'] : [];

        if (empty($ids)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Please select at least one student to delete.']);
            exit();
        }

        $validIds = array_map('intval', $ids);
        $placeholders = implode(',', array_fill(0, count($validIds), '?'));
        $stmt = $studentsDB->prepare("DELETE FROM students WHERE id IN ($placeholders)");
        $stmt->execute($validIds);

        echo json_encode([
            'success' => true,
            'message' => count($validIds) . ' student(s) deleted successfully.',
            'count' => count($validIds)
        ]);
        exit();
    }

    // ==========================================
    // ADMIN ACTION 9: Export CSV (Excel string formatting & IST timestamps)
    // ==========================================
    if ($action === 'export_csv' && $method === 'GET') {
        requireAuth();

        $batch = isset($_GET['batch']) ? trim($_GET['batch']) : 'all';
        $status = isset($_GET['status']) ? strtolower(trim($_GET['status'])) : 'all';

        $sql = "SELECT * FROM students WHERE 1=1";
        $params = [];
        if ($batch !== 'all' && !empty($batch)) {
            $sql .= " AND (batch = ? OR batch_name = ?)";
            $params[] = $batch;
            $params[] = $batch;
        }
        if ($status !== 'all' && !empty($status)) {
            $sql .= " AND status = ?";
            $params[] = $status;
        }
        $sql .= " ORDER BY batch ASC, first_name ASC";

        $stmt = $studentsDB->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        header('Content-Type: text/csv; charset=UTF-8');
        header('Content-Disposition: attachment; filename="epata_students_' . date('Y-m-d') . '.csv"');
        header('Pragma: no-cache');
        header('Expires: 0');

        $out = fopen('php://output', 'w');
        // UTF-8 BOM for Excel
        fprintf($out, chr(0xEF).chr(0xBB).chr(0xBF));

        fputcsv($out, [
            'ID', 'First Name', 'Last Name', 'WhatsApp Number', 'Phone', 'Country Code',
            'Enrolling Batch', 'Batch Name', 'City', 'Date of Birth', 'Age',
            'Status', 'Registered At (IST)', 'Updated At (IST)', 'Address', 'Additional Info'
        ]);

        foreach ($rows as $r) {
            // IST Date formatting
            $regTime = !empty($r['registered_at']) ? date('d-m-Y h:i A', strtotime($r['registered_at'])) . ' IST' : '';
            $upTime = !empty($r['updated_at']) ? date('d-m-Y h:i A', strtotime($r['updated_at'])) . ' IST' : '';

            // WhatsApp number in clean digits format (e.g. 919493371910, without '+' or '=".."')
            $waNumber = preg_replace('/[^0-9]/', '', (string)($r['whatsapp_number'] ?? ''));
            if (empty($waNumber) && !empty($r['phone'])) {
                $cCode = preg_replace('/[^0-9]/', '', (string)($r['country_code'] ?? '91'));
                $waNumber = $cCode . preg_replace('/[^0-9]/', '', (string)$r['phone']);
            }
            $phone = preg_replace('/[^0-9]/', '', (string)($r['phone'] ?? ''));
            $countryCode = trim((string)($r['country_code'] ?? ''));

            fputcsv($out, [
                $r['id'],
                $r['first_name'],
                $r['last_name'],
                $waNumber,
                $phone,
                $countryCode,
                $r['batch'],
                $r['batch_name'],
                $r['city'],
                $r['dob'],
                $r['age'],
                strtoupper($r['status']),
                $regTime,
                $upTime,
                $r['address'],
                $r['additional_info']
            ]);
        }
        fclose($out);
        exit();
    }

    // ==========================================
    // ADMIN ACTION 9B: Export JSON
    // ==========================================
    if ($action === 'export_json' && $method === 'GET') {
        requireAuth();

        $batch = isset($_GET['batch']) ? trim($_GET['batch']) : 'all';
        $status = isset($_GET['status']) ? strtolower(trim($_GET['status'])) : 'all';

        $sql = "SELECT * FROM students WHERE 1=1";
        $params = [];
        if ($batch !== 'all' && !empty($batch)) {
            $sql .= " AND (batch = ? OR batch_name = ?)";
            $params[] = $batch;
            $params[] = $batch;
        }
        if ($status !== 'all' && !empty($status)) {
            $sql .= " AND status = ?";
            $params[] = $status;
        }
        $sql .= " ORDER BY batch ASC, first_name ASC";

        $stmt = $studentsDB->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $filename = "epata_students_" . date('Y-m-d') . ".json";
        header('Content-Type: application/json; charset=UTF-8');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        header('Pragma: no-cache');
        header('Expires: 0');
        echo json_encode($rows, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        exit();
    }

    // ==========================================
    // ADMIN ACTION 10: Export VCF (vCard 3.0 for 1-Tap Mobile Phone Contacts Import)
    // ==========================================
    if ($action === 'export_vcf' && $method === 'GET') {
        requireAuth();

        $batch = isset($_GET['batch']) ? trim($_GET['batch']) : 'all';
        $status = isset($_GET['status']) ? strtolower(trim($_GET['status'])) : 'all';

        $sql = "SELECT * FROM students WHERE 1=1";
        $params = [];
        if ($batch !== 'all' && !empty($batch)) {
            $sql .= " AND (batch = ? OR batch_name = ?)";
            $params[] = $batch;
            $params[] = $batch;
        }
        if ($status !== 'all' && !empty($status)) {
            $sql .= " AND status = ?";
            $params[] = $status;
        }
        $sql .= " ORDER BY batch ASC, first_name ASC";

        $stmt = $studentsDB->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        header('Content-Type: text/vcard; charset=UTF-8');
        header('Content-Disposition: attachment; filename="epata_contacts_' . date('Y-m-d') . '.vcf"');
        header('Pragma: no-cache');
        header('Expires: 0');

        foreach ($rows as $r) {
            $firstName = trim((string)($r['first_name'] ?? ''));
            $lastName = trim((string)($r['last_name'] ?? ''));
            $batchName = trim((string)($r['batch_name'] ?: $r['batch'] ?: 'e-PATA'));
            $phone = trim((string)($r['whatsapp_number'] ?: $r['phone'] ?: ''));
            $city = trim((string)($r['city'] ?? ''));

            // Contact Name in mobile: "[e-PATA] First Last (Batch)"
            $fullName = "[e-PATA] " . trim($firstName . ' ' . $lastName) . " (" . $batchName . ")";

            echo "BEGIN:VCARD\r\n";
            echo "VERSION:3.0\r\n";
            echo "FN;CHARSET=UTF-8:" . $fullName . "\r\n";
            echo "N;CHARSET=UTF-8:" . $lastName . ";" . $firstName . ";;;[e-PATA]\r\n";
            echo "ORG;CHARSET=UTF-8:e-PATA Live Classes;" . $batchName . "\r\n";
            echo "TITLE;CHARSET=UTF-8:Student - " . $batchName . "\r\n";
            if (!empty($phone)) {
                echo "TEL;TYPE=CELL,VOICE,PREF:" . $phone . "\r\n";
            }
            if (!empty($city)) {
                echo "ADR;TYPE=HOME;CHARSET=UTF-8:;;;" . $city . ";;;;\r\n";
            }
            echo "NOTE;CHARSET=UTF-8:e-PATA Student. Batch: " . $batchName . ($city ? ", City: " . $city : "") . "\r\n";
            echo "CATEGORIES:e-PATA," . $batchName . "\r\n";
            echo "END:VCARD\r\n";
        }
        exit();
    }

    // ==========================================
    // ADMIN ACTION 11: Import Students (CSV or JSON Array)
    // ==========================================
    if (($action === 'import_students' || $action === 'import_csv') && $method === 'POST') {
        requireAuth();

        $raw = file_get_contents('php://input');
        $payload = json_decode($raw, true);

        $studentsList = [];
        if (is_array($payload)) {
            if (isset($payload['students']) && is_array($payload['students'])) {
                $studentsList = $payload['students'];
            } elseif (isset($payload['items']) && is_array($payload['items'])) {
                $studentsList = $payload['items'];
            } elseif (isset($payload[0])) {
                $studentsList = $payload;
            }
        }

        if (empty($studentsList)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'No student records received for import.']);
            exit();
        }

        $nowIST = date('Y-m-d H:i:s');
        $importedCount = 0;
        $updatedCount = 0;
        $insertedCount = 0;

        $findStmt = $studentsDB->prepare("SELECT id FROM students WHERE whatsapp_number = ? LIMIT 1");
        $updateStmt = $studentsDB->prepare("
            UPDATE students SET
                first_name = ?,
                last_name = ?,
                country_code = ?,
                phone = ?,
                dob = ?,
                age = ?,
                batch = ?,
                batch_name = ?,
                city = ?,
                address = ?,
                additional_info = ?,
                status = ?,
                updated_at = ?
            WHERE id = ?
        ");
        $insertStmt = $studentsDB->prepare("
            INSERT INTO students (
                whatsapp_number, country_code, phone, first_name, last_name, dob, age,
                batch, batch_name, city, address, additional_info, status, registered_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");

        foreach ($studentsList as $st) {
            $firstName = trim($st['first_name'] ?? $st['firstname'] ?? $st['name'] ?? '');
            $lastName = trim($st['last_name'] ?? $st['lastname'] ?? '');
            $rawPhone = trim($st['phone'] ?? $st['whatsapp_number'] ?? $st['mobile'] ?? '');
            $countryCode = trim($st['country_code'] ?? '+91');
            $dob = trim($st['dob'] ?? $st['date_of_birth'] ?? '');
            $batch = trim($st['batch'] ?? $st['enrolling_batch'] ?? 'General');
            $batchName = trim($st['batch_name'] ?? $st['batchname'] ?? $batch);
            $city = trim($st['city'] ?? $st['location'] ?? 'Unknown');
            $address = trim($st['address'] ?? '');
            $additionalInfo = trim($st['additional_info'] ?? $st['notes'] ?? '');
            $status = strtolower(trim($st['status'] ?? 'active'));

            if (empty($firstName) && empty($rawPhone)) {
                continue;
            }

            if (empty($rawPhone)) {
                continue;
            }

            $phoneObj = formatWhatsAppNumber($countryCode, $rawPhone);
            $age = !empty($st['age']) ? intval($st['age']) : calculateAge($dob);

            $findStmt->execute([$phoneObj['whatsapp_number']]);
            $existingId = $findStmt->fetchColumn();

            if ($existingId) {
                $updateStmt->execute([
                    $firstName,
                    $lastName,
                    $phoneObj['country_code'],
                    $phoneObj['phone'],
                    $dob,
                    $age,
                    $batch,
                    $batchName,
                    $city,
                    $address,
                    $additionalInfo,
                    $status,
                    $nowIST,
                    $existingId
                ]);
                $updatedCount++;
            } else {
                $registeredAt = !empty($st['registered_at']) ? $st['registered_at'] : $nowIST;
                $insertStmt->execute([
                    $phoneObj['whatsapp_number'],
                    $phoneObj['country_code'],
                    $phoneObj['phone'],
                    $firstName,
                    $lastName,
                    $dob,
                    $age,
                    $batch,
                    $batchName,
                    $city,
                    $address,
                    $additionalInfo,
                    $status,
                    $registeredAt,
                    $nowIST
                ]);
                $insertedCount++;
            }
            $importedCount++;
        }

        echo json_encode([
            'success' => true,
            'message' => "Successfully processed {$importedCount} student(s) ({$insertedCount} new, {$updatedCount} updated).",
            'count' => $importedCount,
            'inserted' => $insertedCount,
            'updated' => $updatedCount
        ]);
        exit();
    }

    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid action requested.']);
    exit();

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Database operation failed: ' . $e->getMessage()
    ]);
    exit();
}
