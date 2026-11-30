<?php

namespace IncCom\Service;

/**
 * Extracts line items from FNS getTicket JSON (various shapes).
 */
final class ReceiptJsonParser
{
    /**
     * @param array<string, mixed> $receipt
     *
     * @return list<array{name: string, quantity: string, price: string}>
     */
    public function extractItems(array $receipt): array
    {
        $best = [];
        foreach ($this->candidateLists($this->unwrap($receipt)) as $rows) {
            $parsed = [];
            foreach ($rows as $row) {
                if (!is_array($row)) {
                    continue;
                }
                $item = $this->parseRow($row);
                if (null !== $item) {
                    $parsed[] = $item;
                }
            }
            if (count($parsed) > count($best)) {
                $best = $parsed;
            }
        }

        return $best;
    }

    /**
     * @param array<string, mixed> $node
     *
     * @return list<list<mixed>>
     */
    private function candidateLists(array $node): array
    {
        $found = [];
        foreach ($node as $value) {
            $value = $this->unwrap($value);
            if (!is_array($value)) {
                continue;
            }
            if ($this->looksLikeItemList($value)) {
                $found[] = array_values($value);
            }
            $found = [...$found, ...$this->candidateLists($value)];
        }

        return $found;
    }

    private function looksLikeItemList(array $value): bool
    {
        if ($value === []) {
            return false;
        }
        $rows = array_is_list($value) ? $value : array_values($value);
        $hits = 0;
        foreach ($rows as $row) {
            if (is_array($row) && $this->rowName($row) !== '') {
                ++$hits;
            }
        }

        return $hits > 0;
    }

    /**
     * @return array<string, mixed>|mixed
     */
    private function unwrap(mixed $value): mixed
    {
        if (!is_string($value)) {
            return $value;
        }
        $trimmed = trim($value);
        if ($trimmed === '' || ($trimmed[0] !== '{' && $trimmed[0] !== '[')) {
            return $value;
        }
        try {
            $decoded = json_decode($trimmed, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return $value;
        }

        return is_array($decoded) ? $decoded : $value;
    }

    /**
     * @param array<string, mixed> $row
     *
     * @return array{name: string, quantity: string, price: string}|null
     */
    private function parseRow(array $row): ?array
    {
        $name = $this->rowName($row);
        if ('' === $name) {
            return null;
        }

        $quantity = $this->toDecimalQuantity($row['quantity'] ?? $row['qty'] ?? 1);
        if (bccomp($quantity, '0', 3) <= 0) {
            return null;
        }

        $sumRaw = $row['sum'] ?? $row['amount'] ?? null;
        $priceRaw = $row['price'] ?? null;

        if (null !== $sumRaw && '' !== $sumRaw) {
            $sum = $this->toMoney($sumRaw);
            $price = bccomp($quantity, '0', 3) === 0
                ? '0.00'
                : bcdiv($sum, $quantity, 2);
        } elseif (null !== $priceRaw && '' !== $priceRaw) {
            $price = $this->toMoney($priceRaw);
        } else {
            return null;
        }

        if (bccomp($price, '0', 2) < 0) {
            return null;
        }

        return [
            'name' => mb_substr($name, 0, 255),
            'quantity' => $quantity,
            'price' => $price,
        ];
    }

    /**
     * @param array<string, mixed> $row
     */
    private function rowName(array $row): string
    {
        foreach (['name', 'productName', 'title', 'text', 'label', 'goodName', 'item'] as $key) {
            $value = $row[$key] ?? null;
            if (is_string($value) && '' !== trim($value)) {
                return trim($value);
            }
        }

        return '';
    }

    private function toDecimalQuantity(mixed $value): string
    {
        if (is_string($value)) {
            $value = str_replace(',', '.', trim($value));
        }
        $num = (float) $value;
        if ($num <= 0) {
            return '0.000';
        }

        return number_format($num, 3, '.', '');
    }

    /**
     * FNS often sends kopecks as integers (e.g. 12550 = 125.50).
     */
    private function toMoney(mixed $value): string
    {
        if (is_string($value)) {
            $trimmed = str_replace(',', '.', trim($value));
            if (str_contains($trimmed, '.')) {
                return number_format((float) $trimmed, 2, '.', '');
            }
            if (ctype_digit(ltrim($trimmed, '-'))) {
                $int = (int) $trimmed;

                return number_format($int / 100, 2, '.', '');
            }

            return number_format((float) $trimmed, 2, '.', '');
        }

        if (is_int($value)) {
            return number_format($value / 100, 2, '.', '');
        }

        if (is_float($value)) {
            // Heuristic: large float without needing kopecks is rare; treat as rubles
            return number_format($value, 2, '.', '');
        }

        return '0.00';
    }
}
