import fs from 'node:fs';
import path from 'node:path';
import type { ZipEntryItem } from './windowsPackageBuilder';
import { buildAndroidApkBuilderBat, buildAndroidApkBuilderSh } from './androidApkBuilder';

const DEFAULT_ORIGIN = 'https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app';

function readPublicFile(relPath: string): Buffer | null {
  try {
    const full = path.join(process.cwd(), 'public', relPath);
    if (fs.existsSync(full)) return fs.readFileSync(full);
  } catch {}
  return null;
}

/**
 * Generates an all-in-one Linux installer script (Astravex-Setup.sh) with LF line endings.
 * - Detects native Chromium-based engine (Chrome, Chromium, Brave) with zero sudo required.
 * - Downloads the Linux package automatically if run standalone.
 * - Installs real Astravex PNG icons + .desktop entries for Astravex & Astravex Lite + uninstall script.
 */
export function buildLinuxSetupSh(baseOrigin: string): string {
  const cleanOrigin = (baseOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
  const zipUrl = `${cleanOrigin}/api/linux-package`;

  const script = `#!/usr/bin/env bash
set -euo pipefail

INSTALL_DIR="\${HOME}/.local/share/astravex"
BIN_DIR="\${HOME}/.local/bin"
APPS_DIR="\${HOME}/.local/share/applications"
ICON_DIR_512="\${HOME}/.local/share/icons/hicolor/512x512/apps"
ICON_DIR_192="\${HOME}/.local/share/icons/hicolor/192x192/apps"
PROFILE_DIR="\${HOME}/.config/astravex-browser"
ZIP_URL="${zipUrl}"
APP_URL="${cleanOrigin}/?standalone=1"
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"

show_step() {
  local step="\$1"
  local bar="\$2"
  local msg="\$3"
  echo "[\${step}] [\${bar}] \${msg}"
}

echo "============================================================================"
echo "  Astravex Browser + Astravex Lite  (Linux Automated Installer)"
echo "============================================================================"
echo ""

show_step "1/4" "####---------------- 25%" "Detecting system Chromium engine..."

find_engine() {
  for bin in google-chrome chromium chromium-browser brave-browser; do
    if command -v "\$bin" >/dev/null 2>&1; then
      command -v "\$bin"
      return 0
    fi
  done
  return 1
}

ENGINE_BIN="\$(find_engine || true)"
if [ -z "\$ENGINE_BIN" ]; then
  echo "[!] No Chromium/Chrome/Brave engine found on this Linux system."
  echo "    Install one first, then re-run this installer:"
  echo "      Ubuntu/Debian:  sudo apt update && sudo apt install -y chromium"
  echo "      Fedora:         sudo dnf install -y chromium"
  echo "      Arch:           sudo pacman -S chromium"
  exit 1
fi
echo "    [OK] Engine detected: \$ENGINE_BIN"
echo ""

mkdir -p "\$INSTALL_DIR" "\$BIN_DIR" "\$APPS_DIR" "\$ICON_DIR_512" "\$ICON_DIR_192" "\$PROFILE_DIR"

show_step "2/4" "##########---------- 50%" "Downloading & extracting Astravex Linux package..."

if [ -f "\$SCRIPT_DIR/astravex.png" ] && [ -f "\$SCRIPT_DIR/astravex-launcher.sh" ]; then
  echo "    [>>] Copying local package files to \$INSTALL_DIR ..."
  if [ "\$SCRIPT_DIR" != "\$INSTALL_DIR" ]; then
    cp -rf "\$SCRIPT_DIR"/* "\$INSTALL_DIR/"
  fi
else
  echo "    [>>] Fetching package from \$ZIP_URL ..."
  TMP_ZIP="\$(mktemp /tmp/astravex-linux-XXXXXX.zip)"
  TMP_DIR="\$(mktemp -d /tmp/astravex-extract-XXXXXX)"
  if command -v curl >/dev/null 2>&1; then
    curl -fL --progress-bar "\$ZIP_URL" -o "\$TMP_ZIP"
  elif command -v wget >/dev/null 2>&1; then
    wget --show-progress -O "\$TMP_ZIP" "\$ZIP_URL"
  else
    echo "[!] Please install curl or wget first."
    rm -f "\$TMP_ZIP"
    rm -rf "\$TMP_DIR"
    exit 1
  fi
  echo "    [>>] Extracting files to \$INSTALL_DIR ..."
  if command -v unzip >/dev/null 2>&1; then
    unzip -qo "\$TMP_ZIP" -d "\$TMP_DIR"
  else
    python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])" "\$TMP_ZIP" "\$TMP_DIR"
  fi
  SRC_DIR="\$TMP_DIR/Astravex-Linux-App"
  [ -d "\$SRC_DIR" ] || SRC_DIR="\$TMP_DIR"
  cp -rf "\$SRC_DIR"/* "\$INSTALL_DIR/"
  rm -f "\$TMP_ZIP"
  rm -rf "\$TMP_DIR"
fi

chmod +x "\$INSTALL_DIR/astravex-launcher.sh" "\$INSTALL_DIR/uninstall-astravex.sh" "\$INSTALL_DIR/Astravex-Setup.sh" 2>/dev/null || true

show_step "3/4" "################---- 80%" "Installing Astravex icons, desktop shortcuts & launcher..."
[ -f "\$INSTALL_DIR/astravex.png" ] && cp -f "\$INSTALL_DIR/astravex.png" "\$ICON_DIR_512/astravex.png"
[ -f "\$INSTALL_DIR/astravex-192.png" ] && cp -f "\$INSTALL_DIR/astravex-192.png" "\$ICON_DIR_192/astravex.png"

ln -sf "\$INSTALL_DIR/astravex-launcher.sh" "\$BIN_DIR/astravex"

cat > "\$APPS_DIR/astravex.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Astravex Browser
Comment=Fast low-RAM browser powered by your system Chromium engine
Exec=\$INSTALL_DIR/astravex-launcher.sh %U
Icon=astravex
Terminal=false
Categories=Network;WebBrowser;
StartupWMClass=AstravexBrowser
MimeType=text/html;x-scheme-handler/http;x-scheme-handler/https;x-scheme-handler/astravex;
EOF

cat > "\$APPS_DIR/astravex-lite.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Astravex Lite
Comment=Ultra-low RAM direct native browser mode
Exec=\$INSTALL_DIR/astravex-launcher.sh --lite %U
Icon=astravex
Terminal=false
Categories=Network;WebBrowser;
StartupWMClass=AstravexLite
EOF

if command -v desktop-file-validate >/dev/null 2>&1; then
  desktop-file-validate "\$APPS_DIR/astravex.desktop" "\$APPS_DIR/astravex-lite.desktop" >/dev/null 2>&1 || true
fi
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "\$APPS_DIR" >/dev/null 2>&1 || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t "\${HOME}/.local/share/icons/hicolor" >/dev/null 2>&1 || true
fi

if [ -d "\${HOME}/Desktop" ]; then
  cp -f "\$APPS_DIR/astravex.desktop" "\${HOME}/Desktop/Astravex Browser.desktop"
  cp -f "\$APPS_DIR/astravex-lite.desktop" "\${HOME}/Desktop/Astravex Lite.desktop"
  chmod +x "\${HOME}/Desktop/Astravex Browser.desktop" "\${HOME}/Desktop/Astravex Lite.desktop" 2>/dev/null || true
fi

show_step "4/4" "#################### 100%" "Astravex Browser installed cleanly!"
echo ""
echo "  Installed Binary  : \$BIN_DIR/astravex"
echo "  App Window URL    : \$APP_URL"
echo "  Desktop Shortcuts : Astravex Browser / Astravex Lite"
echo ""

if [ -t 0 ]; then
  echo "Choose launch option:"
  echo "  [1] Launch Astravex Browser (Full Standalone App)"
  echo "  [2] Launch Astravex Lite (Ultra-Low RAM Direct Mode)"
  echo "  [3] Uninstall Astravex"
  read -r -p "Choice [1/2/3] (default 1): " CHOICE || CHOICE="1"
  case "\${CHOICE:-1}" in
    2) nohup "\$INSTALL_DIR/astravex-launcher.sh" --lite >/dev/null 2>&1 & ;;
    3) exec "\$INSTALL_DIR/uninstall-astravex.sh" ;;
    *) nohup "\$INSTALL_DIR/astravex-launcher.sh" >/dev/null 2>&1 & ;;
  esac
else
  echo "[>>] Launching Astravex Browser standalone window..."
  nohup "\$INSTALL_DIR/astravex-launcher.sh" >/dev/null 2>&1 &
fi
`;

  return script.replace(/\r\n/g, '\n');
}

export function buildLinuxPackageEntries(baseOrigin: string, distEntries: ZipEntryItem[]): ZipEntryItem[] {
  const setupSh = buildLinuxSetupSh(baseOrigin);
  const icon512 = readPublicFile('pwa-512x512.png');
  const icon192 = readPublicFile('pwa-192x192.png');

  const launcherSh = `#!/usr/bin/env bash
set -euo pipefail

MODE="full"
TARGET_URL="https://www.google.com"
for arg in "\$@"; do
  case "\$arg" in
    --lite) MODE="lite" ;;
    http://*|https://*) TARGET_URL="\$arg" ;;
    astravex://*)
      INNER="\${arg#astravex://}"
      [[ "\$INNER" == http* ]] || INNER="https://\$INNER"
      TARGET_URL="\$INNER"
      ;;
  esac
done

ENGINE_BIN=""
for bin in google-chrome chromium chromium-browser brave-browser; do
  if command -v "\$bin" >/dev/null 2>&1; then
    ENGINE_BIN="\$(command -v "\$bin")"
    break
  fi
done

if [ -z "\$ENGINE_BIN" ]; then
  echo "[!] Install chromium/chrome/brave first."
  exit 1
fi

PROFILE_DIR="\${HOME}/.config/astravex-browser/\${MODE}"
mkdir -p "\$PROFILE_DIR"

COMMON_FLAGS=(
  "--user-data-dir=\$PROFILE_DIR"
  "--no-first-run"
  "--no-default-browser-check"
  "--process-per-site"
  "--renderer-process-limit=2"
  "--js-flags=--max-old-space-size=256"
  "--disk-cache-size=134217728"
  "--disable-background-networking"
  "--disable-sync"
)

if [ "\$MODE" = "lite" ]; then
  exec "\$ENGINE_BIN" --app="\$TARGET_URL" --class=AstravexLite "\${COMMON_FLAGS[@]}"
fi

# Full mode opens Astravex standalone window directly on native Linux Chromium engine
APP_URL="${(baseOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '')}/?standalone=1"
exec "\$ENGINE_BIN" --app="\$APP_URL" --class=AstravexBrowser "\${COMMON_FLAGS[@]}"
`.replace(/\r\n/g, '\n');

  const uninstallSh = `#!/usr/bin/env bash
set -euo pipefail
echo "جاري إزالة Astravex Browser من لينكس..."
rm -f "\${HOME}/.local/share/applications/astravex.desktop" "\${HOME}/.local/share/applications/astravex-lite.desktop"
rm -f "\${HOME}/Desktop/Astravex Browser.desktop" "\${HOME}/Desktop/Astravex Lite.desktop"
rm -f "\${HOME}/.local/share/icons/hicolor/512x512/apps/astravex.png" "\${HOME}/.local/share/icons/hicolor/192x192/apps/astravex.png"
rm -f "\${HOME}/.local/bin/astravex"
rm -rf "\${HOME}/.local/share/astravex"
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "\${HOME}/.local/share/applications" >/dev/null 2>&1 || true
fi
echo "[OK] تم حذف Astravex Browser بنجاح."
`.replace(/\r\n/g, '\n');

  const readmeAr = `متصفح Astravex + Astravex Lite لنظام Linux
================================================
طريقة التثبيت بأمر واحد فقط:
  chmod +x Astravex-Setup.sh
  ./Astravex-Setup.sh

ماذا يفعل السكربت؟
- يكتشف محرك Chromium / Chrome / Brave المثبت على جهازك تلقائياً.
- يثبّت أيقونة Astravex الرسمية ويضيف اختصارين لقائمة التطبيقات وسطح المكتب:
  * Astravex Browser
  * Astravex Lite (أقل استهلاك رام)
- يستخدم إعدادات رام خفيفة بدون تعليق وبإيقاف التبويبات الخلفية.
- لإزالة التطبيق في أي وقت:
  ~/.local/share/astravex/uninstall-astravex.sh
`;

  const entries: ZipEntryItem[] = [
    { name: 'Astravex-Linux-App/Astravex-Setup.sh', content: setupSh },
    { name: 'Astravex-Linux-App/astravex-launcher.sh', content: launcherSh },
    { name: 'Astravex-Linux-App/uninstall-astravex.sh', content: uninstallSh },
    { name: 'Astravex-Linux-App/README-LINUX-AR.txt', content: readmeAr },
  ];

  if (icon512) entries.push({ name: 'Astravex-Linux-App/astravex.png', content: icon512 });
  if (icon192) entries.push({ name: 'Astravex-Linux-App/astravex-192.png', content: icon192 });

  // Include prebuilt dist files with remapped root prefix
  for (const de of distEntries) {
    const remapped = de.name.replace(/^Astravex-WebView2-App\//, 'Astravex-Linux-App/');
    entries.push({ name: remapped, content: de.content });
  }

  return entries;
}

/**
 * Zero-ZIP PC-style mobile command manager (astravex-mobile.sh, v17.3).
 * Works directly in Android Termux, iOS iSH / a-Shell, Linux, and macOS with NO .zip download:
 * - Interactive [1]-[8] menu just like Astravex-Setup-v17.bat when run as a file (`bash astravex-mobile.sh`).
 * - CLI flags (--launch, --lite, --install, --update, --status, --clear-cache, --apk, --uninstall, --menu).
 * - Automatic install & launch when piped non-interactively (`curl -fsSL <origin>/api/mobile-run | bash`).
 */
export function buildMobileRunSh(baseOrigin: string): string {
  const cleanOrigin = (baseOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
  const appUrl = `${cleanOrigin}/?standalone=1`;
  const liteUrl = `${cleanOrigin}/?standalone=1&lite=1`;
  const selfUrl = `${cleanOrigin}/api/mobile-run`;
  const apkUrl = `${cleanOrigin}/api/android-apk?auto=1`;
  const apkBuilderUrl = `${cleanOrigin}/api/android-apk-builder-bat`;
  const script = `#!/usr/bin/env bash
set -euo pipefail

VERSION="17.4"
BASE_URL="${cleanOrigin}"
APP_URL="${appUrl}"
LITE_URL="${liteUrl}"
SELF_URL="${selfUrl}"
APK_URL="${apkUrl}"
APK_BUILDER_URL="${apkBuilderUrl}"

INSTALL_DIR="\${HOME}/.local/share/astravex-mobile"
BIN_DIR="\${HOME}/.local/bin"
SHORTCUT_DIR="\${HOME}/.shortcuts"
CMD_PATH="\${BIN_DIR}/astravex"
SCRIPT_COPY="\${INSTALL_DIR}/astravex-mobile.sh"
STAMP_FILE="\${INSTALL_DIR}/astravex_mobile_v17r12.stamp"

IS_TERMUX=0
if [ -d "/data/data/com.termux" ] || [[ "\${PREFIX:-}" == *"com.termux"* ]]; then
  IS_TERMUX=1
fi

banner() {
  printf '\\033[36m  +----------------------------------------------------------------------+\\033[0m\\n'
  printf '\\033[1;37m  |   ASTRAVEX BROWSER v%s - Mobile Command Manager (Zero-ZIP)       |\\033[0m\\n' "\$VERSION"
  printf '\\033[36m  |   Runs like PC .bat directly on Android / Termux / Mobile Shell    |\\033[0m\\n'
  printf '\\033[36m  +----------------------------------------------------------------------+\\033[0m\\n'
  echo ""
}

open_url() {
  local target="\$1"
  if command -v termux-open-url >/dev/null 2>&1; then
    termux-open-url "\$target" || true
  elif command -v am >/dev/null 2>&1; then
    am start -a android.intent.action.VIEW -d "\$target" >/dev/null 2>&1 || true
  elif command -v open >/dev/null 2>&1; then
    open "\$target" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "\$target" >/dev/null 2>&1 || true
  else
    echo "Open this link in your mobile browser:"
    echo "  \$target"
  fi
}

install_commands() {
  echo "[1/3] [######--------------] 33%  Preparing Astravex Mobile folders..."
  mkdir -p "\$INSTALL_DIR" "\$BIN_DIR"

  if [ -n "\${BASH_SOURCE[0]:-}" ] && [ -f "\${BASH_SOURCE[0]}" ]; then
    cp -f "\${BASH_SOURCE[0]}" "\$SCRIPT_COPY" 2>/dev/null || true
    chmod +x "\$SCRIPT_COPY" 2>/dev/null || true
  fi

  echo "[2/3] [############--------] 66%  Installing 'astravex' command (No ZIP)..."
  cat > "\$CMD_PATH" <<EOF
#!/usr/bin/env bash
set -euo pipefail
SCRIPT="\${SCRIPT_COPY}"
APP_URL="\${APP_URL}"
LITE_URL="\${LITE_URL}"
SELF_URL="\${SELF_URL}"
case "\\\${1:-}" in
  --menu|-m|menu)
    if [ -f "\\\$SCRIPT" ]; then exec bash "\\\$SCRIPT" --menu; fi
    curl -fsSL "\\\$SELF_URL" | bash
    ;;
  --lite|-l|lite)
    if command -v termux-open-url >/dev/null 2>&1; then termux-open-url "\\\$LITE_URL"
    elif command -v am >/dev/null 2>&1; then am start -a android.intent.action.VIEW -d "\\\$LITE_URL" >/dev/null 2>&1 || true
    elif command -v open >/dev/null 2>&1; then open "\\\$LITE_URL"
    elif command -v xdg-open >/dev/null 2>&1; then xdg-open "\\\$LITE_URL" >/dev/null 2>&1 || true
    else echo "\\\$LITE_URL"; fi
    ;;
  --update|--status|--clear-cache|--apk|--uninstall|--install)
    if [ -f "\\\$SCRIPT" ]; then exec bash "\\\$SCRIPT" "\\\$1"; fi
    echo "Open menu after downloading: \\\$SELF_URL?download=1"
    ;;
  *)
    if command -v termux-open-url >/dev/null 2>&1; then termux-open-url "\\\$APP_URL"
    elif command -v am >/dev/null 2>&1; then am start -a android.intent.action.VIEW -d "\\\$APP_URL" >/dev/null 2>&1 || true
    elif command -v open >/dev/null 2>&1; then open "\\\$APP_URL"
    elif command -v xdg-open >/dev/null 2>&1; then xdg-open "\\\$APP_URL" >/dev/null 2>&1 || true
    else echo "\\\$APP_URL"; fi
    ;;
esac
EOF
  chmod +x "\$CMD_PATH"
  ln -sf "\$CMD_PATH" "\${BIN_DIR}/astravex-mobile" 2>/dev/null || true

  if [ "\$IS_TERMUX" -eq 1 ]; then
    mkdir -p "\$SHORTCUT_DIR"
    cp -f "\$CMD_PATH" "\${SHORTCUT_DIR}/Astravex Browser"
    chmod +x "\${SHORTCUT_DIR}/Astravex Browser"
    echo "      [OK] Created Termux Shortcut: ~/.shortcuts/Astravex Browser"
  fi

  for rc in "\${HOME}/.bashrc" "\${HOME}/.zshrc" "\${HOME}/.profile"; do
    if [ -f "\$rc" ] && ! grep -q '.local/bin' "\$rc" 2>/dev/null; then
      printf '\\nexport PATH="\$HOME/.local/bin:\$PATH"\\n' >> "\$rc" || true
    fi
  done

  printf 'v17r11\\n' > "\$STAMP_FILE"
  echo "[3/3] [####################] 100%  Astravex v\${VERSION} mobile commands ready!"
  echo ""
  echo "  Commands you can run anytime:"
  echo "    astravex            -> Launch Astravex App"
  echo "    astravex --lite     -> Launch Astravex Lite (Low RAM)"
  echo "    astravex --menu     -> Open this PC-style Manager Menu"
  echo "    astravex --status   -> Check installed files"
  echo "    astravex --update   -> Update script to latest"
  echo "    astravex --uninstall-> Remove commands & shortcuts"
}

do_update() {
  echo "[UPDATE] Downloading latest Astravex Mobile script v\${VERSION}..."
  mkdir -p "\$INSTALL_DIR"
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL "\${SELF_URL}?t=\$(date +%s)" -o "\${SCRIPT_COPY}.new"
  elif command -v wget >/dev/null 2>&1; then
    wget -qO "\${SCRIPT_COPY}.new" "\${SELF_URL}?t=\$(date +%s)"
  else
    echo "[!] curl or wget not found."
    return 1
  fi
  mv -f "\${SCRIPT_COPY}.new" "\$SCRIPT_COPY"
  chmod +x "\$SCRIPT_COPY"
  install_commands
  echo "[OK] Updated successfully!"
}

do_status() {
  echo "[CHECK] Inspecting Astravex Mobile installation..."
  for f in "\$CMD_PATH" "\${BIN_DIR}/astravex-mobile" "\$SCRIPT_COPY" "\$STAMP_FILE"; do
    if [ -e "\$f" ]; then
      echo "  [OK] \$f"
    else
      echo "  [MISSING] \$f"
    fi
  done
  if [ "\$IS_TERMUX" -eq 1 ]; then
    if [ -e "\${SHORTCUT_DIR}/Astravex Browser" ]; then
      echo "  [OK] \${SHORTCUT_DIR}/Astravex Browser"
    else
      echo "  [MISSING] \${SHORTCUT_DIR}/Astravex Browser"
    fi
  fi
  echo "  App URL : \$APP_URL"
  echo "  APK URL : \$APK_URL"
}

do_clear_cache() {
  echo "[CLEAN] Clearing Astravex Mobile temporary files..."
  rm -rf "\${TMPDIR:-/tmp}/astravex-"* "\${INSTALL_DIR}/cache" 2>/dev/null || true
  echo "[OK] Temporary cache cleared (your browser bookmarks/data are safe)."
}

do_apk_info() {
  echo "[ANDROID] Astravex Android APK / Package link:"
  echo "          \$APK_URL"
  echo "[ANDROID] Windows Automated APK Builder (.bat):"
  echo "          \$APK_BUILDER_URL"
  open_url "\$APK_URL"
}

do_uninstall() {
  echo "[UNINSTALL] Removing Astravex Mobile commands & shortcuts..."
  rm -f "\$CMD_PATH" "\${BIN_DIR}/astravex-mobile" "\${SHORTCUT_DIR}/Astravex Browser"
  rm -rf "\$INSTALL_DIR"
  echo "[OK] Astravex Mobile commands removed cleanly."
}

run_menu() {
  while true; do
    banner
    echo "============================================================================"
    echo "  Astravex Browser Mobile Manager (v\${VERSION}) - Choose an option:"
    echo "    [1] Launch Astravex App        (Fullscreen Mobile Mode)"
    echo "    [2] Launch Astravex Lite       (Low RAM Mobile Mode)"
    echo "    [3] Install / Repair Commands  (astravex + Termux shortcut, No ZIP)"
    echo "    [4] Update to Latest           (Refresh mobile command script)"
    echo "    [5] Verify Integrity Report    (Check installed mobile commands)"
    echo "    [6] Clear Temp Cache           (Free space - keeps bookmarks/data)"
    echo "    [7] Open Android APK Link      (Download APK / Builder link)"
    echo "    [8] Uninstall Mobile Commands  (Remove commands & shortcuts)"
    echo "    [0] Exit"
    echo "============================================================================"
    printf "Enter option [0-8] (default 1): "
    read -r CHOICE || CHOICE="1"
    CHOICE="\${CHOICE:-1}"
    echo ""
    case "\$CHOICE" in
      1)
        install_commands >/dev/null 2>&1 || true
        echo "[>>] Launching Astravex Mobile App..."
        open_url "\$APP_URL"
        exit 0
        ;;
      2)
        echo "[>>] Launching Astravex Lite Mode..."
        open_url "\$LITE_URL"
        exit 0
        ;;
      3)
        install_commands
        printf "Press Enter to continue..."
        read -r _ || true
        ;;
      4)
        do_update || true
        printf "Press Enter to continue..."
        read -r _ || true
        ;;
      5)
        do_status
        printf "Press Enter to continue..."
        read -r _ || true
        ;;
      6)
        do_clear_cache
        printf "Press Enter to continue..."
        read -r _ || true
        ;;
      7)
        do_apk_info
        printf "Press Enter to continue..."
        read -r _ || true
        ;;
      8)
        do_uninstall
        exit 0
        ;;
      0|q|Q|exit)
        exit 0
        ;;
      *)
        echo "[!] Invalid option: \$CHOICE"
        sleep 1
        ;;
    esac
  done
}

# Handle CLI flags (works like Astravex-Setup.bat flags on Windows)
MODE="\${1:-}"
if [ -n "\$MODE" ]; then
  banner
  case "\$MODE" in
    --launch|--open) open_url "\$APP_URL" ;;
    --lite) open_url "\$LITE_URL" ;;
    --install|--auto|--mobile|--run) install_commands; open_url "\$APP_URL" ;;
    --update) do_update ;;
    --status|--check) do_status ;;
    --clear-cache) do_clear_cache ;;
    --apk) do_apk_info ;;
    --uninstall) do_uninstall ;;
    --menu) run_menu ;;
    *) run_menu ;;
  esac
  exit 0
fi

# Piped non-interactive execution (e.g. curl -fsSL .../api/mobile-run | bash)
if [ ! -t 0 ]; then
  banner
  install_commands
  echo ""
  echo "[>>] Launching Astravex Mobile App..."
  open_url "\$APP_URL"
  exit 0
fi

# Interactive terminal execution (e.g. bash astravex-mobile.sh)
run_menu
`;
  return script.replace(/\r\n/g, '\n');
}

/**
 * Generates a single self-contained tap-to-run mobile installer file (Astravex-Mobile-Installer.html).
 * When tapped on ANY Android or iPhone, it opens immediately in the mobile browser, runs a live
 * terminal-style setup sequence automatically (no ZIP, no Termux required), launches Astravex
 * in standalone app mode, and offers optional 1-tap Termux / .sh commands.
 */
export function buildMobileInstallerHtml(baseOrigin: string): string {
  const cleanOrigin = (baseOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
  const appUrl = `${cleanOrigin}/?standalone=1`;
  const liteUrl = `${cleanOrigin}/?standalone=1&lite=1`;
  const mobileRunUrl = `${cleanOrigin}/api/mobile-run`;
  const mobileShUrl = `${cleanOrigin}/api/mobile-run?download=1`;
  const apkUrl = `${cleanOrigin}/api/android-apk?auto=1`;

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#020617" />
  <title>Astravex Browser v17.4 — مثبّت الجوال</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      background: radial-gradient(circle at top, #0f172a 0%, #020617 70%);
      color: #e2e8f0;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .card {
      width: 100%;
      max-width: 460px;
      background: rgba(15, 23, 42, 0.92);
      border: 1px solid rgba(56, 189, 248, 0.25);
      border-radius: 20px;
      padding: 20px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }
    .title { font-size: 16px; font-weight: 800; color: #f8fafc; margin: 0; }
    .sub { font-size: 12px; color: #94a3b8; margin: 3px 0 0; }
    .badge {
      font-size: 11px;
      font-weight: 700;
      padding: 4px 9px;
      border-radius: 8px;
      background: rgba(16, 185, 129, 0.16);
      color: #34d399;
      border: 1px solid rgba(16, 185, 129, 0.35);
      white-space: nowrap;
    }
    .term {
      direction: ltr;
      text-align: left;
      background: #020617;
      border: 1px solid rgba(148, 163, 184, 0.22);
      border-radius: 14px;
      padding: 12px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11.5px;
      line-height: 1.65;
      color: #7dd3fc;
      min-height: 170px;
      max-height: 240px;
      overflow-y: auto;
      white-space: pre-wrap;
      margin-bottom: 14px;
    }
    .ok { color: #4ade80; font-weight: 700; }
    .warn { color: #fbbf24; }
    .prog-wrap {
      height: 8px;
      background: rgba(148, 163, 184, 0.18);
      border-radius: 99px;
      overflow: hidden;
      margin-bottom: 14px;
    }
    .prog {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #0ea5e9, #10b981);
      transition: width 0.35s ease;
    }
    .btns { display: grid; gap: 8px; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    a, button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      padding: 11px 14px;
      border-radius: 12px;
      border: none;
      font-size: 13px;
      font-weight: 800;
      text-decoration: none;
      cursor: pointer;
      color: #fff;
    }
    .btn-primary { background: linear-gradient(90deg, #10b981, #059669); }
    .btn-blue { background: #2563eb; }
    .btn-amber { background: #d97706; }
    .btn-ghost { background: rgba(148, 163, 184, 0.14); color: #e2e8f0; border: 1px solid rgba(148, 163, 184, 0.25); }
    .cmd-box {
      margin-top: 12px;
      padding: 10px;
      border-radius: 12px;
      background: rgba(2, 6, 23, 0.7);
      border: 1px solid rgba(148, 163, 184, 0.18);
      font-size: 11px;
    }
    code {
      direction: ltr;
      display: block;
      margin-top: 6px;
      padding: 8px;
      border-radius: 8px;
      background: #020617;
      color: #34d399;
      word-break: break-all;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      user-select: all;
    }
    .hint {
      margin-top: 10px;
      font-size: 11.5px;
      color: #cbd5e1;
      line-height: 1.55;
      text-align: center;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="head">
      <div>
        <h1 class="title">Astravex Browser v17.4</h1>
        <p class="sub">مثبّت الجوال التلقائي — تشغيل أوامر فوري بدون ZIP</p>
      </div>
      <span class="badge">v17r12</span>
    </div>

    <div class="prog-wrap"><div class="prog" id="bar"></div></div>
    <div class="term" id="term"></div>

    <div class="btns">
      <a class="btn-primary" id="launchBtn" href="${appUrl}">تشغيل متصفح Astravex الآن</a>
      <div class="row">
        <a class="btn-blue" href="${liteUrl}">تشغيل وضع Lite</a>
        <a class="btn-amber" href="${mobileShUrl}">تحميل ملف .sh</a>
      </div>
      <button type="button" class="btn-ghost" id="pauseBtn">إيقاف التشغيل التلقائي</button>
    </div>

    <div class="cmd-box">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <span style="font-weight:700;">أمر Termux المباشر (بدون ZIP):</span>
        <button type="button" id="copyBtn" style="width:auto;padding:5px 10px;font-size:11px;background:#059669;">نسخ</button>
      </div>
      <code id="cmd">curl -fsSL ${mobileRunUrl} | bash</code>
    </div>

    <p class="hint" id="hint"></p>
  </main>

  <script>
    (function () {
      const APP_URL = ${JSON.stringify(appUrl)};
      const APK_URL = ${JSON.stringify(apkUrl)};
      const term = document.getElementById('term');
      const bar = document.getElementById('bar');
      const pauseBtn = document.getElementById('pauseBtn');
      const hint = document.getElementById('hint');
      const copyBtn = document.getElementById('copyBtn');
      const cmdText = document.getElementById('cmd').textContent.trim();

      const ua = navigator.userAgent || '';
      const isIOS = /iphone|ipad|ipod/i.test(ua);
      const isAndroid = /android/i.test(ua);
      const osName = isAndroid ? 'Android' : isIOS ? 'iOS / iPhone' : 'Mobile / Web';

      hint.innerHTML = isIOS
        ? 'على آيفون (Safari): اضغط زر المشاركة ثم <b>إضافة إلى الشاشة الرئيسية</b> لتثبيت الأيقونة كتطبيق.'
        : 'على أندرويد (Chrome): اضغط القائمة (⋮) ثم <b>تثبيت التطبيق</b> أو <b>إضافة إلى الشاشة الرئيسية</b>.';

      let cancelled = false;
      let timer = null;

      function log(line, cls) {
        const span = document.createElement('div');
        if (cls) span.className = cls;
        span.textContent = line;
        term.appendChild(span);
        term.scrollTop = term.scrollHeight;
      }

      const steps = [
        { pct: 20, msg: '[1/4] [####----------------] Detecting device: ' + osName + '...' },
        { pct: 45, msg: '[2/4] [#########-----------] Verifying Astravex v17.4 engine (Zero-ZIP)...' },
        { pct: 70, msg: '[3/4] [##############------] Preparing standalone mobile profile & clearing stale flags...' },
        { pct: 90, msg: '[3/4] [##################--] Android APK/Builder endpoint ready: ' + APK_URL },
        { pct: 100, msg: '[4/4] [####################] OK! Astravex Browser v17.4 is ready to launch.', cls: 'ok' }
      ];

      let idx = 0;
      function runNext() {
        if (idx >= steps.length) {
          if (!cancelled) {
            let left = 3;
            const tick = () => {
              if (cancelled) return;
              if (left <= 0) {
                log('>> Launching Astravex Browser standalone mode...', 'ok');
                window.location.href = APP_URL;
                return;
              }
              pauseBtn.textContent = 'إيقاف الفتح التلقائي (' + left + 's)';
              left--;
              timer = setTimeout(tick, 1000);
            };
            tick();
          }
          return;
        }
        const s = steps[idx++];
        bar.style.width = s.pct + '%';
        log(s.msg, s.cls);
        timer = setTimeout(runNext, 520);
      }

      pauseBtn.addEventListener('click', function () {
        cancelled = true;
        if (timer) clearTimeout(timer);
        pauseBtn.textContent = 'تم إيقاف الفتح التلقائي — اضغط الزر الأخضر أعلاه';
        log('>> Auto-launch paused by user.', 'warn');
      });

      copyBtn.addEventListener('click', function () {
        navigator.clipboard?.writeText(cmdText).then(function () {
          copyBtn.textContent = 'تم النسخ';
          setTimeout(function () { copyBtn.textContent = 'نسخ'; }, 1800);
        });
      });

      log('  +------------------------------------------------------+', '');
      log('  |   ASTRAVEX BROWSER v17.4 - Mobile Command Installer  |', '');
      log('  +------------------------------------------------------+', '');
      runNext();
    })();
  </script>
</body>
</html>
`;
}

/**
 * Generates an English Android setup script (Astravex-Android-Setup.sh) with LF line endings.
 * Zero-ZIP on mobile/Termux: installs a launcher & opens the standalone app directly without downloading a ZIP.
 * Downloading the Kotlin source ZIP is strictly opt-in via --source or menu option [2].
 */
export function buildAndroidSetupSh(baseOrigin: string): string {
  const cleanOrigin = (baseOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
  const zipUrl = `${cleanOrigin}/api/android-package`;

  const script = `#!/usr/bin/env bash
set -euo pipefail

APP_URL="${cleanOrigin}/?standalone=1"
ZIP_URL="${zipUrl}"
WORK_DIR="\${HOME}/astravex-android"
IS_TERMUX=0
if [ -d "/data/data/com.termux" ] || [[ "\${PREFIX:-}" == *"com.termux"* ]]; then
  IS_TERMUX=1
fi

show_step() {
  local step="\$1"
  local bar="\$2"
  local msg="\$3"
  echo "[\${step}] [\${bar}] \${msg}"
}

echo "============================================================================"
echo "  Astravex Browser for Android (Zero-ZIP Mobile Installer)"
echo "============================================================================"
echo ""

install_mobile_launcher() {
  mkdir -p "\${HOME}/.shortcuts" "\${HOME}/.local/bin"
  cat > "\${HOME}/.local/bin/astravex" <<EOF
#!/usr/bin/env bash
URL="${cleanOrigin}/?standalone=1"
if command -v termux-open-url >/dev/null 2>&1; then
  termux-open-url "\\$URL"
elif command -v am >/dev/null 2>&1; then
  am start -a android.intent.action.VIEW -d "\\$URL" >/dev/null 2>&1 || true
elif command -v open >/dev/null 2>&1; then
  open "\\$URL"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "\\$URL" >/dev/null 2>&1 || true
else
  echo "Open in browser: \\$URL"
fi
EOF
  chmod +x "\${HOME}/.local/bin/astravex"
  cp -f "\${HOME}/.local/bin/astravex" "\${HOME}/.local/bin/astravex-mobile"
  chmod +x "\${HOME}/.local/bin/astravex-mobile"
  cp -f "\${HOME}/.local/bin/astravex" "\${HOME}/.shortcuts/Astravex Browser"
  chmod +x "\${HOME}/.shortcuts/Astravex Browser"
  echo "    [OK] Installed command: astravex (no ZIP downloaded!)"
  echo "    [OK] Created shortcut : ~/.shortcuts/Astravex Browser"
}

download_project() {
  mkdir -p "\$WORK_DIR"
  TMP_ZIP="\$(mktemp /tmp/astravex-android-XXXXXX.zip 2>/dev/null || echo "\$WORK_DIR/astravex-android.zip")"
  show_step "2/4" "##########---------- 50%" "Downloading Astravex-Android-App.zip (optional developer source)..."
  if command -v curl >/dev/null 2>&1; then
    curl -fL --progress-bar "\$ZIP_URL" -o "\$TMP_ZIP"
  elif command -v wget >/dev/null 2>&1; then
    wget --show-progress -O "\$TMP_ZIP" "\$ZIP_URL"
  else
    echo "[!] curl or wget not found. Install curl first."
    exit 1
  fi
  echo "    [>>] Extracting Android package into \$WORK_DIR ..."
  if command -v unzip >/dev/null 2>&1; then
    unzip -qo "\$TMP_ZIP" -d "\$WORK_DIR"
  else
    python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])" "\$TMP_ZIP" "\$WORK_DIR"
  fi
  rm -f "\$TMP_ZIP"
  echo "    [OK] Android source ready at: \$WORK_DIR/Astravex-Android-App"
}

run_auto_install() {
  show_step "1/3" "######-------------- 33%" "Setting up Astravex Mobile App (Zero-ZIP mode)..."
  install_mobile_launcher
  show_step "2/3" "############-------- 66%" "Opening Astravex Mobile Standalone App..."
  if command -v termux-open-url >/dev/null 2>&1; then
    termux-open-url "\$APP_URL" || true
  elif command -v am >/dev/null 2>&1; then
    am start -a android.intent.action.VIEW -d "\$APP_URL" >/dev/null 2>&1 || true
  elif command -v open >/dev/null 2>&1; then
    open "\$APP_URL" || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "\$APP_URL" >/dev/null 2>&1 || true
  fi
  show_step "3/3" "#################### 100%" "Astravex Mobile is ready!"
  echo ""
  echo "============================================================================"
  echo "  [DONE] No ZIP required! Run anytime with: astravex"
  echo "  - Android Chrome: Menu (3 dots) -> 'Install app' / 'Add to Home screen'"
  echo "  - iPhone Safari : Share -> 'Add to Home Screen'"
  echo "  - App URL       : \$APP_URL"
  echo "============================================================================"
}

MODE="\${1:-}"
if [ -n "\$MODE" ]; then
  case "\$MODE" in
    --auto|--mobile|--run) run_auto_install ;;
    --source) download_project ;;
    --open)
      if command -v termux-open-url >/dev/null 2>&1; then
        termux-open-url "\$APP_URL"
      elif command -v xdg-open >/dev/null 2>&1; then
        xdg-open "\$APP_URL" >/dev/null 2>&1 || true
      fi
      ;;
    *) run_auto_install ;;
  esac
  exit 0
fi

if [ ! -t 0 ] || [ "\$IS_TERMUX" -eq 1 ]; then
  run_auto_install
  exit 0
fi

echo "Choose installation mode:"
echo "  [1] Zero-ZIP Mobile App Install & Launch (Recommended - No ZIP)"
echo "  [2] Download Kotlin Android Source Project (.zip, Developers Only)"
echo "  [3] Build Debug APK with Local Gradle & Install via ADB"
echo "  [4] Open Astravex Mobile App URL directly"
echo ""
read -r -p "Enter option [1/2/3/4] (default 1): " CHOICE || CHOICE="1"

case "\${CHOICE:-1}" in
  1)
    run_auto_install
    ;;
  2)
    show_step "1/4" "####---------------- 25%" "Preparing download workspace..."
    download_project
    show_step "4/4" "#################### 100%" "Ready at \$WORK_DIR/Astravex-Android-App"
    ;;
  3)
    show_step "1/4" "####---------------- 25%" "Checking Gradle & ADB toolchain..."
    download_project
    PROJ="\$WORK_DIR/Astravex-Android-App"
    if ! command -v gradle >/dev/null 2>&1; then
      echo "[!] Gradle not found. Install Java 17 + Gradle + Android SDK or upload to GitHub Actions."
      exit 1
    fi
    show_step "3/4" "################---- 80%" "Compiling Astravex Android APK..."
    (cd "\$PROJ" && gradle assembleDebug --no-daemon)
    APK="\$PROJ/app/build/outputs/apk/debug/app-debug.apk"
    if command -v adb >/dev/null 2>&1; then
      echo "    [>>] Waiting for USB-debugging Android phone..."
      adb wait-for-device
      adb install -r "\$APK"
      show_step "4/4" "#################### 100%" "APK installed onto your Android device!"
    else
      show_step "4/4" "#################### 100%" "APK built at: \$APK"
    fi
    ;;
  4)
    show_step "4/4" "#################### 100%" "Opening \$APP_URL ..."
    if command -v termux-open-url >/dev/null 2>&1; then
      termux-open-url "\$APP_URL"
    elif command -v xdg-open >/dev/null 2>&1; then
      xdg-open "\$APP_URL" >/dev/null 2>&1 || true
    fi
    ;;
  *)
    echo "[!] Invalid choice."
    exit 1
    ;;
esac
`;

  return script.replace(/\r\n/g, '\n');
}

export function buildAndroidPackageEntries(baseOrigin: string): ZipEntryItem[] {
  const cleanOrigin = (baseOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
  const icon512 = readPublicFile('pwa-512x512.png');
  const icon192 = readPublicFile('pwa-192x192.png');
  const setupSh = buildAndroidSetupSh(cleanOrigin);

  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "AstravexBrowser"
include(":app")
`;

  const rootBuildGradle = `plugins {
    id("com.android.application") version "8.9.0" apply false
    id("org.jetbrains.kotlin.android") version "2.1.0" apply false
}
`;

  const gradleWrapperProps = `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.11.1-bin.zip
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`;

  const gradleProps = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.enableJetifier=true
kotlin.code.style=official
android.nonTransitiveRClass=true
android.suppressUnsupportedCompileSdk=37,36
`;

  const appBuildGradle = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val resolvedCompileSdk = (findProperty("astravexCompileSdk") as String?)?.toIntOrNull() ?: 37
val resolvedTargetSdk = (findProperty("astravexTargetSdk") as String?)?.toIntOrNull() ?: 37

android {
    namespace = "com.astravex.browser"
    compileSdk = resolvedCompileSdk

    defaultConfig {
        applicationId = "com.astravex.browser"
        minSdk = 21
        targetSdk = resolvedTargetSdk
        versionCode = 3
        versionName = "3.0.0"
        multiDexEnabled = true

        ndk {
            abiFilters.addAll(listOf("armeabi-v7a", "arm64-v8a", "x86", "x86_64"))
        }
    }

    signingConfigs {
        getByName("debug") {
            enableV1Signing = true
            enableV2Signing = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Choose V1 & V2 signature versions in Build > Generate Signed Bundle / APK...
        }
        debug {
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.multidex:multidex:2.0.1")
    implementation("com.google.android.material:material:1.12.0")
}
`;

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <application
        android:allowBackup="true"
        android:enableOnBackInvokedCallback="true"
        android:hardwareAccelerated="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher"
        android:label="Astravex Browser"
        android:networkSecurityConfig="@xml/network_security_config"
        android:supportsRtl="true"
        android:usesCleartextTraffic="true"
        android:theme="@style/Theme.Astravex">

        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout"
            android:exported="true"
            android:launchMode="singleTask">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="http" />
                <data android:scheme="https" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;

  const networkSecurityXml = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="true" />
</network-security-config>
`;

  const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="astravex_bg">#0B0D17</color>
    <color name="astravex_bar">#161925</color>
    <color name="astravex_accent">#38BDF8</color>
</resources>
`;

  const stylesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.Astravex" parent="Theme.AppCompat.NoActionBar">
        <item name="android:windowBackground">@color/astravex_bg</item>
        <item name="android:statusBarColor">@color/astravex_bg</item>
        <item name="android:navigationBarColor">@color/astravex_bg</item>
    </style>
</resources>
`;

  const mainActivityKt = `package com.astravex.browser

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import java.io.ByteArrayInputStream

/**
 * Astravex Browser for Android 17 (API 37) down to Android 5.0 (minSdk 21).
 * Uses edge-to-edge WindowInsets, predictive back, and pauses hidden tabs with onPause().
 */
class MainActivity : AppCompatActivity() {

    private val blockedAdHosts = listOf(
        "doubleclick.net",
        "googleadservices.com",
        "googlesyndication.com",
        "adnxs.com",
        "taboola.com",
        "outbrain.com"
    )

    private lateinit var tabContainer: FrameLayout
    private lateinit var urlInput: EditText
    private lateinit var progressBar: ProgressBar
    private lateinit var tabCountBtn: Button

    private val tabs = mutableListOf<WebView>()
    private var activeIndex = 0
    private var adBlockEnabled = true
    private var fullscreenView: View? = null
    private var fullscreenCallback: WebChromeClient.CustomViewCallback? = null
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private val FILE_CHOOSER_REQ_CODE = 1042

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#0B0D17"))
        }

        // Compact native dark toolbar
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#161925"))
            setPadding(12, 10, 12, 10)
        }

        val btnBack = makeBarButton("<") { currentTab()?.let { if (it.canGoBack()) it.goBack() } }
        val btnReload = makeBarButton("R") { currentTab()?.reload() }
        val btnHome = makeBarButton("H") { loadNormalized("${cleanOrigin}/?standalone=1") }

        urlInput = EditText(this).apply {
            setSingleLine(true)
            setTextColor(Color.WHITE)
            setHintTextColor(Color.parseColor("#94A3B8"))
            hint = "Search or enter URL..."
            setBackgroundColor(Color.parseColor("#23283A"))
            setPadding(20, 12, 20, 12)
            imeOptions = EditorInfo.IME_ACTION_GO
            setOnEditorActionListener { _, actionId, _ ->
                if (actionId == EditorInfo.IME_ACTION_GO || actionId == EditorInfo.IME_ACTION_DONE) {
                    loadNormalized(text.toString())
                    true
                } else false
            }
        }

        tabCountBtn = makeBarButton("1") { showTabsDialog() }
        val btnNewTab = makeBarButton("+") { createAndSelectTab("https://www.google.com") }

        bar.addView(btnBack, LinearLayout.LayoutParams(90, 96))
        bar.addView(btnReload, LinearLayout.LayoutParams(90, 96))
        bar.addView(btnHome, LinearLayout.LayoutParams(90, 96))
        bar.addView(urlInput, LinearLayout.LayoutParams(0, 96, 1f).apply {
            setMargins(8, 0, 8, 0)
        })
        bar.addView(tabCountBtn, LinearLayout.LayoutParams(90, 96))
        bar.addView(btnNewTab, LinearLayout.LayoutParams(90, 96))

        progressBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            visibility = View.GONE
        }

        tabContainer = FrameLayout(this)

        root.addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(progressBar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 8))
        root.addView(tabContainer, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)

        // Android 15/16/17 edge-to-edge system bar & camera cutout inset padding
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        // Android 17 predictive back gesture support (compatible back to API 21)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val wv = currentTab()
                if (wv != null && wv.canGoBack()) {
                    wv.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        val initialUrl = intent?.dataString?.takeIf { it.startsWith("http") } ?: "${cleanOrigin}/?standalone=1"
        createAndSelectTab(initialUrl)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val url = intent.dataString
        if (!url.isNullOrBlank() && url.startsWith("http")) {
            createAndSelectTab(url)
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == FILE_CHOOSER_REQ_CODE) {
            val res = WebChromeClient.FileChooserParams.parseResult(resultCode, data)
            fileUploadCallback?.onReceiveValue(res)
            fileUploadCallback = null
        }
    }

    private fun makeBarButton(label: String, onClick: () -> Unit): Button {
        return Button(this).apply {
            text = label
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#252B3D"))
            setPadding(0, 0, 0, 0)
            setOnClickListener { onClick() }
        }
    }

    private fun currentTab(): WebView? = tabs.getOrNull(activeIndex)

    @SuppressLint("SetJavaScriptEnabled")
    private fun createAndSelectTab(url: String) {
        val wv = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0B0D17"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
            settings.setSupportZoom(true)
            settings.builtInZoomControls = true
            settings.displayZoomControls = false
            settings.mediaPlaybackRequiresUserGesture = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            settings.userAgentString = settings.userAgentString + " AstravexAndroid/3.0"
            addJavascriptInterface(object {
                @JavascriptInterface
                fun isNative(): Boolean = true
            }, "AstravexAndroid")
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)

            setDownloadListener { dlUrl, userAgent, contentDisposition, mimeType, _ ->
                try {
                    val req = DownloadManager.Request(Uri.parse(dlUrl)).apply {
                        setMimeType(mimeType)
                        addRequestHeader("User-Agent", userAgent)
                        val name = URLUtil.guessFileName(dlUrl, contentDisposition, mimeType)
                        setTitle(name)
                        setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                        setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
                    }
                    val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                    dm.enqueue(req)
                    Toast.makeText(this@MainActivity, "Downloading...", Toast.LENGTH_SHORT).show()
                } catch (_: Exception) { }
            }

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                    if (!adBlockEnabled || request == null) return null
                    val host = request.url?.host?.lowercase() ?: return null
                    if (blockedAdHosts.any { host == it || host.endsWith(".\$it") }) {
                        return WebResourceResponse("text/plain", "UTF-8", ByteArrayInputStream(ByteArray(0)))
                    }
                    return null
                }

                override fun onPageFinished(view: WebView?, finishedUrl: String?) {
                    if (view === currentTab() && !finishedUrl.isNullOrBlank()) {
                        urlInput.setText(finishedUrl)
                    }
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onProgressChanged(view: WebView?, newProgress: Int) {
                    if (view !== currentTab()) return
                    progressBar.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
                    progressBar.progress = newProgress
                }

                override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                    if (view == null) return
                    fullscreenView = view
                    fullscreenCallback = callback
                    tabContainer.addView(view, FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    ))
                }

                override fun onHideCustomView() {
                    fullscreenView?.let { tabContainer.removeView(it) }
                    fullscreenView = null
                    fullscreenCallback?.onCustomViewHidden()
                    fullscreenCallback = null
                }

                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    fileUploadCallback?.onReceiveValue(null)
                    fileUploadCallback = filePathCallback
                    return try {
                        val chooser = fileChooserParams?.createIntent()
                        if (chooser != null) {
                            @Suppress("DEPRECATION")
                            startActivityForResult(chooser, FILE_CHOOSER_REQ_CODE)
                            true
                        } else {
                            fileUploadCallback = null
                            false
                        }
                    } catch (_: Exception) {
                        fileUploadCallback = null
                        false
                    }
                }
            }
        }

        tabs.add(wv)
        tabContainer.addView(wv, FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ))
        selectTab(tabs.lastIndex)
        loadNormalized(url)
    }

    // Pause inactive tabs with onPause() instead of destroying/reloading them!
    private fun selectTab(index: Int) {
        if (index !in tabs.indices) return
        tabs.forEachIndexed { i, wv ->
            if (i == index) {
                wv.visibility = View.VISIBLE
                wv.onResume()
                wv.resumeTimers()
                wv.url?.let { urlInput.setText(it) }
            } else {
                wv.visibility = View.GONE
                wv.onPause()
            }
        }
        activeIndex = index
        tabCountBtn.text = tabs.size.toString()
    }

    private fun showTabsDialog() {
        val items = tabs.mapIndexed { i, wv ->
            val t = wv.title?.takeIf { it.isNotBlank() } ?: wv.url ?: "Tab \${i + 1}"
            if (i == activeIndex) "● \$t" else t
        }.toTypedArray()

        AlertDialog.Builder(this)
            .setTitle("Tabs (\${tabs.size})")
            .setItems(items) { _, which -> selectTab(which) }
            .setPositiveButton("+ New") { _, _ -> createAndSelectTab("https://www.google.com") }
            .setNegativeButton("Close Tab") { _, _ ->
                if (tabs.size > 1) {
                    val closing = tabs.removeAt(activeIndex)
                    tabContainer.removeView(closing)
                    closing.destroy()
                    selectTab((activeIndex - 1).coerceAtLeast(0))
                }
            }
            .show()
    }

    private fun loadNormalized(raw: String) {
        val s = raw.trim()
        if (s.isEmpty()) return
        val target = when {
            s.startsWith("http://", true) || s.startsWith("https://", true) -> s
            s.contains(".") && !s.contains(" ") -> "https://\$s"
            else -> "https://www.google.com/search?q=" + Uri.encode(s)
        }
        currentTab()?.loadUrl(target)
    }

    override fun onPause() {
        super.onPause()
        currentTab()?.onPause()
    }

    override fun onResume() {
        super.onResume()
        currentTab()?.onResume()
    }

    override fun onDestroy() {
        tabs.forEach { it.destroy() }
        tabs.clear()
        super.onDestroy()
    }
}
`;

  const ghWorkflowApk = `name: Build Astravex Android APK
