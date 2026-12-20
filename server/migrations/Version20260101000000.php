<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20260101000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Базовая схема пользователей и учёта без категорий товаров. Существующие таблицы не пересоздаются.';
    }

    public function up(Schema $schema): void
    {
        if (!$this->tableExists('refresh_tokens')) {
            $this->addSql('CREATE TABLE refresh_tokens (id INT AUTO_INCREMENT NOT NULL, refresh_token VARCHAR(128) NOT NULL, username VARCHAR(255) NOT NULL, valid DATETIME NOT NULL, UNIQUE INDEX UNIQ_9BACE7E1C74F2195 (refresh_token), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        }
        if (!$this->tableExists('user_app_data')) {
            $this->addSql('CREATE TABLE user_app_data (id INT AUTO_INCREMENT NOT NULL, user_id INT NOT NULL, code VARCHAR(191) NOT NULL, value JSON NOT NULL, created_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\', updated_at DATETIME NOT NULL COMMENT \'(DC2Type:datetime_immutable)\', UNIQUE INDEX uniq_user_app_data_user_code (user_id, code), INDEX IDX_485032C3A76ED395 (user_id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        }
        if (!$this->tableExists('inccom_account')) {
            $this->addSql('CREATE TABLE inccom_account (id INT AUTO_INCREMENT NOT NULL, owner_id INT DEFAULT NULL, x_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, sort INT DEFAULT 100 NOT NULL, label VARCHAR(255) NOT NULL, description LONGTEXT DEFAULT NULL, currency VARCHAR(3) DEFAULT \'RUB\' NOT NULL, number VARCHAR(255) DEFAULT NULL, created_at DATETIME DEFAULT NULL, balance NUMERIC(16, 2) DEFAULT \'0.00\' NOT NULL, type VARCHAR(255) NOT NULL, icon VARCHAR(255) DEFAULT \'cards\' NOT NULL, color VARCHAR(255) DEFAULT \'#228be6\' NOT NULL, INDEX IDX_7043C03F7E3C61F9 (owner_id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        }
        if (!$this->tableExists('inccom_account_user')) {
            $this->addSql('CREATE TABLE inccom_account_user (account_id INT NOT NULL, user_id INT NOT NULL, INDEX IDX_D8692D6C9B6B5FBA (account_id), INDEX IDX_D8692D6CA76ED395 (user_id), PRIMARY KEY(account_id, user_id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        }
        if (!$this->tableExists('inccom_category')) {
            $this->addSql('CREATE TABLE inccom_category (id INT AUTO_INCREMENT NOT NULL, account_id INT DEFAULT NULL, owner_id INT DEFAULT NULL, x_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, sort INT DEFAULT 100 NOT NULL, label VARCHAR(255) NOT NULL, created_at DATETIME DEFAULT NULL, type VARCHAR(255) NOT NULL, INDEX IDX_619C269B9B6B5FBA (account_id), INDEX IDX_619C269B7E3C61F9 (owner_id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        }
        if (!$this->tableExists('inccom_product')) {
            $this->addSql('CREATE TABLE inccom_product (id INT AUTO_INCREMENT NOT NULL, user_id INT DEFAULT NULL, x_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, label VARCHAR(255) NOT NULL, description LONGTEXT DEFAULT NULL, unit VARCHAR(50) DEFAULT NULL, created_at DATETIME DEFAULT NULL, UNIQUE INDEX uniq_item_user_name (user_id, label), INDEX IDX_DE3F9236A76ED395 (user_id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        }
        if (!$this->tableExists('inccom_transaction')) {
            $this->addSql('CREATE TABLE inccom_transaction (id INT AUTO_INCREMENT NOT NULL, account_id INT DEFAULT NULL, category_id INT DEFAULT NULL, owner_id INT DEFAULT NULL, transfer_id INT DEFAULT NULL, x_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, type VARCHAR(255) NOT NULL, date DATETIME NOT NULL, amount NUMERIC(16, 2) DEFAULT \'0.00\' NOT NULL, comment LONGTEXT DEFAULT NULL, device_id INT DEFAULT NULL, mcc VARCHAR(10) DEFAULT NULL, fn VARCHAR(20) DEFAULT NULL, fpd VARCHAR(20) DEFAULT NULL, fp VARCHAR(20) DEFAULT NULL, fd VARCHAR(20) DEFAULT NULL, receipt_json JSON DEFAULT NULL, receipt_checked_at DATETIME DEFAULT NULL, is_manual_amount TINYINT(1) DEFAULT 0 NOT NULL, created_at DATETIME DEFAULT NULL, INDEX IDX_CD1156389B6B5FBA (account_id), INDEX IDX_CD11563812469DE2 (category_id), INDEX IDX_CD1156387E3C61F9 (owner_id), INDEX IDX_CD115638537048AF (transfer_id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        }
        if (!$this->tableExists('inccom_transaction_item')) {
            $this->addSql('CREATE TABLE inccom_transaction_item (id INT AUTO_INCREMENT NOT NULL, transaction_id INT NOT NULL, item_id INT NOT NULL, x_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, quantity NUMERIC(12, 3) NOT NULL, price NUMERIC(16, 2) NOT NULL, sum NUMERIC(16, 2) NOT NULL, created_at DATETIME DEFAULT NULL, INDEX IDX_5EB996782FC0CB0F (transaction_id), INDEX IDX_5EB99678126F525E (item_id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        }
        if (!$this->tableExists('inccom_transfer')) {
            $this->addSql('CREATE TABLE inccom_transfer (id INT AUTO_INCREMENT NOT NULL, from_account_id INT NOT NULL, to_account_id INT NOT NULL, author_id INT DEFAULT NULL, outgoing_transaction_id INT DEFAULT NULL, incoming_transaction_id INT DEFAULT NULL, x_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, amount NUMERIC(16, 2) NOT NULL, date DATETIME NOT NULL, comment LONGTEXT DEFAULT NULL, created_at DATETIME DEFAULT NULL, UNIQUE INDEX UNIQ_27E49C9AB29C5D53 (outgoing_transaction_id), UNIQUE INDEX UNIQ_27E49C9ABDF6AADF (incoming_transaction_id), INDEX IDX_27E49C9AB0CF99BD (from_account_id), INDEX IDX_27E49C9ABC58BDC7 (to_account_id), INDEX IDX_27E49C9AF675F31B (author_id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        }
        if (!$this->tableExists('inccom_user_fns_credential')) {
            $this->addSql('CREATE TABLE inccom_user_fns_credential (id INT AUTO_INCREMENT NOT NULL, user_id INT NOT NULL, server VARCHAR(512) NOT NULL, username VARCHAR(255) NOT NULL, master_token LONGTEXT NOT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, UNIQUE INDEX uniq_inccom_user_fns_credential_user (user_id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        }
        if (!$this->tableExists('main_user')) {
            $this->addSql('CREATE TABLE main_user (id INT AUTO_INCREMENT NOT NULL, parent_id INT DEFAULT NULL, ou_id INT DEFAULT NULL, login VARCHAR(191) NOT NULL, x_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, date_register DATETIME DEFAULT NULL, last_login DATETIME DEFAULT NULL, email VARCHAR(255) DEFAULT NULL, last_ip VARCHAR(40) DEFAULT NULL, active TINYINT(1) DEFAULT 1 NOT NULL, loocked TINYINT(1) DEFAULT 0 NOT NULL, phone VARCHAR(255) DEFAULT NULL, active_from DATETIME DEFAULT NULL, active_to DATETIME DEFAULT NULL, alias VARCHAR(255) DEFAULT NULL, first_name VARCHAR(255) DEFAULT NULL, second_name VARCHAR(255) DEFAULT NULL, patronymic VARCHAR(255) DEFAULT NULL, description LONGTEXT DEFAULT NULL, stored_hash VARCHAR(32) DEFAULT NULL, checkword VARCHAR(32) DEFAULT NULL, password VARCHAR(255) DEFAULT NULL, salt VARCHAR(255) DEFAULT NULL, gender VARCHAR(1) DEFAULT \'N\', login_attempts INT DEFAULT 0 NOT NULL, country VARCHAR(10) DEFAULT \'RU\' NOT NULL, roles JSON NOT NULL, options JSON NOT NULL, UNIQUE INDEX UNIQ_6D20E42BAA08CB10 (login), UNIQUE INDEX UNIQ_6D20E42BE7927C74 (email), UNIQUE INDEX UNIQ_6D20E42B9E1EB3D4 (stored_hash), UNIQUE INDEX UNIQ_6D20E42BDB50E026 (checkword), INDEX IDX_6D20E42B727ACA70 (parent_id), INDEX IDX_6D20E42B18A15B0D (ou_id), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        }
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException();
    }

    private function tableExists(string $table): bool
    {
        $row = $this->connection->fetchOne(
            'SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?',
            [$table],
        );

        return (int) $row > 0;
    }
}
