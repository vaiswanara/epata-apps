<?php
/**
 * e-PATA Study Reader - Admin Login & Verification API
 */

require_once __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'POST') {
    $rawInput = file_get_contents('php://input');
    $data = json_decode($rawInput, true);

    if (!$data) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid JSON input.']);
        exit();
    }

    $providedHash = '';

    if (!empty($data['passwordHash'])) {
        $providedHash = strtolower(trim($data['passwordHash']));
    } elseif (!empty($data['password'])) {
        $providedHash = hash('sha256', trim($data['password']));
    }

    if (!$providedHash) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Password is required.']);
        exit();
    }

    // Secure constant-time hash comparison
    if (hash_equals(ADMIN_PASSWORD_HASH, $providedHash)) {
        $token = generateAdminToken();
        echo json_encode([
            'success' => true,
            'message' => 'Authentication successful.',
            'token' => $token
        ]);
    } else {
        http_response_code(401);
        echo json_encode([
            'success' => false,
            'message' => 'Incorrect password. Access denied.'
        ]);
    }
    exit();
} elseif ($method === 'GET') {
    // Graceful verification: return success:false without triggering a 401 console error
    $token = getBearerToken();
    if (!$token) {
        echo json_encode(['success' => false, 'authenticated' => false, 'message' => 'No token provided.']);
        exit();
    }
    $parts = explode('.', $token);
    if (count($parts) !== 2) {
        echo json_encode(['success' => false, 'authenticated' => false, 'message' => 'Malformed token.']);
        exit();
    }
    list($payloadBase64, $signature) = $parts;
    $expectedSignature = hash_hmac('sha256', $payloadBase64, JWT_SECRET_KEY);
    if (!hash_equals($expectedSignature, $signature)) {
        echo json_encode(['success' => false, 'authenticated' => false, 'message' => 'Invalid token signature.']);
        exit();
    }
    $payload = json_decode(base64_decode($payloadBase64), true);
    if (!$payload || !isset($payload['exp']) || $payload['exp'] < time()) {
        echo json_encode(['success' => false, 'authenticated' => false, 'message' => 'Token expired.']);
        exit();
    }
    echo json_encode([
        'success' => true,
        'authenticated' => true,
        'message' => 'Token is valid.',
        'user' => ['role' => 'admin']
    ]);
    exit();
} else {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed.']);
    exit();
}
