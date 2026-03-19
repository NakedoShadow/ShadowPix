import { invoke } from "@tauri-apps/api/core";

export interface ImageResult {
  ok: boolean;
  data_url: string | null;
  width: number | null;
  height: number | null;
  error: string | null;
}

export interface ImageInfo {
  width: number;
  height: number;
  format: string;
  path: string;
  size_bytes: number;
}

export interface HistogramData {
  r: number[];
  g: number[];
  b: number[];
  luminance: number[];
}

export interface ColorInfo {
  r: number;
  g: number;
  b: number;
  a: number;
  hex: string;
}

export interface UndoRedoState {
  can_undo: boolean;
  can_redo: boolean;
}

// --- File I/O ---

export async function openImage(path: string): Promise<ImageResult> {
  return invoke("open_image", { path });
}

export async function saveImage(path: string): Promise<ImageResult> {
  return invoke("save_image", { path });
}

export async function getImageInfo(): Promise<ImageInfo | null> {
  return invoke("get_image_info");
}

// --- Undo / Redo ---

export async function undoImage(): Promise<ImageResult> {
  return invoke("undo_image");
}

export async function redoImage(): Promise<ImageResult> {
  return invoke("redo_image");
}

export async function getUndoState(): Promise<UndoRedoState> {
  return invoke("get_undo_state");
}

// --- Filters ---

export async function applyFilter(
  name: string,
  value: number
): Promise<ImageResult> {
  return invoke("apply_filter", { params: { name, value } });
}

// --- Transform ---

export async function cropImage(
  x: number,
  y: number,
  width: number,
  height: number
): Promise<ImageResult> {
  return invoke("crop_image", { params: { x, y, width, height } });
}

export async function resizeImage(
  width: number,
  height: number,
  keepAspect: boolean
): Promise<ImageResult> {
  return invoke("resize_image", {
    params: { width, height, keep_aspect: keepAspect },
  });
}

export async function rotateImage(degrees: number): Promise<ImageResult> {
  return invoke("rotate_image", { degrees });
}

export async function flipImage(horizontal: boolean): Promise<ImageResult> {
  return invoke("flip_image", { horizontal });
}

// --- Histogram + Levels ---

export async function getHistogram(): Promise<HistogramData | null> {
  return invoke("get_histogram");
}

export async function applyLevels(
  blackPoint: number,
  whitePoint: number,
  gamma: number
): Promise<ImageResult> {
  return invoke("apply_levels", {
    params: { black_point: blackPoint, white_point: whitePoint, gamma },
  });
}

export async function autoEnhance(): Promise<ImageResult> {
  return invoke("auto_enhance");
}

// --- Color Picker ---

export async function pickColor(
  x: number,
  y: number
): Promise<ColorInfo | null> {
  return invoke("pick_color", { x, y });
}

// --- Copy / Paste ---

export async function copyRegion(
  x: number,
  y: number,
  width: number,
  height: number
): Promise<ImageResult> {
  return invoke("copy_region", { params: { x, y, width, height } });
}

export async function pasteRegion(
  x: number,
  y: number
): Promise<ImageResult> {
  return invoke("paste_region", { x, y });
}

// --- Selective Blur ---

export async function blurRegion(
  x: number,
  y: number,
  width: number,
  height: number,
  sigma: number
): Promise<ImageResult> {
  return invoke("blur_region", { x, y, width, height, sigma });
}

// --- Stamp Canvas (for drawing/text commit) ---

export async function stampCanvas(dataUrl: string): Promise<ImageResult> {
  return invoke("stamp_canvas", { dataUrl: dataUrl });
}

// --- Deep Engine (SubFlow/DeepFlow commands) ---

export async function selectiveColor(
  targetHue: number, hueRange: number, hueShift: number, satShift: number
): Promise<ImageResult> {
  return invoke("selective_color", {
    params: { target_hue: targetHue, hue_range: hueRange, hue_shift: hueShift, sat_shift: satShift },
  });
}

export async function splitToning(
  shadowHue: number, shadowSat: number, highHue: number, highSat: number
): Promise<ImageResult> {
  return invoke("split_toning", {
    params: { shadow_hue: shadowHue, shadow_sat: shadowSat, high_hue: highHue, high_sat: highSat },
  });
}

export async function channelMixer(
  rr: number, rg: number, rb: number,
  gr: number, gg: number, gb: number,
  br: number, bg: number, bb: number
): Promise<ImageResult> {
  return invoke("channel_mixer", { params: { rr, rg, rb, gr, gg, gb, br, bg, bb } });
}

export async function addGrain(amount: number, color: boolean): Promise<ImageResult> {
  return invoke("add_grain", { params: { amount, color } });
}

export async function detailEnhance(strength: number): Promise<ImageResult> {
  return invoke("detail_enhance", { params: { strength } });
}

export async function pixelateRegion(
  x: number, y: number, width: number, height: number, blockSize: number
): Promise<ImageResult> {
  return invoke("pixelate_region", {
    params: { x, y, width, height, block_size: blockSize },
  });
}

export async function motionBlur(angle: number, distance: number): Promise<ImageResult> {
  return invoke("motion_blur", { params: { angle, distance } });
}

export async function chromaticAberration(amount: number): Promise<ImageResult> {
  return invoke("chromatic_aberration", { params: { amount } });
}

export async function colorVignette(
  intensity: number, colorR: number, colorG: number, colorB: number
): Promise<ImageResult> {
  return invoke("color_vignette", {
    params: { intensity, color_r: colorR, color_g: colorG, color_b: colorB },
  });
}

export async function filmEmulation(preset: string): Promise<ImageResult> {
  return invoke("film_emulation", { params: { preset } });
}

export async function autoWhiteBalance(): Promise<ImageResult> {
  return invoke("auto_white_balance");
}
