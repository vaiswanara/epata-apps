<?php
/**
 * e-PATA Books & Classical Astrology Library API
 * SQLite Backend with Automatic JSON Dual-Sync
 * Provides CRUD, CSV Bulk Import/Export, and Secure Google Drive Proxy Streaming
 */

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

// Helper to format book output
function formatBookOutput($row) {
    if (empty($row['id'])) return null;
    
    // Parse tags if JSON or comma-separated
    $rawTags = trim($row['tags'] ?? '');
    $tags = [];
    if (!empty($rawTags)) {
        $decoded = json_decode($rawTags, true);
        if (is_array($decoded)) {
            $tags = $decoded;
        } else {
            $tags = array_filter(array_map('trim', explode(',', $rawTags)));
        }
    }
    $row['tags'] = array_values($tags);

    // Extract drive_id if only drive_url was provided
    if (empty($row['drive_id']) && !empty($row['drive_url'])) {
        if (preg_match('/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([a-zA-Z0-9_-]+)/', $row['drive_url'], $m)) {
            $row['drive_id'] = $m[1];
        }
    }

    $row['pages'] = (int)($row['pages'] ?? 0);
    $row['sort_order'] = (int)($row['sort_order'] ?? 0);
    return $row;
}

// Fetch all books from DB with optional filters
function fetchBooksFromDB(PDO $db, $params = []) {
    $sql = 'SELECT id, title, author, language, category, batch, drive_id, drive_url, description, cover_image, pages, year, tags, sort_order, status, created_at, updated_at 
            FROM books WHERE 1=1';
    $binds = [];

    if (!empty($params['language']) && strtolower($params['language']) !== 'all') {
        $sql .= ' AND LOWER(language) = :language';
        $binds[':language'] = strtolower(trim($params['language']));
    }
    if (!empty($params['category']) && strtolower($params['category']) !== 'all') {
        $sql .= ' AND LOWER(category) = :category';
        $binds[':category'] = strtolower(trim($params['category']));
    }
    if (!empty($params['batch']) && strtolower($params['batch']) !== 'all') {
        $sql .= ' AND (LOWER(batch) = :batch OR LOWER(batch) = "all")';
        $binds[':batch'] = strtolower(trim($params['batch']));
    }
    if (!empty($params['status'])) {
        $sql .= ' AND LOWER(status) = :status';
        $binds[':status'] = strtolower(trim($params['status']));
    }
    if (!empty($params['id'])) {
        $sql .= ' AND id = :id';
        $binds[':id'] = trim($params['id']);
    }

    $sql .= ' ORDER BY sort_order ASC, title ASC';
    $stmt = $db->prepare($sql);
    $stmt->execute($binds);
    $rows = $stmt->fetchAll();
    return array_values(array_filter(array_map('formatBookOutput', $rows)));
}

