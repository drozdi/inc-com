<?php

use App\LiveKernel;

require_once dirname(__DIR__).'/src/App/bcmath_polyfill.php';
require_once dirname(__DIR__).'/vendor/autoload_runtime.php';

return function (array $context) {
    return new LiveKernel($context['APP_ENV'], (bool) $context['APP_DEBUG']);
};
