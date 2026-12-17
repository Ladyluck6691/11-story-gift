<?php
/* webhook.php — уведомления ЮKassa. Адрес для кабинета: https://storygift.ru/api/webhook.php
   Телу запроса не верим: перепроверяем платёж запросом в API. */

declare(strict_types=1);
require __DIR__ . '/../../private/bootstrap.php';

$ev   = sg_body();
$type = (string)($ev['event'] ?? '');
$pid  = (string)($ev['object']['id'] ?? '');

if ($pid !== '' && ($type === 'payment.succeeded' || $type === 'payment.canceled')) {
    $p = sg_yk('GET', '/payments/' . rawurlencode($pid));
    if (($p['_code'] ?? 0) === 200) {
        $orderId = (string)($p['metadata']['order_id'] ?? '');
        if ($orderId !== '') {
            if (($p['status'] ?? '') === 'succeeded' && $type === 'payment.succeeded') {
                sg_mark_paid($orderId, $pid);
            } elseif (($p['status'] ?? '') === 'canceled' && $type === 'payment.canceled') {
                sg_mark_canceled($orderId);
            }
        }
    }
}

http_response_code(200);
header('Content-Type: text/plain; charset=utf-8');
echo 'ok';
