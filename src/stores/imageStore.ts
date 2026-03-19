import { create } from "zustand";

export type Tool =
  | "select"
  | "crop"
  | "move"
  | "zoom"
  | "eyedropper"
  | "draw"
  | "text";

export type DrawMode = "pencil" | "line" | "rect" | "ellipse";

export interface ImageInfo {
  width: number;
  height: number;
  format: string;
  path: string;
  size_bytes: number;
}

interface ImageStore {
  dataUrl: string | null;
  imageInfo: ImageInfo | null;
  width: number;
  height: number;
  zoom: number;
  panX: number;
  panY: number;
  activeTool: Tool;
  cropSelection: { x: number; y: number; w: number; h: number } | null;
  isProcessing: boolean;

  // Undo/Redo
  canUndo: boolean;
  canRedo: boolean;

  // Color picker
  foregroundColor: string;

  // Drawing
  drawMode: DrawMode;
  drawThickness: number;
  drawFilled: boolean;

  // Text
  textSize: number;

  // Clipboard
  hasClipboard: boolean;

  // Actions
  setImage: (url: string, w: number, h: number) => void;
  setImageInfo: (info: ImageInfo) => void;
  setZoom: (z: number) => void;
  setPan: (x: number, y: number) => void;
  setTool: (t: Tool) => void;
  setCrop: (
    c: { x: number; y: number; w: number; h: number } | null
  ) => void;
  setProcessing: (p: boolean) => void;
  setUndoState: (canUndo: boolean, canRedo: boolean) => void;
  setForegroundColor: (color: string) => void;
  setDrawMode: (mode: DrawMode) => void;
  setDrawThickness: (t: number) => void;
  setDrawFilled: (f: boolean) => void;
  setTextSize: (s: number) => void;
  setHasClipboard: (v: boolean) => void;
  reset: () => void;
}

export const useImageStore = create<ImageStore>((set) => ({
  dataUrl: null,
  imageInfo: null,
  width: 0,
  height: 0,
  zoom: 1,
  panX: 0,
  panY: 0,
  activeTool: "select",
  cropSelection: null,
  isProcessing: false,
  canUndo: false,
  canRedo: false,
  foregroundColor: "#FF0000",
  drawMode: "pencil",
  drawThickness: 3,
  drawFilled: false,
  textSize: 32,
  hasClipboard: false,

  setImage: (url, w, h) => set({ dataUrl: url, width: w, height: h }),
  setImageInfo: (info) => set({ imageInfo: info }),
  setZoom: (z) => set({ zoom: Math.max(0.1, Math.min(10, z)) }),
  setPan: (x, y) => set({ panX: x, panY: y }),
  setTool: (t) => set({ activeTool: t, cropSelection: null }),
  setCrop: (c) => set({ cropSelection: c }),
  setProcessing: (p) => set({ isProcessing: p }),
  setUndoState: (canUndo, canRedo) => set({ canUndo, canRedo }),
  setForegroundColor: (color) => set({ foregroundColor: color }),
  setDrawMode: (mode) => set({ drawMode: mode }),
  setDrawThickness: (t) => set({ drawThickness: t }),
  setDrawFilled: (f) => set({ drawFilled: f }),
  setTextSize: (s) => set({ textSize: s }),
  setHasClipboard: (v) => set({ hasClipboard: v }),
  reset: () =>
    set({
      dataUrl: null,
      imageInfo: null,
      width: 0,
      height: 0,
      zoom: 1,
      panX: 0,
      panY: 0,
      activeTool: "select",
      cropSelection: null,
      canUndo: false,
      canRedo: false,
      hasClipboard: false,
    }),
}));
