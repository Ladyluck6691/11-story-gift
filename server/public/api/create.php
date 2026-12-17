<?php
/* create.php — создаёт заказ и платёж в ЮKassa, возвращает ссылку на оплату.
   Цена берётся ТОЛЬКО из config.php, а не из запроса. */

declare(strict_types=1);
require __DIR__ . '/../../private/bootstrap.php';
sg_cors();

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') sg_json(['error' => 'method'], 405);

$in  = sg_body();
$cfg = sg_cfg();

$tariff = (string)($in['tariff'] ?? 'single');
if (!isset($cfg['tariffs'][$tariff])) sg_json(['error' => 'tariff'], 400);
$amount = (int)$cfg['tariffs'][$tariff];

$name = sg_clean((string)($in['name'] ?? ''), 24);
if ($name === '') sg_json(['error' => 'name'], 400);

$gender = (string)($in['gender'] ?? '');
if ($gender !== 'm' && $gender !== 'f') $gender = '';

$tone = (string)($in['tone'] ?? '');
if (!preg_match('/^[a-z]{2,12}$/', $tone)) $tone = 'warm';

$payload = [
    'name'     => $name,
    'gender'   => $gender,
    'from'     => sg_clean((string)($in['from'] ?? ''), 24),
    'greeting' => sg_clean((string)($in['greeting'] ?? ''), 500),
    'tone'     => $tone,
];

$id    = bin2hex(random_bytes(16));
$token = bin2hex(random_bytes(16));

$db = sg_db();
$st = $db->prepare('INSERT INTO orders (id, token, status, tariff, amount, payload, created_at) VALUES (?,?,?,?,?,?,?)');
$st->execute([$id, $token, 'pending', $tariff, $amount, json_encode($payload, JSON_UNESCAPED_UNICODE), date('c')]);

$returnUrl = rtrim($cfg['site_url'], '/') . '/?paid=' . $id;

$resp = sg_yk('POST', '/payments', [
    'amount'       => ['value' => number_format($amount, 2, '.', ''), 'currency' => 'RUB'],
    'capture'      => true,
    'confirmation' => ['type' => 'redirect', 'return_url' => $returnUrl],
    'description'  => 'Подарок с сюжетом: сказка для ' . $payload['name'],
    'metadata'     => ['order_id' => $id],
], $id);

if (($resp['_code'] ?? 0) < 200 || ($resp['_code'] ?? 0) >= 300) {
    sg_json(['error' => 'payment_create_failed', 'details' => $resp['description'] ?? ($resp['_error'] ?? null)], 502);
}

$paymentId = (string)($resp['id'] ?? '');
$url       = (string)($resp['confirmation']['confirmation_url'] ?? '');
$db->prepare('UPDATE orders SET payment_id = ? WHERE id = ?')->execute([$paymentId, $id]);

sg_json(['ok' => true, 'order' => $id, 'url' => $url]);
