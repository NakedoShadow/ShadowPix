use image::{
    imageops, DynamicImage, GenericImageView, ImageBuffer, ImageFormat, Rgba,
};
use serde::{Deserialize, Serialize};
use std::io::Cursor;
use tauri::State;
use crate::image_engine::{ImageState, ImageResult};
use base64::{engine::general_purpose::STANDARD, Engine as _};

// ---------------------------------------------------------------------------
// Helpers (reuse pattern from image_engine)
// ---------------------------------------------------------------------------

fn img_to_data_url(img: &DynamicImage) -> String {
    let mut buf = Cursor::new(Vec::new());
    img.write_to(&mut buf, ImageFormat::Png).unwrap();
    let b64 = STANDARD.encode(buf.into_inner());
    format!("data:image/png;base64,{}", b64)
}

fn ok_result(img: &DynamicImage) -> ImageResult {
    let (w, h) = img.dimensions();
    ImageResult { ok: true, data_url: Some(img_to_data_url(img)), width: Some(w), height: Some(h), error: None }
}

fn err_result(msg: &str) -> ImageResult {
    ImageResult { ok: false, data_url: None, width: None, height: None, error: Some(msg.to_string()) }
}

fn push_undo(state: &State<ImageState>, img: &DynamicImage) {
    let mut history = state.history.lock().unwrap();
    if history.len() > 20 { history.remove(0); }
    history.push(img.clone());
    state.redo_stack.lock().unwrap().clear();
}

fn rgb_to_hsl(r: f32, g: f32, b: f32) -> (f32, f32, f32) {
    let r = r / 255.0; let g = g / 255.0; let b = b / 255.0;
    let max = r.max(g).max(b); let min = r.min(g).min(b);
    let l = (max + min) / 2.0;
    if (max - min).abs() < 1e-6 { return (0.0, 0.0, l); }
    let d = max - min;
    let s = if l > 0.5 { d / (2.0 - max - min) } else { d / (max + min) };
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
        if t < 0.0 { t += 1.0; } if t > 1.0 { t -= 1.0; }
        if t < 1.0/6.0 { return p + (q-p)*6.0*t; }
        if t < 0.5 { return q; }
        if t < 2.0/3.0 { return p + (q-p)*(2.0/3.0-t)*6.0; }
        p
    };
    let q = if l < 0.5 { l*(1.0+s) } else { l+s-l*s };
    let p = 2.0*l - q;
    ((hue2rgb(p,q,h+1.0/3.0)*255.0).clamp(0.0,255.0) as u8,
     (hue2rgb(p,q,h)*255.0).clamp(0.0,255.0) as u8,
     (hue2rgb(p,q,h-1.0/3.0)*255.0).clamp(0.0,255.0) as u8)
}

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------

#[derive(Deserialize)]
pub struct SelectiveColorParams {
    pub target_hue: f32,
    pub hue_range: f32,
    pub hue_shift: f32,
    pub sat_shift: f32,
}

#[derive(Deserialize)]
pub struct SplitToneParams {
    pub shadow_hue: f32,
    pub shadow_sat: f32,
    pub high_hue: f32,
    pub high_sat: f32,
}

#[derive(Deserialize)]
pub struct ChannelMixerParams {
    pub rr: f32, pub rg: f32, pub rb: f32,
    pub gr: f32, pub gg: f32, pub gb: f32,
    pub br: f32, pub bg: f32, pub bb: f32,
}

#[derive(Deserialize)]
pub struct GrainParams {
    pub amount: f32,
    pub color: bool,
}

#[derive(Deserialize)]
pub struct DetailParams {
    pub strength: f32,
}

#[derive(Deserialize)]
pub struct PixelateParams {
    pub x: u32, pub y: u32, pub width: u32, pub height: u32,
    pub block_size: u32,
}

#[derive(Deserialize)]
pub struct MotionBlurParams {
    pub angle: f32,
    pub distance: u32,
}

#[derive(Deserialize)]
pub struct ChromaticParams {
    pub amount: i32,
}

#[derive(Deserialize)]
pub struct ColorVignetteParams {
    pub intensity: f32,
    pub color_r: u8,
    pub color_g: u8,
    pub color_b: u8,
}

#[derive(Deserialize)]
pub struct FilmPresetParams {
    pub preset: String,
}

