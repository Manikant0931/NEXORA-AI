
import Button from '../components/ui/Button';
import React, { useState, useEffect, useCallback, useMemo, useRef, useContext } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  useReactFlow,
  Handle,
  Position,
  Panel
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Sparkles,
  ArrowLeft,
  Download,
  Save,
  Plus,
  Trash2,
  ClipboardList,
  Palette,
  Code2,
  FileCheck,
  Rocket,
  Settings2,
  Workflow,
  X,
  Copy,
  Check,
  Star,
  Maximize2,
  Lightbulb,
  FileText,
  History,
  Loader2,
  FileDown,
  ChevronDown,
  PanelRight,
  Camera,
  FileJson,
  Scan
} from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import { toPng } from 'html-to-image';
import toast from 'react-hot-toast';
import TaskNode from "../components/TaskNode";
import SavedWorkflowsPanel from "../components/SavedWorkflowsPanel";
import ThemeContext from "../config/ThemeContext";
import api, { logApiFailure } from "../config/api";
import { buildFlowElements } from "../utils/buildFlowElements";
import { formatTextFlow } from "../utils/formatTextFlow";
import { downloadWorkflowMarkdown, slugifyProjectName } from "../utils/exportWorkflowMarkdown";

// 1. Custom Node Component
const CustomNode = ({ data }) => {
  const isRoot = data.isRoot;
  const isPhase = data.isPhase;
  const isTask = data.isTask;
  const isVertical = data.direction === 'vertical';

  const borderColor = data.color || '#a855f7';

  // Mapping corresponding icon for headers
  const getHeaderIcon = () => {
    if (isRoot) return <Workflow className="w-3.5 h-3.5 text-purple-400 animate-pulse" />;
    
    const name = data.label.toLowerCase();
    if (name.includes("planning")) return <ClipboardList className="w-3.5 h-3.5 text-pink-400 shrink-0" />;
    if (name.includes("design")) return <Palette className="w-3.5 h-3.5 text-blue-400 shrink-0" />;
    if (name.includes("implementation")) return <Code2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    if (name.includes("testing")) return <FileCheck className="w-3.5 h-3.5 text-yellow-400 shrink-0" />;
    if (name.includes("deployment")) return <Rocket className="w-3.5 h-3.5 text-orange-400 shrink-0" />;
    if (name.includes("maintenance")) return <Settings2 className="w-3.5 h-3.5 text-purple-400 shrink-0" />;
    
    return <Sparkles className="w-3.5 h-3.5 text-purple-400 shrink-0" />;
  };
  
  return (
    <div 
      className={`p-4 rounded-2xl bg-[#09090D] border-2 transition-all duration-300 text-white min-w-[210px] max-w-[240px] shadow-lg relative group ${
        isRoot ? 'shadow-purple-500/10' : ''
      } hover:scale-[1.03] hover:shadow-[0_0_20px_rgba(168,85,247,0.15)] cursor-pointer`}
      style={{ 
        borderColor: borderColor,
        boxShadow: `0 0 15px ${borderColor}15`,
      }}
    >
      {/* Target Handle */}
      {!isRoot && (
        <Handle 
          type="target" 
          position={isVertical ? Position.Top : Position.Left} 
          style={{ background: borderColor, width: 8, height: 8 }}
        />
      )}
      
      <div className="flex flex-col gap-1.5">
        {/* Node Category Header with Icons */}
        <div className="flex items-center gap-1.5 border-b border-white/5 pb-1.5 mb-0.5">
          {getHeaderIcon()}
          {!isRoot && !isPhase && <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: borderColor }} />}
          <span className="text-[8px] uppercase font-bold tracking-widest text-slate-500">
            {isRoot ? 'Architecture Hub' : isPhase ? 'Phase Block' : `${data.phaseName || 'Task'} Node`}
          </span>
        </div>

        <h4 className="font-extrabold text-xs tracking-wide leading-tight text-white group-hover:text-purple-300 transition-colors">
          {data.label}
        </h4>

        {isTask && data.details && (
          <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed">
            {data.details}
          </p>
        )}

        {isTask && data.tools && data.tools.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {data.tools.slice(0, 2).map((t, idx) => (
              <span key={idx} className="text-[8px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-gray-400">
                {t}
              </span>
            ))}
            {data.tools.length > 2 && (
              <span className="text-[8px] px-1 text-slate-500 font-bold">+{data.tools.length - 2}</span>
            )}
          </div>
        )}

        {isTask && (
          <div className="text-[8px] text-purple-400 font-semibold mt-1 flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
            <Maximize2 className="w-2.5 h-2.5" />
            Click to expand details
          </div>
        )}
      </div>
 
      {/* Source Handle */}
      <Handle 
        type="source" 
        position={isVertical ? Position.Bottom : Position.Right} 
        style={{ background: borderColor, width: 8, height: 8 }}
      />
    </div>
  );
};

const WorkflowNode = ({ data }) => {
  const { theme } = useContext(ThemeContext);
  const isLight = theme === 'light';
  const isVertical = data.direction !== 'horizontal';
  return (
    <div className="cf-hub-node font-sans antialiased rounded-2xl px-5 py-3.5 transition-all duration-150 min-w-[220px] max-w-[280px] text-center">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-center gap-1.5">
          <Workflow className="w-3.5 h-3.5 shrink-0" />
          <span className="cf-hub-node-eyebrow text-[10.5px] uppercase font-semibold tracking-wider leading-none">
            Architecture Hub
          </span>
        </div>
        <h4 className="cf-hub-node-title font-semibold text-[14px] tracking-tight leading-snug">
          {data.label}
        </h4>
      </div>
      <Handle
        type="source"
        position={isVertical ? Position.Bottom : Position.Right}
        style={{
          background: isLight ? '#3f3f46' : '#a1a1aa',
          width: 8,
          height: 8,
          border: '1.5px solid #18181b'
        }}
      />
    </div>
  );
};

