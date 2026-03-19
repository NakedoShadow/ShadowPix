use base64::{engine::general_purpose::STANDARD, Engine as _};
use image::{
    imageops, DynamicImage, GenericImageView, ImageBuffer, ImageFormat, Rgba,
};
use serde::{Deserialize, Serialize};
use std::io::Cursor;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::State;

// ---------------------------------------------------------------------------
// State — holds the current working image + undo/redo + clipboard
// ---------------------------------------------------------------------------

pub struct ImageState {
    pub current: Mutex<Option<DynamicImage>>,
    pub path: Mutex<Option<PathBuf>>,
    pub history: Mutex<Vec<DynamicImage>>,
    pub redo_stack: Mutex<Vec<DynamicImage>>,
    pub clipboard: Mutex<Option<DynamicImage>>,
}

impl Default for ImageState {
    fn default() -> Self {
        Self {
            current: Mutex::new(None),
            path: Mutex::new(None),
            history: Mutex::new(Vec::new()),
            redo_stack: Mutex::new(Vec::new()),
            clipboard: Mutex::new(None),
        }
    }
}

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------

#[derive(Serialize)]
pub struct ImageInfo {
    pub width: u32,
    pub height: u32,
    pub format: String,
    pub path: String,
    pub size_bytes: u64,
}

#[derive(Serialize)]
pub struct ImageResult {
    pub ok: bool,
    pub data_url: Option<String>,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub error: Option<String>,
}

#[derive(Deserialize)]
pub struct FilterParams {
    pub name: String,
    pub value: f32,
}

#[derive(Deserialize)]
pub struct CropParams {
    pub x: u32,
    pub y: u32,
    pub width: u32,
    pub height: u32,
}

#[derive(Deserialize)]
pub struct ResizeParams {
    pub width: u32,
    pub height: u32,
    pub keep_aspect: bool,
}

#[derive(Deserialize)]
pub struct LevelsParams {
    pub black_point: u8,
    pub white_point: u8,
    pub gamma: f32,
}

#[derive(Serialize)]
pub struct HistogramData {
    pub r: Vec<u32>,
    pub g: Vec<u32>,
    pub b: Vec<u32>,
    pub luminance: Vec<u32>,
}

#[derive(Serialize)]
pub struct ColorInfo {
    pub r: u8,
    pub g: u8,
    pub b: u8,
    pub a: u8,
    pub hex: String,
}

