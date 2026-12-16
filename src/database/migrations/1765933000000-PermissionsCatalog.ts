import { MigrationInterface, QueryRunner } from 'typeorm';

export class PermissionsCatalog1765933000000 implements MigrationInterface {
  name = 'PermissionsCatalog1765933000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "permissions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "code" character varying(100) NOT NULL,
        "name" character varying(150) NOT NULL,
        "module" character varying(80) NOT NULL,
        "description" text,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_permissions_code" UNIQUE ("code"),
        CONSTRAINT "PK_permissions" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "role_permissions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "role" "public"."users_role_enum" NOT NULL,
        "permissionId" uuid NOT NULL,
        CONSTRAINT "UQ_role_permissions_role_permission" UNIQUE ("role", "permissionId"),
        CONSTRAINT "PK_role_permissions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_role_permissions_permission" FOREIGN KEY ("permissionId")
          REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "user_permissions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "userId" uuid NOT NULL,
        "permissionId" uuid NOT NULL,
        CONSTRAINT "UQ_user_permissions_user_permission" UNIQUE ("userId", "permissionId"),
        CONSTRAINT "PK_user_permissions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_user_permissions_user" FOREIGN KEY ("userId")
          REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_user_permissions_permission" FOREIGN KEY ("permissionId")
          REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "user_permissions"`);
    await queryRunner.query(`DROP TABLE "role_permissions"`);
    await queryRunner.query(`DROP TABLE "permissions"`);
  }
}
