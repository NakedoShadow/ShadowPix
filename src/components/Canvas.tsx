import { useRef, useEffect, useCallback, useState } from "react";
import { useImageStore } from "../stores/imageStore";
import {
  cropImage,
  pickColor,
  copyRegion,
  pasteRegion,
  blurRegion,
  stampCanvas,
  getUndoState,
} from "../lib/commands";

export default function Canvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    dataUrl,
    zoom,
    panX,
    panY,
    setZoom,
    setPan,
    activeTool,
    cropSelection,
    setCrop,
    setImage,
    setProcessing,
    width,
    height,
    foregroundColor,
    setForegroundColor,
    drawMode,
    drawThickness,
    drawFilled,
    textSize,
    setHasClipboard,
    setUndoState,
  } = useImageStore();

  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isCropping, setIsCropping] = useState(false);
  const [cropStart, setCropStart] = useState({ x: 0, y: 0 });

  // Drawing state
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawStart, setDrawStart] = useState({ x: 0, y: 0 });
  const [pencilPoints, setPencilPoints] = useState<{ x: number; y: number }[]>([]);

  // Text state
  const [textInput, setTextInput] = useState("");
  const [textPos, setTextPos] = useState<{ x: number; y: number } | null>(null);

  const refreshUndoState = async () => {
    try {
      const s = await getUndoState();
      setUndoState(s.can_undo, s.can_redo);
    } catch (_) {}
  };

  // Draw image on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !dataUrl) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Checkerboard for transparency
      const size = 8;
      for (let y = 0; y < canvas.height; y += size) {
        for (let x = 0; x < canvas.width; x += size) {
          ctx.fillStyle =
            (x / size + y / size) % 2 === 0 ? "#2a2a2a" : "#1a1a1a";
          ctx.fillRect(x, y, size, size);
        }
      }

      ctx.drawImage(img, 0, 0);

      // Draw crop overlay
      if (cropSelection) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.clearRect(cropSelection.x, cropSelection.y, cropSelection.w, cropSelection.h);
        ctx.drawImage(
          img,
          cropSelection.x, cropSelection.y, cropSelection.w, cropSelection.h,
          cropSelection.x, cropSelection.y, cropSelection.w, cropSelection.h
        );
        ctx.strokeStyle = "#0055FF";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(cropSelection.x, cropSelection.y, cropSelection.w, cropSelection.h);
        ctx.setLineDash([]);
      }

      // Sync overlay canvas size
      if (overlayRef.current) {
        overlayRef.current.width = img.width;
        overlayRef.current.height = img.height;
      }
    };
    img.src = dataUrl;
  }, [dataUrl, cropSelection]);

  // Wheel zoom
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom(zoom + delta);
    },
    [zoom, setZoom]
  );

  // Get image-space coordinates from mouse event
  const getCanvasCoords = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.round((e.clientX - rect.left) / zoom),
      y: Math.round((e.clientY - rect.top) / zoom),
    };
  };

  // Draw preview on overlay canvas
  const drawOverlayPreview = (
    from: { x: number; y: number },
    to: { x: number; y: number },
    points?: { x: number; y: number }[]
  ) => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const ctx = overlay.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, overlay.width, overlay.height);
    ctx.strokeStyle = foregroundColor;
    ctx.fillStyle = foregroundColor;
    ctx.lineWidth = drawThickness;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (drawMode === "pencil" && points && points.length > 1) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.stroke();
    } else if (drawMode === "line") {
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    } else if (drawMode === "rect") {
      const x = Math.min(from.x, to.x);
      const y = Math.min(from.y, to.y);
      const w = Math.abs(to.x - from.x);
      const h = Math.abs(to.y - from.y);
      if (drawFilled) {
        ctx.fillRect(x, y, w, h);
      } else {
        ctx.strokeRect(x, y, w, h);
      }
    } else if (drawMode === "ellipse") {
      const cx = (from.x + to.x) / 2;
      const cy = (from.y + to.y) / 2;
      const rx = Math.abs(to.x - from.x) / 2;
      const ry = Math.abs(to.y - from.y) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      if (drawFilled) {
        ctx.fill();
      } else {
        ctx.stroke();
      }
    }
  };

  // Commit drawing overlay to Rust state
  const commitDrawing = async () => {
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;
    if (!canvas || !overlay) return;

    // Composite: draw base image + overlay into a temp canvas
    const temp = document.createElement("canvas");
    temp.width = canvas.width;
    temp.height = canvas.height;
    const ctx = temp.getContext("2d")!;
    ctx.drawImage(canvas, 0, 0);
    ctx.drawImage(overlay, 0, 0);

    // Clear overlay
    overlay.getContext("2d")?.clearRect(0, 0, overlay.width, overlay.height);

    const dataUrl = temp.toDataURL("image/png");
    setProcessing(true);
    try {
      const r = await stampCanvas(dataUrl);
      if (r.ok && r.data_url) {
        setImage(r.data_url, r.width!, r.height!);
      }
    } catch (e) {
      console.error("Stamp error:", e);
    }
    setProcessing(false);
    await refreshUndoState();
  };

  // Commit text to image
  const commitText = async () => {
    if (!textInput || !textPos) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const temp = document.createElement("canvas");
    temp.width = canvas.width;
    temp.height = canvas.height;
    const ctx = temp.getContext("2d")!;
    ctx.drawImage(canvas, 0, 0);
    ctx.fillStyle = foregroundColor;
    ctx.font = `${textSize}px Inter, sans-serif`;
    ctx.fillText(textInput, textPos.x, textPos.y);

    const url = temp.toDataURL("image/png");
    setProcessing(true);
    try {
      const r = await stampCanvas(url);
      if (r.ok && r.data_url) {
        setImage(r.data_url, r.width!, r.height!);
      }
    } catch (e) {
      console.error("Text stamp error:", e);
    }
    setProcessing(false);
    setTextInput("");
    setTextPos(null);
    await refreshUndoState();
  };

  // Mouse handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    const coords = getCanvasCoords(e);

    if (activeTool === "move") {
      setIsDragging(true);
      setDragStart({ x: e.clientX - panX, y: e.clientY - panY });
    } else if (activeTool === "crop" && dataUrl) {
      setIsCropping(true);
      setCropStart(coords);
      setCrop(null);
    } else if (activeTool === "eyedropper" && dataUrl) {
      handleEyedropper(coords);
    } else if (activeTool === "draw" && dataUrl) {
      setIsDrawing(true);
      setDrawStart(coords);
      if (drawMode === "pencil") {
        setPencilPoints([coords]);
      }
    } else if (activeTool === "text" && dataUrl) {
      setTextPos(coords);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const coords = getCanvasCoords(e);

    if (isDragging && activeTool === "move") {
      setPan(e.clientX - dragStart.x, e.clientY - dragStart.y);
    } else if (isCropping && activeTool === "crop") {
      const x = Math.min(cropStart.x, coords.x);
      const y = Math.min(cropStart.y, coords.y);
      const w = Math.abs(coords.x - cropStart.x);
      const h = Math.abs(coords.y - cropStart.y);
      if (w > 2 && h > 2) setCrop({ x, y, w, h });
    } else if (isDrawing && activeTool === "draw") {
      if (drawMode === "pencil") {
        const newPoints = [...pencilPoints, coords];
        setPencilPoints(newPoints);
        drawOverlayPreview(drawStart, coords, newPoints);
      } else {
        drawOverlayPreview(drawStart, coords);
      }
    }
  };

  const handleMouseUp = async () => {
    if (isDrawing && activeTool === "draw") {
      setIsDrawing(false);
      await commitDrawing();
      setPencilPoints([]);
    }
    setIsDragging(false);
    setIsCropping(false);
  };

  const handleEyedropper = async (coords: { x: number; y: number }) => {
    try {
      const color = await pickColor(coords.x, coords.y);
      if (color) {
        setForegroundColor(color.hex);
      }
    } catch (e) {
      console.error("Pick color error:", e);
    }
  };

  // Crop actions
  const handleCropApply = async () => {
    if (!cropSelection) return;
    setProcessing(true);
    const r = await cropImage(cropSelection.x, cropSelection.y, cropSelection.w, cropSelection.h);
    if (r.ok && r.data_url) {
      setImage(r.data_url, r.width!, r.height!);
      setCrop(null);
    }
    setProcessing(false);
    await refreshUndoState();
  };

  // Selection actions (copy, paste, blur)
  const handleCopySelection = async () => {
    if (!cropSelection) return;
    try {
      await copyRegion(cropSelection.x, cropSelection.y, cropSelection.w, cropSelection.h);
      setHasClipboard(true);
    } catch (e) {
      console.error("Copy error:", e);
    }
  };

  const handlePasteSelection = async () => {
    if (!cropSelection) return;
    setProcessing(true);
    try {
      const r = await pasteRegion(cropSelection.x, cropSelection.y);
      if (r.ok && r.data_url) {
        setImage(r.data_url, r.width!, r.height!);
        setCrop(null);
      }
    } catch (e) {
      console.error("Paste error:", e);
    }
    setProcessing(false);
    await refreshUndoState();
  };

  const handleBlurSelection = async () => {
    if (!cropSelection) return;
    setProcessing(true);
    try {
      const r = await blurRegion(
        cropSelection.x, cropSelection.y, cropSelection.w, cropSelection.h, 10
      );
      if (r.ok && r.data_url) {
        setImage(r.data_url, r.width!, r.height!);
        setCrop(null);
      }
    } catch (e) {
      console.error("Blur region error:", e);
    }
    setProcessing(false);
    await refreshUndoState();
  };

  const getCursor = () => {
    switch (activeTool) {
      case "move": return "grab";
      case "crop": return "crosshair";
      case "eyedropper": return "crosshair";
      case "draw": return "crosshair";
      case "text": return "text";
      default: return "default";
    }
  };

  return (
    <div className="canvas-container" ref={containerRef}>
      {dataUrl ? (
        <>
          <div
            className="canvas-viewport"
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            style={{ cursor: getCursor() }}
          >
            <div
              className="canvas-stack"
              style={{
                transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
                transformOrigin: "center center",
              }}
            >
              <canvas
                ref={canvasRef}
                style={{ imageRendering: zoom > 2 ? "pixelated" : "auto" }}
              />
              <canvas
                ref={overlayRef}
                className="canvas-overlay"
                style={{ imageRendering: zoom > 2 ? "pixelated" : "auto" }}
              />
            </div>
          </div>

          {/* Selection action buttons */}
          {cropSelection && (
            <div className="selection-actions">
              <button className="action-btn primary" onClick={handleCropApply}>
                Crop
              </button>
              <button className="action-btn" onClick={handleCopySelection}>
                Copy
              </button>
              <button className="action-btn" onClick={handlePasteSelection}>
                Paste
              </button>
              <button className="action-btn accent" onClick={handleBlurSelection}>
                Blur
              </button>
            </div>
          )}

          {/* Text input overlay */}
          {activeTool === "text" && textPos && (
            <div
              className="text-input-overlay"
              style={{
                left: textPos.x * zoom + panX + (containerRef.current?.getBoundingClientRect().left || 0) - (containerRef.current?.getBoundingClientRect().left || 0),
                top: textPos.y * zoom + panY,
              }}
            >
              <input
                type="text"
                className="text-overlay-input"
                placeholder="Type text..."
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitText();
                  if (e.key === "Escape") {
                    setTextInput("");
                    setTextPos(null);
                  }
                }}
                autoFocus
              />
              <button className="action-btn primary small" onClick={commitText}>
                ✓
              </button>
            </div>
          )}

          <div className="canvas-status">
            {width} x {height}px — {Math.round(zoom * 100)}%
          </div>
        </>
      ) : (
        <div className="canvas-empty">
          <div className="empty-icon">◇</div>
          <h2>Shadow Pix</h2>
          <p>Open an image to start editing</p>
          <p className="empty-hint">File → Open or Ctrl+O</p>
        </div>
      )}
    </div>
  );
}
