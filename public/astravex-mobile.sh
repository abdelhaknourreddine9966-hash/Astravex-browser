#!/usr/bin/env bash
set -euo pipefail

VERSION="17.4"
BASE_URL="https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app"
APP_URL="https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app/?standalone=1"
LITE_URL="https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app/?standalone=1&lite=1"
SELF_URL="https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app/api/mobile-run"
APK_URL="https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app/api/android-apk?auto=1"
APK_BUILDER_URL="https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app/api/android-apk-builder-bat"

INSTALL_DIR="${HOME}/.local/share/astravex-mobile"
BIN_DIR="${HOME}/.local/bin"
SHORTCUT_DIR="${HOME}/.shortcuts"
CMD_PATH="${BIN_DIR}/astravex"
SCRIPT_COPY="${INSTALL_DIR}/astravex-mobile.sh"
STAMP_FILE="${INSTALL_DIR}/astravex_mobile_v17r12.stamp"

IS_TERMUX=0
if [ -d "/data/data/com.termux" ] || [[ "${PREFIX:-}" == *"com.termux"* ]]; then
  IS_TERMUX=1
fi

banner() {
  printf '\033[36m  +----------------------------------------------------------------------+\033[0m\n'
  printf '\033[1;37m  |   ASTRAVEX BROWSER v%s - Mobile Command Manager (Zero-ZIP)       |\033[0m\n' "$VERSION"
  printf '\033[36m  |   Runs like PC .bat directly on Android / Termux / Mobile Shell    |\033[0m\n'
  printf '\033[36m  +----------------------------------------------------------------------+\033[0m\n'
  echo ""
}

open_url() {
  local target="$1"
  if command -v termux-open-url >/dev/null 2>&1; then
    termux-open-url "$target" || true
  elif command -v am >/dev/null 2>&1; then
    am start -a android.intent.action.VIEW -d "$target" >/dev/null 2>&1 || true
  elif command -v open >/dev/null 2>&1; then
    open "$target" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$target" >/dev/null 2>&1 || true
  else
    echo "Open this link in your mobile browser:"
    echo "  $target"
  fi
}

install_commands() {
  echo "[1/3] [######--------------] 33%  Preparing Astravex Mobile folders..."
  mkdir -p "$INSTALL_DIR" "$BIN_DIR"

  if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "${BASH_SOURCE[0]}" ]; then
    cp -f "${BASH_SOURCE[0]}" "$SCRIPT_COPY" 2>/dev/null || true
    chmod +x "$SCRIPT_COPY" 2>/dev/null || true
  fi

  echo "[2/3] [############--------] 66%  Installing 'astravex' command (No ZIP)..."
  cat > "$CMD_PATH" <<EOF
#!/usr/bin/env bash
set -euo pipefail
SCRIPT="${SCRIPT_COPY}"
APP_URL="${APP_URL}"
LITE_URL="${LITE_URL}"
SELF_URL="${SELF_URL}"
case "\${1:-}" in
  --menu|-m|menu)
    if [ -f "\$SCRIPT" ]; then exec bash "\$SCRIPT" --menu; fi
    curl -fsSL "\$SELF_URL" | bash
    ;;
  --lite|-l|lite)
    if command -v termux-open-url >/dev/null 2>&1; then termux-open-url "\$LITE_URL"
    elif command -v am >/dev/null 2>&1; then am start -a android.intent.action.VIEW -d "\$LITE_URL" >/dev/null 2>&1 || true
    elif command -v open >/dev/null 2>&1; then open "\$LITE_URL"
    elif command -v xdg-open >/dev/null 2>&1; then xdg-open "\$LITE_URL" >/dev/null 2>&1 || true
    else echo "\$LITE_URL"; fi
    ;;
  --update|--status|--clear-cache|--apk|--uninstall|--install)
    if [ -f "\$SCRIPT" ]; then exec bash "\$SCRIPT" "\$1"; fi
    echo "Open menu after downloading: \$SELF_URL?download=1"
    ;;
  *)
    if command -v termux-open-url >/dev/null 2>&1; then termux-open-url "\$APP_URL"
    elif command -v am >/dev/null 2>&1; then am start -a android.intent.action.VIEW -d "\$APP_URL" >/dev/null 2>&1 || true
    elif command -v open >/dev/null 2>&1; then open "\$APP_URL"
    elif command -v xdg-open >/dev/null 2>&1; then xdg-open "\$APP_URL" >/dev/null 2>&1 || true
    else echo "\$APP_URL"; fi
    ;;
