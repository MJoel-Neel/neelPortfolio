<?php
require __DIR__ . '/vendor/autoload.php';
$dotenv = Dotenv\Dotenv::createImmutable(__DIR__);
$dotenv->load();

// Validation : rend le projet plus robuste
$dotenv->required([
    'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS',
    'SMTP_FROM', 'SMTP_FROM_NAME', 'MAIL_TO', 'RATE_LIMIT_SEC'
])->notEmpty();

// ---- HEADERS SÉCURITÉ -----------------------------------
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');


define('SMTP_HOST',      $_ENV['SMTP_HOST']); // ou smtp.ionos.fr, smtp.ovh.net, etc.
define('SMTP_PORT',      (int) $_ENV['SMTP_PORT']); // 465 pour SSL, 587 pour TLS
define('SMTP_USER',      $_ENV['SMTP_USER']); // ← Mon adresse email SMTP
define('SMTP_PASS',      $_ENV['SMTP_PASS']); // ← Mot de passe d'application Gmail
define('SMTP_FROM',      $_ENV['SMTP_FROM']); // ← Expéditeur technique
define('SMTP_FROM_NAME', $_ENV['SMTP_FROM_NAME']);
define('MAIL_TO',        $_ENV['MAIL_TO']); // ← Destinataire
define('RATE_LIMIT_SEC', (int) $_ENV['RATE_LIMIT_SEC']); // 1 message minimum par minute
?>