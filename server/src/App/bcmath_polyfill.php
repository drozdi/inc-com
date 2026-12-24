<?php

if (!function_exists('bcadd')) {
    require __DIR__.'/bcmath_polyfill_impl.php';
}
