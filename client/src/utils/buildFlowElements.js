import { MarkerType } from '@xyflow/react';

export const buildFlowElements = (workflowData, direction = 'vertical', options = {}) => {
  const { isLight = true } = options;
  const nodes = [];
  const edges = [];

  const isVertical = direction !== 'horizontal';
  const phases = Array.isArray(workflowData.root?.children) ? workflowData.root.children : [];
  const phaseCount = Math.max(phases.length, 1);

  // Compact, centered spacing so graphs stay crisp and readable at initial zoom
  const phaseSpacingX = 285;
  const taskSpacingY = 104;

  const phaseSpacingY = 128;
  const taskSpacingX = 290;

  const fallbackEdgeColor = isLight ? '#52525b' : '#a1a1aa';

  const rootX = isVertical ? ((phaseCount - 1) * phaseSpacingX) / 2 : 0;
  const rootY = isVertical ? 0 : ((phaseCount - 1) * phaseSpacingY) / 2;

  // ROOT (ARCHITECTURE HUB) NODE
  nodes.push({
    id: 'root',
    type: 'workflowNode',
    position: { x: rootX, y: rootY },
    data: {
      label: workflowData.root?.label || 'workflow',
      direction
    }
  });

  phases.forEach((phase, phaseIndex) => {
    const accentColor = phase.color || fallbackEdgeColor;
    let phaseX;
    let phaseY;

    if (isVertical) {
      phaseX = phaseIndex * phaseSpacingX;
      phaseY = 112;
    } else {
      phaseX = 300;
      phaseY = phaseIndex * phaseSpacingY;
    }

    // PHASE NODE
    nodes.push({
      id: phase.id,
      type: 'phaseNode',
      position: {
        x: phaseX,
        y: phaseY
      },
      data: {
        label: phase.label,
        color: accentColor,
        direction
      }
    });

    // ROOT -> PHASE EDGE (solid, visible, crisp arrowhead)
    edges.push({
      id: `e-root-${phase.id}`,
      source: 'root',
      target: phase.id,
      type: 'smoothstep',
      style: {
        stroke: accentColor,
        strokeWidth: 2
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 16,
        height: 16,
        color: accentColor
      }
    });

    // TASK NODES
    phase.children?.forEach((task, taskIndex) => {
      const taskId = `${phase.id}-${task.id}`;

      let taskX;
      let taskY;
      if (isVertical) {
        taskX = phaseX;
        taskY = phaseY + 108 + taskIndex * taskSpacingY;
      } else {
        taskX = phaseX + 290 + taskIndex * taskSpacingX;
        taskY = phaseY;
      }

      nodes.push({
        id: taskId,
        type: 'taskNode',
        position: {
          x: taskX,
          y: taskY
        },
        data: {
          phaseId: phase.id,
          taskId: task.id,
          label: task.label,
          details: task.details || 'No details available',
          tools: task.tools || [],
          features: task.features || [],
          databaseTables: task.databaseTables || [],
          apiEndpoints: task.apiEndpoints || [],
          testingTools: task.testingTools || [],
          deploymentTools: task.deploymentTools || [],
          phaseName: phase.label,
          direction,
          color: accentColor
        }
      });

      // PHASE -> TASK EDGE (clearly visible in BOTH light & dark modes with arrowhead)
      const taskEdgeColor = isLight ? (phase.color || '#52525b') : (phase.color || '#a1a1aa');
      edges.push({
        id: `e-${phase.id}-${taskId}`,
        source: phase.id,
        target: taskId,
        type: 'smoothstep',
        style: {
          stroke: taskEdgeColor,
          strokeWidth: 2
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 16,
          height: 16,
          color: taskEdgeColor
        }
      });
    });
  });

  return { nodes, edges };
};

/**
 * Normalizes a server-generated Reverse CodeFlow repository graph for the
 * active React Flow theme and layout orientation while preserving real
 * inter-layer and key-module AST dependency edges.
 */
