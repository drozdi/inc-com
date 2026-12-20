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
            ->addOption('apply', null, InputOption::VALUE_NONE, 'Записать в текущую базу, если это не xos')
            ->addOption('replace', null, InputOption::VALUE_NONE, 'Очистить целевые таблицы перед записью');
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
        $replace = (bool) $input->getOption('replace');
        $userIds = $source->fetchFirstColumn(
            'SELECT owner_id FROM inccom_account WHERE owner_id IS NOT NULL
             UNION SELECT user_id FROM inccom_account_user
             UNION SELECT author_id FROM inccom_transaction WHERE author_id IS NOT NULL'
        );
        $target->beginTransaction();
        $target->executeStatement('SET FOREIGN_KEY_CHECKS=0');
        if ($userIds !== []) {
            $idList = implode(',', array_map('intval', $userIds));
            $users = $source->fetchAllAssociative('SELECT * FROM main_user WHERE id IN ('.$idList.')');
            if ($replace) {
                $target->executeStatement('DELETE FROM main_user WHERE id IN ('.$idList.')');
            }
            foreach ($users as $row) {
                $target->insert('main_user', $row);
            }
            $output->writeln('main_user: '.count($users));
            $settings = $source->fetchAllAssociative(
                "SELECT * FROM user_app_data WHERE code LIKE 'inccom.%' AND user_id IN (".$idList.')'
            );
            if ($replace) {
                $target->executeStatement("DELETE FROM user_app_data WHERE code LIKE 'inccom.%' AND user_id IN (".$idList.')');
            }
            foreach ($settings as $row) {
                $target->insert('user_app_data', $row);
            }
            $output->writeln('user_app_data: '.count($settings));
        }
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
        foreach ($tables as $table) {
            $rows = $source->fetchAllAssociative('SELECT * FROM '.$table);
            if ($replace) {
                $target->executeStatement('DELETE FROM '.$table);
            }
            foreach ($rows as $row) {
                $target->insert($table, $row);
            }
            $output->writeln($table.': '.count($rows));
        }
        $target->executeStatement('SET FOREIGN_KEY_CHECKS=1');
        $target->commit();
        $output->writeln('Готово. Дерево CashFly2: php bin/console inccom:import-cashfly --apply');

        return Command::SUCCESS;
    }
}
