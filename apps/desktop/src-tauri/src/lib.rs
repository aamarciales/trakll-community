use tauri::Manager;
use tauri_plugin_deep_link::DeepLinkExt;

fn complete_url_for_platform() -> &'static str {
    #[cfg(target_os = "android")]
    {
        "https://app.trakll.example/desktop-auth/complete?native=android"
    }
    #[cfg(not(target_os = "android"))]
    {
        "https://app.trakll.example/desktop-auth/complete?desktop=1"
    }
}

fn handle_auth_deep_link(app: &tauri::AppHandle, url: &str) {
    let Ok(parsed) = tauri::Url::parse(url) else {
        return;
    };
    if parsed.scheme() != "trakll" || parsed.host_str() != Some("auth") {
        return;
    }
    let Some(ticket) = parsed
        .query_pairs()
        .find(|(key, _)| key == "ticket")
        .map(|(_, value)| value.into_owned())
    else {
        return;
    };
    let mut target = tauri::Url::parse(complete_url_for_platform()).expect("valid auth complete URL");
    target.query_pairs_mut().append_pair("ticket", &ticket);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.navigate(target);
        let _ = window.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .setup(|app| {
            let handle = app.handle().clone();
            if let Some(urls) = app.deep_link().get_current()? {
                for url in urls {
                    handle_auth_deep_link(&handle, url.as_str());
                }
            }
            app.deep_link().on_open_url(move |event| {
                for url in event.urls() {
                    handle_auth_deep_link(&handle, url.as_str());
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
