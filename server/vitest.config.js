import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/*.integration.test.js"],
    testTimeout: 10000,
    hookTimeout: 10000,
    env: {
      NODE_ENV: "test",
      GEMINI_API_KEY: "test-gemini-key",
      OPENROUTER_API_KEY: "test-openrouter-key",
      OPENAI_API_KEY: "test-openai-key",
      RAZORPAY_WEBHOOK_SECRET: "test-razorpay-webhook-secret"
    }
  }
});
