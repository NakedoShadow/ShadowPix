mod image_engine;
mod deep_engine;

use image_engine::ImageState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(ImageState::default())
        .invoke_handler(tauri::generate_handler![
            // image_engine (19 commands)
            image_engine::open_image,
            image_engine::save_image,
            image_engine::get_image_info,
            image_engine::apply_filter,
            image_engine::crop_image,
            image_engine::resize_image,
            image_engine::rotate_image,
            image_engine::flip_image,
            image_engine::undo_image,
            image_engine::redo_image,
            image_engine::get_undo_state,
            image_engine::get_histogram,
            image_engine::apply_levels,
            image_engine::auto_enhance,
            image_engine::pick_color,
            image_engine::copy_region,
            image_engine::paste_region,
            image_engine::blur_region,
            image_engine::stamp_canvas,
            // deep_engine (11 commands)
            deep_engine::selective_color,
            deep_engine::split_toning,
            deep_engine::channel_mixer,
            deep_engine::add_grain,
            deep_engine::detail_enhance,
            deep_engine::pixelate_region,
            deep_engine::motion_blur,
            deep_engine::chromatic_aberration,
            deep_engine::color_vignette,
            deep_engine::film_emulation,
            deep_engine::auto_white_balance,
        ])
        .run(tauri::generate_context!())
        .expect("Shadow Pix — failed to run application");
}
