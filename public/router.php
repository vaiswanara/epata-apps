<?php
/**
 * e-PATA Local Web Server Security Router
 * Runs inside dist/ with -t dist
 * - Serves all static bundles, icons, and manifest with correct MIME types
 * - Blocks any direct HTTP attempts to access data files
 * - Routes PHP APIs and SPA navigations seamlessly
 */

$uri = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));

// 1. HARD SECURITY BLOCK: Strictly deny direct access to database & raw data files
if (preg_match('/\.(db|sqlite|sqlite3|json|csv|log|bak|backup)$/i', $uri) || 
    preg_match('#^/api/data/#i', $uri) || 
    preg_match('#^/data/#i', $uri)) {
    http_response_code(403);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode([
        'error' => '403 Forbidden',
        'message' => 'Direct access to database and internal data files is blocked for security.'
    ]);
    exit();
}

// 2. Serve static assets if file physically exists in document root (dist)
$filePath = __DIR__ . $uri;

if ($uri !== '/' && file_exists($filePath) && !is_dir($filePath)) {
    // Return false lets PHP built-in server handle standard MIME types and streaming natively
    return false;
}

// 3. Route API endpoints in /api/*.php
if (preg_match('#^/api/([a-zA-Z0-9_\-]+\.php)$#i', $uri, $matches)) {
    $script = __DIR__ . '/api/' . $matches[1];
    if (file_exists($script)) {
        require $script;
        exit();
    }
}

// 4. SPA Navigation fallback to index.html
if (file_exists(__DIR__ . '/index.html')) {
    require __DIR__ . '/index.html';
    exit();
}

return false;
