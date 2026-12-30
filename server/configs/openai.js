import '../env.js';
import OpenAI from "openai";

const readKey = (name) => {
  const value = process.env[name]?.trim();
  return value && !/^(your_|placeholder)/i.test(value) ? value : null;
};

const geminiKey = readKey('GEMINI_API_KEY');
const openaiKey = readKey('OPENAI_API_KEY');
const openRouterKey = readKey('OPENROUTER_API_KEY');

const providers = [
  geminiKey && {
    name: 'Gemini',
    apiKey: geminiKey,
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    chatModel: 'gemini-3.5-flash-lite',
    imageModel: null,
    isOpenRouter: false
  },
  openRouterKey && {
    name: 'OpenRouter',
    apiKey: openRouterKey,
    baseURL: 'https://openrouter.ai/api/v1',
    chatModel: 'openai/gpt-4o-mini',
    fallbackChatModel: 'google/gemini-2.5-flash',
    imageModel: null,
    isOpenRouter: true
  },
  openaiKey && {
    name: 'OpenAI',
    apiKey: openaiKey,
    chatModel: 'gpt-4o-mini',
    imageModel: 'dall-e-3',
    isOpenRouter: false
  }
].filter(Boolean);

const provider = providers[0] || null;
const clients = new Map();

const createNotConfiguredError = () => {
  const error = new Error(
    'AI generation is unavailable. Configure GEMINI_API_KEY, OPENAI_API_KEY, or OPENROUTER_API_KEY.'
  );
  error.code = 'AI_NOT_CONFIGURED';
  return error;
};

const getClientForProvider = (targetProvider) => {
  if (!targetProvider) {
    throw createNotConfiguredError();
  }

  let instance = clients.get(targetProvider.name);
  if (!instance) {
    console.log(`Using ${targetProvider.name} API client.`);
    instance = new OpenAI({
      apiKey: targetProvider.apiKey,
      ...(targetProvider.baseURL ? { baseURL: targetProvider.baseURL } : {})
    });
    clients.set(targetProvider.name, instance);
  }
  return instance;
};

const getClient = () => getClientForProvider(provider);

export const createChatCompletion = async (params) => {
  if (!providers.length) {
    throw createNotConfiguredError();
  }

  let lastError;
  for (let i = 0; i < providers.length; i += 1) {
    const activeProvider = providers[i];
    const activeClient = getClientForProvider(activeProvider);
    const modelsToTry = [
      i === 0 && params.model ? params.model : activeProvider.chatModel,
      activeProvider.fallbackChatModel
    ].filter((model, index, list) => model && list.indexOf(model) === index);

    for (const model of modelsToTry) {
      try {
        return await activeClient.chat.completions.create({
          ...params,
          model
        });
      } catch (err) {
        lastError = err;
        console.warn(
          `${activeProvider.name} (${model}) chat request failed:`,
          err?.status || err?.code || err?.name || 'UNKNOWN_ERROR'
        );
      }
    }
  }

  throw lastError;
};

export const openai = new Proxy({}, {
  get: (_target, property) => getClient()[property]
});
export const chatModel = provider?.chatModel || 'gemini-3.5-flash-lite';
export const fallbackChatModel = provider?.fallbackChatModel || 'openai/gpt-4o-mini';
export const isOpenRouter = provider?.isOpenRouter || false;
export const isOpenAIProvider = provider?.name === 'OpenAI';
export const imageModel = provider?.imageModel || 'dall-e-3';
export default openai;
