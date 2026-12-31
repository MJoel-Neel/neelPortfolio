import { defineConfig } from "drizzle-kit";

import "dotenv/config"; // drizzle-kit ne lit pas .env tout seul

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "postgres://neel:neel@localhost:5432/neel_portfolio" },
});
