// Prisma configuration. Migrations run as the database owner role.
// Read docs/DATA_MODEL.md and the kinlore-migration skill before you change the schema.
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("KINLORE_MIGRATION_DATABASE_URL"),
  },
});
