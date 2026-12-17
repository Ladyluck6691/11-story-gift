<?php
/* status.php — статус заказа. Если платёж ещё не отмечен оплаченным, спрашивает ЮKassa. */

declare(strict_types=1);
require __DIR__ . '/../../private/bootstrap.php';
sg_cors();

$id = (string)($_GET['order'] ?? '');
if (!preg_match('/^[a-f0-9]{32}$/', $id)) sg_json(['error' => 'order'], 400);

$db = sg_db();
$st = $db->prepare('SELECT * FROM orders WHERE id = ?');
$st->execute([$id]);
$order = $st->fetch(PDO::FETCH_ASSOC);
if (!$order) sg_json(['error' => 'not_found'], 404);

if ($order['status'] === 'pending' && $order['payment_id']) {
    $p = sg_yk('GET', '/payments/' . rawurlencode($order['payment_id']));
    $ps = (string)($p['status'] ?? '');
    if (($p['_code'] ?? 0) === 200 && $ps === 'succeeded') {
        sg_mark_paid($id, $order['payment_id']);
        $order['status'] = 'paid';
    } elseif (($p['_code'] ?? 0) === 200 && $ps === 'canceled') {
        sg_mark_canceled($id);
        $order['status'] = 'canceled';
    }
}

if ($order['status'] === 'paid') {
    sg_json(['ok' => true, 'status' => 'paid', 'token' => $order['token']]);
}
sg_json(['ok' => true, 'status' => $order['status']]);
