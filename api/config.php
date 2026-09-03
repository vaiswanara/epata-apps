<?php
/**
 * e-PATA Study Reader - API Configuration & Authentication
 * Supports cPanel hosting on PHP 7.4 / 8.x
 */

// Disable PHP warnings/notices from polluting JSON outputs
error_reporting(E_ALL & ~E_NOTICE & ~E_DEPRECATED & ~E_WARNING);
ini_set('display_errors', '0');

// Allow CORS for local development and production
$allowedOrigins = ['*'];
$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '*';

header("Access-Control-Allow-Origin: " . $origin);
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, PATCH, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-Auth-Token, X-Authorization");
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-cache, no-store, must-revalidate, max-age=0");
header("Pragma: no-cache");
header("Expires: 0");

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Security Configuration
// Expected password: "Srik@94290"
if (!defined('ADMIN_PASSWORD_HASH')) define('ADMIN_PASSWORD_HASH', 'b8ffa75cdfcd1e2a919e55e190e4ae56968c0154e45e547a8a3ee744d3d68638');
if (!defined('JWT_SECRET_KEY')) define('JWT_SECRET_KEY', 'ePATA#2026!Secur3_T0ken_K3y_94290_vA1swAnArA_pRoD_sAlT');
if (!defined('DATA_FILE_PATH')) define('DATA_FILE_PATH', __DIR__ . '/data/chapters.json');
if (!defined('CSV_DATA_PATH')) define('CSV_DATA_PATH', __DIR__ . '/data/chapters.csv');
if (!defined('MASTER_FILE_PATH')) define('MASTER_FILE_PATH', __DIR__ . '/data/master_data.json');

/**
 * Robustly extract Bearer token from all potential PHP header locations, custom headers, and payloads
 */
function getBearerToken() {
    $authHeader = '';
    
    // 1. Direct Server variables
    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) {
        $authHeader = $_SERVER['HTTP_AUTHORIZATION'];
    } elseif (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        $authHeader = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    } elseif (!empty($_SERVER['Authorization'])) {
        $authHeader = $_SERVER['Authorization'];
    } elseif (!empty($_SERVER['HTTP_X_AUTH_TOKEN'])) {
        return trim($_SERVER['HTTP_X_AUTH_TOKEN']);
    } elseif (!empty($_SERVER['HTTP_X_AUTHORIZATION'])) {
        $authHeader = $_SERVER['HTTP_X_AUTHORIZATION'];
    }
    
    // 2. getallheaders fallback
    if (!$authHeader && function_exists('getallheaders')) {
        $headers = getallheaders();
        foreach ($headers as $key => $val) {
            $lower = strtolower($key);
            if ($lower === 'authorization') {
                $authHeader = $val;
                break;
            } elseif ($lower === 'x-auth-token') {
                return trim($val);
            } elseif ($lower === 'x-authorization') {
                $authHeader = $val;
                break;
            }
        }
    }

    // 3. apache_request_headers fallback
    if (!$authHeader && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        foreach ($headers as $key => $val) {
            $lower = strtolower($key);
            if ($lower === 'authorization') {
                $authHeader = $val;
                break;
            } elseif ($lower === 'x-auth-token') {
                return trim($val);
            } elseif ($lower === 'x-authorization') {
                $authHeader = $val;
                break;
            }
        }
    }

    if ($authHeader) {
        if (preg_match('/Bearer\s(\S+)/i', $authHeader, $matches)) {
            return $matches[1];
        }
        return trim($authHeader);
    }

    // 4. Query parameter (?token=...)
    if (isset($_GET['token']) && !empty($_GET['token'])) {
        return trim($_GET['token']);
    }

    // 5. Body payload fallback for JSON requests
    if (in_array($_SERVER['REQUEST_METHOD'], ['POST', 'PUT', 'PATCH', 'DELETE'])) {
        $raw = file_get_contents('php://input');
        if ($raw) {
            $body = json_decode($raw, true);
            if (isset($body['token']) && !empty($body['token'])) {
                return trim($body['token']);
            }
        }
    }

    return null;
}

/**
 * Compatibility alias for admin authentication check
 */
function requireAuth() {
    return validateAdminAuth();
}

/**
 * Validate incoming Admin Bearer Token
 */
function validateAdminAuth() {
    $token = getBearerToken();

    if (!$token) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized: Missing or invalid authorization token.']);
        exit();
    }

    $parts = explode('.', $token);
    if (count($parts) !== 2) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized: Malformed token.']);
        exit();
    }

    list($payloadBase64, $signature) = $parts;
    $expectedSignature = hash_hmac('sha256', $payloadBase64, JWT_SECRET_KEY);

    if (!hash_equals($expectedSignature, $signature)) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized: Invalid token signature.']);
        exit();
    }

    $payload = json_decode(base64_decode($payloadBase64), true);
    if (!$payload || !isset($payload['exp']) || $payload['exp'] < time()) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized: Session expired. Please log in again.']);
        exit();
    }

    return $payload;
}

/**
 * Generate HMAC token valid for 7 days
 */
