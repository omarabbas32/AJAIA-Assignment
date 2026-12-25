import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  use: { channel: process.env.BROWSER_CHANNEL },
  timeout: 60000,
});
