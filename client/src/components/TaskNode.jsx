import React, { useContext } from "react";
import { Handle, Position } from "@xyflow/react";
import ThemeContext from "../config/ThemeContext";

function TaskNode({ data }) {
  const { theme } = useContext(ThemeContext);
  const isLight = theme === "light";
  const isVertical = data.direction !== "horizontal";
  const accentColor = data.color || (isLight ? "#52525b" : "#a1a1aa");

  return (
    <div
      className="cf-node cf-task-node font-sans antialiased rounded-xl px-4 py-3 min-w-[210px] max-w-[260px] transition-all duration-150 hover:-translate-y-0.5 cursor-pointer"
      style={{
        width: 230,
        borderTop: `2.5px solid ${accentColor}`
      }}
    >
      {data.phaseName && (
        <p className="cf-node-meta text-center text-[10.5px] font-semibold uppercase tracking-wider leading-none mb-1.5">
          {data.phaseName}
        </p>
      )}
      <h3 className="cf-node-title text-center text-[14px] font-semibold leading-snug tracking-tight">
        {data.label}
      </h3>

      <Handle
        type="target"
        position={isVertical ? Position.Top : Position.Left}
        style={{
          background: accentColor,
          width: 8,
          height: 8,
          border: isLight ? "1.5px solid #ffffff" : "1.5px solid #18181b"
        }}
      />

      <Handle
        type="source"
        position={isVertical ? Position.Bottom : Position.Right}
        style={{
          background: accentColor,
          width: 8,
          height: 8,
          border: isLight ? "1.5px solid #ffffff" : "1.5px solid #18181b"
        }}
      />
    </div>
  );
}

export default TaskNode;