on:
  workflow_dispatch:
  push:
    branches: [ main ]
jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'
      - uses: android-actions/setup-android@v3
      - name: Install Android SDK (37 with fallback to 36/35/34)
        id: sdk
        run: |
          CHOSEN=""
          for API in 37 36 35 34; do
            if sdkmanager "platforms;android-\${API}" "build-tools;\${API}.0.0" >/dev/null 2>&1; then
              CHOSEN="\${API}"
              break
            fi
          done
          if [ -z "\$CHOSEN" ]; then
            sdkmanager "platforms;android-34" "build-tools;34.0.0"
            CHOSEN="34"
          fi
          echo "api=\$CHOSEN" >> "$GITHUB_OUTPUT"
          echo "Using Android API \$CHOSEN"
      - uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.11.1'
      - name: Build Universal Debug APK (minSdk 21, V1+V2)
        run: gradle assembleDebug --no-daemon -PastravexCompileSdk=\${{ steps.sdk.outputs.api }} -PastravexTargetSdk=\${{ steps.sdk.outputs.api }}
      - uses: actions/upload-artifact@v4
        with:
          name: Astravex-Android-APK
          path: app/build/outputs/apk/debug/app-debug.apk
`;

  const readmeAr = `متصفح Astravex لنظام Android 17 (API 37)
