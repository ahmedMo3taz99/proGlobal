<?php
declare(strict_types=1);

function pgReply(int $status, array $body): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function pgRequest(): array {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        pgReply(405, ['ok' => false, 'error' => 'method_not_allowed']);
    }
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 16384) {
        pgReply(413, ['ok' => false, 'error' => 'request_too_large']);
    }
    $raw = file_get_contents('php://input', false, null, 0, 16385);
    if ($raw === false || strlen($raw) > 16384) pgReply(413, ['ok' => false, 'error' => 'request_too_large']);
    try { $data = json_decode($raw, true, 16, JSON_THROW_ON_ERROR); }
    catch (JsonException) { pgReply(400, ['ok' => false, 'error' => 'invalid_json']); }
    if (!is_array($data) || array_is_list($data)) pgReply(400, ['ok' => false, 'error' => 'invalid_json']);
    return [$data, $raw];
}

function pgDatabase(string $private): array {
    $config = require $private . '/config.php';
    if (strlen($config['sync_key'] ?? '') < 32) throw new RuntimeException('Invalid integration configuration');
    $db = new PDO('sqlite:' . $private . '/registrations.sqlite');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->exec('PRAGMA busy_timeout = 5000');
    $db->exec('CREATE TABLE IF NOT EXISTS registrations (
        id TEXT PRIMARY KEY, created_at TEXT NOT NULL, payload TEXT NOT NULL,
        payload_hash TEXT NOT NULL, status TEXT NOT NULL DEFAULT "pending", synced_at TEXT
    )');
    $db->exec('CREATE TABLE IF NOT EXISTS rate_limits (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL)');
    @chmod($private . '/registrations.sqlite', 0600);
    return [$config, $db];
}

function pgText(array $data, string $key, int $max): string {
    if (!isset($data[$key]) || !is_string($data[$key])) return '';
    $text = trim($data[$key]);
    if (mb_strlen($text) > $max || preg_match('/[\\x00-\\x1f\\x7f]/u', $text)) {
        pgReply(422, ['ok' => false, 'error' => 'validation_failed']);
    }
    return $text;
}

