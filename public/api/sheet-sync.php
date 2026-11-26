<?php
declare(strict_types=1);
$private = getenv('PROGLOBAL_FORM_PRIVATE') ?: dirname(__DIR__, 2) . '/private/registrations';
try {
    require $private . '/registration-core.php';
    pgSheetSync($private);
} catch (Throwable $error) {
    error_log('ProGlobal sheet synchronization failed: ' . get_class($error));
    if (function_exists('pgReply')) pgReply(503, ['ok' => false, 'error' => 'temporarily_unavailable']);
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    echo '{"ok":false,"error":"temporarily_unavailable"}';
}
