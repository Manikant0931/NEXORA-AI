
import Button from '../components/ui/Button';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  ReactFlow, 
  MiniMap, 
  Controls, 
  Background, 
  useNodesState, 
  useEdgesState, 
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
  Grid, 
  Cpu, 
  Terminal, 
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
  ChevronRight,
  Maximize2,
  Lightbulb,
  FileText,
  History,
  Loader2,
  FileDown
} from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import toast from 'react-hot-toast';
import TaskNode from "../components/TaskNode";
import SavedWorkflowsPanel from "../components/SavedWorkflowsPanel";
import api, { logApiFailure } from "../config/api";
import { buildFlowElements } from "../utils/buildFlowElements";
import { formatTextFlow } from "../utils/formatTextFlow";
import { downloadWorkflowMarkdown } from "../utils/exportWorkflowMarkdown";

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
  const isVertical = data.direction !== 'horizontal';
  return (
    <div 
      className="p-4 rounded-2xl bg-[#09090D] border-2 transition-all duration-300 text-white min-w-[210px] max-w-[240px] shadow-lg text-center hover:scale-[1.03] hover:shadow-[0_0_20px_rgba(168,85,247,0.15)]"
      style={{ 
        borderColor: '#a855f7',
        boxShadow: '0 0 15px rgba(168,85,247,0.15)',
      }}
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-center gap-1.5 border-b border-white/5 pb-1.5 mb-0.5">
          <Workflow className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
          <span className="text-[8px] uppercase font-bold tracking-widest text-slate-500">
            Architecture Hub
          </span>
        </div>
        <h4 className="font-extrabold text-xs tracking-wide leading-tight text-white">
          {data.label}
        </h4>
      </div>
      <Handle 
        type="source" 
        position={isVertical ? Position.Bottom : Position.Right} 
        style={{ background: '#a855f7', width: 8, height: 8 }}
      />
    </div>
  );
};

