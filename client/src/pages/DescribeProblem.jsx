
import Button from '../components/ui/Button';
import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  CheckSquare, 
  Square, 
  Workflow, 
  Cpu, 
  Terminal, 
  Database, 
  Network, 
  FolderOpen, 
  CloudLightning,
  Loader2,
  Lightbulb,
  FileText,
  Zap,
  GitBranch
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { API_BASE_URL, logApiFailure } from '../config/api';
import { useAuth } from '@clerk/clerk-react';
import LiveJobPipelineCard from '../components/LiveJobPipelineCard';

const ACTIVE_JOB_STORAGE_KEY = 'nexora_active_job';

const checkboxItems = [
  { id: 'flowchart', label: 'Visual Flowchart', desc: 'React Flow diagrams and status nodes.', icon: Workflow },
  { id: 'techStack', label: 'Tech Stack', desc: 'Frontend, Backend, Database tools choice.', icon: Cpu },
  { id: 'bashCommands', label: 'Bash Commands', desc: 'Initialize command-line setups.', icon: Terminal },
  { id: 'databaseDesign', label: 'Database Design', desc: 'Tables models and indices.', icon: Database },
  { id: 'apiStructure', label: 'API Structure', desc: 'REST API paths and handlers list.', icon: Network },
  { id: 'folderStructure', label: 'Folder Structure', desc: 'Scaffold directories hierarchy.', icon: FolderOpen },
  { id: 'deploymentPlan', label: 'Deployment Plan', desc: 'Dockerfiles and CI/CD pipelines.', icon: CloudLightning }
];

const loadingMessages = [
  "Analyzing problem statement...",
  "Querying AI software architects...",
  "Formulating visual React Flow nodes...",
  "Structuring database entities...",
  "Compiling setup bash scripts...",
  "Structuring REST API router routes...",
  "Validating JSON blueprint schema..."
];