#[derive(Serialize)]
pub struct UndoRedoState {
    pub can_undo: bool,
    pub can_redo: bool,
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

fn img_to_data_url(img: &DynamicImage) -> String {
    let mut buf = Cursor::new(Vec::new());
    img.write_to(&mut buf, ImageFormat::Png).unwrap();
    let b64 = STANDARD.encode(buf.into_inner());
    format!("data:image/png;base64,{}", b64)
}

fn ok_result(img: &DynamicImage) -> ImageResult {
    let (w, h) = img.dimensions();
    ImageResult {
        ok: true,
        data_url: Some(img_to_data_url(img)),
        width: Some(w),
        height: Some(h),
        error: None,
    }
}

fn err_result(msg: &str) -> ImageResult {
    ImageResult {
        ok: false,
        data_url: None,
        width: None,
        height: None,
        error: Some(msg.to_string()),
    }
}

fn push_undo(state: &State<ImageState>, img: &DynamicImage) {
    let mut history = state.history.lock().unwrap();
    if history.len() > 20 {
        history.remove(0);
    }
    history.push(img.clone());
    state.redo_stack.lock().unwrap().clear();
}

fn rgb_to_hsl(r: f32, g: f32, b: f32) -> (f32, f32, f32) {
    let r = r / 255.0;
    let g = g / 255.0;
    let b = b / 255.0;
    let max = r.max(g).max(b);
    let min = r.min(g).min(b);
    let l = (max + min) / 2.0;
    if (max - min).abs() < 1e-6 {
        return (0.0, 0.0, l);
    }
    let d = max - min;
    let s = if l > 0.5 {
        d / (2.0 - max - min)
    } else {
        d / (max + min)
    };
    let h = if (max - r).abs() < 1e-6 {
        ((g - b) / d + if g < b { 6.0 } else { 0.0 }) / 6.0
    } else if (max - g).abs() < 1e-6 {
        ((b - r) / d + 2.0) / 6.0
    } else {
        ((r - g) / d + 4.0) / 6.0
    };
    (h, s, l)
}

fn hsl_to_rgb(h: f32, s: f32, l: f32) -> (u8, u8, u8) {
    if s.abs() < 1e-6 {
        let v = (l * 255.0).clamp(0.0, 255.0) as u8;
        return (v, v, v);
    }
    let hue2rgb = |p: f32, q: f32, mut t: f32| -> f32 {
        if t < 0.0 {
            t += 1.0;
        }
        if t > 1.0 {
            t -= 1.0;
        }
        if t < 1.0 / 6.0 {
            return p + (q - p) * 6.0 * t;
        }
        if t < 0.5 {
            return q;
        }
        if t < 2.0 / 3.0 {
            return p + (q - p) * (2.0 / 3.0 - t) * 6.0;
        }
        p
    };
    let q = if l < 0.5 {
        l * (1.0 + s)
    } else {
        l + s - l * s
    };
    let p = 2.0 * l - q;
    (
        (hue2rgb(p, q, h + 1.0 / 3.0) * 255.0).clamp(0.0, 255.0) as u8,
        (hue2rgb(p, q, h) * 255.0).clamp(0.0, 255.0) as u8,
        (hue2rgb(p, q, h - 1.0 / 3.0) * 255.0).clamp(0.0, 255.0) as u8,
    )
}

// ---------------------------------------------------------------------------
// Commands — File I/O
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn open_image(path: String, state: State<ImageState>) -> ImageResult {
    let p = PathBuf::from(&path);
    match image::open(&p) {
        Ok(img) => {
            let result = ok_result(&img);
            *state.current.lock().unwrap() = Some(img);
            *state.path.lock().unwrap() = Some(p);
            state.history.lock().unwrap().clear();
            state.redo_stack.lock().unwrap().clear();
            result
        }
        Err(e) => err_result(&format!("Failed to open: {}", e)),
    }
}

#[tauri::command]
pub fn save_image(path: String, state: State<ImageState>) -> ImageResult {
    let current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            let p = PathBuf::from(&path);
            let fmt = match p.extension().and_then(|e| e.to_str()) {
                Some("jpg") | Some("jpeg") => ImageFormat::Jpeg,
                Some("png") => ImageFormat::Png,
                Some("bmp") => ImageFormat::Bmp,
                Some("webp") => ImageFormat::WebP,
                Some("gif") => ImageFormat::Gif,
                Some("ico") => ImageFormat::Ico,
                Some("tiff") | Some("tif") => ImageFormat::Tiff,
                _ => ImageFormat::Png,
            };
            match img.save_with_format(&p, fmt) {
                Ok(_) => ImageResult {
                    ok: true,
                    data_url: None,
                    width: None,
                    height: None,
                    error: None,
                },
                Err(e) => err_result(&format!("Save failed: {}", e)),
            }
        }
        None => err_result("No image loaded"),
    }
}

#[tauri::command]
pub fn get_image_info(state: State<ImageState>) -> Option<ImageInfo> {
    let current = state.current.lock().unwrap();
    let path = state.path.lock().unwrap();
    match (&*current, &*path) {
        (Some(img), Some(p)) => {
            let (w, h) = img.dimensions();
            let size = std::fs::metadata(p).map(|m| m.len()).unwrap_or(0);
            let ext = p
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("unknown")
                .to_uppercase();
            Some(ImageInfo {
                width: w,
                height: h,
                format: ext,
                path: p.to_string_lossy().to_string(),
                size_bytes: size,
            })
        }
        _ => None,
    }
}

// ---------------------------------------------------------------------------
// Commands — Undo / Redo
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn undo_image(state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    let mut history = state.history.lock().unwrap();
    let mut redo = state.redo_stack.lock().unwrap();
    match (&*current, history.pop()) {
        (Some(cur), Some(prev)) => {
            if redo.len() > 20 {
                redo.remove(0);
            }
            redo.push(cur.clone());
            let r = ok_result(&prev);
            *current = Some(prev);
            r
        }
        _ => err_result("Nothing to undo"),
    }
}

#[tauri::command]
pub fn redo_image(state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    let mut history = state.history.lock().unwrap();
    let mut redo = state.redo_stack.lock().unwrap();
    match (&*current, redo.pop()) {
        (Some(cur), Some(next)) => {
            if history.len() > 20 {
                history.remove(0);
            }
            history.push(cur.clone());
            let r = ok_result(&next);
            *current = Some(next);
            r
        }
        _ => err_result("Nothing to redo"),
    }
}

