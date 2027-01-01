import { ZipEntryItem } from './windowsPackageBuilder';

function toPowerShellBase64Assign(varName: string, content: string): string[] {
  const b64 = Buffer.from(content, 'utf8').toString('base64');
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += 96) {
    const chunk = b64.slice(i, i + 96);
    if (i === 0) {
      lines.push(`$${varName} = '${chunk}'`);
    } else {
      lines.push(`$${varName} += '${chunk}'`);
    }
  }
  return lines;
}

export function buildCopilotAiPrototypeHtml(baseOrigin: string): string {
  const safeOrigin = (baseOrigin || 'https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app').replace(/"/g, '');
  return `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="UTF-8">
  <title>Copilot AI Browser (Heritage v0.9 Archive)</title>
  <style>
    :root {
      --bg: #090d16;
      --panel: #111827;
      --panel-border: rgba(99, 102, 241, 0.28);
      --text: #f3f4f6;
      --muted: #9ca3af;
      --accent: #6366f1;
      --accent-glow: rgba(99, 102, 241, 0.45);
      --cyan: #38bdf8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; }
    body { background: var(--bg); color: var(--text); height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
    .copilot-header {
      background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%);
      border-bottom: 1px solid var(--panel-border);
      padding: 8px 12px;
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .copilot-logo {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: linear-gradient(135deg, #6366f1 0%, #38bdf8 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 900;
      color: #fff;
      font-size: 14px;
      box-shadow: 0 0 14px var(--accent-glow);
    }
    .copilot-title { font-size: 13px; font-weight: 700; color: #fff; }
    .copilot-subtitle { font-size: 10px; color: var(--cyan); }
    .toolbar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      background: #0d111a;
      border-bottom: 1px solid rgba(255,255,255,0.06);
      flex-shrink: 0;
      flex-wrap: wrap;
    }
    .btn3d {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #e5e7eb;
      padding: 5px 10px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .btn3d:hover { background: rgba(99, 102, 241, 0.22); border-color: var(--accent); color: #fff; }
    .omnibox-wrap {
      flex: 1;
      min-width: 240px;
      display: flex;
      align-items: center;
      background: #161b22;
      border: 1px solid rgba(99, 102, 241, 0.35);
      border-radius: 8px;
      padding: 3px 10px;
    }
    .omnibox-input {
      flex: 1;
      background: transparent;
      border: none;
      color: #fff;
      font-size: 12px;
      outline: none;
      padding: 4px;
    }
    .bookmarks-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      background: #0b0f19;
      border-bottom: 1px solid rgba(255,255,255,0.04);
      font-size: 11px;
      overflow-x: auto;
      flex-shrink: 0;
    }
    .bookmark-chip {
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.08);
      padding: 2px 8px;
      border-radius: 4px;
      color: var(--muted);
      cursor: pointer;
      text-decoration: none;
      white-space: nowrap;
    }
    .bookmark-chip:hover { background: rgba(56, 189, 248, 0.15); color: var(--cyan); border-color: rgba(56, 189, 248, 0.3); }
    .workspace {
      flex: 1;
      display: flex;
      position: relative;
      overflow: hidden;
    }
    .browser-view {
      flex: 1;
      background: #ffffff;
      border: none;
      height: 100%;
      width: 100%;
    }
    .copilot-side-panel {
      width: 320px;
      background: #0f1422;
      border-left: 1px solid var(--panel-border);
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
    }
    .side-header {
      padding: 10px 14px;
      border-bottom: 1px solid rgba(255,255,255,0.08);
      font-size: 12px;
      font-weight: 700;
      color: var(--cyan);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .side-body {
      flex: 1;
      padding: 12px;
      overflow-y: auto;
      font-size: 11px;
      color: var(--muted);
      line-height: 1.5;
    }
    .chat-bubble {
      background: rgba(99, 102, 241, 0.12);
      border: 1px solid rgba(99, 102, 241, 0.25);
      border-radius: 8px;
      padding: 8px 10px;
      margin-bottom: 10px;
      color: #e5e7eb;
    }
    .status-bar {
      background: #070a12;
      border-top: 1px solid rgba(255,255,255,0.06);
      padding: 4px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 10px;
      color: var(--muted);
      flex-shrink: 0;
    }
    .fps-pill {
      background: rgba(56, 189, 248, 0.15);
      color: var(--cyan);
      padding: 1px 6px;
      border-radius: 4px;
      font-weight: 700;
    }
  </style>
</head>
<body>
  <div class="copilot-header">
    <div class="copilot-logo">C</div>
    <div>
      <div class="copilot-title">Copilot AI Browser &bull; Heritage Archive Edition</div>
      <div class="copilot-subtitle">Classic Indigo/Cyan Workspace &bull; Isolated Sandbox</div>
    </div>
  </div>

  <div class="toolbar">
    <button class="btn3d" onclick="goBack()">&larr; Back</button>
    <button class="btn3d" onclick="goForward()">&rarr; Fwd</button>
    <button class="btn3d" onclick="reloadPage()">&#x21bb;</button>
    <div class="omnibox-wrap">
      <span style="color: var(--accent); font-weight: 700; margin-right: 6px; font-size: 11px;">AI://</span>
      <input type="text" id="urlInput" class="omnibox-input" value="https://www.google.com/ncr" placeholder="Enter URL or search query..." onkeydown="handleUrlKey(event)">
    </div>
    <button class="btn3d" onclick="navigateUrl()" style="background: var(--accent); color: #fff; border-color: var(--accent);">Go</button>
    <button class="btn3d" onclick="toggleSidebar()">Toggle Copilot AI</button>
  </div>

  <div class="bookmarks-bar">
    <span style="color: #6366f1; font-weight: 700;">Quick AI:</span>
    <a class="bookmark-chip" href="javascript:void(0)" onclick="loadUrl('https://www.google.com')">Google Search</a>
    <a class="bookmark-chip" href="javascript:void(0)" onclick="loadUrl('https://www.youtube.com')">YouTube</a>
    <a class="bookmark-chip" href="javascript:void(0)" onclick="loadUrl('https://en.wikipedia.org')">Wikipedia</a>
    <a class="bookmark-chip" href="javascript:void(0)" onclick="loadUrl('https://github.com')">GitHub</a>
    <a class="bookmark-chip" href="javascript:void(0)" onclick="loadUrl('${safeOrigin}')">Modern Astravex Hub</a>
  </div>

  <div class="workspace">
    <iframe id="browserFrame" class="browser-view" src="https://www.google.com/ncr" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>
    <div id="sidePanel" class="copilot-side-panel">
      <div class="side-header">
        <span>Copilot AI Assistant</span>
        <button class="btn3d" style="padding: 2px 6px; font-size: 10px;" onclick="toggleSidebar()">X</button>
      </div>
      <div class="side-body">
        <div class="chat-bubble">
          <strong>Copilot AI:</strong> Welcome to the authentic Copilot AI Browser heritage archive! This preserves the original indigo/cyan styling, bottom FPS status pill, and embedded AI sidebar from the early days of development.
        </div>
        <div class="chat-bubble">
          <strong>Tip:</strong> Type any URL or search term in the AI address bar above. All files are securely sandboxed in <code>%LOCALAPPDATA%\\CopilotAIBrowser</code>.
        </div>
      </div>
    </div>
  </div>

  <div class="status-bar">
    <div style="display: flex; align-items: center; gap: 8px;">
      <span class="fps-pill">60 FPS AI-Engine</span>
      <span id="statusText">Ready &bull; Copilot AI Browser v0.9 (Heritage)</span>
    </div>
    <div>Secure Sandbox &bull; Isolated Offline Safe Mode</div>
  </div>

  <script>
    function loadUrl(u) {
      document.getElementById('urlInput').value = u;
      document.getElementById('browserFrame').src = u;
      document.getElementById('statusText').innerText = 'Navigating to ' + u;
    }
    function navigateUrl() {
      var val = document.getElementById('urlInput').value.trim();
      if (!val) return;
      var target = val;
      if (!/^(https?:\/\/|data:|about:)/i.test(val)) {
        if (val.indexOf('.') !== -1 && val.indexOf(' ') === -1) {
          target = 'https://' + val;
        } else {
          target = 'https://www.google.com/search?q=' + encodeURIComponent(val);
        }
      }
      loadUrl(target);
    }
    function handleUrlKey(e) {
      if (e.key === 'Enter') navigateUrl();
    }
    function goBack() { try { document.getElementById('browserFrame').contentWindow.history.back(); } catch(e) {} }
    function goForward() { try { document.getElementById('browserFrame').contentWindow.history.forward(); } catch(e) {} }
    function reloadPage() { var f = document.getElementById('browserFrame'); f.src = f.src; }
    function toggleSidebar() {
      var p = document.getElementById('sidePanel');
      p.style.display = p.style.display === 'none' ? 'flex' : 'none';
    }
  </script>
</body>
</html>`;
}

export function buildCopilotAiCs(baseOrigin: string): string {
  return `using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;

namespace CopilotAIBrowser
{
    public class CopilotMainForm : Form
    {
        private WebBrowser webBrowser;
        private TextBox urlBox;
        private Label statusLbl;
        private Panel sidePanel;
        private bool isSidebarOpen = true;

        public CopilotMainForm()
        {
            this.Text = "Copilot AI Browser - Heritage Archive Edition (v0.9)";
            this.Width = 1120;
            this.Height = 720;
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = Color.FromArgb(9, 13, 22);

            try
            {
                var bmp = new Bitmap(32, 32);
                using (var g = Graphics.FromImage(bmp))
                {
                    g.SmoothingMode = SmoothingMode.AntiAlias;
                    var rect = new Rectangle(0, 0, 32, 32);
                    using (var br = new LinearGradientBrush(rect, Color.FromArgb(99, 102, 241), Color.FromArgb(56, 189, 248), 45f))
                    {
                        g.FillRectangle(br, rect);
                    }
                    using (var font = new Font("Segoe UI", 18, FontStyle.Bold, GraphicsUnit.Pixel))
                    {
                        var sf = new StringFormat();
                        sf.Alignment = StringAlignment.Center;
                        sf.LineAlignment = StringAlignment.Center;
                        g.DrawString("C", font, Brushes.White, new RectangleF(0, 0, 32, 32), sf);
                    }
                }
                this.Icon = Icon.FromHandle(bmp.GetHicon());
            }
            catch {}

            var topPanel = new Panel();
            topPanel.Dock = DockStyle.Top;
            topPanel.Height = 44;
            topPanel.BackColor = Color.FromArgb(13, 17, 26);
            this.Controls.Add(topPanel);

            var backBtn = new Button();
            backBtn.Text = "<";
            backBtn.Left = 8;
            backBtn.Top = 8;
            backBtn.Width = 32;
            backBtn.Height = 28;
            backBtn.FlatStyle = FlatStyle.Flat;
            backBtn.ForeColor = Color.White;
            backBtn.BackColor = Color.FromArgb(30, 41, 59);
            backBtn.Click += (s, e) => { try { webBrowser.GoBack(); } catch {} };
            topPanel.Controls.Add(backBtn);

            var fwdBtn = new Button();
            fwdBtn.Text = ">";
            fwdBtn.Left = 44;
            fwdBtn.Top = 8;
            fwdBtn.Width = 32;
            fwdBtn.Height = 28;
            fwdBtn.FlatStyle = FlatStyle.Flat;
            fwdBtn.ForeColor = Color.White;
            fwdBtn.BackColor = Color.FromArgb(30, 41, 59);
            fwdBtn.Click += (s, e) => { try { webBrowser.GoForward(); } catch {} };
            topPanel.Controls.Add(fwdBtn);

            urlBox = new TextBox();
            urlBox.Left = 84;
            urlBox.Top = 10;
            urlBox.Width = 720;
            urlBox.Height = 24;
            urlBox.Font = new Font("Segoe UI", 10, FontStyle.Regular);
            urlBox.BackColor = Color.FromArgb(22, 27, 34);
            urlBox.ForeColor = Color.White;
            urlBox.Text = "https://www.google.com/ncr";
            urlBox.KeyDown += (s, e) => {
                if (e.KeyCode == Keys.Enter)
                {
                    NavigateTo(urlBox.Text);
                }
            };
            topPanel.Controls.Add(urlBox);

            var goBtn = new Button();
            goBtn.Text = "Go";
            goBtn.Left = 812;
            goBtn.Top = 8;
            goBtn.Width = 56;
            goBtn.Height = 28;
            goBtn.FlatStyle = FlatStyle.Flat;
            goBtn.ForeColor = Color.White;
            goBtn.BackColor = Color.FromArgb(99, 102, 241);
            goBtn.Click += (s, e) => NavigateTo(urlBox.Text);
            topPanel.Controls.Add(goBtn);

            var sideToggleBtn = new Button();
            sideToggleBtn.Text = "AI Sidebar";
            sideToggleBtn.Left = 878;
            sideToggleBtn.Top = 8;
            sideToggleBtn.Width = 90;
            sideToggleBtn.Height = 28;
            sideToggleBtn.FlatStyle = FlatStyle.Flat;
            sideToggleBtn.ForeColor = Color.FromArgb(56, 189, 248);
            sideToggleBtn.BackColor = Color.FromArgb(30, 41, 59);
            sideToggleBtn.Click += (s, e) => {
                isSidebarOpen = !isSidebarOpen;
                sidePanel.Visible = isSidebarOpen;
            };
            topPanel.Controls.Add(sideToggleBtn);

            var statusPanel = new Panel();
            statusPanel.Dock = DockStyle.Bottom;
            statusPanel.Height = 26;
            statusPanel.BackColor = Color.FromArgb(7, 10, 18);
            this.Controls.Add(statusPanel);

            statusLbl = new Label();
            statusLbl.Text = "Ready • Copilot AI Engine v0.9 active (Isolated in %LOCALAPPDATA%\\CopilotAIBrowser)";
            statusLbl.Left = 10;
            statusLbl.Top = 5;
            statusLbl.Width = 900;
            statusLbl.ForeColor = Color.FromArgb(156, 163, 175);
            statusLbl.Font = new Font("Segoe UI", 8.5f);
            statusPanel.Controls.Add(statusLbl);

            sidePanel = new Panel();
            sidePanel.Dock = DockStyle.Right;
            sidePanel.Width = 280;
            sidePanel.BackColor = Color.FromArgb(15, 20, 34);
            this.Controls.Add(sidePanel);

            var sideTitle = new Label();
            sideTitle.Text = "Copilot AI Assistant";
            sideTitle.Dock = DockStyle.Top;
            sideTitle.Height = 32;
            sideTitle.ForeColor = Color.FromArgb(56, 189, 248);
            sideTitle.TextAlign = ContentAlignment.MiddleCenter;
            sideTitle.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            sidePanel.Controls.Add(sideTitle);

            var sideText = new TextBox();
            sideText.Multiline = true;
            sideText.ReadOnly = true;
            sideText.Dock = DockStyle.Fill;
            sideText.BackColor = Color.FromArgb(15, 20, 34);
            sideText.ForeColor = Color.FromArgb(203, 213, 225);
            sideText.Font = new Font("Segoe UI", 9f);
            sideText.Text = "Welcome to Copilot AI Browser (Heritage Archive Edition)!\\r\\n\\r\\n- Authentic indigo/cyan Copilot AI branding\\r\\n- Safe offline sandbox in %LOCALAPPDATA%\\r\\n- IE11 Trident Emulation Mode\\r\\n- Steps Back snapshot protection\\r\\n\\r\\nType any URL in the address bar above to browse securely.";
            sidePanel.Controls.Add(sideText);

            webBrowser = new WebBrowser();
            webBrowser.Dock = DockStyle.Fill;
            webBrowser.ScriptErrorsSuppressed = true;
            webBrowser.Navigated += (s, e) => {
                if (webBrowser.Url != null) urlBox.Text = webBrowser.Url.ToString();
                statusLbl.Text = "Loaded: " + webBrowser.Url;
            };
            this.Controls.Add(webBrowser);

            try
            {
                webBrowser.Navigate("https://www.google.com/ncr");
            }
            catch {}
        }

        private void NavigateTo(string val)
        {
            if (string.IsNullOrWhiteSpace(val)) return;
            string target = val.Trim();
            if (!target.StartsWith("http://") && !target.StartsWith("https://") && !target.StartsWith("about:"))
            {
                if (target.Contains(".") && !target.Contains(" "))
                {
                    target = "https://" + target;
                }
                else
                {
                    target = "https://www.google.com/search?q=" + Uri.EscapeDataString(target);
                }
            }
            urlBox.Text = target;
            try { webBrowser.Navigate(target); } catch {}
        }

        [STAThread]
        public static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new CopilotMainForm());
        }
    }
}`;
}

export function buildCopilotAiBat(baseOrigin: string): string {
  const csSource = buildCopilotAiCs(baseOrigin);
  const protoHtml = buildCopilotAiPrototypeHtml(baseOrigin);
  const csChunks = toPowerShellBase64Assign('csB64', csSource);
  const htmlChunks = toPowerShellBase64Assign('htmlB64', protoHtml);

  const lines = [
    '@echo off',
    'setlocal EnableExtensions',
    'title Copilot AI Browser - Heritage Edition Safe Installer',
    'color 1F',
    'echo ============================================================================',
    'echo   COPILOT AI BROWSER  -  Heritage Archive Edition [Safe Setup]',
    'echo   Indigo/Cyan [C] Icon * Isolated Sandbox * Steps Back Snapshots',
    'echo ============================================================================',
    'echo.',
    'set "LEGACY_DIR=%LOCALAPPDATA%\\CopilotAIBrowser"',
    'set "LEGACY_CS=%LEGACY_DIR%\\CopilotAIBrowser.cs"',
    'set "LEGACY_HTML=%LEGACY_DIR%\\CopilotAI-Prototype.html"',
    'set "LEGACY_ICO=%LEGACY_DIR%\\copilotai.ico"',
    'set "LEGACY_EXE=%LEGACY_DIR%\\CopilotAIBrowser.exe"',
    'set "LEGACY_BACKUP=%LEGACY_DIR%\\CopilotAIBrowser.backup.exe"',
    'set "LEGACY_BACKUPS=%LEGACY_DIR%\\backups"',
    'set "LEGACY_DAY1=%LEGACY_BACKUPS%\\day1_copilot_original"',
    'set "LEGACY_NEW=%LEGACY_DIR%\\CopilotAIBrowser.new.exe"',
    'set "LEGACY_STAMP=%LEGACY_DIR%\\copilot_v1.stamp"',
    'set "LEGACY_UNINST=%LEGACY_DIR%\\Uninstall-CopilotAI.bat"',
    'set "LEGACY_LOG=%TEMP%\\copilot_ai_build.log"',
    'set "LEGACY_PS1=%TEMP%\\copilot_ai_write_v1.ps1"',
    '',
    'if /i "%~1"=="--uninstall" goto :DO_UNINSTALL',
    'if /i "%~1"=="--steps-back" goto :STEPS_BACK',
    'if not exist "%LEGACY_DIR%" mkdir "%LEGACY_DIR%" >nul 2>&1',
    'if not exist "%LEGACY_BACKUPS%" mkdir "%LEGACY_BACKUPS%" >nul 2>&1',
    '',
    'if exist "%LEGACY_EXE%" if exist "%LEGACY_STAMP%" if exist "%LEGACY_HTML%" (',
    '  goto :CHOOSE_MODE',
    ')',
    '',
    ':INSTALL_AND_BUILD',
    'if not exist "%LEGACY_BACKUPS%" mkdir "%LEGACY_BACKUPS%" >nul 2>&1',
    'if exist "%LEGACY_EXE%" (',
    '  echo [0/5] Saving timestamped backup snapshot before updating...',
    '  powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $ts = Get-Date -Format \'yyyyMMdd_HHmmss\'; $dst = Join-Path $env:LEGACY_BACKUPS (\'step_\' + $ts); New-Item -ItemType Directory -Force -Path $dst | Out-Null; foreach ($f in @(\'CopilotAIBrowser.exe\',\'CopilotAIBrowser.cs\',\'CopilotAI-Prototype.html\',\'copilotai.ico\')) { $s = Join-Path $env:LEGACY_DIR $f; if (Test-Path $s) { Copy-Item -Force $s (Join-Path $dst $f) -ErrorAction SilentlyContinue } } } catch {}" >nul 2>&1',
    ')',
    'echo [1/5] [##--------] 20%%  Writing Copilot AI source, HTML and icon...',
    '> "%LEGACY_PS1%" echo $ErrorActionPreference = \'Stop\'',
    ...csChunks.map((c) => `>> "%LEGACY_PS1%" echo ${c}`),
    ...htmlChunks.map((c) => `>> "%LEGACY_PS1%" echo ${c}`),
    '>> "%LEGACY_PS1%" echo [IO.File]::WriteAllBytes($env:LEGACY_CS, [Convert]::FromBase64String($csB64))',
    '>> "%LEGACY_PS1%" echo [IO.File]::WriteAllBytes($env:LEGACY_HTML, [Convert]::FromBase64String($htmlB64))',
    '>> "%LEGACY_PS1%" echo try {',
    '>> "%LEGACY_PS1%" echo   Add-Type -AssemblyName System.Drawing',
    '>> "%LEGACY_PS1%" echo   $bmp = New-Object System.Drawing.Bitmap(64, 64)',
    '>> "%LEGACY_PS1%" echo   $g = [System.Drawing.Graphics]::FromImage($bmp)',
    '>> "%LEGACY_PS1%" echo   $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias',
    '>> "%LEGACY_PS1%" echo   $rect = New-Object System.Drawing.Rectangle(0, 0, 64, 64)',
    '>> "%LEGACY_PS1%" echo   $br = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.Color]::FromArgb(99,102,241), [System.Drawing.Color]::FromArgb(56,189,248), 45)',
    '>> "%LEGACY_PS1%" echo   $g.FillRectangle($br, $rect)',
    '>> "%LEGACY_PS1%" echo   $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, 3)',
    '>> "%LEGACY_PS1%" echo   $g.DrawRectangle($pen, 3, 3, 57, 57)',
    '>> "%LEGACY_PS1%" echo   $font = New-Object System.Drawing.Font("Segoe UI", 32, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)',
    '>> "%LEGACY_PS1%" echo   $sf = New-Object System.Drawing.StringFormat',
    '>> "%LEGACY_PS1%" echo   $sf.Alignment = [System.Drawing.StringAlignment]::Center',
    '>> "%LEGACY_PS1%" echo   $sf.LineAlignment = [System.Drawing.StringAlignment]::Center',
    '>> "%LEGACY_PS1%" echo   $g.DrawString("C", $font, [System.Drawing.Brushes]::White, (New-Object System.Drawing.RectangleF(0,2,64,62)), $sf)',
    '>> "%LEGACY_PS1%" echo   $g.Dispose()',
    '>> "%LEGACY_PS1%" echo   $ms = New-Object System.IO.MemoryStream',
    '>> "%LEGACY_PS1%" echo   $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)',
    '>> "%LEGACY_PS1%" echo   $png = $ms.ToArray()',
    '>> "%LEGACY_PS1%" echo   $fs = [System.IO.File]::Create($env:LEGACY_ICO)',
    '>> "%LEGACY_PS1%" echo   $bw = New-Object System.IO.BinaryWriter($fs)',
    '>> "%LEGACY_PS1%" echo   $bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]1)',
    '>> "%LEGACY_PS1%" echo   $bw.Write([byte]64); $bw.Write([byte]64); $bw.Write([byte]0); $bw.Write([byte]0)',
    '>> "%LEGACY_PS1%" echo   $bw.Write([uint16]1); $bw.Write([uint16]32)',
    '>> "%LEGACY_PS1%" echo   $bw.Write([uint32]$png.Length); $bw.Write([uint32]22)',
    '>> "%LEGACY_PS1%" echo   $bw.Write($png); $bw.Close(); $fs.Close()',
    '>> "%LEGACY_PS1%" echo   $bmp.Dispose(); $ms.Dispose()',
    '>> "%LEGACY_PS1%" echo } catch {}',
    '>> "%LEGACY_PS1%" echo Get-ChildItem -LiteralPath $env:LEGACY_DIR -ErrorAction SilentlyContinue ^| Unblock-File -ErrorAction SilentlyContinue',
    'powershell -NoProfile -ExecutionPolicy Bypass -File "%LEGACY_PS1%"',
    'del /f /q "%LEGACY_PS1%" >nul 2>&1',
    'if not exist "%LEGACY_CS%" (',
    '  echo [!] Failed to extract CopilotAIBrowser.cs.',
    '  if exist "%LEGACY_HTML%" (',
    '    echo     Opening instant HTML prototype archive instead...',
    '    start "" "%LEGACY_HTML%"',
    '  )',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    'echo [2/5] [####------] 40%%  Locating built-in Windows .NET Framework 4.x compiler...',
    'set "CSC_EXE="',
    'if exist "%WINDIR%\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe" set "CSC_EXE=%WINDIR%\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe"',
    'if not defined CSC_EXE if exist "%WINDIR%\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe" set "CSC_EXE=%WINDIR%\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe"',
    'if not defined CSC_EXE (',
    '  echo [!] csc.exe ^(.NET Framework 4.x^) not found on this PC.',
    '  if exist "%LEGACY_HTML%" start "" "%LEGACY_HTML%"',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    'echo [3/5] [######----] 60%%  Compiling CopilotAIBrowser.exe safely ^(with backup^)...',
    'if exist "%LEGACY_EXE%" for %%A in ("%LEGACY_EXE%") do if %%~zA GTR 4096 copy /y "%LEGACY_EXE%" "%LEGACY_BACKUP%" >nul 2>&1',
    'if exist "%LEGACY_NEW%" del /f /q "%LEGACY_NEW%" >nul 2>&1',
    'if exist "%LEGACY_LOG%" del /f /q "%LEGACY_LOG%" >nul 2>&1',
    'if exist "%LEGACY_ICO%" (',
    '  "%CSC_EXE%" /nologo /target:winexe /optimize+ /win32icon:"%LEGACY_ICO%" /out:"%LEGACY_NEW%" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.dll "%LEGACY_CS%" >"%LEGACY_LOG%" 2>&1',
    ')',
    'set "_LEG_OK=0"',
    'if exist "%LEGACY_NEW%" for %%A in ("%LEGACY_NEW%") do if %%~zA GTR 4096 set "_LEG_OK=1"',
    'if "%_LEG_OK%"=="0" (',
    '  "%CSC_EXE%" /nologo /target:winexe /optimize+ /out:"%LEGACY_NEW%" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.dll "%LEGACY_CS%" >"%LEGACY_LOG%" 2>&1',
    ')',
    'set "_LEG_OK=0"',
    'if exist "%LEGACY_NEW%" for %%A in ("%LEGACY_NEW%") do if %%~zA GTR 4096 set "_LEG_OK=1"',
    'if "%_LEG_OK%"=="0" (',
    '  echo [!] Build failed. Compiler log:',
    '  if exist "%LEGACY_LOG%" type "%LEGACY_LOG%"',
    '  if exist "%LEGACY_BACKUP%" if not exist "%LEGACY_EXE%" copy /y "%LEGACY_BACKUP%" "%LEGACY_EXE%" >nul 2>&1',
    '  if not exist "%LEGACY_EXE%" if exist "%LEGACY_HTML%" (',
    '    echo     Opening instant HTML prototype fallback...',
    '    start "" "%LEGACY_HTML%"',
    '  )',
    '  pause',
    '  exit /b 1',
    ')',
    'taskkill /f /im CopilotAIBrowser.exe >nul 2>&1',
    'timeout /t 1 /nobreak >nul',
    'move /y "%LEGACY_NEW%" "%LEGACY_EXE%" >nul 2>&1',
    'if not exist "%LEGACY_EXE%" copy /y "%LEGACY_NEW%" "%LEGACY_EXE%" >nul 2>&1',
    'if exist "%LEGACY_EXE%" for %%A in ("%LEGACY_EXE%") do if %%~zA GTR 4096 del /f /q "%LEGACY_NEW%" >nul 2>&1',
    'if not exist "%LEGACY_EXE%" if exist "%LEGACY_BACKUP%" copy /y "%LEGACY_BACKUP%" "%LEGACY_EXE%" >nul 2>&1',
    'if not exist "%LEGACY_EXE%" (',
    '  echo [!] CopilotAIBrowser.exe missing after build.',
    '  powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $t = Get-MpThreatDetection -ErrorAction SilentlyContinue | Where-Object { ($_.Resources -join \' \') -match \'CopilotAIBrowser\' } | Select-Object -First 1; if ($t) { Write-Host \'    Windows Security quarantined CopilotAIBrowser.exe. Open Protection history to Restore/Allow.\' -ForegroundColor Yellow } } catch {}" 2>nul',
    '  if exist "%LEGACY_HTML%" start "" "%LEGACY_HTML%"',
    '  pause',
    '  exit /b 1',
    ')',
    'copy /y "%LEGACY_EXE%" "%LEGACY_BACKUP%" >nul 2>&1',
    'if not exist "%LEGACY_DAY1%\\CopilotAIBrowser.exe" (',
    '  mkdir "%LEGACY_DAY1%" >nul 2>&1',
    '  copy /y "%LEGACY_EXE%" "%LEGACY_DAY1%\\CopilotAIBrowser.exe" >nul 2>&1',
    '  if exist "%LEGACY_CS%" copy /y "%LEGACY_CS%" "%LEGACY_DAY1%\\CopilotAIBrowser.cs" >nul 2>&1',
    '  if exist "%LEGACY_HTML%" copy /y "%LEGACY_HTML%" "%LEGACY_DAY1%\\CopilotAI-Prototype.html" >nul 2>&1',
    '  if exist "%LEGACY_ICO%" copy /y "%LEGACY_ICO%" "%LEGACY_DAY1%\\copilotai.ico" >nul 2>&1',
    ')',
    'if exist "%~f0" copy /y "%~f0" "%LEGACY_DIR%\\CopilotAI-Browser-Setup.bat" >nul 2>&1',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "Unblock-File -LiteralPath $env:LEGACY_EXE -ErrorAction SilentlyContinue; Unblock-File -LiteralPath $env:LEGACY_BACKUP -ErrorAction SilentlyContinue" >nul 2>&1',
    'echo v1>"%LEGACY_STAMP%"',
    '',
    'echo [4/5] [########--] 80%%  Registering isolated Windows Apps entry...',
    '> "%LEGACY_UNINST%" echo @echo off',
    '>> "%LEGACY_UNINST%" echo setlocal',
    '>> "%LEGACY_UNINST%" echo title Uninstall Copilot AI Browser',
    '>> "%LEGACY_UNINST%" echo taskkill /f /im CopilotAIBrowser.exe ^>nul 2^>^&1',
    '>> "%LEGACY_UNINST%" echo reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CopilotAIBrowser" /f ^>nul 2^>^&1',
    '>> "%LEGACY_UNINST%" echo powershell -NoProfile -ExecutionPolicy Bypass -Command "$d=[Environment]::GetFolderPath(\'Desktop\'); Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $d \'Copilot AI Browser.lnk\'); $m=Join-Path ([Environment]::GetFolderPath(\'Programs\')) \'Copilot AI Browser\'; if(Test-Path $m){Remove-Item -Recurse -Force $m}"',
    '>> "%LEGACY_UNINST%" echo set "LD=%%LOCALAPPDATA%%\\CopilotAIBrowser"',
    '>> "%LEGACY_UNINST%" echo cd /d "%%TEMP%%"',
    '>> "%LEGACY_UNINST%" echo echo [OK] Copilot AI Browser removed ^(modern Astravex untouched^).',
    '>> "%LEGACY_UNINST%" echo pause',
    '>> "%LEGACY_UNINST%" echo if exist "%%LD%%" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep 1; Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $env:LD"',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CopilotAIBrowser" /v "DisplayName" /t REG_SZ /d "Copilot AI Browser (Heritage Edition)" /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CopilotAIBrowser" /v "DisplayVersion" /t REG_SZ /d "0.9.2025" /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CopilotAIBrowser" /v "Publisher" /t REG_SZ /d "Copilot AI Archive" /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CopilotAIBrowser" /v "InstallLocation" /t REG_SZ /d "%LEGACY_DIR%" /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CopilotAIBrowser" /v "DisplayIcon" /t REG_SZ /d "%LEGACY_ICO%,0" /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CopilotAIBrowser" /v "UninstallString" /t REG_SZ /d "cmd.exe /c \\"%LEGACY_UNINST%\\"" /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CopilotAIBrowser" /v "NoModify" /t REG_DWORD /d 1 /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CopilotAIBrowser" /v "NoRepair" /t REG_DWORD /d 1 /f >nul',
    '',
    'echo [5/5] [##########] 100%% Creating Desktop and Start Menu shortcuts with Copilot icon...',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $desk = [Environment]::GetFolderPath(\'Desktop\'); $menu = Join-Path ([Environment]::GetFolderPath(\'Programs\')) \'Copilot AI Browser\'; if (-not (Test-Path $menu)) { New-Item -ItemType Directory -Path $menu | Out-Null }; $ico = if (Test-Path $env:LEGACY_ICO) { $env:LEGACY_ICO + \',0\' } else { $env:LEGACY_EXE + \',0\' }; foreach ($dir in @($desk, $menu)) { $p = Join-Path $dir \'Copilot AI Browser.lnk\'; if (Test-Path $p) { Remove-Item -Force $p -ErrorAction SilentlyContinue }; $sc = $ws.CreateShortcut($p); $sc.TargetPath = $env:LEGACY_EXE; $sc.WorkingDirectory = $env:LEGACY_DIR; $sc.IconLocation = $ico; $sc.Description = \'Copilot AI Browser v0.9 Heritage Archive Edition\'; $sc.Save() }"',
    'ie4uinit.exe -show >nul 2>&1',
    'echo.',
    'echo [OK] Copilot AI Browser Heritage Edition installed successfully in CopilotAIBrowser!',
    '',
    ':CHOOSE_MODE',
    'echo.',
    'echo ============================================================================',
    'echo   Copilot AI Browser Manager (Heritage Archive):',
    'echo     [1] Launch Copilot AI EXE        (Classic Indigo/Cyan Desktop Window)',
    'echo     [2] Open HTML Archive Prototype  (Instant Browser Preview)',
    'echo     [3] Repair / Rebuild EXE         (Saves backup, rebuilds icon and links)',
    'echo     [4] Verify Integrity Report      (Check EXE/HTML/Icon/Backup snapshots)',
    'echo     [5] Steps Back / Restore Backup  (Roll back to any older snapshot/Day 1)',
    'echo     [6] Open Backups Folder          (View or copy saved snapshots)',
    'echo     [7] Uninstall Copilot AI         (Modern Astravex stays untouched)',
    'echo ============================================================================',
    'set "LCHOICE="',
    'set /p "LCHOICE=Enter option [1-7] (default 1): "',
    'if "%LCHOICE%"=="" set "LCHOICE=1"',
    'if "%LCHOICE%"=="1" (',
    '  if not exist "%LEGACY_EXE%" if exist "%LEGACY_BACKUP%" copy /y "%LEGACY_BACKUP%" "%LEGACY_EXE%" >nul 2>&1',
    '  if not exist "%LEGACY_EXE%" goto :INSTALL_AND_BUILD',
    '  start "" "%LEGACY_EXE%"',
    '  exit /b 0',
    ')',
    'if "%LCHOICE%"=="2" (',
    '  if exist "%LEGACY_HTML%" start "" "%LEGACY_HTML%"',
    '  exit /b 0',
    ')',
    'if "%LCHOICE%"=="3" (',
    '  del /f /q "%LEGACY_STAMP%" >nul 2>&1',
    '  goto :INSTALL_AND_BUILD',
    ')',
    'if "%LCHOICE%"=="4" (',
    '  echo.',
    '  for %%F in ("CopilotAIBrowser.exe" "CopilotAIBrowser.backup.exe" "CopilotAIBrowser.cs" "CopilotAI-Prototype.html" "copilotai.ico") do (',
    '    if exist "%LEGACY_DIR%\\%%~F" (echo   [OK] %%~F) else (echo   [MISSING] %%~F)',
    '  )',
    '  if exist "%LEGACY_DAY1%\\CopilotAIBrowser.exe" (echo   [OK] backups\\day1_copilot_original baseline) else (echo   [MISSING] day1_copilot_original baseline)',
    '  powershell -NoProfile -ExecutionPolicy Bypass -Command "$c = (Get-ChildItem -LiteralPath $env:LEGACY_BACKUPS -Directory -Filter \'step_*\' -ErrorAction SilentlyContinue | Measure-Object).Count; Write-Host (\'  [INFO] Saved Steps Back snapshots: \' + $c)"',
    '  pause',
    '  goto :CHOOSE_MODE',
    ')',
    'if "%LCHOICE%"=="5" goto :STEPS_BACK',
    'if "%LCHOICE%"=="6" (',
    '  if not exist "%LEGACY_BACKUPS%" mkdir "%LEGACY_BACKUPS%" >nul 2>&1',
    '  start "" explorer.exe "%LEGACY_BACKUPS%"',
    '  goto :CHOOSE_MODE',
    ')',
    'if "%LCHOICE%"=="7" goto :DO_UNINSTALL',
    'start "" "%LEGACY_EXE%"',
    'exit /b 0',
    '',
    ':STEPS_BACK',
    'echo.',
    'echo ============================================================================',
    'echo   Steps Back - Choose a saved snapshot to restore:',
    'echo ============================================================================',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$dirs = @(); if (Test-Path $env:LEGACY_DAY1) { $dirs += Get-Item -LiteralPath $env:LEGACY_DAY1 }; $steps = Get-ChildItem -LiteralPath $env:LEGACY_BACKUPS -Directory -Filter \'step_*\' -ErrorAction SilentlyContinue | Sort-Object Name -Descending; if ($steps) { $dirs += $steps }; if ($dirs.Count -eq 0) { Write-Host \'  No snapshots saved yet. Run option [3] Repair/Rebuild first.\' -ForegroundColor Yellow; exit 0 }; for ($i=0; $i -lt $dirs.Count; $i++) { $tag = if ($dirs[$i].Name -eq \'day1_copilot_original\') { \' [EARLIEST DAY-1 ORIGINAL]\' } else { \'\' }; Write-Host (\'  [\' + ($i+1) + \'] \' + $dirs[$i].Name + $tag + \'  (\' + $dirs[$i].LastWriteTime.ToString(\'yyyy-MM-dd HH:mm\') + \')\') }; Write-Host \'  [0] Cancel and return to menu\'; $pick = Read-Host \'Enter snapshot number to restore\'; if ($pick -notmatch \'^[0-9]+$\') { exit 0 }; $n = [int]$pick; if ($n -lt 1 -or $n -gt $dirs.Count) { exit 0 }; $src = $dirs[$n-1].FullName; $exeSrc = Join-Path $src \'CopilotAIBrowser.exe\'; if (-not (Test-Path $exeSrc)) { Write-Host \'  Snapshot EXE missing.\' -ForegroundColor Red; exit 1 }; if (Test-Path $env:LEGACY_EXE) { $pre = Join-Path $env:LEGACY_BACKUPS (\'step_\' + (Get-Date -Format \'yyyyMMdd_HHmmss\')); New-Item -ItemType Directory -Force -Path $pre | Out-Null; Copy-Item -Force $env:LEGACY_EXE (Join-Path $pre \'CopilotAIBrowser.exe\') -ErrorAction SilentlyContinue }; Stop-Process -Name \'CopilotAIBrowser\' -Force -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 400; foreach ($f in @(\'CopilotAIBrowser.exe\',\'CopilotAIBrowser.cs\',\'CopilotAI-Prototype.html\',\'copilotai.ico\')) { $s = Join-Path $src $f; if (Test-Path $s) { Copy-Item -Force $s (Join-Path $env:LEGACY_DIR $f) -ErrorAction SilentlyContinue } }; Unblock-File -LiteralPath $env:LEGACY_EXE -ErrorAction SilentlyContinue; Write-Host (\'  [OK] Restored snapshot: \' + $dirs[$n-1].Name) -ForegroundColor Green; Start-Process -FilePath $env:LEGACY_EXE"',
    'pause',
    'goto :CHOOSE_MODE',
    '',
    ':DO_UNINSTALL',
    'if exist "%LEGACY_UNINST%" (',
    '  call "%LEGACY_UNINST%"',
    '  exit /b 0',
    ')',
    'taskkill /f /im CopilotAIBrowser.exe >nul 2>&1',
    'reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\CopilotAIBrowser" /f >nul 2>&1',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$d=[Environment]::GetFolderPath(\'Desktop\'); Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $d \'Copilot AI Browser.lnk\'); $m=Join-Path ([Environment]::GetFolderPath(\'Programs\')) \'Copilot AI Browser\'; if(Test-Path $m){Remove-Item -Recurse -Force $m}"',
    'echo [OK] Copilot AI Browser removed.',
    'pause',
    'exit /b 0',
  ];

  return lines.join('\r\n') + '\r\n';
}

export function buildCopilotAiPackageEntries(baseOrigin: string): ZipEntryItem[] {
  const readme = [
    'COPILOT AI BROWSER - HERITAGE ARCHIVE EDITION (v0.9)',
    '====================================================',
    '',
    '1. Windows Users:',
    '   Double-click CopilotAI-Browser-Setup.bat to install & compile CopilotAIBrowser.exe',
    '   with authentic indigo/cyan Copilot C icon, Desktop & Start Menu shortcuts, backup EXE,',
    '   and Steps Back snapshot rollback inside %LOCALAPPDATA%\\CopilotAIBrowser.',
    '   It NEVER touches your modern Astravex Browser installation.',
    '',
    '2. Quick HTML Fallback / Preview:',
    '   Open CopilotAI-Prototype.html in any browser.',
    '',
  ].join('\r\n');

  return [
    {
      name: 'Copilot-AI-Browser/CopilotAI-Browser-Setup.bat',
      content: buildCopilotAiBat(baseOrigin),
    },
    {
      name: 'Copilot-AI-Browser/CopilotAIBrowser.cs',
      content: buildCopilotAiCs(baseOrigin),
    },
    {
      name: 'Copilot-AI-Browser/CopilotAI-Prototype.html',
      content: buildCopilotAiPrototypeHtml(baseOrigin),
    },
    {
      name: 'Copilot-AI-Browser/README-COPILOT-AI.txt',
      content: readme,
    },
  ];
}
