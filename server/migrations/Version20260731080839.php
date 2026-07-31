<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260731080839 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE main_file (id INT AUTO_INCREMENT NOT NULL, created_by INT DEFAULT NULL, modified_by INT DEFAULT NULL, x_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, date_upload DATETIME NOT NULL, module VARCHAR(255) NOT NULL, width INT DEFAULT 0 NOT NULL, height INT DEFAULT 0 NOT NULL, file_size int(18) NOT NULL, content_type VARCHAR(255) NOT NULL, sub_dir VARCHAR(255) NOT NULL, file_name VARCHAR(255) NOT NULL, original_name VARCHAR(255) NOT NULL, description LONGTEXT DEFAULT NULL, external_id VARCHAR(191) DEFAULT NULL, UNIQUE INDEX UNIQ_6C2C04729F75D7B0 (external_id), INDEX IDX_6C2C0472DE12AB56 (created_by), INDEX IDX_6C2C047225F94802 (modified_by), PRIMARY KEY(id)) DEFAULT CHARACTER SET utf8mb4 COLLATE `utf8mb4_unicode_ci` ENGINE = InnoDB');
        $this->addSql('ALTER TABLE main_file ADD CONSTRAINT FK_6C2C0472DE12AB56 FOREIGN KEY (created_by) REFERENCES main_user (id) ON DELETE SET NULL');
        $this->addSql('ALTER TABLE main_file ADD CONSTRAINT FK_6C2C047225F94802 FOREIGN KEY (modified_by) REFERENCES main_user (id) ON DELETE SET NULL');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE main_file DROP FOREIGN KEY FK_6C2C0472DE12AB56');
        $this->addSql('ALTER TABLE main_file DROP FOREIGN KEY FK_6C2C047225F94802');
        $this->addSql('DROP TABLE main_file');
    }
}
