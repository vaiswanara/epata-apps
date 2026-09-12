<?php
/**
 * e-PATA Local Web Server Security Router
 * - Blocks direct HTTP access to database files (.db, .sqlite, .json, .csv)
 * - Protects server from arbitrary file inclusion
 * - Routes SPA views and PHP APIs seamlessly
 */

$uri = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));

// 1. HARD SECURITY BLOCK: Strictly deny direct access to database & raw data files
if ((preg_match('/\.(db|sqlite|sqlite3|csv|log|bak|backup)$/i', $uri) || (preg_match('/\.json$/i', $uri) && !preg_match('/(videos|manifest)\.json$/i', $uri))) || 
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

// 2. Serve static assets if file physically exists in dist/ (CSS, JS, PNG, SVG, WOFF2)
$distPath = __DIR__ . '/dist';
$filePath = $distPath . $uri;

if ($uri !== '/' && file_exists($filePath) && !is_dir($filePath)) {
    // Return false lets PHP built-in server handle standard MIME types and streaming
    return false;
}

// 3. Route API endpoints in /api/*.php
if (preg_match('#^/api/([a-zA-Z0-9_\-]+\.php)$#i', $uri, $matches)) {
    $script = $distPath . '/api/' . $matches[1];
    if (!file_exists($script)) {
        $script = __DIR__ . '/api/' . $matches[1];
    }
    if (file_exists($script)) {
        require $script;
        exit();
    }
}

// 4. SPA Navigation fallback to index.html
if (file_exists($distPath . '/index.html')) {
    require $distPath . '/index.html';
    exit();
}

http_response_code(404);
echo '404 Not Found';