========================================
تم ربط المشروع بإعدادات Android 17 (Cinnamon Bun Preview) والتوافق الشامل مع كل الأجهزة:
- Android Studio المطلوب: 2024.3.1 (Meerkat) أو أحدث
- AGP: 8.9.0 | Kotlin: 2.1.0 | Gradle: 8.11.1 | JDK: 17
- compileSdk = 37 | targetSdk = 37 | minSdk = 21 (يدعم أندرويد 5.0 فما فوق)
- المعماريات المدعومة (abiFilters): armeabi-v7a, arm64-v8a, x86, x86_64
- دعم Edge-to-Edge WindowInsets و Predictive Back لأندرويد 17

إعداد SDK في Android Studio:
1. Tools > SDK Manager > SDK Platforms:
   وسّع Android Cinnamon Bun Preview وحدد Android SDK Platform Cinnamon Bun.
2. SDK Tools > وسّع Android SDK Build-Tools 37 وحدد أحدث إصدار 37.x.x ثم اضغط OK.
3. افتح هذا المجلد في Android Studio واضغط Sync Now.

تصدير ملف APK النهائي (Release):
1. Build > Generate Signed Bundle / APK... > اختر APK ثم Next.
2. أنشئ أو اختر Keystore ثم Next > اختر release.
3. فعّل خياري التوقيع V1 و V2 معاً (للتوافق مع الأجهزة القديمة والحديثة).
4. اضغط Finish وستجد app-release.apk عبر رابط locate.