#[tauri::command]
pub fn get_undo_state(state: State<ImageState>) -> UndoRedoState {
    UndoRedoState {
        can_undo: !state.history.lock().unwrap().is_empty(),
        can_redo: !state.redo_stack.lock().unwrap().is_empty(),
    }
}

// ---------------------------------------------------------------------------
// Commands — Filters (expanded with HSL, temperature, vignette, denoise)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn apply_filter(params: FilterParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let result = match params.name.as_str() {
                "brightness" => {
                    let v = params.value.clamp(-100.0, 100.0) as i32;
                    DynamicImage::ImageRgba8(imageops::brighten(img, v))
                }
                "contrast" => {
                    let v = params.value.clamp(-100.0, 100.0);
                    DynamicImage::ImageRgba8(imageops::contrast(img, v))
                }
                "grayscale" => DynamicImage::ImageLuma8(imageops::grayscale(img)),
                "invert" => {
                    let mut out = img.clone();
                    out.invert();
                    out
                }
                "blur" => img.blur(params.value.clamp(0.1, 20.0)),
                "sharpen" => img.unsharpen(params.value.clamp(0.1, 10.0), 1),
                "sepia" => {
                    let rgba = img.to_rgba8();
                    let (w, h) = rgba.dimensions();
                    let mut out = ImageBuffer::new(w, h);
                    for (x, y, pixel) in rgba.enumerate_pixels() {
                        let r = pixel[0] as f32;
                        let g = pixel[1] as f32;
                        let b = pixel[2] as f32;
                        let nr =
                            ((r * 0.393) + (g * 0.769) + (b * 0.189)).min(255.0) as u8;
                        let ng =
                            ((r * 0.349) + (g * 0.686) + (b * 0.168)).min(255.0) as u8;
                        let nb =
                            ((r * 0.272) + (g * 0.534) + (b * 0.131)).min(255.0) as u8;
                        out.put_pixel(x, y, Rgba([nr, ng, nb, pixel[3]]));
                    }
                    DynamicImage::ImageRgba8(out)
                }
                "posterize" => {
                    let levels = params.value.clamp(2.0, 16.0) as u8;
                    let rgba = img.to_rgba8();
                    let (w, h) = rgba.dimensions();
                    let mut out = ImageBuffer::new(w, h);
                    let step = 255.0 / (levels as f32 - 1.0);
                    for (x, y, pixel) in rgba.enumerate_pixels() {
                        let quantize =
                            |v: u8| ((v as f32 / step).round() * step).min(255.0) as u8;
                        out.put_pixel(
                            x,
                            y,
                            Rgba([
                                quantize(pixel[0]),
                                quantize(pixel[1]),
                                quantize(pixel[2]),
                                pixel[3],
                            ]),
                        );
                    }
                    DynamicImage::ImageRgba8(out)
                }
                // --- Feature 2: Hue rotation ---
                "hue_rotate" => {
                    let degrees = params.value.clamp(-180.0, 180.0) as i32;
                    img.huerotate(degrees)
                }
                // --- Feature 2: Saturation ---
                "saturation" => {
                    let amount = params.value.clamp(-100.0, 100.0) / 100.0;
                    let rgba = img.to_rgba8();
                    let (w, h) = rgba.dimensions();
                    let mut out = ImageBuffer::new(w, h);
                    for (x, y, pixel) in rgba.enumerate_pixels() {
                        let (hue, sat, lit) =
                            rgb_to_hsl(pixel[0] as f32, pixel[1] as f32, pixel[2] as f32);
                        let new_s = (sat + amount).clamp(0.0, 1.0);
                        let (r, g, b) = hsl_to_rgb(hue, new_s, lit);
                        out.put_pixel(x, y, Rgba([r, g, b, pixel[3]]));
                    }
                    DynamicImage::ImageRgba8(out)
                }
                // --- Feature 2: Lightness ---
                "lightness" => {
                    let amount = params.value.clamp(-100.0, 100.0) / 200.0;
                    let rgba = img.to_rgba8();
                    let (w, h) = rgba.dimensions();
                    let mut out = ImageBuffer::new(w, h);
                    for (x, y, pixel) in rgba.enumerate_pixels() {
                        let (hue, sat, lit) =
                            rgb_to_hsl(pixel[0] as f32, pixel[1] as f32, pixel[2] as f32);
                        let new_l = (lit + amount).clamp(0.0, 1.0);
                        let (r, g, b) = hsl_to_rgb(hue, sat, new_l);
                        out.put_pixel(x, y, Rgba([r, g, b, pixel[3]]));
                    }
                    DynamicImage::ImageRgba8(out)
                }
                // --- Feature 4: Temperature ---
                "temperature" => {
                    let amount = params.value.clamp(-100.0, 100.0);
                    let rgba = img.to_rgba8();
                    let (w, h) = rgba.dimensions();
                    let mut out = ImageBuffer::new(w, h);
                    for (x, y, pixel) in rgba.enumerate_pixels() {
                        let r = (pixel[0] as f32 + amount).clamp(0.0, 255.0) as u8;
                        let b = (pixel[2] as f32 - amount).clamp(0.0, 255.0) as u8;
                        out.put_pixel(x, y, Rgba([r, pixel[1], b, pixel[3]]));
                    }
                    DynamicImage::ImageRgba8(out)
                }
                // --- Feature 4: Tint ---
                "tint" => {
                    let amount = params.value.clamp(-100.0, 100.0);
                    let rgba = img.to_rgba8();
                    let (w, h) = rgba.dimensions();
                    let mut out = ImageBuffer::new(w, h);
                    for (x, y, pixel) in rgba.enumerate_pixels() {
                        let g = (pixel[1] as f32 + amount).clamp(0.0, 255.0) as u8;
                        let r = (pixel[0] as f32 - amount * 0.5).clamp(0.0, 255.0) as u8;
                        out.put_pixel(x, y, Rgba([r, g, pixel[2], pixel[3]]));
                    }
                    DynamicImage::ImageRgba8(out)
                }
                // --- Feature 10: Vignette ---
                "vignette" => {
                    let intensity = params.value.clamp(0.0, 100.0) / 100.0;
                    let rgba = img.to_rgba8();
                    let (w, h) = rgba.dimensions();
                    let cx = w as f32 / 2.0;
                    let cy = h as f32 / 2.0;
                    let max_dist = (cx * cx + cy * cy).sqrt();
                    let mut out = ImageBuffer::new(w, h);
                    for (x, y, pixel) in rgba.enumerate_pixels() {
                        let dx = x as f32 - cx;
                        let dy = y as f32 - cy;
                        let dist = (dx * dx + dy * dy).sqrt() / max_dist;
                        let factor = 1.0 - intensity * dist * dist;
                        out.put_pixel(
                            x,
                            y,
                            Rgba([
                                (pixel[0] as f32 * factor).clamp(0.0, 255.0) as u8,
                                (pixel[1] as f32 * factor).clamp(0.0, 255.0) as u8,
                                (pixel[2] as f32 * factor).clamp(0.0, 255.0) as u8,
                                pixel[3],
                            ]),
                        );
                    }
                    DynamicImage::ImageRgba8(out)
                }
                // --- Feature 11: Denoise (median filter) ---
                "denoise" => {
                    let radius = params.value.clamp(1.0, 3.0) as i32;
                    let rgba = img.to_rgba8();
                    let (w, h) = rgba.dimensions();
                    let mut out = rgba.clone();
                    for y in 0..h {
                        for x in 0..w {
                            let mut rs: Vec<u8> = Vec::new();
                            let mut gs: Vec<u8> = Vec::new();
                            let mut bs: Vec<u8> = Vec::new();
                            for dy in -radius..=radius {
                                for dx in -radius..=radius {
                                    let nx =
                                        (x as i32 + dx).clamp(0, w as i32 - 1) as u32;
                                    let ny =
                                        (y as i32 + dy).clamp(0, h as i32 - 1) as u32;
                                    let p = rgba.get_pixel(nx, ny);
                                    rs.push(p[0]);
                                    gs.push(p[1]);
                                    bs.push(p[2]);
                                }
                            }
                            rs.sort_unstable();
                            gs.sort_unstable();
                            bs.sort_unstable();
                            let mid = rs.len() / 2;
                            let a = rgba.get_pixel(x, y)[3];
                            out.put_pixel(x, y, Rgba([rs[mid], gs[mid], bs[mid], a]));
                        }
                    }
                    DynamicImage::ImageRgba8(out)
                }
                _ => return err_result(&format!("Unknown filter: {}", params.name)),
            };
            let r = ok_result(&result);
            *current = Some(result);
            r
        }
        None => err_result("No image loaded"),
    }
}

