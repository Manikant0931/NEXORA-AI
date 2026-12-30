
import Button from './ui/Button';
import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, X, Send, Terminal, Cpu, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import { useAuth, useUser } from '@clerk/clerk-react';
import api, { logApiFailure } from '../config/api';

const DEFAULT_WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content: `Hi there! I'm your Nexora AI System Architect & Coding Assistant.

How can I help you elevate your project today?
*   Suggest a **modern tech stack** for your scale
*   Map out a **database schema**
*   Create **Express API routes**
*   Debug a **coding issue**`
};

const getStorageKey = (userId) => (userId ? `nexora_chat_history_${userId}` : null);

const Chatbot = ({ openTrigger, setOpenTrigger }) => {
  const { getToken } = useAuth();
  const { user } = useUser();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([DEFAULT_WELCOME_MESSAGE]);
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef(null);
  const storageKey = getStorageKey(user?.id);

  // Sync with global openTrigger (from Sidebar or AiTools)
  useEffect(() => {
    if (openTrigger) {
      if (user) {
        setIsOpen(true);
      } else {
        toast.error('Please sign in to use the AI assistant.');
      }
      if (setOpenTrigger) setOpenTrigger(false);
    }
  }, [openTrigger, setOpenTrigger, user]);

  // Close drawer cleanly on sign-out
  useEffect(() => {
    if (!user) {
      setIsOpen(false);
      setInput('');
      setMessages([DEFAULT_WELCOME_MESSAGE]);
    }
  }, [user]);

  // Load chat history scoped to the signed-in user
  useEffect(() => {
    if (!storageKey) return;
    try {
      const savedChat = localStorage.getItem(storageKey);
      if (savedChat) {
        const parsed = JSON.parse(savedChat);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          return;
        }
      }
    } catch (error) {
      console.error('Failed to load chat history:', error);
    }
    setMessages([DEFAULT_WELCOME_MESSAGE]);
  }, [storageKey]);

  // Persist history safely to localStorage
  const saveHistory = (updatedMessages) => {
    setMessages(updatedMessages);
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(updatedMessages));
    } catch (error) {
      console.error('Failed to save chat history:', error);
    }
  };

  // Scroll to bottom on message updates or when drawer opens
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, isOpen]);

  const handleSend = async (e) => {
    e?.preventDefault();
    const trimmedInput = input.trim();
    if (!trimmedInput || loading) return;

    const userMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: trimmedInput
    };

    const historyForApi = messages
      .filter((m) => !m.isError && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m) => ({ role: m.role, content: m.content }));

    const updatedMessages = [...messages, userMessage];
    saveHistory(updatedMessages);
    setInput('');
    setLoading(true);

    try {
      const token = await getToken();
      if (!token) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const { data } = await api.post(
        '/api/ai/chat',
        {
          message: userMessage.content,
          history: historyForApi
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (data?.success && data.response) {
        const assistantMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: data.response
        };
        saveHistory([...updatedMessages, assistantMessage]);
      } else {
        toast.error(data?.message || 'Failed to fetch response.');
      }
    } catch (error) {
      logApiFailure('Chat request failed:', error);
      const status = error.response?.status;
      const serverMessage = error.response?.data?.message;
      const statusText = status ? ` (HTTP ${status})` : '';
      const errorDetail = serverMessage ? `${serverMessage}${statusText}` : `${error.message}${statusText}`;
      const showSetupHint = !status || status >= 500;

      const errorMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        isError: true,
        content: showSetupHint
          ? `**Connection Error:** ${errorDetail}\n\nPlease verify the backend server is reachable and an AI provider key (\`GEMINI_API_KEY\`, \`OPENROUTER_API_KEY\`, or \`OPENAI_API_KEY\`) is configured.`
          : `**Request Error:** ${errorDetail}`
      };
      saveHistory([...updatedMessages, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    saveHistory([
      {
        id: 'welcome',
        role: 'assistant',
        content: `Hi there! I'm your Nexora AI System Architect & Coding Assistant. Let me know what we are building today!`
      }
    ]);
    toast.success('Chat history cleared!');
  };

  return (
    <>
      {/* Global Floating Button - Show only if logged in and panel closed */}
      {user && !isOpen && (
        <Button
          as={motion.button}
          variant="primary"
          initial={{ scale: 0, rotate: -45 }}
          animate={{ scale: 1, rotate: 0 }}
          whileHover={{ scale: 1.1, y: -4 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setIsOpen(true)}
          aria-label="Open AI coding assistant"
          title="AI Coding Assistant"
          className="assistant-chat-trigger fixed bottom-6 right-6 z-50 flex cursor-pointer items-center justify-center rounded-2xl border p-4 transition-all duration-200 group"
        >
          <MessageSquare className="assistant-chat-icon h-5 w-5 transition-transform group-hover:rotate-6" strokeWidth={2.25} />
          {/* Pulsing indicator */}
          <span className="assistant-chat-indicator absolute right-0 top-0 h-3.5 w-3.5 animate-pulse rounded-full border-2 border-[#050508] bg-green-400"></span>
        </Button>
      )}

      {/* Slide-out Chat Panel drawer */}
      <AnimatePresence>
        {user && isOpen && (
          <motion.div
            initial={{ opacity: 0, x: 400 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 400 }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            role="dialog"
            aria-label="AI Coding Assistant"
            className="fixed top-0 right-0 bottom-0 w-full sm:w-[450px] bg-[#070614]/95 border-l border-white/10 backdrop-blur-2xl z-50 flex flex-col justify-between shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 bg-neutral-950/60 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 to-pink-500 p-[1.5px] shadow-lg shadow-purple-500/20">
                  <div className="w-full h-full rounded-xl bg-neutral-950 flex items-center justify-center">
                    <Cpu className="w-4 h-4 text-purple-400 animate-pulse" />
                  </div>
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm flex items-center gap-1.5 leading-none">
                    AI Coding Assistant
                    <CheckCircle className="w-3.5 h-3.5 text-green-400" />
                  </h3>
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">v2.0 • Online</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  onClick={clearChat}
                  className="text-[10px] text-gray-500 hover:text-red-400 transition-colors font-medium border border-white/5 bg-neutral-900/60 px-2 py-1 rounded cursor-pointer"
                  title="Clear Chat History"
                >
                  Clear History
                </Button>
                <Button
                  type="button"
                  aria-label="Close AI coding assistant"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg border border-white/5 bg-neutral-900/60 hover:bg-neutral-800 text-gray-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-black/20">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  {/* Speaker Label */}
                  <span className="text-[9px] font-mono text-slate-600 mb-1 uppercase tracking-wider px-1">
                    {msg.role === 'user' ? 'You' : 'Assistant'}
                  </span>

                  {/* Bubble Container */}
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed border ${
                      msg.role === 'user'
                        ? 'bg-purple-950/20 border-purple-500/20 text-purple-200'
                        : 'bg-neutral-900/60 border-white/5 text-gray-300'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      <div className="prose prose-invert prose-xs text-left">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Typing indicator bubble */}
              {loading && (
                <div className="flex flex-col items-start animate-pulse">
                  <span className="text-[9px] font-mono text-slate-600 mb-1 uppercase tracking-wider">Assistant</span>
                  <div className="bg-neutral-900/60 border border-white/5 rounded-2xl px-4 py-3 text-sm text-gray-500 flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-purple-400 animate-spin" />
                    <span>Analyzing system configurations...</span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Form Footer */}
            <form onSubmit={handleSend} className="p-4 bg-neutral-950/60 border-t border-white/10 flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about tech stacks, Express APIs, Docker, schemas..."
                aria-label="Message AI coding assistant"
                className="flex-1 px-4 py-3 outline-none text-xs rounded-xl border border-white/10 bg-black/40 text-white focus:bg-black focus:border-purple-500/50 transition-all shadow-inner"
                disabled={loading}
              />
              <Button
                type="submit"
                aria-label="Send message"
                disabled={input.trim() === '' || loading}
                className={`p-3 rounded-xl flex items-center justify-center transition-all ${
                  input.trim() !== '' && !loading
                    ? 'bg-purple-600 hover:bg-purple-700 text-white shadow-lg cursor-pointer'
                    : 'bg-neutral-900 text-gray-600 border border-white/5 cursor-not-allowed'
                }`}
              >
                <Send className="w-4.5 h-4.5" />
              </Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Chatbot;
