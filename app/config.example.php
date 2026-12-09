<?php
/**
 * Arquivo de exemplo de configuração para produção (Hostinger).
 *
 * INSTRUÇÕES DE DEPLOY:
 * 1. Copie este arquivo para `app/config.php` no servidor (ou localmente fora do Git).
 * 2. Preencha com as credenciais reais criadas no hPanel da Hostinger.
 * 3. NUNCA versione `app/config.php` no Git (já protegido pelo .gitignore).
 *
 * Alternativamente, todas as chaves podem ser fornecidas via variáveis de ambiente:
 * MS_DB_HOST, MS_DB_NAME, MS_DB_USER, MS_DB_PASS,
 * MS_ADMIN_PASSWORD_HASH, MS_AUTH_SECRET,
 * MS_VAPID_PUBLIC_KEY, MS_VAPID_PRIVATE_KEY.
 */

return [
    // Credenciais do Banco de Dados MySQL (hPanel -> Bancos de Dados)
    'db_host' => 'localhost',
    'db_name' => 'SEU_BANCO_MYSQL',
    'db_user' => 'SEU_USUARIO_MYSQL',
    'db_pass' => 'SUA_SENHA_MYSQL_FORTE',

    // Hash seguro da senha inicial do administrador (opcional se configurada no 1º acesso pelo painel)
    // Para gerar via CLI: php -r "echo password_hash('SUA_SENHA_ADMIN_FORTE', PASSWORD_DEFAULT);"
    'admin_password_hash' => '',

    // Segredo aleatório (mín. 32 bytes hex) usado para assinar tokens de sessão HMAC-SHA256
    // Se deixado vazio, será gerado automaticamente e salvo no banco na primeira inicialização.
    'auth_secret' => '',

    // Chaves VAPID para Web Push Notifications (opcional — gere um par P-256 exclusivo para produção)
    'vapid_public_key' => '',
    'vapid_private_key' => '',
];
