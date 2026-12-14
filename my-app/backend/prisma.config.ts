import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "config/prisma/schema.prisma",
  migrations: {
    path: "config/prisma/migrations",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