function pgRegister(string $private): never {
    [$data] = pgRequest();
    [$config, $db] = pgDatabase($private);
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if (!in_array($origin, $config['allowed_origins'], true)) {
        pgReply(403, ['ok' => false, 'error' => 'origin_not_allowed']);
    }
    if (!empty($data['company'])) pgReply(422, ['ok' => false, 'error' => 'validation_failed']);
    $id = pgText($data, 'requestId', 36);
    if (!preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i', $id)) {
        pgReply(422, ['ok' => false, 'error' => 'validation_failed']);
    }
    $payload = [
        'name' => pgText($data, 'name', 150),
        'email' => pgText($data, 'email', 254),
        'phone' => pgText($data, 'phone', 30),
        'country' => pgText($data, 'country', 100),
        'experience' => pgText($data, 'experience', 30),
        'language' => pgText($data, 'language', 2),
        'source' => pgText($data, 'source', 200),
    ];
    if (mb_strlen($payload['name']) < 2 || mb_strlen($payload['country']) < 2 ||
        !filter_var($payload['email'], FILTER_VALIDATE_EMAIL) ||
        ($payload['phone'] !== '' && !preg_match('/^[+\\d\\s\\-().]{8,20}$/', $payload['phone'])) ||
        !in_array($payload['experience'], ['', 'beginner', 'intermediate', 'advanced', 'professional'], true) ||
        !in_array($payload['language'], ['ar', 'en'], true) ||
        !preg_match('~^/[a-zA-Z0-9/_-]*$~', $payload['source'])) {
        pgReply(422, ['ok' => false, 'error' => 'validation_failed']);
    }
    $interests = $data['interests'] ?? [];
    $allowed = ['int_robot','int_indicator','int_toby','int_smc','int_liquidity'];
    if (!is_array($interests) || !array_is_list($interests) || count($interests) > 5 ||
        array_filter($interests, fn($value) => !is_string($value) || !in_array($value, $allowed, true))) {
        pgReply(422, ['ok' => false, 'error' => 'validation_failed']);
    }
    $payload['interests'] = array_values(array_unique($interests));
    sort($payload['interests']);
    $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    $hash = hash('sha256', $json);
    $db->exec('BEGIN IMMEDIATE');
    try {
        $existing = $db->prepare('SELECT payload_hash FROM registrations WHERE id = ?');
        $existing->execute([$id]);
        $previous = $existing->fetchColumn();
        if ($previous !== false) {
            $db->exec('COMMIT');
            if (!hash_equals($previous, $hash)) pgReply(409, ['ok' => false, 'error' => 'request_conflict']);
            pgReply(200, ['ok' => true, 'requestId' => $id]);
        }
        $bucket = gmdate('YmdH') . ':' . hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? '', $config['sync_key']);
        $count = $db->prepare('SELECT count FROM rate_limits WHERE bucket = ?');
        $count->execute([$bucket]);
        if ((int) $count->fetchColumn() >= 20) {
            $db->exec('ROLLBACK');
            header('Retry-After: 3600');
            pgReply(429, ['ok' => false, 'error' => 'rate_limited']);
        }
        $db->prepare('INSERT INTO rate_limits(bucket,count) VALUES (?,1) ON CONFLICT(bucket) DO UPDATE SET count=count+1')->execute([$bucket]);
        $db->prepare('DELETE FROM rate_limits WHERE bucket < ?')->execute([gmdate('YmdH', time() - 172800)]);
        $db->prepare('INSERT INTO registrations(id,created_at,payload,payload_hash) VALUES (?,?,?,?)')
            ->execute([$id, gmdate('c'), $json, $hash]);
        $db->exec('COMMIT');
    } catch (Throwable $e) {
        try { $db->exec('ROLLBACK'); } catch (Throwable) {}
        throw $e;
    }
    pgReply(201, ['ok' => true, 'requestId' => $id]);
}

function pgSheetSync(string $private): never {
    [$data, $raw] = pgRequest();
    [$config, $db] = pgDatabase($private);
    $signature = $_SERVER['HTTP_X_PROGLOBAL_SIGNATURE'] ?? '';
    $timestamp = $data['timestamp'] ?? 0;
    if (!is_int($timestamp) || abs(time() - $timestamp) > 300 ||
        !hash_equals(hash_hmac('sha256', $raw, $config['sync_key']), $signature)) {
        pgReply(401, ['ok' => false, 'error' => 'unauthorized']);
    }
    if (($data['action'] ?? '') === 'pending') {
        $rows = $db->query('SELECT id,created_at,payload FROM registrations WHERE status = "pending" ORDER BY created_at,id LIMIT 50')->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$row) { $row['data'] = json_decode($row['payload'], true); unset($row['payload']); }
        unset($row);
        pgReply(200, ['ok' => true, 'registrations' => $rows]);
    }
    if (($data['action'] ?? '') === 'ack') {
        $ids = $data['ids'] ?? [];
        if (!is_array($ids) || !array_is_list($ids) || count($ids) > 50 ||
            array_filter($ids, fn($id) => !is_string($id) || !preg_match('/^[a-f0-9-]{36}$/i', $id))) {
            pgReply(422, ['ok' => false, 'error' => 'validation_failed']);
        }
        $db->beginTransaction();
        foreach ($ids as $id) {
            $db->prepare('UPDATE registrations SET status = "synced", synced_at = ? WHERE id = ? AND status = "pending"')
                ->execute([gmdate('c'), $id]);
        }
        $db->commit();
        pgReply(200, ['ok' => true, 'acknowledged' => count($ids)]);
    }
    pgReply(422, ['ok' => false, 'error' => 'invalid_action']);
}
