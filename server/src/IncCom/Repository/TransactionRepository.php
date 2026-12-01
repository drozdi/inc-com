<?php

namespace IncCom\Repository;

use AbstractRepository;
use IncCom\Entity\Transaction;
use IncCom\Enum\TransactionType;

use Doctrine\DBAL\Connection;
use Doctrine\ORM\QueryBuilder;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends AbstractRepository<Transaction>
 *
 * @method Transaction|null find($id, $lockMode = null, $lockVersion = null)
 * @method Transaction|null findOneBy(array $criteria, array $orderBy = null)
 * @method Transaction[]    findAll()
 * @method Transaction[]    findBy(array $criteria, array $orderBy = null, $limit = null, $offset = null)
 */
class TransactionRepository extends AbstractRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Transaction::class);
    }

    protected function filter($query, array $filters = [], string $n = "en"): QueryBuilder
    {
        $authorFilter = $filters['author'] ?? $filters['owner'] ?? null;
        if (array_key_exists('author', $filters) || array_key_exists('owner', $filters)) {
            if (null === $authorFilter) {
                $query->andWhere($n.'.author IS NULL');
            } elseif (is_int($authorFilter) && $authorFilter > 0) {
                $query->andWhere($this->fieldVal($n.".author", $authorFilter));
            }
        }
        unset($filters['owner'], $filters['author']);

        if (array_key_exists('account', $filters)) {
            $accountId = (int) $filters['account'];
            unset($filters['account']);
            if ($accountId > 0) {
                $query->andWhere($query->expr()->eq("IDENTITY({$n}.account)", ':txnAccountId'));
                $query->setParameter('txnAccountId', $accountId);
            }
        }

        if (array_key_exists('accounts', $filters)) {
            $rawAccountIds = $filters['accounts'];
            unset($filters['accounts']);
            $accountIds = [];
            if (is_array($rawAccountIds)) {
                foreach ($rawAccountIds as $rawAccountId) {
                    $id = (int) $rawAccountId;
                    if ($id > 0) {
                        $accountIds[$id] = $id;
                    }
                }
            }
            $accountIds = array_values($accountIds);
            if ($accountIds === []) {
                $query->andWhere('1 = 0');
            } else {
                $query->andWhere("IDENTITY({$n}.account) IN (:txnAccountIds)");
                $query->setParameter('txnAccountIds', $accountIds, Connection::PARAM_INT_ARRAY);
            }
        }

        if (array_key_exists('category', $filters)) {
            $categoryId = (int) $filters['category'];
            unset($filters['category']);
            if ($categoryId > 0) {
                $query->andWhere($query->expr()->eq("IDENTITY({$n}.category)", ':txnCategoryId'));
                $query->setParameter('txnCategoryId', $categoryId);
            }
        }

        if (!empty($filters['dateFrom'])) {
            $query->andWhere($n.'.date >= :txnDateFrom');
            $query->setParameter('txnDateFrom', new \DateTime((string) $filters['dateFrom']));
            unset($filters['dateFrom']);
        }

        if (!empty($filters['dateTo'])) {
            $query->andWhere($n.'.date <= :txnDateTo');
            $query->setParameter('txnDateTo', new \DateTime((string) $filters['dateTo']));
            unset($filters['dateTo']);
        }

        return parent::filter($query, $filters, $n);
    }

    public function save(Transaction $entity, bool $flush = false): void
    {
        if (!(bool)$entity->getId()) {
            $this->getEntityManager()->persist($entity);
        }

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function remove(Transaction $entity, bool $flush = false): void
    {
        $this->getEntityManager()->remove($entity);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    /**
     * Absolute expense amount for the whole period, grouped by category.
     * Transfers are excluded. An empty account list matches nothing.
     *
     * @param list<int> $accountIds
     *
     * @return array{total: string, uncategorized: string, categories: array<string, string>}
     */
    public function sumAbsoluteExpenseByCategory(
        array $accountIds,
        \DateTimeInterface $dateFrom,
        \DateTimeInterface $dateTo,
    ): array {
        $ids = [];
        foreach ($accountIds as $rawAccountId) {
            $id = (int) $rawAccountId;
            if ($id > 0) {
                $ids[$id] = $id;
            }
        }
        $ids = array_values($ids);
        if ($ids === []) {
            return [
                'total' => '0.00',
                'uncategorized' => '0.00',
                'categories' => [],
            ];
        }

        $query = $this->createQueryBuilder('t')
            ->select('IDENTITY(t.category) AS categoryId')
            ->addSelect('COALESCE(SUM(ABS(t.amount)), 0) AS spent')
            ->andWhere('t.type = :expenseType')
            ->andWhere('t.transfer IS NULL')
            ->andWhere('t.date >= :dateFrom')
            ->andWhere('t.date <= :dateTo')
            ->setParameter('expenseType', TransactionType::Expense)
            ->setParameter('dateFrom', $dateFrom)
            ->setParameter('dateTo', $dateTo)
            ->groupBy('t.category');

        if (count($ids) === 1) {
            $query->andWhere('IDENTITY(t.account) = :txnAccountId')
                ->setParameter('txnAccountId', $ids[0]);
        } else {
            $query->andWhere('IDENTITY(t.account) IN (:txnAccountIds)')
                ->setParameter('txnAccountIds', $ids, Connection::PARAM_INT_ARRAY);
        }

        $total = '0.00';
        $uncategorized = '0.00';
        $categories = [];
        foreach ($query->getQuery()->getScalarResult() as $row) {
            if (!is_array($row)) {
                continue;
            }
            $spent = $this->normalizeMoney($row['spent'] ?? 0);
            $total = bcadd($total, $spent, 2);
            $categoryRaw = $row['categoryId'] ?? null;
            if ($categoryRaw === null || $categoryRaw === '') {
                $uncategorized = bcadd($uncategorized, $spent, 2);
                continue;
            }
            $categories[(string) (int) $categoryRaw] = $spent;
        }

        return [
            'total' => $total,
            'uncategorized' => $uncategorized,
            'categories' => $categories,
        ];
    }

    private function normalizeMoney(mixed $value): string
    {
        if (!is_numeric($value)) {
            return '0.00';
        }

        return bcadd((string) $value, '0', 2);
    }
}
