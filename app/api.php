<?php
// api.php - Backend de Sincronização em Nuvem (MySQL na Hostinger)
// Projeto: MS Soluções em Segurança — WebApp Administrativo de Agendamento de Serviços
// Arquitetura: Zero-Build Static PWA + PHP PDO MySQL Gateway (Sem servidor Node/VPS)

date_default_timezone_set('America/Sao_Paulo');

// Headers de CORS e JSON (nunca cachear respostas da API)
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Admin-Token, X-Requested-With');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0, post-check=0, pre-check=0');
header('Pragma: no-cache');
header('Expires: Thu, 01 Jan 1970 00:00:00 GMT');
header('CDN-Cache-Control: no-store');
header('Surrogate-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// ============================================================================
// CONFIGURAÇÕES DO BANCO DE DADOS MYSQL E SEGREDOS (ENV OU app/config.php)
// Nenhuma credencial real deve ser hardcoded neste arquivo.
// Copie app/config.example.php para app/config.php (ignorado pelo Git) ou use
// variáveis de ambiente MS_DB_* / MS_VAPID_* / MS_ADMIN_PASSWORD_HASH.
// ============================================================================
$localConfigPath = __DIR__ . '/config.php';
$localConfig = is_file($localConfigPath) ? (array)(require $localConfigPath) : [];

function getAppConfig($envName, $configKey, $localConfig, $default = '') {
    $envVal = getenv($envName);
    if ($envVal !== false && trim((string)$envVal) !== '') {
        return trim((string)$envVal);
    }
    if (isset($localConfig[$configKey]) && trim((string)$localConfig[$configKey]) !== '') {
        return trim((string)$localConfig[$configKey]);
    }
    return $default;
}

$db_host = getAppConfig('MS_DB_HOST', 'db_host', $localConfig, 'localhost');
$db_name = getAppConfig('MS_DB_NAME', 'db_name', $localConfig, '');
$db_user = getAppConfig('MS_DB_USER', 'db_user', $localConfig, '');
$db_pass = getAppConfig('MS_DB_PASS', 'db_pass', $localConfig, '');
$charset = 'utf8mb4';

$configAdminPasswordHash = getAppConfig('MS_ADMIN_PASSWORD_HASH', 'admin_password_hash', $localConfig, '');
$configAuthSecret        = getAppConfig('MS_AUTH_SECRET', 'auth_secret', $localConfig, '');
$vapidPublicKey          = getAppConfig('MS_VAPID_PUBLIC_KEY', 'vapid_public_key', $localConfig, '');
$vapidPrivateKey         = getAppConfig('MS_VAPID_PRIVATE_KEY', 'vapid_private_key', $localConfig, '');

if ($db_name === '' || $db_user === '') {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error'   => 'Credenciais do banco MySQL não configuradas. Copie app/config.example.php para app/config.php ou defina as variáveis de ambiente MS_DB_*.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

function getDbConnection($host, $name, $user, $pass, $charset) {
    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];
    try {
        $dsn = "mysql:host={$host};dbname={$name};charset={$charset}";
        return new PDO($dsn, $user, $pass, $options);
    } catch (Exception $e) {
        if ($host === 'localhost') {
            $dsn = "mysql:host=127.0.0.1;port=3306;dbname={$name};charset={$charset}";
            return new PDO($dsn, $user, $pass, $options);
        }
        throw $e;
    }
}

try {
    $pdo = getDbConnection($db_host, $db_name, $db_user, $db_pass, $charset);

    // 1. Auto-criação da tabela principal de Agendamentos de Serviços
    $pdo->exec("
    CREATE TABLE IF NOT EXISTS ms_appointments (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        client_name VARCHAR(180) NOT NULL,
        contact_name VARCHAR(150) DEFAULT '',
        phone VARCHAR(40) DEFAULT '',
        region_df VARCHAR(120) DEFAULT '',
        address VARCHAR(255) DEFAULT '',
        service_type VARCHAR(120) NOT NULL,
        date_key VARCHAR(10) NOT NULL,
        time_slot VARCHAR(10) NOT NULL,
        duration_min INT NOT NULL DEFAULT 60,
        technician VARCHAR(120) DEFAULT 'Equipe Técnica MS',
        price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        priority VARCHAR(20) NOT NULL DEFAULT 'normal',
        status VARCHAR(30) NOT NULL DEFAULT 'scheduled',
        notes TEXT,
        payload_json LONGTEXT NOT NULL,
        updated_at_ms BIGINT NOT NULL DEFAULT 0,
        is_deleted TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_date_status (date_key, status, is_deleted),
        INDEX idx_region (region_df),
        INDEX idx_updated_ms (updated_at_ms)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");

    // 2. Auto-criação da tabela de Configurações e Catálogo do Dono (Admin)
    $pdo->exec("
    CREATE TABLE IF NOT EXISTS ms_app_settings (
        setting_key VARCHAR(64) NOT NULL PRIMARY KEY,
        setting_json LONGTEXT NOT NULL,
        updated_at_ms BIGINT NOT NULL DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");

    // 3. Auto-criação da tabela de Inscrições Web Push (Notificações Nativas no Celular do Dono)
    $pdo->exec("
    CREATE TABLE IF NOT EXISTS ms_push_subscriptions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_key VARCHAR(30) NOT NULL DEFAULT 'admin',
        endpoint TEXT NOT NULL,
        p256dh VARCHAR(255) NOT NULL,
        auth VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_user (user_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");

    // 4. Auto-criação da tabela de Orçamentos e Propostas Comerciais (ms_quotes)
    $pdo->exec("
    CREATE TABLE IF NOT EXISTS ms_quotes (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        code VARCHAR(40) NOT NULL DEFAULT '',
        appointment_id VARCHAR(64) DEFAULT '',
        client_name VARCHAR(180) NOT NULL,
        contact_name VARCHAR(150) DEFAULT '',
        phone VARCHAR(40) DEFAULT '',
        region_df VARCHAR(120) DEFAULT '',
        address VARCHAR(255) DEFAULT '',
        service_type VARCHAR(120) NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'draft',
        subtotal DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        discount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        total_value DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        monthly_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        valid_until VARCHAR(10) DEFAULT '',
        payload_json LONGTEXT NOT NULL,
        updated_at_ms BIGINT NOT NULL DEFAULT 0,
        is_deleted TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_quote_status (status, is_deleted),
        INDEX idx_quote_updated (updated_at_ms)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");

    // 5. Auto-criação da tabela Financeira / Faturamento (ms_transactions)
    $pdo->exec("
    CREATE TABLE IF NOT EXISTS ms_transactions (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        kind VARCHAR(20) NOT NULL DEFAULT 'income',
        category VARCHAR(120) NOT NULL DEFAULT 'Serviço',
        title VARCHAR(200) NOT NULL,
        client_name VARCHAR(180) DEFAULT '',
        phone VARCHAR(40) DEFAULT '',
        region_df VARCHAR(120) DEFAULT '',
        appointment_id VARCHAR(64) DEFAULT '',
        quote_id VARCHAR(64) DEFAULT '',
        amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        payment_method VARCHAR(30) NOT NULL DEFAULT 'pix',
        status VARCHAR(30) NOT NULL DEFAULT 'paid',
        due_date VARCHAR(10) DEFAULT '',
        paid_date VARCHAR(10) DEFAULT '',
        notes TEXT,
        payload_json LONGTEXT NOT NULL,
        updated_at_ms BIGINT NOT NULL DEFAULT 0,
        is_deleted TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_tx_kind_status (kind, status, is_deleted),
        INDEX idx_tx_due (due_date),
        INDEX idx_tx_updated (updated_at_ms)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");

    // 6. Auto-criação da tabela de Clientes, Leads WhatsApp, Follow-up & Manutenção (ms_clients)
    $pdo->exec("
    CREATE TABLE IF NOT EXISTS ms_clients (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        name VARCHAR(180) NOT NULL,
        contact_name VARCHAR(150) DEFAULT '',
        phone VARCHAR(40) DEFAULT '',
        profile_type VARCHAR(40) NOT NULL DEFAULT 'condominio',
        region_df VARCHAR(120) DEFAULT '',
        address VARCHAR(255) DEFAULT '',
        source VARCHAR(60) NOT NULL DEFAULT 'whatsapp',
        service_interest VARCHAR(140) DEFAULT '',
        stage VARCHAR(40) NOT NULL DEFAULT 'new',
        temperature VARCHAR(20) NOT NULL DEFAULT 'warm',
        estimated_value DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        last_contact_date VARCHAR(10) DEFAULT '',
        next_followup_date VARCHAR(10) DEFAULT '',
        maintenance_cycle_days INT NOT NULL DEFAULT 90,
        next_maintenance_date VARCHAR(10) DEFAULT '',
        installed_equipment VARCHAR(255) DEFAULT '',
        notes TEXT,
        payload_json LONGTEXT NOT NULL,
        updated_at_ms BIGINT NOT NULL DEFAULT 0,
        is_deleted TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_client_stage (stage, temperature, is_deleted),
        INDEX idx_client_followup (next_followup_date),
        INDEX idx_client_maint (next_maintenance_date),
        INDEX idx_client_updated (updated_at_ms)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");

} catch (Exception $e) {
    error_log('[MS Soluções API] Erro de conexão MySQL: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error'   => 'Falha na conexão com o banco de dados MySQL. Verifique as credenciais em app/config.php ou variáveis de ambiente.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

function base64url_encode($data) {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64url_decode($data) {
    return base64_decode(strtr($data, '-_', '+/') . str_repeat('=', (4 - strlen($data) % 4) % 4));
}

// ============================================================================
// AUTENTICAÇÃO SERVER-SIDE (password_hash + Token HMAC-SHA256)
// ============================================================================
function loadAdminAuthRecord($pdo, $configAdminPasswordHash, $configAuthSecret) {
    $stmt = $pdo->prepare("SELECT setting_json FROM ms_app_settings WHERE setting_key = 'ADMIN_AUTH' LIMIT 1");
    $stmt->execute();
    $row = $stmt->fetch();
    $record = ($row && !empty($row['setting_json'])) ? (json_decode($row['setting_json'], true) ?: []) : [];

    $dirty = false;
    if (empty($record['authSecret'])) {
        $record['authSecret'] = $configAuthSecret !== '' ? $configAuthSecret : bin2hex(random_bytes(32));
        $dirty = true;
    }
    if (empty($record['passwordHash']) && $configAdminPasswordHash !== '') {
        $record['passwordHash'] = $configAdminPasswordHash;
        $dirty = true;
    }

    if ($dirty) {
        saveAdminAuthRecord($pdo, $record);
    }

    return $record;
}

function saveAdminAuthRecord($pdo, $record) {
    $nowMs = (int)(microtime(true) * 1000);
    $record['updatedAt'] = $nowMs;
    $json = json_encode($record, JSON_UNESCAPED_UNICODE);
    $stmt = $pdo->prepare("
        INSERT INTO ms_app_settings (setting_key, setting_json, updated_at_ms)
        VALUES ('ADMIN_AUTH', ?, ?)
        ON DUPLICATE KEY UPDATE
            setting_json = VALUES(setting_json),
            updated_at_ms = VALUES(updated_at_ms)
    ");
    $stmt->execute([$json, $nowMs]);
}

function issueAuthToken($authSecret, $ttlSeconds = 2592000) {
    $payload = [
        'role'  => 'admin',
        'scope' => 'admin_full',
        'iat'   => time(),
        'exp'   => time() + $ttlSeconds,
        'jti'   => bin2hex(random_bytes(8))
    ];
    $encoded = base64url_encode(json_encode($payload));
    $sig = base64url_encode(hash_hmac('sha256', $encoded, $authSecret, true));
    return $encoded . '.' . $sig;
}

function issuePreAuthToken($authSecret, $ttlSeconds = 300) {
    $payload = [
        'role'  => 'admin_preauth',
        'scope' => '2fa_pending',
        'iat'   => time(),
        'exp'   => time() + $ttlSeconds,
        'jti'   => bin2hex(random_bytes(8))
    ];
    $encoded = base64url_encode(json_encode($payload));
    $sig = base64url_encode(hash_hmac('sha256', $encoded, $authSecret, true));
    return $encoded . '.' . $sig;
}

function verifyPreAuthToken($token, $authSecret) {
    if ($token === '' || $authSecret === '' || strpos($token, '.') === false) {
        return false;
    }
    $parts = explode('.', $token, 2);
    if (count($parts) !== 2) return false;
    [$encoded, $sig] = $parts;

    $expectedSig = base64url_encode(hash_hmac('sha256', $encoded, $authSecret, true));
    if (!hash_equals($expectedSig, $sig)) {
        return false;
    }

    $payload = json_decode(base64url_decode($encoded), true);
    if (!is_array($payload) || ($payload['scope'] ?? '') !== '2fa_pending') {
        return false;
    }
    if (empty($payload['exp']) || time() > (int)$payload['exp']) {
        return false;
    }
    return true;
}

// ============================================================================
// MOTOR 2FA TOTP RFC 6238 (PHP PURO — SEM COMPOSER) + BACKUP CODES
// ============================================================================
function base32Encode($bytes) {
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $bits = '';
    $len = strlen($bytes);
    for ($i = 0; $i < $len; $i++) {
        $bits .= str_pad(decbin(ord($bytes[$i])), 8, '0', STR_PAD_LEFT);
    }
    $out = '';
    $bitLen = strlen($bits);
    for ($i = 0; $i < $bitLen; $i += 5) {
        $chunk = substr($bits, $i, 5);
        if (strlen($chunk) < 5) {
            $chunk = str_pad($chunk, 5, '0', STR_PAD_RIGHT);
        }
        $out .= $alphabet[bindec($chunk)];
    }
    return $out;
}

function base32Decode($b32) {
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $clean = strtoupper(preg_replace('/[^A-Z2-7]/', '', (string)$b32));
    $bits = '';
    $len = strlen($clean);
    for ($i = 0; $i < $len; $i++) {
        $pos = strpos($alphabet, $clean[$i]);
        if ($pos === false) continue;
        $bits .= str_pad(decbin($pos), 5, '0', STR_PAD_LEFT);
    }
    $out = '';
    $bitLen = strlen($bits);
    for ($i = 0; $i + 8 <= $bitLen; $i += 8) {
        $out .= chr(bindec(substr($bits, $i, 8)));
    }
    return $out;
}

function generateTotpSecret($byteLength = 20) {
    return base32Encode(random_bytes($byteLength));
}

function computeTotpCode($secret, $timeSlice = null) {
    if ($timeSlice === null) {
        $timeSlice = (int)floor(time() / 30);
    }
    $key = base32Decode($secret);
    if ($key === '') return '';
    $high = ($timeSlice >> 32) & 0xFFFFFFFF;
    $low = $timeSlice & 0xFFFFFFFF;
    $timeBytes = pack('N2', $high, $low);
    $hmac = hash_hmac('sha1', $timeBytes, $key, true);
    $offset = ord($hmac[19]) & 0x0F;
    $binary = ((ord($hmac[$offset]) & 0x7F) << 24)
        | ((ord($hmac[$offset + 1]) & 0xFF) << 16)
        | ((ord($hmac[$offset + 2]) & 0xFF) << 8)
        | (ord($hmac[$offset + 3]) & 0xFF);
    return str_pad((string)($binary % 1000000), 6, '0', STR_PAD_LEFT);
}

function verifyTotpCode($secret, $code, $window = 1, $lastUsedSlice = null) {
    $cleanCode = preg_replace('/\D/', '', (string)$code);
    if (strlen($cleanCode) !== 6 || $secret === '') {
        return ['valid' => false, 'slice' => null];
    }
    $currentSlice = (int)floor(time() / 30);
    for ($offset = -$window; $offset <= $window; $offset++) {
        $slice = $currentSlice + $offset;
        if ($lastUsedSlice !== null && $slice <= (int)$lastUsedSlice) {
            continue;
        }
        $expected = computeTotpCode($secret, $slice);
        if ($expected !== '' && hash_equals($expected, $cleanCode)) {
            return ['valid' => true, 'slice' => $slice];
        }
    }
    return ['valid' => false, 'slice' => null];
}

function generateBackupCodes($count = 8) {
    $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $maxIdx = strlen($chars) - 1;
    $plainCodes = [];
    $hashes = [];
    for ($i = 0; $i < $count; $i++) {
        $part1 = '';
        $part2 = '';
        for ($j = 0; $j < 4; $j++) {
            $part1 .= $chars[random_int(0, $maxIdx)];
            $part2 .= $chars[random_int(0, $maxIdx)];
        }
        $code = $part1 . '-' . $part2;
        $plainCodes[] = $code;
        $hashes[] = password_hash($code, PASSWORD_DEFAULT);
    }
    return ['plain' => $plainCodes, 'hashes' => $hashes];
}

function consumeBackupCode(&$authRecord, $enteredCode) {
    $normalized = strtoupper(preg_replace('/[^A-Z0-9]/i', '', (string)$enteredCode));
    if (strlen($normalized) !== 8) return false;
    $formatted = substr($normalized, 0, 4) . '-' . substr($normalized, 4, 4);
    $hashes = isset($authRecord['backupCodeHashes']) && is_array($authRecord['backupCodeHashes'])
        ? $authRecord['backupCodeHashes']
        : [];
    foreach ($hashes as $idx => $hash) {
        if (is_string($hash) && password_verify($formatted, $hash)) {
            array_splice($hashes, $idx, 1);
            $authRecord['backupCodeHashes'] = array_values($hashes);
            return true;
        }
    }
    return false;
}

function extractRequestToken() {
    if (!empty($_SERVER['HTTP_X_ADMIN_TOKEN'])) {
        return trim((string)$_SERVER['HTTP_X_ADMIN_TOKEN']);
    }
    $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    if (empty($authHeader) && function_exists('getallheaders')) {
        $headers = getallheaders();
        foreach ($headers as $k => $v) {
            if (strtolower($k) === 'authorization') {
                $authHeader = $v;
                break;
            }
            if (strtolower($k) === 'x-admin-token') {
                return trim((string)$v);
            }
        }
    }
    if (preg_match('/Bearer\s+(.+)/i', (string)$authHeader, $matches)) {
        return trim($matches[1]);
    }
    return '';
}

function verifyAuthToken($token, $authSecret) {
    if ($token === '' || $authSecret === '' || strpos($token, '.') === false) {
        return false;
    }
    $parts = explode('.', $token, 2);
    if (count($parts) !== 2) return false;
    [$encoded, $sig] = $parts;

    $expectedSig = base64url_encode(hash_hmac('sha256', $encoded, $authSecret, true));
    if (!hash_equals($expectedSig, $sig)) {
        return false;
    }

    $payload = json_decode(base64url_decode($encoded), true);
    if (!is_array($payload) || ($payload['role'] ?? '') !== 'admin' || (($payload['scope'] ?? 'admin_full') !== 'admin_full')) {
        return false;
    }
    if (empty($payload['exp']) || time() > (int)$payload['exp']) {
        return false;
    }
    return true;
}

function requireAdminAuth($authRecord) {
    $token = extractRequestToken();
    if (empty($authRecord['passwordHash']) || !verifyAuthToken($token, $authRecord['authSecret'] ?? '')) {
        http_response_code(401);
        echo json_encode([
            'success' => false,
            'error'   => 'Autenticação de administrador obrigatória ou sessão expirada.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

function sanitizeSettingsPayload($settings) {
    if (!is_array($settings)) return null;
    unset(
        $settings['adminPassword'],
        $settings['adminPasswordHash'],
        $settings['authSecret'],
        $settings['totpSecret'],
        $settings['pendingTotpSecret'],
        $settings['backupCodeHashes'],
        $settings['failed2faAttempts'],
        $settings['lockedUntil']
    );
    return $settings;
}

function derToRawSig($der) {
    if (strlen($der) < 6) return str_repeat("\x00", 64);
    $offset = 3;
    $rLen = ord($der[$offset]);
    $offset++;
    $r = substr($der, $offset, $rLen);
    $offset += $rLen + 1;
    $sLen = ord($der[$offset]);
    $offset++;
    $s = substr($der, $offset, $sLen);

    $r = ltrim($r, "\x00");
    $s = ltrim($s, "\x00");
    $r = str_pad($r, 32, "\x00", STR_PAD_LEFT);
    $s = str_pad($s, 32, "\x00", STR_PAD_LEFT);
    return $r . $s;
}

function hkdf_expand($prk, $info, $length) {
    $t = '';
    $okm = '';
    for ($i = 1; strlen($okm) < $length; $i++) {
        $t = hash_hmac('sha256', $t . $info . chr($i), $prk, true);
        $okm .= $t;
    }
    return substr($okm, 0, $length);
}

function sendWebPush($endpoint, $userPublicKey, $userAuthToken, $payloadJson, $vapidPublicKey, $vapidPrivateKey) {
    try {
        if ($vapidPublicKey === '' || $vapidPrivateKey === '') {
            return false;
        }
        $clientPublicKeyBin = base64url_decode($userPublicKey);
        $clientAuthBin = base64url_decode($userAuthToken);
        if (strlen($clientPublicKeyBin) !== 65 || strlen($clientAuthBin) !== 16) {
            return false;
        }

        $localKey = openssl_pkey_new([
            'curve_name' => 'prime256v1',
            'private_key_type' => OPENSSL_KEYTYPE_EC
        ]);
        if (!$localKey) return false;

        $localKeyDetails = openssl_pkey_get_details($localKey);
        $localPublicKeyBin = "\x04" . $localKeyDetails['ec']['x'] . $localKeyDetails['ec']['y'];

        $clientSpki = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $clientPublicKeyBin;
        $clientPem = "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($clientSpki), 64, "\n") . "-----END PUBLIC KEY-----\n";
        $clientPubKeyResource = openssl_pkey_get_public($clientPem);
        if (!$clientPubKeyResource) return false;

        $sharedSecret = openssl_pkey_derive($clientPubKeyResource, $localKey);
        if (!$sharedSecret) return false;

        $salt = random_bytes(16);
        $context = "WebPush: info\x00" . $clientPublicKeyBin . $localPublicKeyBin;
        $prkKey = hash_hmac('sha256', $sharedSecret, $clientAuthBin, true);
        $ikm = hkdf_expand($prkKey, $context, 32);

        $prk = hash_hmac('sha256', $ikm, $salt, true);
        $cek = hkdf_expand($prk, "Content-Encoding: aes128gcm\x00", 16);
        $nonce = hkdf_expand($prk, "Content-Encoding: nonce\x00", 12);

        $plaintext = $payloadJson . "\x02";
        $tag = '';
        $ciphertext = openssl_encrypt($plaintext, 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag, '', 16);
        if ($ciphertext === false) return false;

        $body = $salt . pack('N', 4096) . chr(65) . $localPublicKeyBin . $ciphertext . $tag;

        $parsedEndpoint = parse_url($endpoint);
        if (!isset($parsedEndpoint['scheme'], $parsedEndpoint['host'])) return false;
        $audience = $parsedEndpoint['scheme'] . '://' . $parsedEndpoint['host'];
        $jwtHeader = base64url_encode(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
        $jwtClaims = base64url_encode(json_encode([
            'aud' => $audience,
            'exp' => time() + 86400,
            'sub' => 'mailto:contato@mssolucoesseguranca.com.br'
        ]));
        $jwtData = $jwtHeader . '.' . $jwtClaims;

        $vapidPrivBin = base64url_decode($vapidPrivateKey);
        $vapidPubBin = base64url_decode($vapidPublicKey);
        $sec1Der = hex2bin('30770201010420') . $vapidPrivBin . hex2bin('a00a06082a8648ce3d030107a144034200') . $vapidPubBin;
        $vapidPem = "-----BEGIN EC PRIVATE KEY-----\n" . chunk_split(base64_encode($sec1Der), 64, "\n") . "-----END EC PRIVATE KEY-----\n";
        $vapidPrivResource = openssl_pkey_get_private($vapidPem);
        if (!$vapidPrivResource) return false;

        $derSig = '';
        openssl_sign($jwtData, $derSig, $vapidPrivResource, OPENSSL_ALGO_SHA256);
        $rawSig = derToRawSig($derSig);
        $jwt = $jwtData . '.' . base64url_encode($rawSig);

        $ch = curl_init($endpoint);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 8,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/octet-stream',
                'Content-Encoding: aes128gcm',
                'Content-Length: ' . strlen($body),
                'TTL: 86400',
                'Urgency: high',
                'Authorization: vapid t=' . $jwt . ', k=' . $vapidPublicKey
            ]
        ]);
        curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode === 404 || $httpCode === 410) {
            return 'gone';
        }
        return ($httpCode >= 200 && $httpCode < 300);
    } catch (Exception $e) {
        return false;
    }
}

function dispatchWebPushToAdmin($pdo, $payloadData, $vapidPub, $vapidPriv) {
    try {
        if ($vapidPub === '' || $vapidPriv === '') return 0;
        $stmt = $pdo->prepare("SELECT id, endpoint, p256dh, auth FROM ms_push_subscriptions WHERE user_key = 'admin'");
        $stmt->execute();
        $subs = $stmt->fetchAll();

        $sent = 0;
        $payloadJson = json_encode($payloadData, JSON_UNESCAPED_UNICODE);

        foreach ($subs as $sub) {
            $ok = sendWebPush($sub['endpoint'], $sub['p256dh'], $sub['auth'], $payloadJson, $vapidPub, $vapidPriv);
            if ($ok === true) {
                $sent++;
            } else if ($ok === 'gone') {
                $del = $pdo->prepare("DELETE FROM ms_push_subscriptions WHERE id = ?");
                $del->execute([$sub['id']]);
            }
        }
        return $sent;
    } catch (Exception $e) {
        return 0;
    }
}

function persistAppointmentRow($pdo, $apt, $nowMs) {
    if (empty($apt['id'])) return;
    $id = (string)$apt['id'];
    $updatedAtMs = isset($apt['updatedAt']) ? (int)$apt['updatedAt'] : $nowMs;

    // Verifica se já existe versão mais nova no banco
    $chk = $pdo->prepare("SELECT updated_at_ms, is_deleted FROM ms_appointments WHERE id = ? LIMIT 1");
    $chk->execute([$id]);
    $existing = $chk->fetch();

    if ($existing && (int)$existing['updated_at_ms'] > $updatedAtMs) {
        return; // Mantém a versão mais recente já salva no servidor
    }

    $clientName  = trim((string)($apt['clientName'] ?? 'Cliente MS Soluções'));
    $contactName = trim((string)($apt['contactName'] ?? ''));
    $phone       = trim((string)($apt['phone'] ?? ''));
    $regionDf    = trim((string)($apt['regionDf'] ?? 'Plano Piloto'));
    $address     = trim((string)($apt['address'] ?? ''));
    $serviceType = trim((string)($apt['serviceType'] ?? 'Visita Técnica / Diagnóstico'));
    $dateKey     = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($apt['dateKey'] ?? '')) ? $apt['dateKey'] : date('Y-m-d');
    $timeSlot    = preg_match('/^\d{2}:\d{2}$/', (string)($apt['timeSlot'] ?? '')) ? $apt['timeSlot'] : '09:00';
    $durationMin = max(15, (int)($apt['durationMin'] ?? 60));
    $technician  = trim((string)($apt['technician'] ?? 'Equipe Técnica MS'));
    $price       = (float)($apt['price'] ?? 0);
    $priority    = in_array(($apt['priority'] ?? 'normal'), ['normal', 'alta', 'urgente']) ? $apt['priority'] : 'normal';
    $status      = in_array(($apt['status'] ?? 'scheduled'), ['scheduled', 'in_progress', 'completed', 'cancelled']) ? $apt['status'] : 'scheduled';
    $notes       = (string)($apt['notes'] ?? '');
    $isDeleted   = !empty($apt['isDeleted']) ? 1 : 0;

    $apt['updatedAt'] = $updatedAtMs;
    $payloadJson = json_encode($apt, JSON_UNESCAPED_UNICODE);

    $stmt = $pdo->prepare("
        INSERT INTO ms_appointments (
            id, client_name, contact_name, phone, region_df, address,
            service_type, date_key, time_slot, duration_min, technician,
            price, priority, status, notes, payload_json, updated_at_ms, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            client_name   = VALUES(client_name),
            contact_name  = VALUES(contact_name),
            phone         = VALUES(phone),
            region_df     = VALUES(region_df),
            address       = VALUES(address),
            service_type  = VALUES(service_type),
            date_key      = VALUES(date_key),
            time_slot     = VALUES(time_slot),
            duration_min  = VALUES(duration_min),
            technician    = VALUES(technician),
            price         = VALUES(price),
            priority      = VALUES(priority),
            status        = VALUES(status),
            notes         = VALUES(notes),
            payload_json  = VALUES(payload_json),
            updated_at_ms = VALUES(updated_at_ms),
            is_deleted    = VALUES(is_deleted)
    ");

    $stmt->execute([
        $id, $clientName, $contactName, $phone, $regionDf, $address,
        $serviceType, $dateKey, $timeSlot, $durationMin, $technician,
        $price, $priority, $status, $notes, $payloadJson, $updatedAtMs, $isDeleted
    ]);
}

function persistQuoteRow($pdo, $quote, $nowMs) {
    if (empty($quote['id'])) return;
    $id = (string)$quote['id'];
    $updatedAtMs = isset($quote['updatedAt']) ? (int)$quote['updatedAt'] : $nowMs;

    $chk = $pdo->prepare("SELECT updated_at_ms FROM ms_quotes WHERE id = ? LIMIT 1");
    $chk->execute([$id]);
    $existing = $chk->fetch();

    if ($existing && (int)$existing['updated_at_ms'] > $updatedAtMs) {
        return;
    }

    $code          = trim((string)($quote['code'] ?? 'PROP-2026'));
    $appointmentId = trim((string)($quote['appointmentId'] ?? ''));
    $clientName    = trim((string)($quote['clientName'] ?? 'Cliente MS Soluções'));
    $contactName   = trim((string)($quote['contactName'] ?? ''));
    $phone         = trim((string)($quote['phone'] ?? ''));
    $regionDf      = trim((string)($quote['regionDf'] ?? 'Brasília - DF'));
    $address       = trim((string)($quote['address'] ?? ''));
    $serviceType   = trim((string)($quote['serviceType'] ?? 'Projeto de Segurança'));
    $status        = in_array(($quote['status'] ?? 'draft'), ['draft', 'sent', 'approved', 'rejected']) ? $quote['status'] : 'draft';
    $subtotal      = (float)($quote['subtotal'] ?? 0);
    $discount      = (float)($quote['discount'] ?? 0);
    $totalValue    = (float)($quote['totalValue'] ?? 0);
    $monthlyFee    = (float)($quote['monthlyFee'] ?? 0);
    $validUntil    = trim((string)($quote['validUntilKey'] ?? ''));
    $isDeleted     = !empty($quote['isDeleted']) ? 1 : 0;

    $quote['updatedAt'] = $updatedAtMs;
    $payloadJson = json_encode($quote, JSON_UNESCAPED_UNICODE);

    $stmt = $pdo->prepare("
        INSERT INTO ms_quotes (
            id, code, appointment_id, client_name, contact_name, phone, region_df, address,
            service_type, status, subtotal, discount, total_value, monthly_fee, valid_until,
            payload_json, updated_at_ms, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            code           = VALUES(code),
            appointment_id = VALUES(appointment_id),
            client_name    = VALUES(client_name),
            contact_name   = VALUES(contact_name),
            phone          = VALUES(phone),
            region_df      = VALUES(region_df),
            address        = VALUES(address),
            service_type   = VALUES(service_type),
            status         = VALUES(status),
            subtotal       = VALUES(subtotal),
            discount       = VALUES(discount),
            total_value    = VALUES(total_value),
            monthly_fee    = VALUES(monthly_fee),
            valid_until    = VALUES(valid_until),
            payload_json   = VALUES(payload_json),
            updated_at_ms  = VALUES(updated_at_ms),
            is_deleted     = VALUES(is_deleted)
    ");

    $stmt->execute([
        $id, $code, $appointmentId, $clientName, $contactName, $phone, $regionDf, $address,
        $serviceType, $status, $subtotal, $discount, $totalValue, $monthlyFee, $validUntil,
        $payloadJson, $updatedAtMs, $isDeleted
    ]);
}

function persistTransactionRow($pdo, $tx, $nowMs) {
    if (empty($tx['id'])) return;
    $id = (string)$tx['id'];
    $updatedAtMs = isset($tx['updatedAt']) ? (int)$tx['updatedAt'] : $nowMs;

    $chk = $pdo->prepare("SELECT updated_at_ms FROM ms_transactions WHERE id = ? LIMIT 1");
    $chk->execute([$id]);
    $existing = $chk->fetch();

    if ($existing && (int)$existing['updated_at_ms'] > $updatedAtMs) {
        return;
    }

    $kind          = in_array(($tx['kind'] ?? 'income'), ['income', 'expense']) ? $tx['kind'] : 'income';
    $category      = trim((string)($tx['category'] ?? 'Serviço'));
    $title         = trim((string)($tx['title'] ?? 'Lançamento MS Soluções'));
    $clientName    = trim((string)($tx['clientName'] ?? ''));
    $phone         = trim((string)($tx['phone'] ?? ''));
    $regionDf      = trim((string)($tx['regionDf'] ?? 'Brasília - DF'));
    $appointmentId = trim((string)($tx['appointmentId'] ?? ''));
    $quoteId       = trim((string)($tx['quoteId'] ?? ''));
    $amount        = (float)($tx['amount'] ?? 0);
    $paymentMethod = in_array(($tx['paymentMethod'] ?? 'pix'), ['pix', 'card', 'boleto', 'transfer', 'cash']) ? $tx['paymentMethod'] : 'pix';
    $status        = in_array(($tx['status'] ?? 'paid'), ['paid', 'pending']) ? $tx['status'] : 'paid';
    $dueDate       = trim((string)($tx['dueDate'] ?? date('Y-m-d')));
    $paidDate      = trim((string)($tx['paidDate'] ?? ''));
    $notes         = trim((string)($tx['notes'] ?? ''));
    $isDeleted     = !empty($tx['isDeleted']) ? 1 : 0;

    $tx['updatedAt'] = $updatedAtMs;
    $payloadJson = json_encode($tx, JSON_UNESCAPED_UNICODE);

    $stmt = $pdo->prepare("
        INSERT INTO ms_transactions (
            id, kind, category, title, client_name, phone, region_df,
            appointment_id, quote_id, amount, payment_method, status,
            due_date, paid_date, notes, payload_json, updated_at_ms, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            kind           = VALUES(kind),
            category       = VALUES(category),
            title          = VALUES(title),
            client_name    = VALUES(client_name),
            phone          = VALUES(phone),
            region_df      = VALUES(region_df),
            appointment_id = VALUES(appointment_id),
            quote_id       = VALUES(quote_id),
            amount         = VALUES(amount),
            payment_method = VALUES(payment_method),
            status         = VALUES(status),
            due_date       = VALUES(due_date),
            paid_date      = VALUES(paid_date),
            notes          = VALUES(notes),
            payload_json   = VALUES(payload_json),
            updated_at_ms  = VALUES(updated_at_ms),
            is_deleted     = VALUES(is_deleted)
    ");

    $stmt->execute([
        $id, $kind, $category, $title, $clientName, $phone, $regionDf,
        $appointmentId, $quoteId, $amount, $paymentMethod, $status,
        $dueDate, $paidDate, $notes, $payloadJson, $updatedAtMs, $isDeleted
    ]);
}

function persistClientRow($pdo, $client, $nowMs) {
    if (empty($client['id'])) return;
    $id = (string)$client['id'];
    $updatedAtMs = isset($client['updatedAt']) ? (int)$client['updatedAt'] : $nowMs;

    $chk = $pdo->prepare("SELECT updated_at_ms FROM ms_clients WHERE id = ? LIMIT 1");
    $chk->execute([$id]);
    $existing = $chk->fetch();

    if ($existing && (int)$existing['updated_at_ms'] > $updatedAtMs) {
        return;
    }

    $name               = trim((string)($client['name'] ?? 'Cliente MS Soluções'));
    $contactName        = trim((string)($client['contactName'] ?? ''));
    $phone              = trim((string)($client['phone'] ?? ''));
    $profileType        = in_array(($client['profileType'] ?? 'condominio'), ['condominio', 'empresa', 'residencia']) ? $client['profileType'] : 'condominio';
    $regionDf           = trim((string)($client['regionDf'] ?? 'Asa Sul'));
    $address            = trim((string)($client['address'] ?? ''));
    $source             = trim((string)($client['source'] ?? 'whatsapp'));
    $serviceInterest    = trim((string)($client['serviceInterest'] ?? ''));
    $stage              = in_array(($client['stage'] ?? 'new'), ['new', 'qualifying', 'proposal', 'negotiation', 'active', 'maintenance', 'lost']) ? $client['stage'] : 'new';
    $temperature        = in_array(($client['temperature'] ?? 'warm'), ['hot', 'warm', 'cold']) ? $client['temperature'] : 'warm';
    $estimatedValue     = (float)($client['estimatedValue'] ?? 0);
    $lastContactDate    = trim((string)($client['lastContactDate'] ?? ''));
    $nextFollowUpDate   = trim((string)($client['nextFollowUpDate'] ?? ''));
    $maintCycleDays     = max(30, (int)($client['maintenanceCycleDays'] ?? 90));
    $nextMaintDate      = trim((string)($client['nextMaintenanceDate'] ?? ''));
    $installedEquipment = trim((string)($client['installedEquipment'] ?? ''));
    $notes              = trim((string)($client['notes'] ?? ''));
    $isDeleted          = !empty($client['isDeleted']) ? 1 : 0;

    $client['updatedAt'] = $updatedAtMs;
    $payloadJson = json_encode($client, JSON_UNESCAPED_UNICODE);

    $stmt = $pdo->prepare("
        INSERT INTO ms_clients (
            id, name, contact_name, phone, profile_type, region_df, address,
            source, service_interest, stage, temperature, estimated_value,
            last_contact_date, next_followup_date, maintenance_cycle_days, next_maintenance_date,
            installed_equipment, notes, payload_json, updated_at_ms, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            name                   = VALUES(name),
            contact_name           = VALUES(contact_name),
            phone                  = VALUES(phone),
            profile_type           = VALUES(profile_type),
            region_df              = VALUES(region_df),
            address                = VALUES(address),
            source                 = VALUES(source),
            service_interest       = VALUES(service_interest),
            stage                  = VALUES(stage),
            temperature            = VALUES(temperature),
            estimated_value        = VALUES(estimated_value),
            last_contact_date      = VALUES(last_contact_date),
            next_followup_date     = VALUES(next_followup_date),
            maintenance_cycle_days = VALUES(maintenance_cycle_days),
            next_maintenance_date  = VALUES(next_maintenance_date),
            installed_equipment    = VALUES(installed_equipment),
            notes                  = VALUES(notes),
            payload_json           = VALUES(payload_json),
            updated_at_ms          = VALUES(updated_at_ms),
            is_deleted             = VALUES(is_deleted)
    ");

    $stmt->execute([
        $id, $name, $contactName, $phone, $profileType, $regionDf, $address,
        $source, $serviceInterest, $stage, $temperature, $estimatedValue,
        $lastContactDate, $nextFollowUpDate, $maintCycleDays, $nextMaintDate,
        $installedEquipment, $notes, $payloadJson, $updatedAtMs, $isDeleted
    ]);
}

function loadFullDatabaseState($pdo) {
    $stmt = $pdo->query("
        SELECT id, payload_json, updated_at_ms, is_deleted
        FROM ms_appointments
        ORDER BY date_key ASC, time_slot ASC
    ");
    $rows = $stmt->fetchAll();

    $appointments = [];
    $quotes = [];
    $deletedIds = [];
    $lastUpdated = 0;

    foreach ($rows as $r) {
        $u = (int)$r['updated_at_ms'];
        if ($u > $lastUpdated) $lastUpdated = $u;

        if ((int)$r['is_deleted'] === 1) {
            $deletedIds[] = $r['id'];
            continue;
        }
        $decoded = json_decode($r['payload_json'], true);
        if (is_array($decoded)) {
            $appointments[] = $decoded;
        }
    }

    // Carrega orçamentos / propostas comerciais
    $stmtQuotes = $pdo->query("
        SELECT id, payload_json, updated_at_ms, is_deleted
        FROM ms_quotes
        ORDER BY updated_at_ms DESC
    ");
    $qRows = $stmtQuotes->fetchAll();

    foreach ($qRows as $qr) {
        $qu = (int)$qr['updated_at_ms'];
        if ($qu > $lastUpdated) $lastUpdated = $qu;

        if ((int)$qr['is_deleted'] === 1) {
            $deletedIds[] = $qr['id'];
            continue;
        }
        $qDecoded = json_decode($qr['payload_json'], true);
        if (is_array($qDecoded)) {
            $quotes[] = $qDecoded;
        }
    }

    // Carrega lançamentos financeiros / faturamento (ms_transactions)
    $transactions = [];
    $stmtTx = $pdo->query("
        SELECT id, payload_json, updated_at_ms, is_deleted
        FROM ms_transactions
        ORDER BY due_date DESC, updated_at_ms DESC
    ");
    $tRows = $stmtTx->fetchAll();

    foreach ($tRows as $tr) {
        $tu = (int)$tr['updated_at_ms'];
        if ($tu > $lastUpdated) $lastUpdated = $tu;

        if ((int)$tr['is_deleted'] === 1) {
            $deletedIds[] = $tr['id'];
            continue;
        }
        $tDecoded = json_decode($tr['payload_json'], true);
        if (is_array($tDecoded)) {
            $transactions[] = $tDecoded;
        }
    }

    // Carrega base de Clientes / Leads / Follow-up & Manutenção (ms_clients)
    $clients = [];
    $stmtClients = $pdo->query("
        SELECT id, payload_json, updated_at_ms, is_deleted
        FROM ms_clients
        ORDER BY updated_at_ms DESC
    ");
    $cRows = $stmtClients->fetchAll();

    foreach ($cRows as $cr) {
        $cu = (int)$cr['updated_at_ms'];
        if ($cu > $lastUpdated) $lastUpdated = $cu;

        if ((int)$cr['is_deleted'] === 1) {
            $deletedIds[] = $cr['id'];
            continue;
        }
        $cDecoded = json_decode($cr['payload_json'], true);
        if (is_array($cDecoded)) {
            $clients[] = $cDecoded;
        }
    }

    // Carrega configurações salvas pelo Dono (sempre sanitizadas — nunca expõe senhas/hashes)
    $settings = null;
    $stmtCfg = $pdo->prepare("SELECT setting_json, updated_at_ms FROM ms_app_settings WHERE setting_key = 'ADMIN_SETTINGS' LIMIT 1");
    $stmtCfg->execute();
    $cfgRow = $stmtCfg->fetch();
    if ($cfgRow && !empty($cfgRow['setting_json'])) {
        $settings = sanitizeSettingsPayload(json_decode($cfgRow['setting_json'], true));
        if ((int)$cfgRow['updated_at_ms'] > $lastUpdated) {
            $lastUpdated = (int)$cfgRow['updated_at_ms'];
        }
    }

    return [
        'appointments' => $appointments,
        'quotes'       => $quotes,
        'transactions' => $transactions,
        'clients'      => $clients,
        'deletedIds'   => $deletedIds,
        'settings'     => $settings,
        'lastUpdated'  => $lastUpdated
    ];
}

$authRecord = loadAdminAuthRecord($pdo, $configAdminPasswordHash, $configAuthSecret);

$action = isset($_GET['action']) ? $_GET['action'] : '';
if (empty($action) && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = 'save_state';
} else if (empty($action) && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $action = 'load';
}

$today = date('Y-m-d');

// 0. Autenticação Administrativa + 2FA TOTP (auth_status, setup_admin, login, verify_2fa, 2fa_*, change_password)
if ($action === 'auth_status') {
    $configured = !empty($authRecord['passwordHash']);
    $authenticated = $configured && verifyAuthToken(extractRequestToken(), $authRecord['authSecret'] ?? '');
    $twoFactorEnabled = !empty($authRecord['twoFactorEnabled']) && !empty($authRecord['totpSecret']);
    $backupRemaining = (isset($authRecord['backupCodeHashes']) && is_array($authRecord['backupCodeHashes']))
        ? count($authRecord['backupCodeHashes'])
        : 0;
    echo json_encode([
        'success'              => true,
        'configured'           => $configured,
        'authenticated'        => $authenticated,
        'twoFactorEnabled'     => $twoFactorEnabled,
        'backupCodesRemaining' => $authenticated ? $backupRemaining : 0
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === 'setup_admin') {
    if (!empty($authRecord['passwordHash'])) {
        http_response_code(403);
        echo json_encode([
            'success' => false,
            'error'   => 'A senha do administrador já foi configurada. Faça login normalmente.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $raw = file_get_contents('php://input');
    $payload = json_decode($raw, true);
    $password = trim((string)($payload['password'] ?? ''));

    if (strlen($password) < 8) {
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'error'   => 'A senha do administrador deve ter no mínimo 8 caracteres.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $authRecord['passwordHash'] = password_hash($password, PASSWORD_DEFAULT);
    saveAdminAuthRecord($pdo, $authRecord);

    echo json_encode([
        'success' => true,
        'token'   => issueAuthToken($authRecord['authSecret']),
        'message' => 'Senha de administrador configurada com sucesso.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === 'login') {
    $raw = file_get_contents('php://input');
    $payload = json_decode($raw, true);
    $password = trim((string)($payload['password'] ?? ''));

    if (empty($authRecord['passwordHash'])) {
        http_response_code(409);
        echo json_encode([
            'success'    => false,
            'configured' => false,
            'error'      => 'Nenhuma senha cadastrada ainda. Defina sua senha no primeiro acesso.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($password === '' || !password_verify($password, $authRecord['passwordHash'])) {
        http_response_code(401);
        echo json_encode([
            'success' => false,
            'error'   => 'Senha incorreta. Verifique sua credencial de administrador.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // Se 2FA TOTP estiver ativo, exige Etapa 2 com token temporário (5 min)
    if (!empty($authRecord['twoFactorEnabled']) && !empty($authRecord['totpSecret'])) {
        echo json_encode([
            'success'      => true,
            'requires2fa'  => true,
            'preAuthToken' => issuePreAuthToken($authRecord['authSecret'], 300),
            'message'      => 'Informe o código de 6 dígitos do aplicativo autenticador.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    echo json_encode([
        'success' => true,
        'token'   => issueAuthToken($authRecord['authSecret'])
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === 'verify_2fa') {
    $raw = file_get_contents('php://input');
    $payload = json_decode($raw, true);
    $preAuthToken = trim((string)($payload['preAuthToken'] ?? ''));
    $code = trim((string)($payload['code'] ?? ''));

    if (!verifyPreAuthToken($preAuthToken, $authRecord['authSecret'] ?? '')) {
        http_response_code(401);
        echo json_encode([
            'success' => false,
            'error'   => 'Sessão da Etapa 1 expirada. Informe sua senha novamente.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $now = time();
    $lockedUntil = (int)($authRecord['lockedUntil'] ?? 0);
    if ($lockedUntil > $now) {
        $waitMin = (int)ceil(($lockedUntil - $now) / 60);
        http_response_code(429);
        echo json_encode([
            'success' => false,
            'error'   => "Muitas tentativas inválidas. Aguarde {$waitMin} min antes de tentar novamente."
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $secret = (string)($authRecord['totpSecret'] ?? '');
    $lastSlice = isset($authRecord['lastTotpSlice']) ? (int)$authRecord['lastTotpSlice'] : null;
    $totpCheck = verifyTotpCode($secret, $code, 1, $lastSlice);
    $usedBackup = false;

    if ($totpCheck['valid']) {
        $authRecord['lastTotpSlice'] = $totpCheck['slice'];
    } else if (consumeBackupCode($authRecord, $code)) {
        $usedBackup = true;
    } else {
        $fails = (int)($authRecord['failed2faAttempts'] ?? 0) + 1;
        $authRecord['failed2faAttempts'] = $fails;
        if ($fails >= 5) {
            $authRecord['lockedUntil'] = $now + 900; // 15 minutos
            $authRecord['failed2faAttempts'] = 0;
        }
        saveAdminAuthRecord($pdo, $authRecord);
        http_response_code(401);
        echo json_encode([
            'success' => false,
            'error'   => 'Código 2FA inválido ou expirado. Verifique o aplicativo autenticador ou use um código de recuperação.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $authRecord['failed2faAttempts'] = 0;
    $authRecord['lockedUntil'] = 0;
    saveAdminAuthRecord($pdo, $authRecord);

    echo json_encode([
        'success'              => true,
        'token'                => issueAuthToken($authRecord['authSecret']),
        'usedBackupCode'       => $usedBackup,
        'backupCodesRemaining' => isset($authRecord['backupCodeHashes']) ? count($authRecord['backupCodeHashes']) : 0
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === '2fa_setup_start') {
    requireAdminAuth($authRecord);
    $pendingSecret = generateTotpSecret(20);
    $authRecord['pendingTotpSecret'] = $pendingSecret;
    saveAdminAuthRecord($pdo, $authRecord);

    $issuer = 'MS Solucoes';
    $label = rawurlencode($issuer . ':Admin');
    $otpauthUri = "otpauth://totp/{$label}?secret={$pendingSecret}&issuer=" . rawurlencode($issuer) . '&algorithm=SHA1&digits=6&period=30';

    echo json_encode([
        'success'         => true,
        'secret'          => $pendingSecret,
        'formattedSecret' => trim(chunk_split($pendingSecret, 4, ' ')),
        'otpauthUri'      => $otpauthUri
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === '2fa_setup_confirm') {
    requireAdminAuth($authRecord);
    $raw = file_get_contents('php://input');
    $payload = json_decode($raw, true);
    $code = trim((string)($payload['code'] ?? ''));

    $pendingSecret = (string)($authRecord['pendingTotpSecret'] ?? '');
    if ($pendingSecret === '') {
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'error'   => 'Nenhuma configuração 2FA em andamento. Clique em Ativar 2FA novamente.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $check = verifyTotpCode($pendingSecret, $code, 1, null);
    if (!$check['valid']) {
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'error'   => 'Código de 6 dígitos incorreto. Confirme o horário do celular e tente novamente.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $codes = generateBackupCodes(8);
    $authRecord['totpSecret'] = $pendingSecret;
    unset($authRecord['pendingTotpSecret']);
    $authRecord['twoFactorEnabled'] = true;
    $authRecord['lastTotpSlice'] = $check['slice'];
    $authRecord['backupCodeHashes'] = $codes['hashes'];
    $authRecord['failed2faAttempts'] = 0;
    $authRecord['lockedUntil'] = 0;
    saveAdminAuthRecord($pdo, $authRecord);

    echo json_encode([
        'success'              => true,
        'twoFactorEnabled'     => true,
        'backupCodes'          => $codes['plain'],
        'backupCodesRemaining' => count($codes['plain']),
        'message'              => 'Verificação em Duas Etapas (2FA) ativada com sucesso!'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === '2fa_regenerate_codes') {
    requireAdminAuth($authRecord);
    if (empty($authRecord['twoFactorEnabled']) || empty($authRecord['totpSecret'])) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => '2FA não está ativo.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $raw = file_get_contents('php://input');
    $payload = json_decode($raw, true);
    $code = trim((string)($payload['code'] ?? ''));

    $check = verifyTotpCode($authRecord['totpSecret'], $code, 1, null);
    if (!$check['valid']) {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'Informe um código TOTP atual de 6 dígitos para regenerar os códigos.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $codes = generateBackupCodes(8);
    $authRecord['backupCodeHashes'] = $codes['hashes'];
    saveAdminAuthRecord($pdo, $authRecord);

    echo json_encode([
        'success'              => true,
        'backupCodes'          => $codes['plain'],
        'backupCodesRemaining' => count($codes['plain']),
        'message'              => 'Novos códigos de recuperação gerados. Os anteriores foram invalidados.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === '2fa_disable') {
    requireAdminAuth($authRecord);
    $raw = file_get_contents('php://input');
    $payload = json_decode($raw, true);
    $password = trim((string)($payload['password'] ?? ''));
    $code = trim((string)($payload['code'] ?? ''));

    if ($password === '' || !password_verify($password, $authRecord['passwordHash'] ?? '')) {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'Senha atual incorreta.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $secret = (string)($authRecord['totpSecret'] ?? '');
    $totpOk = verifyTotpCode($secret, $code, 1, null)['valid'];
    $backupOk = !$totpOk && consumeBackupCode($authRecord, $code);
    if (!$totpOk && !$backupOk) {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'Código TOTP ou código de recuperação inválido.'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $authRecord['twoFactorEnabled'] = false;
    unset($authRecord['totpSecret'], $authRecord['pendingTotpSecret'], $authRecord['backupCodeHashes'], $authRecord['lastTotpSlice']);
    $authRecord['failed2faAttempts'] = 0;
    $authRecord['lockedUntil'] = 0;
    saveAdminAuthRecord($pdo, $authRecord);

    echo json_encode([
        'success'          => true,
        'twoFactorEnabled' => false,
        'message'          => 'Verificação em Duas Etapas (2FA) desativada com segurança.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === 'change_password') {
    requireAdminAuth($authRecord);

    $raw = file_get_contents('php://input');
    $payload = json_decode($raw, true);
    $newPassword = trim((string)($payload['newPassword'] ?? ''));

    if (strlen($newPassword) < 8) {
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'error'   => 'A nova senha deve ter no mínimo 8 caracteres.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $authRecord['passwordHash'] = password_hash($newPassword, PASSWORD_DEFAULT);
    saveAdminAuthRecord($pdo, $authRecord);

    echo json_encode([
        'success' => true,
        'token'   => issueAuthToken($authRecord['authSecret']),
        'message' => 'Senha do administrador atualizada com segurança.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// 1. Ping / Diagnóstico da Conexão MySQL Hostinger
if ($action === 'ping') {
    echo json_encode([
        'success'    => true,
        'message'    => 'Banco de Dados MySQL (MS Soluções) conectado com sucesso!',
        'serverTime' => date('Y-m-d H:i:s'),
        'today'      => $today
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// 2. Obter Chave Pública VAPID para Web Push
if ($action === 'get_vapid_key') {
    if ($vapidPublicKey === '') {
        http_response_code(503);
        echo json_encode([
            'success' => false,
            'error'   => 'Chaves VAPID não configuradas no servidor.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }
    echo json_encode(['success' => true, 'publicKey' => $vapidPublicKey], JSON_UNESCAPED_UNICODE);
    exit;
}

// 3. Inscrição do Aparelho do Dono para Web Push Notifications
if ($action === 'subscribe_push') {
    requireAdminAuth($authRecord);
    try {
        $raw = file_get_contents('php://input');
        $payload = json_decode($raw, true);

        if (!$payload || empty($payload['subscription']['endpoint'])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'Dados de inscrição push inválidos.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $sub = $payload['subscription'];
        $endpoint = $sub['endpoint'];
        $p256dh = $sub['keys']['p256dh'] ?? '';
        $auth = $sub['keys']['auth'] ?? '';

        if (empty($p256dh) || empty($auth)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'Chaves criptográficas ausentes.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $del = $pdo->prepare("DELETE FROM ms_push_subscriptions WHERE endpoint = ?");
        $del->execute([$endpoint]);

        $ins = $pdo->prepare("INSERT INTO ms_push_subscriptions (user_key, endpoint, p256dh, auth) VALUES ('admin', ?, ?, ?)");
        $ins->execute([$endpoint, $p256dh, $auth]);

        echo json_encode([
            'success' => true,
            'message' => 'Celular do Administrador inscrito para Notificações Push!'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    } catch (Exception $e) {
        error_log('[MS Soluções API] subscribe_push: ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Erro interno ao registrar inscrição push.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

// 4. Teste de Notificação Push no Celular do Dono
if ($action === 'test_push') {
    requireAdminAuth($authRecord);
    try {
        $sentCount = dispatchWebPushToAdmin($pdo, [
            'title' => 'MS Soluções • Central Admin',
            'body'  => 'Notificações Push ativas! Você receberá alertas de visitas técnicas e agendamentos mesmo com a tela bloqueada.',
            'tag'   => 'ms-test-push-' . time(),
            'url'   => './'
        ], $vapidPublicKey, $vapidPrivateKey);

        echo json_encode([
            'success'   => ($sentCount > 0),
            'sentCount' => $sentCount,
            'message'   => $sentCount > 0
                ? "Alerta enviado com sucesso para {$sentCount} dispositivo(s) do Administrador!"
                : "Nenhum aparelho inscrito ainda. Toque em 'Ativar Push' no topo do painel."
        ], JSON_UNESCAPED_UNICODE);
        exit;
    } catch (Exception $e) {
        error_log('[MS Soluções API] test_push: ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Erro interno ao enviar notificação push.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

// 5. Carregar Estado Completo (load)
if ($action === 'load') {
    requireAdminAuth($authRecord);
    try {
        $dbState = loadFullDatabaseState($pdo);
        echo json_encode([
            'success'      => true,
            'today'        => $today,
            'serverTime'   => date('Y-m-d H:i:s'),
            'appointments' => $dbState['appointments'],
            'quotes'       => $dbState['quotes'],
            'transactions' => $dbState['transactions'],
            'clients'      => $dbState['clients'],
            'deletedIds'   => $dbState['deletedIds'],
            'settings'     => $dbState['settings'],
            'lastUpdated'  => $dbState['lastUpdated']
        ], JSON_UNESCAPED_UNICODE);
        exit;
    } catch (Exception $e) {
        error_log('[MS Soluções API] load: ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Erro interno ao carregar dados.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

// 5B. Snapshot Completo do Banco MySQL para Backup 360º (export_backup)
if ($action === 'export_backup') {
    requireAdminAuth($authRecord);
    try {
        $dbState = loadFullDatabaseState($pdo);
        echo json_encode([
            'success'      => true,
            'app'          => 'MS Soluções • Painel de Agendamentos',
            'version'      => '1.18.0',
            'source'       => 'mysql_server_snapshot',
            'exportedAt'   => date('c'),
            'counts'       => [
                'appointments' => count($dbState['appointments']),
                'quotes'       => count($dbState['quotes']),
                'transactions' => count($dbState['transactions']),
                'clients'      => count($dbState['clients'])
            ],
            'appointments' => $dbState['appointments'],
            'quotes'       => $dbState['quotes'],
            'transactions' => $dbState['transactions'],
            'clients'      => $dbState['clients'],
            'deletedIds'   => $dbState['deletedIds'],
            'settings'     => $dbState['settings']
        ], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        exit;
    } catch (Exception $e) {
        error_log('[MS Soluções API] export_backup: ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Erro interno ao gerar snapshot do banco MySQL.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

// 6. Salvar / Sincronizar Estado Completo (save_state)
if ($action === 'save_state') {
    requireAdminAuth($authRecord);
    try {
        $raw = file_get_contents('php://input');
        $payload = json_decode($raw, true);

        if (!$payload || !is_array($payload)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'Payload JSON inválido.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $nowMs = (int)(microtime(true) * 1000);
        $pdo->beginTransaction();

        // Processa exclusões enviadas pelo cliente (agendamentos, orçamentos, financeiro e clientes)
        if (!empty($payload['deletedIds']) && is_array($payload['deletedIds'])) {
            $delStmt = $pdo->prepare("UPDATE ms_appointments SET is_deleted = 1, updated_at_ms = ? WHERE id = ?");
            $delQuoteStmt = $pdo->prepare("UPDATE ms_quotes SET is_deleted = 1, updated_at_ms = ? WHERE id = ?");
            $delTxStmt = $pdo->prepare("UPDATE ms_transactions SET is_deleted = 1, updated_at_ms = ? WHERE id = ?");
            $delClientStmt = $pdo->prepare("UPDATE ms_clients SET is_deleted = 1, updated_at_ms = ? WHERE id = ?");
            foreach ($payload['deletedIds'] as $delId) {
                if (!empty($delId)) {
                    $delStmt->execute([$nowMs, (string)$delId]);
                    $delQuoteStmt->execute([$nowMs, (string)$delId]);
                    $delTxStmt->execute([$nowMs, (string)$delId]);
                    $delClientStmt->execute([$nowMs, (string)$delId]);
                }
            }
        }

        // Processa agendamentos enviados pelo cliente
        if (!empty($payload['appointments']) && is_array($payload['appointments'])) {
            foreach ($payload['appointments'] as $apt) {
                if (is_array($apt) && !empty($apt['id'])) {
                    persistAppointmentRow($pdo, $apt, $nowMs);
                }
            }
        }

        // Processa orçamentos enviados pelo cliente
        if (!empty($payload['quotes']) && is_array($payload['quotes'])) {
            foreach ($payload['quotes'] as $quote) {
                if (is_array($quote) && !empty($quote['id'])) {
                    persistQuoteRow($pdo, $quote, $nowMs);
                }
            }
        }

        // Processa lançamentos financeiros enviados pelo cliente
        if (!empty($payload['transactions']) && is_array($payload['transactions'])) {
            foreach ($payload['transactions'] as $tx) {
                if (is_array($tx) && !empty($tx['id'])) {
                    persistTransactionRow($pdo, $tx, $nowMs);
                }
            }
        }

        // Processa clientes / leads enviados pelo cliente
        if (!empty($payload['clients']) && is_array($payload['clients'])) {
            foreach ($payload['clients'] as $client) {
                if (is_array($client) && !empty($client['id'])) {
                    persistClientRow($pdo, $client, $nowMs);
                }
            }
        }

        // Processa configurações personalizadas do Dono (sanitizadas — credenciais ficam em ADMIN_AUTH)
        if (!empty($payload['settings']) && is_array($payload['settings'])) {
            $sanitizedSettings = sanitizeSettingsPayload($payload['settings']);
            $cfgJson = json_encode($sanitizedSettings, JSON_UNESCAPED_UNICODE);
            $stmtCfg = $pdo->prepare("
                INSERT INTO ms_app_settings (setting_key, setting_json, updated_at_ms)
                VALUES ('ADMIN_SETTINGS', ?, ?)
                ON DUPLICATE KEY UPDATE
                    setting_json = VALUES(setting_json),
                    updated_at_ms = VALUES(updated_at_ms)
            ");
            $stmtCfg->execute([$cfgJson, $nowMs]);
        }

        $pdo->commit();

        $dbState = loadFullDatabaseState($pdo);

        echo json_encode([
            'success'      => true,
            'today'        => $today,
            'appointments' => $dbState['appointments'],
            'quotes'       => $dbState['quotes'],
            'transactions' => $dbState['transactions'],
            'clients'      => $dbState['clients'],
            'deletedIds'   => $dbState['deletedIds'],
            'settings'     => $dbState['settings'],
            'lastUpdated'  => $dbState['lastUpdated']
        ], JSON_UNESCAPED_UNICODE);
        exit;
    } catch (Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('[MS Soluções API] save_state: ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Erro interno ao sincronizar dados.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

// 7. Upsert individual de Agendamento + Disparo opcional de Push
if ($action === 'upsert_appointment') {
    requireAdminAuth($authRecord);
    try {
        $raw = file_get_contents('php://input');
        $payload = json_decode($raw, true);

        if (!$payload || empty($payload['appointment']['id'])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'Dados do agendamento ausentes.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $nowMs = (int)(microtime(true) * 1000);
        $apt = $payload['appointment'];
        $apt['updatedAt'] = $nowMs;

        $pdo->beginTransaction();
        persistAppointmentRow($pdo, $apt, $nowMs);
        $pdo->commit();

        if (!empty($payload['notifyPush'])) {
            $client = $apt['clientName'] ?? 'Cliente';
            $service = $apt['serviceType'] ?? 'Serviço';
            $date = $apt['dateKey'] ?? $today;
            $time = $apt['timeSlot'] ?? '';
            dispatchWebPushToAdmin($pdo, [
                'title' => "Agendamento Confirmado • {$time}",
                'body'  => "{$client} — {$service} ({$date} às {$time})",
                'tag'   => 'apt-' . $apt['id'],
                'url'   => './'
            ], $vapidPublicKey, $vapidPrivateKey);
        }

        echo json_encode([
            'success'     => true,
            'appointment' => $apt,
            'updatedAt'   => $nowMs
        ], JSON_UNESCAPED_UNICODE);
        exit;
    } catch (Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('[MS Soluções API] upsert_appointment: ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Erro interno ao salvar agendamento.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

// 8. Exclusão individual (Soft Delete)
if ($action === 'delete_appointment') {
    requireAdminAuth($authRecord);
    try {
        $raw = file_get_contents('php://input');
        $payload = json_decode($raw, true);
        $id = $payload['id'] ?? '';

        if (empty($id)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'ID do agendamento não informado.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $nowMs = (int)(microtime(true) * 1000);
        $stmt = $pdo->prepare("UPDATE ms_appointments SET is_deleted = 1, updated_at_ms = ? WHERE id = ?");
        $stmt->execute([$nowMs, (string)$id]);

        echo json_encode(['success' => true, 'deletedId' => $id, 'updatedAt' => $nowMs], JSON_UNESCAPED_UNICODE);
        exit;
    } catch (Exception $e) {
        error_log('[MS Soluções API] delete_appointment: ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Erro interno ao excluir agendamento.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

// 9. Reset Completo Protegido
if ($action === 'reset_all_data') {
    requireAdminAuth($authRecord);
    try {
        $raw = file_get_contents('php://input');
        $payload = json_decode($raw, true);
        $confirm = $payload['confirm'] ?? ($_GET['confirm'] ?? '');

        if ($confirm !== 'CONFIRMAR_ZERAR_AGENDA') {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'error'   => 'Confirmação de segurança obrigatória (confirm=CONFIRMAR_ZERAR_AGENDA).'
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $pdo->exec("TRUNCATE TABLE ms_appointments");
        $pdo->exec("TRUNCATE TABLE ms_quotes");
        $pdo->exec("TRUNCATE TABLE ms_transactions");
        $pdo->exec("TRUNCATE TABLE ms_clients");
        echo json_encode([
            'success' => true,
            'message' => 'Todos os agendamentos foram zerados no banco MySQL com sucesso!',
            'resetAt' => date('Y-m-d H:i:s')
        ], JSON_UNESCAPED_UNICODE);
        exit;
    } catch (Exception $e) {
        error_log('[MS Soluções API] reset_all_data: ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Erro interno ao zerar dados.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

http_response_code(400);
echo json_encode(['success' => false, 'error' => 'Ação não reconhecida na API.'], JSON_UNESCAPED_UNICODE);
exit;
