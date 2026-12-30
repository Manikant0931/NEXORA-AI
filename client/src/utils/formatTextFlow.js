export function formatTextFlow(flowchartData, options = {}) {
  const {
    direction = 'vertical',
    detailed = true,
    title = '',
  } = options;

  const phases = Array.isArray(flowchartData?.root?.children)
    ? flowchartData.root.children
    : [];
  const heading = (title || flowchartData?.root?.label || 'Project Workflow').trim();

  if (phases.length === 0) {
    return `${heading}\n  (No workflow phases available yet.)`;
  }

  const lines = [];
  const divider = '═'.repeat(Math.min(Math.max(heading.length + 14, 42), 68));
  const thinDivider = '─'.repeat(Math.min(Math.max(heading.length + 14, 42), 68));

  lines.push(`PROJECT ARCHITECTURE FLOW — ${heading}`);
  lines.push(divider);
  lines.push('');

  if (direction === 'horizontal') {
    const chain = ['[Start]', ...phases.map((p, i) => `[${i + 1}. ${p.label}]`), '[Done]'];
    lines.push(chain.join(' ──► '));
    lines.push('');

    phases.forEach((phase, index) => {
      const tasks = Array.isArray(phase.children) ? phase.children : [];
      const arrow = index < phases.length - 1 ? '  ──►' : '';
      if (tasks.length === 0) {
        lines.push(`[${index + 1}] ${phase.label} → (no tasks yet)${arrow}`);
      } else {
        const taskLabels = tasks.map((t) => t.label).join(' → ');
        lines.push(`[${index + 1}] ${phase.label} → ${taskLabels}`);
        if (detailed) {
          tasks.forEach((task) => {
            const meta = [];
            if (task.details) meta.push(task.details);
            if (task.tools?.length) meta.push(`Tools: ${task.tools.join(', ')}`);
            if (task.databaseTables?.length) meta.push(`DB: ${task.databaseTables.join(', ')}`);
            if (task.apiEndpoints?.length) meta.push(`APIs: ${task.apiEndpoints.join(', ')}`);
            if (task.testingTools?.length) meta.push(`Tests: ${task.testingTools.join(', ')}`);
            if (task.deploymentTools?.length) meta.push(`Deploy: ${task.deploymentTools.join(', ')}`);
            if (meta.length > 0) {
              lines.push(`      ↳ ${task.label}: ${meta.join(' | ')}`);
            }
          });
        }
      }
      if (index < phases.length - 1) {
        lines.push('      ▼');
      }
    });
  } else {
    lines.push(`[Start: ${heading}]`);
    lines.push('  │');
    lines.push('  ▼');

    phases.forEach((phase, phaseIndex) => {
      const tasks = Array.isArray(phase.children) ? phase.children : [];
      lines.push(`[${phaseIndex + 1}] ${phase.label}`);

      if (tasks.length === 0) {
        lines.push('  └──► (no tasks defined)');
      } else {
        tasks.forEach((task, taskIndex) => {
          const isLastTask = taskIndex === tasks.length - 1;
          const branch = isLastTask ? '└──►' : '├──►';
          const rail = isLastTask ? '     ' : '│    ';

          lines.push(`  ${branch} ${task.label}`);

          if (detailed) {
            if (task.details) {
              lines.push(`  ${rail} • Details: ${task.details}`);
            }
            if (task.features?.length) {
              lines.push(`  ${rail} • Features: ${task.features.join(', ')}`);
            }
            if (task.tools?.length) {
              lines.push(`  ${rail} • Tools: ${task.tools.join(', ')}`);
            }
            if (task.databaseTables?.length) {
              lines.push(`  ${rail} • DB Tables: ${task.databaseTables.join(', ')}`);
            }
            if (task.apiEndpoints?.length) {
              lines.push(`  ${rail} • APIs: ${task.apiEndpoints.join(', ')}`);
            }
            if (task.testingTools?.length) {
              lines.push(`  ${rail} • Testing: ${task.testingTools.join(', ')}`);
            }
            if (task.deploymentTools?.length) {
              lines.push(`  ${rail} • Deploy: ${task.deploymentTools.join(', ')}`);
            }
          }
        });
      }

      lines.push('  │');
      lines.push('  ▼');
    });

    lines.push('[Done: Production & Maintenance]');
  }

  if (flowchartData?.techStack && typeof flowchartData.techStack === 'object') {
    const entries = Object.entries(flowchartData.techStack).filter(([, value]) => Boolean(value));
    if (entries.length > 0) {
      lines.push('');
      lines.push('TECH STACK');
      lines.push(thinDivider);
      entries.forEach(([key, value]) => {
        const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
        lines.push(`  ${label.padEnd(11, ' ')} → ${value}`);
      });
    }
  }

  if (flowchartData?.bashCommand) {
    lines.push('');
    lines.push('SETUP COMMAND');
    lines.push(thinDivider);
    lines.push(`  $ ${flowchartData.bashCommand}`);
  }

  return lines.join('\n');
}
