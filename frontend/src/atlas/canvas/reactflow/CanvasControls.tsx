// Zoom controls for the canvas, usable from outside it (the floating dock). Only `canvas/reactflow`
// imports React Flow (R-28), so the provider and the hook live here: the screen wraps itself in
// `CanvasProvider` and any component inside calls `useCanvasControls`.

import type { ReactNode } from "react";
import { ReactFlowProvider, useReactFlow, useViewport } from "@xyflow/react";
import { FIT_PADDING } from "./fit";

const ZOOM_DURATION_MS = 150;
const FIT_DURATION_MS = 300;

export function CanvasProvider({ children }: { children: ReactNode }) {
  return <ReactFlowProvider>{children}</ReactFlowProvider>;
}

export function useCanvasControls() {
  const flow = useReactFlow();
  const { zoom } = useViewport();
  return {
    /** The zoom as a whole percentage, for the label. */
    percent: Math.round(zoom * 100),
    zoomIn: () => void flow.zoomIn({ duration: ZOOM_DURATION_MS }),
    zoomOut: () => void flow.zoomOut({ duration: ZOOM_DURATION_MS }),
    fit: () => void flow.fitView({ duration: FIT_DURATION_MS, padding: FIT_PADDING }),
  };
}