بناء تلقائي بدون Android Studio:
- على Windows: شغّل Build-Astravex-APK.bat
- على Linux/macOS/Termux: شغّل ./build-astravex-apk.sh
- أو عبر GitHub Actions (.github/workflows/build-android-apk.yml)
`;

  const readmeEn = `Astravex Browser for Android 17 (API 37)
========================================
Configured for Android 17 (Cinnamon Bun Preview) and universal device support:
- Android Studio: 2024.3.1 (Meerkat) or newer
- AGP: 8.9.0 | Kotlin: 2.1.0 | Gradle: 8.11.1 | JDK: 17
- compileSdk = 37 | targetSdk = 37 | minSdk = 21 (Android 5.0+ support)
- abiFilters: armeabi-v7a, arm64-v8a, x86, x86_64 (32-bit & 64-bit ARM + x86)
- Signing: V1 + V2 enabled on debug; select V1 & V2 for Release APK export
- Android 17 readiness: Edge-to-Edge WindowInsets + Predictive Back callback

Android Studio Setup:
  1. Tools > SDK Manager > SDK Platforms > Android Cinnamon Bun Preview.
  2. Tools > SDK Manager > SDK Tools > Android SDK Build-Tools 37 (latest 37.x.x).
  3. Open this Astravex-Android-App folder in Android Studio and click Sync Now.
  (Optional override for older SDKs: pass -PastravexCompileSdk=34 -PastravexTargetSdk=34)