// ---------------------------------------------------------------------------
// Commands — Transform (crop, resize, rotate, flip)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn crop_image(params: CropParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let cropped = img.crop_imm(params.x, params.y, params.width, params.height);
            let r = ok_result(&cropped);
            *current = Some(cropped);
            r
        }
        None => err_result("No image loaded"),
    }
}

#[tauri::command]
pub fn resize_image(params: ResizeParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let (tw, th) = if params.keep_aspect {
                let (ow, oh) = img.dimensions();
                let ratio_w = params.width as f64 / ow as f64;
                let ratio_h = params.height as f64 / oh as f64;
                let ratio = ratio_w.min(ratio_h);
                ((ow as f64 * ratio) as u32, (oh as f64 * ratio) as u32)
            } else {
                (params.width, params.height)
            };
            let resized = img.resize_exact(tw, th, imageops::FilterType::Lanczos3);
            let r = ok_result(&resized);
            *current = Some(resized);
            r
        }
        None => err_result("No image loaded"),
    }
}

#[tauri::command]
pub fn rotate_image(degrees: i32, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let rotated = match degrees {
                90 => img.rotate90(),
                180 => img.rotate180(),
                270 => img.rotate270(),
                _ => return err_result("Rotation must be 90, 180, or 270"),
            };
            let r = ok_result(&rotated);
            *current = Some(rotated);
            r
        }
        None => err_result("No image loaded"),
    }
}

