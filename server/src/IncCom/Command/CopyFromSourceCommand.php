<?php

namespace IncCom\Command;

use Doctrine\DBAL\DriverManager;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

#[AsCommand(name: 'inccom:copy-from-source', description: 'Скопировать учёт в отдельную базу. Базу xos не изменяет.')]
final class CopyFromSourceCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $em,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addOption('source-url', null, InputOption::VALUE_REQUIRED, 'DATABASE_URL источника')
            ->addOption('apply', null, InputOption::VALUE_NONE, 'Записать в текущую базу, если это не xos');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $target = $this->em->getConnection();
        $database = (string) $target->fetchOne('SELECT DATABASE()');
        if ('xos' === $database) {
            $output->writeln('Отказ: текущая база xos. Подключите отдельную базу inc-com.');

            return Command::FAILURE;
        }

        $sourceUrl = $input->getOption('source-url');
        if (!is_string($sourceUrl) || '' === $sourceUrl) {
            $output->writeln('Укажите --source-url. Без --apply данные не копируются.');

            return Command::INVALID;
        }

        if (!$input->getOption('apply')) {
            $output->writeln('Текущая база '.$database.'. Добавьте --apply, чтобы скопировать учёт. База xos не используется как цель.');

            return Command::SUCCESS;
        }

        $source = DriverManager::getConnection(['url' => $sourceUrl]);
        $tables = [
            'inccom_account',
            'inccom_account_user',
            'inccom_category',
            'inccom_product',
            'inccom_account_product',
            'inccom_transfer',
            'inccom_transaction',
            'inccom_transaction_item',
            'inccom_budget',
            'inccom_budget_item',
            'inccom_user_fns_credential',
        ];
        $target->executeStatement('SET FOREIGN_KEY_CHECKS=0');
        foreach ($tables as $table) {
            $rows = $source->fetchAllAssociative('SELECT * FROM '.$table);
            $target->executeStatement('DELETE FROM '.$table);
            foreach ($rows as $row) {
                $target->insert($table, $row);
            }
            $output->writeln($table.': '.count($rows));
        }
        $target->executeStatement('SET FOREIGN_KEY_CHECKS=1');
        $output->writeln('Готово. Дерево CashFly2: php bin/console inccom:import-cashfly --apply');

        return Command::SUCCESS;
    }
}
