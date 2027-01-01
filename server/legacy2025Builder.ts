import { ZipEntryItem } from './windowsPackageBuilder';

export function buildLegacy2025PrototypeHtml(baseOrigin: string): string {
  const safeOrigin = (baseOrigin || 'https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app').replace(/"/g, '');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="X-UA-Compatible" content="IE=edge" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Vortex / Astravex v0.1-alpha (Early 2025 Memorial Edition)</title>
<style>
  body {
    margin: 0;
    padding: 0;
    background: linear-gradient(160deg, #1b1638 0%, #24194d 55%, #111827 100%);
    min-height: 100vh;
    color: #111111;
    font-family: Tahoma, "Segoe UI", Arial, sans-serif;
    font-size: 13px;
  }
  .win-frame {
    max-width: 960px;
    margin: 18px auto;
    background: #ece9d8;
    border-top: 2px solid #ffffff;
    border-left: 2px solid #ffffff;
    border-right: 2px solid #404040;
    border-bottom: 2px solid #404040;
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
  }
  .titlebar {
    background: linear-gradient(90deg, #2d1b69, #6d28d9, #4c2889);
    color: #ffffff;
    padding: 7px 12px;
    font-weight: bold;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .v-badge {
    display: inline-block;
    background: #ffffff;
    color: #4c1d95;
    font-weight: 900;
    padding: 1px 7px;
    border: 1px solid #1e1b4b;
    font-size: 12px;
    margin-right: 8px;
  }
  .toolbar {
    background: #ece9d8;
    padding: 6px 8px;
    border-bottom: 1px solid #aca899;
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    align-items: center;
  }
  .bookmarks {
    background: #e3dfc8;
    padding: 4px 8px;
    border-bottom: 1px solid #aca899;
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .btn3d {
    background: #ece9d8;
    color: #000000;
    border-top: 2px solid #ffffff;
    border-left: 2px solid #ffffff;
    border-right: 2px solid #716f64;
    border-bottom: 2px solid #716f64;
    padding: 3px 9px;
    font-family: Tahoma, Arial, sans-serif;
    font-size: 12px;
    cursor: pointer;
  }
  .btn3d:active {
    border-top: 2px solid #716f64;
    border-left: 2px solid #716f64;
    border-right: 2px solid #ffffff;
    border-bottom: 2px solid #ffffff;
  }
  .urlbox {
    flex: 1;
    min-width: 220px;
    background: #ffffff;
    border-top: 2px solid #716f64;
    border-left: 2px solid #716f64;
    border-right: 2px solid #ffffff;
    border-bottom: 2px solid #ffffff;
    padding: 4px 6px;
    font-family: "Courier New", monospace;
    font-size: 12px;
  }
  .content {
    background: #ffffff;
    margin: 8px;
    padding: 18px;
    border: 1px solid #7f9db9;
  }
  .header-banner {
    background: #f5f3ff;
    border: 1px solid #8b5cf6;
    padding: 14px;
    margin-bottom: 16px;
  }
  h1 {
    margin: 0 0 6px 0;
    font-size: 20px;
    color: #3b1d7a;
  }
  h2 {
    font-size: 15px;
    color: #3b1d7a;
    border-bottom: 1px solid #cccccc;
    padding-bottom: 4px;
    margin-top: 18px;
  }
  .bug-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 8px;
    font-size: 12px;
  }
  .bug-table th, .bug-table td {
    border: 1px solid #b5b5b5;
    padding: 7px 8px;
    text-align: left;
  }
  .bug-table th {
    background: #ede9fe;
  }
  .statusbar {
    background: #ece9d8;
    border-top: 1px solid #aca899;
    padding: 4px 8px;
    font-size: 11px;
    color: #333333;
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }
</style>
</head>
<body>
  <div class="win-frame">
    <div class="titlebar">
      <span><span class="v-badge">V</span>Vortex / Astravex v0.1-alpha (Early 2025 Memorial Edition)</span>
      <span>[ _ ] [ [] ] [ X ]</span>
    </div>
    <div class="toolbar">
      <button class="btn3d" onclick="history.back()">&lt; Back</button>
      <button class="btn3d" onclick="history.forward()">&gt; Fwd</button>
      <button class="btn3d" onclick="location.reload()">Reload</button>
      <input class="urlbox" id="addrInput" value="vortex://legacy-2025-alpha/home" onkeydown="if(event.key==='Enter'){tryNavigate();}" />
      <button class="btn3d" onclick="tryNavigate()">Go</button>
      <button class="btn3d" onclick="openUrl('https://www.google.com')">Google</button>
      <button class="btn3d" onclick="openModernApp()">Open Modern Astravex</button>
    </div>
    <div class="bookmarks">
      <button class="btn3d" onclick="openUrl('https://www.google.com')">Google</button>
      <button class="btn3d" onclick="openUrl('https://www.youtube.com')">YouTube</button>
      <button class="btn3d" onclick="openUrl('https://ar.wikipedia.org')">Wikipedia AR</button>
      <button class="btn3d" onclick="openUrl('https://github.com')">GitHub</button>
      <button class="btn3d" onclick="setStatus('Memorial home loaded.')">2025 Home</button>
    </div>
    <div class="content">
      <div class="header-banner">
        <h1>Vortex &rarr; Astravex v0.1-alpha (Early 2025 Heritage Archive)</h1>
        <div>Engine: Repaired IE11 Trident Mode (Zero Popup Spam) &bull; Sandbox: <code>%LOCALAPPDATA%\\AstravexLegacy2025</code></div>
        <p style="margin:8px 0 0 0; line-height: 1.6;">
          A preserved, working tribute to the earliest days of this browser in 2025 &mdash; starting as <b>Vortex Browser</b> (classic purple <b>V</b> emblem),
          evolving into <b>Copilot Browser AI</b>, and finally becoming modern <b>Astravex v12</b>. All early crashes, broken toolbars, and popup errors are repaired in this edition.
        </p>
      </div>

      <h2>2025 Heritage Evolution Log</h2>
      <table class="bug-table">
        <tr>
          <th>Era</th>
          <th>Classic 2025 Trait</th>
          <th>Status in This Memorial Build</th>
        </tr>
        <tr>
          <td>Stage 01 &mdash; Vortex Browser (V)</td>
          <td>Classic purple V icon, XP-style bevel toolbar, quick bookmarks</td>
          <td>Repaired responsive layout &amp; working retro purple V icon</td>
        </tr>
        <tr>
          <td>Stage 02 &mdash; Copilot Browser AI</td>
          <td>Early Trident WebBrowser control with script popups</td>
          <td>IE11 FEATURE_BROWSER_EMULATION + script-popup suppression ON</td>
        </tr>
        <tr>
          <td>Stage 03 &mdash; Astravex v12</td>
          <td>Full WebView2 engine, liquid glass aurora, atomic backups</td>
          <td>Coexists safely &mdash; isolated in AstravexLegacy2025</td>
        </tr>
      </table>
    </div>
    <div class="statusbar">
      <span id="statusText">Ready &bull; Vortex / Astravex Early 2025 Memorial Edition (Repaired)</span>
      <span>Isolated Archive &bull; Safe Installer</span>
    </div>
  </div>

<script>
  var targetOrigin = "${safeOrigin}";
  function setStatus(msg) {
    document.getElementById('statusText').innerText = msg;
  }
  function openUrl(u) {
    setStatus('Opening: ' + u);
    window.location.href = u;
  }
  function tryNavigate() {
    var val = (document.getElementById('addrInput').value || '').trim();
    if (!val || val.indexOf('vortex://') === 0 || val.indexOf('astravex://') === 0) {
      setStatus('Memorial home loaded.');
      return;
    }
    if (val.indexOf('http://') === 0 || val.indexOf('https://') === 0) {
      openUrl(val);
      return;
    }
    if (val.indexOf('.') !== -1 && val.indexOf(' ') === -1) {
      openUrl('https://' + val);
      return;
    }
    openUrl('https://www.google.com/search?q=' + encodeURIComponent(val));
  }
  function openModernApp() {
    window.location.href = targetOrigin + '/?standalone=1';
  }
</script>
</body>
</html>
`;
}

export function buildLegacy2025Cs(baseOrigin: string): string {
  const safeOrigin = (baseOrigin || 'https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app').replace(/"/g, '');
  return `using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Astravex 2025 Memorial Edition")]
[assembly: AssemblyDescription("Vortex / Astravex v0.1 Early 2025 Heritage Browser")]
[assembly: AssemblyCompany("Astravex Archive")]
[assembly: AssemblyProduct("Astravex 2025 Memorial")]
[assembly: AssemblyVersion("0.1.2025.2")]
[assembly: AssemblyFileVersion("0.1.2025.2")]

namespace AstravexLegacy2025
{
    [ComVisible(true)]
    public class LegacyScriptBridge
    {
        private readonly LegacyBrowserForm _form;

        public LegacyScriptBridge(LegacyBrowserForm form)
        {
            _form = form;
        }

        public void OpenModernAstravex()
        {
            _form.LoadLiveTarget();
        }

        public void OpenUrl(string url)
        {
            _form.NavigateDirect(url);
        }

        public void OpenGoogleHome()
        {
            _form.NavigateDirect("https://www.google.com");
        }
    }

    public class LegacyBrowserForm : Form
    {
        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        private readonly WebBrowser _browser;
        private readonly TextBox _addressBox;
        private readonly Label _statusLabel;
        private readonly CheckBox _classicLagCheck;
        private readonly Button _toggleScriptBtn;
        private readonly string _liveOrigin = "${safeOrigin}";
        private readonly Random _rng = new Random();
        private bool _scriptErrorsSuppressed = true;
        private bool _allowPopups = false;

        private static void EnsureIe11EmulationMode()
        {
            try
            {
                string exeName = Path.GetFileName(Application.ExecutablePath);
                if (string.IsNullOrEmpty(exeName)) exeName = "Astravex2025.exe";
                using (RegistryKey key = Registry.CurrentUser.CreateSubKey(
                    @"Software\\Microsoft\\Internet Explorer\\Main\\FeatureControl\\FEATURE_BROWSER_EMULATION"))
                {
                    if (key != null) key.SetValue(exeName, 11001, RegistryValueKind.DWord);
                }
            }
            catch { }
        }

        public LegacyBrowserForm()
        {
            EnsureIe11EmulationMode();

            Text = "Vortex / Astravex v0.1-alpha (Early 2025 Memorial Edition)";
            Width = 1120;
            Height = 740;
            MinimumSize = new Size(760, 500);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(236, 233, 216);
            Font = new Font("Tahoma", 8.5f);

            try
            {
                string icoPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "astravex2025.ico");
                if (File.Exists(icoPath))
                {
                    Icon = new Icon(icoPath);
                }
                else
                {
                    Icon exeIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                    if (exeIcon != null) Icon = exeIcon;
                }
            }
            catch { }

            Panel headerBanner = new Panel();
            headerBanner.Dock = DockStyle.Top;
            headerBanner.Height = 32;
            headerBanner.BackColor = Color.FromArgb(59, 29, 122);

            Label badge = new Label();
            badge.Text = " V ";
            badge.Font = new Font("Tahoma", 10f, FontStyle.Bold);
            badge.BackColor = Color.White;
            badge.ForeColor = Color.FromArgb(76, 29, 149);
            badge.TextAlign = ContentAlignment.MiddleCenter;
            badge.Width = 30;
            badge.Height = 22;
            badge.Left = 8;
            badge.Top = 5;

            Label titleLbl = new Label();
            titleLbl.Text = "Vortex -> Astravex v0.1-alpha  |  Early 2025 Memorial Edition (Isolated & Fixed)";
            titleLbl.Font = new Font("Tahoma", 9f, FontStyle.Bold);
            titleLbl.ForeColor = Color.White;
            titleLbl.AutoSize = true;
            titleLbl.Left = 46;
            titleLbl.Top = 8;

            headerBanner.Controls.Add(badge);
            headerBanner.Controls.Add(titleLbl);

            Panel topContainer = new Panel();
            topContainer.Dock = DockStyle.Top;
            topContainer.Height = 96;
            topContainer.BackColor = Color.FromArgb(236, 233, 216);
            topContainer.BorderStyle = BorderStyle.FixedSingle;

            Panel row1 = new Panel();
            row1.Dock = DockStyle.Top;
            row1.Height = 34;
            row1.Padding = new Padding(6, 4, 6, 2);

            Panel leftBtns = new Panel();
            leftBtns.Dock = DockStyle.Left;
            leftBtns.Width = 276;

            Button backBtn = MakeRetroButton("< Back", 0, 1, 62);
            Button fwdBtn = MakeRetroButton("Fwd >", 66, 1, 56);
            Button homeBtn = MakeRetroButton("2025 Home", 126, 1, 82);
            Button reloadBtn = MakeRetroButton("Reload", 212, 1, 60);
            leftBtns.Controls.Add(backBtn);
            leftBtns.Controls.Add(fwdBtn);
            leftBtns.Controls.Add(homeBtn);
            leftBtns.Controls.Add(reloadBtn);

            Panel rightBtns = new Panel();
            rightBtns.Dock = DockStyle.Right;
            rightBtns.Width = 216;

            Button goBtn = MakeRetroButton("Go", 4, 1, 44);
            Button googleBtn = MakeRetroButton("Google", 52, 1, 64);
            Button liveBtn = MakeRetroButton("Modern App", 120, 1, 90);
            rightBtns.Controls.Add(goBtn);
            rightBtns.Controls.Add(googleBtn);
            rightBtns.Controls.Add(liveBtn);

            _addressBox = new TextBox();
            _addressBox.Dock = DockStyle.Fill;
            _addressBox.Font = new Font("Consolas", 9.5f);
            _addressBox.Text = "vortex://legacy-2025-alpha/home";
            _addressBox.KeyDown += AddressBox_KeyDown;

            row1.Controls.Add(_addressBox);
            row1.Controls.Add(leftBtns);
            row1.Controls.Add(rightBtns);

            Panel bookmarksRow = new Panel();
            bookmarksRow.Dock = DockStyle.Top;
            bookmarksRow.Height = 29;
            bookmarksRow.BackColor = Color.FromArgb(227, 223, 200);
            bookmarksRow.Padding = new Padding(6, 2, 6, 2);

            Button bmGoogle = MakeRetroButton("Google", 6, 2, 70);
            Button bmYt = MakeRetroButton("YouTube", 80, 2, 78);
            Button bmWiki = MakeRetroButton("Wikipedia", 162, 2, 86);
            Button bmGh = MakeRetroButton("GitHub", 252, 2, 74);
            Button bmArchive = MakeRetroButton("2025 Notes", 330, 2, 94);
            bookmarksRow.Controls.Add(bmGoogle);
            bookmarksRow.Controls.Add(bmYt);
            bookmarksRow.Controls.Add(bmWiki);
            bookmarksRow.Controls.Add(bmGh);
            bookmarksRow.Controls.Add(bmArchive);

            Panel row2 = new Panel();
            row2.Dock = DockStyle.Bottom;
            row2.Height = 31;
            row2.Padding = new Padding(8, 2, 8, 2);

            _classicLagCheck = new CheckBox();
            _classicLagCheck.Text = "Simulate Old 2025 Lag";
            _classicLagCheck.Checked = false;
            _classicLagCheck.Dock = DockStyle.Left;
            _classicLagCheck.Width = 175;

            _toggleScriptBtn = MakeRetroButton("Script Popups: OFF (Fixed)", 188, 2, 178);
            Button popupBtn = MakeRetroButton("Popups: BLOCKED", 372, 2, 130);
            Button aboutBtn = MakeRetroButton("About 2025 Archive", 508, 2, 145);

            row2.Controls.Add(_classicLagCheck);
            row2.Controls.Add(_toggleScriptBtn);
            row2.Controls.Add(popupBtn);
            row2.Controls.Add(aboutBtn);

            topContainer.Controls.Add(row2);
            topContainer.Controls.Add(bookmarksRow);
            topContainer.Controls.Add(row1);

            Panel statusPanel = new Panel();
            statusPanel.Dock = DockStyle.Bottom;
            statusPanel.Height = 24;
            statusPanel.BackColor = Color.FromArgb(236, 233, 216);
            statusPanel.BorderStyle = BorderStyle.Fixed3D;

            _statusLabel = new Label();
            _statusLabel.Dock = DockStyle.Fill;
            _statusLabel.TextAlign = ContentAlignment.MiddleLeft;
            _statusLabel.Text = "Ready - Fixed Early 2025 Vortex / Astravex Edition (IE11 Mode, Safe Isolated Folder)";
            statusPanel.Controls.Add(_statusLabel);

            _browser = new WebBrowser();
            _browser.Dock = DockStyle.Fill;
            _browser.ScriptErrorsSuppressed = _scriptErrorsSuppressed;
            _browser.ObjectForScripting = new LegacyScriptBridge(this);
            _browser.Navigated += Browser_Navigated;
            _browser.DocumentCompleted += Browser_DocumentCompleted;
            _browser.NewWindow += delegate(object s, System.ComponentModel.CancelEventArgs e)
            {
                if (!_allowPopups)
                {
                    e.Cancel = true;
                    _statusLabel.Text = "Blocked a popup window (toggle Popups to allow).";
                }
            };

            Controls.Add(_browser);
            Controls.Add(topContainer);
            Controls.Add(headerBanner);
            Controls.Add(statusPanel);

            backBtn.Click += delegate
            {
                if (_browser.CanGoBack) _browser.GoBack();
                else _statusLabel.Text = "Already at 2025 Memorial start page.";
            };
            fwdBtn.Click += delegate
            {
                if (_browser.CanGoForward) _browser.GoForward();
                else _statusLabel.Text = "No forward page in history.";
            };
            homeBtn.Click += delegate { LoadMemorialHome(); };
            reloadBtn.Click += delegate
            {
                if (_addressBox.Text.StartsWith("vortex://") || _addressBox.Text.StartsWith("astravex://"))
                    LoadMemorialHome();
                else
                    _browser.Refresh();
            };
            goBtn.Click += delegate { NavigateFromBox(); };
            googleBtn.Click += delegate { NavigateDirect("https://www.google.com"); };
            liveBtn.Click += delegate { LoadLiveTarget(); };

            bmGoogle.Click += delegate { NavigateDirect("https://www.google.com"); };
            bmYt.Click += delegate { NavigateDirect("https://www.youtube.com"); };
            bmWiki.Click += delegate { NavigateDirect("https://ar.wikipedia.org"); };
            bmGh.Click += delegate { NavigateDirect("https://github.com"); };
            bmArchive.Click += delegate { LoadMemorialHome(); };

            _toggleScriptBtn.Click += delegate
            {
                _scriptErrorsSuppressed = !_scriptErrorsSuppressed;
                _browser.ScriptErrorsSuppressed = _scriptErrorsSuppressed;
                _toggleScriptBtn.Text = _scriptErrorsSuppressed ? "Script Popups: OFF (Fixed)" : "Script Popups: ON";
            };
            popupBtn.Click += delegate
            {
                _allowPopups = !_allowPopups;
                popupBtn.Text = _allowPopups ? "Popups: ALLOWED" : "Popups: BLOCKED";
            };
            aboutBtn.Click += delegate
            {
                MessageBox.Show(
                    "Vortex / Astravex v0.1-alpha (Early 2025 Memorial Edition)\\n\\n" +
                    "Preserved tribute from the earliest Vortex (V) & Copilot Browser AI era.\\n" +
                    "Includes classic purple V icon, IE11 emulation, Google search fallback, working bookmarks, and safe isolated install in %LOCALAPPDATA%\\\\AstravexLegacy2025.",
                    "About 2025 Memorial Edition",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information
                );
            };

            LoadMemorialHome();
        }

        private Button MakeRetroButton(string text, int left, int top, int width)
        {
            Button btn = new Button();
            btn.Text = text;
            btn.Left = left;
            btn.Top = top;
            btn.Width = width;
            btn.Height = 24;
            btn.UseVisualStyleBackColor = true;
            return btn;
        }

        private void AddressBox_KeyDown(object sender, KeyEventArgs e)
        {
            if (e.KeyCode == Keys.Enter)
            {
                e.SuppressKeyPress = true;
                NavigateFromBox();
            }
        }

        private void NavigateFromBox()
        {
            string url = (_addressBox.Text ?? "").Trim();
            if (url.Length == 0 || url.StartsWith("vortex://", StringComparison.OrdinalIgnoreCase) || url.StartsWith("astravex://", StringComparison.OrdinalIgnoreCase))
            {
                LoadMemorialHome();
                return;
            }
            if (url.StartsWith("http://", StringComparison.OrdinalIgnoreCase) || url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            {
                NavigateDirect(url);
                return;
            }
            if (url.Contains(".") && !url.Contains(" "))
            {
                NavigateDirect("https://" + url);
                return;
            }
            NavigateDirect("https://www.google.com/search?q=" + Uri.EscapeDataString(url));
        }

        public void NavigateDirect(string url)
        {
            if (string.IsNullOrWhiteSpace(url)) return;
            ApplyOptionalLag();
            _addressBox.Text = url;
            _statusLabel.Text = "Navigating: " + url;
            try { _browser.Navigate(url); }
            catch (Exception ex) { _statusLabel.Text = "Navigation error: " + ex.Message; }
        }

        public void LoadLiveTarget()
        {
            NavigateDirect(_liveOrigin + "/?standalone=1");
        }

        private void ApplyOptionalLag()
        {
            if (!_classicLagCheck.Checked) return;
            Text = "Vortex / Astravex v0.1-alpha (Simulating 2025 Delay...)";
            Application.DoEvents();
            Thread.Sleep(240 + _rng.Next(180));
            Text = "Vortex / Astravex v0.1-alpha (Early 2025 Memorial Edition)";
        }

        private void Browser_Navigated(object sender, WebBrowserNavigatedEventArgs e)
        {
            if (e.Url != null && e.Url.Scheme != "about")
            {
                _addressBox.Text = e.Url.ToString();
            }
        }

        private void Browser_DocumentCompleted(object sender, WebBrowserDocumentCompletedEventArgs e)
        {
            string docTitle = "";
            try { docTitle = _browser.DocumentTitle ?? ""; } catch { }
            _statusLabel.Text = string.IsNullOrWhiteSpace(docTitle)
                ? "Loaded (IE11 Heritage Mode - Isolated Sandbox)"
                : "Loaded: " + docTitle + " (IE11 Heritage Mode)";
        }

        private void LoadMemorialHome()
        {
            _addressBox.Text = "vortex://legacy-2025-alpha/home";
            string html = @"<!DOCTYPE html>
<html>
<head><meta charset='utf-8'><meta http-equiv='X-UA-Compatible' content='IE=edge'><title>Vortex / Astravex 2025 Memorial</title>
<style>
  body { font-family: Tahoma, Segoe UI, Arial, sans-serif; font-size: 13px; background: #ffffff; color: #111; margin: 18px; }
  .banner { background: #f5f3ff; border: 2px solid #6d28d9; padding: 14px; margin-bottom: 14px; }
  h1 { margin: 0 0 6px 0; font-size: 20px; color: #3b1d7a; }
  h2 { font-size: 15px; color: #3b1d7a; border-bottom: 1px solid #ccc; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #b5b5b5; padding: 7px; text-align: left; font-size: 12px; }
  th { background: #ede9fe; }
  button { padding: 6px 12px; font-family: Tahoma; font-size: 12px; cursor: pointer; margin-right: 6px; margin-top: 6px; }
</style>
</head>
<body>
  <div class='banner'>
    <h1>Vortex &rarr; Astravex v0.1-alpha &mdash; Early 2025 Memorial Edition</h1>
    <div>Authentic early-2025 tribute (purple <b>V</b> emblem, IE11 mode, real search bar &amp; bookmarks, isolated cleanly in <b>%LOCALAPPDATA%\\AstravexLegacy2025</b>).</div>
  </div>
  <h2>What Was Fixed For Smooth Zero-Problem Setup</h2>
  <table>
    <tr><th>Item</th><th>Fixed in Memorial v0.1.2025.2</th></tr>
    <tr><td>Real Installer &amp; Backup</td><td>Atomic compile (Astravex2025.new.exe &rarr; Astravex2025.exe), backup EXE, build log, and Defender check.</td></tr>
    <tr><td>Windows Apps &amp; Shortcuts</td><td>Desktop &amp; Start Menu shortcuts with retro purple V icon + isolated Uninstall-Astravex2025.bat.</td></tr>
    <tr><td>Search &amp; Bookmarks</td><td>Address bar searches Google when you type words, plus Google, YouTube, Wikipedia &amp; GitHub buttons.</td></tr>
    <tr><td>Zero Popup Spam</td><td>Script errors suppressed &amp; popups blocked by default (both toggleable in the toolbar).</td></tr>
  </table>
  <p style='margin-top: 14px;'>
    <button onclick='window.external.OpenGoogleHome()'>Browse Google</button>
    <button onclick='window.external.OpenUrl(""https://www.youtube.com"")'>Open YouTube</button>
    <button onclick='window.external.OpenModernAstravex()'>Open Modern Astravex</button>
  </p>
</body>
</html>";
            _browser.DocumentText = html;
        }

        [STAThread]
        public static void Main()
        {
            try { SetProcessDPIAware(); } catch { }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new LegacyBrowserForm());
        }
    }
}
`;
}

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

export function buildLegacy2025Bat(baseOrigin: string): string {
  const csSource = buildLegacy2025Cs(baseOrigin);
  const protoHtml = buildLegacy2025PrototypeHtml(baseOrigin);
  const csChunks = toPowerShellBase64Assign('csB64', csSource);
  const htmlChunks = toPowerShellBase64Assign('htmlB64', protoHtml);

  const lines = [
    '@echo off',
    'setlocal EnableExtensions',
    'title Astravex 2025 Memorial Edition - Safe Installer',
    'color 1F',
    'echo ============================================================================',
    'echo   VORTEX / ASTRAVEX v0.1-alpha  -  Early 2025 Memorial Edition [Safe Setup]',
    'echo   Retro Purple [V] Icon * Isolated Sandbox * Zero-Overwrite Protection',
    'echo ============================================================================',
    'echo.',
    'set "LEGACY_DIR=%LOCALAPPDATA%\\AstravexLegacy2025"',
    'set "LEGACY_CS=%LEGACY_DIR%\\Astravex2025.cs"',
    'set "LEGACY_HTML=%LEGACY_DIR%\\Astravex-2025-Prototype.html"',
    'set "LEGACY_ICO=%LEGACY_DIR%\\astravex2025.ico"',
    'set "LEGACY_EXE=%LEGACY_DIR%\\Astravex2025.exe"',
    'set "LEGACY_BACKUP=%LEGACY_DIR%\\Astravex2025.backup.exe"',
    'set "LEGACY_BACKUPS=%LEGACY_DIR%\\backups"',
    'set "LEGACY_DAY1=%LEGACY_BACKUPS%\\day1_v0_1_original"',
    'set "LEGACY_NEW=%LEGACY_DIR%\\Astravex2025.new.exe"',
    'set "LEGACY_STAMP=%LEGACY_DIR%\\legacy_2025_v4.stamp"',
    'set "LEGACY_UNINST=%LEGACY_DIR%\\Uninstall-Astravex2025.bat"',
    'set "LEGACY_LOG=%TEMP%\\astravex_2025_build.log"',
    'set "LEGACY_PS1=%TEMP%\\astravex_write_legacy2025_v4.ps1"',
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
    '  powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $ts = Get-Date -Format \'yyyyMMdd_HHmmss\'; $dst = Join-Path $env:LEGACY_BACKUPS (\'step_\' + $ts); New-Item -ItemType Directory -Force -Path $dst | Out-Null; foreach ($f in @(\'Astravex2025.exe\',\'Astravex2025.cs\',\'Astravex-2025-Prototype.html\',\'astravex2025.ico\')) { $s = Join-Path $env:LEGACY_DIR $f; if (Test-Path $s) { Copy-Item -Force $s (Join-Path $dst $f) -ErrorAction SilentlyContinue } }; $old = Get-ChildItem -LiteralPath $env:LEGACY_BACKUPS -Directory -Filter \'step_*\' | Sort-Object Name -Descending | Select-Object -Skip 10; if ($old) { $old | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue } } catch {}" >nul 2>&1',
    ')',
    'echo [1/5] [##--------] 20%%  Writing repaired 2025 Memorial source, HTML and icon...',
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
    '>> "%LEGACY_PS1%" echo   $br = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.Color]::FromArgb(76,29,149), [System.Drawing.Color]::FromArgb(124,58,237), 45)',
    '>> "%LEGACY_PS1%" echo   $g.FillRectangle($br, $rect)',
    '>> "%LEGACY_PS1%" echo   $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, 3)',
    '>> "%LEGACY_PS1%" echo   $g.DrawRectangle($pen, 3, 3, 57, 57)',
    '>> "%LEGACY_PS1%" echo   $font = New-Object System.Drawing.Font("Tahoma", 32, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)',
    '>> "%LEGACY_PS1%" echo   $sf = New-Object System.Drawing.StringFormat',
    '>> "%LEGACY_PS1%" echo   $sf.Alignment = [System.Drawing.StringAlignment]::Center',
    '>> "%LEGACY_PS1%" echo   $sf.LineAlignment = [System.Drawing.StringAlignment]::Center',
    '>> "%LEGACY_PS1%" echo   $g.DrawString("V", $font, [System.Drawing.Brushes]::White, (New-Object System.Drawing.RectangleF(0,2,64,62)), $sf)',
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
    '  echo [!] Failed to extract Astravex2025.cs.',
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
    'echo [3/5] [######----] 60%%  Compiling Astravex2025.exe safely ^(with backup^)...',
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
    'taskkill /f /im Astravex2025.exe >nul 2>&1',
    'timeout /t 1 /nobreak >nul',
    'move /y "%LEGACY_NEW%" "%LEGACY_EXE%" >nul 2>&1',
    'if not exist "%LEGACY_EXE%" copy /y "%LEGACY_NEW%" "%LEGACY_EXE%" >nul 2>&1',
    'if exist "%LEGACY_EXE%" for %%A in ("%LEGACY_EXE%") do if %%~zA GTR 4096 del /f /q "%LEGACY_NEW%" >nul 2>&1',
    'if not exist "%LEGACY_EXE%" if exist "%LEGACY_BACKUP%" copy /y "%LEGACY_BACKUP%" "%LEGACY_EXE%" >nul 2>&1',
    'if not exist "%LEGACY_EXE%" (',
    '  echo [!] Astravex2025.exe missing after build.',
    '  powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $t = Get-MpThreatDetection -ErrorAction SilentlyContinue | Where-Object { ($_.Resources -join \' \') -match \'Astravex2025\' } | Select-Object -First 1; if ($t) { Write-Host \'    Windows Security quarantined Astravex2025.exe. Open Protection history to Restore/Allow.\' -ForegroundColor Yellow } } catch {}" 2>nul',
    '  if exist "%LEGACY_HTML%" start "" "%LEGACY_HTML%"',
    '  pause',
    '  exit /b 1',
    ')',
    'copy /y "%LEGACY_EXE%" "%LEGACY_BACKUP%" >nul 2>&1',
    'if not exist "%LEGACY_DAY1%\\Astravex2025.exe" (',
    '  mkdir "%LEGACY_DAY1%" >nul 2>&1',
    '  copy /y "%LEGACY_EXE%" "%LEGACY_DAY1%\\Astravex2025.exe" >nul 2>&1',
    '  if exist "%LEGACY_CS%" copy /y "%LEGACY_CS%" "%LEGACY_DAY1%\\Astravex2025.cs" >nul 2>&1',
    '  if exist "%LEGACY_HTML%" copy /y "%LEGACY_HTML%" "%LEGACY_DAY1%\\Astravex-2025-Prototype.html" >nul 2>&1',
    '  if exist "%LEGACY_ICO%" copy /y "%LEGACY_ICO%" "%LEGACY_DAY1%\\astravex2025.ico" >nul 2>&1',
    ')',
    'if exist "%~f0" copy /y "%~f0" "%LEGACY_DIR%\\Astravex-2025-Memorial.bat" >nul 2>&1',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "Unblock-File -LiteralPath $env:LEGACY_EXE -ErrorAction SilentlyContinue; Unblock-File -LiteralPath $env:LEGACY_BACKUP -ErrorAction SilentlyContinue" >nul 2>&1',
    'echo v4>"%LEGACY_STAMP%"',
    '',
    'echo [4/5] [########--] 80%%  Registering isolated Windows Apps entry...',
    '> "%LEGACY_UNINST%" echo @echo off',
    '>> "%LEGACY_UNINST%" echo setlocal',
    '>> "%LEGACY_UNINST%" echo title Uninstall Astravex 2025 Memorial Edition',
    '>> "%LEGACY_UNINST%" echo taskkill /f /im Astravex2025.exe ^>nul 2^>^&1',
    '>> "%LEGACY_UNINST%" echo reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexLegacy2025" /f ^>nul 2^>^&1',
    '>> "%LEGACY_UNINST%" echo powershell -NoProfile -ExecutionPolicy Bypass -Command "$d=[Environment]::GetFolderPath(\'Desktop\'); Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $d \'Astravex 2025 (Memorial).lnk\'); $m=Join-Path ([Environment]::GetFolderPath(\'Programs\')) \'Astravex 2025 Memorial\'; if(Test-Path $m){Remove-Item -Recurse -Force $m}"',
    '>> "%LEGACY_UNINST%" echo set "LD=%%LOCALAPPDATA%%\\AstravexLegacy2025"',
    '>> "%LEGACY_UNINST%" echo cd /d "%%TEMP%%"',
    '>> "%LEGACY_UNINST%" echo echo [OK] Astravex 2025 Memorial removed ^(modern Astravex untouched^).',
    '>> "%LEGACY_UNINST%" echo pause',
    '>> "%LEGACY_UNINST%" echo if exist "%%LD%%" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep 1; Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $env:LD"',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexLegacy2025" /v "DisplayName" /t REG_SZ /d "Astravex 2025 Memorial Edition" /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexLegacy2025" /v "DisplayVersion" /t REG_SZ /d "0.1.2025.2" /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexLegacy2025" /v "Publisher" /t REG_SZ /d "Astravex Archive" /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexLegacy2025" /v "InstallLocation" /t REG_SZ /d "%LEGACY_DIR%" /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexLegacy2025" /v "DisplayIcon" /t REG_SZ /d "%LEGACY_ICO%,0" /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexLegacy2025" /v "UninstallString" /t REG_SZ /d "cmd.exe /c \\"%LEGACY_UNINST%\\"" /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexLegacy2025" /v "NoModify" /t REG_DWORD /d 1 /f >nul',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexLegacy2025" /v "NoRepair" /t REG_DWORD /d 1 /f >nul',
    '',
    'echo [5/5] [##########] 100%% Creating Desktop and Start Menu shortcuts with purple V icon...',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $desk = [Environment]::GetFolderPath(\'Desktop\'); $menu = Join-Path ([Environment]::GetFolderPath(\'Programs\')) \'Astravex 2025 Memorial\'; if (-not (Test-Path $menu)) { New-Item -ItemType Directory -Path $menu | Out-Null }; $ico = if (Test-Path $env:LEGACY_ICO) { $env:LEGACY_ICO + \',0\' } else { $env:LEGACY_EXE + \',0\' }; foreach ($dir in @($desk, $menu)) { $p = Join-Path $dir \'Astravex 2025 (Memorial).lnk\'; if (Test-Path $p) { Remove-Item -Force $p -ErrorAction SilentlyContinue }; $sc = $ws.CreateShortcut($p); $sc.TargetPath = $env:LEGACY_EXE; $sc.WorkingDirectory = $env:LEGACY_DIR; $sc.IconLocation = $ico; $sc.Description = \'Vortex / Astravex v0.1 Early 2025 Memorial Edition\'; $sc.Save() }"',
    'ie4uinit.exe -show >nul 2>&1',
    'echo.',
    'echo [OK] Astravex 2025 Memorial Edition is installed safely in AstravexLegacy2025!',
    '',
    ':CHOOSE_MODE',
    'echo.',
    'echo ============================================================================',
    'echo   Astravex 2025 Memorial Manager (Isolated Archive):',
    'echo     [1] Launch 2025 Memorial EXE     (Classic Vortex V Desktop Window)',
    'echo     [2] Open HTML Archive Prototype  (Instant Browser Preview)',
    'echo     [3] Repair / Rebuild EXE         (Saves backup, rebuilds icon and links)',
    'echo     [4] Verify Integrity Report      (Check EXE/HTML/Icon/Backup snapshots)',
    'echo     [5] Steps Back / Restore Backup  (Roll back to any older snapshot/Day 1)',
    'echo     [6] Open Backups Folder          (View or copy saved snapshots)',
    'echo     [7] Uninstall 2025 Memorial      (Modern Astravex stays untouched)',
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
    '  for %%F in ("Astravex2025.exe" "Astravex2025.backup.exe" "Astravex2025.cs" "Astravex-2025-Prototype.html" "astravex2025.ico") do (',
    '    if exist "%LEGACY_DIR%\\%%~F" (echo   [OK] %%~F) else (echo   [MISSING] %%~F)',
    '  )',
    '  if exist "%LEGACY_DAY1%\\Astravex2025.exe" (echo   [OK] backups\\day1_v0_1_original baseline) else (echo   [MISSING] day1_v0_1_original baseline)',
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
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$dirs = @(); if (Test-Path $env:LEGACY_DAY1) { $dirs += Get-Item -LiteralPath $env:LEGACY_DAY1 }; $steps = Get-ChildItem -LiteralPath $env:LEGACY_BACKUPS -Directory -Filter \'step_*\' -ErrorAction SilentlyContinue | Sort-Object Name -Descending; if ($steps) { $dirs += $steps }; if ($dirs.Count -eq 0) { Write-Host \'  No snapshots saved yet. Run option [3] Repair/Rebuild first.\' -ForegroundColor Yellow; exit 0 }; for ($i=0; $i -lt $dirs.Count; $i++) { $tag = if ($dirs[$i].Name -eq \'day1_v0_1_original\') { \' [EARLIEST DAY-1 ORIGINAL]\' } else { \'\' }; Write-Host (\'  [\' + ($i+1) + \'] \' + $dirs[$i].Name + $tag + \'  (\' + $dirs[$i].LastWriteTime.ToString(\'yyyy-MM-dd HH:mm\') + \')\') }; Write-Host \'  [0] Cancel and return to menu\'; $pick = Read-Host \'Enter snapshot number to restore\'; if ($pick -notmatch \'^[0-9]+$\') { exit 0 }; $n = [int]$pick; if ($n -lt 1 -or $n -gt $dirs.Count) { exit 0 }; $src = $dirs[$n-1].FullName; $exeSrc = Join-Path $src \'Astravex2025.exe\'; if (-not (Test-Path $exeSrc)) { Write-Host \'  Snapshot EXE missing.\' -ForegroundColor Red; exit 1 }; if (Test-Path $env:LEGACY_EXE) { $pre = Join-Path $env:LEGACY_BACKUPS (\'step_\' + (Get-Date -Format \'yyyyMMdd_HHmmss\')); New-Item -ItemType Directory -Force -Path $pre | Out-Null; Copy-Item -Force $env:LEGACY_EXE (Join-Path $pre \'Astravex2025.exe\') -ErrorAction SilentlyContinue }; Stop-Process -Name \'Astravex2025\' -Force -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 400; foreach ($f in @(\'Astravex2025.exe\',\'Astravex2025.cs\',\'Astravex-2025-Prototype.html\',\'astravex2025.ico\')) { $s = Join-Path $src $f; if (Test-Path $s) { Copy-Item -Force $s (Join-Path $env:LEGACY_DIR $f) -ErrorAction SilentlyContinue } }; Unblock-File -LiteralPath $env:LEGACY_EXE -ErrorAction SilentlyContinue; Write-Host (\'  [OK] Restored snapshot: \' + $dirs[$n-1].Name) -ForegroundColor Green; Start-Process -FilePath $env:LEGACY_EXE"',
    'pause',
    'goto :CHOOSE_MODE',
    '',
    ':DO_UNINSTALL',
    'if exist "%LEGACY_UNINST%" (',
    '  call "%LEGACY_UNINST%"',
    '  exit /b 0',
    ')',
    'taskkill /f /im Astravex2025.exe >nul 2>&1',
    'reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexLegacy2025" /f >nul 2>&1',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$d=[Environment]::GetFolderPath(\'Desktop\'); Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $d \'Astravex 2025 (Memorial).lnk\'); $m=Join-Path ([Environment]::GetFolderPath(\'Programs\')) \'Astravex 2025 Memorial\'; if(Test-Path $m){Remove-Item -Recurse -Force $m}"',
    'echo [OK] Astravex 2025 Memorial removed.',
    'pause',
    'exit /b 0',
  ];

  return lines.join('\r\n') + '\r\n';
}

export function buildLegacy2025PackageEntries(baseOrigin: string): ZipEntryItem[] {
  const readme = [
    'VORTEX / ASTRAVEX BROWSER - EARLY 2025 MEMORIAL EDITION (v0.1.2025.2)',
    '=====================================================================',
    '',
    '1. Windows Users:',
    '   Double-click Astravex-2025-Memorial.bat to install & compile Astravex2025.exe',
    '   with a real retro purple V icon, Desktop & Start Menu shortcuts, backup EXE,',
    '   and isolated Windows Apps uninstall entry inside %LOCALAPPDATA%\\AstravexLegacy2025.',
    '   It NEVER touches your modern Astravex Browser installation.',
    '',
    '2. Quick HTML Fallback / Preview:',
    '   Open Astravex-2025-Prototype.html in any browser.',
    '',
  ].join('\r\n');

  return [
    {
      name: 'Astravex-2025-Memorial/Astravex-2025-Memorial.bat',
      content: buildLegacy2025Bat(baseOrigin),
    },
    {
      name: 'Astravex-2025-Memorial/Astravex2025.cs',
      content: buildLegacy2025Cs(baseOrigin),
    },
    {
      name: 'Astravex-2025-Memorial/Astravex-2025-Prototype.html',
      content: buildLegacy2025PrototypeHtml(baseOrigin),
    },
    {
      name: 'Astravex-2025-Memorial/README-2025-MEMORIAL.txt',
      content: readme,
    },
  ];
}