const PhaseNode = ({ data }) => {
  const { theme } = useContext(ThemeContext);
  const isLight = theme === 'light';
  const accentColor = data.color || (isLight ? '#52525b' : '#a1a1aa');
  const isVertical = data.direction !== 'horizontal';
  return (
    <div
      className="cf-node font-sans antialiased rounded-xl px-4 py-3 transition-all duration-150 min-w-[210px] max-w-[260px] text-center"
      style={{
        width: 230,
        borderLeft: `3.5px solid ${accentColor}`
      }}
    >
      <Handle
        type="target"
        position={isVertical ? Position.Top : Position.Left}
        style={{
          background: accentColor,
          width: 8,
          height: 8,
          border: isLight ? '1.5px solid #ffffff' : '1.5px solid #18181b'
        }}
      />
      <div className="flex flex-col gap-1">
        <span className="cf-node-meta text-[10.5px] uppercase font-semibold tracking-wider leading-none">
          Phase
        </span>
        <h4 className="cf-node-title font-semibold text-[14px] tracking-tight leading-snug">
          {data.label}
        </h4>
      </div>
      <Handle
        type="source"
        position={isVertical ? Position.Bottom : Position.Right}
        style={{
          background: accentColor,
          width: 8,
          height: 8,
          border: isLight ? '1.5px solid #ffffff' : '1.5px solid #18181b'
        }}
      />
    </div>
  );
};

// Floating minimal orientation + Fit View pill (mounted inside <ReactFlow>)
const CanvasFloatingToolbar = ({ direction, setDirection }) => {
  const { fitView } = useReactFlow();

  return (
    <Panel position="top-left" style={{ margin: 12 }}>
      <div className="cf-floating-pill backdrop-blur-md rounded-xl p-1 flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => setDirection('vertical')}
          aria-pressed={direction === 'vertical'}
          className={`h-7 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
            direction === 'vertical' ? 'cf-charcoal-pill' : 'cf-tab-inactive'
          }`}
        >
          Vertical
        </button>
        <button
          type="button"
          onClick={() => setDirection('horizontal')}
          aria-pressed={direction === 'horizontal'}
          className={`h-7 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
            direction === 'horizontal' ? 'cf-charcoal-pill' : 'cf-tab-inactive'
          }`}
        >
          Horizontal
        </button>
        <span className="mx-1 h-4 w-px bg-zinc-300/70 dark:bg-zinc-700" aria-hidden="true" />
        <button
          type="button"
          onClick={() => fitView({ padding: 0.14, minZoom: 0.75, maxZoom: 1.25, duration: 250 })}
          title="Fit view"
          aria-label="Fit view"
          className="h-7 w-7 rounded-lg flex items-center justify-center cf-tab-inactive transition cursor-pointer"
        >
          <Scan className="w-3.5 h-3.5" />
        </button>
      </div>
    </Panel>
  );
};

// Map node types
const nodeTypes = {
  custom: CustomNode,
  workflowNode: WorkflowNode,
  phaseNode: PhaseNode,
  taskNode: TaskNode
};

const DEFAULT_MOCK_PLAN = {
  "root": {
    "id": "workflow",
    "label": "AI Microservices Blogging Sample",
    "children": [
      {
        "id": "planning",
        "label": "Planning",
        "color": "#ec4899",
        "children": [
          {
            "id": "p1",
            "label": "Project Scope Definition",
            "details": "Define the boundaries, features, and target metrics for the blogging platform.",
            "tools": ["Notion", "Miro"],
            "features": ["Content creation flow", "Explore blogs engine"],
            "databaseTables": ["configurations"],
            "apiEndpoints": [],
            "testingTools": [],
            "deploymentTools": []
          }
        ]
      },
      {
        "id": "design",
        "label": "Design",
        "color": "#3b82f6",
        "children": [
          {
            "id": "d1",
            "label": "Database Design & Modeling",
            "details": "Model entity schemas, table relationships, and index setups.",
            "tools": ["PgAdmin", "Dbdiagram.io"],
            "features": ["SQL setup", "Data isolation"],
            "databaseTables": ["users", "posts", "comments"],
            "apiEndpoints": [],
            "testingTools": [],
            "deploymentTools": []
          }
        ]
      },
      {
        "id": "implementation",
        "label": "Implementation",
        "color": "#10b981",
        "children": [
          {
            "id": "i1",
            "label": "User Authentication & Roles",
            "details": "Integrate secure sign-in controls using Clerk SDKs.",
            "tools": ["Clerk Auth", "React SDK"],
            "features": ["OAuth integration", "Protected router components"],
            "databaseTables": ["users"],
            "apiEndpoints": ["GET /api/auth/profile", "POST /api/auth/register"],
            "testingTools": ["Supertest"],
            "deploymentTools": ["GitHub Actions", "Vercel"]
          }
        ]
      },
      {
        "id": "testing",
        "label": "Testing",
        "color": "#f59e0b",
        "children": [
          {
            "id": "t1",
            "label": "Unit Testing Controllers",
            "details": "Draft isolated test suites for controller methods.",
            "tools": ["Jest", "Vitest"],
            "features": ["Controller mocking", "Service layers assert"],
            "databaseTables": [],
            "apiEndpoints": [],
            "testingTools": ["Jest"],
            "deploymentTools": []
          }
        ]
      },
      {
        "id": "deployment",
        "label": "Deployment",
        "color": "#f97316",
        "children": [
          {
            "id": "dep1",
            "label": "CI/CD Pipeline Build",
            "details": "Setup deploy routines compiling client and server layers.",
            "tools": ["GitHub Actions", "Vercel CLI"],
            "features": ["Automatic deploys", "Env profile validation"],
            "databaseTables": [],
            "apiEndpoints": [],
            "testingTools": [],
            "deploymentTools": ["GitHub Actions"]
          }
        ]
      },
      {
        "id": "maintenance",
        "label": "Maintenance",
        "color": "#a855f7",
        "children": [
          {
            "id": "m1",
            "label": "Performance Monitoring Setup",
            "details": "Configure application performance metrics reporting systems.",
            "tools": ["Datadog", "Sentry"],
            "features": ["Logs indexing", "Warning triggers"],
            "databaseTables": [],
            "apiEndpoints": ["POST /api/logs"],
            "testingTools": [],
            "deploymentTools": []
          }
        ]
      }
    ]
  },
  "techStack": {
    "frontend": "React with Tailwind CSS and Framer Motion for client layer.",
    "backend": "Node.js with Express framework. OpenAI SDK completions.",
    "database": "MongoDB NoSQL databases layer.",
    "hosting": "Vercel client hosting, Render API server.",
    "aiTools": "OpenAI completions API.",
    "devTools": "Vite server, Git control, ESLint."
  },
  "techStackDetails": [
    { "name": "React", "category": "Frontend", "whyToUse": "Fast virtual DOM rendering and hooks structures.", "alternatives": ["Svelte", "Vue"], "rating": 5 },
    { "name": "Node.js", "category": "Backend", "whyToUse": "Event-driven asynchronous I/O execution loop.", "alternatives": ["Python FastAPI", "Golang"], "rating": 4 },
    { "name": "MongoDB", "category": "Database", "whyToUse": "Document database supporting dynamic JSON schemas.", "alternatives": ["PostgreSQL", "Firebase"], "rating": 4 }
  ],
  "bashCommand": "mkdir my-chat-app && cd my-chat-app && npm init -y && npm i express cors dotenv mongodb && echo 'Init Complete'"
};

