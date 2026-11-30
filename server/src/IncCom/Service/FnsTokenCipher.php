<?php

namespace IncCom\Service;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/** AES-256-GCM for the FNS refresh token. Prod requires INCCOM_FNS_SECRET. */
final class FnsTokenCipher
{
    private const PREFIX = 'enc:v1:';

    public function __construct(
        #[Autowire('%env(default::INCCOM_FNS_SECRET)%')]
        private readonly ?string $secret = null,
        #[Autowire('%kernel.environment%')]
        private readonly string $environment = 'dev',
    ) {
    }

    public function encrypt(string $plaintext): string
    {
        $plaintext = trim($plaintext);
        if ('' === $plaintext) {
            return '';
        }
        if (!$this->isEnabled()) {
            if ('prod' === $this->environment) {
                throw new \RuntimeException('Token encryption secret is required in prod');
            }

            return $plaintext;
        }
        if (str_starts_with($plaintext, self::PREFIX)) {
            return $plaintext;
        }

        $iv = random_bytes(12);
        $tag = '';
        $cipher = openssl_encrypt($plaintext, 'aes-256-gcm', $this->key(), OPENSSL_RAW_DATA, $iv, $tag, '', 16);
        if (false === $cipher) {
            throw new \RuntimeException('Не удалось зашифровать секрет');
        }

        return self::PREFIX.base64_encode($iv.$tag.$cipher);
    }

    public function decrypt(string $stored): string
    {
        $stored = trim($stored);
        if ('' === $stored || !str_starts_with($stored, self::PREFIX)) {
            return $stored;
        }
        if (!$this->isEnabled()) {
            throw new \RuntimeException('Не удалось расшифровать секрет: ключ не задан');
        }

        $raw = base64_decode(substr($stored, strlen(self::PREFIX)), true);
        if (false === $raw || strlen($raw) < 28) {
            throw new \RuntimeException('Повреждён секрет');
        }

        $plain = openssl_decrypt(
            substr($raw, 28),
            'aes-256-gcm',
            $this->key(),
            OPENSSL_RAW_DATA,
            substr($raw, 0, 12),
            substr($raw, 12, 16),
        );
        if (false === $plain) {
            throw new \RuntimeException('Не удалось расшифровать секрет');
        }

        return $plain;
    }

    private function isEnabled(): bool
    {
        return '' !== trim((string) $this->secret);
    }

    private function key(): string
    {
        return hash('sha256', (string) $this->secret, true);
    }
}
