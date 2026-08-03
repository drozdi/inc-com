<?php

namespace App\Controller;

use Doctrine\ORM\EntityManagerInterface;
use Main\Entity\User;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\Annotation\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Validator\Validator\ValidatorInterface;

#[Route('/api/user_profile', name: 'api_app_user_profile_')]
class ApiUserProfileController extends AbstractController
{
    #[Route('/', name: 'detail', methods: ['GET'])]
    public function detail(#[CurrentUser] ?User $user): JsonResponse
    {
        if (null === $user) {
            return $this->json([
                'message' => 'missing credentials',
            ], Response::HTTP_UNAUTHORIZED);
        }

        return $this->json($this->serializeUser($user));
    }

    #[Route('/roles', name: 'roles', methods: ['GET'])]
    public function roles(#[CurrentUser] ?User $user): JsonResponse
    {
        if (null === $user) {
            return $this->json(['message' => 'missing credentials'], Response::HTTP_UNAUTHORIZED);
        }

        return $this->json($user->getRoles());
    }

    #[Route('/options', name: 'options', methods: ['GET'])]
    public function options(#[CurrentUser] ?User $user): JsonResponse
    {
        if (null === $user) {
            return $this->json(['message' => 'missing credentials'], Response::HTTP_UNAUTHORIZED);
        }

        return $this->json($user->getOptions());
    }

    #[Route('/options', name: 'options_update', methods: ['PATCH'])]
    public function updateOptions(
        #[CurrentUser] ?User $user,
        Request $request,
        EntityManagerInterface $entityManager,
    ): JsonResponse {
        if (null === $user) {
            return $this->json(['message' => 'missing credentials'], Response::HTTP_UNAUTHORIZED);
        }

        $user->setOptions($request->toArray());
        $entityManager->flush();

        return $this->json($user->getOptions());
    }

    #[Route('/', name: 'update', methods: ['PATCH'])]
    public function update(
        Request $request,
        EntityManagerInterface $entityManager,
        ValidatorInterface $validator,
        UserPasswordHasherInterface $passwordHasher,
        #[CurrentUser] ?User $user,
    ): JsonResponse {
        if (null === $user) {
            return $this->json(['message' => 'missing credentials'], Response::HTTP_UNAUTHORIZED);
        }

        $ar = $request->toArray();
        $entityManager->getConnection()->beginTransaction();

        $email = trim((string) ($ar['email'] ?? ''));
        $user->setEmail($email);
        $user->setAlias((string) ($ar['alias'] ?? $user->getAlias() ?? ''));
        $user->setSecondName((string) ($ar['second_name'] ?? ''));
        $user->setFirstName((string) ($ar['first_name'] ?? ''));
        $user->setPatronymic((string) ($ar['patronymic'] ?? ''));
        if (array_key_exists('description', $ar)) {
            $user->setDescription((string) ($ar['description'] ?? ''));
        }
        if (array_key_exists('phone', $ar)) {
            $user->setPhone((string) ($ar['phone'] ?? ''));
        }

        $errors = [];

        if ('' !== $email) {
            $existing = $entityManager->getRepository(User::class)->findOneBy(['email' => $email]);
            if ($existing instanceof User && $existing->getId() !== $user->getId()) {
                $errors['email'] = 'Пользователь с таким email уже существует';
            }
        }

        $wantsPasswordChange = !empty($ar['password'])
            || !empty($ar['confirm_password'])
            || !empty($ar['old_password']);

        if ($wantsPasswordChange) {
            $passwordErrors = $this->validatePasswordChange($ar, $user, $passwordHasher);
            $errors = [...$errors, ...$passwordErrors];
        }

        $vErrors = $validator->validate($user);
        if (count($errors) > 0 || count($vErrors) > 0) {
            foreach ($vErrors as $error) {
                $errors[$error->getPropertyPath()] = $error->getMessage();
            }
            $entityManager->getConnection()->rollBack();

            return $this->json($errors, Response::HTTP_BAD_REQUEST);
        }

        if (!empty($ar['password']) && ($ar['confirm_password'] ?? null) == $ar['password']) {
            $hashedPassword = $passwordHasher->hashPassword($user, (string) $ar['password']);
            $entityManager->getRepository(User::class)->upgradePassword($user, $hashedPassword);
        }

        $entityManager->flush();
        $entityManager->getConnection()->commit();

        return $this->json($this->serializeUser($user));
    }

    #[Route('/reset_password/', name: 'reset_password', methods: ['POST'])]
    public function resetPassword(
        Request $request,
        EntityManagerInterface $entityManager,
        UserPasswordHasherInterface $passwordHasher,
        #[CurrentUser] ?User $user,
    ): JsonResponse {
        if (null === $user) {
            return $this->json(['message' => 'missing credentials'], Response::HTTP_UNAUTHORIZED);
        }

        $ar = $request->toArray();
        $errors = $this->validatePasswordChange($ar, $user, $passwordHasher);
        if (count($errors) > 0) {
            return $this->json($errors, Response::HTTP_BAD_REQUEST);
        }

        $hashedPassword = $passwordHasher->hashPassword($user, (string) $ar['password']);
        $entityManager->getRepository(User::class)->upgradePassword($user, $hashedPassword);
        $entityManager->flush();

        return $this->json(['success' => true]);
    }

    /**
     * @param array<string, mixed> $ar
     *
     * @return array<string, string>
     */
    private function validatePasswordChange(
        array $ar,
        User $user,
        UserPasswordHasherInterface $passwordHasher,
    ): array {
        $errors = [];

        if (empty($ar['old_password'])) {
            $errors['old_password'] = 'Укажите текущий пароль';
        } elseif (!$passwordHasher->isPasswordValid($user, (string) $ar['old_password'])) {
            $errors['old_password'] = 'Неверный текущий пароль';
        }

        if (empty($ar['password'])) {
            $errors['password'] = 'Укажите новый пароль';
        } elseif (($ar['confirm_password'] ?? null) != $ar['password']) {
            $errors['password'] = 'Пароли не совпадают';
        } elseif (mb_strlen((string) $ar['password']) < 6) {
            $errors['password'] = 'Пароль должен быть не короче 6 символов';
        }

        return $errors;
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeUser(User $user): array
    {
        return [
            'id' => $user->getId(),
            'login' => $user->getLogin(),
            'email' => $user->getEmail(),
            'alias' => $user->getAlias(),
            'name' => $user->getAlias(),
            'second_name' => $user->getSecondName(),
            'first_name' => $user->getFirstName(),
            'patronymic' => $user->getPatronymic(),
            'description' => $user->getDescription(),
            'phone' => $user->getPhone(),
            'date_register' => $user->getDateRegister('Y-m-d H:i:s'),
            'last_login' => $user->getLastLogin('Y-m-d H:i:s'),
            'x_timestamp' => $user->getXTimestamp('Y-m-d H:i:s'),
        ];
    }
}