function generateAdminToken() {
    $payload = [
        'role' => 'admin',
        'iat' => time(),
        'exp' => time() + (86400 * 7) // 7 days
    ];
    $payloadBase64 = base64_encode(json_encode($payload));
    $signature = hash_hmac('sha256', $payloadBase64, JWT_SECRET_KEY);
    return "{$payloadBase64}.{$signature}";
}

/**
 * Automatically sync and merge languages, subjects, and batches from chapters into master data
 */
function syncMasterDataWithChapters(&$masterData, $chapters) {
    if (!is_array($masterData)) {
        $masterData = ['languages' => [], 'subjects' => [], 'batches' => []];
    }
    if (!isset($masterData['languages']) || !is_array($masterData['languages'])) $masterData['languages'] = [];
    if (!isset($masterData['subjects']) || !is_array($masterData['subjects'])) $masterData['subjects'] = [];
    if (!isset($masterData['batches']) || !is_array($masterData['batches'])) $masterData['batches'] = [];

    $existingLangIds = [];
    foreach ($masterData['languages'] as $l) {
        $id = strtolower(trim($l['id'] ?? $l['name'] ?? ''));
        if ($id !== '') $existingLangIds[$id] = true;
    }

    $existingSubIds = [];
    foreach ($masterData['subjects'] as &$s) {
        $id = strtolower(trim($s['id'] ?? $s['name'] ?? ''));
        if ($id !== '') {
            $existingSubIds[$id] = true;
            if (empty($s['language'])) {
                $s['language'] = 'all';
            }
        }
    }
    unset($s);

    $existingBatchIds = [];
    foreach ($masterData['batches'] as $b) {
        $id = strtolower(trim($b['id'] ?? $b['name'] ?? ''));
        if ($id !== '') $existingBatchIds[$id] = true;
    }

    $modified = false;

    if (is_array($chapters)) {
        $subjectLanguages = [];
        foreach ($chapters as $chap) {
            $sub = strtolower(trim($chap['subject'] ?? ''));
            $lang = strtolower(trim($chap['language'] ?? $chap['lang'] ?? ''));
            if ($sub !== '' && $lang !== '') {
                $subjectLanguages[$sub][$lang] = true;
            }

            // 1. Language
            if ($lang !== '' && !isset($existingLangIds[$lang])) {
                $masterData['languages'][] = [
                    'id' => $lang,
                    'name' => ucfirst($lang),
                    'status' => 'active'
                ];
                $existingLangIds[$lang] = true;
                $modified = true;
            }

            // 2. Subject
            if ($sub !== '' && !isset($existingSubIds[$sub])) {
                $masterData['subjects'][] = [
                    'id' => $sub,
                    'name' => ucfirst($sub),
                    'language' => 'all',
                    'status' => 'active'
                ];
                $existingSubIds[$sub] = true;
                $modified = true;
            }

            // 3. Batch
            $rawBatch = trim($chap['batch'] ?? '');
            $batchId = strtolower($rawBatch);
            if ($batchId !== '' && !isset($existingBatchIds[$batchId])) {
                $masterData['batches'][] = [
                    'id' => $batchId,
                    'name' => $rawBatch,
                    'language' => $lang ?: 'all',
                    'subject' => $sub ?: 'all',
                    'status' => 'active'
                ];
                $existingBatchIds[$batchId] = true;
                $modified = true;
            }
        }

        // Check if existing subjects are used across multiple languages
        foreach ($masterData['subjects'] as &$s) {
            $subId = strtolower(trim($s['id'] ?? ''));
            if (isset($subjectLanguages[$subId]) && count($subjectLanguages[$subId]) > 1) {
                if (($s['language'] ?? '') !== 'all') {
                    $s['language'] = 'all';
                    $modified = true;
                }
            }
        }
        unset($s);

        // Auto-assign language/subject context to batches if unassigned
        $batchContexts = [];
        foreach ($chapters as $chap) {
            $b = strtolower(trim($chap['batch'] ?? ''));
            $l = strtolower(trim($chap['language'] ?? ''));
            $s = strtolower(trim($chap['subject'] ?? ''));
            if ($b !== '') {
                if ($l !== '') $batchContexts[$b]['languages'][$l] = true;
                if ($s !== '') $batchContexts[$b]['subjects'][$s] = true;
            }
        }
        foreach ($masterData['batches'] as &$bItem) {
            $bId = strtolower(trim($bItem['id'] ?? ''));
            if (!isset($bItem['language']) || $bItem['language'] === '') {
                $langs = array_keys($batchContexts[$bId]['languages'] ?? []);
                $bItem['language'] = (count($langs) === 1) ? $langs[0] : 'all';
                $modified = true;
            }
            if (!isset($bItem['subject']) || $bItem['subject'] === '') {
                $subs = array_keys($batchContexts[$bId]['subjects'] ?? []);
                $bItem['subject'] = (count($subs) === 1) ? $subs[0] : 'all';
                $modified = true;
            }
        }
        unset($bItem);
    }

    return $modified;
}
