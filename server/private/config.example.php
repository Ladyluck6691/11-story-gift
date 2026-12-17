<?php
/* config.example.php — шаблон. На сервере скопировать в config.php и вписать ключи.
   Файл лежит ВНЕ public_html: /home/o/opal6mai/opal6mai.beget.tech/private/config.php
   В git настоящий config.php не попадает. */

return [
    'shop_id'    => 'SHOP_ID_ИЗ_КАБИНЕТА_ЮKASSA',
    'secret_key' => 'СЕКРЕТНЫЙ_КЛЮЧ_ИЗ_КАБИНЕТА_ЮKASSA',
    'site_url'   => 'https://storygift.ru',
    'tariffs'    => [
        'single' => 990,
    ],
    'allowed_origins' => [
        'https://storygift.ru',
        'https://ladyluck6691.github.io',
    ],
];