#[tauri::command]
pub fn flip_image(horizontal: bool, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let flipped = if horizontal { img.fliph() } else { img.flipv() };
            let r = ok_result(&flipped);
            *current = Some(flipped);
            r
        }
        None => err_result("No image loaded"),
    }
}

// ---------------------------------------------------------------------------
// Commands — Histogram + Levels + Auto-Enhance
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn get_histogram(state: State<ImageState>) -> Option<HistogramData> {
    let current = state.current.lock().unwrap();
    current.as_ref().map(|img| {
        let rgba = img.to_rgba8();
        let mut r = vec![0u32; 256];
        let mut g = vec![0u32; 256];
        let mut b = vec![0u32; 256];
        let mut lum = vec![0u32; 256];
        for pixel in rgba.pixels() {
            r[pixel[0] as usize] += 1;
            g[pixel[1] as usize] += 1;
            b[pixel[2] as usize] += 1;
            let l = (0.299 * pixel[0] as f32 + 0.587 * pixel[1] as f32
                + 0.114 * pixel[2] as f32) as usize;
            lum[l.min(255)] += 1;
        }
        HistogramData {
            r,
            g,
            b,
            luminance: lum,
        }
    })
}

#[tauri::command]
pub fn apply_levels(params: LevelsParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let bp = params.black_point as f32;
            let wp = params.white_point as f32;
            let gamma = params.gamma.clamp(0.1, 5.0);
            let range = (wp - bp).max(1.0);
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            let mut out = ImageBuffer::new(w, h);
            for (x, y, pixel) in rgba.enumerate_pixels() {
                let remap = |v: u8| -> u8 {
                    let normalized = ((v as f32 - bp) / range).clamp(0.0, 1.0);
                    (normalized.powf(1.0 / gamma) * 255.0).clamp(0.0, 255.0) as u8
                };
                out.put_pixel(
                    x,
                    y,
                    Rgba([remap(pixel[0]), remap(pixel[1]), remap(pixel[2]), pixel[3]]),
                );
            }
            let result = DynamicImage::ImageRgba8(out);
            let r = ok_result(&result);
            *current = Some(result);
            r
        }
        None => err_result("No image loaded"),
    }
}

