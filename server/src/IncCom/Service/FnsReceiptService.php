<?php

namespace IncCom\Service;

use Doctrine\ORM\EntityManagerInterface;
use IncCom\Entity\Product;
use IncCom\Entity\Transaction;
use IncCom\Entity\TransactionItem;
use IncCom\Enum\TransactionType;
use IncCom\FnsClient\FiscalQrBuilder;
use IncCom\FnsClient\MobileFnsClient;
use IncCom\FnsClient\MobileFnsException;
use IncCom\Repository\ProductRepository;
use Main\Entity\User;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

class FnsReceiptService
{
    public function __construct(
        private readonly FnsCredentialService $credentialService,
        private readonly MobileFnsClient $mobileFnsClient,
        private readonly FiscalQrBuilder $fiscalQrBuilder,
        private readonly ProductRepository $productRepository,
        private readonly CategoryCatalog $categoryCatalog,
        private readonly EntityManagerInterface $entityManager,
    ) {
    }

    /**
     * @param array<string, mixed> $fields
     *
     * @return array{check: array{code: int|null, message: string|null}, ticket: array<string, mixed>, items: list<array{itemId: int, itemName: string, quantity: string, price: string}>}
     */
    public function preview(User $user, array $fields): array
    {
        $ticket = $this->loadTicket($user, $fields);
        $items = $this->materializeItems($user, $ticket);

        return [
            'check' => $this->check($ticket),
            'ticket' => $ticket,
            'items' => $items,
        ];
    }

    /**
     * @param array<string, mixed> $fields
     *
     * @return array{check: array{code: int|null, message: string|null}, ticket: array<string, mixed>, items: list<array{itemId: int, itemName: string, quantity: string, price: string}>, transaction: Transaction}
     */
    public function fetchIntoTransaction(User $user, Transaction $transaction, array $fields): array
    {
        if ($transaction->getReceiptJson() !== null) {
            throw new BadRequestHttpException('Чек уже загружен из ФНС');
        }
        if ($transaction->getType() !== TransactionType::Expense) {
            throw new BadRequestHttpException('Проверка чека доступна только для расхода');
        }

        $ticket = $this->loadTicket($user, $fields);
        $items = $this->materializeItems($user, $ticket);

        $transaction->setReceiptJson($ticket);
        $transaction->setReceiptCheckedAt(new \DateTime());
        $this->rememberFiscalFields($transaction, $fields);
        if ($items !== []) {
            $this->replaceItems($transaction, $items);
        }
        $this->entityManager->flush();

        return [
            'check' => $this->check($ticket),
            'ticket' => $ticket,
            'items' => $items,
            'transaction' => $transaction,
        ];
    }

    /**
     * Товары и строки из уже сохранённого ответа ФНС, без повторного запроса.
     *
     * @return list<array{itemId: int, itemName: string, quantity: string, price: string}>
     */
    public function applyStoredReceipt(User $user, Transaction $transaction): array
    {
        $ticket = $transaction->getReceiptJson();
        if (!is_array($ticket) || $ticket === []) {
            throw new BadRequestHttpException('Сначала загрузите чек');
        }
        if ($transaction->getItems()->count() > 0) {
            $existing = [];
            foreach ($transaction->getItems() as $item) {
                if (!$item instanceof TransactionItem) {
                    continue;
                }
                $existing[] = [
                    'itemId' => (int) $item->getItem()->getId(),
                    'itemName' => $item->getItem()->getLabel(),
                    'quantity' => $item->getQuantity(),
                    'price' => $item->getPrice(),
                ];
            }

            return $existing;
        }

        $items = $this->materializeItems($user, $ticket);
        if ($items !== []) {
            $this->replaceItems($transaction, $items);
            $this->entityManager->flush();
        }

        return $items;
    }

    /**
     * @param array<string, mixed> $fields
     *
     * @return array<string, mixed>
     */
    private function loadTicket(User $user, array $fields): array
    {
        $qr = $this->fiscalQrBuilder->build($fields);
        $session = $this->credentialService->openSession($user);

        try {
            $ticket = $this->mobileFnsClient->getTicket($session['sessionId'], $qr, $session['deviceId']);
        } catch (MobileFnsException $e) {
            throw new BadRequestHttpException($e->getMessage(), $e);
        }

        return $ticket;
    }

    /**
     * @param array<string, mixed> $ticket
     *
     * @return list<array{itemId: int, itemName: string, quantity: string, price: string}>
     */
    private function materializeItems(User $user, array $ticket): array
    {
        $parsed = (new ReceiptJsonParser())->extractItems($ticket);
        $items = [];
        foreach ($parsed as $row) {
            $product = $this->findOrCreateProduct($user, $row['name']);
            $items[] = [
                'itemId' => (int) $product->getId(),
                'itemName' => $product->getLabel(),
                'quantity' => $row['quantity'],
                'price' => $row['price'],
            ];
        }

        return $items;
    }

    private function findOrCreateProduct(User $user, string $name): Product
    {
        $userId = $user->getId();
        if (null === $userId) {
            throw new BadRequestHttpException('Пользователь не найден');
        }

        $existing = $this->productRepository->findOneByName($name);
        if ($existing instanceof Product) {
            return $existing;
        }

        $product = new Product();
        $product->setLabel($name);
        $this->entityManager->persist($product);
        $this->entityManager->flush();

        return $product;
    }

    /**
     * @param list<array{itemId: int, itemName: string, quantity: string, price: string}> $items
     */
    private function replaceItems(Transaction $transaction, array $items): void
    {
        foreach ($transaction->getItems()->toArray() as $existing) {
            if ($existing instanceof TransactionItem) {
                $transaction->removeItem($existing);
                $this->entityManager->remove($existing);
            }
        }

        foreach ($items as $row) {
            $product = $this->productRepository->find($row['itemId']);
            if (!$product instanceof Product) {
                continue;
            }
            $category = $this->categoryCatalog->suggest($transaction->getAccount(), $product->getLabel());
            $this->categoryCatalog->assign($transaction->getAccount(), $product, $category);
            $item = new TransactionItem();
            $item->setItem($product);
            $item->setCategory($category);
            $item->setName($product->getLabel());
            $item->setSource('receipt');
            $item->setQuantity($row['quantity']);
            $item->setPrice($row['price']);
            $item->computeSum();
            $transaction->addItem($item);
        }
    }

    /**
     * @param array<string, mixed> $fields
     */
    private function rememberFiscalFields(Transaction $transaction, array $fields): void
    {
        if (!empty($fields['fn'])) {
            $transaction->setFn((string) $fields['fn']);
        }
        if (!empty($fields['fd'])) {
            $transaction->setFd((string) $fields['fd']);
        }
        if (!empty($fields['fp'])) {
            $transaction->setFp((string) $fields['fp']);
        }
        if (!empty($fields['fpd'])) {
            $transaction->setFpd((string) $fields['fpd']);
        }
    }

    /**
     * @param array<string, mixed> $ticket
     *
     * @return array{code: int|null, message: string|null}
     */
    private function check(array $ticket): array
    {
        $message = $ticket['statusDescription'] ?? null;

        return [
            'code' => isset($ticket['status']) ? (int) $ticket['status'] : 200,
            'message' => is_string($message) ? $message : null,
        ];
    }
}
