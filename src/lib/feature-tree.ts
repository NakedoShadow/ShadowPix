// Shadow Pix — SubFlow / DeepFlow Feature Tree
// 12 Features × 4 SubSkills (n-1) × 4 DeepSkills (n-2) = 252 nodes
// Architecture Quantique : profondeur > surface

export interface DeepSkill {
  id: string;
  label: string;
  icon: string;
  type: "preset" | "slider" | "action" | "toggle";
  command?: string;
  params?: Record<string, number | string | boolean>;
  controls?: { name: string; label: string; min: number; max: number; default: number; step: number }[];
}

export interface SubSkill {
  id: string;
  label: string;
  icon: string;
  type: "preset" | "slider" | "action" | "panel";
  command?: string;
  controls?: { name: string; label: string; min: number; max: number; default: number; step: number }[];
  deepSkills: DeepSkill[];
}

export interface Feature {
  id: string;
  label: string;
  icon: string;
  category: "history" | "color" | "tone" | "selection" | "creative" | "effects" | "enhance";
  subSkills: SubSkill[];
}

export const featureTree: Feature[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // 1. UNDO/REDO — History System
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "history",
    label: "History",
    icon: "↶",
    category: "history",
    subSkills: [
      {
        id: "history-timeline",
        label: "Timeline",
        icon: "🕐",
        type: "panel",
        deepSkills: [
          { id: "timeline-thumbnails", label: "Thumbnail Preview", icon: "🖼", type: "toggle", command: "toggle_thumbnails" },
          { id: "timeline-diff", label: "Diff Highlight", icon: "△", type: "toggle", command: "toggle_diff" },
          { id: "timeline-export-gif", label: "Export as GIF", icon: "📹", type: "action", command: "export_history_gif" },
          { id: "timeline-stats", label: "Edit Statistics", icon: "📊", type: "action", command: "history_stats" },
        ],
      },
      {
        id: "history-snapshots",
        label: "Snapshots",
        icon: "📌",
        type: "panel",
        deepSkills: [
          { id: "snap-save", label: "Save Named Snapshot", icon: "💾", type: "action", command: "save_snapshot" },
          { id: "snap-compare", label: "A/B Quick Compare", icon: "⇄", type: "toggle", command: "toggle_compare" },
          { id: "snap-gallery", label: "Snapshot Gallery", icon: "⊞", type: "panel" },
          { id: "snap-auto", label: "Auto-Snapshot (5 edits)", icon: "⏱", type: "toggle", command: "toggle_auto_snapshot" },
        ],
      },
      {
        id: "history-branch",
        label: "Branch History",
        icon: "⑂",
        type: "panel",
        deepSkills: [
          { id: "branch-fork", label: "Fork at Point", icon: "⑃", type: "action", command: "fork_history" },
          { id: "branch-merge", label: "Merge Branches", icon: "⊕", type: "action", command: "merge_branches" },
          { id: "branch-compare", label: "Branch Compare", icon: "⇔", type: "panel" },
          { id: "branch-tree", label: "Tree View", icon: "🌳", type: "panel" },
        ],
      },
      {
        id: "history-compare",
        label: "Before/After",
        icon: "◧",
        type: "panel",
        deepSkills: [
          { id: "compare-split", label: "Split View", icon: "▥", type: "toggle", command: "toggle_split_view" },
          { id: "compare-onion", label: "Onion Skin", icon: "◎", type: "slider", controls: [{ name: "opacity", label: "Opacity", min: 0, max: 100, default: 50, step: 1 }] },
          { id: "compare-toggle", label: "Flash Toggle", icon: "⚡", type: "toggle", command: "toggle_flash" },
          { id: "compare-zoom-sync", label: "Zoom Sync", icon: "🔗", type: "toggle", command: "toggle_zoom_sync" },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. HSL — Color Adjustment
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "hsl",
    label: "HSL Color",
    icon: "🎨",
    category: "color",
    subSkills: [
      {
        id: "hsl-selective",
        label: "Selective Color",
        icon: "🎯",
        type: "slider",
        command: "selective_color",
        controls: [
          { name: "target_hue", label: "Target Hue", min: 0, max: 360, default: 0, step: 1 },
          { name: "hue_range", label: "Range", min: 5, max: 90, default: 30, step: 1 },
          { name: "hue_shift", label: "Hue Shift", min: -180, max: 180, default: 0, step: 1 },
          { name: "sat_shift", label: "Sat Shift", min: -100, max: 100, default: 0, step: 1 },
        ],
        deepSkills: [
          { id: "sel-isolate", label: "Color Isolation", icon: "◉", type: "action", command: "color_isolate", params: { mode: "isolate" } },
          { id: "sel-swap", label: "Color Swap", icon: "⇄", type: "slider", controls: [{ name: "target", label: "From Hue", min: 0, max: 360, default: 0, step: 1 }, { name: "replacement", label: "To Hue", min: 0, max: 360, default: 180, step: 1 }] },
          { id: "sel-temp-range", label: "Range Temperature", icon: "🌡", type: "slider", controls: [{ name: "warmth", label: "Warmth", min: -100, max: 100, default: 0, step: 1 }] },
          { id: "sel-vibrance", label: "Smart Vibrance", icon: "💎", type: "slider", controls: [{ name: "amount", label: "Amount", min: -100, max: 100, default: 0, step: 1 }] },
        ],
      },
      {
        id: "hsl-curves",
        label: "Color Curves",
        icon: "〰",
        type: "panel",
        command: "apply_curves",
        deepSkills: [
          { id: "curves-rgb", label: "RGB Composite", icon: "⚪", type: "action", command: "apply_curves", params: { channel: "rgb" } },
          { id: "curves-red", label: "Red Channel", icon: "🔴", type: "action", command: "apply_curves", params: { channel: "red" } },
          { id: "curves-green", label: "Green Channel", icon: "🟢", type: "action", command: "apply_curves", params: { channel: "green" } },
          { id: "curves-blue", label: "Blue Channel", icon: "🔵", type: "action", command: "apply_curves", params: { channel: "blue" } },
        ],
      },
      {
        id: "hsl-harmony",
        label: "Color Harmony",
        icon: "⬡",
        type: "panel",
        deepSkills: [
          { id: "harm-complement", label: "Complementary", icon: "↔", type: "action", command: "color_harmony", params: { mode: "complement" } },
          { id: "harm-triadic", label: "Triadic", icon: "△", type: "action", command: "color_harmony", params: { mode: "triadic" } },
          { id: "harm-analogous", label: "Analogous", icon: "≈", type: "action", command: "color_harmony", params: { mode: "analogous" } },
          { id: "harm-split", label: "Split-Complement", icon: "⋈", type: "action", command: "color_harmony", params: { mode: "split" } },
        ],
      },
      {
        id: "hsl-grading",
        label: "3-Way Grading",
        icon: "◐",
        type: "slider",
        command: "split_toning",
        deepSkills: [
          { id: "grade-shadows", label: "Shadow Color", icon: "◑", type: "slider", command: "split_toning", controls: [{ name: "shadow_hue", label: "Hue", min: 0, max: 360, default: 220, step: 1 }, { name: "shadow_sat", label: "Saturation", min: 0, max: 100, default: 20, step: 1 }] },
          { id: "grade-midtones", label: "Midtone Color", icon: "◑", type: "slider", command: "split_toning", controls: [{ name: "mid_hue", label: "Hue", min: 0, max: 360, default: 40, step: 1 }, { name: "mid_sat", label: "Saturation", min: 0, max: 100, default: 10, step: 1 }] },
          { id: "grade-highlights", label: "Highlight Color", icon: "◑", type: "slider", command: "split_toning", controls: [{ name: "high_hue", label: "Hue", min: 0, max: 360, default: 40, step: 1 }, { name: "high_sat", label: "Saturation", min: 0, max: 100, default: 15, step: 1 }] },
          { id: "grade-balance", label: "Balance", icon: "⚖", type: "slider", controls: [{ name: "balance", label: "Shadow ← → Highlight", min: -100, max: 100, default: 0, step: 1 }] },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. HISTOGRAM + LEVELS — Tone Control
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "levels",
    label: "Levels & Tone",
    icon: "📊",
    category: "tone",
    subSkills: [
      {
        id: "levels-curves",
        label: "Curves Editor",
        icon: "〰",
        type: "panel",
        deepSkills: [
          { id: "curves-scurve", label: "S-Curve Contrast", icon: "∿", type: "preset", command: "apply_filter", params: { name: "contrast", value: 30 } },
          { id: "curves-fade", label: "Faded Blacks", icon: "◌", type: "preset", command: "apply_levels", params: { black_point: 0, white_point: 220, gamma: 1.2 } },
          { id: "curves-crush", label: "Crush Blacks", icon: "■", type: "preset", command: "apply_levels", params: { black_point: 30, white_point: 255, gamma: 0.9 } },
          { id: "curves-high-key", label: "High Key", icon: "☀", type: "preset", command: "apply_levels", params: { black_point: 40, white_point: 255, gamma: 1.5 } },
        ],
      },
      {
        id: "levels-channel-mixer",
        label: "Channel Mixer",
        icon: "⊞",
        type: "slider",
        command: "channel_mixer",
        controls: [
          { name: "rr", label: "R→R", min: -200, max: 200, default: 100, step: 1 },
          { name: "rg", label: "G→R", min: -200, max: 200, default: 0, step: 1 },
          { name: "rb", label: "B→R", min: -200, max: 200, default: 0, step: 1 },
        ],
        deepSkills: [
          { id: "mixer-bw-portrait", label: "BW Portrait", icon: "👤", type: "preset", command: "channel_mixer", params: { rr: 40, rg: 34, rb: 26, gr: 40, gg: 34, gb: 26, br: 40, bg: 34, bb: 26 } },
          { id: "mixer-bw-landscape", label: "BW Landscape", icon: "🏔", type: "preset", command: "channel_mixer", params: { rr: 20, rg: 70, rb: 10, gr: 20, gg: 70, gb: 10, br: 20, bg: 70, bb: 10 } },
          { id: "mixer-infrared", label: "Infrared", icon: "🔴", type: "preset", command: "channel_mixer", params: { rr: -40, rg: 200, rb: -40, gr: -40, gg: 200, gb: -40, br: -40, bg: 200, bb: -40 } },
          { id: "mixer-cross-process", label: "Cross Process", icon: "✕", type: "preset", command: "channel_mixer", params: { rr: 130, rg: 20, rb: -20, gr: -10, gg: 130, gb: 0, br: -20, bg: 0, bb: 140 } },
        ],
      },
      {
        id: "levels-tone-map",
        label: "Tone Mapping",
        icon: "◐",
        type: "slider",
        command: "apply_filter",
        deepSkills: [
          { id: "tone-hdr", label: "HDR Effect", icon: "☀", type: "slider", command: "detail_enhance", controls: [{ name: "strength", label: "Strength", min: 0, max: 100, default: 50, step: 1 }] },
          { id: "tone-shadow-recover", label: "Shadow Recovery", icon: "◑", type: "slider", command: "apply_filter", controls: [{ name: "value", label: "Amount", min: 0, max: 100, default: 50, step: 1 }] },
          { id: "tone-highlight-recover", label: "Highlight Recovery", icon: "◐", type: "slider", command: "apply_filter", controls: [{ name: "value", label: "Amount", min: 0, max: 100, default: 50, step: 1 }] },
          { id: "tone-clarity", label: "Clarity", icon: "◎", type: "slider", command: "detail_enhance", controls: [{ name: "strength", label: "Clarity", min: 0, max: 100, default: 30, step: 1 }] },
        ],
      },
      {
        id: "levels-clipping",
        label: "Clipping Warnings",
        icon: "⚠",
        type: "panel",
        deepSkills: [
          { id: "clip-highlights", label: "Blown Highlights", icon: "🔴", type: "toggle", command: "toggle_highlight_clip" },
          { id: "clip-shadows", label: "Crushed Shadows", icon: "🔵", type: "toggle", command: "toggle_shadow_clip" },
          { id: "clip-gamut", label: "Gamut Warning", icon: "⚡", type: "toggle", command: "toggle_gamut_warn" },
          { id: "clip-zones", label: "Zone System (I-X)", icon: "▤", type: "toggle", command: "toggle_zones" },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. TEMPERATURE + TINT — White Balance
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "temperature",
    label: "Temperature",
    icon: "🌡",
    category: "color",
    subSkills: [
      {
        id: "temp-presets",
        label: "WB Presets",
        icon: "☀",
        type: "panel",
        deepSkills: [
          { id: "wb-daylight", label: "Daylight (5500K)", icon: "☀", type: "preset", command: "apply_filter", params: { name: "temperature", value: 0 } },
          { id: "wb-cloudy", label: "Cloudy (6500K)", icon: "☁", type: "preset", command: "apply_filter", params: { name: "temperature", value: 15 } },
          { id: "wb-tungsten", label: "Tungsten (3200K)", icon: "💡", type: "preset", command: "apply_filter", params: { name: "temperature", value: -35 } },
          { id: "wb-fluorescent", label: "Fluorescent (4000K)", icon: "🔆", type: "preset", command: "apply_filter", params: { name: "temperature", value: -15 } },
        ],
      },
      {
        id: "temp-split-tone",
        label: "Split Toning",
        icon: "◑",
        type: "slider",
        command: "split_toning",
        deepSkills: [
          { id: "split-warm-cool", label: "Warm HL / Cool SH", icon: "🌅", type: "preset", command: "split_toning", params: { shadow_hue: 220, shadow_sat: 25, high_hue: 40, high_sat: 20 } },
          { id: "split-cool-warm", label: "Cool HL / Warm SH", icon: "🌊", type: "preset", command: "split_toning", params: { shadow_hue: 30, shadow_sat: 25, high_hue: 210, high_sat: 20 } },
          { id: "split-teal-orange", label: "Teal & Orange", icon: "🎬", type: "preset", command: "split_toning", params: { shadow_hue: 180, shadow_sat: 30, high_hue: 30, high_sat: 30 } },
          { id: "split-custom", label: "Custom Split", icon: "🎨", type: "slider", controls: [{ name: "shadow_hue", label: "Shadow Hue", min: 0, max: 360, default: 220, step: 1 }, { name: "high_hue", label: "Highlight Hue", min: 0, max: 360, default: 40, step: 1 }] },
        ],
      },
      {
        id: "temp-film",
        label: "Film Emulation",
        icon: "🎞",
        type: "panel",
        deepSkills: [
          { id: "film-portra", label: "Kodak Portra", icon: "📷", type: "action", command: "film_emulation", params: { preset: "portra" } },
          { id: "film-velvia", label: "Fuji Velvia", icon: "📷", type: "action", command: "film_emulation", params: { preset: "velvia" } },
          { id: "film-hp5", label: "Ilford HP5 (BW)", icon: "📷", type: "action", command: "film_emulation", params: { preset: "hp5" } },
          { id: "film-polaroid", label: "Polaroid", icon: "📷", type: "action", command: "film_emulation", params: { preset: "polaroid" } },
        ],
      },
      {
        id: "temp-cast-remove",
        label: "Cast Removal",
        icon: "🧹",
        type: "panel",
        deepSkills: [
          { id: "cast-auto", label: "Auto Remove", icon: "✦", type: "action", command: "auto_white_balance" },
          { id: "cast-neutral", label: "Pick Neutral Point", icon: "◎", type: "action", command: "pick_neutral" },
          { id: "cast-intensity", label: "Cast Intensity", icon: "⊙", type: "slider", controls: [{ name: "amount", label: "Amount", min: 0, max: 100, default: 50, step: 1 }] },
          { id: "cast-per-channel", label: "Per-Channel Fix", icon: "≡", type: "slider", controls: [{ name: "red_shift", label: "Red", min: -50, max: 50, default: 0, step: 1 }, { name: "green_shift", label: "Green", min: -50, max: 50, default: 0, step: 1 }, { name: "blue_shift", label: "Blue", min: -50, max: 50, default: 0, step: 1 }] },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. SELECTION COPY/PASTE
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "selection",
    label: "Selection",
    icon: "⊹",
    category: "selection",
    subSkills: [
      {
        id: "sel-feather",
        label: "Feathered Edge",
        icon: "◌",
        type: "slider",
        controls: [{ name: "radius", label: "Feather Radius", min: 0, max: 50, default: 5, step: 1 }],
        deepSkills: [
          { id: "feather-preview", label: "Feather Preview", icon: "👁", type: "toggle", command: "toggle_feather_preview" },
          { id: "feather-antialias", label: "Anti-Alias Edge", icon: "〜", type: "toggle" },
          { id: "feather-contract", label: "Contract Selection", icon: "⊖", type: "slider", controls: [{ name: "px", label: "Pixels", min: 1, max: 50, default: 5, step: 1 }] },
          { id: "feather-expand", label: "Expand Selection", icon: "⊕", type: "slider", controls: [{ name: "px", label: "Pixels", min: 1, max: 50, default: 5, step: 1 }] },
        ],
      },
      {
        id: "sel-magic-wand",
        label: "Magic Wand",
        icon: "✦",
        type: "slider",
        command: "magic_wand",
        controls: [{ name: "tolerance", label: "Tolerance", min: 0, max: 255, default: 32, step: 1 }],
        deepSkills: [
          { id: "wand-contiguous", label: "Contiguous", icon: "◉", type: "toggle" },
          { id: "wand-global", label: "Select All Similar", icon: "⊙", type: "toggle" },
          { id: "wand-add", label: "Add to Selection", icon: "＋", type: "toggle" },
          { id: "wand-subtract", label: "Subtract from Selection", icon: "−", type: "toggle" },
        ],
      },
      {
        id: "sel-transform",
        label: "Selection Transform",
        icon: "⟲",
        type: "panel",
        deepSkills: [
          { id: "seltf-scale", label: "Scale Content", icon: "⤡", type: "slider", controls: [{ name: "scale", label: "Scale %", min: 10, max: 400, default: 100, step: 1 }] },
          { id: "seltf-rotate", label: "Rotate Content", icon: "↻", type: "slider", controls: [{ name: "degrees", label: "Degrees", min: -180, max: 180, default: 0, step: 1 }] },
          { id: "seltf-flip-h", label: "Flip Selection H", icon: "⇔", type: "action" },
          { id: "seltf-flip-v", label: "Flip Selection V", icon: "⇕", type: "action" },
        ],
      },
      {
        id: "sel-clone-stamp",
        label: "Clone Stamp",
        icon: "⎙",
        type: "slider",
        command: "clone_stamp",
        controls: [
          { name: "radius", label: "Brush Size", min: 1, max: 100, default: 20, step: 1 },
          { name: "opacity", label: "Opacity", min: 1, max: 100, default: 100, step: 1 },
        ],
        deepSkills: [
          { id: "clone-source", label: "Set Source Point", icon: "◎", type: "action" },
          { id: "clone-aligned", label: "Aligned Mode", icon: "🔗", type: "toggle" },
          { id: "clone-fixed", label: "Fixed Source", icon: "📌", type: "toggle" },
          { id: "clone-opacity", label: "Blend Opacity", icon: "◐", type: "slider", controls: [{ name: "opacity", label: "Opacity", min: 1, max: 100, default: 100, step: 1 }] },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. DRAWING TOOLS
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "drawing",
    label: "Drawing",
    icon: "✎",
    category: "creative",
    subSkills: [
      {
        id: "draw-brush",
        label: "Brush Engine",
        icon: "🖌",
        type: "slider",
        controls: [
          { name: "opacity", label: "Opacity", min: 1, max: 100, default: 100, step: 1 },
          { name: "flow", label: "Flow", min: 1, max: 100, default: 100, step: 1 },
          { name: "hardness", label: "Hardness", min: 0, max: 100, default: 100, step: 1 },
        ],
        deepSkills: [
          { id: "brush-opacity", label: "Opacity Dynamics", icon: "◐", type: "slider", controls: [{ name: "opacity", label: "Opacity", min: 1, max: 100, default: 100, step: 1 }] },
          { id: "brush-flow", label: "Flow Dynamics", icon: "〜", type: "slider", controls: [{ name: "flow", label: "Flow", min: 1, max: 100, default: 100, step: 1 }] },
          { id: "brush-hardness", label: "Hardness Control", icon: "◉", type: "slider", controls: [{ name: "hardness", label: "Hardness", min: 0, max: 100, default: 100, step: 1 }] },
          { id: "brush-spacing", label: "Spacing Control", icon: "···", type: "slider", controls: [{ name: "spacing", label: "Spacing %", min: 1, max: 200, default: 25, step: 1 }] },
        ],
      },
      {
        id: "draw-shapes",
        label: "Shape Library",
        icon: "⬠",
        type: "panel",
        deepSkills: [
          { id: "shape-arrow", label: "Arrow", icon: "→", type: "action", params: { shape: "arrow" } },
          { id: "shape-star", label: "Star", icon: "★", type: "slider", controls: [{ name: "points", label: "Points", min: 3, max: 12, default: 5, step: 1 }] },
          { id: "shape-polygon", label: "Polygon", icon: "⬡", type: "slider", controls: [{ name: "sides", label: "Sides", min: 3, max: 12, default: 6, step: 1 }] },
          { id: "shape-rounded-rect", label: "Rounded Rect", icon: "▢", type: "slider", controls: [{ name: "radius", label: "Corner Radius", min: 0, max: 50, default: 10, step: 1 }] },
        ],
      },
      {
        id: "draw-gradient",
        label: "Gradient Fill",
        icon: "▰",
        type: "panel",
        deepSkills: [
          { id: "grad-linear", label: "Linear", icon: "▤", type: "action", command: "gradient_fill", params: { mode: "linear" } },
          { id: "grad-radial", label: "Radial", icon: "◎", type: "action", command: "gradient_fill", params: { mode: "radial" } },
          { id: "grad-angle", label: "Angle", icon: "↻", type: "action", command: "gradient_fill", params: { mode: "angle" } },
          { id: "grad-diamond", label: "Diamond", icon: "◇", type: "action", command: "gradient_fill", params: { mode: "diamond" } },
        ],
      },
      {
        id: "draw-pattern",
        label: "Pattern Fill",
        icon: "▦",
        type: "panel",
        deepSkills: [
          { id: "pat-stripes", label: "Stripes", icon: "▥", type: "action", command: "pattern_fill", params: { pattern: "stripes" } },
          { id: "pat-dots", label: "Polka Dots", icon: "⠿", type: "action", command: "pattern_fill", params: { pattern: "dots" } },
          { id: "pat-checker", label: "Checkerboard", icon: "▧", type: "action", command: "pattern_fill", params: { pattern: "checker" } },
          { id: "pat-noise", label: "Noise Texture", icon: "▨", type: "action", command: "pattern_fill", params: { pattern: "noise" } },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. TEXT OVERLAY
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "text",
    label: "Text",
    icon: "T",
    category: "creative",
    subSkills: [
      {
        id: "text-style",
        label: "Text Styling",
        icon: "𝐁",
        type: "panel",
        deepSkills: [
          { id: "style-bold-italic", label: "Bold / Italic", icon: "𝑩", type: "toggle" },
          { id: "style-shadow", label: "Drop Shadow", icon: "◫", type: "slider", controls: [{ name: "offset", label: "Offset", min: 0, max: 20, default: 3, step: 1 }, { name: "blur", label: "Blur", min: 0, max: 20, default: 5, step: 1 }] },
          { id: "style-outline", label: "Text Outline", icon: "◻", type: "slider", controls: [{ name: "width", label: "Width", min: 1, max: 10, default: 2, step: 1 }] },
          { id: "style-gradient", label: "Gradient Text", icon: "▰", type: "toggle" },
        ],
      },
      {
        id: "text-path",
        label: "Text on Path",
        icon: "⤸",
        type: "panel",
        deepSkills: [
          { id: "path-circle", label: "Circular", icon: "◯", type: "slider", controls: [{ name: "radius", label: "Radius", min: 30, max: 500, default: 150, step: 1 }] },
          { id: "path-wave", label: "Wave", icon: "〜", type: "slider", controls: [{ name: "amplitude", label: "Amplitude", min: 5, max: 50, default: 20, step: 1 }, { name: "frequency", label: "Frequency", min: 1, max: 10, default: 3, step: 1 }] },
          { id: "path-arc", label: "Arc", icon: "⌒", type: "slider", controls: [{ name: "bend", label: "Bend", min: -180, max: 180, default: 45, step: 1 }] },
          { id: "path-diagonal", label: "Diagonal", icon: "╱", type: "slider", controls: [{ name: "angle", label: "Angle", min: -90, max: 90, default: -30, step: 1 }] },
        ],
      },
      {
        id: "text-watermark",
        label: "Watermark",
        icon: "©",
        type: "panel",
        deepSkills: [
          { id: "wm-tiled", label: "Tiled Watermark", icon: "▦", type: "slider", controls: [{ name: "spacing", label: "Spacing", min: 50, max: 300, default: 150, step: 10 }] },
          { id: "wm-diagonal", label: "Diagonal Watermark", icon: "╱", type: "slider", controls: [{ name: "angle", label: "Angle", min: -60, max: -15, default: -30, step: 1 }] },
          { id: "wm-center", label: "Center Watermark", icon: "◎", type: "action" },
          { id: "wm-opacity", label: "Watermark Opacity", icon: "◐", type: "slider", controls: [{ name: "opacity", label: "Opacity", min: 5, max: 80, default: 30, step: 1 }] },
        ],
      },
      {
        id: "text-captions",
        label: "Caption Templates",
        icon: "📱",
        type: "panel",
        deepSkills: [
          { id: "cap-insta", label: "Instagram Story", icon: "📷", type: "preset", params: { template: "instagram" } },
          { id: "cap-youtube", label: "YouTube Thumbnail", icon: "▶", type: "preset", params: { template: "youtube" } },
          { id: "cap-meme", label: "Meme Top/Bottom", icon: "😂", type: "preset", params: { template: "meme" } },
          { id: "cap-quote", label: "Quote Card", icon: "❝", type: "preset", params: { template: "quote" } },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 8. COLOR PICKER / EYEDROPPER
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "eyedropper",
    label: "Color Picker",
    icon: "◉",
    category: "color",
    subSkills: [
      {
        id: "pick-palette",
        label: "Palette Generator",
        icon: "🎨",
        type: "panel",
        deepSkills: [
          { id: "pal-dominant", label: "Dominant Colors (5)", icon: "◉", type: "action", command: "extract_palette", params: { count: 5 } },
          { id: "pal-complement", label: "Complementary Palette", icon: "↔", type: "action" },
          { id: "pal-mono", label: "Monochromatic", icon: "◐", type: "action" },
          { id: "pal-export", label: "Export (CSS/JSON)", icon: "📋", type: "action" },
        ],
      },
      {
        id: "pick-history",
        label: "Color History",
        icon: "🕐",
        type: "panel",
        deepSkills: [
          { id: "hist-recent", label: "Recent Colors (20)", icon: "⧖", type: "panel" },
          { id: "hist-favorites", label: "Favorite Colors", icon: "★", type: "panel" },
          { id: "hist-groups", label: "Color Groups", icon: "⊞", type: "panel" },
          { id: "hist-import", label: "Import Palette", icon: "📥", type: "action" },
        ],
      },
      {
        id: "pick-harmony",
        label: "Color Harmony",
        icon: "⬡",
        type: "panel",
        deepSkills: [
          { id: "pharm-complement", label: "Complementary", icon: "↔", type: "panel" },
          { id: "pharm-triadic", label: "Triadic", icon: "△", type: "panel" },
          { id: "pharm-analogous", label: "Analogous", icon: "≈", type: "panel" },
          { id: "pharm-tetradic", label: "Tetradic", icon: "◇", type: "panel" },
        ],
      },
      {
        id: "pick-info",
        label: "Color Info",
        icon: "ℹ",
        type: "panel",
        deepSkills: [
          { id: "info-rgb", label: "RGB Values", icon: "🔴", type: "panel" },
          { id: "info-hsl", label: "HSL Values", icon: "🎨", type: "panel" },
          { id: "info-cmyk", label: "CMYK Values", icon: "🖨", type: "panel" },
          { id: "info-hex", label: "HEX + Copy", icon: "#", type: "action" },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 9. SELECTIVE BLUR — Censoring & Effects
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "blur",
    label: "Blur Effects",
    icon: "◌",
    category: "effects",
    subSkills: [
      {
        id: "blur-pixelate",
        label: "Pixelate (Mosaic)",
        icon: "▦",
        type: "slider",
        command: "pixelate_region",
        controls: [{ name: "block_size", label: "Block Size", min: 2, max: 50, default: 10, step: 1 }],
        deepSkills: [
          { id: "pix-square", label: "Square Blocks", icon: "▪", type: "preset", params: { shape: "square" } },
          { id: "pix-circle", label: "Circular Blocks", icon: "●", type: "preset", params: { shape: "circle" } },
          { id: "pix-hex", label: "Hexagonal", icon: "⬡", type: "preset", params: { shape: "hex" } },
          { id: "pix-triangle", label: "Triangular", icon: "▲", type: "preset", params: { shape: "triangle" } },
        ],
      },
      {
        id: "blur-tilt-shift",
        label: "Tilt-Shift",
        icon: "⋯",
        type: "slider",
        command: "tilt_shift",
        controls: [
          { name: "focus_pos", label: "Focus Position", min: 0, max: 100, default: 50, step: 1 },
          { name: "focus_width", label: "Focus Width", min: 5, max: 80, default: 30, step: 1 },
          { name: "blur_amount", label: "Blur Amount", min: 1, max: 20, default: 8, step: 1 },
        ],
        deepSkills: [
          { id: "tilt-horizontal", label: "Horizontal", icon: "━", type: "preset", params: { direction: "horizontal" } },
          { id: "tilt-vertical", label: "Vertical", icon: "┃", type: "preset", params: { direction: "vertical" } },
          { id: "tilt-circular", label: "Circular (Iris)", icon: "◎", type: "preset", params: { direction: "circular" } },
          { id: "tilt-gradient", label: "Gradient Mask", icon: "▤", type: "preset", params: { direction: "gradient" } },
        ],
      },
      {
        id: "blur-radial",
        label: "Radial Blur",
        icon: "◎",
        type: "slider",
        command: "radial_blur",
        controls: [
          { name: "amount", label: "Amount", min: 1, max: 50, default: 10, step: 1 },
        ],
        deepSkills: [
          { id: "radial-zoom", label: "Zoom Blur", icon: "⊕", type: "preset", params: { mode: "zoom" } },
          { id: "radial-spin", label: "Spin Blur", icon: "↻", type: "preset", params: { mode: "spin" } },
          { id: "radial-center", label: "Center Point", icon: "◎", type: "action" },
          { id: "radial-gradient", label: "Intensity Gradient", icon: "▰", type: "slider", controls: [{ name: "falloff", label: "Falloff", min: 0, max: 100, default: 50, step: 1 }] },
        ],
      },
      {
        id: "blur-motion",
        label: "Motion Blur",
        icon: "➤",
        type: "slider",
        command: "motion_blur",
        controls: [
          { name: "angle", label: "Angle", min: 0, max: 360, default: 0, step: 1 },
          { name: "distance", label: "Distance", min: 1, max: 50, default: 10, step: 1 },
        ],
        deepSkills: [
          { id: "motion-h", label: "Horizontal", icon: "→", type: "preset", command: "motion_blur", params: { angle: 0 } },
          { id: "motion-v", label: "Vertical", icon: "↓", type: "preset", command: "motion_blur", params: { angle: 90 } },
          { id: "motion-diag", label: "Diagonal", icon: "↘", type: "preset", command: "motion_blur", params: { angle: 45 } },
          { id: "motion-custom", label: "Custom Angle", icon: "↻", type: "slider", controls: [{ name: "angle", label: "Angle", min: 0, max: 360, default: 0, step: 1 }] },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 10. VIGNETTE — Edge Effects
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "vignette",
    label: "Vignette",
    icon: "◐",
    category: "effects",
    subSkills: [
      {
        id: "vig-shape",
        label: "Custom Shape",
        icon: "◯",
        type: "panel",
        deepSkills: [
          { id: "vigsh-ellipse", label: "Elliptical", icon: "◯", type: "preset", command: "apply_filter", params: { name: "vignette", value: 60 } },
          { id: "vigsh-rect", label: "Rectangular", icon: "▭", type: "preset", command: "color_vignette", params: { shape: "rect" } },
          { id: "vigsh-diamond", label: "Diamond", icon: "◇", type: "preset", command: "color_vignette", params: { shape: "diamond" } },
          { id: "vigsh-custom", label: "Roundness Control", icon: "⊙", type: "slider", controls: [{ name: "roundness", label: "Roundness", min: 0, max: 100, default: 100, step: 1 }] },
        ],
      },
      {
        id: "vig-color",
        label: "Color Vignette",
        icon: "🎨",
        type: "panel",
        deepSkills: [
          { id: "vigcol-black", label: "Classic Black", icon: "⬛", type: "preset", command: "color_vignette", params: { color: "#000000" } },
          { id: "vigcol-white", label: "Dreamy White", icon: "⬜", type: "preset", command: "color_vignette", params: { color: "#FFFFFF" } },
          { id: "vigcol-custom", label: "Custom Color", icon: "🎨", type: "action" },
          { id: "vigcol-gradient", label: "Two-Color Gradient", icon: "▰", type: "panel" },
        ],
      },
      {
        id: "vig-inner",
        label: "Inner Glow",
        icon: "☀",
        type: "panel",
        deepSkills: [
          { id: "inner-darken", label: "Center Darken", icon: "◑", type: "slider", controls: [{ name: "amount", label: "Amount", min: 0, max: 100, default: 50, step: 1 }] },
          { id: "inner-lighten", label: "Center Lighten", icon: "☀", type: "slider", controls: [{ name: "amount", label: "Amount", min: 0, max: 100, default: 50, step: 1 }] },
          { id: "inner-spotlight", label: "Spotlight", icon: "💡", type: "slider", controls: [{ name: "size", label: "Size", min: 10, max: 80, default: 40, step: 1 }, { name: "intensity", label: "Intensity", min: 0, max: 100, default: 60, step: 1 }] },
          { id: "inner-radial", label: "Radial Overlay", icon: "◎", type: "action" },
        ],
      },
      {
        id: "vig-lens",
        label: "Lens Effects",
        icon: "🔍",
        type: "panel",
        deepSkills: [
          { id: "lens-barrel", label: "Barrel Distortion", icon: ")(", type: "slider", command: "lens_distortion", controls: [{ name: "amount", label: "Amount", min: -100, max: 0, default: -30, step: 1 }] },
          { id: "lens-pincushion", label: "Pincushion", icon: ")(", type: "slider", command: "lens_distortion", controls: [{ name: "amount", label: "Amount", min: 0, max: 100, default: 30, step: 1 }] },
          { id: "lens-chromatic", label: "Chromatic Aberration", icon: "🌈", type: "slider", command: "chromatic_aberration", controls: [{ name: "amount", label: "Amount", min: 0, max: 20, default: 3, step: 1 }] },
          { id: "lens-leak", label: "Light Leak", icon: "☀", type: "slider", command: "light_leak", controls: [{ name: "intensity", label: "Intensity", min: 0, max: 100, default: 40, step: 1 }] },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 11. NOISE REDUCTION
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "noise",
    label: "Noise & Detail",
    icon: "▤",
    category: "enhance",
    subSkills: [
      {
        id: "noise-selective",
        label: "Selective Denoise",
        icon: "◌",
        type: "slider",
        deepSkills: [
          { id: "dn-luminance", label: "Luminance Only", icon: "◐", type: "slider", command: "apply_filter", controls: [{ name: "value", label: "Amount", min: 1, max: 3, default: 1, step: 1 }], params: { name: "denoise" } },
          { id: "dn-chroma", label: "Chroma Only", icon: "🎨", type: "slider", command: "selective_denoise", controls: [{ name: "chroma", label: "Amount", min: 1, max: 5, default: 2, step: 1 }] },
          { id: "dn-edge-aware", label: "Edge-Aware", icon: "◎", type: "slider", controls: [{ name: "strength", label: "Strength", min: 1, max: 5, default: 2, step: 1 }, { name: "edge_threshold", label: "Edge Threshold", min: 5, max: 50, default: 20, step: 1 }] },
          { id: "dn-region", label: "Region Denoise", icon: "⊹", type: "action", command: "blur_region" },
        ],
      },
      {
        id: "noise-grain",
        label: "Add Grain",
        icon: "▪",
        type: "slider",
        command: "add_grain",
        controls: [{ name: "amount", label: "Amount", min: 1, max: 100, default: 20, step: 1 }],
        deepSkills: [
          { id: "grain-fine", label: "Fine (ISO 100)", icon: "·", type: "preset", command: "add_grain", params: { amount: 8, size: 1 } },
          { id: "grain-medium", label: "Medium (ISO 400)", icon: "∴", type: "preset", command: "add_grain", params: { amount: 25, size: 1 } },
          { id: "grain-heavy", label: "Heavy (ISO 1600)", icon: "⠿", type: "preset", command: "add_grain", params: { amount: 60, size: 2 } },
          { id: "grain-color", label: "Color Grain", icon: "🌈", type: "preset", command: "add_grain", params: { amount: 30, color: true } },
        ],
      },
      {
        id: "noise-texture",
        label: "Texture Overlay",
        icon: "▨",
        type: "panel",
        command: "texture_overlay",
        deepSkills: [
          { id: "tex-paper", label: "Paper", icon: "📄", type: "action", command: "texture_overlay", params: { texture: "paper" } },
          { id: "tex-canvas", label: "Canvas", icon: "🎨", type: "action", command: "texture_overlay", params: { texture: "canvas" } },
          { id: "tex-film-dust", label: "Film Dust", icon: "✦", type: "action", command: "texture_overlay", params: { texture: "dust" } },
          { id: "tex-grunge", label: "Grunge", icon: "▨", type: "action", command: "texture_overlay", params: { texture: "grunge" } },
        ],
      },
      {
        id: "noise-detail",
        label: "Detail Enhance",
        icon: "◎",
        type: "slider",
        command: "detail_enhance",
        controls: [{ name: "strength", label: "Strength", min: 0, max: 100, default: 30, step: 1 }],
        deepSkills: [
          { id: "detail-clarity", label: "Local Contrast", icon: "◐", type: "slider", command: "detail_enhance", controls: [{ name: "strength", label: "Clarity", min: 0, max: 100, default: 40, step: 1 }] },
          { id: "detail-structure", label: "Structure", icon: "▤", type: "slider", command: "apply_filter", controls: [{ name: "value", label: "Amount", min: 0.1, max: 5, default: 1.5, step: 0.1 }], params: { name: "sharpen" } },
          { id: "detail-micro", label: "Microcontrast", icon: "⊙", type: "slider", command: "detail_enhance", controls: [{ name: "strength", label: "Amount", min: 0, max: 50, default: 15, step: 1 }] },
          { id: "detail-edge", label: "Edge Enhancement", icon: "◻", type: "slider", command: "apply_filter", controls: [{ name: "value", label: "Amount", min: 0.1, max: 3, default: 0.5, step: 0.1 }], params: { name: "sharpen" } },
        ],
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 12. AUTO-ENHANCE — One-Click Intelligence
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: "auto",
    label: "Auto-Enhance",
    icon: "✦",
    category: "enhance",
    subSkills: [
      {
        id: "auto-wb",
        label: "Auto White Balance",
        icon: "☀",
        type: "panel",
        command: "auto_white_balance",
        deepSkills: [
          { id: "awb-gray-world", label: "Gray World", icon: "⊙", type: "action", command: "auto_white_balance", params: { method: "gray_world" } },
          { id: "awb-retinex", label: "Retinex", icon: "◎", type: "action", command: "auto_white_balance", params: { method: "retinex" } },
          { id: "awb-highlight", label: "Highlight White", icon: "☀", type: "action", command: "auto_white_balance", params: { method: "highlight" } },
          { id: "awb-warm-bias", label: "Warm Preference", icon: "🌅", type: "action", command: "auto_white_balance", params: { method: "warm" } },
        ],
      },
      {
        id: "auto-sharpen",
        label: "Auto Sharpen",
        icon: "◎",
        type: "panel",
        deepSkills: [
          { id: "asharp-portrait", label: "Portrait (Subtle)", icon: "👤", type: "preset", command: "apply_filter", params: { name: "sharpen", value: 0.5 } },
          { id: "asharp-landscape", label: "Landscape (Medium)", icon: "🏔", type: "preset", command: "apply_filter", params: { name: "sharpen", value: 1.5 } },
          { id: "asharp-archi", label: "Architecture (Strong)", icon: "🏛", type: "preset", command: "apply_filter", params: { name: "sharpen", value: 3.0 } },
          { id: "asharp-document", label: "Document (Maximum)", icon: "📄", type: "preset", command: "apply_filter", params: { name: "sharpen", value: 5.0 } },
        ],
      },
      {
        id: "auto-crop",
        label: "Auto Crop",
        icon: "⬒",
        type: "panel",
        deepSkills: [
          { id: "acrop-thirds", label: "Rule of Thirds", icon: "▤", type: "action", command: "auto_crop", params: { rule: "thirds" } },
          { id: "acrop-golden", label: "Golden Ratio", icon: "φ", type: "action", command: "auto_crop", params: { rule: "golden" } },
          { id: "acrop-center", label: "Center Subject", icon: "◎", type: "action", command: "auto_crop", params: { rule: "center" } },
          { id: "acrop-horizon", label: "Horizon Straighten", icon: "━", type: "action", command: "auto_crop", params: { rule: "horizon" } },
        ],
      },
      {
        id: "auto-presets",
        label: "One-Click Presets",
        icon: "⚡",
        type: "panel",
        deepSkills: [
          { id: "preset-portrait", label: "Portrait", icon: "👤", type: "action", command: "one_click_preset", params: { preset: "portrait" } },
          { id: "preset-landscape", label: "Landscape Vivid", icon: "🏔", type: "action", command: "one_click_preset", params: { preset: "landscape" } },
          { id: "preset-night", label: "Night Scene", icon: "🌙", type: "action", command: "one_click_preset", params: { preset: "night" } },
          { id: "preset-food", label: "Food Photography", icon: "🍽", type: "action", command: "one_click_preset", params: { preset: "food" } },
        ],
      },
    ],
  },
];

// Helper: count total nodes
export function countNodes(): { features: number; subSkills: number; deepSkills: number; total: number } {
  let subSkills = 0;
  let deepSkills = 0;
  for (const f of featureTree) {
    subSkills += f.subSkills.length;
    for (const s of f.subSkills) {
      deepSkills += s.deepSkills.length;
    }
  }
  return {
    features: featureTree.length,
    subSkills,
    deepSkills,
    total: featureTree.length + subSkills + deepSkills,
  };
}

// Helper: get feature by id
export function getFeature(id: string): Feature | undefined {
  return featureTree.find((f) => f.id === id);
}

// Helper: flatten all nodes for search
export function searchTree(query: string): (Feature | SubSkill | DeepSkill)[] {
  const q = query.toLowerCase();
  const results: (Feature | SubSkill | DeepSkill)[] = [];
  for (const f of featureTree) {
    if (f.label.toLowerCase().includes(q)) results.push(f);
    for (const s of f.subSkills) {
      if (s.label.toLowerCase().includes(q)) results.push(s);
      for (const d of s.deepSkills) {
        if (d.label.toLowerCase().includes(q)) results.push(d);
      }
    }
  }
  return results;
}