#[tauri::command]
pub fn auto_enhance(state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            let total = (w * h) as f32;
            // Build histogram per channel
            let mut hist_r = vec![0u32; 256];
            let mut hist_g = vec![0u32; 256];
            let mut hist_b = vec![0u32; 256];
            for pixel in rgba.pixels() {
                hist_r[pixel[0] as usize] += 1;
                hist_g[pixel[1] as usize] += 1;
                hist_b[pixel[2] as usize] += 1;
            }
            // Find 1st and 99th percentile per channel
            let percentile = |hist: &[u32], pct: f32| -> u8 {
                let target = (total * pct) as u32;
                let mut sum = 0u32;
                for (i, &count) in hist.iter().enumerate() {
                    sum += count;
                    if sum >= target {
                        return i as u8;
                    }
                }
                255
            };
            let r_lo = percentile(&hist_r, 0.01);
            let r_hi = percentile(&hist_r, 0.99);
            let g_lo = percentile(&hist_g, 0.01);
            let g_hi = percentile(&hist_g, 0.99);
            let b_lo = percentile(&hist_b, 0.01);
            let b_hi = percentile(&hist_b, 0.99);
            let stretch = |v: u8, lo: u8, hi: u8| -> u8 {
                if hi <= lo {
                    return v;
                }
                (((v as f32 - lo as f32) / (hi as f32 - lo as f32)) * 255.0)
                    .clamp(0.0, 255.0) as u8
            };
            let mut out = ImageBuffer::new(w, h);
            for (x, y, pixel) in rgba.enumerate_pixels() {
                out.put_pixel(
                    x,
                    y,
                    Rgba([
                        stretch(pixel[0], r_lo, r_hi),
                        stretch(pixel[1], g_lo, g_hi),
                        stretch(pixel[2], b_lo, b_hi),
                        pixel[3],
                    ]),
                );
            }
            let result = DynamicImage::ImageRgba8(out);
            let r = ok_result(&result);
            *current = Some(result);
            r
        }
        None => err_result("No image loaded"),
    }
}

// ---------------------------------------------------------------------------
// Commands — Color Picker
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn pick_color(x: u32, y: u32, state: State<ImageState>) -> Option<ColorInfo> {
    let current = state.current.lock().unwrap();
    current.as_ref().and_then(|img| {
        let (w, h) = img.dimensions();
        if x >= w || y >= h {
            return None;
        }
        let pixel = img.get_pixel(x, y);
        Some(ColorInfo {
            r: pixel[0],
            g: pixel[1],
            b: pixel[2],
            a: pixel[3],
            hex: format!("#{:02X}{:02X}{:02X}", pixel[0], pixel[1], pixel[2]),
        })
    })
}

// ---------------------------------------------------------------------------
// Commands — Copy / Paste Region
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn copy_region(params: CropParams, state: State<ImageState>) -> ImageResult {
    let current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            let sub = img.crop_imm(params.x, params.y, params.width, params.height);
            *state.clipboard.lock().unwrap() = Some(sub);
            ImageResult {
                ok: true,
                data_url: None,
                width: Some(params.width),
                height: Some(params.height),
                error: None,
            }
        }
        None => err_result("No image loaded"),
    }
}

#[tauri::command]
pub fn paste_region(x: u32, y: u32, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    let clipboard = state.clipboard.lock().unwrap();
    match (&*current, &*clipboard) {
        (Some(img), Some(clip)) => {
            push_undo(&state, img);
            let mut base = img.clone();
            imageops::overlay(&mut base, clip, x as i64, y as i64);
            let r = ok_result(&base);
            *current = Some(base);
            r
        }
        (_, None) => err_result("Clipboard is empty"),
        _ => err_result("No image loaded"),
    }
}

// ---------------------------------------------------------------------------
// Commands — Selective Blur (censor region)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn blur_region(
    x: u32,
    y: u32,
    width: u32,
    height: u32,
    sigma: f32,
    state: State<ImageState>,
) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let sub = img.crop_imm(x, y, width, height);
            let blurred = sub.blur(sigma.clamp(1.0, 30.0));
            let mut base = img.clone();
            imageops::overlay(&mut base, &blurred, x as i64, y as i64);
            let r = ok_result(&base);
            *current = Some(base);
            r
        }
        None => err_result("No image loaded"),
    }
}

// ---------------------------------------------------------------------------
// Commands — Stamp Canvas (accept composited data URL from frontend drawing/text)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn stamp_canvas(data_url: String, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let b64 = data_url.split(',').nth(1).unwrap_or(&data_url);
            match STANDARD.decode(b64) {
                Ok(bytes) => match image::load_from_memory(&bytes) {
                    Ok(new_img) => {
                        let r = ok_result(&new_img);
                        *current = Some(new_img);
                        r
                    }
                    Err(e) => err_result(&format!("Decode failed: {}", e)),
                },
                Err(e) => err_result(&format!("Base64 decode failed: {}", e)),
            }
        }
        None => err_result("No image loaded"),
    }
}