export const layoutRepoGraph = (graph, direction = 'vertical', options = {}) => {
  const { isLight = true } = options;
  const rawNodes = Array.isArray(graph?.nodes) ? graph.nodes : [];
  const rawEdges = Array.isArray(graph?.edges) ? graph.edges : [];
  const isHorizontal = direction === 'horizontal';

  const layerNodes = rawNodes.filter((n) => n.type === 'phaseNode');
  const rootNode = rawNodes.find((n) => n.id === 'root' || n.type === 'workflowNode');

  const layerSpacingX = 300;
  const taskSpacingY = 112;
  const layerSpacingY = 136;
  const taskSpacingX = 290;

  const layerIndexById = new Map();
  layerNodes.forEach((n, idx) => layerIndexById.set(n.id, idx));

  const taskCounterByLayer = new Map();

  const nodes = rawNodes.map((node) => {
    let position = node.position || { x: 0, y: 0 };

    if (isHorizontal) {
      if (rootNode && node.id === rootNode.id) {
        const totalY = Math.max(layerNodes.length - 1, 0) * layerSpacingY;
        position = { x: 0, y: totalY / 2 };
      } else if (node.type === 'phaseNode') {
        const idx = layerIndexById.get(node.id) ?? 0;
        position = { x: 300, y: idx * layerSpacingY };
      } else if (node.type === 'taskNode') {
        const phaseId = node.data?.phaseId;
        const layerIdx = layerIndexById.get(phaseId) ?? 0;
        const taskIdx = taskCounterByLayer.get(phaseId) ?? 0;
        taskCounterByLayer.set(phaseId, taskIdx + 1);
        position = { x: 600 + taskIdx * taskSpacingX, y: layerIdx * layerSpacingY };
      }
    } else if (!node.position) {
      if (rootNode && node.id === rootNode.id) {
        position = { x: ((Math.max(layerNodes.length, 1) - 1) * layerSpacingX) / 2, y: 0 };
      } else if (node.type === 'phaseNode') {
        const idx = layerIndexById.get(node.id) ?? 0;
        position = { x: idx * layerSpacingX, y: 140 };
      } else if (node.type === 'taskNode') {
        const phaseId = node.data?.phaseId;
        const layerIdx = layerIndexById.get(phaseId) ?? 0;
        const taskIdx = taskCounterByLayer.get(phaseId) ?? 0;
        taskCounterByLayer.set(phaseId, taskIdx + 1);
        position = { x: layerIdx * layerSpacingX, y: 254 + taskIdx * taskSpacingY };
      }
    }

    return {
      ...node,
      position,
      data: {
        ...node.data,
        direction
      }
    };
  });

  const edges = rawEdges.map((edge) => {
    const isInterLayer = typeof edge.id === 'string' && edge.id.startsWith('e-layer-');
    const isModuleDep = typeof edge.id === 'string' && edge.id.startsWith('e-dep-');

    const adjustedStyle = { ...(edge.style || {}) };
    if (isInterLayer) {
      adjustedStyle.stroke = isLight ? '#52525b' : '#a1a1aa';
    } else if (isModuleDep) {
      adjustedStyle.stroke = isLight ? '#71717a' : '#71717a';
    }

    const markerColor = edge.markerEnd?.color || adjustedStyle.stroke || (isLight ? '#52525b' : '#a1a1aa');

    return {
      ...edge,
      style: adjustedStyle,
      ...(isInterLayer
        ? {
            labelStyle: {
              fill: isLight ? '#27272a' : '#d4d4d8',
              fontSize: 10,
              fontWeight: 600
            },
            labelBgStyle: {
              fill: isLight ? '#f4f4f5' : '#18181b',
              fillOpacity: 0.92
            }
          }
        : {}),
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: edge.markerEnd?.width || 14,
        height: edge.markerEnd?.height || 14,
        color: isInterLayer ? (isLight ? '#52525b' : '#a1a1aa') : markerColor
      }
    };
  });

  return { nodes, edges };
};
