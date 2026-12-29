const OpenAI = require("openai");
const path = require("node:path");

require("dotenv").config({
  path: path.resolve(__dirname, "../../.env.local"),
  quiet: true
});
require("dotenv").config({
  path: path.resolve(__dirname, "../.env"),
  quiet: true
});

let client;
const getClient = () => {
  if (client) return client;

  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const useOpenAI = Boolean(openAiKey && !/^(your_|placeholder)/i.test(openAiKey));
  const apiKey = useOpenAI
    ? openAiKey
    : openRouterKey && !/^(your_|placeholder)/i.test(openRouterKey)
      ? openRouterKey
      : null;

  if (!apiKey) {
    const error = new Error("AI generation is not configured.");
    error.code = "AI_NOT_CONFIGURED";
    throw error;
  }

  client = new OpenAI({
    apiKey,
    ...(!useOpenAI ? { baseURL: "https://openrouter.ai/api/v1" } : {})
  });
  return client;
};

module.exports = new Proxy({}, {
  get: (_target, property) => getClient()[property]
});
