import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '@clerk/clerk-react';
import { motion } from 'framer-motion';
import { Workflow, Image, Layers, FileText, SquarePen, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';

const AiTools = ({ onOpenChat }) => {
  const navigate = useNavigate();
  const { user } = useUser();

  const toolsList = [
    {
      title: 'CodeFlow & Repo AST',
      description: 'Generate 10-stage SDLC blueprints, reverse-engineer GitHub repos, collaborate live, and export starter code.',
      Icon: Workflow,
      color: '#4f8bd0',
      path: '/ai/codeflow'
    },
    {
      title: 'Image Generator',
      description: 'Create polished illustrations and artwork from a short text prompt.',
      Icon: Image,
      color: '#78a8df',
      path: '/ai/generate-images'
    },
    {
      title: 'Background Remover',
      description: 'Remove image backgrounds and export clean, transparent PNGs.',
      Icon: Layers,
      color: '#5d9bb8',
      path: '/ai/remove-background'
    },
    {
      title: 'Resume Reviewer',
      description: 'Compare a resume with a target role, assess ATS readiness, and refine content.',
      Icon: FileText,
      color: '#5599b8',
      path: '/ai/review-resume'
    },
    {
      title: 'Blog Writer',
      description: 'Draft clear, search-friendly articles and publish directly to the Explore feed.',
      Icon: SquarePen,
      color: '#5d9bb8',
      path: '/ai/write-article'
    },
    {
      title: 'AI Chat Assistant',
      description: 'Ask coding questions, compare stack choices, and stream contextual guidance as you build.',
      Icon: MessageSquare,
      color: '#3b78c8',
      isChatTrigger: true
    }
  ];

  const handleToolClick = (tool) => {
    if (!user) {
      toast.error('Please sign in or register to explore Nexora AI tools.');
      return;
    }

    if (tool.isChatTrigger) {
      onOpenChat?.();
    } else {
      navigate(tool.path);
    }
  };

  return (
    <section id="features" className="relative w-full px-4 py-14 font-outfit sm:px-6 lg:py-16">
      <div className="relative z-10 mx-auto max-w-6xl">
        <div className="mb-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mb-4 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          >
            Full workspace suite
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.08 }}
            className="mb-3 text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white sm:text-4xl"
          >
            Plan, create, and refine
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.14 }}
            className="mx-auto max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400 sm:text-base"
          >
            Six focused tools for architecture, content, visuals, and career preparation—all inside one workspace.
          </motion.p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {toolsList.map((tool, index) => {
            const ToolIcon = tool.Icon;
            return (
              <motion.div
                key={tool.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.4, delay: index * 0.04 }}
                whileHover={{ y: -3, transition: { duration: 0.18 } }}
                onClick={() => handleToolClick(tool)}
                className="cf-card group relative flex min-h-[210px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-6 transition-colors duration-200 hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#11151d] dark:hover:border-zinc-700 sm:p-7"
              >
                <div>
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900"
                    style={{ color: tool.color }}
                  >
                    <ToolIcon className="h-5 w-5" />
                  </div>

                  <h3 className="mb-2 mt-5 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-100">
                    {tool.title}
                  </h3>

                  <p className="text-xs leading-6 text-zinc-600 dark:text-zinc-400 sm:text-sm">
                    {tool.description}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default AiTools;
