const OpenAI = require("openai");

const apiKey = process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY;
if (!apiKey) {
  throw new Error("Set OPENAI_API_KEY or OPENROUTER_API_KEY in the server environment.");
}
const baseURL = process.env.OPENAI_API_KEY ? undefined : "https://openrouter.ai/api/v1";

const openai = new OpenAI({
  apiKey: apiKey,
  baseURL: baseURL,
});

module.exports = openai;
