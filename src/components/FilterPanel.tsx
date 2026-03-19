import { useState, useEffect, useRef, useCallback } from "react";
import {
  applyFilter,
  resizeImage,
  getHistogram,
  applyLevels,
  HistogramData,
} from "../lib/commands";
import { useImageStore } from "../stores/imageStore";

interface FilterDef {
  name: string;
  label: string;
  min: number;
  max: number;
  default: number;
  step: number;
}

const filters: FilterDef[] = [
  { name: "brightness", label: "Brightness", min: -100, max: 100, default: 0, step: 1 },
  { name: "contrast", label: "Contrast", min: -100, max: 100, default: 0, step: 1 },
  { name: "hue_rotate", label: "Hue", min: -180, max: 180, default: 0, step: 1 },
  { name: "saturation", label: "Saturation", min: -100, max: 100, default: 0, step: 1 },
  { name: "lightness", label: "Lightness", min: -100, max: 100, default: 0, step: 1 },
  { name: "temperature", label: "Temperature", min: -100, max: 100, default: 0, step: 1 },
  { name: "tint", label: "Tint", min: -100, max: 100, default: 0, step: 1 },
  { name: "blur", label: "Blur", min: 0.1, max: 20, default: 1, step: 0.1 },
  { name: "sharpen", label: "Sharpen", min: 0.1, max: 10, default: 1, step: 0.1 },
  { name: "vignette", label: "Vignette", min: 0, max: 100, default: 0, step: 1 },
  { name: "denoise", label: "Denoise", min: 1, max: 3, default: 1, step: 1 },
  { name: "posterize", label: "Posterize", min: 2, max: 16, default: 4, step: 1 },
];

const quickFilters = [
  { name: "grayscale", label: "Grayscale", value: 0 },
  { name: "sepia", label: "Sepia", value: 0 },
  { name: "invert", label: "Invert", value: 0 },
];

