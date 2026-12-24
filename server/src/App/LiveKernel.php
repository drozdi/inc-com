<?php

namespace App;

class LiveKernel extends Kernel
{
    public function __construct(string $environment, bool $debug)
    {
        require_once __DIR__.'/bcmath_polyfill.php';
        parent::__construct($environment, $debug);
    }

    public function getCacheDir(): string
    {
        return $this->getProjectDir().'/var/cache_live/'.$this->environment;
    }
}