// ---------------------------------------------------------------------------
// Commands — Selective Color (hue-range targeting)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn selective_color(params: SelectiveColorParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            let mut out = ImageBuffer::new(w, h);
            let target = params.target_hue / 360.0;
            let range = params.hue_range / 360.0;
            for (x, y, pixel) in rgba.enumerate_pixels() {
                let (ph, ps, pl) = rgb_to_hsl(pixel[0] as f32, pixel[1] as f32, pixel[2] as f32);
                let mut hue_diff = (ph - target).abs();
                if hue_diff > 0.5 { hue_diff = 1.0 - hue_diff; }
                if hue_diff <= range {
                    let new_h = (ph + params.hue_shift / 360.0).rem_euclid(1.0);
                    let new_s = (ps + params.sat_shift / 100.0).clamp(0.0, 1.0);
                    let (r, g, b) = hsl_to_rgb(new_h, new_s, pl);
                    out.put_pixel(x, y, Rgba([r, g, b, pixel[3]]));
                } else {
                    out.put_pixel(x, y, *pixel);
                }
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
// Commands — Split Toning (shadows/highlights separate color)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn split_toning(params: SplitToneParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            let mut out = ImageBuffer::new(w, h);
            let sh = params.shadow_hue / 360.0;
            let ss = params.shadow_sat / 100.0;
            let hh = params.high_hue / 360.0;
            let hs = params.high_sat / 100.0;
            for (x, y, pixel) in rgba.enumerate_pixels() {
                let lum = (0.299 * pixel[0] as f32 + 0.587 * pixel[1] as f32 + 0.114 * pixel[2] as f32) / 255.0;
                let (oh, os, ol) = rgb_to_hsl(pixel[0] as f32, pixel[1] as f32, pixel[2] as f32);
                let (tone_h, tone_s) = if lum < 0.5 {
                    let blend = 1.0 - lum * 2.0;
                    (sh, ss * blend)
                } else {
                    let blend = (lum - 0.5) * 2.0;
                    (hh, hs * blend)
                };
                let new_h = oh + (tone_h - oh) * tone_s;
                let new_s = (os + tone_s * 0.3).clamp(0.0, 1.0);
                let (r, g, b) = hsl_to_rgb(new_h.rem_euclid(1.0), new_s, ol);
                out.put_pixel(x, y, Rgba([r, g, b, pixel[3]]));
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
// Commands — Channel Mixer (RGB matrix)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn channel_mixer(params: ChannelMixerParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            let mut out = ImageBuffer::new(w, h);
            for (x, y, pixel) in rgba.enumerate_pixels() {
                let ri = pixel[0] as f32; let gi = pixel[1] as f32; let bi = pixel[2] as f32;
                let nr = (ri * params.rr/100.0 + gi * params.rg/100.0 + bi * params.rb/100.0).clamp(0.0, 255.0) as u8;
                let ng = (ri * params.gr/100.0 + gi * params.gg/100.0 + bi * params.gb/100.0).clamp(0.0, 255.0) as u8;
                let nb = (ri * params.br/100.0 + gi * params.bg/100.0 + bi * params.bb/100.0).clamp(0.0, 255.0) as u8;
                out.put_pixel(x, y, Rgba([nr, ng, nb, pixel[3]]));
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
// Commands — Add Grain (film simulation)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn add_grain(params: GrainParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            let mut out = ImageBuffer::new(w, h);
            let amount = params.amount.clamp(0.0, 100.0);
            // Simple LCG pseudo-random for deterministic grain
            let mut seed: u64 = 42;
            let next_rand = |s: &mut u64| -> f32 {
                *s = s.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
                ((*s >> 33) as f32 / (u32::MAX as f32)) * 2.0 - 1.0
            };
            for (x, y, pixel) in rgba.enumerate_pixels() {
                let noise = next_rand(&mut seed) * amount;
                if params.color {
                    let nr = next_rand(&mut seed) * amount;
                    let ng = next_rand(&mut seed) * amount;
                    let nb = next_rand(&mut seed) * amount;
                    out.put_pixel(x, y, Rgba([
                        (pixel[0] as f32 + nr).clamp(0.0, 255.0) as u8,
                        (pixel[1] as f32 + ng).clamp(0.0, 255.0) as u8,
                        (pixel[2] as f32 + nb).clamp(0.0, 255.0) as u8,
                        pixel[3],
                    ]));
                } else {
                    out.put_pixel(x, y, Rgba([
                        (pixel[0] as f32 + noise).clamp(0.0, 255.0) as u8,
                        (pixel[1] as f32 + noise).clamp(0.0, 255.0) as u8,
                        (pixel[2] as f32 + noise).clamp(0.0, 255.0) as u8,
                        pixel[3],
                    ]));
                }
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
// Commands — Detail Enhancement (local contrast / clarity)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn detail_enhance(params: DetailParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let strength = params.strength.clamp(0.0, 100.0) / 100.0;
            let blurred = img.blur(10.0);
            let rgba = img.to_rgba8();
            let blur_rgba = blurred.to_rgba8();
            let (w, h) = rgba.dimensions();
            let mut out = ImageBuffer::new(w, h);
            for (x, y, pixel) in rgba.enumerate_pixels() {
                let bp = blur_rgba.get_pixel(x, y);
                let apply = |orig: u8, blur: u8| -> u8 {
                    let diff = orig as f32 - blur as f32;
                    (orig as f32 + diff * strength * 2.0).clamp(0.0, 255.0) as u8
                };
                out.put_pixel(x, y, Rgba([
                    apply(pixel[0], bp[0]),
                    apply(pixel[1], bp[1]),
                    apply(pixel[2], bp[2]),
                    pixel[3],
                ]));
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
// Commands — Pixelate Region (mosaic censor)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn pixelate_region(params: PixelateParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let mut base = img.clone();
            let sub = img.crop_imm(params.x, params.y, params.width, params.height);
            let bs = params.block_size.max(2);
            let small_w = (params.width / bs).max(1);
            let small_h = (params.height / bs).max(1);
            let small = sub.resize_exact(small_w, small_h, imageops::FilterType::Nearest);
            let pixelated = small.resize_exact(params.width, params.height, imageops::FilterType::Nearest);
            imageops::overlay(&mut base, &pixelated, params.x as i64, params.y as i64);
            let r = ok_result(&base);
            *current = Some(base);
            r
        }
        None => err_result("No image loaded"),
    }
}

// ---------------------------------------------------------------------------
// Commands — Motion Blur (directional)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn motion_blur(params: MotionBlurParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            let mut out = ImageBuffer::new(w, h);
            let dist = params.distance.max(1) as i32;
            let angle_rad = params.angle.to_radians();
            let dx = angle_rad.cos();
            let dy = angle_rad.sin();
            let count = (dist * 2 + 1) as f32;
            for y in 0..h {
                for x in 0..w {
                    let mut sr = 0.0f32; let mut sg = 0.0f32; let mut sb = 0.0f32;
                    for i in -dist..=dist {
                        let nx = (x as f32 + i as f32 * dx).clamp(0.0, (w-1) as f32) as u32;
                        let ny = (y as f32 + i as f32 * dy).clamp(0.0, (h-1) as f32) as u32;
                        let p = rgba.get_pixel(nx, ny);
                        sr += p[0] as f32; sg += p[1] as f32; sb += p[2] as f32;
                    }
                    let a = rgba.get_pixel(x, y)[3];
                    out.put_pixel(x, y, Rgba([
                        (sr/count) as u8, (sg/count) as u8, (sb/count) as u8, a
                    ]));
                }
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
// Commands — Chromatic Aberration (RGB channel shift)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn chromatic_aberration(params: ChromaticParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            let mut out = ImageBuffer::new(w, h);
            let shift = params.amount.clamp(0, 20) as i32;
            for y in 0..h {
                for x in 0..w {
                    let rx = (x as i32 - shift).clamp(0, w as i32 - 1) as u32;
                    let bx = (x as i32 + shift).clamp(0, w as i32 - 1) as u32;
                    let pr = rgba.get_pixel(rx, y);
                    let pg = rgba.get_pixel(x, y);
                    let pb = rgba.get_pixel(bx, y);
                    out.put_pixel(x, y, Rgba([pr[0], pg[1], pb[2], pg[3]]));
                }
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
// Commands — Color Vignette (custom color edges)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn color_vignette(params: ColorVignetteParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            let cx = w as f32 / 2.0; let cy = h as f32 / 2.0;
            let max_dist = (cx*cx + cy*cy).sqrt();
            let intensity = params.intensity.clamp(0.0, 100.0) / 100.0;
            let mut out = ImageBuffer::new(w, h);
            for (x, y, pixel) in rgba.enumerate_pixels() {
                let dx = x as f32 - cx; let dy = y as f32 - cy;
                let dist = (dx*dx + dy*dy).sqrt() / max_dist;
                let blend = intensity * dist * dist;
                let lerp = |a: u8, b: u8, t: f32| -> u8 {
                    (a as f32 * (1.0 - t) + b as f32 * t).clamp(0.0, 255.0) as u8
                };
                out.put_pixel(x, y, Rgba([
                    lerp(pixel[0], params.color_r, blend),
                    lerp(pixel[1], params.color_g, blend),
                    lerp(pixel[2], params.color_b, blend),
                    pixel[3],
                ]));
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
// Commands — Film Emulation Presets
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn film_emulation(params: FilmPresetParams, state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            let mut out = ImageBuffer::new(w, h);
            match params.preset.as_str() {
                "portra" => {
                    // Warm tones, soft contrast, slight desaturation
                    for (x, y, pixel) in rgba.enumerate_pixels() {
                        let r = (pixel[0] as f32 * 1.05 + 8.0).clamp(0.0, 255.0);
                        let g = (pixel[1] as f32 * 1.0 + 4.0).clamp(0.0, 255.0);
                        let b = (pixel[2] as f32 * 0.92).clamp(0.0, 255.0);
                        let (h, s, l) = rgb_to_hsl(r, g, b);
                        let (nr, ng, nb) = hsl_to_rgb(h, (s * 0.85).clamp(0.0, 1.0), l);
                        out.put_pixel(x, y, Rgba([nr, ng, nb, pixel[3]]));
                    }
                }
                "velvia" => {
                    // Vivid saturation, deep blacks, punchy contrast
                    for (x, y, pixel) in rgba.enumerate_pixels() {
                        let (h, s, l) = rgb_to_hsl(pixel[0] as f32, pixel[1] as f32, pixel[2] as f32);
                        let new_s = (s * 1.4).clamp(0.0, 1.0);
                        let new_l = if l < 0.15 { l * 0.7 } else if l > 0.85 { l * 0.95 } else { l };
                        let (r, g, b) = hsl_to_rgb(h, new_s, new_l);
                        out.put_pixel(x, y, Rgba([r, g, b, pixel[3]]));
                    }
                }
                "hp5" => {
                    // High contrast BW, slight grain feel
                    for (x, y, pixel) in rgba.enumerate_pixels() {
                        let lum = 0.299 * pixel[0] as f32 + 0.587 * pixel[1] as f32 + 0.114 * pixel[2] as f32;
                        let contrasted = ((lum - 128.0) * 1.3 + 128.0).clamp(0.0, 255.0) as u8;
                        out.put_pixel(x, y, Rgba([contrasted, contrasted, contrasted, pixel[3]]));
                    }
                }
                "polaroid" => {
                    // Faded look, warm tint, lifted blacks
                    for (x, y, pixel) in rgba.enumerate_pixels() {
                        let r = (pixel[0] as f32 * 0.9 + 30.0).clamp(0.0, 255.0) as u8;
                        let g = (pixel[1] as f32 * 0.88 + 20.0).clamp(0.0, 255.0) as u8;
                        let b = (pixel[2] as f32 * 0.85 + 15.0).clamp(0.0, 255.0) as u8;
                        out.put_pixel(x, y, Rgba([r, g, b, pixel[3]]));
                    }
                }
                _ => {
                    return err_result(&format!("Unknown film preset: {}", params.preset));
                }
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
// Commands — Auto White Balance (gray world algorithm)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn auto_white_balance(state: State<ImageState>) -> ImageResult {
    let mut current = state.current.lock().unwrap();
    match &*current {
        Some(img) => {
            push_undo(&state, img);
            let rgba = img.to_rgba8();
            let (w, h) = rgba.dimensions();
            let total = (w * h) as f64;
            let mut avg_r = 0.0f64; let mut avg_g = 0.0f64; let mut avg_b = 0.0f64;
            for pixel in rgba.pixels() {
                avg_r += pixel[0] as f64;
                avg_g += pixel[1] as f64;
                avg_b += pixel[2] as f64;
            }
            avg_r /= total; avg_g /= total; avg_b /= total;
            let avg_gray = (avg_r + avg_g + avg_b) / 3.0;
            let kr = if avg_r > 0.0 { avg_gray / avg_r } else { 1.0 };
            let kg = if avg_g > 0.0 { avg_gray / avg_g } else { 1.0 };
            let kb = if avg_b > 0.0 { avg_gray / avg_b } else { 1.0 };
            let mut out = ImageBuffer::new(w, h);
            for (x, y, pixel) in rgba.enumerate_pixels() {
                out.put_pixel(x, y, Rgba([
                    (pixel[0] as f64 * kr).clamp(0.0, 255.0) as u8,
                    (pixel[1] as f64 * kg).clamp(0.0, 255.0) as u8,
                    (pixel[2] as f64 * kb).clamp(0.0, 255.0) as u8,
                    pixel[3],
                ]));
            }
            let result = DynamicImage::ImageRgba8(out);
            let r = ok_result(&result);
            *current = Some(result);
            r
        }
        None => err_result("No image loaded"),
    }
}
