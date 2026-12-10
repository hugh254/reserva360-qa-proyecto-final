const { defineConfig } = require("vitest/config");

module.exports = defineConfig({
  test: {
    include: ["tests/**/*.test.js"],
    exclude: ["tests/e2e/**", "node_modules/**"],
    testTimeout: 20000,
    hookTimeout: 20000,
    fileParallelism: false
  }
});
