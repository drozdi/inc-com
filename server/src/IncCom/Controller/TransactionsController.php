<?php



namespace IncCom\Controller;



use IncCom\DTO\DtoValidator;
use IncCom\DTO\Request\CreateTransactionRequest;
use IncCom\Entity\Account;

use IncCom\Entity\Transaction;

use IncCom\Entity\TransactionItem;

use IncCom\Enum\TransactionType;

use IncCom\Repository\AccountRepository;

use IncCom\Repository\TransactionRepository;

use IncCom\Security\Voter\AccountVoter;

use IncCom\Security\Voter\TransactionVoter;

use IncCom\Service\IncComManager;

use IncCom\Service\PaginationService;

use Main\Entity\User;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;

use Symfony\Component\HttpFoundation\JsonResponse;

use Symfony\Component\HttpFoundation\Request;

use Symfony\Component\HttpFoundation\Response;

use Symfony\Component\Routing\Attribute\Route;

use Symfony\Component\Security\Core\Exception\AccessDeniedException;

use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Validator\Exception\ValidationFailedException;



#[Route('/api/transactions', name: 'api_transactions_')]

class TransactionsController extends AbstractController

{

    public function __construct(

        private readonly AccountRepository $accountRepository,

        private readonly TransactionRepository $transactionRepository,

        private readonly PaginationService $paginationService,

        private readonly IncComManager $incComManager,

        private readonly DtoValidator $dtoValidator,

    ) {

    }



    #[Route('', name: 'list', methods: ['GET'])]

