import { useEffect, useCallback } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import {
  openImage,
  saveImage,
  rotateImage,
  flipImage,
  undoImage,
  redoImage,
  getUndoState,
  autoEnhance,
} from "../lib/commands";
import { useImageStore, Tool, DrawMode } from "../stores/imageStore";

const tools: { id: Tool; label: string; icon: string }[] = [
  { id: "select", label: "Select", icon: "⊹" },
  { id: "crop", label: "Crop", icon: "⬒" },
  { id: "move", label: "Move", icon: "✥" },
  { id: "zoom", label: "Zoom", icon: "⊕" },
  { id: "eyedropper", label: "Pick", icon: "◉" },
  { id: "draw", label: "Draw", icon: "✎" },
  { id: "text", label: "Text", icon: "T" },
];

const drawModes: { id: DrawMode; label: string; icon: string }[] = [
  { id: "pencil", label: "Pencil", icon: "✏" },
  { id: "line", label: "Line", icon: "╱" },
  { id: "rect", label: "Rect", icon: "▭" },
  { id: "ellipse", label: "Ellipse", icon: "◯" },
];

export default function Toolbar() {
  const {
    activeTool,
    setTool,
    setImage,
    setProcessing,
    dataUrl,
    canUndo,
    canRedo,
    setUndoState,
    foregroundColor,
    setForegroundColor,
    drawMode,
    setDrawMode,
    drawThickness,
    setDrawThickness,
    drawFilled,
    setDrawFilled,
  } = useImageStore();

  const refreshUndoState = useCallback(async () => {
    try {
      const s = await getUndoState();
      setUndoState(s.can_undo, s.can_redo);
    } catch (_) {}
  }, [setUndoState]);

  const handleOpen = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [
          {
            name: "Images",
            extensions: [
              "png", "jpg", "jpeg", "bmp", "webp", "gif", "tiff", "ico",
            ],
          },
        ],
      });
      if (!selected) return;
      const filePath = typeof selected === "string" ? selected : selected;
      setProcessing(true);
      const result = await openImage(filePath as string);
      if (result.ok && result.data_url) {
        setImage(result.data_url, result.width!, result.height!);
      }
      setProcessing(false);
      await refreshUndoState();
    } catch (e) {
      console.error("Open dialog error:", e);
      setProcessing(false);
    }
  };

  const handleSave = async () => {
    try {
      const path = await save({
        filters: [
          { name: "PNG", extensions: ["png"] },
          { name: "JPEG", extensions: ["jpg", "jpeg"] },
          { name: "BMP", extensions: ["bmp"] },
          { name: "WebP", extensions: ["webp"] },
          { name: "ICO", extensions: ["ico"] },
        ],
      });
      if (!path) return;
      setProcessing(true);
      await saveImage(path as string);
      setProcessing(false);
    } catch (e) {
      console.error("Save error:", e);
      setProcessing(false);
    }
  };

  const handleUndo = useCallback(async () => {
    setProcessing(true);
    try {
      const r = await undoImage();
      if (r.ok && r.data_url) setImage(r.data_url, r.width!, r.height!);
    } catch (e) {
      console.error("Undo error:", e);
    }
    setProcessing(false);
    await refreshUndoState();
  }, [setProcessing, setImage, refreshUndoState]);

  const handleRedo = useCallback(async () => {
    setProcessing(true);
    try {
      const r = await redoImage();
      if (r.ok && r.data_url) setImage(r.data_url, r.width!, r.height!);
    } catch (e) {
      console.error("Redo error:", e);
    }
    setProcessing(false);
    await refreshUndoState();
  }, [setProcessing, setImage, refreshUndoState]);

  const handleRotate = async (deg: number) => {
    setProcessing(true);
    try {
      const r = await rotateImage(deg);
      if (r.ok && r.data_url) setImage(r.data_url, r.width!, r.height!);
    } catch (e) {
      console.error("Rotate error:", e);
    }
    setProcessing(false);
    await refreshUndoState();
  };

  const handleFlip = async (h: boolean) => {
    setProcessing(true);
    try {
      const r = await flipImage(h);
      if (r.ok && r.data_url) setImage(r.data_url, r.width!, r.height!);
    } catch (e) {
      console.error("Flip error:", e);
    }
    setProcessing(false);
    await refreshUndoState();
  };

  const handleAutoEnhance = async () => {
    setProcessing(true);
    try {
      const r = await autoEnhance();
      if (r.ok && r.data_url) setImage(r.data_url, r.width!, r.height!);
    } catch (e) {
      console.error("Auto enhance error:", e);
    }
    setProcessing(false);
    await refreshUndoState();
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.ctrlKey && e.key === "y") ||
        (e.ctrlKey && e.shiftKey && e.key === "Z")
      ) {
        e.preventDefault();
        handleRedo();
      } else if (e.ctrlKey && e.key === "o") {
        e.preventDefault();
        handleOpen();
      } else if (e.ctrlKey && e.key === "s") {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleUndo, handleRedo]);

  return (
    <div className="toolbar">
      {/* File */}
      <div className="toolbar-group">
        <button className="toolbar-btn" onClick={handleOpen} title="Open image (Ctrl+O)">
          <span className="toolbar-icon">📂</span>
          <span className="toolbar-label">Open</span>
        </button>
        <button className="toolbar-btn" onClick={handleSave} disabled={!dataUrl} title="Save image (Ctrl+S)">
          <span className="toolbar-icon">💾</span>
          <span className="toolbar-label">Save</span>
        </button>
      </div>

      <div className="toolbar-divider" />

      {/* Undo / Redo */}
      <div className="toolbar-group">
        <button className="toolbar-btn" onClick={handleUndo} disabled={!canUndo} title="Undo (Ctrl+Z)">
          <span className="toolbar-icon">↶</span>
          <span className="toolbar-label">Undo</span>
        </button>
        <button className="toolbar-btn" onClick={handleRedo} disabled={!canRedo} title="Redo (Ctrl+Y)">
          <span className="toolbar-icon">↷</span>
          <span className="toolbar-label">Redo</span>
        </button>
      </div>

      <div className="toolbar-divider" />

      {/* Tools */}
      <div className="toolbar-group">
        {tools.map((t) => (
          <button
            key={t.id}
            className={`toolbar-btn ${activeTool === t.id ? "active" : ""}`}
            onClick={() => setTool(t.id)}
            title={t.label}
          >
            <span className="toolbar-icon">{t.icon}</span>
            <span className="toolbar-label">{t.label}</span>
          </button>
        ))}
      </div>

      {/* Draw sub-tools */}
      {activeTool === "draw" && (
        <>
          <div className="toolbar-divider" />
          <div className="toolbar-group">
            {drawModes.map((m) => (
              <button
                key={m.id}
                className={`toolbar-btn small ${drawMode === m.id ? "active" : ""}`}
                onClick={() => setDrawMode(m.id)}
                title={m.label}
              >
                <span className="toolbar-icon">{m.icon}</span>
                <span className="toolbar-label">{m.label}</span>
              </button>
            ))}
            <label className="toolbar-inline" title="Thickness">
              <span className="toolbar-label">Px</span>
              <input
                type="number"
                className="toolbar-number"
                min={1}
                max={50}
                value={drawThickness}
                onChange={(e) => setDrawThickness(parseInt(e.target.value) || 1)}
              />
            </label>
            <label className="toolbar-inline" title="Filled shape">
              <input type="checkbox" checked={drawFilled} onChange={(e) => setDrawFilled(e.target.checked)} />
              <span className="toolbar-label">Fill</span>
            </label>
          </div>
        </>
      )}

      <div className="toolbar-divider" />

      {/* Transform */}
      <div className="toolbar-group">
        <button className="toolbar-btn" onClick={() => handleRotate(90)} disabled={!dataUrl} title="Rotate 90°">
          <span className="toolbar-icon">↻</span>
          <span className="toolbar-label">90°</span>
        </button>
        <button className="toolbar-btn" onClick={() => handleRotate(270)} disabled={!dataUrl} title="Rotate -90°">
          <span className="toolbar-icon">↺</span>
          <span className="toolbar-label">-90°</span>
        </button>
        <button className="toolbar-btn" onClick={() => handleFlip(true)} disabled={!dataUrl} title="Flip horizontal">
          <span className="toolbar-icon">⇔</span>
          <span className="toolbar-label">Flip H</span>
        </button>
        <button className="toolbar-btn" onClick={() => handleFlip(false)} disabled={!dataUrl} title="Flip vertical">
          <span className="toolbar-icon">⇕</span>
          <span className="toolbar-label">Flip V</span>
        </button>
      </div>

      <div className="toolbar-divider" />

      {/* Auto Enhance */}
      <div className="toolbar-group">
        <button className="toolbar-btn" onClick={handleAutoEnhance} disabled={!dataUrl} title="Auto Enhance">
          <span className="toolbar-icon">✦</span>
          <span className="toolbar-label">Auto</span>
        </button>
      </div>

      {/* Color swatch */}
      <div className="toolbar-spacer" />
      <div className="toolbar-group">
        <label className="color-swatch-label" title="Foreground color">
          <input
            type="color"
            className="color-swatch-input"
            value={foregroundColor}
            onChange={(e) => setForegroundColor(e.target.value)}
          />
          <span className="color-swatch" style={{ background: foregroundColor }} />
          <span className="toolbar-label">{foregroundColor}</span>
        </label>
      </div>
    </div>
  );
}
