
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  Copy,
  Check,
  RotateCcw,
  Maximize2,
  Minimize2,
  GripVertical,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import { useAuth, useUser } from '@clerk/clerk-react';
import Button from './ui/Button';
import api, { logApiFailure } from '../config/api';

const DEFAULT_PANEL_WIDTH = 460;
const MIN_PANEL_WIDTH = 360;
const MAX_PANEL_WIDTH_CAP = 1120;
const PANEL_WIDTH_STORAGE_KEY = 'nexora_chat_panel_width';

const STARTER_PROMPTS = [
  'Design a MongoDB schema for a task API',
  'Suggest a scalable Node.js folder structure',
  'Compare Postgres vs MongoDB for my app',
];

const DEFAULT_WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content: `Hi! I'm your **Nexora AI** coding and architecture assistant.

I can help you:
- Choose a **tech stack** for your project scale
- Design **database schemas** and **Express API routes**
- Debug errors, refactor code, and plan deployments`
};

const getStorageKey = (userId) => (userId ? `nexora_chat_history_${userId}` : null);

const getMaxPanelWidth = () => {
  if (typeof window === 'undefined') return MAX_PANEL_WIDTH_CAP;
  return Math.max(MIN_PANEL_WIDTH, Math.min(window.innerWidth - 32, MAX_PANEL_WIDTH_CAP));
};

const clampPanelWidth = (width) => {
  const numeric = Number(width);
  if (!Number.isFinite(numeric)) return DEFAULT_PANEL_WIDTH;
  return Math.round(Math.min(Math.max(numeric, MIN_PANEL_WIDTH), getMaxPanelWidth()));
};

const readSavedPanelWidth = () => {
  if (typeof window === 'undefined') return DEFAULT_PANEL_WIDTH;
  try {
    const saved = window.localStorage.getItem(PANEL_WIDTH_STORAGE_KEY);
    if (saved) return clampPanelWidth(saved);
  } catch {
    // Ignore storage read failures (e.g. private browsing)
  }
  return clampPanelWidth(DEFAULT_PANEL_WIDTH);
};