    public function list(Request $request, #[CurrentUser] ?User $user): JsonResponse

    {

        if ($user === null) {

            return $this->json(['error' => 'Unauthorized'], Response::HTTP_UNAUTHORIZED);

        }



        $page = max(1, (int) $request->query->get('page', 1));

        $size = $this->paginationService->normalizeSize((int) $request->query->get('size', PaginationService::DEFAULT_SIZE));



        if ($request->query->has('account')) {

            $rawAccount = $request->query->get('account');

            if (!is_scalar($rawAccount) || !is_numeric($rawAccount)) {

                return $this->json([

                    'error' => 'Validation failed',

                    'violations' => ['account' => 'Invalid account'],

                ], Response::HTTP_BAD_REQUEST);

            }



            $accountId = (int) $rawAccount;

            if ($accountId <= 0) {

                return $this->json([

                    'error' => 'Validation failed',

                    'violations' => ['account' => 'Invalid account'],

                ], Response::HTTP_BAD_REQUEST);

            }



            $account = $this->findAccountOr404($accountId);

            $this->denyAccessUnlessGranted(AccountVoter::VIEW, $account);

            $filters = ['account' => $accountId];

        } else {

            $userId = (int) $user->getId();

            $accessibleAccounts = $userId > 0

                ? $this->accountRepository->findFilter(['accessibleTo' => $userId])

                : [];

            $accountIds = [];

            foreach ($accessibleAccounts as $accessibleAccount) {

                if (!$accessibleAccount instanceof Account) {

                    continue;

                }

                $accessibleId = $accessibleAccount->getId();

                if ($accessibleId !== null && $accessibleId > 0) {

                    $accountIds[$accessibleId] = $accessibleId;

                }

            }

            $accountIds = array_values($accountIds);

            if ($accountIds === []) {

                return $this->json([

                    'items' => [],

                    'total' => 0,

                    'page' => $page,

                    'size' => $size,

                    'pages' => 0,

                ]);

            }

            $filters = ['accounts' => $accountIds];

        }

        if ($request->query->has('type')) {

            $filters['type'] = $request->query->get('type');

        }

        if ($request->query->has('category')) {

            $filters['category'] = (int) $request->query->get('category');

        }

        if ($request->query->has('dateFrom')) {

            $filters['dateFrom'] = $request->query->get('dateFrom');

        }

        if ($request->query->has('dateTo')) {

            $filters['dateTo'] = $request->query->get('dateTo');

        }

        if ($request->query->has('mcc')) {

            $filters['mcc'] = $request->query->get('mcc');

        }

        if ($request->query->has('author')) {

            $filters['author'] = (int) $request->query->get('author');

        }



        $sort = [['key' => 'date', 'order' => 'DESC']];



        $paginated = $this->paginationService->paginate(

            $this->transactionRepository,

            $page,

            $size,

            $filters,

            $sort,

        );



        $items = array_map(

            fn (Transaction $transaction) => $this->mapTransaction($transaction),

            $paginated->items,

        );



        return $this->json([

            'items' => $items,

            'total' => $paginated->total,

            'page' => $paginated->page,

            'size' => $paginated->size,

            'pages' => $paginated->pages,

        ]);

    }



    #[Route('', name: 'create', methods: ['POST'])]

    public function create(Request $request, #[CurrentUser] ?User $user): JsonResponse

    {

        if ($user === null) {

            return $this->json(['error' => 'Unauthorized'], Response::HTTP_UNAUTHORIZED);

        }



        try {

            $this->dtoValidator->validate($request->toArray(), CreateTransactionRequest::class);

        } catch (ValidationFailedException $e) {

            return $this->dtoValidator->toJsonResponse($e);

        }



        $data = $this->mapTransactionRequestToService($request->toArray());

        $account = $this->resolveAccountFromData($data);

        if ($account === null) {

            return $this->json([

                'error' => 'Validation failed',

                'violations' => ['accountId' => 'Account is required'],

            ], Response::HTTP_BAD_REQUEST);

        }

        $this->denyAccessUnlessGranted(AccountVoter::VIEW, $account);



        try {

            $transaction = $this->incComManager->createTransaction($data, $user);

        } catch (AccessDeniedException $e) {

            return $this->json(['error' => $e->getMessage()], Response::HTTP_FORBIDDEN);

        } catch (\InvalidArgumentException $e) {

            return $this->mapInvalidArgumentResponse($e);

        }



        return $this->json($this->mapTransaction($transaction), Response::HTTP_CREATED);

    }

    #[Route('/expense-month', name: 'expense_month', methods: ['GET'])]
    public function expenseMonth(Request $request, #[CurrentUser] ?User $user): JsonResponse
    {
        if ($user === null) {
            return $this->json(['error' => 'Unauthorized'], Response::HTTP_UNAUTHORIZED);
        }

        $accountIds = $this->resolveExpenseMonthAccountIds($request, $user);
        if ($accountIds instanceof JsonResponse) {
            return $accountIds;
        }

        $dateFrom = $this->parseExpenseMonthDate($request, 'dateFrom', false);
        if ($dateFrom instanceof JsonResponse) {
            return $dateFrom;
        }
        $dateTo = $this->parseExpenseMonthDate($request, 'dateTo', true);
        if ($dateTo instanceof JsonResponse) {
            return $dateTo;
        }
        if ($dateFrom > $dateTo) {
            return $this->json([
                'error' => 'Validation failed',
                'violations' => ['dateTo' => 'dateTo must be on or after dateFrom'],
            ], Response::HTTP_BAD_REQUEST);
        }

        if ($accountIds === []) {
            return $this->json($this->emptyExpenseMonthPayload());
        }

        $sum = $this->transactionRepository->sumAbsoluteExpenseByCategory($accountIds, $dateFrom, $dateTo);

        return $this->json([
            'total' => $sum['total'],
            'uncategorized' => $sum['uncategorized'],
            'categories' => $sum['categories'] === [] ? new \stdClass() : $sum['categories'],
        ]);
    }



    #[Route('/{id}', name: 'read', methods: ['GET'], requirements: ['id' => '\d+'])]

    public function detail(int $id, #[CurrentUser] ?User $user): JsonResponse

    {

        if ($user === null) {

            return $this->json(['error' => 'Unauthorized'], Response::HTTP_UNAUTHORIZED);

        }



        $transaction = $this->findTransactionOr404($id);

        $this->denyAccessUnlessGranted(TransactionVoter::VIEW, $transaction);



        return $this->json($this->mapTransaction($transaction));

    }



    #[Route('/{id}', name: 'update', methods: ['PUT', 'PATCH'], requirements: ['id' => '\d+'])]

    public function update(int $id, Request $request, #[CurrentUser] ?User $user): JsonResponse

    {

        if ($user === null) {

            return $this->json(['error' => 'Unauthorized'], Response::HTTP_UNAUTHORIZED);

        }



        $transaction = $this->findTransactionOr404($id);

        $this->denyAccessUnlessGranted(TransactionVoter::EDIT, $transaction);



        $data = $this->mapTransactionRequestToService($request->toArray());

        if (isset($data['account'])) {

            $account = $this->accountRepository->find($data['account']);

            if ($account !== null) {

                $this->denyAccessUnlessGranted(AccountVoter::VIEW, $account);

            }

        }



        try {

            $transaction = $this->incComManager->updateTransaction($transaction, $data, $user);

        } catch (AccessDeniedException $e) {

            return $this->json(['error' => $e->getMessage()], Response::HTTP_FORBIDDEN);

        } catch (\InvalidArgumentException $e) {

            return $this->mapInvalidArgumentResponse($e);

        }



        return $this->json($this->mapTransaction($transaction));

    }



    #[Route('/{id}', name: 'delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]

    public function remove(int $id, #[CurrentUser] ?User $user): Response

    {

        if ($user === null) {

            return $this->json(['error' => 'Unauthorized'], Response::HTTP_UNAUTHORIZED);

        }



        $transaction = $this->findTransactionOr404($id);

        $this->denyAccessUnlessGranted(TransactionVoter::DELETE, $transaction);



        try {

            $this->incComManager->deleteTransaction($transaction, $user);

        } catch (AccessDeniedException $e) {

            return $this->json(['error' => $e->getMessage()], Response::HTTP_FORBIDDEN);

        }



        return new Response('', Response::HTTP_NO_CONTENT);

    }



    private function findAccountOr404(int $id): Account

    {

        $account = $this->accountRepository->find($id);

        if ($account === null) {

            throw $this->createNotFoundException('Account not found');

        }



        return $account;

    }



    private function findTransactionOr404(int $id): Transaction

    {

        $transaction = $this->transactionRepository->find($id);

        if ($transaction === null) {

            throw $this->createNotFoundException('Transaction not found');

        }



        return $transaction;

    }



    /**

     * @param array<string, mixed> $data

     *

     * @return array<string, mixed>

     */

    private function mapTransactionRequestToService(array $data): array

    {

        $mapped = $data;



        if (array_key_exists('accountId', $data)) {

            $mapped['account'] = (int) $data['accountId'];

            unset($mapped['accountId']);

        }



        if (array_key_exists('categoryId', $data)) {

            $mapped['category'] = $data['categoryId'] !== null ? (int) $data['categoryId'] : null;

            unset($mapped['categoryId']);

        }



        if (array_key_exists('items', $data) && is_array($data['items'])) {

            $mapped['items'] = array_map(static function (mixed $item): array {

                if (!is_array($item)) {

                    return [];

                }

                $mappedItem = $item;

                if (array_key_exists('itemId', $item)) {

                    $mappedItem['item'] = (int) $item['itemId'];

                    unset($mappedItem['itemId']);

                }



                return $mappedItem;

            }, $data['items']);

        }



        return $mapped;

    }



    /**

     * @param array<string, mixed> $data

     */

    private function resolveAccountFromData(array $data): ?Account

    {

        if (!isset($data['account'])) {

            return null;

        }



        $accountId = (int) $data['account'];

        if ($accountId <= 0) {

            return null;

        }



        return $this->accountRepository->find($accountId);

    }



    private function mapInvalidArgumentResponse(\InvalidArgumentException $e): JsonResponse

    {

        $message = $e->getMessage();

        $status = str_contains(strtolower($message), 'not found')

            ? Response::HTTP_NOT_FOUND

            : Response::HTTP_BAD_REQUEST;



        return $this->json(['error' => $message], $status);

    }



    /**

     * @return array<string, mixed>

     */

    private function mapTransaction(Transaction $transaction): array

    {

        $items = [];

        foreach ($transaction->getItems() as $item) {

            if ($item instanceof TransactionItem) {

                $items[] = [

                    'id' => $item->getId(),

                    'itemId' => $item->getItem()?->getId(),

                    'itemName' => $item->getItem()?->getName() ?? $item->getName(),

                    'name' => $item->getName(),

                    'categoryId' => $item->getCategory()->getId(),

                    'categoryName' => $item->getCategory()->getLabel(),

                    'source' => $item->getSource(),

                    'note' => $item->getNote(),

                    'quantity' => $item->getQuantity(),

                    'price' => $item->getPrice(),

                    'sum' => $item->getSum(),

                ];

            }

        }



        return [

            'id' => $transaction->getId(),

            'type' => $transaction->getType()->value,

            'amount' => $transaction->getAmount(),

            'date' => $this->formatDateTime($transaction->getDate()),

            'comment' => $transaction->getComment(),

            'accountId' => $transaction->getAccount()->getId(),

            'authorId' => $transaction->getAuthor()?->getId(),

            'categoryId' => null,

            'categoryName' => $this->lineCategoryLabel($transaction),

            'mcc' => $transaction->getMcc(),

            'isManualAmount' => $transaction->isManualAmount(),

            'fn' => $transaction->getFn(),

            'fpd' => $transaction->getFpd(),

            'fp' => $transaction->getFp(),

            'fd' => $transaction->getFd(),

            'hasReceipt' => $transaction->getReceiptJson() !== null,

            'receiptJson' => $transaction->getReceiptJson(),

            'transferId' => $transaction->getTransfer()?->getId(),

            'transferCounterparty' => $this->mapTransferCounterparty($transaction),

            'items' => $items,

        ];

    }



    /**

     * @return array<string, mixed>|null

     */

    private function lineCategoryLabel(Transaction $transaction): ?string
    {
        $names = [];
        foreach ($transaction->getItems() as $item) {
            if (!$item instanceof TransactionItem) {
                continue;
            }
            $label = trim($item->getCategory()->getLabel());
            if ($label !== '' && !in_array($label, $names, true)) {
                $names[] = $label;
            }
        }

        return $names === [] ? null : implode(', ', $names);
    }

    private function mapTransferCounterparty(Transaction $transaction): ?array

    {

        $transfer = $transaction->getTransfer();

        if ($transfer === null) {

            return null;

        }



        $isOutgoing = $transaction->getType() === TransactionType::Expense;

        $counterpartyAccount = $isOutgoing

            ? $transfer->getToAccount()

            : $transfer->getFromAccount();

        $master = $counterpartyAccount->getMaster();



        return [

            'accountId' => $counterpartyAccount->getId(),

            'accountLabel' => $counterpartyAccount->getLabel(),

            'accountType' => $counterpartyAccount->getType(),

            'accountColor' => $counterpartyAccount->getColor(),

            'currency' => $counterpartyAccount->getCurrency(),

            'direction' => $isOutgoing ? 'to' : 'from',

            'ownerId' => $master?->getId(),

            'ownerName' => $this->formatUserDisplayName($master),

        ];

    }



    private function formatUserDisplayName(?User $user): ?string

    {

        if ($user === null) {

            return null;

        }



        $alias = $user->getAlias();

        if ($alias !== null && trim($alias) !== '') {

            return trim($alias);

        }



        return $user->getLogin();

    }



    private function formatDateTime(\DateTimeInterface|string|null $value): ?string

    {

        if ($value === null) {

            return null;

        }



        if (is_string($value)) {

            return $value;

        }



        return $value->format(\DateTimeInterface::ATOM);

    }

    /**
     * @return list<int>|JsonResponse
     */
    private function resolveExpenseMonthAccountIds(Request $request, User $user): array|JsonResponse
    {
        if ($request->query->has('account')) {
            $rawAccount = $request->query->get('account');
            if (!is_scalar($rawAccount) || !is_numeric($rawAccount)) {
                return $this->json([
                    'error' => 'Validation failed',
                    'violations' => ['account' => 'Invalid account'],
                ], Response::HTTP_BAD_REQUEST);
            }

            $accountId = (int) $rawAccount;
            if ($accountId <= 0) {
                return $this->json([
                    'error' => 'Validation failed',
                    'violations' => ['account' => 'Invalid account'],
                ], Response::HTTP_BAD_REQUEST);
            }

            $account = $this->findAccountOr404($accountId);
            $this->denyAccessUnlessGranted(AccountVoter::VIEW, $account);

            return [$accountId];
        }

        $userId = (int) $user->getId();
        $accessibleAccounts = $userId > 0
            ? $this->accountRepository->findFilter(['accessibleTo' => $userId])
            : [];
        $accountIds = [];
        foreach ($accessibleAccounts as $accessibleAccount) {
            if (!$accessibleAccount instanceof Account) {
                continue;
            }
            $accessibleId = $accessibleAccount->getId();
            if ($accessibleId !== null && $accessibleId > 0) {
                $accountIds[$accessibleId] = $accessibleId;
            }
        }

        return array_values($accountIds);
    }

    private function parseExpenseMonthDate(
        Request $request,
        string $field,
        bool $endOfDay,
    ): \DateTimeImmutable|JsonResponse {
        if (!$request->query->has($field)) {
            return $this->json([
                'error' => 'Validation failed',
                'violations' => [$field => $field.' is required'],
            ], Response::HTTP_BAD_REQUEST);
        }

        $raw = $request->query->get($field);
        if (!is_scalar($raw)) {
            return $this->json([
                'error' => 'Validation failed',
                'violations' => [$field => 'Invalid date'],
            ], Response::HTTP_BAD_REQUEST);
        }

        $parsed = $this->parseDateBoundary(trim((string) $raw), $endOfDay);
        if ($parsed === null) {
            return $this->json([
                'error' => 'Validation failed',
                'violations' => [$field => 'Invalid date'],
            ], Response::HTTP_BAD_REQUEST);
        }

        return $parsed;
    }

    private function parseDateBoundary(string $raw, bool $endOfDay): ?\DateTimeImmutable
    {
        if ($raw === '') {
            return null;
        }

        $dateOnly = $this->parseExactDate($raw, '!Y-m-d');
        if ($dateOnly !== null) {
            return $endOfDay ? $dateOnly->setTime(23, 59, 59) : $dateOnly;
        }

        foreach (['!Y-m-d H:i:s', '!Y-m-d\TH:i:s', \DateTimeInterface::ATOM] as $format) {
            $parsed = $this->parseExactDate($raw, $format);
            if ($parsed !== null) {
                return $parsed;
            }
        }

        return null;
    }

    private function parseExactDate(string $raw, string $format): ?\DateTimeImmutable
    {
        $parsed = \DateTimeImmutable::createFromFormat($format, $raw);
        if (!$parsed instanceof \DateTimeImmutable) {
            return null;
        }

        $errors = \DateTimeImmutable::getLastErrors();
        if (is_array($errors) && (($errors['warning_count'] ?? 0) > 0 || ($errors['error_count'] ?? 0) > 0)) {
            return null;
        }

        return $parsed;
    }

    /**
     * @return array{total: string, uncategorized: string, categories: \stdClass}
     */
    private function emptyExpenseMonthPayload(): array
    {
        return [
            'total' => '0.00',
            'uncategorized' => '0.00',
            'categories' => new \stdClass(),
        ];
    }

}


