import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '@clerk/clerk-react';
import { motion } from 'framer-motion';
import { Workflow, Image, Layers, FileText, SquarePen, MessageSquare, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import Chatbot from './Chatbot';

const AiTools = () => {
  const navigate = useNavigate();
  const { user } = useUser();
  const [chatTrigger, setChatTrigger] = useState(false);

  const toolsList = [
    {
      title: 'AI Workflow Generator',
      description: 'Generate complete, visual React Flow architecture systems and development roadmaps automatically from a description.',
      Icon: Workflow,
      color: '#4f8bd0',
      shadowColor: 'rgba(79, 139, 208, 0.22)',
      bgGradient: 'from-blue-500/10 to-slate-500/5',
      path: '/ai/describe-problem'
    },
    {
      title: 'AI Image Generator',
      description: 'Generate realistic, high-fidelity AI vector graphics and artistic renders from any simple text prompt.',
      Icon: Image,
      color: '#78a8df',
      shadowColor: 'rgba(120, 168, 223, 0.22)',
      bgGradient: 'from-blue-400/10 to-slate-500/5',
      path: '/ai/generate-images'
    },
    {
      title: 'Background Remover',
      description: 'Upload any raw visual asset and instantly isolate subjects with clean, transparent PNG backgrounds.',
      Icon: Layers,
      color: '#5d9bb8',
      shadowColor: 'rgba(249, 115, 22, 0.4)',
      bgGradient: 'from-orange-500/10 to-red-500/5',
      path: '/ai/remove-background'
    },
    {
      title: 'Resume Reviewer',
      description: 'Audit resume texts against target job requirements to calculate ATS score index and generate professional rewrites.',
      Icon: FileText,
      color: '#5599b8',
      shadowColor: 'rgba(85, 153, 184, 0.22)',
      bgGradient: 'from-cyan-500/10 to-blue-500/5',
      path: '/ai/review-resume'
    },
    {
      title: 'AI Blog Writer',
      description: 'Synthesize high-quality, engaging, and SEO-optimized professional articles and blog posts instantly.',
      Icon: SquarePen,
      color: '#5d9bb8',
      shadowColor: 'rgba(93, 155, 184, 0.22)',
      bgGradient: 'from-cyan-500/10 to-slate-500/5',
      path: '/ai/write-article'
    },
    {
      title: 'AI Chat Assistant',
      description: 'Launch a 24/7 intelligent developer assistant to answer coding doubts, suggest tech stacks, and guide workflows.',
      Icon: MessageSquare,
      color: '#3b78c8',
      shadowColor: 'rgba(59, 120, 200, 0.22)',
      bgGradient: 'from-blue-500/10 to-slate-500/5',
      isChatTrigger: true
    }
  ];

  const handleToolClick = (tool) => {
    if (!user) {
      toast.error("Please sign in or register to explore our premium AI tools!");
      return;
    }
    
    if (tool.isChatTrigger) {
      setChatTrigger(true);
    } else {
      navigate(tool.path);
    }
  };

  return (
    <section id="features" className="relative w-full border-t border-white/[0.06] px-4 py-20 font-outfit sm:px-6 lg:py-28">
      {/* Floating background blur effects */}
      <div className="absolute top-1/2 left-0 w-[40rem] h-[40rem] bg-purple-900/5 rounded-full filter blur-[120px] -z-10 pointer-events-none animate-pulse"></div>

      <div className="relative z-10 mx-auto max-w-6xl">
        <div className="mb-8 text-center">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-300/15 bg-violet-300/[0.06] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-violet-200"
        >
          <Sparkles className="h-3.5 w-3.5 text-violet-200" />
          The AI toolkit
        </motion.div>
        
        <motion.h2 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className='mb-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl'
        >
          Powerful AI Tools
        </motion.h2>
        
        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className='mx-auto max-w-2xl text-sm leading-6 text-slate-400 sm:text-base'
        >
          Everything you need to plan architectures, write code, segment images, review resumes, and accelerate workflows.
        </motion.p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {toolsList.map((tool, index) => {
            const ToolIcon = tool.Icon;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.5, delay: index * 0.05 }}
                whileHover={{ y: -3, transition: { duration: 0.2 } }}
                onClick={() => handleToolClick(tool)}
                className="group relative flex min-h-[230px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-[#11151d] p-6 transition-colors duration-200 hover:border-white/[0.16] hover:bg-[#151a24] sm:p-7"
              >
                {/* Micro Ambient Hover Glow */}
                <div 
                  className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                  style={{
                    background: `radial-gradient(circle 120px at center, ${tool.color}15, transparent)`
                  }}
                />

                <div>
                  {/* Glowing Icon Wrapper */}
                  <div 
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] transition-all duration-200 group-hover:scale-105"
                    style={{ 
                      background: `linear-gradient(135deg, ${tool.color}25, ${tool.color}05)`,
                      borderColor: `${tool.color}30`,
                      boxShadow: `0 2px 12px ${tool.color}12`
                    }}
                  >
                    <ToolIcon className="w-6 h-6" style={{ color: tool.color }} />
                  </div>

                  <h3 className='mb-2 mt-5 text-base font-semibold tracking-tight text-slate-100 transition-colors'>
                    {tool.title}
                  </h3>
                  
                  <p className='text-xs leading-6 text-slate-400 sm:text-sm'>
                    {tool.description}
                  </p>
                </div>

                {/* Subtle color cue on hover */}
                <div 
                  className="absolute bottom-0 left-0 right-0 h-[2px] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-center"
                  style={{ backgroundColor: tool.color }}
                />
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Embedded Chatbot for direct triggers */}
      <Chatbot openTrigger={chatTrigger} setOpenTrigger={setChatTrigger} />
    </section>
  );
};

export default AiTools;
