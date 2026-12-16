import { MigrationInterface, QueryRunner } from 'typeorm';

export class MediaAssets1765934000000 implements MigrationInterface {
  name = 'MediaAssets1765934000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "media_assets" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "filename" character varying(255) NOT NULL,
        "originalName" character varying(255) NOT NULL,
        "mimeType" character varying(120) NOT NULL,
        "size" integer NOT NULL,
        "url" character varying(500) NOT NULL,
        "uploadedById" uuid,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_media_assets" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_media_assets_createdAt" ON "media_assets" ("createdAt")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_media_assets_createdAt"`);
    await queryRunner.query(`DROP TABLE "media_assets"`);
  }
}