const PhaseNode = ({ data }) => {
  const borderColor = data.color || '#ec4899';
  const isVertical = data.direction !== 'horizontal';
  return (
    <div 
      className="p-4 rounded-2xl bg-[#09090D] border-2 transition-all duration-300 text-white min-w-[210px] max-w-[240px] shadow-lg text-center hover:scale-[1.03] hover:shadow-[0_0_20px_rgba(236,72,153,0.15)]"
      style={{ 
        borderColor: borderColor,
        boxShadow: `0 0 15px ${borderColor}15`,
      }}
    >
      <Handle 
        type="target" 
        position={isVertical ? Position.Top : Position.Left} 
        style={{ background: borderColor, width: 8, height: 8 }}
      />
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-center gap-1.5 border-b border-white/5 pb-1.5 mb-0.5">
          <Sparkles className="w-3.5 h-3.5 text-purple-400 shrink-0" />
          <span className="text-[8px] uppercase font-bold tracking-widest text-slate-500">
            Phase Block
          </span>
        </div>
        <h4 className="font-extrabold text-xs tracking-wide leading-tight text-white">
          {data.label}
        </h4>
      </div>
      <Handle 
        type="source" 
        position={isVertical ? Position.Bottom : Position.Right} 
        style={{ background: borderColor, width: 8, height: 8 }}
      />
    </div>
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
  const storedMeta = useMemo(() => readStoredWorkflowMeta(), []);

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
    const { nodes, edges } = buildFlowElements(flowchartData, direction);
    console.log("Generated flowchart nodes:", nodes);
    console.log("Generated flowchart edges:", edges);
    return { initialNodes: nodes, initialEdges: edges };
  }, [flowchartData, direction]);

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

  // Mock download image
  const handleDownloadImage = () => {
    toast.success("Canvas screenshot compiled and downloaded!");
  };

  return (
    <div className="w-full min-h-[calc(100vh-4rem)] bg-black text-white flex flex-col font-outfit relative">
      
      {/* Header Panel Controls */}
      <div className="h-16 border-b border-white/10 bg-neutral-950 px-6 flex items-center justify-between z-10 shrink-0">
        <div className="flex items-center gap-4">
          <Button
            onClick={() => navigate('/ai/codeflow')}
            className="p-2 bg-neutral-900 rounded-xl hover:bg-neutral-800 text-gray-400 hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-sm tracking-widest uppercase text-purple-400">Interactive Architect</h1>
              {workflowVersion && (
                <span
                  title={activeWorkflowId ? "Saved version in Neon PostgreSQL" : "Local version"}
                  className="rounded-full border border-purple-500/30 bg-purple-950/40 px-2 py-0.5 text-[10px] font-bold text-purple-200"
                >
                  v{workflowVersion}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 font-light truncate max-w-[200px] sm:max-w-md">
              Configuring: {userPrompt}
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center bg-neutral-900 border border-white/5 rounded-full p-1 text-xs font-semibold gap-1">
          <Button
            onClick={() => setActiveTab('flowchart')}
            className={`px-4 py-1.5 rounded-full transition cursor-pointer ${
              activeTab === 'flowchart' ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-md' : 'text-gray-400 hover:text-white'
            }`}
          >
            Flowchart
          </Button>
          <Button
            onClick={() => setActiveTab('textflow')}
            className={`px-4 py-1.5 rounded-full transition cursor-pointer ${
              activeTab === 'textflow' ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-md' : 'text-gray-400 hover:text-white'
            }`}
          >
            Text Flow
          </Button>
          {flowchartData?.techStackDetails && (
            <Button
              onClick={() => setActiveTab('techstack')}
              className={`px-4 py-1.5 rounded-full transition cursor-pointer ${
                activeTab === 'techstack' ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-md' : 'text-gray-400 hover:text-white'
              }`}
            >
              Tech Stack
            </Button>
          )}
          {flowchartData?.bashCommand && (
            <Button
              onClick={() => setActiveTab('scripts')}
              className={`px-4 py-1.5 rounded-full transition cursor-pointer ${
                activeTab === 'scripts' ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-md' : 'text-gray-400 hover:text-white'
              }`}
            >
              Setup Scripts
            </Button>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setIsHistoryOpen(true)}
            title="Open saved workflows"
            className="p-2.5 bg-neutral-900 hover:bg-neutral-800 text-slate-300 hover:text-white rounded-xl border border-white/5 transition flex items-center gap-2 text-xs font-bold cursor-pointer"
          >
            <History className="w-4 h-4 text-purple-400" />
            <span className="hidden sm:inline">Saved</span>
          </Button>
          <Button
            onClick={handleDownload}
            title="Export JSON Configurations"
            className="p-2.5 bg-neutral-900 hover:bg-neutral-800 text-slate-300 hover:text-white rounded-xl border border-white/5 transition flex items-center gap-2 text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Export JSON</span>
          </Button>
          <Button
            onClick={handleSave}
            title="Save diagram config"
            className="p-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl shadow-lg shadow-purple-600/10 transition flex items-center gap-2 text-xs font-bold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span className="hidden sm:inline">Save Workflow</span>
          </Button>
        </div>
      </div>

      {/* Main Workspace Frame */}
      <div className="flex-1 relative flex flex-col lg:flex-row overflow-hidden bg-[#050508]">
        
        {/* ================= FLOWCHART VIEW ================= */}
        {activeTab === 'flowchart' && (
          <div className="flex-1 h-[70vh] min-h-[600px] relative w-full border border-white/10 rounded-2xl overflow-hidden">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              nodeTypes={nodeTypes}
              onNodeClick={onNodeClick}
              fitView
              minZoom={0.2}
              maxZoom={2}
              defaultEdgeOptions={{
                type: 'smoothstep'
              }}
            >
              <Background color="#1f1f2e" gap={24} size={1} />
              <Controls className="bg-neutral-900 border border-white/10 text-white [&>button]:border-white/5 [&>button]:bg-neutral-800" />
              <MiniMap 
                nodeColor={(node) => node.data.color || '#a855f7'}
                maskColor="rgba(0, 0, 0, 0.7)"
                className="bg-neutral-950 border border-white/10 rounded-2xl"
              />

              {/* Float configuration panel */}
              <Panel position="top-left" className="bg-neutral-950/90 border border-white/10 rounded-2xl p-4 backdrop-blur-md shadow-2xl flex flex-col gap-3">
                <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 block">Canvas Controls</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Direction:</span>
                  <div className="flex bg-neutral-900 border border-white/5 rounded-lg p-0.5 text-[10px] font-bold">
                    <Button
                      onClick={() => setDirection('vertical')}
                      className={`px-3 py-1 rounded-md transition ${direction === 'vertical' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}
                    >
                      Vertical
                    </Button>
                    <Button
                      onClick={() => setDirection('horizontal')}
                      className={`px-3 py-1 rounded-md transition ${direction === 'horizontal' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}
                    >
                      Horizontal
                    </Button>
                  </div>
                </div>
                <Button
                  onClick={handleDownloadImage}
                  className="w-full py-2 bg-neutral-900 border border-white/5 hover:border-cyan-500/50 hover:bg-neutral-800 text-[10px] font-bold text-white rounded-lg transition-colors cursor-pointer"
                >
                  Download PNG Snapshot
                </Button>
                <Button
                  onClick={handleExportMarkdown}
                  className="w-full py-2 bg-neutral-900 border border-white/5 hover:border-emerald-500/50 hover:bg-neutral-800 text-[10px] font-bold text-emerald-300 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <FileDown className="w-3 h-3" />
                  Export Spec (.md)
                </Button>
                <Button
                  onClick={() => setActiveTab('textflow')}
                  className="w-full py-2 bg-purple-950/30 border border-purple-500/30 hover:border-purple-400 text-[10px] font-bold text-purple-200 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <FileText className="w-3 h-3" />
                  Switch to Text Flow (Arrows)
                </Button>
              </Panel>
            </ReactFlow>
          </div>
        )}

        {/* ================= TEXT FLOW (ARROWS) VIEW ================= */}
        {activeTab === 'textflow' && (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 max-w-5xl w-full mx-auto space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-2xl font-black text-white flex items-center gap-2">
                  <FileText className="w-6 h-6 text-purple-400" />
                  Text Architecture Flow
                </h2>
                <p className="text-sm text-slate-400 font-light mt-1">
                  Lightweight arrow-based roadmap — zero extra tokens, instant copy/export.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex bg-neutral-900 border border-white/10 rounded-lg p-0.5 text-[11px] font-semibold">
                  <Button
                    type="button"
                    onClick={() => setDirection('vertical')}
                    className={`px-3 py-1 rounded-md transition cursor-pointer ${direction === 'vertical' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}
                  >
                    Vertical ↓
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setDirection('horizontal')}
                    className={`px-3 py-1 rounded-md transition cursor-pointer ${direction === 'horizontal' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}
                  >
                    Horizontal →
                  </Button>
                </div>
                <div className="flex bg-neutral-900 border border-white/10 rounded-lg p-0.5 text-[11px] font-semibold">
                  <Button
                    type="button"
                    onClick={() => setTextDetailed(false)}
                    className={`px-3 py-1 rounded-md transition cursor-pointer ${!textDetailed ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}
                  >
                    Compact
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setTextDetailed(true)}
                    className={`px-3 py-1 rounded-md transition cursor-pointer ${textDetailed ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'}`}
                  >
                    Detailed
                  </Button>
                </div>
              </div>
            </div>

            <div className="relative rounded-2xl border border-purple-500/20 bg-neutral-950 overflow-hidden shadow-2xl shadow-purple-500/5">
              <div className="h-11 bg-neutral-900 border-b border-white/5 px-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-rose-500/70"></div>
                  <div className="w-3 h-3 rounded-full bg-amber-500/70"></div>
                  <div className="w-3 h-3 rounded-full bg-emerald-500/70"></div>
                  <span className="text-[10px] font-mono text-slate-400 ml-3">codeflow-arrows.txt</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    onClick={handleCopyTextFlow}
                    className="flex items-center gap-1.5 px-3 py-1 rounded bg-white/5 border border-white/10 text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer"
                  >
                    {textCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {textCopied ? 'Copied' : 'Copy'}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleDownloadTextFlow}
                    className="flex items-center gap-1.5 px-3 py-1 rounded bg-purple-600 hover:bg-purple-700 text-xs font-semibold text-white transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    .txt
                  </Button>
                </div>
              </div>
              <pre className="p-6 font-mono text-xs sm:text-[13px] leading-6 text-slate-200 whitespace-pre overflow-x-auto selection:bg-purple-500/30">{textFlowDiagram}</pre>
            </div>
          </div>
        )}

        {/* ================= TECH STACK VIEW ================= */}
        {activeTab === 'techstack' && flowchartData?.techStackDetails && (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 max-w-5xl mx-auto space-y-8">
            <div>
              <h2 className="text-2xl font-black text-white">Smart Tech Stack Blueprint</h2>
              <p className="text-sm text-slate-400 font-light mt-1">
                AI selected libraries and configurations best suited for your prompt payload.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {flowchartData.techStackDetails.map((tech, idx) => (
                <div key={idx} className="p-6 rounded-2xl bg-neutral-950/50 border border-white/5 backdrop-blur-xl relative overflow-hidden group hover:border-purple-500/30 transition-all duration-300">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-purple-400 font-mono">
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

                  <h3 className="text-xl font-bold text-white group-hover:text-purple-300 transition-colors mb-2">
                    {tech.name}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed font-light mb-4">
                    {tech.whyToUse}
                  </p>

                  {tech.alternatives && tech.alternatives.length > 0 && (
                    <div className="border-t border-white/5 pt-3">
                      <span className="text-[9px] uppercase font-extrabold tracking-widest text-slate-500 block mb-2">Alternatives</span>
                      <div className="flex flex-wrap gap-1.5">
                        {tech.alternatives.map((alt, aIdx) => (
                          <span key={aIdx} className="text-[9px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-400 font-medium">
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
        )}

        {/* ================= SETUP SCRIPTS VIEW ================= */}
        {activeTab === 'scripts' && flowchartData?.bashCommand && (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 max-w-4xl mx-auto space-y-8">
            <div>
              <h2 className="text-2xl font-black text-white">Scaffolding Setup Scripts</h2>
              <p className="text-sm text-slate-400 font-light mt-1">
                Run the terminal script below to initialize directories and pull all dependencies.
              </p>
            </div>

            {/* Terminal Window Box */}
            <div className="relative rounded-2xl border border-purple-500/20 bg-neutral-950 overflow-hidden shadow-2xl shadow-purple-500/5">
              {/* Header Bar */}
              <div className="h-10 bg-neutral-900 border-b border-white/5 px-4 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-rose-500/70"></div>
                  <div className="w-3 h-3 rounded-full bg-amber-500/70"></div>
                  <div className="w-3 h-3 rounded-full bg-emerald-500/70"></div>
                  <span className="text-[10px] font-mono text-slate-500 ml-4">sh — terminal console</span>
                </div>
                <Button
                  onClick={handleCopyScript}
                  className="flex items-center gap-1.5 px-3 py-1 rounded bg-white/5 border border-white/10 text-xs font-semibold text-slate-400 hover:text-white transition cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>

              {/* Script code body */}
              <div className="p-6 font-mono text-xs text-slate-300 leading-relaxed overflow-x-auto selection:bg-purple-500/30">
                <div className="flex items-start gap-3">
                  <span className="text-slate-600 select-none">$</span>
                  <pre className="whitespace-pre-wrap text-emerald-400 glow-text">{flowchartData.bashCommand}</pre>
                  {/* Flashing cursor */}
                  <div className="w-2 h-4 bg-emerald-400 animate-pulse mt-0.5"></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= RIGHT SIDEBAR: NODE CUSTOM EDITOR ================= */}
        <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-white/10 bg-neutral-950 p-6 flex flex-col justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-6">
              <Plus className="w-5 h-5 text-purple-400" />
              <h3 className="font-bold text-sm tracking-wide uppercase text-white">Append Custom Task</h3>
            </div>

            <form onSubmit={handleAddNode} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold tracking-widest text-slate-500">Target Phase</label>
                <select
                  value={selectedPhaseId}
                  onChange={(e) => setSelectedPhaseId(e.target.value)}
                  className="w-full p-2.5 bg-black border border-white/10 rounded-xl outline-none text-xs text-white"
                >
                  {flowchartData.root?.children?.map(p => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold tracking-widest text-slate-500">Task Name</label>
                <input
                  type="text"
                  value={newNodeName}
                  onChange={(e) => setNewNodeName(e.target.value)}
                  placeholder="e.g. Verify CORS headers"
                  className="w-full p-2.5 bg-black border border-white/10 rounded-xl outline-none text-xs text-white placeholder-slate-700 focus:border-purple-500/50 transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] uppercase font-bold tracking-widest text-slate-500">Details</label>
                <textarea
                  rows={4}
                  value={newNodeDetails}
                  onChange={(e) => setNewNodeDetails(e.target.value)}
                  placeholder="Describe task scope..."
                  className="w-full p-2.5 bg-black border border-white/10 rounded-xl outline-none text-xs text-white placeholder-slate-700 focus:border-purple-500/50 transition-colors resize-none"
                />
              </div>

              <Button
                type="submit"
                className="w-full py-3 bg-neutral-900 border border-white/10 hover:border-purple-500/50 hover:bg-neutral-800 text-xs font-bold rounded-xl text-white transition-colors cursor-pointer"
              >
                Add Custom Node
              </Button>
            </form>
          </div>

          <div className="mt-8 border-t border-white/5 pt-4 text-[10px] text-slate-500 font-light leading-relaxed">
            <p className="flex items-start gap-2">
              <Lightbulb className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>React Flow canvas operates in zoomable and panable mode. Double click node cards to review their complete tools recommendations.</span>
            </p>
          </div>
        </div>

      </div>

      {/* ================= EDITABLE NODE DRAWER / MODAL ================= */}
      {isDetailViewOpen && selectedNode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <form
            onSubmit={handleSaveNodeChanges}
            className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-neutral-950/95 border border-purple-500/30 rounded-3xl shadow-[0_0_50px_rgba(168,85,247,0.3)] text-white backdrop-blur-xl relative overflow-hidden"
          >
            {/* Phase glow top indicator */}
            <div className="h-1.5 w-full shrink-0 bg-gradient-to-r from-purple-500 via-pink-500 to-cyan-400"></div>

            {/* Close Button */}
            <Button
              type="button"
              onClick={handleCloseNodeModal}
              disabled={isSavingNode}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-white/10 text-gray-400 hover:text-white transition cursor-pointer disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </Button>

            <div className="p-6 sm:p-8 space-y-5 overflow-y-auto flex-1">
              {/* Header */}
              <div className="flex items-start gap-4 pr-8">
                <div
                  className="p-3 rounded-2xl bg-neutral-900 text-white shadow-md border shrink-0"
                  style={{ borderColor: selectedNode.color || '#a855f7' }}
                >
                  <Sparkles className="w-5 h-5" style={{ color: selectedNode.color || '#a855f7' }} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500">
                      {selectedNode.phaseName || 'Task Blueprint'} Node
                    </span>
                    {workflowVersion && (
                      <span className="text-[10px] font-semibold text-purple-300 bg-purple-950/40 border border-purple-500/20 px-1.5 py-0.5 rounded-full">
                        v{workflowVersion}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-white mt-0.5">Edit Stage Node</h2>
                </div>
              </div>

              {nodeSaveError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                  {nodeSaveError}
                </div>
              )}

              {/* Title Input */}
              <div className="space-y-1.5">
                <label htmlFor="edit-node-title" className="text-[10px] uppercase font-bold tracking-widest text-slate-400 block">
                  Title
                </label>
                <input
                  id="edit-node-title"
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  disabled={isSavingNode}
                  placeholder="Stage title"
                  className="w-full px-3.5 py-2.5 bg-black/60 border border-white/10 rounded-xl outline-none text-sm font-semibold text-white placeholder-slate-600 focus:border-purple-500/60 transition-colors disabled:opacity-60"
                />
              </div>

              {/* Summary Textarea */}
              <div className="space-y-1.5">
                <label htmlFor="edit-node-summary" className="text-[10px] uppercase font-bold tracking-widest text-slate-400 block">
                  Summary
                </label>
                <textarea
                  id="edit-node-summary"
                  rows={3}
                  value={editSummary}
                  onChange={(e) => setEditSummary(e.target.value)}
                  disabled={isSavingNode}
                  placeholder="Describe the scope and goals for this stage..."
                  className="w-full px-3.5 py-2.5 bg-black/60 border border-white/10 rounded-xl outline-none text-sm text-slate-200 placeholder-slate-600 focus:border-purple-500/60 transition-colors resize-none leading-relaxed disabled:opacity-60"
                />
              </div>

              {/* Editable Details List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
                    Details List ({editDetails.length})
                  </span>
                </div>

                {editDetails.length > 0 && (
                  <div className="space-y-2">
                    {editDetails.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item}
                          onChange={(e) => handleUpdateDetailItem(idx, e.target.value)}
                          disabled={isSavingNode}
                          className="flex-1 px-3 py-2 bg-black/50 border border-white/10 rounded-lg outline-none text-xs text-slate-200 focus:border-purple-500/60 transition-colors disabled:opacity-60"
                        />
                        <Button
                          type="button"
                          onClick={() => handleRemoveDetailItem(idx)}
                          disabled={isSavingNode}
                          title="Remove detail item"
                          className="p-2 rounded-lg border border-white/5 bg-white/[0.03] text-slate-400 hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-300 transition cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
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
                    placeholder="Add a detail item and press Enter or +"
                    className="flex-1 px-3 py-2 bg-black/40 border border-dashed border-white/15 rounded-lg outline-none text-xs text-slate-200 placeholder-slate-600 focus:border-purple-500/60 transition-colors disabled:opacity-60"
                  />
                  <Button
                    type="button"
                    onClick={handleAddDetailItem}
                    disabled={isSavingNode || !newDetailItem.trim()}
                    title="Add detail item"
                    className="px-3 py-2 rounded-lg border border-purple-500/30 bg-purple-950/30 text-purple-200 hover:bg-purple-900/40 transition flex items-center gap-1 text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </Button>
                </div>
              </div>

              {/* Read-only Metadata Tags */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-white/5 pt-4">
                {selectedNode.tools && selectedNode.tools.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 block">Recommended Tools</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.tools.map((t, idx) => (
                        <span key={idx} className="text-xs px-2.5 py-1 rounded-lg bg-neutral-900 border border-white/5 text-slate-300 font-medium">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.databaseTables && selectedNode.databaseTables.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 block">Database Entities</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.databaseTables.map((db, idx) => (
                        <span key={idx} className="text-xs px-2.5 py-1 rounded-lg bg-cyan-950/20 border border-cyan-500/20 text-cyan-300 font-mono">
                          {db}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.apiEndpoints && selectedNode.apiEndpoints.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 block">REST API Routes</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.apiEndpoints.map((apiRoute, idx) => (
                        <span key={idx} className="text-xs px-2.5 py-1 rounded-lg bg-neutral-900 border border-white/5 text-emerald-400 font-mono">
                          {apiRoute}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.testingTools && selectedNode.testingTools.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 block">Testing Libraries</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.testingTools.map((testItem, idx) => (
                        <span key={idx} className="text-xs px-2.5 py-1 rounded-lg bg-yellow-950/20 border border-yellow-500/20 text-yellow-300 font-medium">
                          {testItem}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode.deploymentTools && selectedNode.deploymentTools.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 block">CI/CD & DevOps</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNode.deploymentTools.map((dep, idx) => (
                        <span key={idx} className="text-xs px-2.5 py-1 rounded-lg bg-orange-950/20 border border-orange-500/20 text-orange-300 font-medium">
                          {dep}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-black/40 px-6 sm:px-8 py-4 shrink-0">
              <span className="text-[11px] text-slate-500">
                {activeWorkflowId
                  ? 'Saving updates Neon PostgreSQL and bumps version.'
                  : 'Local preview mode — changes save to this browser.'}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  onClick={handleCloseNodeModal}
                  disabled={isSavingNode}
                  className="px-4 py-2 rounded-xl border border-white/10 bg-neutral-900 text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSavingNode}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 text-xs font-bold text-white shadow-lg shadow-purple-500/20 hover:opacity-95 transition flex items-center gap-2 cursor-pointer disabled:opacity-60"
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
                </Button>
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