const DescribeProblem = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { getToken } = useAuth();

  const [prompt, setPrompt] = useState(location.state?.prompt || '');
  const [configs, setConfigs] = useState({
    flowchart: true,
    techStack: true,
    bashCommands: true,
    databaseDesign: true,
    apiStructure: true,
    folderStructure: true,
    deploymentPlan: true
  });
  const [outputMode, setOutputMode] = useState('both'); // 'both' | 'text' | 'visual'
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [activeJob, setActiveJob] = useState(null);
  const [jobElapsedMs, setJobElapsedMs] = useState(0);
  const abortControllerRef = useRef(null);
  const streamAbortRef = useRef(null);
  const pollTimerRef = useRef(null);
  const autoForceRefreshDoneRef = useRef(false);
  const switchedToTextRef = useRef(false);

  const stopJobTracking = () => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopJobTracking();
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!activeJob) {
      setJobElapsedMs(0);
      return undefined;
    }
    const started = activeJob.startedAt || Date.now();
    const timer = setInterval(() => {
      setJobElapsedMs(Date.now() - started);
    }, 150);
    return () => clearInterval(timer);
  }, [activeJob]);

  const finishWithWorkflow = ({ parsedData, workflowId, version, modeToUse, promptText, cacheMeta }) => {
    stopJobTracking();
    sessionStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
    setActiveJob(null);
    setLoading(false);

    localStorage.setItem('quickai_flowchart_data', JSON.stringify(parsedData));
    localStorage.setItem('quickai_flowchart_prompt', promptText);
    if (cacheMeta) {
      localStorage.setItem('quickai_flowchart_cache_meta', JSON.stringify(cacheMeta));
    } else {
      localStorage.removeItem('quickai_flowchart_cache_meta');
    }
    if (workflowId) {
      localStorage.setItem('quickai_flowchart_meta', JSON.stringify({
        id: workflowId,
        version: version ?? 1
      }));
    } else {
      localStorage.removeItem('quickai_flowchart_meta');
    }

    toast.success(
      cacheMeta?.cacheHit
        ? `Instant Cache Hit (${Math.round((cacheMeta.similarity || 0) * 100)}% match)`
        : modeToUse === 'text'
          ? 'Fast Text Flow generated!'
          : 'AI Workflow successfully generated!'
    );

    navigate('/ai/flowchart', {
      state: {
        flowchartData: parsedData,
        userPrompt: promptText,
        initialTab: modeToUse === 'text' ? 'textflow' : 'flowchart',
        workflowId: workflowId || null,
        workflowVersion: version ?? 1,
        cacheMeta: cacheMeta || null
      }
    });
  };

  const trackAsyncJob = async (jobId, jobPrompt, modeToUse) => {
    stopJobTracking();
    const startedAt = Date.now();
    sessionStorage.setItem(ACTIVE_JOB_STORAGE_KEY, JSON.stringify({ jobId, prompt: jobPrompt, mode: modeToUse }));
    setLoading(true);
    setActiveJob({ jobId, prompt: jobPrompt, state: 'waiting', progress: { step: 'queued', percent: 10, message: 'Queued in BullMQ worker...' }, attemptsMade: 0, startedAt });

    const startPolling = () => {
      if (pollTimerRef.current) return;
      pollTimerRef.current = setInterval(async () => {
        try {
          const token = await getToken();
          const { data } = await api.get(`/api/jobs/${jobId}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          setActiveJob((prev) => (prev ? {
            ...prev,
            state: data.state || prev.state,
            progress: data.progress || prev.progress,
            attemptsMade: data.attemptsMade ?? prev.attemptsMade
          } : prev));

          if (data.state === 'completed' && data.result) {
            const res = data.result;
            finishWithWorkflow({
              parsedData: res.workflow || res.plan,
              workflowId: res.workflowId || res.id,
              version: res.version ?? 1,
              modeToUse,
              promptText: jobPrompt,
              cacheMeta: { cacheHit: false, durationMs: res.durationMs || (Date.now() - startedAt), cachedForFuture: true }
            });
          } else if (data.state === 'failed') {
            stopJobTracking();
            sessionStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
            setActiveJob(null);
            setLoading(false);
            toast.error(data.failedReason || 'Background generation failed.');
          }
        } catch (pollErr) {
          if (pollErr?.response?.status === 403 || pollErr?.response?.status === 404) {
            stopJobTracking();
            sessionStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
            setActiveJob(null);
            setLoading(false);
          }
        }
      }, 1500);
    };

    try {
      const token = await getToken();
      const sseController = new AbortController();
      streamAbortRef.current = sseController;

      const response = await fetch(`${API_BASE_URL}/api/jobs/${jobId}/stream`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
        signal: sseController.signal
      });

      if (!response.ok || !response.body) {
        startPolling();
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          try {
            const event = JSON.parse(line.slice(5).trim());
            setActiveJob((prev) => (prev ? {
              ...prev,
              state: event.state || prev.state,
              progress: event.progress || prev.progress,
              attemptsMade: event.attemptsMade ?? prev.attemptsMade
            } : prev));

            if ((event.type === 'completed' || event.state === 'completed') && event.result) {
              const res = event.result;
              finishWithWorkflow({
                parsedData: res.workflow || res.plan,
                workflowId: res.workflowId || res.id,
                version: res.version ?? 1,
                modeToUse,
                promptText: jobPrompt,
                cacheMeta: { cacheHit: false, durationMs: res.durationMs || (Date.now() - startedAt), cachedForFuture: true }
              });
              return;
            }
            if (event.type === 'failed' || event.state === 'failed') {
              stopJobTracking();
              sessionStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
              setActiveJob(null);
              setLoading(false);
              toast.error(event.failedReason || 'Background generation failed.');
              return;
            }
          } catch {
            // Ignore malformed SSE fragment
          }
        }
      }
      startPolling();
    } catch (err) {
      if (err?.name === 'AbortError') return;
      startPolling();
    }
  };

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(ACTIVE_JOB_STORAGE_KEY);
      if (raw) {
        const stored = JSON.parse(raw);
        if (stored?.jobId) {
          setPrompt(stored.prompt || '');
          trackAsyncJob(stored.jobId, stored.prompt || '', stored.mode || 'both');
        }
      }
    } catch {
      sessionStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let interval;
    if (loading) {
      interval = setInterval(() => {
        setLoadingStep((prev) => (prev + 1) % loadingMessages.length);
      }, 2500);
    }
    return () => clearInterval(interval);
  }, [loading]);

  const toggleConfig = (key) => {
    setConfigs(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const runWorkflowGeneration = async (modeToUse, { forceRefresh = false } = {}) => {
    if (!prompt.trim()) {
      toast.error('Please describe your project idea or problem!');
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    switchedToTextRef.current = false;

    setLoading(true);
    setLoadingStep(0);

    let response = null;
    let retries = modeToUse === 'text' ? 2 : 3;
    let success = false;
    let lastError = null;

    while (retries > 0 && !success) {
      try {
        const token = await getToken();
        response = await api.post(
          '/api/generate/workflow',
          {
            userPrompt: prompt,
            forceRefresh,
            configs: modeToUse === 'text'
              ? { ...configs, flowchart: true }
              : configs,
            outputMode: modeToUse
          },
          {
            signal: controller.signal,
            timeout: modeToUse === 'text' ? 35000 : 60000,
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );
        success = true;
      } catch (err) {
        if (controller.signal.aborted || err?.code === 'ERR_CANCELED') {
          return;
        }
        lastError = err;
        const isNetworkError = !err.response || err.message?.includes("Network Error") || err.code === "ERR_NETWORK" || err.code === "ECONNABORTED";
        
        if (isNetworkError) {
          retries--;
          console.warn(`⚠️ Network connection failed. Retrying... (${(modeToUse === 'text' ? 2 : 3) - retries}/${modeToUse === 'text' ? 2 : 3})`);
          if (retries > 0) {
            await new Promise(resolve => setTimeout(resolve, 1500)); // wait 1.5s
          }
        } else {
          // Break immediately on non-network errors (like 400 Bad Request or 500 Server Error)
          break;
        }
      }
    }

    try {
      if (!success && lastError) {
        throw lastError;
      }

      if (response.status === 202 && response.data?.jobId) {
        await trackAsyncJob(response.data.jobId, prompt, modeToUse);
        return;
      }

      if (response.data.success) {
        const parsedData = response.data.workflow || response.data.plan;
        const isCacheHit = Boolean(response.data.cacheHit);
        finishWithWorkflow({
          parsedData,
          workflowId: response.data.workflowId || response.data.id || null,
          version: response.data.version ?? 1,
          modeToUse,
          promptText: prompt,
          cacheMeta: isCacheHit
            ? { cacheHit: true, similarity: response.data.similarity, durationMs: response.data.durationMs }
            : { cacheHit: false, durationMs: response.data.durationMs, cachedForFuture: true }
        });
      } else {
        toast.error(response.data.message || "Failed to generate workflow plan.");
      }
    } catch (err) {
      if (switchedToTextRef.current || err?.code === 'ERR_CANCELED') {
        return;
      }
      logApiFailure("Workflow generation request failed:", err);

      const isNetworkError = !err.response || err.message?.includes("Network Error") || err.code === "ERR_NETWORK" || err.code === "ECONNABORTED";
      
      if (isNetworkError) {
        toast.error("Backend server not connected");
      } else {
        toast.error(err.response?.data?.message || "AI generation failed");
      }
    } finally {
      if (abortControllerRef.current === controller && !switchedToTextRef.current && !activeJob && response?.status !== 202) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (location.state?.forceRefresh && location.state?.prompt && !autoForceRefreshDoneRef.current) {
      autoForceRefreshDoneRef.current = true;
      runWorkflowGeneration(outputMode, { forceRefresh: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  const handleGenerate = (e) => {
    e?.preventDefault();
    runWorkflowGeneration(outputMode);
  };

  const handleSwitchToFastText = () => {
    switchedToTextRef.current = true;
    abortControllerRef.current?.abort();
    setOutputMode('text');
    toast('Switched to fast Text Flow mode (lower tokens).');
    runWorkflowGeneration('text');
  };

  return (
    <div className="min-h-screen bg-[#020204] text-white relative py-12 px-4 sm:px-6 lg:px-8 font-outfit">
      
      {/* Background glow effects */}
      <div className="absolute top-0 left-1/4 w-[400px] h-[400px] bg-purple-600/5 rounded-full blur-[100px] pointer-events-none -z-10 animate-pulse"></div>
      <div className="absolute bottom-10 right-1/4 w-[400px] h-[400px] bg-cyan-500/5 rounded-full blur-[100px] pointer-events-none -z-10 animate-pulse"></div>

      {/* Header / Back Button */}
      <div className="max-w-6xl mx-auto mb-10 flex items-center justify-between">
        <Button
          onClick={() => navigate('/ai/codeflow')}
          className="flex items-center gap-2 px-4 py-2 bg-neutral-900/60 border border-white/5 rounded-xl text-xs text-slate-400 hover:text-white transition hover:border-purple-500/20 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to CodeFlow
        </Button>

        <div className="flex items-center gap-2 text-right">
          <span className="text-[10px] text-purple-400 font-bold uppercase tracking-widest bg-purple-950/20 border border-purple-500/20 px-2.5 py-1 rounded-full">
            AI Architect Suite
          </span>
        </div>
      </div>

      {!loading ? (
        <form onSubmit={handleGenerate} className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 relative z-10">
          
          {/* LEFT: Describe Prompt Textarea */}
          <div className="lg:col-span-7 space-y-6">
            <div className="p-6 sm:p-8 rounded-3xl bg-neutral-950/50 border border-white/5 backdrop-blur-xl shadow-xl flex flex-col gap-6">
              
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-500/30 text-purple-400">
                  <Lightbulb className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-2xl font-black tracking-tight text-white">Describe Your Project</h1>
                  <p className="text-sm text-slate-400 mt-1 font-light">
                    Outline your project goals, required services, frameworks, and architecture ideas in plain English.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <textarea
                  rows={9}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. I want to build a modern AI blogging platform with user dashboard. I need user authentication, database persistence, automated content suggestions using LLM APIs, and Docker files..."
                  className="w-full p-4 bg-black/50 border border-white/10 rounded-2xl outline-none text-white text-sm placeholder-slate-700 focus:border-purple-500/50 focus:ring-4 focus:ring-purple-500/10 transition-all resize-none shadow-inner leading-relaxed"
                />
              </div>

              <div className="text-xs text-slate-500 font-light flex items-center gap-2 bg-white/[0.01] p-3 rounded-lg border border-white/[0.02]">
                <Lightbulb className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span>Tip: Provide details about databases, authentication options, or deployment configurations for highly customized roadmaps.</span>
              </div>
            </div>
          </div>

          {/* RIGHT: Checklist Cards */}
          <div className="lg:col-span-5 space-y-6 flex flex-col justify-between">
            <div className="p-6 sm:p-8 rounded-3xl bg-neutral-950/50 border border-white/5 backdrop-blur-xl shadow-xl space-y-6 flex-1 flex flex-col justify-between">
              
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-white tracking-wide">Generate Deliverables</h2>
                  <p className="text-xs text-slate-400 font-light mt-0.5">
                    Select target items to draft during AI workflow planning.
                  </p>
                </div>

                {/* Checkbox grid */}
                <div className="grid grid-cols-1 gap-3 max-h-[360px] overflow-y-auto pr-1">
                  {checkboxItems.map((item) => {
                    const ItemIcon = item.icon;
                    const isSelected = configs[item.id];

                    return (
                      <div
                        key={item.id}
                        onClick={() => toggleConfig(item.id)}
                        className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all duration-200 select-none ${
                          isSelected 
                            ? 'bg-purple-950/20 border-purple-500/30 hover:border-purple-500/50' 
                            : 'bg-black/35 border-white/5 hover:border-white/10 hover:bg-neutral-900/20'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg border ${
                            isSelected 
                              ? 'bg-purple-900/30 border-purple-500/30 text-purple-400' 
                              : 'bg-neutral-900 border-white/5 text-slate-500'
                          }`}>
                            <ItemIcon className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-white">{item.label}</h4>
                            <p className="text-[10px] text-slate-400 font-light mt-0.5">{item.desc}</p>
                          </div>
                        </div>

                        <div>
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-purple-400" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-600" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Output Mode Selector */}
              <div className="mt-5 space-y-2 border-t border-white/5 pt-4">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Output Format</span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'both', label: 'Visual + Text', icon: Workflow },
                    { id: 'text', label: 'Text Flow', icon: FileText },
                    { id: 'visual', label: 'Visual Only', icon: GitBranch }
                  ].map((mode) => {
                    const ModeIcon = mode.icon;
                    const active = outputMode === mode.id;
                    return (
                      <Button
                        key={mode.id}
                        type="button"
                        onClick={() => setOutputMode(mode.id)}
                        aria-pressed={active}
                        className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-semibold transition cursor-pointer ${
                          active
                            ? 'border-purple-500/50 bg-purple-950/30 text-purple-300'
                            : 'border-white/5 bg-black/30 text-slate-400 hover:border-white/15 hover:text-white'
                        }`}
                      >
                        <ModeIcon className="h-3.5 w-3.5" />
                        <span>{mode.label}</span>
                      </Button>
                    );
                  })}
                </div>
                {outputMode === 'text' && (
                  <p className="flex items-center gap-1.5 text-[11px] text-emerald-400/90">
                    <Zap className="h-3.5 w-3.5 shrink-0" />
                    Fast, low-token arrow diagram — great when visual generation feels slow.
                  </p>
                )}
              </div>

              {/* BOTTOM: Submit Button */}
              <Button
                type="submit"
                disabled={!prompt.trim() || loading}
                className={`w-full mt-4 py-4 bg-gradient-to-r from-purple-600 via-pink-500 to-purple-600 text-white font-bold rounded-2xl shadow-lg shadow-purple-500/25 transition-all duration-300 flex items-center justify-center gap-2 border border-white/10 ${
                  (!prompt.trim() || loading) 
                    ? 'opacity-40 cursor-not-allowed' 
                    : 'hover:shadow-purple-500/40 hover:scale-[1.01] active:scale-[0.99] cursor-pointer'
                }`}
              >
                {outputMode === 'text' ? (
                  <>
                    <FileText className="w-5 h-5" />
                    Generate Fast Text Flow
                  </>
                ) : (
                  <>
                    <Workflow className="w-5 h-5" />
                    Generate Workflow
                  </>
                )}
              </Button>
            </div>
          </div>

        </form>
      ) : activeJob ? (
        <div className="max-w-6xl mx-auto py-12">
          <LiveJobPipelineCard
            prompt={activeJob.prompt}
            jobState={activeJob.state}
            progress={activeJob.progress}
            attemptsMade={activeJob.attemptsMade}
            elapsedMs={jobElapsedMs}
            onCancel={() => {
              stopJobTracking();
              sessionStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
              setActiveJob(null);
              setLoading(false);
            }}
          />
        </div>
      ) : (
        /* Futuristic Loading Overlay Screen */
        <div className="max-w-md mx-auto py-12 relative z-10">
          <div className="bg-neutral-950/90 border border-purple-500/30 rounded-3xl p-8 flex flex-col items-center justify-center shadow-[0_0_50px_rgba(168,85,247,0.2)] text-center backdrop-blur-xl">
            
            <div className="relative mb-6">
              {/* Rotating outer spinner */}
              <div className="w-24 h-24 rounded-full border-4 border-purple-500/10 border-t-purple-500 animate-spin"></div>
              {/* Inner glowing pulsing dot */}
              <div className="w-12 h-12 rounded-full bg-purple-500/20 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
              </div>
            </div>

            <h3 className="text-xl font-bold font-outfit text-white mb-2">Generating AI CodeFlow...</h3>
            <p className="text-xs text-purple-400 font-medium tracking-wide min-h-[16px] mb-6">
              {loadingMessages[loadingStep]}
            </p>

            <div className="w-full bg-neutral-900 h-1 rounded-full overflow-hidden mb-2">
              <div className="h-full bg-gradient-to-r from-purple-500 to-cyan-400 w-[65%] animate-pulse"></div>
            </div>

            <span className="text-[10px] text-slate-500 block">
              {outputMode === 'text'
                ? 'Building a compact arrow-based text workflow.'
                : 'Architecting nodes, code templates, and databases.'}
            </span>

            {outputMode !== 'text' && (
              <Button
                type="button"
                onClick={handleSwitchToFastText}
                className="mt-5 inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5" />
                Taking too long? Switch to Fast Text Flow
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DescribeProblem;
