import { useState, useCallback, useRef, useEffect } from "react";
import { featureTree, type Feature, type SubSkill, type DeepSkill } from "../lib/feature-tree";
import { useImageStore } from "../stores/imageStore";
import {
  applyFilter,
  undoImage,
  redoImage,
  autoEnhance,
  getUndoState,
  selectiveColor,
  splitToning,
  channelMixer,
  addGrain,
  detailEnhance,
  motionBlur,
  chromaticAberration,
  colorVignette,
  filmEmulation,
  autoWhiteBalance,
  type ImageResult,
} from "../lib/commands";

// Category colors
const catColors: Record<string, string> = {
  history: "#6366f1",
  color: "#f59e0b",
  tone: "#10b981",
  selection: "#0055FF",
  creative: "#ec4899",
  effects: "#a855f7",
  enhance: "#14b8a6",
};

// Popped-out window state
interface PoppedWindow {
  featureId: string;
  subId?: string;
  x: number;
  y: number;
}

export default function DeepFlowPanel() {
  const { dataUrl, setImage, setProcessing, setUndoState } = useImageStore();

  // Navigation state
  const [activeFeature, setActiveFeature] = useState<string | null>(null);
  const [activeSub, setActiveSub] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [poppedWindows, setPoppedWindows] = useState<PoppedWindow[]>([]);

  // Slider values for controls
  const [sliderValues, setSliderValues] = useState<Record<string, number>>({});
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshUndo = async () => {
    try {
      const s = await getUndoState();
      setUndoState(s.can_undo, s.can_redo);
    } catch (_) {}
  };

  const handleResult = (r: ImageResult) => {
    if (r.ok && r.data_url) {
      setImage(r.data_url, r.width!, r.height!);
    }
  };

  // Execute a command from the feature tree
  const executeCommand = useCallback(
    async (command: string, params?: Record<string, number | string | boolean>) => {
      if (!dataUrl) return;
      setProcessing(true);
      try {
        let r: ImageResult;
        switch (command) {
          // image_engine filters
          case "apply_filter":
            r = await applyFilter(params?.name as string, params?.value as number);
            break;
          case "undo_image":
            r = await undoImage();
            break;
          case "redo_image":
            r = await redoImage();
            break;
          case "auto_enhance":
            r = await autoEnhance();
            break;
          // deep_engine commands
          case "selective_color":
            r = await selectiveColor(
              params?.target_hue as number ?? 0, params?.hue_range as number ?? 30,
              params?.hue_shift as number ?? 0, params?.sat_shift as number ?? 0
            );
            break;
          case "split_toning":
            r = await splitToning(
              params?.shadow_hue as number ?? 30, params?.shadow_sat as number ?? 20,
              params?.high_hue as number ?? 50, params?.high_sat as number ?? 20
            );
            break;
          case "channel_mixer":
            r = await channelMixer(
              params?.rr as number ?? 100, params?.rg as number ?? 0, params?.rb as number ?? 0,
              params?.gr as number ?? 0, params?.gg as number ?? 100, params?.gb as number ?? 0,
              params?.br as number ?? 0, params?.bg as number ?? 0, params?.bb as number ?? 100
            );
            break;
          case "add_grain":
            r = await addGrain(params?.amount as number ?? 20, (params?.color as boolean) ?? false);
            break;
          case "detail_enhance":
            r = await detailEnhance(params?.strength as number ?? 50);
            break;
          case "motion_blur":
            r = await motionBlur(params?.angle as number ?? 0, params?.distance as number ?? 5);
            break;
          case "chromatic_aberration":
            r = await chromaticAberration(params?.amount as number ?? 3);
            break;
          case "color_vignette":
            r = await colorVignette(
              params?.intensity as number ?? 50,
              params?.color_r as number ?? 0, params?.color_g as number ?? 0, params?.color_b as number ?? 0
            );
            break;
          case "film_emulation":
            r = await filmEmulation(params?.preset as string ?? "portra");
            break;
          case "auto_white_balance":
            r = await autoWhiteBalance();
            break;
          default:
            console.warn("Unknown DeepFlow command:", command);
            setProcessing(false);
            return;
        }
        handleResult(r);
      } catch (e) {
        console.error("DeepFlow command error:", e);
      }
      setProcessing(false);
      await refreshUndo();
    },
    [dataUrl, setImage, setProcessing, setUndoState]
  );

  // Handle slider change with debounce
  const handleSliderChange = (controlName: string, value: number, command?: string, baseParams?: Record<string, number | string | boolean>) => {
    const newValues = { ...sliderValues, [controlName]: value };
    setSliderValues(newValues);
    if (!command) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const mergedParams = { ...baseParams };
      mergedParams[controlName] = value;
      executeCommand(command, mergedParams);
    }, 400);
  };

  // Get current feature/sub/deep from IDs
  const feature = activeFeature ? featureTree.find((f) => f.id === activeFeature) : null;
  const sub = feature && activeSub ? feature.subSkills.find((s) => s.id === activeSub) : null;

  // Pop out a feature as floating window
  const popOut = (featureId: string, subId?: string) => {
    if (poppedWindows.find((w) => w.featureId === featureId && w.subId === subId)) return;
    setPoppedWindows((prev) => [
      ...prev,
      { featureId, subId, x: 100 + prev.length * 30, y: 100 + prev.length * 30 },
    ]);
  };

  const closePopped = (featureId: string, subId?: string) => {
    setPoppedWindows((prev) =>
      prev.filter((w) => !(w.featureId === featureId && w.subId === subId))
    );
  };

  // Render controls for a node (SubSkill or DeepSkill)
  const renderControls = (node: SubSkill | DeepSkill) => {
    if (node.type === "preset" || node.type === "action") {
      return (
        <button
          className="df-action-btn"
          onClick={() => node.command && executeCommand(node.command, node.params)}
          disabled={!dataUrl}
        >
          <span className="df-action-icon">{node.icon}</span>
          {node.label}
        </button>
      );
    }
    if (node.type === "toggle") {
      return (
        <button
          className="df-action-btn df-toggle"
          onClick={() => node.command && executeCommand(node.command, node.params)}
          disabled={!dataUrl}
        >
          <span className="df-action-icon">{node.icon}</span>
          {node.label}
        </button>
      );
    }
    if ((node.type === "slider" || node.type === "panel") && node.controls) {
      return (
        <div className="df-slider-group">
          {node.controls.map((ctrl) => (
            <div key={ctrl.name} className="df-slider-row">
              <span className="df-slider-label">{ctrl.label}</span>
              <input
                type="range"
                className="filter-range"
                min={ctrl.min}
                max={ctrl.max}
                step={ctrl.step}
                value={sliderValues[ctrl.name] ?? ctrl.default}
                onChange={(e) =>
                  handleSliderChange(ctrl.name, Number(e.target.value), node.command, node.params)
                }
                disabled={!dataUrl}
              />
              <span className="df-slider-value">
                {sliderValues[ctrl.name] ?? ctrl.default}
              </span>
            </div>
          ))}
          {node.command && (
            <button
              className="df-apply-btn"
              disabled={!dataUrl}
              onClick={() => {
                const params = { ...node.params };
                node.controls?.forEach((c) => {
                  params![c.name] = sliderValues[c.name] ?? c.default;
                });
                executeCommand(node.command!, params);
              }}
            >
              Apply
            </button>
          )}
        </div>
      );
    }
    return null;
  };

  // Render DeepSkills grid
  const renderDeepSkills = (deepSkills: DeepSkill[]) => (
    <div className="df-deep-grid">
      {deepSkills.map((ds) => (
        <div key={ds.id} className="df-deep-card">
          <div className="df-deep-header">
            <span className="df-deep-icon">{ds.icon}</span>
            <span className="df-deep-label">{ds.label}</span>
          </div>
          {renderControls(ds)}
        </div>
      ))}
    </div>
  );

  // Feature list (n-0)
  const renderFeatureList = () => (
    <div className="df-feature-list">
      <div className="df-panel-header">
        <span className="df-title">DeepFlow</span>
        <span className="df-count">{featureTree.length} features</span>
      </div>
      {featureTree.map((f) => (
        <button
          key={f.id}
          className={`df-feature-item ${activeFeature === f.id ? "active" : ""}`}
          onClick={() => {
            setActiveFeature(f.id);
            setActiveSub(null);
          }}
          style={{ borderLeftColor: catColors[f.category] || "#555" }}
        >
          <span className="df-feat-icon">{f.icon}</span>
          <span className="df-feat-label">{f.label}</span>
          <span className="df-feat-count">{f.subSkills.length}</span>
        </button>
      ))}
    </div>
  );

  // SubSkill list (n-1)
  const renderSubList = (feat: Feature) => (
    <div className="df-sub-list">
      <div className="df-panel-header">
        <button className="df-back-btn" onClick={() => { if (!locked) setActiveFeature(null); }}>
          {locked ? "🔒" : "←"}
        </button>
        <span className="df-title">{feat.icon} {feat.label}</span>
        <div className="df-header-actions">
          <button
            className={`df-lock-btn ${locked ? "locked" : ""}`}
            onClick={() => setLocked(!locked)}
            title={locked ? "Unlock chain" : "Lock chain"}
          >
            {locked ? "🔒" : "🔓"}
          </button>
          <button
            className="df-popout-btn"
            onClick={() => popOut(feat.id)}
            title="Pop out"
          >
            ⧉
          </button>
        </div>
      </div>
      {feat.subSkills.map((ss) => (
        <div key={ss.id} className="df-sub-item-wrap">
          <button
            className={`df-sub-item ${activeSub === ss.id ? "active" : ""}`}
            onClick={() => setActiveSub(activeSub === ss.id ? null : ss.id)}
            style={{ borderLeftColor: catColors[feat.category] || "#555" }}
          >
            <span className="df-sub-icon">{ss.icon}</span>
            <span className="df-sub-label">{ss.label}</span>
            <span className="df-sub-arrow">{activeSub === ss.id ? "▾" : "▸"}</span>
          </button>
          {/* Inline controls for the SubSkill itself */}
          {activeSub === ss.id && (
            <div className="df-sub-expand">
              {renderControls(ss)}
              {/* n-2 DeepSkills */}
              {ss.deepSkills.length > 0 && (
                <div className="df-deep-section">
                  <div className="df-deep-title">
                    <span>DeepSkills</span>
                    <button
                      className="df-popout-btn small"
                      onClick={() => popOut(feat.id, ss.id)}
                      title="Pop out DeepSkills"
                    >
                      ⧉
                    </button>
                  </div>
                  {renderDeepSkills(ss.deepSkills)}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );

  // Floating popped-out window
  const renderPoppedWindow = (pw: PoppedWindow) => {
    const feat = featureTree.find((f) => f.id === pw.featureId);
    if (!feat) return null;
    const subSkill = pw.subId ? feat.subSkills.find((s) => s.id === pw.subId) : null;

    return (
      <DraggableWindow
        key={`${pw.featureId}-${pw.subId || "root"}`}
        title={subSkill ? `${feat.icon} ${subSkill.label}` : `${feat.icon} ${feat.label}`}
        initialX={pw.x}
        initialY={pw.y}
        onClose={() => closePopped(pw.featureId, pw.subId)}
        color={catColors[feat.category] || "#555"}
      >
        {subSkill ? (
          <>
            {renderControls(subSkill)}
            {subSkill.deepSkills.length > 0 && renderDeepSkills(subSkill.deepSkills)}
          </>
        ) : (
          feat.subSkills.map((ss) => (
            <div key={ss.id} className="df-popped-sub">
              <div className="df-popped-sub-header">
                <span>{ss.icon}</span> {ss.label}
              </div>
              {renderControls(ss)}
            </div>
          ))
        )}
      </DraggableWindow>
    );
  };

  return (
    <>
      <div className="deepflow-panel">
        {!activeFeature && renderFeatureList()}
        {activeFeature && feature && renderSubList(feature)}
      </div>
      {/* Floating windows */}
      {poppedWindows.map(renderPoppedWindow)}
    </>
  );
}

// Draggable floating window component
function DraggableWindow({
  title, initialX, initialY, onClose, color, children,
}: {
  title: string;
  initialX: number;
  initialY: number;
  onClose: () => void;
  color: string;
  children: React.ReactNode;
}) {
  const [pos, setPos] = useState({ x: initialX, y: initialY });
  const [dragging, setDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const winRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      setPos({ x: e.clientX - dragOffset.x, y: e.clientY - dragOffset.y });
    };
    const onUp = () => setDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [dragging, dragOffset]);

  return (
    <div
      ref={winRef}
      className="df-floating-window"
      style={{ left: pos.x, top: pos.y }}
    >
      <div
        className="df-floating-titlebar"
        style={{ borderBottomColor: color }}
        onMouseDown={(e) => {
          setDragging(true);
          setDragOffset({ x: e.clientX - pos.x, y: e.clientY - pos.y });
        }}
      >
        <span className="df-floating-title">{title}</span>
        <button className="df-floating-close" onClick={onClose}>×</button>
      </div>
      <div className="df-floating-body">{children}</div>
    </div>
  );
}
