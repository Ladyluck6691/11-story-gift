<?php
/* bootstrap.php — общая часть серверного API «Подарок с сюжетом».
   Лежит ВНЕ public_html: /home/o/opal6mai/opal6mai.beget.tech/private/bootstrap.php */

declare(strict_types=1);

function sg_cfg(): array {
    static $cfg = null;
    if ($cfg === null) {
        $file = __DIR__ . '/config.php';
        if (!is_file($file)) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['error' => 'server not configured']);
            exit;
        }
        $cfg = require $file;
    }
    return $cfg;
}

function sg_json($data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function sg_cors(): void {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $allowed = sg_cfg()['allowed_origins'] ?? [];
    if ($origin !== '' && in_array($origin, $allowed, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Headers: Content-Type');
        header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

function sg_db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO('sqlite:' . __DIR__ . '/orders.sqlite');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->exec('PRAGMA journal_mode = WAL');
        $pdo->exec('PRAGMA busy_timeout = 5000');
        $pdo->exec("CREATE TABLE IF NOT EXISTS orders (
            id          TEXT PRIMARY KEY,
            token       TEXT NOT NULL UNIQUE,
            status      TEXT NOT NULL DEFAULT 'pending',
            tariff      TEXT NOT NULL,
            amount      INTEGER NOT NULL,
            payload     TEXT NOT NULL,
            payment_id  TEXT,
            created_at  TEXT NOT NULL,
            paid_at     TEXT
        )");
    }
    return $pdo;
}

function sg_body(): array {
    $raw = file_get_contents('php://input');
    $data = json_decode((string)$raw, true);
    return is_array($data) ? $data : [];
}

function sg_clean(string $s, int $max): string {
    $s = trim((string)preg_replace('/\s+/u', ' ', $s));
    return function_exists('mb_substr') ? mb_substr($s, 0, $max) : substr($s, 0, $max);
}

/* Запрос в API ЮKassa. Basic-авторизация: shop_id : secret_key */
function sg_yk(string $method, string $path, ?array $body = null, ?string $idem = null): array {
    $cfg = sg_cfg();
    $ch = curl_init('https://api.yookassa.ru/v3' . $path);
    $headers = ['Content-Type: application/json'];
    if ($idem !== null) $headers[] = 'Idempotence-Key: ' . $idem;
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_USERPWD        => $cfg['shop_id'] . ':' . $cfg['secret_key'],
        CURLOPT_TIMEOUT        => 20,
    ]);
    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body, JSON_UNESCAPED_UNICODE));
    }
    $raw  = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err  = curl_error($ch);
    curl_close($ch);
    if ($raw === false) return ['_code' => 0, '_error' => $err];
    $data = json_decode($raw, true);
    if (!is_array($data)) $data = ['_raw' => $raw];
    $data['_code'] = $code;
    return $data;
}

function sg_mark_paid(string $orderId, string $paymentId): void {
    $st = sg_db()->prepare("UPDATE orders SET status = 'paid', paid_at = COALESCE(paid_at, ?), payment_id = ? WHERE id = ? AND status <> 'paid'");
    $st->execute([date('c'), $paymentId, $orderId]);
}

function sg_mark_canceled(string $orderId): void {
    sg_db()->prepare("UPDATE orders SET status = 'canceled' WHERE id = ? AND status = 'pending'")->execute([$orderId]);
}
