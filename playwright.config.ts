import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";

const systemChrome = "/opt/google/chrome/chrome";
process.env.TITIPAN_TEST_ADMIN ??= `ui-${randomUUID()}@example.invalid`;
process.env.TITIPAN_TEST_PASSWORD ??= randomUUID();
export default defineConfig({
  testDir: "./tests", outputDir: "./test-results", workers: 1, reporter: "line",
  timeout: 80000, expect: { timeout: 9000 },
  use: {
    baseURL: "http://127.0.0.1:3418",
    launchOptions: { args: ["--use-fake-device-for-media-stream"], executablePath: process.env.CHROME_BIN || (existsSync(systemChrome) ? systemChrome : undefined) },
  },
  webServer: [
    {command:"go run -tags=integration ./cmd/uitest",cwd:"../backend",url:"http://127.0.0.1:8418/api/me",reuseExistingServer:false},
    {command:"npx --no-install next dev --hostname 127.0.0.1 --port 3418",url:"http://127.0.0.1:3418",env:{TITIPAN_UI_TEST:"1",NEXT_TELEMETRY_DISABLED:"1"},reuseExistingServer:false},
  ],
});
