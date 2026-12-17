<?php
/* gift.php — отдаёт данные сказки по токену. Только для оплаченных заказов. */

declare(strict_types=1);
require __DIR__ . '/../../private/bootstrap.php';
sg_cors();

$token = (string)($_GET['token'] ?? '');
if (!preg_match('/^[a-f0-9]{32}$/', $token)) sg_json(['error' => 'token'], 400);

$st = sg_db()->prepare("SELECT payload FROM orders WHERE token = ? AND status = 'paid'");
$st->execute([$token]);
$row = $st->fetch(PDO::FETCH_ASSOC);
if (!$row) sg_json(['error' => 'not_found'], 404);

sg_json(['ok' => true, 'gift' => json_decode($row['payload'], true)]);
