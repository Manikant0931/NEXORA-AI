
import Button from '../components/ui/Button';
import React, { useState, useEffect, useCallback, useMemo, useRef, useContext } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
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
  Layers,
  PanelRight,
  Camera,
  FileJson,
  Scan,
  Share2,
  Eye,
  Lock,
  Package,
  Github
} from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import { toPng } from 'html-to-image';
import toast from 'react-hot-toast';
import TaskNode from "../components/TaskNode";
import SavedWorkflowsPanel from "../components/SavedWorkflowsPanel";
import RepoInsightsPanel from "../components/RepoInsightsPanel";
import LiveCursors from "../components/LiveCursors";
import ShareRoomModal from "../components/ShareRoomModal";
import ScaffoldExportModal from "../components/ScaffoldExportModal";
import { useWorkflowCollab } from "../hooks/useWorkflowCollab";
import ThemeContext from "../config/ThemeContext";
import api, { logApiFailure } from "../config/api";
import { buildFlowElements, layoutRepoGraph } from "../utils/buildFlowElements";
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
    
    return <Layers className="w-3.5 h-3.5 text-purple-400 shrink-0" />;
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
  const { workflowId: routeWorkflowId } = useParams();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get('invite')?.trim() || '';
  const { getToken, isSignedIn } = useAuth();
  const { theme } = useContext(ThemeContext);
  const isLight = theme === 'light';
  const storedMeta = useMemo(() => readStoredWorkflowMeta(), []);
  const exportMenuRef = useRef(null);
  const flowWrapperRef = useRef(null);
  const isRemoteUpdateRef = useRef(false);
  const skipLayoutResetRef = useRef(false);
  const workflowVersionRef = useRef(null);

  // Retrieve flow config (skip local cache when opening a specific shared room URL)
  const initialData = useMemo(() => {
    if (routeWorkflowId) return null;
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
  }, [location.state, routeWorkflowId]);

  const [userPrompt, setUserPrompt] = useState(() => {
    if (routeWorkflowId) return "Loading shared workflow...";
    if (location.state?.userPrompt) return location.state.userPrompt;
    return localStorage.getItem('quickai_flowchart_prompt') || "AI Workflow Generator";
  });

  const [flowchartData, setFlowchartData] = useState(initialData);
  const repoAnalysis = useMemo(
    () => flowchartData?.repoAnalysis || (routeWorkflowId ? null : location.state?.repoAnalysis) || null,
    [flowchartData, location.state, routeWorkflowId]
  );
  const [inspectorTab, setInspectorTab] = useState(() => (
    initialData?.repoAnalysis || (!routeWorkflowId && location.state?.repoAnalysis) ? 'insights' : 'add'
  ));
  const [activeWorkflowId, setActiveWorkflowId] = useState(
    routeWorkflowId || location.state?.workflowId || storedMeta.id || null
  );
  const [workflowVersion, setWorkflowVersion] = useState(
    routeWorkflowId
      ? null
      : location.state?.workflowVersion || storedMeta.version || (location.state?.workflowId || storedMeta.id ? 1 : null)
  );
  const [accessRole, setAccessRole] = useState(routeWorkflowId ? null : 'owner');
  const [cacheMeta, setCacheMeta] = useState(() => {
    if (routeWorkflowId) return null;
    if (location.state?.cacheMeta) return location.state.cacheMeta;
    try {
      const raw = localStorage.getItem('quickai_flowchart_cache_meta');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [isLoadingSharedRoom, setIsLoadingSharedRoom] = useState(Boolean(routeWorkflowId));
  const [accessError, setAccessError] = useState(null);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isScaffoldOpen, setIsScaffoldOpen] = useState(false);
  const [scaffoldTab, setScaffoldTab] = useState('zip');
  const [isSavingWorkflow, setIsSavingWorkflow] = useState(false);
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
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [isDetailViewOpen, setIsDetailViewOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editDetails, setEditDetails] = useState([]);
  const [newDetailItem, setNewDetailItem] = useState('');
  const [isSavingNode, setIsSavingNode] = useState(false);
  const [nodeSaveError, setNodeSaveError] = useState('');

  // Copy state
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    workflowVersionRef.current = workflowVersion;
  }, [workflowVersion]);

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

  // Load shared or deep-linked workflow room via /api/workflows/:id/access
  useEffect(() => {
    if (!routeWorkflowId) {
      setIsLoadingSharedRoom(false);
      setAccessError(null);
      return undefined;
    }

    let cancelled = false;
    const loadSharedRoom = async () => {
      if (!isSignedIn) return;
      setIsLoadingSharedRoom(true);
      setAccessError(null);

      try {
        const token = await getToken();
        const query = inviteToken ? `?invite=${encodeURIComponent(inviteToken)}` : '';
        const response = await api.get(`/api/workflows/${routeWorkflowId}/access${query}`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        const saved = response.data?.workflow;
        if (!cancelled && response.data?.success && saved?.workflow_data) {
          const roleFromApi = response.data.role || 'viewer';
          setFlowchartData(saved.workflow_data);
          setActiveWorkflowId(saved.id);
          setWorkflowVersion(saved.version ?? 1);
          setAccessRole(roleFromApi);
          setUserPrompt(saved.prompt || saved.title || 'Shared Workflow');
          setInspectorTab(saved.workflow_data?.repoAnalysis ? 'insights' : 'add');

          if (roleFromApi === 'owner') {
            localStorage.setItem('quickai_flowchart_data', JSON.stringify(saved.workflow_data));
            localStorage.setItem('quickai_flowchart_meta', JSON.stringify({
              id: saved.id,
              version: saved.version ?? 1
            }));
            if (saved.prompt) {
              localStorage.setItem('quickai_flowchart_prompt', saved.prompt);
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            err.response?.data?.message ||
            'This workflow is private, missing, or the invite link has been revoked.';
          setAccessError(message);
          setAccessRole(null);
        }
      } finally {
        if (!cancelled) setIsLoadingSharedRoom(false);
      }
    };

    loadSharedRoom();
    return () => {
      cancelled = true;
    };
  }, [getToken, inviteToken, isSignedIn, routeWorkflowId]);

  // Sync persisted version and workflow_data from NeonDB after page refresh (solo mode only)
  useEffect(() => {
    if (routeWorkflowId) return undefined;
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
          setAccessRole('owner');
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
  }, [activeWorkflowId, getToken, isSignedIn, routeWorkflowId]);

  // Sync default selected phase
  useEffect(() => {
    if (flowchartData && flowchartData.root?.children?.length > 0 && !selectedPhaseId) {
      setSelectedPhaseId(flowchartData.root.children[0].id);
    }
  }, [flowchartData, selectedPhaseId]);

  // Generate nodes and edges (preserve real inter-layer/module edges for analyzed GitHub repos)
  const { initialNodes, initialEdges } = useMemo(() => {
    if (!flowchartData || !flowchartData.root) return { initialNodes: [], initialEdges: [] };
    if (repoAnalysis?.graph?.nodes?.length > 0) {
      const { nodes, edges } = layoutRepoGraph(repoAnalysis.graph, direction, { isLight });
      return { initialNodes: nodes, initialEdges: edges };
    }
    const { nodes, edges } = buildFlowElements(flowchartData, direction, { isLight });
    return { initialNodes: nodes, initialEdges: edges };
  }, [flowchartData, repoAnalysis, direction, isLight]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Sync state if elements change (skip resetting dragged positions on remote edits)
  useEffect(() => {
    if (skipLayoutResetRef.current) {
      skipLayoutResetRef.current = false;
      return;
    }
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  // Apply remote collaboration mutations with immutable React Flow updates & queueMicrotask guard
  const releaseRemoteGuard = useCallback(() => {
    queueMicrotask(() => {
      isRemoteUpdateRef.current = false;
    });
  }, []);

  const handleRemoteNodeMove = useCallback(({ nodeId, position }) => {
    if (!nodeId || !position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return;
    isRemoteUpdateRef.current = true;
    const nextPos = { x: position.x, y: position.y };
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, position: nextPos } : n))
    );
    releaseRemoteGuard();
  }, [releaseRemoteGuard, setNodes]);

  const handleRemoteNodeUpdate = useCallback(({ nodeId, data }) => {
    if (!nodeId || !data) return;
    isRemoteUpdateRef.current = true;
    skipLayoutResetRef.current = true;

    const patch = {
      ...(typeof data.label === 'string' ? { label: data.label } : {}),
      ...(typeof data.details === 'string' ? { details: data.details } : {}),
      ...(Array.isArray(data.features) ? { features: [...data.features] } : {})
    };

    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId) return n;
        return {
          ...n,
          data: {
            ...n.data,
            ...patch
          }
        };
      })
    );

    setSelectedNode((prev) => {
      if (!prev) return prev;
      const matchesId = selectedNodeId && selectedNodeId === nodeId;
      const matchesTask = data.taskId && prev.taskId === data.taskId && (!data.phaseId || prev.phaseId === data.phaseId);
      return matchesId || matchesTask ? { ...prev, ...patch } : prev;
    });

    setFlowchartData((prev) => {
      if (!prev?.root?.children) return prev;
      const updatedRepoAnalysis = prev?.repoAnalysis?.graph?.nodes
        ? {
            ...prev.repoAnalysis,
            graph: {
              ...prev.repoAnalysis.graph,
              nodes: prev.repoAnalysis.graph.nodes.map((node) =>
                node.id === nodeId
                  ? { ...node, data: { ...node.data, ...patch } }
                  : node
              )
            }
          }
        : prev?.repoAnalysis;

      return {
        ...prev,
        ...(updatedRepoAnalysis ? { repoAnalysis: updatedRepoAnalysis } : {}),
        root: {
          ...prev.root,
          children: prev.root.children.map((phase) => {
            if (data.phaseId && phase.id !== data.phaseId) return phase;
            return {
              ...phase,
              children: (phase.children || []).map((task) => {
                const candidateId = `${phase.id}-${task.id}`;
                const match = data.taskId ? task.id === data.taskId : candidateId === nodeId;
                if (!match) return task;
                return { ...task, ...patch };
              })
            };
          })
        }
      };
    });

    releaseRemoteGuard();
  }, [releaseRemoteGuard, selectedNodeId, setNodes]);

  const handleRemoteNodeAdd = useCallback(({ node, edge }) => {
    if (!node?.id) return;
    isRemoteUpdateRef.current = true;
    skipLayoutResetRef.current = true;

    const clonedNode = {
      ...node,
      position: node.position ? { x: node.position.x, y: node.position.y } : { x: 0, y: 0 },
      data: { ...(node.data || {}) }
    };

    setNodes((prev) => (prev.some((n) => n.id === clonedNode.id) ? prev : [...prev, clonedNode]));
    if (edge?.id) {
      const clonedEdge = { ...edge };
      setEdges((prev) => (prev.some((e) => e.id === clonedEdge.id) ? prev : [...prev, clonedEdge]));
    }

    const phaseId = clonedNode.data?.phaseId;
    const taskId = clonedNode.data?.taskId;
    if (phaseId && taskId) {
      setFlowchartData((prev) => {
        if (!prev?.root?.children) return prev;
        const newTask = {
          id: taskId,
          label: clonedNode.data.label || 'New Task',
          details: clonedNode.data.details || 'Custom developer outline.',
          tools: Array.isArray(clonedNode.data.tools) ? clonedNode.data.tools : ['Custom'],
          features: Array.isArray(clonedNode.data.features) ? clonedNode.data.features : [],
          databaseTables: Array.isArray(clonedNode.data.databaseTables) ? clonedNode.data.databaseTables : [],
          apiEndpoints: Array.isArray(clonedNode.data.apiEndpoints) ? clonedNode.data.apiEndpoints : [],
          testingTools: Array.isArray(clonedNode.data.testingTools) ? clonedNode.data.testingTools : [],
          deploymentTools: Array.isArray(clonedNode.data.deploymentTools) ? clonedNode.data.deploymentTools : []
        };

        return {
          ...prev,
          root: {
            ...prev.root,
            children: prev.root.children.map((phase) => {
              if (phase.id !== phaseId) return phase;
              if ((phase.children || []).some((t) => t.id === taskId)) return phase;
              return { ...phase, children: [...(phase.children || []), newTask] };
            })
          }
        };
      });
    }

    releaseRemoteGuard();
  }, [releaseRemoteGuard, setEdges, setNodes]);

  const handleRemoteNodeDelete = useCallback(({ nodeId }) => {
    if (!nodeId) return;
    isRemoteUpdateRef.current = true;
    skipLayoutResetRef.current = true;

    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setEdges((prev) => prev.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setFlowchartData((prev) => {
      if (!prev?.root?.children) return prev;
      const updatedRepoAnalysis = prev?.repoAnalysis?.graph?.nodes
        ? {
            ...prev.repoAnalysis,
            graph: {
              ...prev.repoAnalysis.graph,
              nodes: prev.repoAnalysis.graph.nodes.filter((n) => n.id !== nodeId),
              edges: (prev.repoAnalysis.graph.edges || []).filter((e) => e.source !== nodeId && e.target !== nodeId)
            }
          }
        : prev?.repoAnalysis;

      return {
        ...prev,
        ...(updatedRepoAnalysis ? { repoAnalysis: updatedRepoAnalysis } : {}),
        root: {
          ...prev.root,
          children: prev.root.children.map((phase) => ({
            ...phase,
            children: (phase.children || []).filter((task) => `${phase.id}-${task.id}` !== nodeId)
          }))
        }
      };
    });

    if (selectedNodeId === nodeId) {
      setIsDetailViewOpen(false);
      setSelectedNode(null);
      setSelectedNodeId(null);
    }

    releaseRemoteGuard();
  }, [releaseRemoteGuard, selectedNodeId, setEdges, setNodes]);

  const handleRemoteWorkflowSync = useCallback((payload) => {
    if (!payload) return;
    isRemoteUpdateRef.current = true;
    skipLayoutResetRef.current = true;

    if (payload.direction === 'vertical' || payload.direction === 'horizontal') {
      setDirection(payload.direction);
    }
    if (Array.isArray(payload.nodes)) {
      setNodes(payload.nodes.map((n) => ({
        ...n,
        position: n.position ? { x: n.position.x, y: n.position.y } : { x: 0, y: 0 },
        data: { ...(n.data || {}) }
      })));
    }
    if (Array.isArray(payload.edges)) {
      setEdges(payload.edges.map((e) => ({ ...e })));
    }
    if (payload.workflowData && typeof payload.workflowData === 'object') {
      setFlowchartData(payload.workflowData);
    }
    if (Number.isInteger(payload.version)) {
      setWorkflowVersion(payload.version);
    }

    releaseRemoteGuard();
  }, [releaseRemoteGuard, setEdges, setNodes]);

  const handleRemoteWorkflowSaved = useCallback(({ version, savedBy, workflowData }) => {
    if (workflowData && typeof workflowData === 'object') {
      isRemoteUpdateRef.current = true;
      skipLayoutResetRef.current = true;
      setFlowchartData(workflowData);
      releaseRemoteGuard();
    }
    if (!Number.isInteger(version)) return;
    if (workflowVersionRef.current && version <= workflowVersionRef.current) return;
    setWorkflowVersion(version);
    toast.success(`${savedBy || 'Collaborator'} saved v${version}`);
  }, [releaseRemoteGuard]);

  const handlePermissionDenied = useCallback(() => {
    toast.error('View-only mode: edits are disabled.');
  }, []);

  const handleCollabError = useCallback((payload) => {
    if (payload?.code === 'FORBIDDEN') {
      toast.error(payload.message || 'View-only mode: edits are disabled.');
    }
  }, []);

  const collab = useWorkflowCollab({
    workflowId: activeWorkflowId,
    inviteToken,
    fallbackRole: routeWorkflowId ? accessRole : 'owner',
    enabled: Boolean(isSignedIn && activeWorkflowId && !accessError && !isLoadingSharedRoom),
    onNodeMove: handleRemoteNodeMove,
    onNodeUpdate: handleRemoteNodeUpdate,
    onNodeAdd: handleRemoteNodeAdd,
    onNodeDelete: handleRemoteNodeDelete,
    onWorkflowSync: handleRemoteWorkflowSync,
    onWorkflowSaved: handleRemoteWorkflowSaved,
    onPermissionDenied: handlePermissionDenied,
    onCollabError: handleCollabError
  });

  const effectiveRole = collab.role || accessRole || (routeWorkflowId ? null : 'owner');
  const isViewer = effectiveRole === 'viewer';
  const isOwner = effectiveRole === 'owner';
  const canEdit = effectiveRole === 'owner' || effectiveRole === 'editor';

  const handleNodesChangeGuarded = useCallback(
    (changes) => {
      if (isViewer) {
        const safeChanges = changes.filter((c) => c.type !== 'position' || !c.dragging);
        onNodesChange(safeChanges);
        return;
      }
      onNodesChange(changes);
    },
    [isViewer, onNodesChange]
  );

  const handleNodeDrag = useCallback(
    (_event, node) => {
      if (isRemoteUpdateRef.current || !canEdit || !node?.id || !node?.position) return;
      collab.emitNodeMove(node.id, node.position);
    },
    [canEdit, collab]
  );

  const handleNodeDragStop = useCallback(
    (_event, node) => {
      if (isRemoteUpdateRef.current || !canEdit || !node?.id || !node?.position) return;
      collab.emitNodeMove(node.id, node.position);
    },
    [canEdit, collab]
  );

  // Handle direction change & sync full canvas layout to room
  const handleDirectionChange = useCallback((nextDirection) => {
    if (nextDirection !== 'vertical' && nextDirection !== 'horizontal') return;
    setDirection(nextDirection);
    if (!isRemoteUpdateRef.current && canEdit && activeWorkflowId) {
      const nextLayout = repoAnalysis?.graph?.nodes?.length > 0
        ? layoutRepoGraph(repoAnalysis.graph, nextDirection, { isLight })
        : buildFlowElements(flowchartData, nextDirection, { isLight });
      collab.emitWorkflowSync({
        nodes: nextLayout.nodes,
        edges: nextLayout.edges,
        direction: nextDirection,
        version: workflowVersionRef.current || undefined
      });
    }
  }, [activeWorkflowId, canEdit, collab, flowchartData, isLight, repoAnalysis]);

  // Handle node click to launch editable (or read-only for viewers) node modal
  const onNodeClick = useCallback((event, node) => {
    if (node.id === 'root' || node.type === 'workflowNode' || node.type === 'phaseNode' || node.data?.isPhase) {
      return;
    }
    setSelectedNode(node.data);
    setSelectedNodeId(node.id);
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
    setSelectedNodeId(null);
    setNodeSaveError('');
  };

  const handleDeleteSelectedNode = () => {
    if (isViewer || !selectedNodeId) return;
    const nodeIdToDelete = selectedNodeId;
    skipLayoutResetRef.current = true;
    const nextNodes = nodes.filter((n) => n.id !== nodeIdToDelete);
    const nextEdges = edges.filter((e) => e.source !== nodeIdToDelete && e.target !== nodeIdToDelete);
    setNodes(nextNodes);
    setEdges(nextEdges);

    const updatedData = {
      ...flowchartData,
      ...(flowchartData?.repoAnalysis?.graph?.nodes
        ? {
            repoAnalysis: {
              ...flowchartData.repoAnalysis,
              graph: {
                ...flowchartData.repoAnalysis.graph,
                nodes: flowchartData.repoAnalysis.graph.nodes.filter((n) => n.id !== nodeIdToDelete),
                edges: (flowchartData.repoAnalysis.graph.edges || []).filter((e) => e.source !== nodeIdToDelete && e.target !== nodeIdToDelete)
              }
            }
          }
        : {}),
      root: {
        ...flowchartData.root,
        children: (flowchartData.root?.children || []).map((phase) => ({
          ...phase,
          children: (phase.children || []).filter((task) => `${phase.id}-${task.id}` !== nodeIdToDelete)
        }))
      }
    };
    setFlowchartData(updatedData);
    collab.emitNodeDelete(nodeIdToDelete);
    collab.emitWorkflowSync({
      nodes: nextNodes,
      edges: nextEdges,
      workflowData: updatedData,
      version: workflowVersionRef.current || undefined
    });
    setIsDetailViewOpen(false);
    setSelectedNode(null);
    setSelectedNodeId(null);
    toast.success('Node deleted.');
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
    if (!selectedNode || isViewer) return;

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

    const updatedRepoAnalysis = flowchartData?.repoAnalysis?.graph?.nodes
      ? {
          ...flowchartData.repoAnalysis,
          graph: {
            ...flowchartData.repoAnalysis.graph,
            nodes: flowchartData.repoAnalysis.graph.nodes.map((node) => {
              const samePhase = selectedNode.phaseId
                ? node.data?.phaseId === selectedNode.phaseId
                : node.data?.phaseName === selectedNode.phaseName;
              const sameTask = selectedNode.taskId
                ? node.data?.taskId === selectedNode.taskId
                : node.data?.label === selectedNode.label;
              if (samePhase && sameTask) {
                return {
                  ...node,
                  data: {
                    ...node.data,
                    label: cleanTitle,
                    details: cleanSummary,
                    features: cleanDetails
                  }
                };
              }
              return node;
            })
          }
        }
      : flowchartData?.repoAnalysis;

    const updatedData = {
      ...flowchartData,
      ...(updatedRepoAnalysis ? { repoAnalysis: updatedRepoAnalysis } : {}),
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
    const canvasNodeId =
      selectedNodeId ||
      (selectedNode.phaseId && selectedNode.taskId
        ? `${selectedNode.phaseId}-${selectedNode.taskId}`
        : null);

    // Update React Flow canvas immediately (preserving dragged positions) and broadcast to room
    const updatedNodesSnapshot = canvasNodeId
      ? nodes.map((n) =>
          n.id === canvasNodeId
            ? {
                ...n,
                data: {
                  ...n.data,
                  label: cleanTitle,
                  details: cleanSummary,
                  features: cleanDetails
                }
              }
            : n
        )
      : nodes;

    skipLayoutResetRef.current = true;
    setFlowchartData(updatedData);
    if (canvasNodeId) {
      setNodes(updatedNodesSnapshot);
      collab.emitNodeUpdate(canvasNodeId, {
        phaseId: selectedNode.phaseId,
        taskId: selectedNode.taskId,
        label: cleanTitle,
        details: cleanSummary,
        features: cleanDetails
      });
    }
    setSelectedNode((prev) =>
      prev ? { ...prev, label: cleanTitle, details: cleanSummary, features: cleanDetails } : prev
    );

    if (activeWorkflowId && isSignedIn) {
      try {
        const token = await getToken();
        const headers = { Authorization: `Bearer ${token}` };
        if (inviteToken) headers['X-Invite-Token'] = inviteToken;
        if (collab.socketId) headers['X-Socket-Id'] = collab.socketId;

        const response = await api.put(
          `/api/workflows/${activeWorkflowId}`,
          {
            workflow_data: updatedData,
            title: updatedData.root?.label,
            ...(inviteToken ? { inviteToken } : {})
          },
          { headers }
        );

        if (!response.data?.success || !response.data?.workflow) {
          throw new Error(response.data?.message || 'Could not save workflow changes.');
        }

        const saved = response.data.workflow;
        skipLayoutResetRef.current = true;
        setFlowchartData(saved.workflow_data);
        setWorkflowVersion(saved.version);
        if (isOwner) {
          localStorage.setItem('quickai_flowchart_data', JSON.stringify(saved.workflow_data));
          localStorage.setItem('quickai_flowchart_meta', JSON.stringify({
            id: saved.id,
            version: saved.version
          }));
        }
        collab.emitWorkflowSync({
          nodes: updatedNodesSnapshot,
          edges,
          workflowData: saved.workflow_data,
          direction,
          version: saved.version
        });
        toast.success(`Saved changes (v${saved.version})`);
        setIsDetailViewOpen(false);
        setSelectedNode(null);
        setSelectedNodeId(null);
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
    if (isViewer) return;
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

    const targetPhaseMeta = flowchartData.root?.children?.find((p) => p.id === selectedPhaseId);
    const existingPhaseNode = flowchartData?.repoAnalysis?.graph?.nodes?.find((n) => n.id === selectedPhaseId);
    const existingLayerTasks = (flowchartData?.repoAnalysis?.graph?.nodes || []).filter(
      (n) => n.type === 'taskNode' && n.data?.phaseId === selectedPhaseId
    );
    const maxTaskY = existingLayerTasks.reduce(
      (maxY, n) => Math.max(maxY, n.position?.y ?? 140),
      existingPhaseNode?.position?.y ?? 140
    );

    const updatedRepoAnalysis = flowchartData?.repoAnalysis?.graph?.nodes
      ? {
          ...flowchartData.repoAnalysis,
          graph: {
            ...flowchartData.repoAnalysis.graph,
            nodes: [
              ...flowchartData.repoAnalysis.graph.nodes,
              {
                id: `${selectedPhaseId}-${newTask.id}`,
                type: 'taskNode',
                position: {
                  x: existingPhaseNode?.position?.x ?? 0,
                  y: maxTaskY + 112
                },
                data: {
                  phaseId: selectedPhaseId,
                  taskId: newTask.id,
                  label: newTask.label,
                  details: newTask.details,
                  tools: newTask.tools,
                  features: [],
                  databaseTables: [],
                  apiEndpoints: [],
                  testingTools: [],
                  deploymentTools: [],
                  phaseName: targetPhaseMeta?.label || '',
                  direction,
                  color: targetPhaseMeta?.color || '#71717a'
                }
              }
            ],
            edges: [
              ...(flowchartData.repoAnalysis.graph.edges || []),
              {
                id: `e-${selectedPhaseId}-${newTask.id}`,
                source: selectedPhaseId,
                target: `${selectedPhaseId}-${newTask.id}`,
                type: 'smoothstep',
                style: {
                  stroke: targetPhaseMeta?.color || '#71717a',
                  strokeWidth: 1.75
                },
                markerEnd: {
                  type: 'arrowclosed',
                  width: 14,
                  height: 14,
                  color: targetPhaseMeta?.color || '#71717a'
                }
              }
            ]
          }
        }
      : flowchartData?.repoAnalysis;

    const updatedData = {
      ...flowchartData,
      ...(updatedRepoAnalysis ? { repoAnalysis: updatedRepoAnalysis } : {}),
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
      const newCanvasNodeId = `${selectedPhaseId}-${newTask.id}`;
      const phaseNodeOnCanvas = nodes.find((n) => n.id === selectedPhaseId);
      const siblingTasksOnCanvas = nodes.filter(
        (n) => n.type === 'taskNode' && n.data?.phaseId === selectedPhaseId
      );
      const maxCanvasY = siblingTasksOnCanvas.reduce(
        (maxY, n) => Math.max(maxY, n.position?.y ?? 140),
        phaseNodeOnCanvas?.position?.y ?? 140
      );
      const accent = targetPhase.color || (isLight ? '#52525b' : '#a1a1aa');
      const newCanvasNode = {
        id: newCanvasNodeId,
        type: 'taskNode',
        position: {
          x: phaseNodeOnCanvas?.position?.x ?? 0,
          y: maxCanvasY + 112
        },
        data: {
          phaseId: selectedPhaseId,
          taskId: newTask.id,
          label: newTask.label,
          details: newTask.details,
          tools: newTask.tools,
          features: [],
          databaseTables: [],
          apiEndpoints: [],
          testingTools: [],
          deploymentTools: [],
          phaseName: targetPhase.label,
          direction,
          color: accent
        }
      };
      const newCanvasEdge = {
        id: `e-${selectedPhaseId}-${newTask.id}`,
        source: selectedPhaseId,
        target: newCanvasNodeId,
        type: 'smoothstep',
        style: { stroke: accent, strokeWidth: 2 },
        markerEnd: {
          type: 'arrowclosed',
          width: 14,
          height: 14,
          color: accent
        }
      };

      const nextNodesSnapshot = [...nodes, newCanvasNode];
      const nextEdgesSnapshot = [...edges, newCanvasEdge];
      skipLayoutResetRef.current = true;
      setNodes(nextNodesSnapshot);
      setEdges(nextEdgesSnapshot);
      setFlowchartData(updatedData);
      if (isOwner) {
        localStorage.setItem('quickai_flowchart_data', JSON.stringify(updatedData));
      }
      collab.emitNodeAdd(newCanvasNode, newCanvasEdge);
      collab.emitWorkflowSync({
        nodes: nextNodesSnapshot,
        edges: nextEdgesSnapshot,
        workflowData: updatedData,
        direction,
        version: workflowVersionRef.current || undefined
      });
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

  // Save flowchart logic (persists to NeonDB when connected to a saved room)
  const handleSave = async () => {
    if (isViewer) return;
    if (activeWorkflowId && isSignedIn && canEdit) {
      setIsSavingWorkflow(true);
      try {
        const token = await getToken();
        const headers = { Authorization: `Bearer ${token}` };
        if (inviteToken) headers['X-Invite-Token'] = inviteToken;
        if (collab.socketId) headers['X-Socket-Id'] = collab.socketId;

        const response = await api.put(
          `/api/workflows/${activeWorkflowId}`,
          {
            workflow_data: flowchartData,
            title: flowchartData?.root?.label,
            ...(inviteToken ? { inviteToken } : {})
          },
          { headers }
        );
        if (!response.data?.success || !response.data?.workflow) {
          throw new Error(response.data?.message || 'Could not save workflow.');
        }
        const saved = response.data.workflow;
        setWorkflowVersion(saved.version);
        if (isOwner) {
          localStorage.setItem('quickai_flowchart_data', JSON.stringify(saved.workflow_data));
          localStorage.setItem('quickai_flowchart_meta', JSON.stringify({
            id: saved.id,
            version: saved.version
          }));
        }
        collab.emitWorkflowSync({
          nodes,
          edges,
          workflowData: saved.workflow_data,
          direction,
          version: saved.version
        });
        toast.success(`Workflow saved (v${saved.version})!`);
      } catch (err) {
        logApiFailure('Save workflow failed:', err);
        toast.error(err.response?.data?.message || err.message || 'Could not save workflow.');
      } finally {
        setIsSavingWorkflow(false);
      }
      return;
    }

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
    setInspectorTab(savedWorkflow.workflow_data?.repoAnalysis ? 'insights' : 'add');
    if (activeTab === 'insights' && !savedWorkflow.workflow_data?.repoAnalysis) {
      setActiveTab('flowchart');
    }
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
    if (repoAnalysis) {
      list.push({ id: 'insights', label: 'Repo Insights' });
    }
    if (flowchartData?.techStackDetails) {
      list.push({ id: 'techstack', label: 'Tech Stack' });
    }
    if (flowchartData?.bashCommand) {
      list.push({ id: 'scripts', label: 'Setup Scripts' });
    }
    return list;
  }, [flowchartData, repoAnalysis]);

  if (isLoadingSharedRoom) {
    return (
      <div className="cf-shell flex h-[calc(100vh-56px)] w-full flex-col items-center justify-center gap-3 font-outfit">
        <Loader2 className="h-6 w-6 animate-spin cf-muted" />
        <p className="cf-muted text-sm font-medium">Joining live architecture canvas…</p>
      </div>
    );
  }

  if (collab.revokedError || accessError) {
    const blockedMessage = collab.revokedError || accessError;
    return (
      <div className="cf-shell flex h-[calc(100vh-56px)] w-full items-center justify-center p-6 font-outfit">
        <div className="cf-modal w-full max-w-md rounded-2xl p-6 text-center shadow-xl">
          <div className="cf-divider-border mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl border">
            <Lock className="h-5 w-5 cf-muted" />
          </div>
          <h2 className="cf-title text-base font-semibold tracking-tight">
            {collab.revokedError ? 'Session Access Revoked' : 'Access Unavailable'}
          </h2>
          <p className="cf-muted mt-2 text-xs leading-relaxed">
            {blockedMessage}
          </p>
          <button
            type="button"
            onClick={() => navigate('/ai/codeflow')}
            className="cf-charcoal-btn mt-5 inline-flex h-9 items-center gap-2 rounded-xl px-4 text-xs font-medium transition cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to CodeFlow</span>
          </button>
        </div>
      </div>
    );
  }

  const visibleParticipants = collab.participants.slice(0, 3);
  const overflowCount = Math.max(0, collab.participants.length - 3);

  return (
    <div className="cf-shell w-full h-[calc(100vh-56px)] flex flex-col font-outfit relative overflow-hidden">

      {/* Single-Row Precision Sub-Header Toolbar */}
      <div className="cf-toolbar h-14 px-4 border-b flex items-center justify-between gap-2.5 z-30 shrink-0 relative">
        {/* Left: Back + Title + Version + Truncated Subtitle */}
        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
          <button
            type="button"
            onClick={() => navigate('/ai/codeflow')}
            aria-label="Back to CodeFlow"
            title="Back to CodeFlow"
            className="cf-control-btn h-8 w-8 rounded-lg flex items-center justify-center shrink-0 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0 overflow-hidden">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="cf-title text-[13px] font-semibold tracking-tight truncate">
                Interactive Architect
              </h1>
              {workflowVersion && (
                <span
                  title={activeWorkflowId ? "Saved version in Neon PostgreSQL" : "Local version"}
                  className="cf-version-badge rounded-full px-2 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap shrink-0"
                >
                  v{workflowVersion}
                </span>
              )}
            </div>
            <p className="cf-muted text-xs truncate leading-tight">
              {userPrompt}
            </p>
          </div>
        </div>

        {/* Center: Flat Segmented Control */}
        <div className="cf-segmented p-1 rounded-xl flex items-center gap-0.5 shrink-0 max-w-full overflow-x-auto">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={active}
                className={`px-2.5 h-7 rounded-lg text-[11.5px] font-medium whitespace-nowrap transition cursor-pointer shrink-0 ${
                  active ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Right: Presence + Saved + Share + Export + Save + Panel */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeWorkflowId && collab.participants.length > 0 && (
            <div
              title={`${collab.participants.length} live in this canvas`}
              className="cf-control-btn hidden lg:flex h-9 items-center gap-2 rounded-lg px-2.5 shrink-0 whitespace-nowrap"
            >
              <div className="flex items-center -space-x-2">
                {visibleParticipants.map((member) => (
                  <div
                    key={member.socketId}
                    title={`${member.name} (${member.role})`}
                    className="h-5 w-5 rounded-full overflow-hidden ring-2 ring-zinc-900 dark:ring-zinc-900 flex items-center justify-center text-[9.5px] font-bold text-zinc-950 shrink-0"
                    style={{
                      backgroundColor: member.color || '#94a3b8',
                      boxShadow: isLight ? '0 0 0 2px #ffffff' : '0 0 0 2px #09090B'
                    }}
                  >
                    {member.avatarUrl ? (
                      <img
                        src={member.avatarUrl}
                        alt={member.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>{String(member.name || '?').slice(0, 1).toUpperCase()}</span>
                    )}
                  </div>
                ))}
                {overflowCount > 0 && (
                  <span
                    className="h-5 min-w-[20px] rounded-full px-1 flex items-center justify-center text-[9px] font-semibold bg-zinc-700 text-zinc-100"
                    style={{
                      boxShadow: isLight ? '0 0 0 2px #ffffff' : '0 0 0 2px #09090B'
                    }}
                  >
                    +{overflowCount}
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {collab.participants.length} live
              </span>
            </div>
          )}

          {isOwner && (
            <button
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              title="Open saved workflows"
              className="cf-control-btn h-9 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Saved</span>
            </button>
          )}

          {isOwner && activeWorkflowId && (
            <button
              type="button"
              onClick={() => setIsShareOpen(true)}
              title="Share live canvas"
              className="cf-control-btn h-9 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share</span>
            </button>
          )}

          {/* Consolidated Export Dropdown */}
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setIsExportOpen((open) => !open)}
              aria-expanded={isExportOpen}
              aria-haspopup="menu"
              className="cf-control-btn h-9 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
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
                <div className="cf-divider-border my-1 border-t" />
                <div className="cf-muted px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider">
                  Runnable Code
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsExportOpen(false);
                    setScaffoldTab('zip');
                    setIsScaffoldOpen(true);
                  }}
                  className="cf-dropdown-item w-full flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition cursor-pointer"
                >
                  <Package className="w-4 h-4 mt-0.5 shrink-0 cf-muted" />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium leading-tight">Download Runnable ZIP</span>
                    <span className="cf-muted block text-[11px] leading-snug mt-0.5">Preview files &amp; stream starter ZIP</span>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsExportOpen(false);
                    setScaffoldTab('github');
                    setIsScaffoldOpen(true);
                  }}
                  className="cf-dropdown-item w-full flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition cursor-pointer"
                >
                  <Github className="w-4 h-4 mt-0.5 shrink-0 cf-muted" />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium leading-tight">Push to GitHub Repo</span>
                    <span className="cf-muted block text-[11px] leading-snug mt-0.5">1-click atomic initial commit</span>
                  </span>
                </button>
              </div>
            )}
          </div>

          {!isViewer && (
            <button
              type="button"
              onClick={handleSave}
              disabled={isSavingWorkflow}
              title="Save workflow"
              className="cf-charcoal-btn h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer disabled:opacity-60"
            >
              {isSavingWorkflow ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Save</span>
            </button>
          )}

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

      {/* Slim View-Only Collaboration Banner */}
      {isViewer && (
        <div className="cf-divider-border flex h-8 shrink-0 items-center justify-center gap-2 border-b bg-zinc-900/95 px-4 text-[11.5px] font-medium text-zinc-200 dark:bg-zinc-900">
          <Eye className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          <span className="whitespace-nowrap">View-Only Mode — Viewing live session</span>
        </div>
      )}

      {/* Subtle Semantic Cache / Fresh Build Status Pill */}
      {!routeWorkflowId && cacheMeta && (
        <div className="cf-divider-border flex h-8 shrink-0 items-center justify-between gap-3 border-b px-4 text-[11px]">
          {cacheMeta.cacheHit ? (
            <span className="cf-title font-medium whitespace-nowrap">
              ⚡ Cache Hit • {Math.round((cacheMeta.similarity || 0.9) * 100)}% match • {cacheMeta.durationMs ?? 0}ms
            </span>
          ) : (
            <span className="cf-muted font-medium whitespace-nowrap">
              Fresh Build • {((cacheMeta.durationMs || 0) / 1000).toFixed(1)}s • Cached for future
            </span>
          )}
          <div className="flex items-center gap-2 shrink-0">
            {cacheMeta.cacheHit && (
              <button
                type="button"
                onClick={() => navigate('/ai/describe-problem', { state: { prompt: userPrompt, forceRefresh: true } })}
                className="cf-tab-inactive whitespace-nowrap font-medium underline underline-offset-2 cursor-pointer"
              >
                Regenerate Fresh
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCacheMeta(null);
                localStorage.removeItem('quickai_flowchart_cache_meta');
              }}
              aria-label="Dismiss cache notice"
              className="cf-tab-inactive cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace Frame */}
      <div className="flex-1 min-h-0 relative flex overflow-hidden">

        {/* ================= FLOWCHART VIEW ================= */}
        {activeTab === 'flowchart' && (
          <div ref={flowWrapperRef} className="cf-canvas-bg flex-1 min-w-0 h-full relative overflow-hidden">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={handleNodesChangeGuarded}
              onEdgesChange={onEdgesChange}
              onNodeDrag={handleNodeDrag}
              onNodeDragStop={handleNodeDragStop}
              nodesDraggable={!isViewer}
              nodesConnectable={false}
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
              <LiveCursors
                wrapperRef={flowWrapperRef}
                remoteCursors={collab.remoteCursors}
                onMoveCursor={collab.emitCursorMove}
                enabled={Boolean(activeWorkflowId && collab.connected && !collab.revokedError)}
              />
              <CanvasFloatingToolbar direction={direction} setDirection={handleDirectionChange} />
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

        {/* ================= REPO INSIGHTS VIEW ================= */}
        {activeTab === 'insights' && repoAnalysis && (
          <RepoInsightsPanel repoAnalysis={repoAnalysis} />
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
            <div className="p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                {repoAnalysis ? (
                  <div className="cf-segmented p-0.5 rounded-lg flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setInspectorTab('insights')}
                      className={`h-6 px-2.5 rounded-md text-[11px] font-medium transition cursor-pointer ${
                        inspectorTab === 'insights' ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                      }`}
                    >
                      Insights
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectorTab('add')}
                      className={`h-6 px-2.5 rounded-md text-[11px] font-medium transition cursor-pointer ${
                        inspectorTab === 'add' ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                      }`}
                    >
                      Add Node
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 cf-muted" />
                    <h3 className="cf-muted text-[11px] font-semibold uppercase tracking-wider">
                      Append Custom Task
                    </h3>
                  </div>
                )}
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

              {repoAnalysis && inspectorTab === 'insights' ? (
                <div className="space-y-3 pb-16">
                  <button
                    type="button"
                    onClick={() => setActiveTab('insights')}
                    className="cf-add-node-btn w-full h-9 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    Open Full Repo Insights
                  </button>
                  <RepoInsightsPanel repoAnalysis={repoAnalysis} compact />
                </div>
              ) : isViewer ? (
                <div className="cf-divider-border rounded-xl border p-4 text-xs cf-muted space-y-2">
                  <div className="flex items-center gap-2 font-semibold cf-title">
                    <Eye className="h-3.5 w-3.5" />
                    <span>View-Only Session</span>
                  </div>
                  <p className="leading-relaxed">
                    You can pan, zoom, inspect nodes, and export blueprints. Ask the owner for edit access to add or modify nodes.
                  </p>
                </div>
              ) : (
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
              )}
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
                  <Layers className="w-4 h-4" style={{ color: selectedNode.color || '#52525b' }} />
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
                  <h2 className="cf-title text-base font-semibold mt-0.5">
                    {isViewer ? 'Inspect Stage Node' : 'Edit Stage Node'}
                  </h2>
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
                  disabled={isSavingNode || isViewer}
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
                  disabled={isSavingNode || isViewer}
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
                          disabled={isSavingNode || isViewer}
                          className="cf-input flex-1 h-9 px-3 rounded-lg outline-none text-xs transition disabled:opacity-60"
                        />
                        {!isViewer && (
                          <button
                            type="button"
                            onClick={() => handleRemoveDetailItem(idx)}
                            disabled={isSavingNode}
                            title="Remove detail item"
                            className="cf-control-btn h-9 w-9 rounded-lg flex items-center justify-center hover:!border-rose-400 hover:!text-rose-500 transition cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {!isViewer && (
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
                )}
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
              <div className="flex items-center gap-3 min-w-0">
                {!isViewer && selectedNodeId && (
                  <button
                    type="button"
                    onClick={handleDeleteSelectedNode}
                    disabled={isSavingNode}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/35 px-2.5 text-xs font-medium text-rose-500 whitespace-nowrap transition hover:border-rose-500/65 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                )}
                <span className="cf-muted truncate text-[11px]">
                  {isViewer
                    ? 'View-only mode — changes are locked.'
                    : activeWorkflowId
                      ? 'Saving updates Neon PostgreSQL and syncs live.'
                      : 'Local preview mode — changes save to this browser.'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCloseNodeModal}
                  disabled={isSavingNode}
                  className="cf-control-btn h-9 px-3.5 rounded-lg text-xs font-medium transition cursor-pointer disabled:opacity-50"
                >
                  {isViewer ? 'Close' : 'Cancel'}
                </button>
                {!isViewer && (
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
                )}
              </div>
            </div>
          </form>
        </div>
      )}

      <ShareRoomModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        workflowId={activeWorkflowId}
        workflowTitle={flowchartData?.root?.label || userPrompt}
        participantCount={collab.participants.length}
      />

      <ScaffoldExportModal
        isOpen={isScaffoldOpen}
        onClose={() => setIsScaffoldOpen(false)}
        initialTab={scaffoldTab}
        workflowId={activeWorkflowId}
        workflowData={flowchartData}
        inviteToken={inviteToken}
      />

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
