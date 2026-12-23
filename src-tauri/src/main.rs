// Commands of JyutPen: compile the vocabulary list with the bundled
// Tectonic, read and write lesson and corrections files chosen in dialogs, and
// find the fonts the teacher installed that the app may not include.
// Prevents an additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{collections::BTreeSet, fs, io::{Read, Write}, path::{Path, PathBuf}, process::Command, time::Duration};

use serde::{Deserialize, Serialize};
use tauri::{async_runtime::Mutex, AppHandle, Manager, State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

/// Exports share one job directory, so they run one at a time.
#[derive(Default)]
struct ExportLock(Mutex<()>);

#[derive(Serialize)]
struct Exported {
    path: Option<String>,
    /// characters the log reports as missing from the chosen fonts
    missing: BTreeSet<String>,
    /// something is taller than its page, so its end is not in the PDF
    cut: bool,
}

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

/// A file name from a lesson title: only the characters no file system allows are removed.
fn file_name(title: &str, ext: &str) -> String {
    let name: String = title
        .chars()
        .filter(|c| !c.is_control() && !r#"\/:*?"<>|"#.contains(*c))
        .collect();
    let name = name.trim().trim_end_matches('.');
    format!("{}.{ext}", if name.is_empty() { "lesson" } else { name })
}

fn with_ext(mut path: PathBuf, ext: &str) -> PathBuf {
    if path.extension().is_none_or(|e| !e.eq_ignore_ascii_case(ext)) {
        let name = format!("{}.{ext}", path.file_name().unwrap_or_default().to_string_lossy());
        path.set_file_name(name);
    }
    path
}

/// Writes a file whole or not at all: beside it first, then renamed over it, so a
/// crash or a full disk leaves the old file as it was.
fn write_file(dest: &Path, contents: &str) -> std::io::Result<()> {
    // through a link, the file it points to is replaced and not the link
    let dest = fs::canonicalize(dest).unwrap_or_else(|_| dest.to_path_buf());
    let part = dest.with_file_name(format!(".jyutpen-{}.part", std::process::id()));
    let written = (|| {
        let mut file = fs::File::create(&part)?;
        file.write_all(contents.as_bytes())?;
        if let Ok(old) = fs::metadata(&dest) {
            file.set_permissions(old.permissions())?;
        }
        file.sync_all()?;
        drop(file);
        fs::rename(&part, &dest)
    })();
    if written.is_err() {
        let _ = fs::remove_file(&part);
    }
    written
}

/// The store plugin writes its files in place and reads a damaged one as empty.
/// So each start keeps a copy of a whole file, and puts it back in place of one
/// that is not JSON (kept as .damaged).
// ponytail: what was stored after the last start is lost with the file; write
// the stores through write_file if that matters
fn guard_store(path: &Path) {
    let whole = |p: &Path| {
        fs::read_to_string(p).ok().filter(|t| serde_json::from_str::<serde_json::Map<String, serde_json::Value>>(t).is_ok())
    };
    let backup = path.with_extension("json.bak");
    if let Some(text) = whole(path) {
        let _ = write_file(&backup, &text);
    } else if path.exists() && fs::rename(path, path.with_extension("json.damaged")).is_ok() {
        if let Some(text) = whole(&backup) {
            let _ = write_file(path, &text);
        }
    }
}

/// The largest lesson file that is read; a long lesson has some 100 kB.
const MAX_LESSON: u64 = 16 << 20;

fn is_lesson(path: &str) -> bool {
    path.to_lowercase().ends_with(".jyutlesson")
}

fn read_lesson(path: &Path) -> Result<String, String> {
    let mut text = String::new();
    fs::File::open(path).map_err(err)?.take(MAX_LESSON + 1).read_to_string(&mut text).map_err(err)?;
    if text.len() as u64 > MAX_LESSON {
        return Err("it is too large to be a lesson".into());
    }
    Ok(text)
}

/// Whether the log reports something taller than its page (a table row cannot break).
fn is_cut(log: &str) -> bool {
    log.contains("Overfull \\vbox")
}

fn missing_chars(log: &str) -> BTreeSet<String> {
    log.lines()
        .filter_map(|l| l.split("Missing character: There is no ").nth(1))
        .filter_map(|rest| rest.chars().next().map(String::from))
        .collect()
}

/// A font of py/fonts.json that the teacher installs ("system"), found by its
/// PostScript name; `file` is the name it is copied under next to the lesson.
#[derive(Deserialize)]
struct SystemFontRef {
    postscript: String,
    hint: String,
    file: String,
}

#[derive(Serialize)]
struct SystemFont {
    path: String,
    /// the code points the font has a glyph for
    ranges: Vec<(u32, u32)>,
}

/// The folders fonts are installed in, for all users and for this one.
fn font_dirs() -> Vec<PathBuf> {
    let var = |k| std::env::var_os(k).map(PathBuf::from);
    if cfg!(windows) {
        let windows = var("WINDIR").unwrap_or_else(|| PathBuf::from(r"C:\Windows"));
        [Some(windows.join("Fonts")), var("LOCALAPPDATA").map(|d| d.join(r"Microsoft\Windows\Fonts"))]
    } else {
        [Some(PathBuf::from("/Library/Fonts")), var("HOME").map(|d| d.join("Library/Fonts"))]
    }
    .into_iter()
    .flatten()
    .collect()
}

/// The installed font file with this PostScript name.
fn find_font(postscript: &str, hint: &str) -> Option<(PathBuf, Vec<u8>)> {
    find_font_in(font_dirs(), postscript, hint)
}

/// The font file with this PostScript name in `dirs`. Only the files whose name
/// contains `hint` (letters and digits, in any case) are read, two folders deep.
fn find_font_in(dirs: Vec<PathBuf>, postscript: &str, hint: &str) -> Option<(PathBuf, Vec<u8>)> {
    let squash = |s: &str| s.chars().filter(char::is_ascii_alphanumeric).collect::<String>().to_ascii_lowercase();
    let hint = squash(hint);
    let mut dirs: Vec<(PathBuf, u8)> = dirs.into_iter().map(|d| (d, 0)).collect();
    while let Some((dir, depth)) = dirs.pop() {
        for entry in fs::read_dir(&dir).into_iter().flatten().flatten() {
            let path = entry.path();
            if path.is_dir() {
                if depth < 2 {
                    dirs.push((path, depth + 1));
                }
            } else if squash(&entry.file_name().to_string_lossy()).contains(&hint) {
                if let Ok(data) = fs::read(&path) {
                    if postscript_name(&data).as_deref() == Some(postscript) {
                        return Some((path, data));
                    }
                }
            }
        }
    }
    None
}

fn postscript_name(data: &[u8]) -> Option<String> {
    let face = ttf_parser::Face::parse(data, 0).ok()?;
    face.names().into_iter().filter(|n| n.name_id == ttf_parser::name_id::POST_SCRIPT_NAME).find_map(|n| n.to_string())
}

/// The code points the font maps to a glyph, as ranges.
fn code_point_ranges(data: &[u8]) -> Vec<(u32, u32)> {
    let mut cps = BTreeSet::new();
    if let Ok(face) = ttf_parser::Face::parse(data, 0) {
        for table in face.tables().cmap.into_iter().flat_map(|c| c.subtables) {
            if table.is_unicode() {
                table.codepoints(|c| {
                    if table.glyph_index(c).is_some_and(|g| g.0 != 0) {
                        cps.insert(c);
                    }
                });
            }
        }
    }
    let mut ranges: Vec<(u32, u32)> = vec![];
    for c in cps {
        match ranges.last_mut() {
            Some(r) if r.1 + 1 == c => r.1 = c,
            _ => ranges.push((c, c)),
        }
    }
    ranges
}

/// Where an installed font is and what it covers, or None if it is not installed.
#[tauri::command]
async fn system_font(postscript: String, hint: String) -> Option<SystemFont> {
    let (path, data) = find_font(&postscript, &hint)?;
    Some(SystemFont { path: path.display().to_string(), ranges: code_point_ranges(&data) })
}

/// The bytes of an installed font, for the window to show it.
#[tauri::command]
async fn system_font_data(postscript: String, hint: String) -> Result<tauri::ipc::Response, String> {
    let (_, data) = find_font(&postscript, &hint).ok_or(format!("{postscript} is not installed"))?;
    Ok(tauri::ipc::Response::new(data))
}

fn tail(text: &str) -> String {
    let lines: Vec<&str> = text.lines().filter(|l| !l.trim().is_empty()).collect();
    lines[lines.len().saturating_sub(12)..].join("\n")
}

/// The folder in the cache where PDFs are made. A self-test, which runs beside an
/// open app or another self-test, has one of its own and removes it at the end.
fn job_name() -> String {
    self_test_report().map_or("job".into(), |_| format!("self-test-{}", std::process::id()))
}

/// Removes the copies of installed fonts from the job folder, which holds no other font.
fn remove_fonts(job: &Path) {
    for entry in fs::read_dir(job).into_iter().flatten().flatten() {
        let path = entry.path();
        let ext = path.extension().map(|e| e.to_string_lossy().to_ascii_lowercase());
        if matches!(ext.as_deref(), Some("otf" | "ttf" | "otc" | "ttc")) {
            let _ = fs::remove_file(path);
        }
    }
}

/// Compiles `tex` with the bundled Tectonic in the app's cache folder and
/// returns the PDF, the characters the log reports as missing from the chosen fonts and
/// whether something was cut off at the end of a page.
/// The installed fonts it uses are copied next to the lesson for this compile only
/// (callers hold the ExportLock, so no other compile uses the folder meanwhile).
async fn compile(app: &AppHandle, tex: String, fonts: &[SystemFontRef]) -> Result<(PathBuf, BTreeSet<String>, bool), String> {
    let cache = app.path().app_cache_dir().map_err(err)?;
    let job = cache.join(job_name());
    fs::create_dir_all(&job).map_err(err)?;
    remove_fonts(&job);
    let result = async {
        for f in fonts {
            let name = Path::new(&f.file).file_name().filter(|n| *n == f.file.as_str());
            let (Some(name), Some((_, data))) = (name, find_font(&f.postscript, &f.hint)) else {
                return Err(format!("{} is not installed on this computer.", f.postscript));
            };
            fs::write(job.join(name), data).map_err(err)?;
        }
        run_tectonic(app, &cache, &job, tex).await
    }
    .await;
    remove_fonts(&job);
    result
}

async fn run_tectonic(app: &AppHandle, cache: &Path, job: &Path, tex: String) -> Result<(PathBuf, BTreeSet<String>, bool), String> {
    let source = job.join("lesson.tex");
    let pdf = job.join("lesson.pdf");
    fs::write(&source, tex).map_err(err)?;
    let _ = fs::remove_file(&pdf);
    // the sidecar sits next to the app's executable (tectonic.exe on Windows);
    // tauri's current_exe resolves a symlinked exe, as the shell plugin did
    let exe = tauri::utils::platform::current_exe().map_err(err)?;
    let mut tectonic = Command::new(exe.with_file_name(format!("tectonic{}", std::env::consts::EXE_SUFFIX)));
    // the relative bundle path, resolved from the resource dir, avoids Tectonic
    // reading a Windows path such as C:\... as a URL
    tectonic
        .current_dir(app.path().resource_dir().map_err(err)?)
        .env("TECTONIC_CACHE_DIR", cache.join("tectonic"))
        .args(["-b", "texbundle", "--untrusted", "--chatter", "minimal", "--keep-logs"])
        .arg(&source);
    // no console window flashing up on Windows (CREATE_NO_WINDOW)
    #[cfg(windows)]
    std::os::windows::process::CommandExt::creation_flags(&mut tectonic, 0x0800_0000);
    let out = tauri::async_runtime::spawn_blocking(move || tectonic.output())
        .await
        .map_err(err)?
        .map_err(err)?;
    if !out.status.success() || !pdf.exists() {
        // Tectonic ends with a generic "caused by" line; the cause is its first "error:" line
        let stderr = String::from_utf8_lossy(&out.stderr);
        let cause = stderr.lines().find(|l| l.starts_with("error:")).unwrap_or("");
        return Err(format!("The PDF could not be made:\n{}\n{cause}", tail(&stderr)));
    }
    // TeX breaks long log lines between bytes, so the log may not be valid UTF-8
    let log = fs::read(job.join("lesson.log")).unwrap_or_default();
    let log = String::from_utf8_lossy(&log);
    Ok((pdf, missing_chars(&log), is_cut(&log)))
}

#[tauri::command]
async fn export_pdf(
    app: AppHandle,
    window: WebviewWindow,
    lock: State<'_, ExportLock>,
    tex: String,
    name: String,
    fonts: Vec<SystemFontRef>,
) -> Result<Exported, String> {
    let _one = lock.0.lock().await;
    let (pdf, missing, cut) = compile(&app, tex, &fonts).await?;
    let Some(dest) = app
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter("PDF", &["pdf"])
        .set_file_name(file_name(&name, "pdf"))
        .blocking_save_file()
    else {
        return Ok(Exported { path: None, missing, cut });
    };
    let dest = with_ext(dest.into_path().map_err(err)?, "pdf");
    fs::copy(&pdf, &dest).map_err(err)?;
    let shown = dest.display().to_string();
    // the PDF is saved, whether or not this computer has a program that opens it
    let _ = app.opener().open_path(shown.clone(), None::<&str>);
    Ok(Exported { path: Some(shown), missing, cut })
}

/// `--self-test <report file>` on the command line: the window reads a sample
/// lesson, the app compiles it without asking where to save, writes a report
/// to the file and quits with 0 on success (used to check a built app, as in CI).
fn self_test_report() -> Option<PathBuf> {
    let mut args = std::env::args().skip_while(|a| a != "--self-test");
    args.next()?;
    args.next().map(PathBuf::from)
}

#[tauri::command]
fn self_test() -> bool {
    self_test_report().is_some()
}

/// The self-test ends with a report after this long, whatever it waits for (the
/// release workflow stops it after 5 minutes, without one).
const SELF_TEST_LIMIT: Duration = Duration::from_secs(240);

/// Notes in the report file how far the self-test has come. The last step stays
/// there when the app hangs or is stopped; a finished report replaces the steps.
#[tauri::command]
fn self_test_step(step: String) {
    if let Some(path) = self_test_report() {
        if let Ok(mut file) = fs::OpenOptions::new().create(true).append(true).open(path) {
            let _ = writeln!(file, "step: {step}");
        }
    }
}

/// A TeX source of the self-test, with the installed fonts it uses.
#[derive(Deserialize)]
struct SelfTestJob {
    tex: String,
    fonts: Vec<SystemFontRef>,
}

#[tauri::command]
async fn self_test_done(
    app: AppHandle,
    lock: State<'_, ExportLock>,
    mut report: String,
    jobs: Option<Vec<SelfTestJob>>,
) -> Result<(), String> {
    let Some(path) = self_test_report() else {
        return Err("not in self-test mode".into());
    };
    let _one = lock.0.lock().await;
    let mut ok = jobs.is_some();
    if let Some(window) = app.get_webview_window("main") {
        let (fits, how) = fits_screen(&window);
        report.push_str(&format!("\nwindow: {how}"));
        ok &= fits;
    }
    for job in jobs.unwrap_or_default() {
        self_test_step("compile".into());
        let files: Vec<String> = job.fonts.iter().map(|f| f.file.clone()).collect();
        match compile(&app, job.tex, &job.fonts).await {
            Ok((pdf, missing, _)) => {
                // an installed font was loaded by TeX (fontspec logs its file) and its copy is gone again
                let dir = pdf.parent().unwrap_or(Path::new("."));
                let log = fs::read_to_string(dir.join("lesson.log")).unwrap_or_default();
                let used = files.iter().all(|f| log.contains(f.as_str()));
                let removed = files.iter().all(|f| !dir.join(f).exists());
                ok &= used && removed;
                report.push_str(&format!(
                    "\npdf{}: {} ({} bytes), missing glyphs: {}{}",
                    if files.is_empty() { String::new() } else { format!(" with {}", files.join(", ")) },
                    pdf.display(),
                    fs::metadata(&pdf).map_or(0, |m| m.len()),
                    missing.len(),
                    match (files.is_empty(), used, removed) {
                        (true, ..) => "",
                        (false, true, true) => ", the font was used and its copy removed",
                        (false, false, _) => ", the font was NOT used",
                        (false, true, false) => ", the copy of the font was NOT removed",
                    }
                ));
            }
            Err(e) => {
                ok = false;
                report.push_str(&format!("\ncompile failed: {e}"));
            }
        }
    }
    if let Ok(cache) = app.path().app_cache_dir() {
        let _ = fs::remove_dir_all(cache.join(job_name()));
    }
    report.push_str(if ok { "\nself-test ok\n" } else { "\nself-test FAILED\n" });
    fs::write(&path, report).map_err(err)?;
    app.exit(if ok { 0 } else { 1 });
    Ok(())
}

/// Whether the window's content lies within the usable part of its screen
/// (without the taskbar or the Dock), with the sizes, for the self-test.
fn fits_screen(window: &WebviewWindow) -> (bool, String) {
    let (Ok(Some(monitor)), Ok(pos), Ok(size)) = (window.current_monitor(), window.inner_position(), window.inner_size()) else {
        return (true, "no screen information".into());
    };
    let area = monitor.work_area();
    let fits = pos.x >= area.position.x
        && pos.y >= area.position.y
        && pos.x + size.width as i32 <= area.position.x + area.size.width as i32
        && pos.y + size.height as i32 <= area.position.y + area.size.height as i32;
    let how = format!("{}x{} at ({}, {}) in a {}x{} area at ({}, {}), {}", size.width, size.height, pos.x, pos.y,
        area.size.width, area.size.height, area.position.x, area.position.y, if fits { "fits" } else { "does not fit" });
    (fits, how)
}

/// Reads the recent lesson at `path`, or one chosen in a dialog. Only .jyutlesson
/// files are read by path.
#[tauri::command]
async fn open_lesson(app: AppHandle, window: WebviewWindow, path: Option<String>) -> Result<Option<(String, String)>, String> {
    let path = match path {
        Some(p) if is_lesson(&p) => PathBuf::from(p),
        Some(_) => return Err("it is not a lesson file".into()),
        None => match app
            .dialog()
            .file()
            .set_parent(&window)
            .add_filter("Lesson", &["jyutlesson"])
            .blocking_pick_file()
        {
            Some(p) => p.into_path().map_err(err)?,
            None => return Ok(None),
        },
    };
    let text = read_lesson(&path)?;
    Ok(Some((path.display().to_string(), text)))
}

/// Writes the lesson to `path` (a lesson file opened or saved before) or to a
/// path chosen in a dialog. Only .jyutlesson files are ever written.
#[tauri::command]
async fn save_lesson(
    app: AppHandle,
    window: WebviewWindow,
    contents: String,
    name: String,
    path: Option<String>,
) -> Result<Option<String>, String> {
    let known = path.filter(|p| is_lesson(p));
    let dest = match known {
        Some(p) => PathBuf::from(p),
        None => match app
            .dialog()
            .file()
            .set_parent(&window)
            .add_filter("Lesson", &["jyutlesson"])
            .set_file_name(file_name(&name, "jyutlesson"))
            .blocking_save_file()
        {
            Some(p) => with_ext(p.into_path().map_err(err)?, "jyutlesson"),
            None => return Ok(None),
        },
    };
    write_file(&dest, &contents).map_err(err)?;
    Ok(Some(dest.display().to_string()))
}

#[tauri::command]
async fn export_corrections(
    app: AppHandle,
    window: WebviewWindow,
    contents: String,
    name: String,
) -> Result<Option<String>, String> {
    let Some(dest) = app
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter("JSON", &["json"])
        .set_file_name(file_name(name.trim_end_matches(".json"), "json"))
        .blocking_save_file()
    else {
        return Ok(None);
    };
    let dest = with_ext(dest.into_path().map_err(err)?, "json");
    write_file(&dest, &contents).map_err(err)?;
    let _ = app.opener().reveal_item_in_dir(&dest);
    Ok(Some(dest.display().to_string()))
}

/// The icon of the running app, one of the marks of src-tauri/icons/marks: in the Dock on
/// macOS (the bundle keeps mark A, so Finder and Launchpad show A), in the taskbar and
/// the title bar on Windows. "A" goes back to the bundle's own icon.
#[tauri::command]
fn set_app_icon(app: AppHandle, mark: String) -> Result<(), String> {
    let (dock, square): (&[u8], &[u8]) = match mark.as_str() {
        "A" => (include_bytes!("../icons/marks/A.png"), include_bytes!("../icons/marks/A-square.png")),
        "B" => (include_bytes!("../icons/marks/B.png"), include_bytes!("../icons/marks/B-square.png")),
        "E" => (include_bytes!("../icons/marks/E.png"), include_bytes!("../icons/marks/E-square.png")),
        "G" => (include_bytes!("../icons/marks/G.png"), include_bytes!("../icons/marks/G-square.png")),
        _ => return Err(format!("no icon {mark}")),
    };
    #[cfg(target_os = "macos")]
    {
        let _ = square;
        let default = mark == "A";
        app.run_on_main_thread(move || {
            use objc2::{AllocAnyThread, MainThreadMarker};
            use objc2_app_kit::{NSApplication, NSImage};
            let mtm = MainThreadMarker::new().expect("main thread");
            let image = (!default)
                .then(|| NSImage::initWithData(NSImage::alloc(), &objc2_foundation::NSData::with_bytes(dock)))
                .flatten();
            // SAFETY: on the main thread; None restores the bundle's icon
            unsafe { NSApplication::sharedApplication(mtm).setApplicationIconImage(image.as_deref()) };
        })
        .map_err(err)
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = dock;
        let window = app.get_webview_window("main").ok_or("no window")?;
        window.set_icon(tauri::image::Image::from_bytes(square).map_err(err)?).map_err(err)
    }
}

/// Why this copy of the app cannot replace itself with an update, if it cannot:
/// macOS runs an app opened from a disk image or from Downloads before it was
/// moved (App Translocation) from a read-only place.
#[tauri::command]
fn update_blocked() -> Option<String> {
    let exe = std::env::current_exe().ok()?;
    let path = exe.to_string_lossy();
    (cfg!(target_os = "macos") && (path.contains("/AppTranslocation/") || path.starts_with("/Volumes/")))
        .then(|| "JyutPen is running from the disk image or from where it was downloaded. Move it to Applications, open it from there and update again.".into())
}

/// The licences of the app and of all it contains (scripts/vendor.mjs), in the program for text files.
#[tauri::command]
fn open_licences(app: AppHandle) -> Result<(), String> {
    let file = app.path().resource_dir().map_err(err)?.join("LICENCES.txt");
    app.opener().open_path(file.display().to_string(), None::<&str>).map_err(err)
}

/// The page of the newest release, in the browser (a fixed address, so the
/// window needs no permission to open links).
#[tauri::command]
fn open_release_page(app: AppHandle) -> Result<(), String> {
    app.opener()
        .open_url("https://github.com/Beyond3345/JyutPen/releases/latest", None::<&str>)
        .map_err(err)
}

/// The usual menu of macOS with an Undo and a Redo of our own: the system's go to the web
/// view's undo stack, which knows the typing but not the corrections of a lesson.
#[cfg(target_os = "macos")]
fn edit_menu(app: &AppHandle) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::{Menu, MenuItem};
    let menu = Menu::default(app)?;
    for item in menu.items()? {
        let Some(edit) = item.as_submenu().filter(|m| m.text().is_ok_and(|t| t == "Edit")) else { continue };
        edit.remove_at(0)?;
        edit.remove_at(0)?;
        edit.insert_items(
            &[
                &MenuItem::with_id(app, "undo", "Undo", true, Some("Cmd+Z"))?,
                &MenuItem::with_id(app, "redo", "Redo", true, Some("Shift+Cmd+Z"))?,
            ],
            0,
        )?;
    }
    Ok(menu)
}

/// Sends Undo and Redo to the window (App.svelte), or on to a file dialog in front of it.
#[cfg(target_os = "macos")]
fn on_edit_menu(app: &AppHandle, event: tauri::menu::MenuEvent) {
    use tauri::Emitter;
    let back = match event.id().as_ref() {
        "undo" => true,
        "redo" => false,
        _ => return,
    };
    let (Some(window), Some(mtm)) = (app.get_webview_window("main"), objc2::MainThreadMarker::new()) else { return };
    let program = objc2_app_kit::NSApplication::sharedApplication(mtm);
    if window.is_focused().unwrap_or(true) || program.keyWindow().is_none() {
        let _ = window.emit("undo", back);
    } else {
        let action = if back { objc2::sel!(undo:) } else { objc2::sel!(redo:) };
        // SAFETY: both actions take the sender, here nil
        unsafe { program.sendAction_to_from(action, None, None) };
    }
}

/// Gives the keyboard back to the web view: when a window leaves full screen, tao makes the
/// view that wry has replaced the first responder, so no key reached the page until a click.
/// tao does so in a block it queues before the last Resized; this one runs after it. Where
/// the web view has the keyboard already, as in any other resize, nothing changes.
#[cfg(target_os = "macos")]
fn on_window_event(window: &tauri::Window, event: &tauri::WindowEvent) {
    if let (tauri::WindowEvent::Resized(_), Some(w)) = (event, window.get_webview_window(window.label())) {
        dispatch2::DispatchQueue::main().exec_async(move || {
            let _ = AsRef::<tauri::Webview>::as_ref(&w).set_focus();
        });
    }
}

fn main() {
    let mut builder = tauri::Builder::default();
    // one copy at a time: two would overwrite each other's draft, history and PDF
    // (the self-test runs beside an open app)
    if !std::env::args().any(|a| a == "--self-test") {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }));
    }
    #[cfg(target_os = "macos")]
    {
        builder = builder.menu(edit_menu).on_menu_event(on_edit_menu).on_window_event(on_window_event);
    }
    builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .manage(ExportLock::default())
        .setup(|app| {
            // before the window reads them; not beside an open app, which may be writing them
            if let (Ok(data), None) = (app.path().app_data_dir(), self_test_report()) {
                for name in ["settings.json", "corrections.json"] {
                    guard_store(&data.join(name));
                }
            }
            if let Some(path) = self_test_report() {
                let _ = fs::remove_file(path);
                self_test_step("the app started, the window did not answer yet".into());
                std::thread::spawn(|| {
                    std::thread::sleep(SELF_TEST_LIMIT);
                    self_test_step(format!("none for the rest of {} s\nself-test FAILED", SELF_TEST_LIMIT.as_secs()));
                    std::process::exit(2);
                });
            }
            // a copy of an installed font left by a compile the app did not finish
            if let Ok(cache) = app.path().app_cache_dir() {
                remove_fonts(&cache.join(job_name()));
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            set_app_icon,
            update_blocked,
            open_release_page,
            open_licences,
            export_pdf,
            system_font,
            system_font_data,
            open_lesson,
            save_lesson,
            export_corrections,
            self_test,
            self_test_step,
            self_test_done
        ])
        .run(tauri::generate_context!())
        .expect("error while running JyutPen");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_and_logs() {
        assert_eq!(file_name("第一課: 飲茶?", "pdf"), "第一課 飲茶.pdf");
        assert_eq!(file_name(" / ", "pdf"), "lesson.pdf");
        assert_eq!(with_ext(PathBuf::from("a/b"), "pdf"), PathBuf::from("a/b.pdf"));
        assert_eq!(with_ext(PathBuf::from("a/b.PDF"), "pdf"), PathBuf::from("a/b.PDF"));
        let log = "Missing character: There is no 𢯎 (U+22BCE) in font I.Ming!\nok\n\
                   Missing character: There is no 𢯎 (U+22BCE) in font Noto!";
        assert_eq!(missing_chars(log), BTreeSet::from(["𢯎".to_string()]));
        assert!(is_cut("Overfull \\vbox (350.0pt too high) has occurred while \\output is active []"));
        assert!(!is_cut("Overfull \\hbox (3.0pt too wide) in paragraph"));
    }

    #[test]
    fn files_are_replaced_whole() {
        let dir = std::env::temp_dir().join(format!("jyutpen-test-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let file = dir.join("第一課.jyutlesson");
        write_file(&file, "one").unwrap();
        write_file(&file, "two").unwrap();
        assert_eq!(read_lesson(&file).unwrap(), "two");
        // a failed write (here onto a folder) leaves nothing behind
        let folder = dir.join("folder");
        fs::create_dir(&folder).unwrap();
        assert!(write_file(&folder, "x").is_err());
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 2);
        fs::File::create(&file).unwrap().set_len(MAX_LESSON + 1).unwrap();
        assert!(read_lesson(&file).is_err());
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn damaged_store_comes_back() {
        let dir = std::env::temp_dir().join(format!("jyutpen-store-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let file = dir.join("settings.json");
        guard_store(&file);
        assert!(!file.exists());
        fs::write(&file, r#"{"a":1}"#).unwrap();
        guard_store(&file);
        fs::write(&file, r#"{"a":"#).unwrap();
        guard_store(&file);
        assert_eq!(fs::read_to_string(&file).unwrap(), r#"{"a":1}"#);
        assert_eq!(fs::read_to_string(dir.join("settings.json.damaged")).unwrap(), r#"{"a":"#);
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn font_names_and_coverage() {
        // a bundled font stands in for an installed one (scripts/vendor.mjs puts it there)
        let Ok(data) = fs::read("resources/texbundle/AtkinsonHyperlegible-Regular.ttf") else { return };
        assert_eq!(postscript_name(&data).as_deref(), Some("AtkinsonHyperlegible-Regular"));
        let ranges = code_point_ranges(&data);
        assert!(ranges.iter().any(|&(a, b)| a <= 'a' as u32 && 'z' as u32 <= b));
        assert!(ranges.windows(2).all(|w| w[0].1 + 1 < w[1].0));
    }

    #[test]
    fn finds_installed_fonts() {
        // the commercial fonts, when the workspace has a copy (not in git), stand in for installed ones
        let dir = PathBuf::from("../../fonts");
        if !dir.is_dir() {
            return;
        }
        for (postscript, hint) in [("KuMincho-Regular", "KuMincho"), ("PrisonGothic-Md", "PrisonGothic")] {
            let (path, data) = find_font_in(vec![dir.clone()], postscript, hint).expect(postscript);
            assert!(path.extension().is_some_and(|e| e == "otf"));
            assert!(code_point_ranges(&data).iter().any(|&(a, b)| a <= '好' as u32 && '好' as u32 <= b));
        }
        assert!(find_font_in(vec![dir], "KuMincho-Regular", "PrisonGothic").is_none());
    }
}
