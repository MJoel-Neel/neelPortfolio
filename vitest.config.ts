import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    globalSetup: ["tests/global-setup.ts"],
    fileParallelism: false,
    testTimeout: 20000,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://neel:neel@localhost:5432/neel_test",
      APP_SECRET: "test-secret-test-secret-test-secret-123456",
      SITE_URL: "http://localhost:3000",
      NODE_ENV: "test",
      SMTP_HOST: "smtp.invalid",
      SMTP_PORT: "587",
      SMTP_USER: "u",
      SMTP_PASS: "p",
      SMTP_FROM: "from@example.com",
      MAIL_TO: "to@example.com",
    },
  },
});