const useIsCompactViewport = () => {
  const [isCompact, setIsCompact] = useState(() => (
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  ));

  useEffect(() => {
    const handleResize = () => setIsCompact(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return isCompact;
};

const CopyIconButton = ({ text, label = 'Copy', className = '' }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error('Could not copy to clipboard.');
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={label}
      className={`chatbot-copy-btn ${className}`.trim()}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
};

const CodeBlock = ({ className = '', children }) => {
  const codeText = String(children).replace(/\n$/, '');
  const languageMatch = /language-([\w-]+)/.exec(className);
  const language = languageMatch ? languageMatch[1] : 'code';

  return (
    <div className="chatbot-code-block">
      <div className="chatbot-code-header">
        <span className="chatbot-code-lang">{language}</span>
        <CopyIconButton text={codeText} label={`Copy ${language} code`} />
      </div>
      <div className="chatbot-code-scroll">
        <pre className="chatbot-code-pre">
          <code className={className}>{codeText}</code>
        </pre>
      </div>
    </div>
  );
};

const markdownComponents = {
  pre: ({ children }) => <>{children}</>,
  code: ({ className, children, ...props }) => {
    const content = String(children);
    const isBlock = Boolean(className) || content.includes('\n');
    if (isBlock) {
      return <CodeBlock className={className}>{children}</CodeBlock>;
    }
    return (
      <code className="chatbot-inline-code" {...props}>
        {children}
      </code>
    );
  },
  h1: ({ children }) => <h1 className="chatbot-md-h1">{children}</h1>,
  h2: ({ children }) => <h2 className="chatbot-md-h2">{children}</h2>,
  h3: ({ children }) => <h3 className="chatbot-md-h3">{children}</h3>,
  h4: ({ children }) => <h4 className="chatbot-md-h4">{children}</h4>,
  p: ({ children }) => <p className="chatbot-md-p">{children}</p>,
  ul: ({ children }) => <ul className="chatbot-md-ul">{children}</ul>,
  ol: ({ children }) => <ol className="chatbot-md-ol">{children}</ol>,
  li: ({ children }) => <li className="chatbot-md-li">{children}</li>,
  hr: () => <hr className="chatbot-md-hr" />,
  blockquote: ({ children }) => <blockquote className="chatbot-md-blockquote">{children}</blockquote>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer" className="chatbot-md-link">
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="chatbot-md-table-wrap">
      <table className="chatbot-md-table">{children}</table>
    </div>
  ),
};

const Chatbot = ({ openTrigger, setOpenTrigger }) => {
  const { getToken } = useAuth();
  const { user } = useUser();
  const isCompact = useIsCompactViewport();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([DEFAULT_WELCOME_MESSAGE]);
  const [loading, setLoading] = useState(false);
  const [panelWidth, setPanelWidth] = useState(readSavedPanelWidth);
  const [isResizing, setIsResizing] = useState(false);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const dragStateRef = useRef(null);
  const panelWidthRef = useRef(panelWidth);
  const storageKey = getStorageKey(user?.id);

  useEffect(() => {
    panelWidthRef.current = panelWidth;
  }, [panelWidth]);

  const persistPanelWidth = useCallback((width) => {
    try {
      window.localStorage.setItem(PANEL_WIDTH_STORAGE_KEY, String(width));
    } catch {
      // Ignore storage write failures
    }
  }, []);

  // Re-clamp width when viewport shrinks
  useEffect(() => {
    const handleResize = () => {
      setPanelWidth((current) => clampPanelWidth(current));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Pointer drag resizing for left edge handle
  const handleResizePointerDown = useCallback((event) => {
    if (isCompact) return;
    if (event.button !== undefined && event.button !== 0) return;

    event.preventDefault();
    dragStateRef.current = {
      startX: event.clientX,
      startWidth: panelWidthRef.current,
    };
    setIsResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, [isCompact]);

  useEffect(() => {
    if (!isResizing) return undefined;

    const handlePointerMove = (event) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const nextWidth = clampPanelWidth(drag.startWidth + (drag.startX - event.clientX));
      setPanelWidth(nextWidth);
    };

    const stopResizing = () => {
      if (!dragStateRef.current) return;
      dragStateRef.current = null;
      setIsResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      persistPanelWidth(panelWidthRef.current);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopResizing);
    window.addEventListener('pointercancel', stopResizing);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResizing);
      window.removeEventListener('pointercancel', stopResizing);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, persistPanelWidth]);

  const toggleExpandedWidth = useCallback(() => {
    const expandedTarget = clampPanelWidth(Math.min(window.innerWidth - 64, 780));
    const nextWidth = panelWidthRef.current >= expandedTarget - 24
      ? clampPanelWidth(DEFAULT_PANEL_WIDTH)
      : expandedTarget;
    setPanelWidth(nextWidth);
    persistPanelWidth(nextWidth);
  }, [persistPanelWidth]);

  const handleResizeKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const next = clampPanelWidth(panelWidth + 32);
      setPanelWidth(next);
      persistPanelWidth(next);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = clampPanelWidth(panelWidth - 32);
      setPanelWidth(next);
      persistPanelWidth(next);
    } else if (event.key === 'Home') {
      event.preventDefault();
      const next = clampPanelWidth(DEFAULT_PANEL_WIDTH);
      setPanelWidth(next);
      persistPanelWidth(next);
    }
  };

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

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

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

  // Auto-size composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input, isOpen]);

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

  const sendMessage = async (rawText) => {
    const trimmedInput = rawText.trim();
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

  const handleSend = (event) => {
    event?.preventDefault();
    sendMessage(input);
  };

  const handleComposerKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage(input);
    }
  };

  const clearChat = () => {
    saveHistory([DEFAULT_WELCOME_MESSAGE]);
    toast.success('Started a new chat.');
  };

  const isExpanded = !isCompact && panelWidth >= clampPanelWidth(Math.min(
    typeof window !== 'undefined' ? window.innerWidth - 64 : 780,
    780
  )) - 24;
  const showStarterPrompts = messages.length === 1 && messages[0]?.id === 'welcome' && !loading;

  return (
    <>
      {/* Global Floating Button - Show only if logged in and panel closed */}
      {user && !isOpen && (
        <Button
          as={motion.button}
          variant="primary"
          initial={{ scale: 0, rotate: -45 }}
          animate={{ scale: 1, rotate: 0 }}
          whileHover={{ scale: 1.08, y: -3 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setIsOpen(true)}
          aria-label="Open AI coding assistant"
          title="AI Coding Assistant"
          className="assistant-chat-trigger fixed bottom-6 right-6 z-50 flex cursor-pointer items-center justify-center rounded-2xl border p-3.5 transition-all duration-200 group"
        >
          <MessageSquare className="assistant-chat-icon h-5 w-5 transition-transform group-hover:rotate-6" strokeWidth={2.25} />
          <span className="assistant-chat-indicator absolute right-0 top-0 h-3 w-3 rounded-full border-2 bg-emerald-400" />
        </Button>
      )}

      {/* Slide-out Resizable Chat Drawer */}
      <AnimatePresence>
        {user && isOpen && (
          <>
            {isCompact && (
              <motion.button
                type="button"
                aria-label="Close AI coding assistant backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsOpen(false)}
                className="chatbot-backdrop"
              />
            )}

            <motion.aside
              initial={{ opacity: 0, x: isCompact ? '100%' : panelWidth }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: isCompact ? '100%' : panelWidth }}
              transition={{ type: 'spring', damping: 30, stiffness: 280 }}
              role="dialog"
              aria-label="AI Coding Assistant"
              style={isCompact ? { width: '100vw' } : { width: `${panelWidth}px` }}
              className={`chatbot-drawer ${isResizing ? 'chatbot-drawer-resizing' : ''}`}
            >
              {/* Left-edge Drag Resize Handle (Desktop / Tablet) */}
              {!isCompact && (
                <div
                  role="separator"
                  tabIndex={0}
                  aria-orientation="vertical"
                  aria-label="Drag to resize AI assistant width"
                  aria-valuenow={panelWidth}
                  aria-valuemin={MIN_PANEL_WIDTH}
                  aria-valuemax={getMaxPanelWidth()}
                  title="Drag to resize · Double-click to expand"
                  onPointerDown={handleResizePointerDown}
                  onDoubleClick={toggleExpandedWidth}
                  onKeyDown={handleResizeKeyDown}
                  className={`chatbot-resize-handle ${isResizing ? 'chatbot-resize-handle-active' : ''}`}
                >
                  <span className="chatbot-resize-grip" aria-hidden="true">
                    <GripVertical className="h-3.5 w-3.5" />
                  </span>
                </div>
              )}

              {/* Header */}
              <header className="chatbot-header">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="chatbot-avatar-badge">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="chatbot-title truncate">AI Assistant</h3>
                    <div className="chatbot-subtitle">
                      <span className="chatbot-status-dot" aria-hidden="true" />
                      <span>Ready to help</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {!isCompact && (
                    <button
                      type="button"
                      onClick={toggleExpandedWidth}
                      aria-label={isExpanded ? 'Restore default width' : 'Expand assistant width'}
                      title={isExpanded ? 'Restore width' : 'Expand width'}
                      className="chatbot-icon-btn"
                    >
                      {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={clearChat}
                    aria-label="New chat"
                    title="New chat"
                    className="chatbot-icon-btn"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Close AI coding assistant"
                    title="Close (Esc)"
                    className="chatbot-icon-btn"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </header>

              {/* Messages Scroll Area */}
              <div className="chatbot-messages custom-scrollbar">
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`chatbot-message-row ${isUser ? 'chatbot-message-row-user' : 'chatbot-message-row-assistant'}`}
                    >
                      {isUser ? (
                        <div className="chatbot-user-bubble">
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        </div>
                      ) : (
                        <div className={`chatbot-assistant-block ${msg.isError ? 'chatbot-assistant-block-error' : ''}`}>
                          <div className="chatbot-assistant-meta">
                            <span className="chatbot-meta-label">Nexora AI</span>
                            {msg.id !== 'welcome' && !msg.isError && (
                              <CopyIconButton text={msg.content} label="Copy response" className="chatbot-msg-copy" />
                            )}
                          </div>
                          <div className="chatbot-markdown">
                            <ReactMarkdown components={markdownComponents}>
                              {msg.content}
                            </ReactMarkdown>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {showStarterPrompts && (
                  <div className="chatbot-starters">
                    <span className="chatbot-starters-label">Try asking</span>
                    <div className="flex flex-wrap gap-2">
                      {STARTER_PROMPTS.map((promptText) => (
                        <button
                          key={promptText}
                          type="button"
                          onClick={() => sendMessage(promptText)}
                          className="chatbot-starter-chip"
                        >
                          {promptText}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {loading && (
                  <div className="chatbot-message-row chatbot-message-row-assistant">
                    <div className="chatbot-assistant-block">
                      <div className="chatbot-assistant-meta">
                        <span className="chatbot-meta-label">Nexora AI</span>
                      </div>
                      <div className="chatbot-thinking">
                        <span className="chatbot-thinking-dot" />
                        <span className="chatbot-thinking-dot" />
                        <span className="chatbot-thinking-dot" />
                        <span className="ml-1.5 text-xs">Thinking…</span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Composer Footer */}
              <form onSubmit={handleSend} className="chatbot-composer-wrap">
                <div className="chatbot-composer">
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder="Ask about code, APIs, schemas, or architecture…"
                    aria-label="Message AI coding assistant"
                    disabled={loading}
                    className="chatbot-textarea"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    disabled={input.trim() === '' || loading}
                    className="chatbot-send-btn"
                  >
                    <span>Send</span>
                    <Send className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </button>
                </div>
                <p className="chatbot-composer-hint">
                  Enter to send · Shift+Enter for new line
                  {!isCompact && ' · Drag left edge to resize'}
                </p>
              </form>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default Chatbot;
