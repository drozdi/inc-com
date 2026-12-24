<?php

function inccom_bc_split(string $number): array
{
    $number = trim($number);
    if ($number === '' || $number === '-' || $number === '+') {
        $number = '0';
    }
    $negative = str_starts_with($number, '-');
    $number = ltrim($number, '+-');
    if (!str_contains($number, '.')) {
        $number .= '.0';
    }
    [$int, $frac] = explode('.', $number, 2);
    $int = ltrim($int, '0');
    if ($int === '') {
        $int = '0';
    }
    $frac = rtrim($frac, '0');

    return [$negative && !($int === '0' && $frac === ''), $int, $frac];
}

function inccom_bc_scale(string $number, int $scale): string
{
    [$negative, $int, $frac] = inccom_bc_split($number);
    if ($scale <= 0) {
        $scaled = $int;
    } else {
        $frac = str_pad(substr($frac, 0, $scale), $scale, '0');
        $scaled = $int.'.'.$frac;
    }

    return ($negative ? '-' : '').$scaled;
}

function inccom_bc_to_int(string $number, int $scale): string
{
    $scaled = inccom_bc_scale($number, $scale);
    $negative = str_starts_with($scaled, '-');
    $digits = str_replace(['-', '.'], '', $scaled);
    $digits = ltrim($digits, '0');
    if ($digits === '') {
        return '0';
    }

    return ($negative ? '-' : '').$digits;
}

function inccom_bc_from_int(string $digits, int $scale): string
{
    $negative = str_starts_with($digits, '-');
    $digits = ltrim($digits, '+-');
    $digits = ltrim($digits, '0');
    if ($digits === '') {
        $digits = '0';
    }
    if ($scale <= 0) {
        return ($negative ? '-' : '').$digits;
    }
    $digits = str_pad($digits, $scale + 1, '0', STR_PAD_LEFT);
    $int = substr($digits, 0, -$scale);
    $frac = substr($digits, -$scale);

    return ($negative ? '-' : '').$int.'.'.$frac;
}

function inccom_bc_add_int(string $left, string $right): string
{
    $leftNeg = str_starts_with($left, '-');
    $rightNeg = str_starts_with($right, '-');
    $left = ltrim($left, '+-');
    $right = ltrim($right, '+-');
    if ($leftNeg === $rightNeg) {
        $sum = inccom_bc_add_unsigned($left, $right);

        return ($leftNeg ? '-' : '').$sum;
    }
    $cmp = inccom_bc_cmp_unsigned($left, $right);
    if ($cmp === 0) {
        return '0';
    }
    if ($cmp > 0) {
        $diff = inccom_bc_sub_unsigned($left, $right);

        return ($leftNeg ? '-' : '').$diff;
    }
    $diff = inccom_bc_sub_unsigned($right, $left);

    return ($rightNeg ? '-' : '').$diff;
}

function inccom_bc_cmp_unsigned(string $left, string $right): int
{
    $left = ltrim($left, '0') ?: '0';
    $right = ltrim($right, '0') ?: '0';
    if (strlen($left) !== strlen($right)) {
        return strlen($left) <=> strlen($right);
    }

    return $left <=> $right;
}

function inccom_bc_add_unsigned(string $left, string $right): string
{
    $left = strrev($left);
    $right = strrev($right);
    $max = max(strlen($left), strlen($right));
    $carry = 0;
    $out = '';
    for ($i = 0; $i < $max; ++$i) {
        $sum = $carry + (int) ($left[$i] ?? 0) + (int) ($right[$i] ?? 0);
        $out .= (string) ($sum % 10);
        $carry = intdiv($sum, 10);
    }
    if ($carry > 0) {
        $out .= (string) $carry;
    }

    return strrev($out);
}

function inccom_bc_sub_unsigned(string $left, string $right): string
{
    $left = strrev($left);
    $right = strrev($right);
    $max = strlen($left);
    $borrow = 0;
    $out = '';
    for ($i = 0; $i < $max; ++$i) {
        $diff = (int) $left[$i] - $borrow - (int) ($right[$i] ?? 0);
        if ($diff < 0) {
            $diff += 10;
            $borrow = 1;
        } else {
            $borrow = 0;
        }
        $out .= (string) $diff;
    }

    return ltrim(strrev($out), '0') ?: '0';
}

