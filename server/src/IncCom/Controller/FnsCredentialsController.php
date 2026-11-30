<?php

namespace IncCom\Controller;

use IncCom\Service\FnsCredentialService;
use Main\Entity\User;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[Route('/api/fns/credentials', name: 'api_fns_credentials_')]
class FnsCredentialsController extends AbstractController
{
    public function __construct(
        private readonly FnsCredentialService $fnsCredentialService,
    ) {
    }

    #[Route('', name: 'get', methods: ['GET'])]
    public function get(#[CurrentUser] ?User $user): JsonResponse
    {
        if ($user === null) {
            return $this->json(['error' => 'Unauthorized'], Response::HTTP_UNAUTHORIZED);
        }

        return $this->json($this->fnsCredentialService->serializeCredentialPublic($user));
    }

    #[Route('', name: 'delete', methods: ['DELETE'])]
    public function delete(#[CurrentUser] ?User $user): JsonResponse
    {
        if ($user === null) {
            return $this->json(['error' => 'Unauthorized'], Response::HTTP_UNAUTHORIZED);
        }

        $this->fnsCredentialService->deleteCredential($user);

        return $this->json(['ok' => true]);
    }
}
