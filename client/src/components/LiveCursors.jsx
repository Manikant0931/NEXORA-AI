import React, { useEffect, useState } from 'react';
import { useReactFlow, useViewport } from '@xyflow/react';

const CURSOR_FADE_MS = 8000;

/**
 * Zoom-accurate live cursor overlay mounted inside <ReactFlow>.
 * Emits flow-space coordinates via screenToFlowPosition and renders remote
 * cursors using the live React Flow viewport transform (x * zoom + vpX).
 */
const LiveCursors = ({ wrapperRef, remoteCursors = {}, onMoveCursor, enabled = false }) => {
  const { screenToFlowPosition } = useReactFlow();
  const viewport = useViewport();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled || !wrapperRef?.current || !onMoveCursor) return undefined;
    const container = wrapperRef.current;

    const handlePointerMove = (event) => {
      const flowPos = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY
      });
      onMoveCursor(flowPos.x, flowPos.y);
    };

    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      container.removeEventListener('pointermove', handlePointerMove);
    };
  }, [enabled, onMoveCursor, screenToFlowPosition, wrapperRef]);

  const cursorList = Object.values(remoteCursors);

  // Refresh clock while cursors exist so inactive pointers fade smoothly after 8s
  useEffect(() => {
    if (cursorList.length === 0) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [cursorList.length]);

  if (cursorList.length === 0) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-[15] overflow-hidden select-none"
      aria-hidden="true"
    >
      {cursorList.map((cursor) => {
        const left = cursor.x * viewport.zoom + viewport.x;
        const top = cursor.y * viewport.zoom + viewport.y;
        const firstName = String(cursor.name || 'Guest').trim().split(/\s+/)[0].slice(0, 18);
        const isFaded = now - (cursor.lastActive || 0) > CURSOR_FADE_MS;
        const color = cursor.color || '#60a5fa';

        return (
          <div
            key={cursor.socketId}
            className="absolute left-0 top-0 transition-opacity duration-500 ease-out"
            style={{
              transform: `translate3d(${left}px, ${top}px, 0)`,
              opacity: isFaded ? 0.15 : 1,
              willChange: 'transform, opacity'
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.45))' }}
            >
              <path
                d="M2.2 1.8L15.1 7.2L8.9 9.1L6.6 15.2L2.2 1.8Z"
                fill={color}
                stroke="#09090B"
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className="ml-3 -mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold leading-none tracking-tight text-zinc-950 shadow-sm whitespace-nowrap"
              style={{ backgroundColor: color }}
            >
              {firstName}
            </span>
          </div>
        );
      })}
    </div>
  );
};

export default LiveCursors;
