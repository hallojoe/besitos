import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4391/besitos/";
export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL,
    headless: true,
    launchOptions: {
      args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    },
  },
  webServer: {
    command: "npm run preview -- --ignore-lock --port 4391 --host 127.0.0.1",
    url: baseURL,
  },
});
