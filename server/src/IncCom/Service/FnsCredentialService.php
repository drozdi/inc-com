<?php

namespace IncCom\Service;

use Doctrine\ORM\EntityManagerInterface;
use IncCom\Entity\UserFnsCredential;
use IncCom\FnsClient\MobileFnsClient;
use IncCom\FnsClient\MobileFnsException;
use IncCom\Repository\UserFnsCredentialRepository;
use Main\Entity\User;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

class FnsCredentialService
{
    public function __construct(
        private readonly UserFnsCredentialRepository $credentialRepository,
        private readonly EntityManagerInterface $entityManager,
        private readonly FnsTokenCipher $tokenCipher,
        private readonly MobileFnsClient $mobileFnsClient,
    ) {
    }

    public function getCredential(User $user): ?UserFnsCredential
    {
        return $this->credentialRepository->findOneByUser($user);
    }

    public function hasCredentials(User $user): bool
    {
        $credential = $this->getCredential($user);
        if (!$credential instanceof UserFnsCredential) {
            return false;
        }

        return '' !== trim($credential->getPhone())
            && null !== $credential->getRefreshToken()
            && '' !== trim($credential->getRefreshToken());
    }

    /**
     * @return array{configured: bool, phone: string|null}
     */
    public function serializeCredentialPublic(User $user): array
    {
        $credential = $this->getCredential($user);
        if (!$this->hasCredentials($user) || !$credential instanceof UserFnsCredential) {
            return [
                'configured' => false,
                'phone' => null,
            ];
        }

        return [
            'configured' => true,
            'phone' => $credential->getPhone(),
        ];
    }

    public function requestPhoneCode(User $user, string $phone): void
    {
        $phone = $this->normalizePhone($phone);
        $credential = $this->ensureCredential($user);
        try {
            $this->mobileFnsClient->requestPhoneCode($phone, $credential->getDeviceId());
        } catch (MobileFnsException $e) {
            throw new BadRequestHttpException($e->getMessage(), $e);
        }
    }

    public function verifyPhoneCode(User $user, string $phone, string $code): UserFnsCredential
    {
        $phone = $this->normalizePhone($phone);
        $code = preg_replace('/\D+/', '', $code) ?? '';
        if (strlen($code) < 4 || strlen($code) > 8) {
            throw new BadRequestHttpException('Укажите код из SMS');
        }

        $credential = $this->ensureCredential($user);
        try {
            $session = $this->mobileFnsClient->verifyPhone($phone, $code, $credential->getDeviceId());
        } catch (MobileFnsException $e) {
            throw new BadRequestHttpException($e->getMessage(), $e);
        }

        $credential->setPhone($phone);
        $credential->setRefreshToken($this->tokenCipher->encrypt($session['refresh_token']));
        $this->entityManager->flush();

        return $credential;
    }

    /**
     * @return array{sessionId: string, deviceId: string}
     */
    public function openSession(User $user): array
    {
        if (!$this->hasCredentials($user)) {
            throw new BadRequestHttpException('Подтвердите телефон в настройках ФНС');
        }
        $credential = $this->getCredential($user);
        \assert($credential instanceof UserFnsCredential);

        $refresh = $this->tokenCipher->decrypt((string) $credential->getRefreshToken());
        if ('' === $refresh) {
            throw new BadRequestHttpException('Подтвердите телефон в настройках ФНС');
        }

        try {
            $session = $this->mobileFnsClient->refresh($refresh, $credential->getDeviceId());
        } catch (MobileFnsException $e) {
            throw new BadRequestHttpException($e->getMessage(), $e);
        }

        $credential->setRefreshToken($this->tokenCipher->encrypt($session['refresh_token']));
        $this->entityManager->flush();

        return [
            'sessionId' => $session['sessionId'],
            'deviceId' => $credential->getDeviceId(),
        ];
    }

    public function deleteCredential(User $user): void
    {
        $credential = $this->getCredential($user);
        if ($credential instanceof UserFnsCredential) {
            $this->entityManager->remove($credential);
            $this->entityManager->flush();
        }
    }

    private function ensureCredential(User $user): UserFnsCredential
    {
        $credential = $this->getCredential($user);
        if (!$credential instanceof UserFnsCredential) {
            $credential = new UserFnsCredential($user);
            $this->entityManager->persist($credential);
        }
        if ('' === $credential->getDeviceId()) {
            $credential->setDeviceId($this->newDeviceId());
            $this->entityManager->flush();
        }

        return $credential;
    }

    private function normalizePhone(string $raw): string
    {
        $digits = preg_replace('/\D+/', '', $raw) ?? '';
        if (1 === preg_match('/^8\d{10}$/', $digits)) {
            $digits = '7'.substr($digits, 1);
        }
        if (1 === preg_match('/^\d{10}$/', $digits)) {
            $digits = '7'.$digits;
        }
        if (1 !== preg_match('/^7\d{10}$/', $digits)) {
            throw new BadRequestHttpException('Укажите телефон в формате +7XXXXXXXXXX');
        }

        return '+'.$digits;
    }

    private function newDeviceId(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0F) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3F) | 0x80);
        $hex = bin2hex($bytes);

        return sprintf(
            '%s-%s-%s-%s-%s',
            substr($hex, 0, 8),
            substr($hex, 8, 4),
            substr($hex, 12, 4),
            substr($hex, 16, 4),
            substr($hex, 20, 12),
        );
    }
}