// Sync books to JSON file for backup
function syncBooksToJson(PDO $db) {
    try {
        $dataDir = getDataDirectory();
        $books = fetchBooksFromDB($db);
        $jsonFile = $dataDir . '/books.json';
        @file_put_contents($jsonFile, json_encode($books, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
        
        // Also sync local data/books.json if exists
        $localFile = __DIR__ . '/data/books.json';
        if (file_exists(dirname($localFile))) {
            @file_put_contents($localFile, json_encode($books, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
        }
    } catch (Exception $e) {
        error_log('Error syncing books to JSON: ' . $e->getMessage());
    }
}

// Seed books from JSON if DB table is empty
function seedBooksIfEmpty(PDO $db) {
    try {
        $count = (int)$db->query('SELECT COUNT(*) FROM books')->fetchColumn();
        if ($count === 0) {
            $dataDir = getDataDirectory();
            $jsonFile = file_exists($dataDir . '/books.json') ? ($dataDir . '/books.json') : (__DIR__ . '/data/books.json');
            if (file_exists($jsonFile)) {
                $raw = @file_get_contents($jsonFile);
                $books = json_decode($raw, true);
                if (is_array($books) && count($books) > 0) {
                    $stmt = $db->prepare('INSERT OR REPLACE INTO books (id, title, author, language, category, batch, drive_id, drive_url, description, cover_image, pages, year, tags, sort_order, status, created_at, updated_at) 
                                          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)');
                    foreach ($books as $b) {
                        $id = trim($b['id'] ?? uniqid('book_'));
                        $tags = is_array($b['tags'] ?? null) ? json_encode($b['tags']) : ($b['tags'] ?? '');
                        $stmt->execute([
                            $id,
                            trim($b['title'] ?? ''),
                            trim($b['author'] ?? ''),
                            trim($b['language'] ?? 'English'),
                            trim($b['category'] ?? 'Astrology Classical'),
                            trim($b['batch'] ?? 'all'),
                            trim($b['drive_id'] ?? ''),
                            trim($b['drive_url'] ?? ''),
                            trim($b['description'] ?? ''),
                            trim($b['cover_image'] ?? ''),
                            (int)($b['pages'] ?? 0),
                            trim($b['year'] ?? 'Classic'),
                            $tags,
                            (int)($b['sort_order'] ?? 0),
                            trim($b['status'] ?? 'active')
                        ]);
                    }
                }
            }
        }
    } catch (Exception $e) {}
}

/**
 * Server-Side Secure Streamer for Google Drive PDFs
 * Ensures Google Drive URLs are NEVER exposed to the client browser.
 */
function streamGoogleDrivePdf($driveIdOrUrl, $bookTitle = 'Astrology Book') {
    if (empty($driveIdOrUrl)) {
        http_response_code(400);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'Missing Google Drive File ID or URL']);
        exit();
    }

    $cleanInput = trim($driveIdOrUrl);
    $cleanId = $cleanInput;

    // Check if it is a Google Drive share link and extract pure ID
    if (preg_match('/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([a-zA-Z0-9_-]+)/', $cleanInput, $m)) {
        $cleanId = $m[1];
    }

    $isDirectHttp = preg_match('/^https?:\/\//i', $cleanInput) && !preg_match('/drive\.google\.com/i', $cleanInput);
    $downloadUrl = $isDirectHttp ? $cleanInput : ("https://drive.google.com/uc?export=download&id=" . urlencode($cleanId));

    // Fetch stream using cURL with redirect handling & cookie jar
    $ch = curl_init();
    $cookieFile = sys_get_temp_dir() . '/epata_gd_' . md5($cleanId) . '.cookie';

    curl_setopt_array($ch, [
        CURLOPT_URL => $downloadUrl,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS => 5,
        CURLOPT_SSL_VERIFYPEER => false,
        CURLOPT_SSL_VERIFYHOST => 0,
        CURLOPT_TIMEOUT => 60,
        CURLOPT_COOKIEJAR => $cookieFile,
        CURLOPT_COOKIEFILE => $cookieFile,
        CURLOPT_USERAGENT => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    ]);

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $contentType = curl_getinfo($ch, CURLINFO_CONTENT_TYPE);

    // Check if Google Drive showed a "Google Drive can't scan this file for viruses" confirmation page
    if ($httpCode === 200 && (strpos($response, 'confirm=') !== false || strpos($response, 'download_warning') !== false)) {
        if (preg_match('/href="(\/uc\?export=download[^"]+)"/', $response, $confirmMatch)) {
            $confirmUrl = 'https://drive.google.com' . html_entity_decode($confirmMatch[1]);
            curl_setopt($ch, CURLOPT_URL, $confirmUrl);
            $response = curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        } elseif (preg_match('/confirm=([a-zA-Z0-9_-]+)/', $response, $confirmCodeMatch)) {
            $confirmUrl = "https://drive.google.com/uc?export=download&confirm=" . $confirmCodeMatch[1] . "&id=" . urlencode($cleanId);
            curl_setopt($ch, CURLOPT_URL, $confirmUrl);
            $response = curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        }
    }

    $curlError = curl_error($ch);
    curl_close($ch);
    @unlink($cookieFile);

    if ($httpCode !== 200 || empty($response)) {
        http_response_code(502);
        header('Content-Type: application/json');
        echo json_encode([
            'success' => false, 
            'message' => 'Failed to stream book from Google Drive. Please ensure the Google Drive file permission is set to "Anyone with the link can view".',
            'error' => $curlError
        ]);
        exit();
    }

    // Set secure binary stream headers
    $safeFilename = preg_replace('/[^a-zA-Z0-9_\-]/', '_', $bookTitle) . '.pdf';
    header('Content-Type: application/pdf');
    header('Content-Disposition: inline; filename="' . $safeFilename . '"');
    header('Content-Length: ' . strlen($response));
    header('Cache-Control: private, max-age=86400');
    header('X-Content-Type-Options: nosniff');
    echo $response;
    exit();
}

// -------------------------------------------------------------
// MAIN REQUEST ROUTER
// -------------------------------------------------------------
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

try {
    $db = getDB();
    seedBooksIfEmpty($db);

    // ---------------------------------------------------------
    // ACTION: SECURE STREAM PDF
    // ---------------------------------------------------------
    if ($action === 'stream') {
        $bookId = $_GET['id'] ?? '';
        if (empty($bookId)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Book ID is required.']);
            exit();
        }

        $stmt = $db->prepare('SELECT id, title, drive_id, drive_url FROM books WHERE id = ? LIMIT 1');
        $stmt->execute([$bookId]);
        $book = $stmt->fetch();

        if (!$book) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Book not found.']);
            exit();
        }

        $driveId = $book['drive_id'] ?? '';
        if (empty($driveId) && !empty($book['drive_url'])) {
            if (preg_match('/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([a-zA-Z0-9_-]+)/', $book['drive_url'], $m)) {
                $driveId = $m[1];
            }
        }

        streamGoogleDrivePdf($driveId, $book['title'] ?? 'Book');
        exit();
    }

    // ---------------------------------------------------------
    // ACTION: EXPORT CSV
    // ---------------------------------------------------------
    if ($action === 'export_csv') {
        $books = fetchBooksFromDB($db);
        header('Content-Type: text/csv; charset=UTF-8');
        header('Content-Disposition: attachment; filename="epata_books_' . date('Y-m-d') . '.csv"');
        
        $output = fopen('php://output', 'w');
        // UTF-8 BOM for Excel
        fprintf($output, chr(0xEF).chr(0xBB).chr(0xBF));

        fputcsv($output, ['id', 'title', 'author', 'language', 'category', 'batch', 'drive_id', 'drive_url', 'description', 'pages', 'year', 'tags', 'sort_order', 'status']);

        foreach ($books as $b) {
            $tagsStr = is_array($b['tags']) ? implode(', ', $b['tags']) : ($b['tags'] ?? '');
            fputcsv($output, [
                $b['id'] ?? '',
                $b['title'] ?? '',
                $b['author'] ?? '',
                $b['language'] ?? 'English',
                $b['category'] ?? 'Astrology Classical',
                $b['batch'] ?? 'all',
                $b['drive_id'] ?? '',
                $b['drive_url'] ?? '',
                $b['description'] ?? '',
                $b['pages'] ?? 0,
                $b['year'] ?? 'Classic',
                $tagsStr,
                $b['sort_order'] ?? 0,
                $b['status'] ?? 'active'
            ]);
        }
        fclose($output);
        exit();
    }

    // ---------------------------------------------------------
    // GET: RETRIEVE BOOKS
    // ---------------------------------------------------------
    if ($method === 'GET') {
        $queryParams = [
            'language' => $_GET['lang'] ?? $_GET['language'] ?? '',
            'category' => $_GET['category'] ?? '',
            'batch' => $_GET['batch'] ?? '',
            'status' => $_GET['status'] ?? '',
            'id' => $_GET['id'] ?? ''
        ];

        $books = fetchBooksFromDB($db, $queryParams);
        echo json_encode([
            'success' => true,
            'count' => count($books),
            'books' => $books
        ]);
        exit();
    }

    // ---------------------------------------------------------
    // ADMIN AUTH REQUIRED FOR POST, PUT, DELETE, BULK IMPORT
    // ---------------------------------------------------------
    validateAdminAuth();

    // ---------------------------------------------------------
    // ACTION: BULK IMPORT (CSV OR JSON)
    // ---------------------------------------------------------
    if ($method === 'POST' && $action === 'bulk_import') {
        $input = json_decode(file_get_contents('php://input'), true);
        $booksToImport = $input['books'] ?? [];

        if (empty($booksToImport) || !is_array($booksToImport)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'No books provided for bulk import.']);
            exit();
        }

        $db->beginTransaction();
        try {
            $stmt = $db->prepare('INSERT OR REPLACE INTO books 
                (id, title, author, language, category, batch, drive_id, drive_url, description, cover_image, pages, year, tags, sort_order, status, created_at, updated_at) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)');

            $imported = 0;
            foreach ($booksToImport as $idx => $b) {
                $title = trim($b['title'] ?? '');
                if (empty($title)) continue;

                $id = !empty($b['id']) ? trim($b['id']) : ('book_' . time() . '_' . $idx);
                $driveId = trim($b['drive_id'] ?? '');
                $driveUrl = trim($b['drive_url'] ?? '');
                if (empty($driveId) && !empty($driveUrl)) {
                    if (preg_match('/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([a-zA-Z0-9_-]+)/', $driveUrl, $m)) {
                        $driveId = $m[1];
                    }
                }

                $tags = is_array($b['tags'] ?? null) ? json_encode($b['tags']) : ($b['tags'] ?? '');

                $stmt->execute([
                    $id,
                    $title,
                    trim($b['author'] ?? ''),
                    trim($b['language'] ?? 'English'),
                    trim($b['category'] ?? 'Astrology Classical'),
                    trim($b['batch'] ?? 'all'),
                    $driveId,
                    $driveUrl,
                    trim($b['description'] ?? ''),
                    trim($b['cover_image'] ?? ''),
                    (int)($b['pages'] ?? 0),
                    trim($b['year'] ?? 'Classic'),
                    $tags,
                    (int)($b['sort_order'] ?? ($idx + 1)),
                    trim($b['status'] ?? 'active')
                ]);
                $imported++;
            }

            $db->commit();
            syncBooksToJson($db);

            echo json_encode([
                'success' => true,
                'message' => "Successfully imported {$imported} books.",
                'imported_count' => $imported
            ]);
            exit();
        } catch (Exception $e) {
            $db->rollBack();
            throw $e;
        }
    }

    // ---------------------------------------------------------
    // POST / PUT: CREATE OR UPDATE SINGLE BOOK
    // ---------------------------------------------------------
    if ($method === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        if (empty($input)) {
            $input = $_POST;
        }

        $title = trim($input['title'] ?? '');
        if (empty($title)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Book title is required.']);
            exit();
        }

        $id = !empty($input['id']) ? trim($input['id']) : ('book_' . time() . '_' . rand(100, 999));
        $driveId = trim($input['drive_id'] ?? '');
        $driveUrl = trim($input['drive_url'] ?? '');

        // Automatically parse drive_id if full URL provided
        if (empty($driveId) && !empty($driveUrl)) {
            if (preg_match('/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([a-zA-Z0-9_-]+)/', $driveUrl, $m)) {
                $driveId = $m[1];
            }
        }

        $tags = is_array($input['tags'] ?? null) ? json_encode($input['tags']) : ($input['tags'] ?? '');

        $stmt = $db->prepare('INSERT OR REPLACE INTO books 
            (id, title, author, language, category, batch, drive_id, drive_url, description, cover_image, pages, year, tags, sort_order, status, updated_at) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)');

        $stmt->execute([
            $id,
            $title,
            trim($input['author'] ?? ''),
            trim($input['language'] ?? 'English'),
            trim($input['category'] ?? 'Astrology Classical'),
            trim($input['batch'] ?? 'all'),
            $driveId,
            $driveUrl,
            trim($input['description'] ?? ''),
            trim($input['cover_image'] ?? ''),
            (int)($input['pages'] ?? 0),
            trim($input['year'] ?? 'Classic'),
            $tags,
            (int)($input['sort_order'] ?? 0),
            trim($input['status'] ?? 'active')
        ]);

        syncBooksToJson($db);

        $savedBook = fetchBooksFromDB($db, ['id' => $id]);
        echo json_encode([
            'success' => true,
            'message' => 'Book saved successfully.',
            'book' => $savedBook[0] ?? null
        ]);
        exit();
    }

    // ---------------------------------------------------------
    // DELETE: REMOVE A BOOK
    // ---------------------------------------------------------
    if ($method === 'DELETE') {
        $id = $_GET['id'] ?? '';
        if (empty($id)) {
            $input = json_decode(file_get_contents('php://input'), true);
            $id = $input['id'] ?? '';
        }

        if (empty($id)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Book ID is required for deletion.']);
            exit();
        }

        $stmt = $db->prepare('DELETE FROM books WHERE id = ?');
        $stmt->execute([$id]);

        syncBooksToJson($db);

        echo json_encode([
            'success' => true,
            'message' => 'Book deleted successfully.',
            'deleted_id' => $id
        ]);
        exit();
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Server Error: ' . $e->getMessage()
    ]);
    exit();
}
