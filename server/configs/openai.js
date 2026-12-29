import '../env.js';
import OpenAI from "openai";

const readKey = (name) => {
  const value = process.env[name]?.trim();
  return value && !/^(your_|placeholder)/i.test(value) ? value : null;
};

const geminiKey = readKey('GEMINI_API_KEY');
const openaiKey = readKey('OPENAI_API_KEY');
const openRouterKey = readKey('OPENROUTER_API_KEY');

const provider = geminiKey
  ? {
      name: 'Gemini',
      apiKey: geminiKey,
      baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
      chatModel: 'gemini-1.5-flash',
      imageModel: 'dall-e-3',
      isOpenRouter: false
    }
  : openaiKey
    ? {
        name: 'OpenAI',
        apiKey: openaiKey,
        chatModel: 'gpt-4o-mini',
        imageModel: 'dall-e-3',
        isOpenRouter: false
      }
    : openRouterKey
      ? {
          name: 'OpenRouter',
          apiKey: openRouterKey,
          baseURL: 'https://openrouter.ai/api/v1',
          chatModel: 'openai/gpt-4o-mini',
          fallbackChatModel: 'google/gemini-2.5-flash',
          imageModel: 'openai/gpt-4o-mini',
          isOpenRouter: true
        }
      : null;

let client;
const getClient = () => {
  if (!provider) {
    const error = new Error(
      'AI generation is unavailable. Configure GEMINI_API_KEY, OPENAI_API_KEY, or OPENROUTER_API_KEY.'
    );
    error.code = 'AI_NOT_CONFIGURED';
    throw error;
  }

  if (!client) {
    console.log(`Using ${provider.name} API client.`);
    client = new OpenAI({
      apiKey: provider.apiKey,
      ...(provider.baseURL ? { baseURL: provider.baseURL } : {})
    });
  }
  return client;
};

export const openai = new Proxy({}, {
  get: (_target, property) => getClient()[property]
});
export const chatModel = provider?.chatModel || 'gpt-4o-mini';
export const fallbackChatModel = provider?.fallbackChatModel || 'google/gemini-2.5-flash';
export const isOpenRouter = provider?.isOpenRouter || false;
export const imageModel = provider?.imageModel || 'dall-e-3';
export default openai;