esac
EOF
  chmod +x "$CMD_PATH"
  ln -sf "$CMD_PATH" "${BIN_DIR}/astravex-mobile" 2>/dev/null || true

  if [ "$IS_TERMUX" -eq 1 ]; then
    mkdir -p "$SHORTCUT_DIR"
    cp -f "$CMD_PATH" "${SHORTCUT_DIR}/Astravex Browser"
    chmod +x "${SHORTCUT_DIR}/Astravex Browser"
    echo "      [OK] Created Termux Shortcut: ~/.shortcuts/Astravex Browser"
  fi

  for rc in "${HOME}/.bashrc" "${HOME}/.zshrc" "${HOME}/.profile"; do
    if [ -f "$rc" ] && ! grep -q '.local/bin' "$rc" 2>/dev/null; then
      printf '\nexport PATH="$HOME/.local/bin:$PATH"\n' >> "$rc" || true
    fi
  done

  printf 'v17r11\n' > "$STAMP_FILE"
  echo "[3/3] [####################] 100%  Astravex v${VERSION} mobile commands ready!"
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
  echo "[UPDATE] Downloading latest Astravex Mobile script v${VERSION}..."
  mkdir -p "$INSTALL_DIR"
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL "${SELF_URL}?t=$(date +%s)" -o "${SCRIPT_COPY}.new"
  elif command -v wget >/dev/null 2>&1; then
    wget -qO "${SCRIPT_COPY}.new" "${SELF_URL}?t=$(date +%s)"
  else
    echo "[!] curl or wget not found."
    return 1
  fi
  mv -f "${SCRIPT_COPY}.new" "$SCRIPT_COPY"
  chmod +x "$SCRIPT_COPY"
  install_commands
  echo "[OK] Updated successfully!"
}

do_status() {
  echo "[CHECK] Inspecting Astravex Mobile installation..."
  for f in "$CMD_PATH" "${BIN_DIR}/astravex-mobile" "$SCRIPT_COPY" "$STAMP_FILE"; do
    if [ -e "$f" ]; then
      echo "  [OK] $f"
    else
      echo "  [MISSING] $f"
    fi
  done
  if [ "$IS_TERMUX" -eq 1 ]; then
    if [ -e "${SHORTCUT_DIR}/Astravex Browser" ]; then
      echo "  [OK] ${SHORTCUT_DIR}/Astravex Browser"
    else
      echo "  [MISSING] ${SHORTCUT_DIR}/Astravex Browser"
    fi
  fi
  echo "  App URL : $APP_URL"
  echo "  APK URL : $APK_URL"
}

do_clear_cache() {
  echo "[CLEAN] Clearing Astravex Mobile temporary files..."
  rm -rf "${TMPDIR:-/tmp}/astravex-"* "${INSTALL_DIR}/cache" 2>/dev/null || true
  echo "[OK] Temporary cache cleared (your browser bookmarks/data are safe)."
}

do_apk_info() {
  echo "[ANDROID] Astravex Android APK / Package link:"
  echo "          $APK_URL"
  echo "[ANDROID] Windows Automated APK Builder (.bat):"
  echo "          $APK_BUILDER_URL"
  open_url "$APK_URL"
}

do_uninstall() {
  echo "[UNINSTALL] Removing Astravex Mobile commands & shortcuts..."
  rm -f "$CMD_PATH" "${BIN_DIR}/astravex-mobile" "${SHORTCUT_DIR}/Astravex Browser"
  rm -rf "$INSTALL_DIR"
  echo "[OK] Astravex Mobile commands removed cleanly."
}

run_menu() {
  while true; do
    banner
    echo "============================================================================"
    echo "  Astravex Browser Mobile Manager (v${VERSION}) - Choose an option:"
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
    CHOICE="${CHOICE:-1}"
    echo ""
    case "$CHOICE" in
      1)
        install_commands >/dev/null 2>&1 || true
        echo "[>>] Launching Astravex Mobile App..."
        open_url "$APP_URL"
        exit 0
        ;;
      2)
        echo "[>>] Launching Astravex Lite Mode..."
        open_url "$LITE_URL"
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
        echo "[!] Invalid option: $CHOICE"
        sleep 1
        ;;
    esac
  done
}

# Handle CLI flags (works like Astravex-Setup.bat flags on Windows)
MODE="${1:-}"
if [ -n "$MODE" ]; then
  banner
  case "$MODE" in
    --launch|--open) open_url "$APP_URL" ;;
    --lite) open_url "$LITE_URL" ;;
    --install|--auto|--mobile|--run) install_commands; open_url "$APP_URL" ;;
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
  open_url "$APP_URL"
  exit 0
fi

# Interactive terminal execution (e.g. bash astravex-mobile.sh)
run_menu
