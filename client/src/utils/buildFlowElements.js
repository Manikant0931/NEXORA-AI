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