function inccom_bc_mul_unsigned(string $left, string $right): string
{
    $left = ltrim($left, '0') ?: '0';
    $right = ltrim($right, '0') ?: '0';
    if ($left === '0' || $right === '0') {
        return '0';
    }
    $result = array_fill(0, strlen($left) + strlen($right), 0);
    for ($i = strlen($left) - 1; $i >= 0; --$i) {
        for ($j = strlen($right) - 1; $j >= 0; --$j) {
            $mul = ((int) $left[$i]) * ((int) $right[$j]);
            $sum = $result[$i + $j + 1] + $mul;
            $result[$i + $j + 1] = $sum % 10;
            $result[$i + $j] += intdiv($sum, 10);
        }
    }
    $out = ltrim(implode('', $result), '0');

    return $out === '' ? '0' : $out;
}

function bcadd(string $num1, string $num2, ?int $scale = null): string
{
    $scale ??= 0;
    $sum = inccom_bc_add_int(inccom_bc_to_int($num1, $scale), inccom_bc_to_int($num2, $scale));

    return inccom_bc_from_int($sum, $scale);
}

function bcsub(string $num1, string $num2, ?int $scale = null): string
{
    $scale ??= 0;
    $right = inccom_bc_to_int($num2, $scale);
    if ($right !== '0' && !str_starts_with($right, '-')) {
        $right = '-'.$right;
    } elseif (str_starts_with($right, '-')) {
        $right = substr($right, 1);
    }
    $sum = inccom_bc_add_int(inccom_bc_to_int($num1, $scale), $right);

    return inccom_bc_from_int($sum, $scale);
}

function bcmul(string $num1, string $num2, ?int $scale = null): string
{
    $scale ??= 0;
    $left = inccom_bc_split($num1);
    $right = inccom_bc_split($num2);
    $leftScale = strlen($left[2]);
    $rightScale = strlen($right[2]);
    $product = inccom_bc_mul_unsigned(
        ltrim($left[1].$left[2], '0') ?: '0',
        ltrim($right[1].$right[2], '0') ?: '0',
    );
    $negative = $left[0] !== $right[0] && $product !== '0';
    $value = inccom_bc_from_int(($negative ? '-' : '').$product, $leftScale + $rightScale);

    return inccom_bc_scale($value, $scale);
}

function bcdiv(string $num1, string $num2, ?int $scale = null): string
{
    $scale ??= 0;
    if (bccomp($num2, '0', max($scale, 8)) === 0) {
        throw new DivisionByZeroError('Division by zero');
    }
    $left = inccom_bc_to_int($num1, $scale + 8);
    $right = inccom_bc_to_int($num2, 8);
    $negative = (str_starts_with($left, '-') !== str_starts_with($right, '-')) && $left !== '0';
    $left = ltrim($left, '+-') ?: '0';
    $right = ltrim($right, '+-') ?: '0';
    $quotient = '0';
    $remainder = '0';
    for ($i = 0, $len = strlen($left); $i < $len; ++$i) {
        $remainder = ltrim($remainder.$left[$i], '0') ?: '0';
        $digit = 0;
        while (inccom_bc_cmp_unsigned($remainder, $right) >= 0) {
            $remainder = inccom_bc_sub_unsigned($remainder, $right);
            ++$digit;
        }
        $quotient .= (string) $digit;
    }
    $quotient = ltrim($quotient, '0') ?: '0';

    return inccom_bc_from_int(($negative ? '-' : '').$quotient, $scale);
}

function bccomp(string $num1, string $num2, ?int $scale = null): int
{
    $scale ??= 0;
    $left = inccom_bc_to_int($num1, $scale);
    $right = inccom_bc_to_int($num2, $scale);
    $leftNeg = str_starts_with($left, '-');
    $rightNeg = str_starts_with($right, '-');
    if ($leftNeg !== $rightNeg) {
        return $leftNeg ? -1 : 1;
    }
    $cmp = inccom_bc_cmp_unsigned(ltrim($left, '+-'), ltrim($right, '+-'));

    return $leftNeg ? -$cmp : $cmp;
}
