import React, { useContext } from "react";
import { Handle, Position } from "@xyflow/react";
import ThemeContext from "../config/ThemeContext";

function TaskNode({ data }) {
  const { theme } = useContext(ThemeContext);
  const isLight = theme === "light";
  const isVertical = data.direction !== "horizontal";
  const accentColor = data.color || "#52525b";

  return (
    <div
      className="cf-node cf-task-node rounded-xl px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
      style={{
        width: 220,
        borderColor: isLight ? "#e4e4e7" : "#27272a",
        borderTop: `2.5px solid ${accentColor}`
      }}
    >
      <h3 className="cf-node-title text-center text-[12px] font-semibold leading-snug tracking-tight">
        {data.label}
      </h3>
      {data.phaseName && (
        <p className="cf-node-meta mt-1 text-center text-[10px] font-medium uppercase tracking-wider">
          {data.phaseName}
        </p>
      )}

      <Handle
        type="target"
        position={isVertical ? Position.Top : Position.Left}
        style={{ background: accentColor, width: 7, height: 7, border: isLight ? "1.5px solid #ffffff" : "1.5px solid #09090b" }}
      />

      <Handle
        type="source"
        position={isVertical ? Position.Bottom : Position.Right}
        style={{ background: accentColor, width: 7, height: 7, border: isLight ? "1.5px solid #ffffff" : "1.5px solid #09090b" }}
      />
    </div>
  );
}

export default TaskNode;
