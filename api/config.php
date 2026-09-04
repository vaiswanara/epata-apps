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

// Standard Web Security Headers
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: SAMEORIGIN");
header("X-XSS-Protection: 1; mode=block");
header("Referrer-Policy: strict-origin-when-cross-origin");

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

/**
 * High-speed rate limiter to prevent bot spam, crawler storms, and server crashes.
 * Allows up to 120 requests per minute per IP address.
 */
function checkRateLimit() {
    // Skip rate limiting for static local loopback if running tests
    $ip = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
    $cleanIp = preg_replace('/[^a-zA-Z0-9_\-]/', '_', $ip);
    $tmpDir = sys_get_temp_dir() . '/epata_rate_limit';
    if (!is_dir($tmpDir)) {
        @mkdir($tmpDir, 0777, true);
    }

    $limitFile = $tmpDir . '/' . $cleanIp . '.json';
    $now = time();
    $window = 60; // 60 seconds
    $maxRequests = 150; // generous for human browsing, blocks brute-force spam bots

    $history = [];
    if (file_exists($limitFile)) {
        $content = @file_get_contents($limitFile);
        $data = @json_decode($content, true);
        if (is_array($data)) {
            $history = array_filter($data, function($ts) use ($now, $window) {
                return ($now - $ts) < $window;
            });
        }
    }

    if (count($history) >= $maxRequests) {
        http_response_code(429);
        header('Retry-After: 30');
        echo json_encode([
            'success' => false,
            'message' => 'Too Many Requests: Rate limit exceeded to prevent server overload. Please wait 30 seconds.'
        ]);
        exit();
    }

    $history[] = $now;
    @file_put_contents($limitFile, json_encode($history), LOCK_EX);
}

// Execute rate limit check for incoming requests
checkRateLimit();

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

    $modified = false;

    if (is_array($chapters)) {
        foreach ($chapters as $chap) {
            $lang = strtolower(trim($chap['language'] ?? $chap['lang'] ?? ''));
            $sub = strtolower(trim($chap['subject'] ?? ''));
            $rawBatch = trim($chap['batch'] ?? '');
            $batchId = strtolower($rawBatch);

            // 1. Language
            if ($lang !== '') {
                $foundLang = false;
                foreach ($masterData['languages'] as $l) {
                    if (strtolower($l['id'] ?? '') === $lang) {
                        $foundLang = true;
                        break;
                    }
                }
                if (!$foundLang) {
                    $masterData['languages'][] = [
                        'id' => $lang,
                        'name' => ucfirst($lang),
                        'status' => 'active'
                    ];
                    $modified = true;
                }
            }

            // 2. Subject (scoped to Language)
            if ($sub !== '' && $lang !== '') {
                $foundSub = false;
                foreach ($masterData['subjects'] as $s) {
                    if (strtolower($s['id'] ?? '') === $sub && strtolower($s['language'] ?? '') === $lang) {
                        $foundSub = true;
                        break;
                    }
                }
                if (!$foundSub) {
                    $masterData['subjects'][] = [
                        'id' => $sub,
                        'name' => ucfirst($sub),
                        'language' => $lang,
                        'status' => 'active'
                    ];
                    $modified = true;
                }
            }

            // 3. Batch (scoped to Language & Subject)
            if ($batchId !== '' && $sub !== '' && $lang !== '') {
                $foundBatch = false;
                foreach ($masterData['batches'] as $b) {
                    if (
                        strtolower($b['id'] ?? '') === $batchId &&
                        strtolower($b['language'] ?? '') === $lang &&
                        strtolower($b['subject'] ?? '') === $sub
                    ) {
                        $foundBatch = true;
                        break;
                    }
                }
                if (!$foundBatch) {
                    $masterData['batches'][] = [
                        'id' => $batchId,
                        'name' => $rawBatch,
                        'language' => $lang,
                        'subject' => $sub,
                        'status' => 'active'
                    ];
                    $modified = true;
                }
            }
        }
    }

    return $modified;
}