const readStoredWorkflowMeta = () => {
  try {
    const raw = localStorage.getItem('quickai_flowchart_meta');
    if (!raw) return { id: null, version: null };
    const parsed = JSON.parse(raw);
    return {
      id: typeof parsed?.id === 'string' && parsed.id ? parsed.id : null,
      version: Number.isInteger(parsed?.version) && parsed.version > 0 ? parsed.version : null
    };
  } catch {
    return { id: null, version: null };
  }
};

const Flowchart = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { getToken, isSignedIn } = useAuth();
  const { theme } = useContext(ThemeContext);
  const isLight = theme === 'light';
  const storedMeta = useMemo(() => readStoredWorkflowMeta(), []);
  const exportMenuRef = useRef(null);
  const flowWrapperRef = useRef(null);

  // Retrieve flow config
  const initialData = useMemo(() => {
    if (location.state?.flowchartData) return location.state.flowchartData;
    const stored = localStorage.getItem('quickai_flowchart_data');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (err) {
        console.error("Parse stored plan failed", err);
      }
    }
    return DEFAULT_MOCK_PLAN;
  }, [location.state]);

  const [userPrompt, setUserPrompt] = useState(() => {
    if (location.state?.userPrompt) return location.state.userPrompt;
    return localStorage.getItem('quickai_flowchart_prompt') || "AI Workflow Generator";
  });

  const [flowchartData, setFlowchartData] = useState(initialData);
  const [activeWorkflowId, setActiveWorkflowId] = useState(
    location.state?.workflowId || storedMeta.id || null
  );
  const [workflowVersion, setWorkflowVersion] = useState(
    location.state?.workflowVersion || storedMeta.version || (location.state?.workflowId || storedMeta.id ? 1 : null)
  );
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState(() => (
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  ));
  const [direction, setDirection] = useState('vertical');
  const [activeTab, setActiveTab] = useState(location.state?.initialTab || 'flowchart'); // 'flowchart' | 'textflow' | 'techstack' | 'scripts'
  const [textDetailed, setTextDetailed] = useState(true);
  const [textCopied, setTextCopied] = useState(false);
  
  // Custom Node Add Form State
  const [newNodeName, setNewNodeName] = useState('');
  const [newNodeDetails, setNewNodeDetails] = useState('');
  const [selectedPhaseId, setSelectedPhaseId] = useState('');

  // Floating Detail / Edit Node Modal State
  const [selectedNode, setSelectedNode] = useState(null);
  const [isDetailViewOpen, setIsDetailViewOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editDetails, setEditDetails] = useState([]);
  const [newDetailItem, setNewDetailItem] = useState('');
  const [isSavingNode, setIsSavingNode] = useState(false);
  const [nodeSaveError, setNodeSaveError] = useState('');

  // Copy state
  const [copied, setCopied] = useState(false);

  // Close Export dropdown on outside click or Escape
  useEffect(() => {
    if (!isExportOpen) return undefined;
    const handlePointerDown = (event) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target)) {
        setIsExportOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsExportOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExportOpen]);

  // Sync persisted version and workflow_data from NeonDB after page refresh
  useEffect(() => {
    let cancelled = false;
    const syncLatestWorkflow = async () => {
      if (!isSignedIn || !activeWorkflowId) return;
      try {
        const token = await getToken();
        const response = await api.get(`/api/workflows/${activeWorkflowId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const saved = response.data?.workflow;
        if (!cancelled && response.data?.success && saved?.workflow_data) {
          setFlowchartData(saved.workflow_data);
          setWorkflowVersion(saved.version ?? 1);
          localStorage.setItem('quickai_flowchart_data', JSON.stringify(saved.workflow_data));
          localStorage.setItem('quickai_flowchart_meta', JSON.stringify({
            id: saved.id,
            version: saved.version ?? 1
          }));
          if (saved.prompt) {
            setUserPrompt(saved.prompt);
            localStorage.setItem('quickai_flowchart_prompt', saved.prompt);
          }
        }
      } catch (err) {
        if (err?.response?.status === 404 && !cancelled) {
          setActiveWorkflowId(null);
          setWorkflowVersion(null);
          localStorage.removeItem('quickai_flowchart_meta');
        }
      }
    };
    syncLatestWorkflow();
    return () => {
      cancelled = true;
    };
  }, [activeWorkflowId, getToken, isSignedIn]);

  // Sync default selected phase
  useEffect(() => {
    if (flowchartData && flowchartData.root?.children?.length > 0) {
      setSelectedPhaseId(flowchartData.root.children[0].id);
    }
  }, [flowchartData]);

  // Generate nodes and edges
  const { initialNodes, initialEdges } = useMemo(() => {
    if (!flowchartData || !flowchartData.root) return { initialNodes: [], initialEdges: [] };
    const { nodes, edges } = buildFlowElements(flowchartData, direction, { isLight });
    return { initialNodes: nodes, initialEdges: edges };
  }, [flowchartData, direction, isLight]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Sync state if elements change
  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  // Handle node click to launch editable node drawer/modal
  const onNodeClick = useCallback((event, node) => {
    if (node.id === 'root' || node.type === 'workflowNode' || node.type === 'phaseNode' || node.data?.isPhase) {
      return;
    }
    setSelectedNode(node.data);
    setEditTitle(node.data.label || '');
    setEditSummary(node.data.details || '');
    setEditDetails(Array.isArray(node.data.features) ? [...node.data.features] : []);
    setNewDetailItem('');
    setNodeSaveError('');
    setIsDetailViewOpen(true);
  }, []);

  const handleCloseNodeModal = () => {
    if (isSavingNode) return;
    setIsDetailViewOpen(false);
    setSelectedNode(null);
    setNodeSaveError('');
  };

  const handleAddDetailItem = () => {
    const trimmed = newDetailItem.trim();
    if (!trimmed) return;
    setEditDetails((prev) => [...prev, trimmed]);
    setNewDetailItem('');
  };

  const handleUpdateDetailItem = (index, value) => {
    setEditDetails((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  };

  const handleRemoveDetailItem = (index) => {
    setEditDetails((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveNodeChanges = async (e) => {
    e?.preventDefault();
    if (!selectedNode) return;

    const cleanTitle = editTitle.trim();
    const cleanSummary = editSummary.trim();
    const cleanDetails = editDetails.map((item) => item.trim()).filter(Boolean);

    if (!cleanTitle) {
      setNodeSaveError('Title cannot be empty.');
      return;
    }
    if (!cleanSummary) {
      setNodeSaveError('Summary cannot be empty.');
      return;
    }

    const updatedData = {
      ...flowchartData,
      root: {
        ...flowchartData.root,
        children: (flowchartData.root?.children || []).map((phase) => {
          const matchesPhase = selectedNode.phaseId
            ? phase.id === selectedNode.phaseId
            : phase.label === selectedNode.phaseName;
          if (!matchesPhase) return phase;

          return {
            ...phase,
            children: (phase.children || []).map((task) => {
              const matchesTask = selectedNode.taskId
                ? task.id === selectedNode.taskId
                : task.label === selectedNode.label;
              if (!matchesTask) return task;

              return {
                ...task,
                label: cleanTitle,
                details: cleanSummary,
                features: cleanDetails
              };
            })
          };
        })
      }
    };

    setNodeSaveError('');
    setIsSavingNode(true);

    const previousData = flowchartData;
    const previousNode = selectedNode;

    // Update React Flow canvas immediately for responsive editing
    setFlowchartData(updatedData);
    setSelectedNode((prev) =>
      prev ? { ...prev, label: cleanTitle, details: cleanSummary, features: cleanDetails } : prev
    );

    if (activeWorkflowId && isSignedIn) {
      try {
        const token = await getToken();
        const response = await api.put(
          `/api/workflows/${activeWorkflowId}`,
          {
            workflow_data: updatedData,
            title: updatedData.root?.label
          },
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );

        if (!response.data?.success || !response.data?.workflow) {
          throw new Error(response.data?.message || 'Could not save workflow changes.');
        }

        const saved = response.data.workflow;
        setFlowchartData(saved.workflow_data);
        setWorkflowVersion(saved.version);
        localStorage.setItem('quickai_flowchart_data', JSON.stringify(saved.workflow_data));
        localStorage.setItem('quickai_flowchart_meta', JSON.stringify({
          id: saved.id,
          version: saved.version
        }));
        toast.success(`Saved changes (v${saved.version})`);
        setIsDetailViewOpen(false);
        setSelectedNode(null);
      } catch (err) {
        // Roll back canvas snapshot while keeping modal open with user's edits intact
        setFlowchartData(previousData);
        setSelectedNode(previousNode);
        const message = err.response?.data?.message || err.message || 'Failed to save changes.';
        setNodeSaveError(message);
        logApiFailure('Failed to update workflow node:', err);
        toast.error(message);
      } finally {
        setIsSavingNode(false);
      }
      return;
    }

    localStorage.setItem('quickai_flowchart_data', JSON.stringify(updatedData));
    setIsSavingNode(false);
    setIsDetailViewOpen(false);
    setSelectedNode(null);
    toast.success('Node updated locally.');
  };

  // Add custom node
  const handleAddNode = (e) => {
    e.preventDefault();
    if (!newNodeName.trim()) {
      toast.error("Please enter a task name!");
      return;
    }

    const newTask = {
      id: `custom-task-${Date.now()}`,
      label: newNodeName,
      details: newNodeDetails || "Custom developer outline.",
      tools: ["Custom"],
      features: [],
      databaseTables: [],
      apiEndpoints: [],
      testingTools: [],
      deploymentTools: []
    };

    const updatedData = {
      ...flowchartData,
      root: {
        ...flowchartData.root,
        children: (flowchartData.root?.children || []).map((phase) =>
          phase.id === selectedPhaseId
            ? { ...phase, children: [...(phase.children || []), newTask] }
            : phase
        )
      }
    };
    const targetPhase = updatedData.root?.children?.find(p => p.id === selectedPhaseId);
    if (targetPhase) {
      setFlowchartData(updatedData);
      localStorage.setItem('quickai_flowchart_data', JSON.stringify(updatedData));
      toast.success(`Task added to ${targetPhase.label}!`);
      setNewNodeName('');
      setNewNodeDetails('');
    } else {
      toast.error("Invalid phase selection.");
    }
  };

  const textFlowDiagram = useMemo(
    () => formatTextFlow(flowchartData, { direction, detailed: textDetailed, title: userPrompt }),
    [flowchartData, direction, textDetailed, userPrompt]
  );

  const handleCopyTextFlow = () => {
    navigator.clipboard.writeText(textFlowDiagram);
    setTextCopied(true);
    toast.success("Text flow with arrows copied!");
    setTimeout(() => setTextCopied(false), 2000);
  };

  const handleDownloadTextFlow = () => {
    const dataStr = "data:text/plain;charset=utf-8," + encodeURIComponent(textFlowDiagram);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `nexora-ai-codeflow-${Date.now()}.txt`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    toast.success("Text flow (.txt) downloaded!");
  };

  // Download logic as JSON
  const handleDownload = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(flowchartData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `nexora-ai-codeflow-${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    toast.success("Workflow config JSON exported!");
  };

  // Save flowchart logic
  const handleSave = () => {
    localStorage.setItem('quickai_flowchart_data', JSON.stringify(flowchartData));
    toast.success("Workflow successfully saved to workspace!");
  };

  const handleSelectSavedWorkflow = (savedWorkflow) => {
    if (!savedWorkflow?.workflow_data) {
      toast.error("Saved workflow has no flowchart data.");
      return;
    }

    const nextPrompt = savedWorkflow.prompt || savedWorkflow.title || "Saved Workflow";
    setFlowchartData(savedWorkflow.workflow_data);
    setUserPrompt(nextPrompt);
    setActiveWorkflowId(savedWorkflow.id);
    setWorkflowVersion(savedWorkflow.version ?? 1);
    setIsDetailViewOpen(false);
    setSelectedNode(null);
    setNodeSaveError('');
    localStorage.setItem('quickai_flowchart_data', JSON.stringify(savedWorkflow.workflow_data));
    localStorage.setItem('quickai_flowchart_prompt', nextPrompt);
    localStorage.setItem('quickai_flowchart_meta', JSON.stringify({
      id: savedWorkflow.id,
      version: savedWorkflow.version ?? 1
    }));
    setIsHistoryOpen(false);
    toast.success(`Loaded "${savedWorkflow.title || 'Saved Workflow'}"`);
  };

  const handleWorkflowDeleted = (deletedId) => {
    if (activeWorkflowId === deletedId) {
      setActiveWorkflowId(null);
      setWorkflowVersion(null);
      localStorage.removeItem('quickai_flowchart_meta');
    }
  };

  // Copy Terminal Script
  const handleCopyScript = () => {
    if (!flowchartData.bashCommand) return;
    navigator.clipboard.writeText(flowchartData.bashCommand);
    setCopied(true);
    toast.success("Bash command copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  // Export GitHub-ready Markdown technical specification
  const handleExportMarkdown = () => {
    try {
      const filename = downloadWorkflowMarkdown(flowchartData, {
        projectTitle: userPrompt,
        version: workflowVersion
      });
      toast.success(`Exported ${filename}`);
    } catch (err) {
      console.error('Markdown export failed:', err);
      toast.error('Failed to export Markdown spec.');
    }
  };

  // High-DPI PNG snapshot export
  const handleDownloadImage = async () => {
    const target = flowWrapperRef.current?.querySelector('.react-flow');
    if (!target) {
      toast.error('Switch to the Flowchart tab to export a PNG snapshot.');
      return;
    }

    const toastId = toast.loading('Rendering high-DPI snapshot...');
    try {
      const dataUrl = await toPng(target, {
        pixelRatio: 2.5,
        backgroundColor: isLight ? '#F4F4F5' : '#09090B',
        cacheBust: true,
        filter: (node) => {
          const className = typeof node?.className === 'string' ? node.className : '';
          return (
            !className.includes('react-flow__controls') &&
            !className.includes('react-flow__minimap') &&
            !className.includes('react-flow__panel') &&
            !className.includes('react-flow__attribution')
          );
        }
      });

      const link = document.createElement('a');
      link.download = `${slugifyProjectName(flowchartData?.root?.label || userPrompt)}-diagram.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('High-DPI PNG snapshot downloaded!', { id: toastId });
    } catch (err) {
      console.error('PNG snapshot export failed:', err);
      toast.error('Could not export PNG snapshot.', { id: toastId });
    }
  };

  const tabs = useMemo(() => {
    const list = [
      { id: 'flowchart', label: 'Flowchart' },
      { id: 'textflow', label: 'Text Flow' }
    ];
    if (flowchartData?.techStackDetails) {
      list.push({ id: 'techstack', label: 'Tech Stack' });
    }
    if (flowchartData?.bashCommand) {
      list.push({ id: 'scripts', label: 'Setup Scripts' });
    }
    return list;
  }, [flowchartData]);

  return (
    <div className="cf-shell w-full h-[calc(100vh-56px)] flex flex-col font-outfit relative overflow-hidden">

      {/* Single-Row Precision Sub-Header Toolbar */}
      <div className="cf-toolbar h-14 px-4 border-b flex items-center justify-between gap-3 z-30 shrink-0 relative">
        {/* Left: Back + Title + Version + Truncated Subtitle */}
        <div className="flex items-center gap-2.5 min-w-0 shrink">
          <button
            type="button"
            onClick={() => navigate('/ai/codeflow')}
            aria-label="Back to CodeFlow"
            title="Back to CodeFlow"
            className="cf-control-btn h-8 w-8 rounded-lg flex items-center justify-center shrink-0 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="cf-title text-[13px] font-semibold tracking-tight whitespace-nowrap">
                Interactive Architect
              </h1>
              {workflowVersion && (
                <span
                  title={activeWorkflowId ? "Saved version in Neon PostgreSQL" : "Local version"}
                  className="cf-version-badge rounded-full px-2 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap"
                >
                  v{workflowVersion}
                </span>
              )}
            </div>
            <p className="cf-muted text-xs truncate max-w-[260px] leading-tight">
              {userPrompt}
            </p>
          </div>
        </div>

        {/* Center: Flat Segmented Control */}
        <div className="cf-segmented p-1 rounded-xl flex items-center gap-0.5 shrink-0">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={active}
                className={`px-3 h-7 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  active ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Right: Unified Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsHistoryOpen(true)}
            title="Open saved workflows"
            className="cf-control-btn h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Saved</span>
          </button>

          {/* Consolidated Export Dropdown */}
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setIsExportOpen((open) => !open)}
              aria-expanded={isExportOpen}
              aria-haspopup="menu"
              className="cf-control-btn h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExportOpen ? 'rotate-180' : ''}`} />
            </button>

            {isExportOpen && (
              <div
                role="menu"
                className="cf-dropdown absolute right-0 top-[calc(100%+6px)] w-60 rounded-xl p-1.5 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsExportOpen(false);
                    handleExportMarkdown();
                  }}
                  className="cf-dropdown-item w-full flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition cursor-pointer"
                >
                  <FileDown className="w-4 h-4 mt-0.5 shrink-0 cf-muted" />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium leading-tight">Export Spec (.md)</span>
                    <span className="cf-muted block text-[11px] leading-snug mt-0.5">GitHub spec &amp; Mermaid graph</span>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsExportOpen(false);
                    handleDownloadImage();
                  }}
                  className="cf-dropdown-item w-full flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition cursor-pointer"
                >
                  <Camera className="w-4 h-4 mt-0.5 shrink-0 cf-muted" />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium leading-tight">Download PNG Snapshot</span>
                    <span className="cf-muted block text-[11px] leading-snug mt-0.5">Visual canvas image export</span>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsExportOpen(false);
                    handleDownload();
                  }}
                  className="cf-dropdown-item w-full flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition cursor-pointer"
                >
                  <FileJson className="w-4 h-4 mt-0.5 shrink-0 cf-muted" />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium leading-tight">Export JSON</span>
                    <span className="cf-muted block text-[11px] leading-snug mt-0.5">Raw schema configuration</span>
                  </span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSave}
            title="Save workflow"
            className="cf-charcoal-btn h-9 px-3.5 rounded-lg flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Workflow</span>
          </button>

          <button
            type="button"
            onClick={() => setIsInspectorOpen((open) => !open)}
            aria-label={isInspectorOpen ? 'Hide task inspector' : 'Show task inspector'}
            aria-pressed={isInspectorOpen}
            title={isInspectorOpen ? 'Hide task panel' : 'Show task panel'}
            className="cf-control-btn h-9 w-9 rounded-lg flex items-center justify-center shrink-0 transition cursor-pointer"
          >
            <PanelRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Workspace Frame */}
      <div className="flex-1 min-h-0 relative flex overflow-hidden">

        {/* ================= FLOWCHART VIEW ================= */}
        {activeTab === 'flowchart' && (
          <div ref={flowWrapperRef} className="cf-canvas-bg flex-1 min-w-0 h-full relative overflow-hidden">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              nodeTypes={nodeTypes}
              onNodeClick={onNodeClick}
              fitView
              fitViewOptions={{ padding: 0.14, minZoom: 0.75, maxZoom: 1.25 }}
              minZoom={0.25}
              maxZoom={2}
              defaultEdgeOptions={{
                type: 'smoothstep',
                style: { stroke: isLight ? '#52525b' : '#a1a1aa', strokeWidth: 2 }
              }}
            >
              <Background
                variant="dots"
                color={isLight ? '#d4d4d8' : '#27272a'}
                gap={20}
                size={1.2}
              />
              <CanvasFloatingToolbar direction={direction} setDirection={setDirection} />
              <Controls
                position="bottom-left"
                showInteractive={false}
                className="cf-flow-controls"
                style={{ left: 16, bottom: 16 }}
              />
              <MiniMap
                position="bottom-right"
                nodeColor={(node) => node.data?.color || (isLight ? '#27272a' : '#71717a')}
                maskColor={isLight ? 'rgba(250, 250, 250, 0.72)' : 'rgba(9, 9, 11, 0.72)'}
                className="cf-flow-minimap"
                style={{ width: 148, height: 96, right: 16, bottom: 16 }}
              />
            </ReactFlow>
          </div>
        )}

        {/* ================= TEXT FLOW (ARROWS) VIEW ================= */}
        {activeTab === 'textflow' && (
          <div className="flex-1 min-w-0 overflow-y-auto p-6 sm:p-8">
            <div className="max-w-5xl mx-auto space-y-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="cf-title text-xl font-semibold tracking-tight flex items-center gap-2">
                    <FileText className="w-5 h-5 cf-muted" />
                    Text Architecture Flow
                  </h2>
                  <p className="cf-muted text-sm mt-1">
                    Lightweight arrow-based roadmap — instant copy or export.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="cf-segmented p-1 rounded-xl flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setDirection('vertical')}
                      className={`h-7 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${direction === 'vertical' ? 'cf-charcoal-pill' : 'cf-tab-inactive'}`}
                    >
                      Vertical ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => setDirection('horizontal')}
                      className={`h-7 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${direction === 'horizontal' ? 'cf-charcoal-pill' : 'cf-tab-inactive'}`}
                    >
                      Horizontal →
                    </button>
                  </div>
                  <div className="cf-segmented p-1 rounded-xl flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setTextDetailed(false)}
                      className={`h-7 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${!textDetailed ? 'cf-charcoal-pill' : 'cf-tab-inactive'}`}
                    >
                      Compact
                    </button>
                    <button
                      type="button"
                      onClick={() => setTextDetailed(true)}
                      className={`h-7 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${textDetailed ? 'cf-charcoal-pill' : 'cf-tab-inactive'}`}
                    >
                      Detailed
                    </button>
                  </div>
                </div>
              </div>

              <div className="cf-card rounded-2xl overflow-hidden">
                <div className="cf-divider-border h-11 border-b px-4 flex items-center justify-between gap-2">
                  <span className="cf-muted text-xs font-mono">codeflow-arrows.txt</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyTextFlow}
                      className="cf-control-btn h-7 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium transition cursor-pointer"
                    >
                      {textCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      {textCopied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadTextFlow}
                      className="cf-charcoal-btn h-7 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium transition cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      .txt
                    </button>
                  </div>
                </div>
                <pre className="p-6 font-mono text-xs sm:text-[13px] leading-6 whitespace-pre overflow-x-auto">{textFlowDiagram}</pre>
              </div>
            </div>
          </div>
        )}

        {/* ================= TECH STACK VIEW ================= */}
        {activeTab === 'techstack' && flowchartData?.techStackDetails && (
          <div className="flex-1 min-w-0 overflow-y-auto p-6 sm:p-8">
            <div className="max-w-5xl mx-auto space-y-6">
              <div>
                <h2 className="cf-title text-xl font-semibold tracking-tight">Smart Tech Stack Blueprint</h2>
                <p className="cf-muted text-sm mt-1">
                  Recommended libraries and configurations selected for your prompt.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {flowchartData.techStackDetails.map((tech, idx) => (
                  <div key={idx} className="cf-card p-5 rounded-2xl transition hover:-translate-y-0.5">
                    <div className="flex items-center justify-between mb-3">
                      <span className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] uppercase font-semibold tracking-wider">
                        {tech.category}
                      </span>
                      <div className="flex items-center gap-0.5 text-amber-500">
                        {[...Array(5)].map((_, sIdx) => (
                          <Star
                            key={sIdx}
                            className={`w-3.5 h-3.5 ${sIdx < (tech.rating || 5) ? 'fill-current' : 'opacity-20'}`}
                          />
                        ))}
                      </div>
                    </div>

                    <h3 className="cf-title text-base font-semibold mb-1.5">
                      {tech.name}
                    </h3>
                    <p className="cf-muted text-xs leading-relaxed mb-4">
                      {tech.whyToUse}
                    </p>

                    {tech.alternatives && tech.alternatives.length > 0 && (
                      <div className="cf-divider-border border-t pt-3">
                        <span className="cf-muted text-[10px] uppercase font-semibold tracking-wider block mb-2">Alternatives</span>
                        <div className="flex flex-wrap gap-1.5">
                          {tech.alternatives.map((alt, aIdx) => (
                            <span key={aIdx} className="cf-version-badge text-[10px] px-2 py-0.5 rounded-full font-medium">
                              {alt}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= SETUP SCRIPTS VIEW ================= */}
        {activeTab === 'scripts' && flowchartData?.bashCommand && (
          <div className="flex-1 min-w-0 w-full overflow-y-auto overflow-x-hidden">
            <div className="w-full max-w-4xl mx-auto px-6 sm:px-8 py-8 min-w-0 text-left space-y-5">
              <div>
                <h2 className="cf-title font-sans antialiased text-xl font-semibold tracking-tight">
                  Scaffolding Setup Scripts
                </h2>
                <p className="cf-muted font-sans text-sm mt-1">
                  Run the terminal script below to initialize directories and install dependencies.
                </p>
              </div>

              <div className="cf-terminal-card rounded-xl shadow-lg overflow-hidden w-full min-w-0">
                <div className="cf-terminal-header px-4 py-2.5 flex items-center justify-between gap-3">
                  <span className="cf-terminal-label text-xs font-mono truncate">
                    sh — terminal console
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="cf-terminal-copy-btn shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="font-mono text-[13.5px] leading-relaxed overflow-x-auto p-5">
                  <div className="flex items-start min-w-0">
                    <span className="cf-terminal-prompt select-none mr-2 shrink-0">$</span>
                    <pre className="cf-terminal-code whitespace-pre-wrap break-words m-0 flex-1 min-w-0 font-mono">
                      {flowchartData.bashCommand}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= COLLAPSIBLE RIGHT INSPECTOR PANEL ================= */}
        {isInspectorOpen && (
          <aside className="cf-inspector w-[300px] shrink-0 border-l h-full flex flex-col justify-between overflow-y-auto z-10">
            <div className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 cf-muted" />
                  <h3 className="cf-muted text-[11px] font-semibold uppercase tracking-wider">
                    Append Custom Task
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsInspectorOpen(false)}
                  aria-label="Close task panel"
                  title="Close panel"
                  className="cf-tab-inactive h-6 w-6 rounded-md flex items-center justify-center transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <form onSubmit={handleAddNode} className="space-y-4">
                <div>
                  <label htmlFor="cf-target-phase" className="cf-muted text-[11px] font-semibold uppercase tracking-wide block mb-1.5">
                    Target Phase
                  </label>
                  <select
                    id="cf-target-phase"
                    value={selectedPhaseId}
                    onChange={(e) => setSelectedPhaseId(e.target.value)}
                    className="cf-input w-full h-9 px-3 text-sm rounded-lg outline-none transition"
                  >
                    {flowchartData.root?.children?.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cf-task-name" className="cf-muted text-[11px] font-semibold uppercase tracking-wide block mb-1.5">
                    Task Name
                  </label>
                  <input
                    id="cf-task-name"
                    type="text"
                    value={newNodeName}
                    onChange={(e) => setNewNodeName(e.target.value)}
                    placeholder="e.g. Verify CORS headers"
                    className="cf-input w-full h-9 px-3 text-sm rounded-lg outline-none transition"
                  />
                </div>

                <div>
                  <label htmlFor="cf-task-details" className="cf-muted text-[11px] font-semibold uppercase tracking-wide block mb-1.5">
                    Details
                  </label>
                  <textarea
                    id="cf-task-details"
                    value={newNodeDetails}
                    onChange={(e) => setNewNodeDetails(e.target.value)}
                    placeholder="Describe task scope..."
                    className="cf-input w-full min-h-[88px] px-3 py-2 text-sm rounded-lg outline-none transition resize-y"
                  />
                </div>

                <button
                  type="submit"
                  className="cf-add-node-btn w-full h-9 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Custom Node
                </button>
              </form>
            </div>

            <div className="cf-divider-border border-t px-4 py-3 pb-4 text-[11px] cf-muted leading-relaxed">
              <p className="flex items-start gap-2 pr-14">
                <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Click any task node to edit title, summary, or details list.</span>
              </p>
            </div>
          </aside>
        )}

      </div>

      {/* ================= EDITABLE NODE DRAWER / MODAL ================= */}
      {isDetailViewOpen && selectedNode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <form
            onSubmit={handleSaveNodeChanges}
            className="cf-modal w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl shadow-2xl relative overflow-hidden"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={handleCloseNodeModal}
              disabled={isSavingNode}
              aria-label="Close modal"
              className="cf-tab-inactive absolute top-4 right-4 h-8 w-8 rounded-lg flex items-center justify-center transition cursor-pointer disabled:opacity-50"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="p-6 space-y-5 overflow-y-auto flex-1">
              {/* Header */}
              <div className="flex items-start gap-3 pr-8">
                <div
                  className="p-2.5 rounded-xl border shrink-0 cf-divider-border"
                  style={{ borderTop: `2.5px solid ${selectedNode.color || '#27272a'}` }}
                >
                  <Sparkles className="w-4 h-4" style={{ color: selectedNode.color || '#52525b' }} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="cf-muted text-[11px] uppercase font-semibold tracking-wider">
                      {selectedNode.phaseName || 'Task Blueprint'} Node
                    </span>
                    {workflowVersion && (
                      <span className="cf-version-badge text-[10px] font-medium px-1.5 py-0.5 rounded-full">
                        v{workflowVersion}
                      </span>
                    )}
                  </div>
                  <h2 className="cf-title text-base font-semibold mt-0.5">Edit Stage Node</h2>
                </div>
              </div>

              {nodeSaveError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-500">
                  {nodeSaveError}
                </div>
              )}

              {/* Title Input */}
              <div className="space-y-1.5">
                <label htmlFor="edit-node-title" className="cf-muted text-[11px] uppercase font-semibold tracking-wide block">
                  Title
                </label>
                <input
                  id="edit-node-title"
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  disabled={isSavingNode}
                  placeholder="Stage title"
                  className="cf-input w-full h-9 px-3 rounded-lg outline-none text-sm font-medium transition disabled:opacity-60"
                />
              </div>

              {/* Summary Textarea */}
              <div className="space-y-1.5">
                <label htmlFor="edit-node-summary" className="cf-muted text-[11px] uppercase font-semibold tracking-wide block">
                  Summary
                </label>
                <textarea
                  id="edit-node-summary"
                  rows={3}
                  value={editSummary}
                  onChange={(e) => setEditSummary(e.target.value)}
                  disabled={isSavingNode}
                  placeholder="Describe the scope and goals for this stage..."
                  className="cf-input w-full px-3 py-2 rounded-lg outline-none text-sm transition resize-none leading-relaxed disabled:opacity-60"
                />
              </div>

              {/* Editable Details List */}
              <div className="space-y-2">
                <span className="cf-muted text-[11px] uppercase font-semibold tracking-wide block">
                  Details List ({editDetails.length})
                </span>

                {editDetails.length > 0 && (
                  <div className="space-y-2">
                    {editDetails.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item}
                          onChange={(e) => handleUpdateDetailItem(idx, e.target.value)}
                          disabled={isSavingNode}
                          className="cf-input flex-1 h-9 px-3 rounded-lg outline-none text-xs transition disabled:opacity-60"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveDetailItem(idx)}
                          disabled={isSavingNode}
                          title="Remove detail item"
                          className="cf-control-btn h-9 w-9 rounded-lg flex items-center justify-center hover:!border-rose-400 hover:!text-rose-500 transition cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newDetailItem}
                    onChange={(e) => setNewDetailItem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDetailItem();
                      }
                    }}
                    disabled={isSavingNode}
                    placeholder="Add a detail item and press Enter"
                    className="cf-input flex-1 h-9 px-3 border-dashed rounded-lg outline-none text-xs transition disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={handleAddDetailItem}
                    disabled={isSavingNode || !newDetailItem.trim()}
                    title="Add detail item"
                    className="cf-control-btn h-9 px-3 rounded-lg flex items-center gap-1 text-xs font-medium transition cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>

              {/* Read-only Metadata Tags */}
              <div className="cf-divider-border grid grid-cols-1 sm:grid-cols-2 gap-4 border-t pt-4">
                {selectedNode.tools && selectedNode.tools.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="cf-muted text-[10px] uppercase font-semibold tracking-wider block">Recommended Tools</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.tools.map((t, idx) => (
                        <span key={idx} className="cf-version-badge text-xs px-2 py-0.5 rounded-md font-medium">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.databaseTables && selectedNode.databaseTables.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="cf-muted text-[10px] uppercase font-semibold tracking-wider block">Database Entities</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.databaseTables.map((db, idx) => (
                        <span key={idx} className="cf-version-badge text-xs px-2 py-0.5 rounded-md font-mono">
                          {db}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.apiEndpoints && selectedNode.apiEndpoints.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="cf-muted text-[10px] uppercase font-semibold tracking-wider block">REST API Routes</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.apiEndpoints.map((apiRoute, idx) => (
                        <span key={idx} className="cf-version-badge text-xs px-2 py-0.5 rounded-md font-mono">
                          {apiRoute}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.testingTools && selectedNode.testingTools.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="cf-muted text-[10px] uppercase font-semibold tracking-wider block">Testing Libraries</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.testingTools.map((testItem, idx) => (
                        <span key={idx} className="cf-version-badge text-xs px-2 py-0.5 rounded-md font-medium">
                          {testItem}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.deploymentTools && selectedNode.deploymentTools.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="cf-muted text-[10px] uppercase font-semibold tracking-wider block">CI/CD &amp; DevOps</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.deploymentTools.map((dep, idx) => (
                        <span key={idx} className="cf-version-badge text-xs px-2 py-0.5 rounded-md font-medium">
                          {dep}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="cf-divider-border flex items-center justify-between gap-3 border-t px-6 py-3.5 shrink-0">
              <span className="cf-muted text-[11px]">
                {activeWorkflowId
                  ? 'Saving updates Neon PostgreSQL and bumps version.'
                  : 'Local preview mode — changes save to this browser.'}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCloseNodeModal}
                  disabled={isSavingNode}
                  className="cf-control-btn h-9 px-3.5 rounded-lg text-xs font-medium transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingNode}
                  className="cf-charcoal-btn h-9 px-4 rounded-lg text-xs font-medium transition flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isSavingNode ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      Save Changes
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <SavedWorkflowsPanel
        variant="drawer"
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        activeWorkflowId={activeWorkflowId}
        onSelectWorkflow={handleSelectSavedWorkflow}
        onWorkflowDeleted={handleWorkflowDeleted}
      />

    </div>
  );
};

export default Flowchart;
