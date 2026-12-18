import { defineConfig } from "vitest/config";

// Unit tests for the pure helpers in src/lib. Playwright specs in tests/ are not Vitest tests.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
