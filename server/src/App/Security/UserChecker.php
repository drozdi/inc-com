<?php

namespace App\Security;

use Main\Entity\User;
use Symfony\Component\Security\Core\Exception\CustomUserMessageAccountStatusException;
use Symfony\Component\Security\Core\User\UserCheckerInterface;
use Symfony\Component\Security\Core\User\UserInterface;

final class UserChecker implements UserCheckerInterface
{
    private const ALLOWED_ROLES = [
        'ROLE_ROOT',
        'ROLE_INCCOM_ROOT',
        'ROLE_INCCOM',
        'ROLE_INCCOM_ADMIN',
    ];

    public function checkPreAuth(UserInterface $user): void
    {
        if (!$user instanceof User) {
            return;
        }

        if (!$user->isAccountEnabled()) {
            throw new CustomUserMessageAccountStatusException('Учётная запись неактивна');
        }
    }

    public function checkPostAuth(UserInterface $user): void
    {
        if (!$user instanceof User) {
            return;
        }

        if (!$this->hasInccomAccess($user)) {
            throw new CustomUserMessageAccountStatusException('Нет доступа к приложению «Доходы и расходы»');
        }
    }

    private function hasInccomAccess(User $user): bool
    {
        $roles = $user->getRoles();

        foreach (self::ALLOWED_ROLES as $role) {
            if (in_array($role, $roles, true)) {
                return true;
            }
        }

        return false;
    }
}