export default function FilterPanel() {
  const { dataUrl, setImage, setProcessing, width, height } = useImageStore();
  const [resizeW, setResizeW] = useState(width);
  const [resizeH, setResizeH] = useState(height);
  const [keepAspect, setKeepAspect] = useState(true);
  const [histogram, setHistogram] = useState<HistogramData | null>(null);
  const [blackPoint, setBlackPoint] = useState(0);
  const [whitePoint, setWhitePoint] = useState(255);
  const [gamma, setGamma] = useState(1.0);

  useEffect(() => {
    setResizeW(width);
    setResizeH(height);
  }, [width, height]);

  // Refresh histogram when image changes
  useEffect(() => {
    if (!dataUrl) {
      setHistogram(null);
      return;
    }
    getHistogram().then((h) => setHistogram(h)).catch(() => {});
  }, [dataUrl]);

  if (!dataUrl) return null;

  const handleFilter = async (name: string, value: number) => {
    setProcessing(true);
    try {
      const r = await applyFilter(name, value);
      if (r.ok && r.data_url) {
        setImage(r.data_url, r.width!, r.height!);
      }
    } catch (e) {
      console.error("Filter error:", e);
    }
    setProcessing(false);
  };

  const handleResize = async () => {
    const w = resizeW || width;
    const h = resizeH || height;
    if (w < 1 || h < 1) return;
    setProcessing(true);
    try {
      const r = await resizeImage(w, h, keepAspect);
      if (r.ok && r.data_url) {
        setImage(r.data_url, r.width!, r.height!);
      }
    } catch (e) {
      console.error("Resize error:", e);
    }
    setProcessing(false);
  };

  const handleLevels = async () => {
    setProcessing(true);
    try {
      const r = await applyLevels(blackPoint, whitePoint, gamma);
      if (r.ok && r.data_url) {
        setImage(r.data_url, r.width!, r.height!);
        setBlackPoint(0);
        setWhitePoint(255);
        setGamma(1.0);
      }
    } catch (e) {
      console.error("Levels error:", e);
    }
    setProcessing(false);
  };

  return (
    <div className="filter-panel">
      {/* Histogram */}
      <div className="panel-section">
        <h3 className="panel-title">HISTOGRAM</h3>
        <HistogramDisplay data={histogram} />
        <div className="levels-controls">
          <label>
            <span className="input-label">Black</span>
            <input type="range" className="filter-range" min={0} max={254} value={blackPoint} onChange={(e) => setBlackPoint(parseInt(e.target.value))} />
            <span className="filter-value">{blackPoint}</span>
          </label>
          <label>
            <span className="input-label">White</span>
            <input type="range" className="filter-range" min={1} max={255} value={whitePoint} onChange={(e) => setWhitePoint(parseInt(e.target.value))} />
            <span className="filter-value">{whitePoint}</span>
          </label>
          <label>
            <span className="input-label">Gamma</span>
            <input type="range" className="filter-range" min={0.1} max={5} step={0.05} value={gamma} onChange={(e) => setGamma(parseFloat(e.target.value))} />
            <span className="filter-value">{gamma.toFixed(2)}</span>
          </label>
          <button className="apply-btn" onClick={handleLevels}>Apply Levels</button>
        </div>
      </div>

      {/* Filters */}
      <div className="panel-section">
        <h3 className="panel-title">ADJUSTMENTS</h3>
        {filters.map((f) => (
          <FilterSlider key={f.name} filter={f} onApply={handleFilter} />
        ))}
      </div>

      {/* Quick effects */}
      <div className="panel-section">
        <h3 className="panel-title">QUICK EFFECTS</h3>
        <div className="quick-filters">
          {quickFilters.map((f) => (
            <button key={f.name} className="quick-filter-btn" onClick={() => handleFilter(f.name, f.value)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Resize */}
      <div className="panel-section">
        <h3 className="panel-title">RESIZE</h3>
        <div className="resize-inputs">
          <label>
            <span className="input-label">W</span>
            <input
              type="number"
              className="size-input"
              value={resizeW}
              onChange={(e) => {
                const w = parseInt(e.target.value) || 0;
                setResizeW(w);
                if (keepAspect && width > 0) setResizeH(Math.round((w / width) * height));
              }}
            />
          </label>
          <label>
            <span className="input-label">H</span>
            <input
              type="number"
              className="size-input"
              value={resizeH}
              onChange={(e) => {
                const h = parseInt(e.target.value) || 0;
                setResizeH(h);
                if (keepAspect && height > 0) setResizeW(Math.round((h / height) * width));
              }}
            />
          </label>
          <label className="aspect-toggle">
            <input type="checkbox" checked={keepAspect} onChange={(e) => setKeepAspect(e.target.checked)} />
            <span>Lock ratio</span>
          </label>
          <button className="apply-btn" onClick={handleResize}>Apply</button>
        </div>
      </div>
    </div>
  );
}

// --- Histogram Canvas ---

function HistogramDisplay({ data }: { data: HistogramData | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.02)";
    ctx.fillRect(0, 0, w, h);

    const maxVal = Math.max(...data.luminance.slice(1, 254));
    if (maxVal === 0) return;

    const drawChannel = (values: number[], color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * w;
        const barH = (values[i] / maxVal) * h;
        ctx.lineTo(x, h - barH);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    };

    drawChannel(data.r, "rgba(255,60,60,0.25)");
    drawChannel(data.g, "rgba(60,255,60,0.25)");
    drawChannel(data.b, "rgba(60,60,255,0.25)");
    drawChannel(data.luminance, "rgba(255,255,255,0.4)");
  }, [data]);

  return (
    <canvas ref={canvasRef} width={228} height={80} className="histogram-canvas" />
  );
}

// --- Filter Slider ---

function FilterSlider({
  filter,
  onApply,
}: {
  filter: FilterDef;
  onApply: (name: string, value: number) => void;
}) {
  const [value, setValue] = useState(filter.default);
  const isApplying = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = useCallback(
    (newValue: number) => {
      setValue(newValue);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        if (!isApplying.current) {
          isApplying.current = true;
          onApply(filter.name, newValue);
          setTimeout(() => {
            setValue(filter.default);
            isApplying.current = false;
          }, 100);
        }
      }, 300);
    },
    [filter.name, filter.default, onApply]
  );

  return (
    <div className="filter-slider">
      <div className="filter-header">
        <span className="filter-name">{filter.label}</span>
        <span className="filter-value">{value}</span>
      </div>
      <div className="filter-controls">
        <input
          type="range"
          min={filter.min}
          max={filter.max}
          step={filter.step}
          value={value}
          onChange={(e) => handleChange(parseFloat(e.target.value))}
          className="filter-range"
        />
        <button
          className="filter-apply-btn"
          onClick={() => { onApply(filter.name, value); setValue(filter.default); }}
          title="Apply filter"
        >
          ✓
        </button>
      </div>
    </div>
  );
}