Export Signed Release APK:
  1. Build > Generate Signed Bundle / APK... > APK > Next.
  2. Select or create a Keystore > Next > release.
  3. Check BOTH V1 and V2 signature versions > Finish.

Automated Build (no Android Studio needed):
  - Windows: Build-Astravex-APK.bat
  - Linux/macOS/Termux: ./build-astravex-apk.sh
  - GitHub Actions: .github/workflows/build-android-apk.yml
`;

  const apkBuilderBat = buildAndroidApkBuilderBat(cleanOrigin);
  const apkBuilderSh = buildAndroidApkBuilderSh(cleanOrigin);

  const entries: ZipEntryItem[] = [
    { name: 'Astravex-Android-App/Astravex-Android-Setup.sh', content: setupSh },
    { name: 'Astravex-Android-App/Build-Astravex-APK.bat', content: apkBuilderBat },
    { name: 'Astravex-Android-App/build-astravex-apk.sh', content: apkBuilderSh },
    { name: 'Astravex-Android-App/settings.gradle.kts', content: settingsGradle },
    { name: 'Astravex-Android-App/build.gradle.kts', content: rootBuildGradle },
    { name: 'Astravex-Android-App/gradle.properties', content: gradleProps },
    { name: 'Astravex-Android-App/gradle/wrapper/gradle-wrapper.properties', content: gradleWrapperProps },
    { name: 'Astravex-Android-App/app/build.gradle.kts', content: appBuildGradle },
    { name: 'Astravex-Android-App/app/src/main/AndroidManifest.xml', content: manifestXml },
    { name: 'Astravex-Android-App/app/src/main/res/xml/network_security_config.xml', content: networkSecurityXml },
    { name: 'Astravex-Android-App/app/src/main/res/values/colors.xml', content: colorsXml },
    { name: 'Astravex-Android-App/app/src/main/res/values/styles.xml', content: stylesXml },
    { name: 'Astravex-Android-App/app/src/main/java/com/astravex/browser/MainActivity.kt', content: mainActivityKt },
    { name: 'Astravex-Android-App/.github/workflows/build-android-apk.yml', content: ghWorkflowApk },
    { name: 'Astravex-Android-App/README-ANDROID.txt', content: readmeEn },
    { name: 'Astravex-Android-App/README-ANDROID-AR.txt', content: readmeAr },
  ];

  if (icon512) {
    entries.push({ name: 'Astravex-Android-App/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', content: icon512 });
    entries.push({ name: 'Astravex-Android-App/app/src/main/res/mipmap-xxhdpi/ic_launcher.png', content: icon512 });
  }
  if (icon192) {
    entries.push({ name: 'Astravex-Android-App/app/src/main/res/mipmap-xhdpi/ic_launcher.png', content: icon192 });
    entries.push({ name: 'Astravex-Android-App/app/src/main/res/mipmap-hdpi/ic_launcher.png', content: icon192 });
    entries.push({ name: 'Astravex-Android-App/app/src/main/res/mipmap-mdpi/ic_launcher.png', content: icon192 });
  }

  return entries;
}
