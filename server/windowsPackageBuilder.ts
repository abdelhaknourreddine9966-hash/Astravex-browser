import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface ZipEntryItem {
  name: string;
  content: Buffer | string;
}

interface CachedWebView2Dlls {
  coreDll: Buffer;
  winFormsDll: Buffer;
  loaderDll: Buffer;
}

let cachedWebView2DllsPromise: Promise<CachedWebView2Dlls | null> | null = null;

function extractZipEntry(zipPath: string, entryPath: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    execFile(
      'unzip',
      ['-p', zipPath, entryPath],
      { encoding: 'buffer', maxBuffer: 8 * 1024 * 1024 },
      (err, stdout) => {
        if (err || !Buffer.isBuffer(stdout) || stdout.length === 0) {
          return reject(err || new Error(`Missing ${entryPath} in nupkg`));
        }
        resolve(stdout);
      }
    );
  });
}

export async function getPrebundledWebView2Dlls(): Promise<CachedWebView2Dlls | null> {
  if (cachedWebView2DllsPromise) return cachedWebView2DllsPromise;

  cachedWebView2DllsPromise = (async () => {
    let tmpZip = '';
    try {
      const nupkgUrl =
        'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4402.50/microsoft.web.webview2.1.0.4402.50.nupkg';
      const resp = await fetch(nupkgUrl, { signal: AbortSignal.timeout(15000) });
      if (!resp.ok) throw new Error(`NuGet HTTP ${resp.status}`);
      const buf = Buffer.from(await resp.arrayBuffer());
      tmpZip = path.join(os.tmpdir(), `ax-wv2-${Date.now()}.nupkg`);
      await fs.promises.writeFile(tmpZip, buf);

      const [coreDll, winFormsDll, loaderDll] = await Promise.all([
        extractZipEntry(tmpZip, 'lib/net462/Microsoft.Web.WebView2.Core.dll'),
        extractZipEntry(tmpZip, 'lib/net462/Microsoft.Web.WebView2.WinForms.dll'),
        extractZipEntry(tmpZip, 'runtimes/win-x64/native/WebView2Loader.dll'),
      ]);
      return { coreDll, winFormsDll, loaderDll };
    } catch {
      // Clear failed promise so a later download attempt can retry
      cachedWebView2DllsPromise = null;
      return null;
    } finally {
      if (tmpZip) {
        await fs.promises.rm(tmpZip, { force: true }).catch(() => {});
      }
    }
  })();

  return cachedWebView2DllsPromise;
}

export function collectBuiltDistEntries(zipRootPrefix: string): ZipEntryItem[] {
  const distDir = path.resolve(process.cwd(), 'dist');
  if (!fs.existsSync(distDir)) return [];

  const entries: ZipEntryItem[] = [];
  const walk = (dir: string, relBase: string) => {
    let items: fs.Dirent[] = [];
    try {
      items = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const item of items) {
      const fullPath = path.join(dir, item.name);
      const relPath = relBase ? `${relBase}/${item.name}` : item.name;
      if (item.isDirectory()) {
        walk(fullPath, relPath);
        continue;
      }
      if (!item.isFile()) continue;
      // Exclude backend bundle & source maps not needed for local static UI shell
      if (/^server\.cjs(?:\.map)?$/i.test(item.name) || /\.map$/i.test(item.name)) {
        continue;
      }
      try {
        entries.push({
          name: `${zipRootPrefix}/dist/${relPath}`,
          content: fs.readFileSync(fullPath),
        });
      } catch {}
    }
  };
  walk(distDir, '');
  return entries;
}

export function getBundledWindowsIcon(): Buffer | null {
  try {
    const icoPath = path.resolve(process.cwd(), 'public', 'astravex.ico');
    if (fs.existsSync(icoPath)) return fs.readFileSync(icoPath);
  } catch {}
  return null;
}

/**
 * Pure C# 5 (.NET Framework 4.6.2+ / 4.8) WinForms host using Windows' built-in csc.exe
 * so Windows users NEVER have to install .NET 8 SDK, Node.js, Visual Studio, or npm.
 */
export const ASTRAVEX_ZERO_TOOLS_CS = `using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Pipes;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Astravex Browser")]
[assembly: AssemblyDescription("Astravex Desktop Browser (WebView2 Native Host)")]
[assembly: AssemblyCompany("Astravex")]
[assembly: AssemblyProduct("Astravex Browser")]
[assembly: AssemblyVersion("17.4.0.0")]
[assembly: AssemblyFileVersion("17.4.0.0")]

namespace AstravexWebView2
{
    internal static class Program
    {
        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        [STAThread]
        private static void Main(string[] args)
        {
            try { SetProcessDPIAware(); } catch { }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            bool liteMode = false;
            bool hasExplicitLaunchUrl = false;
            string startUrl = "https://www.google.com";
            if (args != null)
            {
                for (int i = 0; i < args.Length; i++)
                {
                    string a = (args[i] ?? "").Trim();
                    if (a.Equals("--lite", StringComparison.OrdinalIgnoreCase) ||
                        a.Equals("/lite", StringComparison.OrdinalIgnoreCase))
                    {
                        liteMode = true;
                    }
                    else if (a.StartsWith("astravex://", StringComparison.OrdinalIgnoreCase))
                    {
                        string inner = a.Substring("astravex://".Length).TrimStart('/');
                        if (!string.IsNullOrEmpty(inner))
                        {
                            if (!inner.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                                !inner.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                            {
                                inner = "https://" + inner;
                            }
                            if (Uri.IsWellFormedUriString(inner, UriKind.Absolute))
                            {
                                startUrl = inner;
                                hasExplicitLaunchUrl = true;
                            }
                        }
                    }
                    else if ((a.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
                              a.StartsWith("https://", StringComparison.OrdinalIgnoreCase)) &&
                             Uri.IsWellFormedUriString(a, UriKind.Absolute))
                    {
                        startUrl = a;
                        hasExplicitLaunchUrl = true;
                    }
                    else if (!a.StartsWith("-") && !a.StartsWith("/") && File.Exists(a))
                    {
                        try
                        {
                            startUrl = new Uri(Path.GetFullPath(a)).AbsoluteUri;
                            hasExplicitLaunchUrl = true;
                        }
                        catch { }
                    }
                }
            }

            bool createdNew = false;
            using (Mutex singleMutex = new Mutex(true, "Local\\\\AstravexBrowser_SingleInstance_v1", out createdNew))
            {
                if (!createdNew)
                {
                    try
                    {
                        using (NamedPipeClientStream pipe = new NamedPipeClientStream(".", "AstravexBrowser_Pipe_v1", PipeDirection.Out))
                        {
                            pipe.Connect(1400);
                            using (StreamWriter sw = new StreamWriter(pipe))
                            {
                                sw.AutoFlush = true;
                                sw.WriteLine(hasExplicitLaunchUrl ? ("OPEN|" + startUrl) : "FOCUS");
                            }
                        }
                        return;
                    }
                    catch { }
                }
                Application.Run(new ZeroSetupMainForm(startUrl, hasExplicitLaunchUrl, liteMode));
            }
        }
    }

    internal class NativeDownloadEntry
    {
        public string Id;
        public string Filename;
        public string FullPath;
        public string Url;
        public long BytesReceived;
        public long TotalBytes;
        public bool CanResume;
        public string State;
        public CoreWebView2DownloadOperation Operation;
    }

    public class ZeroSetupMainForm : Form
    {
        private readonly Panel _topBar = new Panel();
        private readonly Button _btnBack = new Button();
        private readonly Button _btnForward = new Button();
        private readonly Button _btnReload = new Button();
        private readonly Button _btnHome = new Button();
        private readonly TextBox _urlBox = new TextBox();
        private readonly Button _btnGo = new Button();
        private readonly Button _btnYt = new Button();
        private readonly Button _btnDownloads = new Button();
        private readonly Button _btnTrim = new Button();
        private readonly CheckBox _chkAdBlock = new CheckBox();
        private readonly WebView2 _webView = new WebView2();
        private readonly Dictionary<string, WebView2> _tabViews = new Dictionary<string, WebView2>();
        private readonly Dictionary<string, Task<WebView2>> _tabViewInitTasks = new Dictionary<string, Task<WebView2>>();
        private readonly Dictionary<string, Rectangle> _tabBounds = new Dictionary<string, Rectangle>();
        private readonly Dictionary<string, string> _tabUrls = new Dictionary<string, string>();
        private readonly Dictionary<string, string> _tabLastRequestedUrl = new Dictionary<string, string>();
        private readonly Dictionary<string, DateTime> _tabLastActiveUtc = new Dictionary<string, DateTime>();
        private readonly Dictionary<string, string> _tabSnapshots = new Dictionary<string, string>();
        private readonly HashSet<string> _visibleTabIds = new HashSet<string>();
        private readonly List<NativeDownloadEntry> _downloads = new List<NativeDownloadEntry>();
        private readonly JavaScriptSerializer _json = new JavaScriptSerializer();
        private Form _downloadsForm = null;
        private ListView _downloadsListView = null;
        private CoreWebView2Environment _env;
        private string _activeTabId;
        private bool _overlayHidden = false;
        private int _overlaySeq = 0;
        private System.Windows.Forms.Timer _idleTrimTimer = null;
        private NotifyIcon _trayIcon = null;
        private string _flagsFilePath = "";
        private string _customUserAgent = "";
        private bool _adBlockEnabled = true;
        private bool _blockAds = true;
        private bool _blockPopups = true;
        private bool _blockTrackers = true;
        private bool _cosmeticFilter = true;
        private bool _shieldStrict = true;
        private readonly List<string> _shieldAllowlist = new List<string>();
        private readonly string _startUrl;
        private readonly bool _hasExplicitLaunchUrl;
        private readonly bool _liteMode;
        private bool _isClosing = false;
        private bool _hostUiReady = false;
        private string _pendingExternalUrl = null;
        private bool _gameModeEnabled = false;
        private string _gameServiceId = "geofs";
        private string _gameResolution = "720p";
        private int _gameTargetFps = 60;
        private bool _gameKeepBehind = true;
        private bool _gameTimerPeriodActive = false;

        private bool _customWindowChrome = false;
        private CoreWebView2PreferredColorScheme _preferredColorScheme = CoreWebView2PreferredColorScheme.Dark;
        private bool _lastReportedMaximized = false;
        private string _distDir = null;
        private PopupOverlayForm _popupForm = null;
        private WebView2 _popupWebView = null;
        private bool _popupHostReady = false;
        private bool _popupPrewarmStarted = false;
        private string _activePopupKind = "";
        private string _pendingPopupJson = null;
        private DateTime _popupOpenedUtc = DateTime.MinValue;
        private bool _popupAnchorBottom = false;
        private int _popupAnchorBottomScreenY = 0;

        private static readonly string[] BlockedAdDomains = new string[]
        {
            "doubleclick.net",
            "googleadservices.com",
            "googlesyndication.com",
            "adnxs.com",
            "taboola.com",
            "outbrain.com",
            "popads.net",
            "popcash.net",
            "propellerads.com",
            "exoclick.com",
            "adsterra.com",
            "hilltopads.com",
            "monetag.com",
            "revcontent.com",
            "mgid.com",
            "clickadu.com",
            "juicyads.com",
            "trafficjunky.net",
            "zedo.com",
            "adroll.com",
            "pubmatic.com",
            "rubiconproject.com",
            "criteo.com",
            "smartadserver.com",
            "yieldmo.com",
            "openx.net",
            "media.net",
            "adform.net",
            "adsrvr.org",
            "amazon-adsystem.com",
            "moatads.com",
            "serving-sys.com",
            "2mdn.net",
            "bidswitch.net"
        };

        private static readonly string[] BlockedTrackerDomains = new string[]
        {
            "google-analytics.com",
            "googletagmanager.com",
            "scorecardresearch.com",
            "hotjar.com",
            "mixpanel.com",
            "amplitude.com",
            "segment.io",
            "segment.com",
            "clarity.ms",
            "quantserve.com",
            "fullstory.com",
            "newrelic.com",
            "nr-data.net",
            "bat.bing.com",
            "mc.yandex.ru",
            "connect.facebook.net",
            "pixel.advertising.com",
            "ads-twitter.com",
            "analytics.tiktok.com",
            "tr.snapchat.com",
            "loggly.com",
            "heapanalytics.com"
        };

        private static readonly string[] BlockedGameBloatDomains = new string[]
        {
            "intercom.io",
            "intercomcdn.com",
            "drift.com",
            "driftt.com",
            "zendesk.com",
            "zdassets.com",
            "crisp.chat",
            "tawk.to",
            "tidio.co",
            "livechatinc.com",
            "hubspot.com",
            "hs-scripts.com",
            "hs-analytics.net",
            "logrocket.com",
            "mouseflow.com",
            "smartlook.com",
            "luckyorange.com",
            "inspectlet.com",
            "sentry.io",
            "bugsnag.com",
            "cdn.cookielaw.org",
            "onetrust.com",
            "cookiebot.com"
        };

        [StructLayout(LayoutKind.Sequential)]
        private struct RECT
        {
            public int left;
            public int top;
            public int right;
            public int bottom;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct NCCALCSIZE_PARAMS
        {
            public RECT rgrc0;
            public RECT rgrc1;
            public RECT rgrc2;
            public IntPtr lppos;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct MARGINS
        {
            public int cxLeftWidth;
            public int cxRightWidth;
            public int cyTopHeight;
            public int cyBottomHeight;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct PROCESS_POWER_THROTTLING_STATE
        {
            public uint Version;
            public uint ControlMask;
            public uint StateMask;
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct PROCESSENTRY32
        {
            public uint dwSize;
            public uint cntUsage;
            public uint th32ProcessID;
            public IntPtr th32DefaultHeapID;
            public uint th32ModuleID;
            public uint cntThreads;
            public uint th32ParentProcessID;
            public int pcPriClassBase;
            public uint dwFlags;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
            public string szExeFile;
        }

        [DllImport("kernel32.dll")]
        private static extern bool SetProcessWorkingSetSize(IntPtr proc, IntPtr min, IntPtr max);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool SetProcessInformation(IntPtr hProcess, int ProcessInformationClass, ref PROCESS_POWER_THROTTLING_STATE ProcessInformation, int ProcessInformationSize);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, int dwProcessId);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool CloseHandle(IntPtr hObject);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr CreateToolhelp32Snapshot(uint dwFlags, uint th32ProcessID);

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool Process32First(IntPtr hSnapshot, ref PROCESSENTRY32 lppe);

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool Process32Next(IntPtr hSnapshot, ref PROCESSENTRY32 lppe);

        [DllImport("winmm.dll")]
        private static extern uint timeBeginPeriod(uint uPeriod);

        [DllImport("winmm.dll")]
        private static extern uint timeEndPeriod(uint uPeriod);

        [DllImport("user32.dll")]
        private static extern bool ReleaseCapture();

        [DllImport("user32.dll")]
        private static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll")]
        private static extern int GetSystemMetrics(int nIndex);

        [DllImport("user32.dll")]
        private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int x, int y, int cx, int cy, uint uFlags);

        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        [DllImport("dwmapi.dll")]
        private static extern int DwmExtendFrameIntoClientArea(IntPtr hWnd, ref MARGINS pMarInset);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern int GetWindowLong(IntPtr hWnd, int nIndex);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

        internal class PopupOverlayForm : Form
        {
            public bool NoActivate = false;

            public PopupOverlayForm()
            {
                FormBorderStyle = FormBorderStyle.None;
                ShowInTaskbar = false;
                ShowIcon = false;
                StartPosition = FormStartPosition.Manual;
                DoubleBuffered = true;
                BackColor = Color.FromArgb(15, 20, 34);
                HandleCreated += delegate {
                    ApplyWindowCornersAndTheme(true);
                    SetNoActivate(NoActivate);
                };
            }

            public void ApplyWindowCornersAndTheme(bool dark)
            {
                try
                {
                    if (!IsHandleCreated) return;
                    int darkVal = dark ? 1 : 0;
                    if (DwmSetWindowAttribute(Handle, 20, ref darkVal, 4) != 0)
                    {
                        DwmSetWindowAttribute(Handle, 19, ref darkVal, 4);
                    }
                    int roundCorners = 2;
                    DwmSetWindowAttribute(Handle, 33, ref roundCorners, 4);
                    BackColor = dark ? Color.FromArgb(15, 20, 34) : Color.White;
                }
                catch { }
            }

            public void SetNoActivate(bool val)
            {
                NoActivate = val;
                try
                {
                    if (IsHandleCreated)
                    {
                        int ex = GetWindowLong(Handle, -20);
                        if (val) ex |= 0x08000000;
                        else ex &= ~0x08000000;
                        SetWindowLong(Handle, -20, ex);
                    }
                }
                catch { }
            }

            protected override bool ShowWithoutActivation
            {
                get { return NoActivate; }
            }

            protected override CreateParams CreateParams
            {
                get
                {
                    CreateParams cp = base.CreateParams;
                    cp.ExStyle |= 0x00000080; // WS_EX_TOOLWINDOW
                    if (NoActivate)
                    {
                        cp.ExStyle |= 0x08000000; // WS_EX_NOACTIVATE
                    }
                    return cp;
                }
            }
        }

        private void ApplyNativeWindowEffects()
        {
            try
            {
                if (!IsHandleCreated) return;
                int dark = (_preferredColorScheme == CoreWebView2PreferredColorScheme.Light) ? 0 : 1;
                if (DwmSetWindowAttribute(Handle, 20, ref dark, 4) != 0)
                {
                    DwmSetWindowAttribute(Handle, 19, ref dark, 4);
                }
                int roundCorners = 2;
                DwmSetWindowAttribute(Handle, 33, ref roundCorners, 4);
                if (_customWindowChrome)
                {
                    MARGINS mg = new MARGINS { cxLeftWidth = 0, cxRightWidth = 0, cyTopHeight = 0, cyBottomHeight = 1 };
                    DwmExtendFrameIntoClientArea(Handle, ref mg);
                    SetWindowPos(Handle, IntPtr.Zero, 0, 0, 0, 0, 0x0027);
                }
            }
            catch { }
        }

        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams cp = base.CreateParams;
                if (_customWindowChrome)
                {
                    // Strip WS_CAPTION (0x00C00000) and WS_SYSMENU (0x00080000) so Windows NEVER renders native titlebar buttons
                    cp.Style &= ~0x00C00000;
                    cp.Style &= ~0x00080000;
                    cp.Style |= 0x00020000; // WS_MINIMIZEBOX for taskbar minimize/restore
                    cp.Style |= 0x00010000; // WS_MAXIMIZEBOX
                    cp.ExStyle &= ~0x00000001; // WS_EX_DLGMODALFRAME
                }
                return cp;
            }
        }

        protected override void WndProc(ref Message m)
        {
            if (_customWindowChrome && m.Msg == 0x0083 && m.WParam != IntPtr.Zero)
            {
                if (WindowState == FormWindowState.Maximized)
                {
                    try
                    {
                        Rectangle wa = Screen.FromHandle(Handle).WorkingArea;
                        NCCALCSIZE_PARAMS nc = (NCCALCSIZE_PARAMS)Marshal.PtrToStructure(m.LParam, typeof(NCCALCSIZE_PARAMS));
                        nc.rgrc0.left = wa.Left;
                        nc.rgrc0.top = wa.Top;
                        nc.rgrc0.right = wa.Right;
                        nc.rgrc0.bottom = wa.Bottom;
                        Marshal.StructureToPtr(nc, m.LParam, false);
                    }
                    catch { }
                }
                m.Result = IntPtr.Zero;
                return;
            }

            if (_customWindowChrome && m.Msg == 0x0084)
            {
                base.WndProc(ref m);
                if (m.Result == (IntPtr)1 && WindowState == FormWindowState.Normal)
                {
                    long lp = m.LParam.ToInt64();
                    int screenX = (short)(lp & 0xFFFF);
                    int screenY = (short)((lp >> 16) & 0xFFFF);
                    Point pt = PointToClient(new Point(screenX, screenY));
                    const int grip = 8;
                    bool left = pt.X <= grip;
                    bool right = pt.X >= ClientSize.Width - grip;
                    bool top = pt.Y <= grip;
                    bool bottom = pt.Y >= ClientSize.Height - grip;
                    if (top && left) m.Result = (IntPtr)13;
                    else if (top && right) m.Result = (IntPtr)14;
                    else if (bottom && left) m.Result = (IntPtr)16;
                    else if (bottom && right) m.Result = (IntPtr)17;
                    else if (left) m.Result = (IntPtr)10;
                    else if (right) m.Result = (IntPtr)11;
                    else if (top) m.Result = (IntPtr)12;
                    else if (bottom) m.Result = (IntPtr)15;
                }
                return;
            }

            base.WndProc(ref m);
        }

        public ZeroSetupMainForm(string startUrl, bool hasExplicitLaunchUrl, bool liteMode)
        {
            _startUrl = startUrl;
            _hasExplicitLaunchUrl = hasExplicitLaunchUrl;
            _liteMode = liteMode;
            _customWindowChrome = !liteMode && (FindBuiltUiFolder() != null);
            _json.MaxJsonLength = 4 * 1024 * 1024;
            StartSingleInstancePipeServer();
            Text = _liteMode
                ? "Astravex Browser Lite (Low RAM Engine)"
                : "Astravex Browser (Effects Edition)";
            Width = 1280;
            Height = 820;
            MinimumSize = new Size(640, 420);
            BackColor = Color.FromArgb(15, 17, 26);
            KeyPreview = true;
            DoubleBuffered = true;
            if (_customWindowChrome)
            {
                FormBorderStyle = FormBorderStyle.None;
                ControlBox = false;
                MinimizeBox = false;
                MaximizeBox = false;
                ShowIcon = false;
                MaximizedBounds = Screen.FromControl(this).WorkingArea;
            }
            Padding = _customWindowChrome ? new Padding(4) : new Padding(0);
            Opacity = 0.0;
            HandleCreated += delegate {
                if (_customWindowChrome)
                {
                    try { MaximizedBounds = Screen.FromHandle(Handle).WorkingArea; } catch { }
                }
                ApplyNativeWindowEffects();
            };
            Resize += delegate {
                if (_customWindowChrome)
                {
                    try { MaximizedBounds = Screen.FromHandle(Handle).WorkingArea; } catch { }
                    Padding nextPad = (WindowState == FormWindowState.Maximized) ? new Padding(0) : new Padding(4);
                    if (Padding != nextPad) Padding = nextPad;
                }
                bool isMax = (WindowState == FormWindowState.Maximized);
                if (isMax != _lastReportedMaximized)
                {
                    _lastReportedMaximized = isMax;
                    EmitToHost(new { type = "window-state", maximized = isMax });
                }
                if (WindowState == FormWindowState.Minimized)
                {
                    HideNativePopup(true);
                    TrimMemoryNow();
                }
                else if (_popupForm != null && _popupForm.Visible)
                {
                    HideNativePopup(true);
                }
            };
            Move += delegate {
                if (_popupForm != null && _popupForm.Visible)
                {
                    HideNativePopup(true);
                }
            };
            Deactivate += delegate {
                try
                {
                    BeginInvoke((Action)(delegate {
                        if (_isClosing || IsDisposed) return;
                        if (_popupForm != null && _popupForm.Visible)
                        {
                            Form active = Form.ActiveForm;
                            if (active != this && active != _popupForm)
                            {
                                HideNativePopup(true);
                            }
                        }
                    }));
                }
                catch { }
            };
            _idleTrimTimer = new System.Windows.Forms.Timer();
            _idleTrimTimer.Interval = 20000;
            _idleTrimTimer.Tick += delegate { IdleTrimBackgroundTabs(); };
            _idleTrimTimer.Start();
            Shown += delegate {
                try
                {
                    System.Windows.Forms.Timer fade = new System.Windows.Forms.Timer();
                    fade.Interval = 14;
                    fade.Tick += delegate {
                        if (_isClosing || IsDisposed)
                        {
                            fade.Stop();
                            fade.Dispose();
                            return;
                        }
                        if (Opacity >= 0.96)
                        {
                            Opacity = 1.0;
                            fade.Stop();
                            fade.Dispose();
                        }
                        else
                        {
                            Opacity += 0.14;
                        }
                    };
                    fade.Start();
                }
                catch { Opacity = 1.0; }
            };

            try
            {
                string icoPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "astravex.ico");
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

            _topBar.Dock = DockStyle.Top;
            _topBar.Height = 44;
            _topBar.Padding = new Padding(6, 7, 6, 7);
            _topBar.BackColor = Color.FromArgb(26, 26, 34);

            ConfigureNavButton(_btnBack, "<", 34, delegate {
                CoreWebView2 c = GetActiveCore();
                if (c != null && c.CanGoBack) c.GoBack();
            });
            ConfigureNavButton(_btnForward, ">", 34, delegate {
                CoreWebView2 c = GetActiveCore();
                if (c != null && c.CanGoForward) c.GoForward();
            });
            ConfigureNavButton(_btnReload, "R", 34, delegate {
                CoreWebView2 c = GetActiveCore();
                if (c != null) c.Reload();
            });
            ConfigureNavButton(_btnHome, "H", 34, delegate {
                NavigateNormalized("https://www.google.com", GetActiveCore());
            });

            _urlBox.Dock = DockStyle.Fill;
            _urlBox.Font = new Font("Segoe UI", 10.5f);
            _urlBox.BackColor = Color.FromArgb(35, 35, 45);
            _urlBox.ForeColor = Color.White;
            _urlBox.BorderStyle = BorderStyle.FixedSingle;
            _urlBox.Text = _startUrl;
            _urlBox.KeyDown += delegate(object s, KeyEventArgs e) {
                if (e.KeyCode == Keys.Enter)
                {
                    e.SuppressKeyPress = true;
                    NavigateNormalized(_urlBox.Text, GetActiveCore());
                }
            };

            _btnGo.Text = "Go";
            _btnGo.Dock = DockStyle.Right;
            _btnGo.Width = 50;
            _btnGo.FlatStyle = FlatStyle.Flat;
            _btnGo.FlatAppearance.BorderSize = 0;
            _btnGo.BackColor = Color.FromArgb(2, 132, 199);
            _btnGo.ForeColor = Color.White;
            _btnGo.Click += delegate { NavigateNormalized(_urlBox.Text, GetActiveCore()); };

            _btnYt.Text = "YT";
            _btnYt.Dock = DockStyle.Right;
            _btnYt.Width = 38;
            _btnYt.FlatStyle = FlatStyle.Flat;
            _btnYt.FlatAppearance.BorderSize = 0;
            _btnYt.BackColor = Color.FromArgb(185, 28, 28);
            _btnYt.ForeColor = Color.White;
            _btnYt.Click += delegate { NavigateNormalized("https://www.youtube.com", GetActiveCore()); };

            _btnDownloads.Text = "DL";
            _btnDownloads.Dock = DockStyle.Right;
            _btnDownloads.Width = 48;
            _btnDownloads.FlatStyle = FlatStyle.Flat;
            _btnDownloads.FlatAppearance.BorderSize = 0;
            _btnDownloads.BackColor = Color.FromArgb(14, 116, 144);
            _btnDownloads.ForeColor = Color.White;
            _btnDownloads.Click += delegate { OpenDownloadsWindow(); };

            _btnTrim.Text = "RAM";
            _btnTrim.Dock = DockStyle.Right;
            _btnTrim.Width = 52;
            _btnTrim.FlatStyle = FlatStyle.Flat;
            _btnTrim.FlatAppearance.BorderSize = 0;
            _btnTrim.BackColor = Color.FromArgb(43, 42, 56);
            _btnTrim.ForeColor = Color.LightSkyBlue;
            _btnTrim.Click += delegate { TrimMemoryNow(); };

            _chkAdBlock.Text = "Shield";
            _chkAdBlock.Checked = true;
            _chkAdBlock.Dock = DockStyle.Right;
            _chkAdBlock.Width = 68;
            _chkAdBlock.ForeColor = Color.LightGray;
            _chkAdBlock.CheckedChanged += delegate { _adBlockEnabled = _chkAdBlock.Checked; };

            _topBar.Controls.Add(_urlBox);
            _topBar.Controls.Add(_btnGo);
            _topBar.Controls.Add(_btnYt);
            _topBar.Controls.Add(_btnDownloads);
            _topBar.Controls.Add(_btnTrim);
            _topBar.Controls.Add(_chkAdBlock);
            _topBar.Controls.Add(_btnHome);
            _topBar.Controls.Add(_btnReload);
            _topBar.Controls.Add(_btnForward);
            _topBar.Controls.Add(_btnBack);

            _webView.Dock = DockStyle.Fill;

            Controls.Add(_webView);
            Controls.Add(_topBar);

            KeyDown += delegate(object s, KeyEventArgs e) {
                if (e.KeyCode == Keys.F9 || (e.Control && e.Shift && e.KeyCode == Keys.L))
                {
                    e.SuppressKeyPress = true;
                    SwitchToLiteMode();
                }
            };

            FormClosing += delegate {
                _isClosing = true;
                CleanupAllWebViews();
            };

            Load += async delegate { await InitializeEngineAsync(); };
        }

        private void SwitchToLiteMode()
        {
            if (_liteMode) return;
            try
            {
                string exePath = Application.ExecutablePath;
                if (File.Exists(exePath))
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = exePath,
                        Arguments = "--lite",
                        UseShellExecute = true
                    });
                    Close();
                }
            }
            catch { }
        }

        private void StartSingleInstancePipeServer()
        {
            try
            {
                Thread pipeThread = new Thread(delegate() {
                    while (!_isClosing)
                    {
                        try
                        {
                            using (NamedPipeServerStream server = new NamedPipeServerStream("AstravexBrowser_Pipe_v1", PipeDirection.In, 4))
                            {
                                server.WaitForConnection();
                                if (_isClosing) break;
                                using (StreamReader sr = new StreamReader(server))
                                {
                                    string line = sr.ReadLine();
                                    if (!string.IsNullOrWhiteSpace(line) && !_isClosing && !IsDisposed)
                                    {
                                        string captured = line.Trim();
                                        try
                                        {
                                            BeginInvoke((Action)(delegate { HandleExternalPipeMessage(captured); }));
                                        }
                                        catch { }
                                    }
                                }
                            }
                        }
                        catch
                        {
                            Thread.Sleep(250);
                        }
                    }
                });
                pipeThread.IsBackground = true;
                pipeThread.Start();
            }
            catch { }
        }

        private void HandleExternalPipeMessage(string line)
        {
            if (_isClosing || IsDisposed) return;
            try
            {
                if (WindowState == FormWindowState.Minimized)
                {
                    ShowWindow(Handle, 9);
                }
                Visible = true;
                Activate();
                SetForegroundWindow(Handle);

                if (line.StartsWith("OPEN|", StringComparison.Ordinal))
                {
                    string extUrl = line.Substring(5).Trim();
                    if (string.IsNullOrWhiteSpace(extUrl)) return;
                    if (_liteMode || _topBar.Visible)
                    {
                        if (_webView != null && _webView.CoreWebView2 != null)
                        {
                            NavigateNormalized(extUrl, _webView.CoreWebView2);
                        }
                    }
                    else if (_hostUiReady)
                    {
                        EmitToHost(new { type = "open-new-tab", url = extUrl });
                    }
                    else
                    {
                        _pendingExternalUrl = extUrl;
                    }
                }
            }
            catch { }
        }

        private void CleanupAllWebViews()
        {
            try
            {
                if (_gameTimerPeriodActive)
                {
                    try { timeEndPeriod(1); } catch { }
                    _gameTimerPeriodActive = false;
                }
                try { Process.GetCurrentProcess().PriorityClass = ProcessPriorityClass.Normal; } catch { }
                if (_idleTrimTimer != null)
                {
                    _idleTrimTimer.Stop();
                    _idleTrimTimer.Dispose();
                    _idleTrimTimer = null;
                }
                foreach (KeyValuePair<string, WebView2> kv in _tabViews)
                {
                    try
                    {
                        if (kv.Value != null)
                        {
                            Controls.Remove(kv.Value);
                            kv.Value.Dispose();
                        }
                    }
                    catch { }
                }
                _tabViews.Clear();
                _tabViewInitTasks.Clear();
                _tabSnapshots.Clear();
                _visibleTabIds.Clear();
                if (_popupWebView != null)
                {
                    try { _popupWebView.Dispose(); } catch { }
                    _popupWebView = null;
                }
                if (_popupForm != null)
                {
                    try { _popupForm.Close(); _popupForm.Dispose(); } catch { }
                    _popupForm = null;
                }
                if (_webView != null)
                {
                    _webView.Dispose();
                }
                if (_trayIcon != null)
                {
                    _trayIcon.Visible = false;
                    _trayIcon.Dispose();
                    _trayIcon = null;
                }
            }
            catch { }
        }

        private void ShowWindowsBalloon(string title, string body)
        {
            if (_isClosing || IsDisposed) return;
            try
            {
                if (InvokeRequired)
                {
                    BeginInvoke((Action)(delegate { ShowWindowsBalloon(title, body); }));
                    return;
                }
                if (_trayIcon == null)
                {
                    _trayIcon = new NotifyIcon();
                    try
                    {
                        _trayIcon.Icon = (Icon != null) ? Icon : SystemIcons.Application;
                    }
                    catch
                    {
                        _trayIcon.Icon = SystemIcons.Application;
                    }
                    _trayIcon.Text = "Astravex Browser";
                    _trayIcon.Visible = true;
                }
                string safeTitle = string.IsNullOrWhiteSpace(title) ? "Astravex Browser" : title.Trim();
                if (safeTitle.Length > 63) safeTitle = safeTitle.Substring(0, 63);
                string safeBody = string.IsNullOrWhiteSpace(body) ? " " : body.Trim();
                if (safeBody.Length > 250) safeBody = safeBody.Substring(0, 250);
                _trayIcon.BalloonTipTitle = safeTitle;
                _trayIcon.BalloonTipText = safeBody;
                _trayIcon.BalloonTipIcon = ToolTipIcon.Info;
                _trayIcon.ShowBalloonTip(4500);
            }
            catch { }
        }

        private void IdleTrimBackgroundTabs()
        {
            if (_isClosing || IsDisposed) return;
            try
            {
                DateTime nowUtc = DateTime.UtcNow;
                bool suspendedAny = false;
                foreach (KeyValuePair<string, WebView2> kv in _tabViews)
                {
                    if (kv.Key == _activeTabId || _visibleTabIds.Contains(kv.Key)) continue;
                    DateTime lastActive;
                    if (_tabLastActiveUtc.TryGetValue(kv.Key, out lastActive) && (nowUtc - lastActive).TotalMinutes < 0.75)
                        continue;
                    if (kv.Value != null && !kv.Value.Visible && kv.Value.CoreWebView2 != null)
                    {
                        try
                        {
                            if (!kv.Value.CoreWebView2.IsDocumentPlayingAudio)
                            {
                                ForceSuspendOnTrim(kv.Value);
                                suspendedAny = true;
                            }
                        }
                        catch { }
                    }
                }
                if (suspendedAny || WindowState == FormWindowState.Minimized)
                {
                    SetProcessWorkingSetSize(Process.GetCurrentProcess().Handle, new IntPtr(-1), new IntPtr(-1));
                }
            }
            catch { }
        }

        private static async void ForceSuspendOnTrim(WebView2 view)
        {
            if (view == null || view.CoreWebView2 == null) return;
            try
            {
                CoreWebView2 core = view.CoreWebView2;
                core.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low;
                if (!view.Visible && !core.IsDocumentPlayingAudio)
                {
                    await core.TrySuspendAsync();
                }
            }
            catch { }
        }

        private void TrimMemoryNow()
        {
            try
            {
                foreach (KeyValuePair<string, WebView2> kv in _tabViews)
                {
                    if (kv.Key != _activeTabId && !_visibleTabIds.Contains(kv.Key))
                    {
                        ForceSuspendOnTrim(kv.Value);
                    }
                }
                GC.Collect();
                GC.WaitForPendingFinalizers();
                SetProcessWorkingSetSize(Process.GetCurrentProcess().Handle, new IntPtr(-1), new IntPtr(-1));
            }
            catch { }
        }

        // On normal tab switch ONLY lower MemoryUsageTargetLevel (do NOT call TrySuspendAsync automatically!),
        // so WebView2 throttles background tabs WITHOUT ever discarding/reloading them when the user returns.
        private static void SuspendTabSoft(WebView2 view)
        {
            if (view == null || view.CoreWebView2 == null) return;
            try
            {
                view.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low;
            }
            catch { }
        }

        private static void ResumeTabSoft(WebView2 view)
        {
            if (view == null || view.CoreWebView2 == null) return;
            try
            {
                view.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Normal;
            }
            catch { }
        }

        private void UpdateDownloadBadge()
        {
            try
            {
                int active = 0;
                for (int i = 0; i < _downloads.Count; i++)
                {
                    if (_downloads[i].State == "in_progress") active++;
                }
                _btnDownloads.Text = active > 0 ? ("DL(" + active + ")") : "DL";
                if (_downloadsListView != null && !_downloadsListView.IsDisposed)
                {
                    RefreshDownloadsListView();
                }
            }
            catch { }
        }

        private static long SafeTotalBytes(object rawVal)
        {
            if (rawVal == null) return -1L;
            try
            {
                long v = Convert.ToInt64(rawVal);
                return v > 0 ? v : -1L;
            }
            catch { return -1L; }
        }

        private static string FormatBytesSimple(long bytes)
        {
            if (bytes < 0) return "?";
            if (bytes < 1024) return bytes + " B";
            if (bytes < 1024 * 1024) return (bytes / 1024.0).ToString("0.0") + " KB";
            return (bytes / (1024.0 * 1024.0)).ToString("0.00") + " MB";
        }

        private void EmitDownloadEvent(string eventType, NativeDownloadEntry item)
        {
            EmitToHost(new {
                type = eventType,
                downloadId = item.Id,
                filename = item.Filename,
                filePath = item.FullPath,
                url = item.Url,
                bytesReceived = item.BytesReceived,
                totalBytes = item.TotalBytes,
                canResume = item.CanResume,
                state = item.State
            });
        }

        private static void CloseDefaultDownloadDialogSafely(CoreWebView2 core)
        {
            if (core == null) return;
            try
            {
                System.Reflection.PropertyInfo prop = core.GetType().GetProperty("IsDefaultDownloadDialogOpen");
                if (prop != null && (bool)prop.GetValue(core, null))
                {
                    System.Reflection.MethodInfo closeMethod = core.GetType().GetMethod("CloseDefaultDownloadDialog", Type.EmptyTypes);
                    if (closeMethod != null) closeMethod.Invoke(core, null);
                }
            }
            catch { }
        }

        private static void SuppressDefaultDownloadDialog(CoreWebView2 core)
        {
            if (core == null) return;
            try
            {
                CloseDefaultDownloadDialogSafely(core);
                System.Reflection.EventInfo ev = core.GetType().GetEvent("DefaultDownloadDialogOpening");
                if (ev != null)
                {
                    Type handlerType = ev.EventHandlerType;
                    System.Reflection.MethodInfo mi = typeof(ZeroSetupMainForm).GetMethod("OnDefaultDownloadDialogOpening", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static);
                    if (mi != null)
                    {
                        Delegate del = Delegate.CreateDelegate(handlerType, mi, false);
                        if (del != null) ev.AddEventHandler(core, del);
                    }
                }
            }
            catch { }
        }

        private static void OnDefaultDownloadDialogOpening(object sender, object args)
        {
            try
            {
                if (args != null)
                {
                    System.Reflection.PropertyInfo handledProp = args.GetType().GetProperty("Handled");
                    if (handledProp != null) handledProp.SetValue(args, true, null);
                }
                CoreWebView2 core = sender as CoreWebView2;
                if (core != null) CloseDefaultDownloadDialogSafely(core);
            }
            catch { }
        }

        private static string EscapeHtml(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            return s.Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;").Replace("\\"", "&quot;").Replace("'", "&#39;");
        }

        private static string BuildAstravexErrorHtml(string failedUrl, string errorCode)
        {
            string safeUrl = EscapeHtml(failedUrl ?? "");
            string rawErr = errorCode ?? "ConnectionError";
            string low = rawErr.ToLowerInvariant();
            string title = "تعذّر فتح هذه الصفحة";
            string desc = "حدث خلل غير متوقع أثناء الاتصال بهذا الموقع. تحقّق من الشبكة ثم أعد المحاولة.";
            string tip1 = "تحقّق من اتصال Wi-Fi أو سلك الإنترنت";
            string tip2 = "اضغط إعادة المحاولة لتحميل الصفحة مجدداً";
            string accent = "#38bdf8";
            string bubble = "!";
            string displayCode = "ERR_CONNECTION_FAILED";
            string extraProp = "";

            if (low.Contains("disconnect") || low.Contains("offline") || low.Contains("nointernet") || low.Contains("network"))
            {
                title = "أوبس! انقطع خيط الإنترنت";
                desc = "يبدو أن جهازك غير متصل بالإنترنت حالياً. تحقّق من الشبكة أو الراوتر ثم أعد المحاولة.";
                tip1 = "تأكد من تشغيل Wi-Fi أو توصيل كابل الشبكة";
                tip2 = "جرّب إعادة تشغيل الراوتر إذا استمر الانقطاع";
                accent = "#fb7185";
                bubble = "!";
                displayCode = "ERR_INTERNET_DISCONNECTED";
            }
            else if (low.Contains("hostname") || low.Contains("notresolved") || low.Contains("dns"))
            {
                title = "تعذّر العثور على عنوان هذا الموقع";
                desc = "لم يتم العثور على عنوان DNS مطابق لهذا النطاق. تأكد من كتابة الرابط بشكل صحيح.";
                tip1 = "تأكد من عدم وجود خطأ إملائي في الرابط";
                tip2 = "جرّب فحص إعدادات الشبكة أو DNS";
                accent = "#38bdf8";
                bubble = "?";
                displayCode = "ERR_NAME_NOT_RESOLVED";
            }
            else if (low.Contains("timeout") || low.Contains("timedout"))
            {
                title = "انتهى الوقت قبل استجابة الموقع";
                desc = "استغرق الخادم وقتاً طويلاً للرد. قد يكون الاتصال بطيئاً أو الموقع مشغولاً الآن.";
                tip1 = "تحقّق من سرعة الإنترنت لديك";
                tip2 = "انتظر لحظات ثم أعد المحاولة";
                accent = "#f59e0b";
                bubble = "...";
                displayCode = "ERR_CONNECTION_TIMED_OUT";
                extraProp = "<g transform='translate(50,44)'><circle cx='15' cy='15' r='14' fill='#1e293b' stroke='#f59e0b' stroke-width='3'/><path d='M15 8V15L20 18' fill='none' stroke='#f59e0b' stroke-width='2.8' stroke-linecap='round' stroke-linejoin='round'/></g>";
            }
            else if (low.Contains("cert") || low.Contains("ssl") || low.Contains("tls"))
            {
                title = "اتصال هذا الموقع غير آمن";
                desc = "رصد Astravex مشكلة في شهادة الأمان (HTTPS)، فقطع الاتصال فوراً لحماية بياناتك.";
                tip1 = "تأكد من ضبط التاريخ والوقت في جهازك بشكل صحيح";
                tip2 = "تجنّب إدخال أي بيانات حساسة على هذا الموقع";
                accent = "#f59e0b";
                bubble = "!";
                displayCode = "ERR_CERT_AUTHORITY_INVALID";
                extraProp = "<g transform='translate(54,46)'><rect x='0' y='12' width='26' height='20' rx='5' fill='#f59e0b'/><path d='M6 12V6A7 7 0 0 1 20 6V9' fill='none' stroke='#fbbf24' stroke-width='3.5' stroke-linecap='round'/><circle cx='13' cy='22' r='2.5' fill='#1e293b'/></g>";
            }
            else if (low.Contains("refused") || low.Contains("reset") || low.Contains("cannotconnect"))
            {
                title = "الخادم رفض أو قطع الاتصال";
                desc = "حاول Astravex توصيل السلك بالموقع، لكن الخادم أغلق الاتصال أو رفضه فجأة.";
                tip1 = "قد يكون الموقع تحت الصيانة المؤقتة";
                tip2 = "تحقّق من جدار الحماية أو أعد المحاولة بعد قليل";
                accent = "#fb7185";
                bubble = "x";
                displayCode = "ERR_CONNECTION_REFUSED";
            }
            else if (low.Contains("http") || low.Contains("server") || low.Contains("500") || low.Contains("502") || low.Contains("503"))
            {
                title = "حدث خطأ داخلي في خادم الموقع";
                desc = "المشكلة من طرف الموقع نفسه وليس من جهازك — حاول تحديث الصفحة لاحقاً.";
                tip1 = "الموقع يواجه عطلاً مؤقتاً من طرفه";
                tip2 = "جرّب تحديث الصفحة بعد دقيقة";
                accent = "#a78bfa";
                bubble = "!";
                displayCode = "ERR_HTTP_SERVER_ERROR";
                extraProp = "<g transform='translate(48,44)'><circle cx='12' cy='14' r='9' fill='rgba(167,139,250,0.4)'/><circle cx='22' cy='10' r='11' fill='rgba(148,163,184,0.35)'/><circle cx='31' cy='16' r='7' fill='rgba(167,139,250,0.3)'/></g>";
            }

            string safeErr = EscapeHtml(displayCode + " (" + rawErr + ")");
            string retryHref = string.IsNullOrEmpty(safeUrl) ? "javascript:history.back()" : safeUrl;
            string svg =
                "<svg viewBox='0 0 270 185' class='parrot' role='img' aria-label='Astravex Parrot'>" +
                "<ellipse cx='135' cy='172' rx='88' ry='8' fill='rgba(0,0,0,0.32)'/>" +
                "<g class='cabL'>" +
                  "<path d='M10 148C40 148 56 160 82 154C95 151 102 146 110 145' fill='none' stroke='#475569' stroke-width='9' stroke-linecap='round'/>" +
                  "<path d='M10 148C40 148 56 160 82 154C95 151 102 146 110 145' fill='none' stroke='#94a3b8' stroke-width='2.2' stroke-linecap='round' opacity='.65'/>" +
                  "<g transform='translate(104,134) rotate(-8)'>" +
                    "<rect x='0' y='2' width='18' height='20' rx='4' fill='#1e293b' stroke='#64748b' stroke-width='2'/>" +
                    "<rect x='17' y='6' width='5' height='12' rx='1.5' fill='#fbbf24'/>" +
                    "<path d='M22 9C28 7 29 5 33 4' fill='none' stroke='#38bdf8' stroke-width='1.8' stroke-linecap='round'/>" +
                    "<path d='M22 12C29 12 31 13 35 12' fill='none' stroke='#fb7185' stroke-width='1.8' stroke-linecap='round'/>" +
                    "<path d='M22 15C27 17 29 19 32 21' fill='none' stroke='#fbbf24' stroke-width='1.8' stroke-linecap='round'/>" +
                  "</g>" +
                "</g>" +
                "<g class='cabR'>" +
                  "<path d='M260 148C230 148 214 160 188 154C175 151 168 146 160 145' fill='none' stroke='#475569' stroke-width='9' stroke-linecap='round'/>" +
                  "<path d='M260 148C230 148 214 160 188 154C175 151 168 146 160 145' fill='none' stroke='#94a3b8' stroke-width='2.2' stroke-linecap='round' opacity='.65'/>" +
                  "<g transform='translate(148,134) rotate(8)'>" +
                    "<rect x='0' y='2' width='18' height='20' rx='4' fill='#1e293b' stroke='#64748b' stroke-width='2'/>" +
                    "<rect x='-4' y='6' width='5' height='12' rx='1.5' fill='#fbbf24'/>" +
                    "<path d='M-4 9C-10 7-12 4-15 4' fill='none' stroke='#34d399' stroke-width='1.8' stroke-linecap='round'/>" +
                    "<path d='M-4 12C-10 12-13 11-16 13' fill='none' stroke='#f97316' stroke-width='1.8' stroke-linecap='round'/>" +
                    "<path d='M-4 15C-9 17-11 20-14 21' fill='none' stroke='#38bdf8' stroke-width='1.8' stroke-linecap='round'/>" +
                  "</g>" +
                "</g>" +
                "<g class='sparks'>" +
                  "<path d='M135 123L138 130L133 132L136 139' fill='none' stroke='#38bdf8' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/>" +
                  "<circle cx='129' cy='147' r='2.2' fill='#fbbf24'/>" +
                  "<circle cx='143' cy='145' r='2.1' fill='" + accent + "'/>" +
                  "<path d='M132 155L138 161M138 155L132 161' stroke='" + accent + "' stroke-width='2.8' stroke-linecap='round'/>" +
                "</g>" +
                extraProp +
                "<g class='bird'>" +
                  "<path d='M118 112L96 138L106 142L126 116Z' fill='#0284c7'/>" +
                  "<path d='M124 114L108 144L118 144L132 118Z' fill='#fb7185'/>" +
                  "<path d='M125 117L122 128M119 128H127' stroke='#f59e0b' stroke-width='4' stroke-linecap='round'/>" +
                  "<path d='M145 117L148 128M143 128H151' stroke='#f59e0b' stroke-width='4' stroke-linecap='round'/>" +
                  "<ellipse cx='135' cy='94' rx='28' ry='30' fill='#14b8a6' stroke='#0f766e' stroke-width='2.5'/>" +
                  "<ellipse cx='138' cy='101' rx='17' ry='20' fill='#fde68a'/>" +
                  "<g class='wing'><path d='M113 84C92 78 86 98 102 108C110 112 117 104 116 92Z' fill='#0ea5e9' stroke='#0369a1' stroke-width='2'/><path d='M96 96C95 103 102 107 108 106' fill='none' stroke='#fb7185' stroke-width='4' stroke-linecap='round'/></g>" +
                  "<path d='M157 82C176 72 184 90 170 102C162 108 156 102 156 90Z' fill='#0ea5e9' stroke='#0369a1' stroke-width='2'/>" +
                  "<path d='M172 90C172 96 167 101 162 101' fill='none' stroke='#fb7185' stroke-width='4' stroke-linecap='round'/>" +
                  "<circle cx='135' cy='59' r='24' fill='#14b8a6' stroke='#0f766e' stroke-width='2.5'/>" +
                  "<path d='M129 36C122 18 134 15 135 34Z' fill='#fb7185' stroke='#e11d48' stroke-width='1.5'/>" +
                  "<path d='M136 35C138 14 149 18 143 37Z' fill='#fbbf24' stroke='#d97706' stroke-width='1.5'/>" +
                  "<path d='M123 39C112 27 118 22 128 36Z' fill='#38bdf8' stroke='#0284c7' stroke-width='1.5'/>" +
                  "<ellipse cx='126' cy='56' rx='10' ry='11' fill='#fff' stroke='#0f766e' stroke-width='1.5'/>" +
                  "<ellipse cx='145' cy='56' rx='10' ry='11' fill='#fff' stroke='#0f766e' stroke-width='1.5'/>" +
                  "<circle class='eye' cx='126' cy='57' r='3.8' fill='#0f172a'/><circle cx='124.8' cy='55.5' r='1.4' fill='#fff'/>" +
                  "<circle class='eye' cx='145' cy='57' r='3.8' fill='#0f172a'/><circle cx='143.8' cy='55.5' r='1.4' fill='#fff'/>" +
                  "<path d='M117 44Q125 38 133 43' fill='none' stroke='#0f172a' stroke-width='2.8' stroke-linecap='round'/>" +
                  "<path d='M138 43Q146 38 154 44' fill='none' stroke='#0f172a' stroke-width='2.8' stroke-linecap='round'/>" +
                  "<ellipse cx='116' cy='67' rx='4.5' ry='2.6' fill='#fb7185' opacity='.55'/>" +
                  "<ellipse cx='155' cy='67' rx='4.5' ry='2.6' fill='#fb7185' opacity='.55'/>" +
                  "<path d='M129 63Q136 59 144 63Q142 74 135 76Q130 73 129 63Z' fill='#f97316' stroke='#c2410c' stroke-width='2' stroke-linejoin='round'/>" +
                  "<ellipse cx='136' cy='72' rx='4.5' ry='5' fill='#7f1d1d'/>" +
                  "<path d='M132.5 74Q136 72 139.5 74' fill='none' stroke='#fb7185' stroke-width='2.2' stroke-linecap='round'/>" +
                  "<line x1='100' y1='36' x2='90' y2='30' stroke='" + accent + "' stroke-width='3' stroke-linecap='round'/>" +
                  "<line x1='98' y1='48' x2='86' y2='48' stroke='#fbbf24' stroke-width='3' stroke-linecap='round'/>" +
                "</g>" +
                "<g class='bub'><circle cx='198' cy='36' r='18' fill='" + accent + "'/><path d='M183 45L173 53L188 50Z' fill='" + accent + "'/><text x='198' y='43' text-anchor='middle' font-size='20' font-weight='900' fill='#fff'>" + bubble + "</text></g>" +
                "</svg>";

            return "<!DOCTYPE html><html lang='ar' dir='rtl'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'>" +
                "<title>Astravex - " + EscapeHtml(title) + "</title>" +
                "<style>" +
                "*{box-sizing:border-box;margin:0;padding:0;font-family:'Segoe UI',system-ui,sans-serif}" +
                "body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:linear-gradient(180deg,#070b18,#0d1428);color:#e2e8f0}" +
                "@media(prefers-color-scheme:light){body{background:linear-gradient(180deg,#f0f9ff,#f8fafc);color:#0f172a}.card{background:#fff;border-color:#e2e8f0;box-shadow:0 20px 50px rgba(15,23,42,.08)}.muted{color:#475569}.code{background:#f1f5f9;color:#334155;border-color:#e2e8f0}.tips{background:#f8fafc;border-color:#e2e8f0;color:#475569}.btn2{background:#e2e8f0;color:#0f172a}}" +
                ".card{max-width:520px;width:100%;background:#10182d;border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:30px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.45)}" +
                ".parrot{width:270px;max-width:100%;height:auto;margin:0 auto 10px;display:block;overflow:visible}" +
                "@keyframes bob{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-4px) rotate(-1.5deg)}}" +
                "@keyframes blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.12)}}" +
                "@keyframes flap{0%,100%{transform:rotate(0)}25%{transform:rotate(-10deg)}75%{transform:rotate(6deg)}}" +
                "@keyframes swL{0%,100%{transform:rotate(0)}50%{transform:rotate(3deg)}}" +
                "@keyframes swR{0%,100%{transform:rotate(0)}50%{transform:rotate(-3deg)}}" +
                "@keyframes spk{0%,100%{opacity:.22;transform:scale(.8)}50%{opacity:1;transform:scale(1.14)}}" +
                "@keyframes flt{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}" +
                ".bird{animation:bob 2.6s ease-in-out infinite;transform-origin:135px 112px}" +
                ".eye{animation:blink 4.2s ease-in-out infinite;transform-origin:center;transform-box:fill-box}" +
                ".wing{animation:flap 1.9s ease-in-out infinite;transform-origin:112px 92px}" +
                ".cabL{animation:swL 2.8s ease-in-out infinite;transform-origin:18px 148px}" +
                ".cabR{animation:swR 2.8s ease-in-out infinite;transform-origin:252px 148px}" +
                ".sparks{animation:spk 1.1s ease-in-out infinite;transform-origin:center;transform-box:fill-box}" +
                ".bub{animation:flt 2.2s ease-in-out infinite;transform-origin:198px 36px}" +
                "h1{font-size:21px;font-weight:800;margin-bottom:8px}" +
                ".muted{font-size:13px;line-height:1.75;color:#94a3b8;margin-bottom:14px}" +
                ".code{display:inline-block;padding:5px 12px;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);color:" + accent + ";font-family:Consolas,monospace;font-size:11px;font-weight:700;margin-bottom:14px;direction:ltr;word-break:break-all}" +
                ".tips{list-style:none;text-align:right;background:rgba(0,0,0,.22);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:12px 16px;margin:0 auto 18px;font-size:12px;line-height:1.9;color:#cbd5e1}" +
                ".tips li::before{content:'● ';color:" + accent + ";font-size:10px;margin-left:6px}" +
                ".actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}" +
                ".btn,.btn2{display:inline-block;padding:10px 22px;border-radius:12px;border:0;font-size:13px;font-weight:700;cursor:pointer;text-decoration:none}" +
                ".btn{background:#0284c7;color:#fff}.btn:hover{background:#0369a1}" +
                ".btn2{background:rgba(255,255,255,.1);color:#e2e8f0}.btn2:hover{background:rgba(255,255,255,.16)}" +
                "</style></head><body><div class='card'>" +
                svg +
                "<h1>" + EscapeHtml(title) + "</h1>" +
                "<p class='muted'>" + EscapeHtml(desc) + "</p>" +
                "<div class='code'>" + safeErr + (string.IsNullOrEmpty(safeUrl) ? "" : " · " + safeUrl) + "</div>" +
                "<ul class='tips'><li>" + EscapeHtml(tip1) + "</li><li>" + EscapeHtml(tip2) + "</li></ul>" +
                "<div class='actions'>" +
                  "<a class='btn' href='" + retryHref + "'>إعادة المحاولة</a>" +
                  "<button class='btn2' type='button' onclick='history.back()'>رجوع</button>" +
                "</div>" +
                "</div></body></html>";
        }

        private async Task<string> CaptureTabSnapshotAsync(string tabId, WebView2 tv, bool emitNow)
        {
            if (_isClosing || _liteMode || string.IsNullOrEmpty(tabId) || tv == null || tv.IsDisposed || tv.CoreWebView2 == null)
                return null;
            try
            {
                if (!tv.Visible || tv.Width < 20 || tv.Height < 20) return null;
                using (MemoryStream ms = new MemoryStream())
                {
                    Task capTask = tv.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg, ms);
                    Task finished = await Task.WhenAny(capTask, Task.Delay(450));
                    if (finished != capTask) return null;
                    await capTask;
                    if (ms.Length < 128) return null;
                    string dataUrl = "data:image/jpeg;base64," + Convert.ToBase64String(ms.ToArray());
                    // Keep only up to 3 cached tab snapshots in memory to minimize RAM footprint
                    if (!_tabSnapshots.ContainsKey(tabId) && _tabSnapshots.Count >= 3)
                    {
                        string evictKey = null;
                        foreach (string existingKey in _tabSnapshots.Keys)
                        {
                            if (existingKey != _activeTabId && existingKey != tabId)
                            {
                                evictKey = existingKey;
                                break;
                            }
                        }
                        if (evictKey != null) _tabSnapshots.Remove(evictKey);
                    }
                    _tabSnapshots[tabId] = dataUrl;
                    if (emitNow)
                    {
                        EmitToHost(new { type = "overlay-snapshot", tabId = tabId, dataUrl = dataUrl });
                    }
                    return dataUrl;
                }
            }
            catch { return null; }
        }

        private void EmitToPopupHost(string jsonPayload)
        {
            try
            {
                if (_isClosing || string.IsNullOrEmpty(jsonPayload)) return;
                if (_popupHostReady && _popupWebView != null && !_popupWebView.IsDisposed && _popupWebView.CoreWebView2 != null)
                {
                    _popupWebView.CoreWebView2.PostWebMessageAsJson(jsonPayload);
                }
                else
                {
                    _pendingPopupJson = jsonPayload;
                }
            }
            catch { }
        }

        private void HideNativePopup(bool notifyHost)
        {
            try
            {
                string prevKind = _activePopupKind;
                _activePopupKind = "";
                _pendingPopupJson = null;
                if (_popupForm != null && !_popupForm.IsDisposed && _popupForm.Visible)
                {
                    _popupForm.Hide();
                }
                if (notifyHost && !string.IsNullOrEmpty(prevKind))
                {
                    EmitToHost(new { type = "native-popup-closed", kind = prevKind });
                }
            }
            catch { }
        }

        private void ResizeNativePopup(int heightCss, double dprVal)
        {
            try
            {
                if (_popupForm == null || _popupForm.IsDisposed || !_popupForm.Visible) return;
                double dpr = (dprVal > 0.1 && dprVal <= 5.0) ? dprVal : GetWindowScale();
                int nextH = Math.Max(48, (int)Math.Round(heightCss * dpr));
                Rectangle wa = Screen.FromHandle(Handle).WorkingArea;
                nextH = Math.Min(nextH, Math.Max(120, wa.Height - 24));
                int top = _popupForm.Top;
                if (_popupAnchorBottom && _popupAnchorBottomScreenY > 0)
                {
                    top = _popupAnchorBottomScreenY - nextH;
                }
                if (top + nextH > wa.Bottom - 6)
                {
                    top = Math.Max(wa.Top + 6, wa.Bottom - 6 - nextH);
                    nextH = Math.Min(nextH, Math.Max(80, wa.Bottom - 6 - top));
                }
                if (top < wa.Top + 6)
                {
                    top = wa.Top + 6;
                    nextH = Math.Min(nextH, Math.Max(80, wa.Bottom - 6 - top));
                }
                if (_popupForm.Height != nextH || _popupForm.Top != top)
                {
                    _popupForm.SetBounds(_popupForm.Left, top, _popupForm.Width, nextH);
                }
            }
            catch { }
        }

        private async Task EnsurePopupHostPrewarmedAsync()
        {
            if (_isClosing || _liteMode || _popupPrewarmStarted || _env == null || string.IsNullOrEmpty(_distDir))
                return;
            _popupPrewarmStarted = true;
            try
            {
                _popupForm = new PopupOverlayForm();
                _popupForm.NoActivate = true;
                _popupForm.Opacity = 0.0;
                _popupForm.Location = new Point(-32000, -32000);
                _popupForm.Size = new Size(340, 440);
                _popupWebView = new WebView2();
                _popupWebView.Dock = DockStyle.Fill;
                _popupWebView.DefaultBackgroundColor = (_preferredColorScheme == CoreWebView2PreferredColorScheme.Light)
                    ? Color.White
                    : Color.FromArgb(15, 20, 34);
                _popupForm.Controls.Add(_popupWebView);
                _popupForm.Show(this);

                await _popupWebView.EnsureCoreWebView2Async(_env);
                CoreWebView2 pCore = _popupWebView.CoreWebView2;
                pCore.Settings.IsScriptEnabled = true;
                pCore.Settings.IsWebMessageEnabled = true;
                pCore.Settings.AreDefaultContextMenusEnabled = false;
                pCore.Settings.AreBrowserAcceleratorKeysEnabled = false;
                pCore.Settings.AreDefaultScriptDialogsEnabled = true;
                pCore.Settings.IsStatusBarEnabled = false;
                pCore.Settings.IsBuiltInErrorPageEnabled = false;
                try { pCore.Profile.PreferredColorScheme = _preferredColorScheme; } catch { }

                pCore.SetVirtualHostNameToFolderMapping(
                    "astravex.local",
                    _distDir,
                    CoreWebView2HostResourceAccessKind.Allow
                );

                pCore.WebMessageReceived += delegate(object ps, CoreWebView2WebMessageReceivedEventArgs pe) {
                    try
                    {
                        Dictionary<string, object> msg = _json.Deserialize<Dictionary<string, object>>(pe.WebMessageAsJson);
                        if (msg == null) return;
                        string mType = GetStr(msg, "type");
                        if (mType == "popup-close")
                        {
                            HideNativePopup(true);
                        }
                        else if (mType == "popup-resize")
                        {
                            double h = GetDouble(msg, "height", 0);
                            double dpr = GetDouble(msg, "dpr", 1.0);
                            if (h > 20) ResizeNativePopup((int)Math.Round(h), dpr);
                        }
                        else if (mType == "popup-action")
                        {
                            EmitToHost(new {
                                type = "popup-dispatch",
                                kind = GetStr(msg, "kind"),
                                command = GetStr(msg, "command"),
                                args = msg.ContainsKey("args") ? msg["args"] : null
                            });
                            if (GetBool(msg, "closeAfter", false))
                            {
                                HideNativePopup(true);
                            }
                        }
                    }
                    catch { }
                };

                pCore.NavigationCompleted += delegate(object ps, CoreWebView2NavigationCompletedEventArgs pe) {
                    if (pe.IsSuccess)
                    {
                        _popupHostReady = true;
                        if (string.IsNullOrEmpty(_activePopupKind) && _popupForm != null && !_popupForm.IsDisposed)
                        {
                            _popupForm.Hide();
                            _popupForm.Opacity = 1.0;
                        }
                        else if (!string.IsNullOrEmpty(_pendingPopupJson))
                        {
                            string pending = _pendingPopupJson;
                            _pendingPopupJson = null;
                            pCore.PostWebMessageAsJson(pending);
                        }
                    }
                };

                _popupForm.Deactivate += delegate {
                    try
                    {
                        if (_isClosing || IsDisposed || _popupForm == null || _popupForm.IsDisposed) return;
                        if (_popupForm.NoActivate) return;
                        if ((DateTime.UtcNow - _popupOpenedUtc).TotalMilliseconds < 180) return;
                        BeginInvoke((Action)(delegate {
                            if (_popupForm != null && _popupForm.Visible && !_popupForm.NoActivate && Form.ActiveForm != _popupForm)
                            {
                                HideNativePopup(true);
                            }
                        }));
                    }
                    catch { }
                };

                pCore.Navigate("https://astravex.local/index.html?axPopupHost=1");
            }
            catch { }
        }

        private async Task ShowOrUpdateNativePopupAsync(Dictionary<string, object> root)
        {
            try
            {
                if (_isClosing || _liteMode) return;
                if (_popupForm == null || _popupForm.IsDisposed)
                {
                    await EnsurePopupHostPrewarmedAsync();
                }
                if (_popupForm == null || _popupForm.IsDisposed) return;

                string kind = GetStr(root, "kind").Trim();
                if (string.IsNullOrEmpty(kind)) return;
                double dpr = GetDouble(root, "dpr", 0);
                if (dpr <= 0.1 || dpr > 5.0) dpr = GetWindowScale();

                double xCss = GetDouble(root, "x", 16);
                double yCss = GetDouble(root, "y", 96);
                double wCss = GetDouble(root, "width", 320);
                double hCss = GetDouble(root, "height", 360);
                bool noActivate = GetBool(root, "noActivate", false);
                bool anchorBottom = GetBool(root, "anchorBottom", false);

                int sw = Math.Max(140, (int)Math.Round(wCss * dpr));
                int sh = Math.Max(60, (int)Math.Round(hCss * dpr));
                int clientX = (_webView != null ? _webView.Left : 0) + (int)Math.Round(xCss * dpr);
                int clientY = (_webView != null ? _webView.Top : 0) + (int)Math.Round(yCss * dpr);
                Point pt = PointToScreen(new Point(clientX, clientY));
                Rectangle wa = Screen.FromHandle(Handle).WorkingArea;

                sw = Math.Min(sw, Math.Max(180, wa.Width - 16));
                sh = Math.Min(sh, Math.Max(120, wa.Height - 24));
                int sx = Math.Max(wa.Left + 6, Math.Min(pt.X, wa.Right - sw - 6));
                int sy = pt.Y;
                _popupAnchorBottom = anchorBottom;
                _popupAnchorBottomScreenY = anchorBottom ? (pt.Y + sh) : 0;
                if (sy + sh > wa.Bottom - 6)
                {
                    sy = Math.Max(wa.Top + 6, wa.Bottom - 6 - sh);
                }
                if (sy < wa.Top + 6) sy = wa.Top + 6;

                bool kindChanged = !_popupForm.Visible || _activePopupKind != kind;
                _activePopupKind = kind;
                _popupForm.ApplyWindowCornersAndTheme(_preferredColorScheme != CoreWebView2PreferredColorScheme.Light);
                if (_popupWebView != null && !_popupWebView.IsDisposed)
                {
                    _popupWebView.DefaultBackgroundColor = (_preferredColorScheme == CoreWebView2PreferredColorScheme.Light)
                        ? Color.White
                        : Color.FromArgb(15, 20, 34);
                }
                _popupForm.SetNoActivate(noActivate);

                if (kindChanged)
                {
                    _popupForm.SetBounds(sx, sy, sw, sh);
                }

                Dictionary<string, object> msg = new Dictionary<string, object>();
                msg["type"] = "popup-state";
                msg["kind"] = kind;
                msg["state"] = root.ContainsKey("state") ? root["state"] : null;
                EmitToPopupHost(_json.Serialize(msg));

                if (!_popupForm.Visible)
                {
                    _popupOpenedUtc = DateTime.UtcNow;
                    _popupForm.Opacity = 1.0;
                    _popupForm.Show(this);
                    if (!noActivate)
                    {
                        _popupForm.Activate();
                    }
                }
                else if (kindChanged && !noActivate)
                {
                    _popupOpenedUtc = DateTime.UtcNow;
                    _popupForm.Activate();
                }
            }
            catch { }
        }

        private void AttachDownloadHandler(CoreWebView2 core)
        {
            SuppressDefaultDownloadDialog(core);
            core.DownloadStarting += delegate(object s, CoreWebView2DownloadStartingEventArgs e) {
                try
                {
                    CoreWebView2DownloadOperation op = e.DownloadOperation;
                    if (op == null) return;
                    // Suppress default engine mini-popup so Astravex's custom Downloads dropdown manages it
                    e.Handled = true;
                    CloseDefaultDownloadDialogSafely(core);
                    string fullPath = e.ResultFilePath ?? "";
                    string fileName = string.IsNullOrEmpty(fullPath) ? "download" : Path.GetFileName(fullPath);
                    NativeDownloadEntry entry = new NativeDownloadEntry();
                    entry.Id = "wv2-" + Guid.NewGuid().ToString("N").Substring(0, 12);
                    entry.Filename = fileName;
                    entry.FullPath = fullPath;
                    entry.Url = op.Uri ?? "";
                    entry.BytesReceived = op.BytesReceived;
                    entry.TotalBytes = SafeTotalBytes(op.TotalBytesToReceive);
                    entry.CanResume = true;
                    entry.State = "in_progress";
                    entry.Operation = op;
                    _downloads.Insert(0, entry);
                    if (_downloads.Count > 100) _downloads.RemoveAt(_downloads.Count - 1);

                    EmitDownloadEvent("download-started", entry);
                    UpdateDownloadBadge();

                    op.BytesReceivedChanged += delegate {
                        entry.BytesReceived = op.BytesReceived;
                        entry.TotalBytes = SafeTotalBytes(op.TotalBytesToReceive);
                        EmitDownloadEvent("download-progress", entry);
                        UpdateDownloadBadge();
                    };

                    op.StateChanged += delegate {
                        entry.BytesReceived = op.BytesReceived;
                        entry.TotalBytes = SafeTotalBytes(op.TotalBytesToReceive);
                        try { entry.CanResume = op.CanResume; } catch { entry.CanResume = false; }
                        if (op.State == CoreWebView2DownloadState.Completed)
                        {
                            entry.State = "complete";
                            entry.CanResume = false;
                            EmitDownloadEvent("download-completed", entry);
                        }
                        else if (op.State == CoreWebView2DownloadState.Interrupted)
                        {
                            bool isUserPaused = false;
                            try { isUserPaused = (op.InterruptReason == CoreWebView2DownloadInterruptReason.UserPaused); } catch { }
                            if (isUserPaused)
                            {
                                entry.State = "paused";
                                entry.CanResume = true;
                                EmitDownloadEvent("download-progress", entry);
                            }
                            else
                            {
                                entry.State = "interrupted";
                                EmitDownloadEvent("download-completed", entry);
                            }
                        }
                        else
                        {
                            entry.State = "in_progress";
                            EmitDownloadEvent("download-progress", entry);
                        }
                        UpdateDownloadBadge();
                    };

                    if (_liteMode)
                    {
                        OpenDownloadsWindow();
                    }
                }
                catch { }
            };
        }

        private void RefreshDownloadsListView()
        {
            if (_downloadsListView == null || _downloadsListView.IsDisposed) return;
            _downloadsListView.BeginUpdate();
            _downloadsListView.Items.Clear();
            for (int i = 0; i < _downloads.Count; i++)
            {
                NativeDownloadEntry d = _downloads[i];
                string pct = d.State == "complete"
                    ? "100%"
                    : (d.TotalBytes > 0 ? Math.Min(99, (int)((d.BytesReceived * 100L) / d.TotalBytes)) + "%" : "...");
                ListViewItem row = new ListViewItem(d.Filename ?? "file");
                row.SubItems.Add(pct);
                row.SubItems.Add(FormatBytesSimple(d.BytesReceived) + (d.TotalBytes > 0 ? " / " + FormatBytesSimple(d.TotalBytes) : ""));
                row.SubItems.Add(d.State ?? "in_progress");
                row.Tag = d;
                _downloadsListView.Items.Add(row);
            }
            _downloadsListView.EndUpdate();
        }

        private void OpenDownloadsFolder()
        {
            try
            {
                string dlDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads");
                if (!Directory.Exists(dlDir)) dlDir = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
                Process.Start(new ProcessStartInfo { FileName = "explorer.exe", Arguments = "\\"" + dlDir + "\\"", UseShellExecute = true });
            }
            catch { }
        }

        private NativeDownloadEntry FindDownload(string id)
        {
            for (int i = 0; i < _downloads.Count; i++)
            {
                if (_downloads[i].Id == id) return _downloads[i];
            }
            return null;
        }

        private void OpenDownloadsWindow()
        {
            if (_downloadsForm != null && !_downloadsForm.IsDisposed)
            {
                RefreshDownloadsListView();
                _downloadsForm.BringToFront();
                _downloadsForm.Activate();
                return;
            }

            Form dlg = new Form();
            dlg.Text = "Astravex Downloads";
            dlg.Width = 680;
            dlg.Height = 420;
            dlg.StartPosition = FormStartPosition.CenterParent;
            dlg.BackColor = Color.FromArgb(18, 20, 30);
            dlg.ForeColor = Color.White;
            if (Icon != null) dlg.Icon = Icon;

            ListView lv = new ListView();
            lv.Dock = DockStyle.Fill;
            lv.View = View.Details;
            lv.FullRowSelect = true;
            lv.BackColor = Color.FromArgb(24, 27, 40);
            lv.ForeColor = Color.White;
            lv.Columns.Add("File", 280);
            lv.Columns.Add("Progress", 75);
            lv.Columns.Add("Size", 160);
            lv.Columns.Add("Status", 120);

            Panel actions = new Panel();
            actions.Dock = DockStyle.Bottom;
            actions.Height = 46;
            actions.BackColor = Color.FromArgb(26, 29, 44);
            actions.Padding = new Padding(8);

            Button btnOpen = new Button();
            btnOpen.Text = "Open File";
            btnOpen.Dock = DockStyle.Left;
            btnOpen.Width = 100;
            btnOpen.FlatStyle = FlatStyle.Flat;
            btnOpen.BackColor = Color.FromArgb(16, 185, 129);
            btnOpen.ForeColor = Color.White;
            btnOpen.Click += delegate {
                if (lv.SelectedItems.Count == 0) return;
                NativeDownloadEntry d = lv.SelectedItems[0].Tag as NativeDownloadEntry;
                if (d != null && !string.IsNullOrEmpty(d.FullPath) && File.Exists(d.FullPath))
                {
                    try { Process.Start(new ProcessStartInfo { FileName = d.FullPath, UseShellExecute = true }); } catch { }
                }
            };

            Button btnReveal = new Button();
            btnReveal.Text = "Show in Folder";
            btnReveal.Dock = DockStyle.Left;
            btnReveal.Width = 120;
            btnReveal.FlatStyle = FlatStyle.Flat;
            btnReveal.BackColor = Color.FromArgb(2, 132, 199);
            btnReveal.ForeColor = Color.White;
            btnReveal.Click += delegate {
                if (lv.SelectedItems.Count == 0) { OpenDownloadsFolder(); return; }
                NativeDownloadEntry d = lv.SelectedItems[0].Tag as NativeDownloadEntry;
                if (d != null && !string.IsNullOrEmpty(d.FullPath) && File.Exists(d.FullPath))
                {
                    try { Process.Start(new ProcessStartInfo { FileName = "explorer.exe", Arguments = "/select,\\"" + d.FullPath + "\\"", UseShellExecute = true }); } catch { }
                }
                else OpenDownloadsFolder();
            };

            Button btnCancel = new Button();
            btnCancel.Text = "Cancel";
            btnCancel.Dock = DockStyle.Left;
            btnCancel.Width = 85;
            btnCancel.FlatStyle = FlatStyle.Flat;
            btnCancel.BackColor = Color.FromArgb(185, 28, 28);
            btnCancel.ForeColor = Color.White;
            btnCancel.Click += delegate {
                if (lv.SelectedItems.Count == 0) return;
                NativeDownloadEntry d = lv.SelectedItems[0].Tag as NativeDownloadEntry;
                if (d != null && d.Operation != null && d.State == "in_progress")
                {
                    try { d.Operation.Cancel(); } catch { }
                }
            };

            Button btnFolder = new Button();
            btnFolder.Text = "Downloads Folder";
            btnFolder.Dock = DockStyle.Right;
            btnFolder.Width = 135;
            btnFolder.FlatStyle = FlatStyle.Flat;
            btnFolder.BackColor = Color.FromArgb(51, 65, 85);
            btnFolder.ForeColor = Color.White;
            btnFolder.Click += delegate { OpenDownloadsFolder(); };

            Button btnClear = new Button();
            btnClear.Text = "Clear Done";
            btnClear.Dock = DockStyle.Right;
            btnClear.Width = 95;
            btnClear.FlatStyle = FlatStyle.Flat;
            btnClear.BackColor = Color.FromArgb(71, 85, 105);
            btnClear.ForeColor = Color.White;
            btnClear.Click += delegate {
                for (int i = _downloads.Count - 1; i >= 0; i--)
                {
                    if (_downloads[i].State != "in_progress") _downloads.RemoveAt(i);
                }
                UpdateDownloadBadge();
            };

            actions.Controls.Add(btnCancel);
            actions.Controls.Add(btnReveal);
            actions.Controls.Add(btnOpen);
            actions.Controls.Add(btnClear);
            actions.Controls.Add(btnFolder);

            dlg.Controls.Add(lv);
            dlg.Controls.Add(actions);

            _downloadsForm = dlg;
            _downloadsListView = lv;
            RefreshDownloadsListView();
            dlg.Show(this);
        }

        // Tabs are intentionally NEVER disposed/evicted on tab switch so returning to a tab
        // resumes the exact paused page without refreshing (only closeTab disposes a tab).

        private CoreWebView2 GetActiveCore()
        {
            WebView2 tv;
            if (!string.IsNullOrEmpty(_activeTabId) && _tabViews.TryGetValue(_activeTabId, out tv) && tv.CoreWebView2 != null)
                return tv.CoreWebView2;
            return _webView.CoreWebView2;
        }

        private void EmitToHost(object payloadObj)
        {
            if (_isClosing || _liteMode) return;
            CoreWebView2 hostCore = _webView.CoreWebView2;
            if (hostCore == null) return;
            try
            {
                // Single native message channel (browserBridge.ts listens to chrome.webview message event).
                // Avoids firing ExecuteScriptAsync on every navigation event which doubled CPU overhead.
                string payload = _json.Serialize(payloadObj);
                hostCore.PostWebMessageAsJson(payload);
            }
            catch { }
        }

        private static bool IsHostExemptFromAdBlock(string host, string uri)
        {
            string[] safe = new string[] {
                "googlevideo.com", "ytimg.com", "ggpht.com", "googleusercontent.com",
                "gstatic.com", "googleapis.com", "youtube.com", "youtu.be",
                "githubassets.com", "githubusercontent.com", "github.com",
                "tiktokcdn.com", "tiktokcdn-eu.com", "tiktokcdn-us.com",
                "ttwstatic.com", "tiktokv.com", "tiktok.com"
            };
            for (int i = 0; i < safe.Length; i++)
            {
                if (host.EndsWith(safe[i], StringComparison.OrdinalIgnoreCase)) return true;
            }
            return uri.IndexOf("/youtubei/", StringComparison.OrdinalIgnoreCase) >= 0;
        }

        private static bool HostMatchesList(string host, string[] list)
        {
            if (string.IsNullOrEmpty(host) || list == null) return false;
            for (int i = 0; i < list.Length; i++)
            {
                string d = list[i];
                if (host.Equals(d, StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("." + d, StringComparison.OrdinalIgnoreCase))
                    return true;
            }
            return false;
        }

        private bool IsSiteShieldExempt(string pageUrl)
        {
            if (!_adBlockEnabled) return true;
            if (_shieldAllowlist.Count == 0 || string.IsNullOrWhiteSpace(pageUrl)) return false;
            Uri u;
            if (!Uri.TryCreate(pageUrl, UriKind.Absolute, out u)) return false;
            string h = (u.Host ?? "").ToLowerInvariant();
            if (h.StartsWith("www.")) h = h.Substring(4);
            for (int i = 0; i < _shieldAllowlist.Count; i++)
            {
                string a = (_shieldAllowlist[i] ?? "").Trim().ToLowerInvariant();
                if (a.StartsWith("www.")) a = a.Substring(4);
                if (string.IsNullOrEmpty(a)) continue;
                if (h == a || h.EndsWith("." + a)) return true;
            }
            return false;
        }

        private string BuildShieldInjectScript(string pageUrl)
        {
            bool active = _adBlockEnabled && !IsSiteShieldExempt(pageUrl);
            bool ads = active && _blockAds;
            bool popups = active && _blockPopups;
            bool cosmetic = active && _cosmeticFilter;
            bool strict = active && _shieldStrict;
            string css = "ins.adsbygoogle,[id^='google_ads'],[id^='div-gpt-ad'],[id^='aswift_'],[data-ad-slot],[data-ad-client],[class~='taboola'],[id^='taboola'],[class~='outbrain'],[id^='outbrain'],[class~='mgid'],[id^='mgid'],[class~='ad-slot'],[class~='ad_slot'],[class~='ad-banner'],[class~='ad_banner'],amp-ad,amp-sticky-ad,ytd-ad-slot-renderer,ytd-banner-promo-renderer,ytd-promoted-sparkles-web-renderer,.ytp-ad-overlay-container,#player-ads,#masthead-ad";
            if (strict)
            {
                css += ",[class*='popunder' i],[id*='popunder' i],[class*='ad-overlay' i],[id*='ad-overlay' i],[class*='interstitial-ad' i],[class*='adblock-modal' i],[id^='fc-ab-']";
            }
            css += "{display:none!important;width:0!important;height:0!important;max-height:0!important;margin:0!important;padding:0!important;overflow:hidden!important;visibility:hidden!important;pointer-events:none!important;}";
            string js = "(function(){try{" +
                "window.__axShield={on:" + (active ? "true" : "false") +
                ",ads:" + (ads ? "true" : "false") +
                ",popups:" + (popups ? "true" : "false") +
                ",cosmetic:" + (cosmetic ? "true" : "false") +
                ",strict:" + (strict ? "true" : "false") + "};" +
                "if(!window.__axOrigOpen){window.__axOrigOpen=window.open;}" +
                "var adRe=/(doubleclick|googlesyndication|googleadservices|popads|popcash|propellerads|exoclick|adsterra|hilltopads|monetag|clickadu|juicyads|trafficjunky|taboola|outbrain|mgid|revcontent|adnxs|criteo|zedo)/i;" +
                "var authRe=/(accounts\\\\.google|tiktok\\\\.com|appleid\\\\.apple|facebook\\\\.com|discord\\\\.com|login\\\\.microsoftonline|oauth|authorize|signin)/i;" +
                "if(window.__axShield.popups){" +
                "window.open=function(u,t,f){var s=String(u||'');var ua=false;try{ua=Boolean(navigator.userActivation&&navigator.userActivation.isActive);}catch(e){}if(s&&authRe.test(s)){return window.__axOrigOpen.apply(window,arguments);}if(adRe.test(s)||((!s||s==='about:blank')&&(!ua||window.__axShield.strict))||(window.__axShield.strict&&!ua)){return {closed:true,focus:function(){},blur:function(){},close:function(){},opener:null};}return window.__axOrigOpen.apply(window,arguments);};" +
                "}else if(window.__axOrigOpen){window.open=window.__axOrigOpen;}" +
                "var id='ax-native-adshield';" +
                "var st=document.getElementById(id);" +
                "if(window.__axShield.cosmetic){if(!st&&document.head||!st&&document.documentElement){st=document.createElement('style');st.id=id;st.textContent=\\"" + css + "\\";(document.head||document.documentElement).appendChild(st);}}else if(st){st.remove();}" +
                "}catch(e){}})();";
            return js;
        }

        private string BuildThemeAndContextScript(string pageUrl, bool enableNewTabLinks = true)
        {
            bool isDarkMode = (_preferredColorScheme != CoreWebView2PreferredColorScheme.Light);
            string mode = isDarkMode ? "dark" : "light";
            string js = "(function(){try{" +
                "var isD=" + (isDarkMode ? "true" : "false") + ";" +
                "var isYt=/youtube\\\\.com|youtu\\\\.be/i.test(location.hostname);" +
                "var root=document.documentElement;" +
                "var parseLuma=function(raw){" +
                "if(!raw||raw==='transparent'||raw==='rgba(0, 0, 0, 0)')return null;" +
                "var i=raw.indexOf('('),j=raw.indexOf(')');if(i<0||j<=i)return null;" +
                "var p=raw.slice(i+1,j).split(',');if(p.length<3)return null;" +
                "if(p.length>=4&&parseFloat(p[3])<0.15)return null;" +
                "return 0.2126*(parseInt(p[0],10)/255)+0.7152*(parseInt(p[1],10)/255)+0.0722*(parseInt(p[2],10)/255);" +
                "};" +
                "var getLuma=function(){try{var b=document.body?parseLuma(getComputedStyle(document.body).backgroundColor):null;if(b!==null)return b;var h=root?parseLuma(getComputedStyle(root).backgroundColor):null;if(h!==null)return h;}catch(e){}return null;};" +
                "if(root){root.style.colorScheme='" + mode + "';" +
                "root.removeAttribute('data-ax-force-dark');root.removeAttribute('data-ax-force-light');" +
                "if(isYt){if(isD){root.setAttribute('dark','');}else{root.removeAttribute('dark');}try{document.cookie='PREF=f6='+(isD?'400':'80000')+'; path=/; domain=.youtube.com; SameSite=Lax';}catch(e){}}}" +
                "var attrDark=Boolean(root&&(root.hasAttribute('dark')||root.getAttribute('data-theme')==='dark'||root.getAttribute('data-color-mode')==='dark'||(' '+String(root.className||'')+' ').toLowerCase().indexOf(' dark ')>=0));" +
                "var luma=getLuma();var forceDark=false;var forceLight=false;" +
                "var skipInvert=/geo-fs\\\\.com|geofs\\\\.com|roadarium\\\\.com|slowroads\\\\.io|horizonflysimulator\\\\.com|krunker\\\\.io|smashkarts\\\\.io|poki\\\\.com|xbox\\\\.com|geforcenow\\\\.com/i.test(location.hostname)||Boolean(window.__axNativeGameOn);" +
                "if(!isYt&&!skipInvert){" +
                "if(isD&&!attrDark&&(luma===null||luma>0.45)){forceDark=true;if(root)root.setAttribute('data-ax-force-dark','1');}" +
                "else if(!isD&&((luma!==null&&luma<0.25)||attrDark)){" +
                "if(root&&attrDark){if(root.getAttribute('data-theme')==='dark')root.setAttribute('data-theme','light');if(root.getAttribute('data-color-mode')==='dark')root.setAttribute('data-color-mode','light');root.removeAttribute('dark');}" +
                "var afterLuma=getLuma();if(afterLuma!==null&&afterLuma<0.25){forceLight=true;if(root)root.setAttribute('data-ax-force-light','1');}" +
                "}}" +
                "var css=':root,html{color-scheme:' + mode + '!important;}';" +
                "if(isYt&&!isD){css+='html,body,ytd-app,ytd-masthead,#content,#page-manager,ytd-mini-guide-renderer,tp-yt-app-drawer,#guide-content{background-color:#ffffff!important;color:#0f0f0f!important;}html,html[dark]{--yt-spec-base-background:#fff!important;--yt-spec-raised-background:#fff!important;--yt-spec-menu-background:#fff!important;--yt-spec-general-background-a:#f9f9f9!important;--yt-spec-general-background-b:#f1f1f1!important;--yt-spec-text-primary:#0f0f0f!important;--yt-spec-text-secondary:#606060!important;--yt-spec-10-percent-layer:rgba(0,0,0,0.08)!important;--yt-spec-outline:rgba(0,0,0,0.12)!important;}';}" +
                "else if(isYt&&isD){css+='html[dark]{--yt-spec-base-background:#0f0f0f!important;--yt-spec-raised-background:#212121!important;--yt-spec-text-primary:#f1f1f1!important;}';}" +
                "if(forceDark){css+='html[data-ax-force-dark=\\\"1\\\"]{filter:invert(0.92) hue-rotate(180deg) contrast(0.96)!important;background-color:#0b0f19!important;}html[data-ax-force-dark=\\\"1\\\"] img,html[data-ax-force-dark=\\\"1\\\"] video,html[data-ax-force-dark=\\\"1\\\"] picture,html[data-ax-force-dark=\\\"1\\\"] canvas,html[data-ax-force-dark=\\\"1\\\"] iframe{filter:invert(1) hue-rotate(180deg)!important;}';}" +
                "if(forceLight){css+='html[data-ax-force-light=\\\"1\\\"]{filter:invert(0.93) hue-rotate(180deg)!important;background-color:#ffffff!important;}html[data-ax-force-light=\\\"1\\\"] img,html[data-ax-force-light=\\\"1\\\"] video,html[data-ax-force-light=\\\"1\\\"] picture,html[data-ax-force-light=\\\"1\\\"] canvas,html[data-ax-force-light=\\\"1\\\"] iframe{filter:invert(1) hue-rotate(180deg)!important;}';}" +
                "var stId='ax-native-theme-sync';var st=document.getElementById(stId);" +
                "if(!st&&(document.head||document.documentElement)){st=document.createElement('style');st.id=stId;(document.head||document.documentElement).appendChild(st);}" +
                "if(st){st.textContent=css;}" +
                "if(!window.__axCtxHooked){window.__axCtxHooked=true;" +
                "window.addEventListener('contextmenu',function(ev){try{" +
                "if(!(window.chrome&&window.chrome.webview&&window.chrome.webview.postMessage))return;" +
                "ev.preventDefault();ev.stopPropagation();" +
                "var path=ev.composedPath?ev.composedPath():null;" +
                "var t=null;" +
                "if(path&&path.length){for(var i=0;i<path.length;i++){var n=path[i];if(n&&n.nodeType===1){t=n;break;}}}" +
                "if(!t){t=ev.target&&ev.target.nodeType===1?ev.target:(ev.target&&ev.target.parentElement);}" +
                "var findClosest=function(sel){if(path&&path.length){for(var i=0;i<path.length;i++){var n=path[i];if(n&&n.nodeType===1&&n.matches&&n.matches(sel))return n;}}return t&&t.closest?t.closest(sel):null;};" +
                "var a=findClosest('a[href]');" +
                "var img=findClosest('img[src]');" +
                "var sel='';try{sel=String(window.getSelection?window.getSelection():'').trim().slice(0,600);}catch(e){}" +
                "window.chrome.webview.postMessage({type:'astravex-ctx',x:Math.round(ev.clientX||0),y:Math.round(ev.clientY||0),linkUrl:a?String(a.href||''):'',imageUrl:img?String(img.currentSrc||img.src||''):'',selectedText:sel});" +
                "}catch(e){}},true);" +
                (enableNewTabLinks ? (
                "window.addEventListener('click',function(ev){try{" +
                "if(ev.defaultPrevented||ev.button!==0||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;" +
                "if(!(window.chrome&&window.chrome.webview&&window.chrome.webview.postMessage))return;" +
                "var path=ev.composedPath?ev.composedPath():null;" +
                "var a=null;" +
                "if(path&&path.length){for(var i=0;i<path.length;i++){var n=path[i];if(n&&n.nodeType===1&&(n.tagName==='A'||n.tagName==='AREA')&&n.hasAttribute&&n.hasAttribute('href')){a=n;break;}}}" +
                "if(!a){var t=ev.target&&ev.target.nodeType===1?ev.target:(ev.target&&ev.target.parentElement);a=t&&t.closest?t.closest('a[href],area[href]'):null;}" +
                "var raw='';" +
                "if(a){" +
                "if(a.hasAttribute('download'))return;" +
                "raw=(a.getAttribute('href')||'').trim();" +
                "}else{" +
                "var t2=ev.target&&ev.target.nodeType===1?ev.target:(ev.target&&ev.target.parentElement);" +
                "if(t2&&t2.closest){" +
                "if(t2.closest('input,textarea,select,option,button,[contenteditable=\\\"true\\\"],canvas,video'))return;" +
                "var rl=t2.closest('[data-href],[data-url]');" +
                "if(rl){raw=(rl.getAttribute('data-href')||rl.getAttribute('data-url')||'').trim();}" +
                "}" +
                "if(!raw){" +
                "var wsel=window.getSelection?window.getSelection():null;" +
                "if(!wsel||wsel.isCollapsed){" +
                "var cNode=null,cOff=-1;" +
                "if(document.caretPositionFromPoint){var cp=document.caretPositionFromPoint(ev.clientX,ev.clientY);if(cp){cNode=cp.offsetNode;cOff=cp.offset;}}" +
                "else if(document.caretRangeFromPoint){var cr=document.caretRangeFromPoint(ev.clientX,ev.clientY);if(cr){cNode=cr.startContainer;cOff=cr.startOffset;}}" +
                "if(cNode&&cNode.nodeType===3&&cOff>=0){" +
                "var txt=String(cNode.nodeValue||'');" +
                "var uRe=/(?:https?:\\\\/\\\\/|www\\\\.)[^\\\\s<>\\\"'\\\\)\\\\]\\\\}]+|\\\\b[a-z0-9][a-z0-9-]{1,40}\\\\.(?:com|net|org|io|gg|app|dev|ai|tv|me|co|ru|uk|de|fr|edu|gov)(?:\\\\/[^\\\\s<>\\\"'\\\\)\\\\]\\\\}]*)?/gi;" +
                "var mm;" +
                "while((mm=uRe.exec(txt))!==null){" +
                "if(cOff>=mm.index&&cOff<=mm.index+mm[0].length){raw=mm[0].replace(/[.,;:!?\\\\)\\\\]]+$/,'');break;}" +
                "}" +
                "}" +
                "}" +
                "}" +
                "}" +
                "if(!raw||raw.charAt(0)==='#')return;" +
                "var low=raw.toLowerCase();" +
                "if(low.indexOf('javascript:')===0||low.indexOf('mailto:')===0||low.indexOf('tel:')===0||low.indexOf('blob:')===0||low.indexOf('data:')===0)return;" +
                "if(!/^https?:\\\\/\\\\//i.test(raw)&&!a){raw='https://'+raw;}" +
                "var abs=new URL(raw,location.href);" +
                "if(abs.protocol!=='http:'&&abs.protocol!=='https:')return;" +
                "if(abs.origin===location.origin&&abs.pathname===location.pathname&&abs.search===location.search&&abs.hash)return;" +
                "var h=(abs.hostname||'').toLowerCase();" +
                "if(h==='accounts.google.com'||h==='appleid.apple.com'||h==='login.microsoftonline.com')return;" +
                "ev.preventDefault();ev.stopPropagation();" +
                "window.chrome.webview.postMessage({type:'astravex-open-tab',url:abs.href});" +
                "}catch(e){}},true);"
                ) : "") + "}" +
                "}catch(e){}})();";
            return js;
        }

        private static void SetEcoQoSState(IntPtr procHandle, bool disableEfficiencyMode)
        {
            if (procHandle == IntPtr.Zero) return;
            try
            {
                PROCESS_POWER_THROTTLING_STATE pState = new PROCESS_POWER_THROTTLING_STATE();
                pState.Version = 1;
                pState.ControlMask = disableEfficiencyMode ? 1u : 0u;
                pState.StateMask = 0u;
                SetProcessInformation(procHandle, 4, ref pState, Marshal.SizeOf(typeof(PROCESS_POWER_THROTTLING_STATE)));
            }
            catch { }
        }

        private static List<int> CollectDescendantProcessIds(List<uint> rootPids)
        {
            List<int> result = new List<int>();
            IntPtr snap = IntPtr.Zero;
            try
            {
                snap = CreateToolhelp32Snapshot(0x00000002, 0);
                if (snap == IntPtr.Zero || snap == new IntPtr(-1)) return result;

                Dictionary<uint, List<uint>> childrenByParent = new Dictionary<uint, List<uint>>();
                PROCESSENTRY32 entry = new PROCESSENTRY32();
                entry.dwSize = (uint)Marshal.SizeOf(typeof(PROCESSENTRY32));
                if (Process32First(snap, ref entry))
                {
                    do
                    {
                        List<uint> list;
                        if (!childrenByParent.TryGetValue(entry.th32ParentProcessID, out list))
                        {
                            list = new List<uint>();
                            childrenByParent[entry.th32ParentProcessID] = list;
                        }
                        list.Add(entry.th32ProcessID);
                    } while (Process32Next(snap, ref entry));
                }

                HashSet<uint> visited = new HashSet<uint>();
                Queue<uint> queue = new Queue<uint>();
                for (int i = 0; i < rootPids.Count; i++)
                {
                    uint r = rootPids[i];
                    if (r > 0 && visited.Add(r))
                    {
                        queue.Enqueue(r);
                    }
                }
                while (queue.Count > 0)
                {
                    uint cur = queue.Dequeue();
                    result.Add((int)cur);
                    List<uint> kids;
                    if (childrenByParent.TryGetValue(cur, out kids))
                    {
                        for (int k = 0; k < kids.Count; k++)
                        {
                            if (visited.Add(kids[k])) queue.Enqueue(kids[k]);
                        }
                    }
                }
            }
            catch { }
            finally
            {
                if (snap != IntPtr.Zero && snap != new IntPtr(-1))
                {
                    try { CloseHandle(snap); } catch { }
                }
            }
            return result;
        }

        private void ApplyGameModeSystemState(bool enable)
        {
            try
            {
                if (enable)
                {
                    if (!_gameTimerPeriodActive)
                    {
                        try { timeBeginPeriod(1); _gameTimerPeriodActive = true; } catch { }
                    }
                    // Immediately freeze & reclaim RAM from ALL background tabs + UI chrome
                    foreach (KeyValuePair<string, WebView2> kv in _tabViews)
                    {
                        if (kv.Value == null || kv.Value.CoreWebView2 == null) continue;
                        if (kv.Key == _activeTabId || _visibleTabIds.Contains(kv.Key))
                        {
                            ResumeTabSoft(kv.Value);
                        }
                        else
                        {
                            ForceSuspendOnTrim(kv.Value);
                        }
                    }
                    try
                    {
                        if (_webView != null && _webView.CoreWebView2 != null)
                            _webView.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low;
                        if (_popupWebView != null && _popupWebView.CoreWebView2 != null && (_popupForm == null || !_popupForm.Visible))
                            _popupWebView.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low;
                    }
                    catch { }
                }
                else
                {
                    if (_gameTimerPeriodActive)
                    {
                        try { timeEndPeriod(1); } catch { }
                        _gameTimerPeriodActive = false;
                    }
                    try
                    {
                        if (_webView != null && _webView.CoreWebView2 != null)
                            _webView.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Normal;
                        WebView2 activeTv;
                        if (!string.IsNullOrEmpty(_activeTabId) && _tabViews.TryGetValue(_activeTabId, out activeTv))
                            ResumeTabSoft(activeTv);
                    }
                    catch { }
                }

                List<uint> rootPids = new List<uint>();
                int selfPid = Process.GetCurrentProcess().Id;
                rootPids.Add((uint)selfPid);
                try
                {
                    if (_webView != null && _webView.CoreWebView2 != null)
                        rootPids.Add(_webView.CoreWebView2.BrowserProcessId);
                }
                catch { }
                foreach (KeyValuePair<string, WebView2> kv in _tabViews)
                {
                    try
                    {
                        if (kv.Value != null && kv.Value.CoreWebView2 != null)
                            rootPids.Add(kv.Value.CoreWebView2.BrowserProcessId);
                    }
                    catch { }
                }

                ThreadPool.QueueUserWorkItem(delegate {
                    try
                    {
                        Process selfProc = Process.GetCurrentProcess();
                        try
                        {
                            selfProc.PriorityClass = enable ? ProcessPriorityClass.AboveNormal : ProcessPriorityClass.Normal;
                        }
                        catch { }
                        SetEcoQoSState(selfProc.Handle, enable);

                        List<int> pids = CollectDescendantProcessIds(rootPids);
                        for (int i = 0; i < pids.Count; i++)
                        {
                            int pid = pids[i];
                            if (pid == selfPid) continue;
                            try
                            {
                                using (Process p = Process.GetProcessById(pid))
                                {
                                    p.PriorityClass = ProcessPriorityClass.Normal;
                                }
                            }
                            catch { }
                            IntPtr hProc = IntPtr.Zero;
                            try
                            {
                                hProc = OpenProcess(0x0200 | 0x0400, false, pid);
                                if (hProc != IntPtr.Zero) SetEcoQoSState(hProc, enable);
                            }
                            catch { }
                            finally
                            {
                                if (hProc != IntPtr.Zero) { try { CloseHandle(hProc); } catch { } }
                            }
                        }

                        if (enable)
                        {
                            try { SetProcessWorkingSetSize(selfProc.Handle, new IntPtr(-1), new IntPtr(-1)); } catch { }
                        }
                    }
                    catch { }
                });
            }
            catch { }
        }

        private string BuildNativeGameModeBootstrapScript()
        {
            string enabledLit = _gameModeEnabled ? "true" : "false";
            string svcLit = (_gameServiceId ?? "geofs").Replace("'", "");
            string resLit = (_gameResolution ?? "720p").Replace("'", "");
            int fpsVal = (_gameTargetFps == 30 || _gameTargetFps == 120) ? _gameTargetFps : 60;
            return "(function(){try{" +
                "if(location.hostname==='astravex.local')return;" +
                "if(!window.__axRafPatched&&window.requestAnimationFrame){" +
                "window.__axRafPatched=true;" +
                "window.__axRafMap={};window.__axRafSeq=1;window.__axLastRafTs=0;" +
                "window.__axOrigRaf=window.requestAnimationFrame;" +
                "window.__axOrigCancelRaf=window.cancelAnimationFrame;" +
                "window.cancelAnimationFrame=function(id){var inner=window.__axRafMap[id];if(inner){delete window.__axRafMap[id];return window.__axOrigCancelRaf.call(window,inner);}return window.__axOrigCancelRaf.call(window,id);};" +
                "window.requestAnimationFrame=function(cb){" +
                "if(!window.__axNativeGameOn||window.__axTargetFps!==30||typeof cb!=='function'){return window.__axOrigRaf.call(window,cb);}" +
                "var extId=window.__axRafSeq++;" +
                "var step=function(ts){" +
                "if(!(extId in window.__axRafMap))return;" +
                "var last=window.__axLastRafTs||0;" +
                "if(!last||Math.abs(ts-last)<2||(ts-last)>=31){" +
                "delete window.__axRafMap[extId];window.__axLastRafTs=ts;cb(ts);" +
                "}else{window.__axRafMap[extId]=window.__axOrigRaf.call(window,step);}" +
                "};" +
                "window.__axRafMap[extId]=window.__axOrigRaf.call(window,step);" +
                "return extId;" +
                "};" +
                "}" +
                "window.__axTuneLiveEngines=function(on,svc,res,tfps,dpr){try{" +
                "var viewer=(window.geofs&&window.geofs.api&&window.geofs.api.viewer)||(window.Cesium&&window.viewer)||null;" +
                "if(viewer){" +
                "if(on){" +
                "viewer.resolutionScale=dpr;" +
                "if(typeof viewer.targetFrameRate!=='undefined')viewer.targetFrameRate=tfps;" +
                "if(res==='720p'||res==='900p')viewer.shadows=false;" +
                "if(typeof viewer.terrainShadows!=='undefined'&&(res==='720p'||res==='900p'))viewer.terrainShadows=0;" +
                "if(viewer.scene){" +
                "try{viewer.scene.msaaSamples=1;}catch(e){}" +
                "try{if(viewer.scene.postProcessStages&&viewer.scene.postProcessStages.fxaa)viewer.scene.postProcessStages.fxaa.enabled=(res==='1440p'||res==='4k');}catch(e){}" +
                "if(viewer.scene.globe){viewer.scene.globe.maximumScreenSpaceError=(res==='720p'?4.2:res==='900p'?3.0:res==='1080p'?2.2:1.6);viewer.scene.globe.tileCacheSize=(res==='720p'?48:80);}" +
                "}" +
                "}else{" +
                "viewer.resolutionScale=1.0;" +
                "if(viewer.scene&&viewer.scene.globe){viewer.scene.globe.maximumScreenSpaceError=2.0;viewer.scene.globe.tileCacheSize=100;}" +
                "}" +
                "}" +
                "var vids=document.querySelectorAll('video');" +
                "for(var vi=0;vi<vids.length&&vi<12;vi++){var v=vids[vi];if(on&&!v.srcObject&&v.videoWidth>0&&v.videoWidth<260&&!v.paused){try{v.pause();}catch(e){}}}" +
                "}catch(e){}};" +
                "window.__axApplyGameState=function(cfg){try{" +
                "var on=Boolean(cfg&&cfg.enabled);" +
                "var svc=String((cfg&&cfg.serviceId)||'custom-webgl');" +
                "var res=String((cfg&&cfg.resolution)||'720p');" +
                "var tfps=Number((cfg&&cfg.targetFps)||60);" +
                "var host=String(location.hostname||'').toLowerCase();" +
                "if(/geo-fs\\\\.com|geofs\\\\.com/.test(host))svc='geofs';" +
                "else if(/roadarium\\\\.com|slowroads\\\\.io/.test(host))svc='roadarium';" +
                "else if(/horizonflysimulator\\\\.com|horizonflight/.test(host))svc='horizon-flight';" +
                "window.__axNativeGameOn=on;window.__axNativeGameSvc=svc;window.__axTargetFps=tfps;" +
                "var vw=Math.max(800,window.innerWidth||1280);" +
                "var targetDpr=1.0;" +
                "if(res==='720p')targetDpr=Math.max(0.50,Math.min(0.82,1280/vw));" +
                "else if(res==='900p')targetDpr=Math.max(0.65,Math.min(0.92,1600/vw));" +
                "else if(res==='1080p')targetDpr=Math.max(0.82,Math.min(1.08,1920/vw));" +
                "else if(res==='1440p')targetDpr=Math.max(1.0,Math.min(1.38,2560/vw));" +
                "else if(res==='4k')targetDpr=Math.max(1.25,Math.min(1.75,3840/vw));" +
                "else if(svc==='geofs'||svc==='roadarium'||svc==='horizon-flight')targetDpr=0.82;" +
                "var dprLevels=[0.48,Math.max(0.52,Number((targetDpr*0.76).toFixed(2))),Math.max(0.56,Number((targetDpr*0.88).toFixed(2))),Number(targetDpr.toFixed(2))];" +
                "if(!window.__axOrigDpr){window.__axOrigDpr=Object.getOwnPropertyDescriptor(window,'devicePixelRatio')||Object.getOwnPropertyDescriptor(Object.getPrototypeOf(window),'devicePixelRatio');}" +
                "if(!window.__axOrigGetCtx&&window.HTMLCanvasElement){" +
                "window.__axOrigGetCtx=HTMLCanvasElement.prototype.getContext;" +
                "HTMLCanvasElement.prototype.getContext=function(t,attrs){" +
                "var c=this;" +
                "if(!c.__axShield){c.__axShield=true;c.addEventListener('webglcontextlost',function(ev){try{if(window.__axNativeGameOn){ev.preventDefault();window.__axCtxLost=(window.__axCtxLost||0)+1;if(window.__axDprIdx>0){window.__axDprIdx--;window.__axSetDpr(dprLevels[window.__axDprIdx]);}if(performance&&performance.clearResourceTimings)performance.clearResourceTimings();}}catch(e){}},true);}" +
                "if(window.__axNativeGameOn&&(t==='webgl'||t==='webgl2'||t==='experimental-webgl')){" +
                "var na={};if(attrs&&typeof attrs==='object'){for(var k in attrs){if(Object.prototype.hasOwnProperty.call(attrs,k))na[k]=attrs[k];}}" +
                "na.antialias=false;na.preserveDrawingBuffer=false;na.desynchronized=true;na.failIfMajorPerformanceCaveat=false;na.powerPreference='high-performance';" +
                "return window.__axOrigGetCtx.call(c,t,na);" +
                "}" +
                "return window.__axOrigGetCtx.call(c,t,attrs);" +
                "};" +
                "}" +
                "window.__axOffloadCount=window.__axOffloadCount||0;window.__axPausedMedia=window.__axPausedMedia||0;" +
                "window.__axRunAutoLayout=function(force){try{" +
                "if(!window.__axNativeGameOn||!document.documentElement)return;" +
                "var is3d=window.__axNativeGameSvc==='geofs'||window.__axNativeGameSvc==='roadarium'||window.__axNativeGameSvc==='horizon-flight';" +
                "var now=Date.now();if(!force&&window.__axLastLayoutTs&&(now-window.__axLastLayoutTs)<1800)return;window.__axLastLayoutTs=now;" +
                "var imgs=document.querySelectorAll('img');" +
                "for(var ii=2;ii<imgs.length&&ii<260;ii++){" +
                "var im=imgs[ii];" +
                "if(!im.hasAttribute('data-ax-lazy')){im.setAttribute('data-ax-lazy','1');" +
                "if(!im.getAttribute('loading'))im.setAttribute('loading','lazy');" +
                "if(!im.getAttribute('decoding'))im.setAttribute('decoding','async');" +
                "if(!im.getAttribute('fetchpriority'))im.setAttribute('fetchpriority','low');" +
                "window.__axOffloadCount++;}" +
                "}" +
                "var vids=document.querySelectorAll('video');" +
                "for(var vi=0;vi<vids.length&&vi<24;vi++){" +
                "var v=vids[vi];" +
                "if(!v.srcObject&&!v.hasAttribute('data-ax-media')){" +
                "var w=v.videoWidth||v.clientWidth||0;" +
                "if(!is3d||(w>0&&w<280)){" +
                "if(v.getAttribute('preload')!=='none')v.setAttribute('preload','none');" +
                "if(v.autoplay){v.autoplay=false;v.removeAttribute('autoplay');}" +
                "if((!is3d&&v.muted&&v.loop&&!v.paused)||(w>0&&w<280&&!v.paused)){try{v.pause();window.__axPausedMedia++;}catch(e){}}" +
                "v.setAttribute('data-ax-media','1');}" +
                "}" +
                "}" +
                "if(!is3d){" +
                "var junk=document.querySelectorAll('[id*=\\\"onetrust\\\" i],[id*=\\\"cookiebot\\\" i],[class*=\\\"cookie-banner\\\" i],[class*=\\\"cookie-consent\\\" i],[id*=\\\"intercom\\\" i],[id*=\\\"crisp\\\" i],[id*=\\\"drift-widget\\\" i],[class*=\\\"chat-widget\\\" i],[class*=\\\"newsletter-popup\\\" i],[class*=\\\"ad-banner\\\" i],[id*=\\\"google_ads\\\" i],.adsbygoogle');" +
                "for(var ji=0;ji<junk.length&&ji<80;ji++){" +
                "var el=junk[ji];" +
                "if(el.hasAttribute('data-ax-hid'))continue;" +
                "if(el.querySelector&&el.querySelector('canvas,video'))continue;" +
                "el.setAttribute('data-ax-hid','1');el.style.setProperty('display','none','important');el.style.setProperty('pointer-events','none','important');" +
                "window.__axOffloadCount++;}" +
                "}" +
                "}catch(e){}};" +
                "window.__axSetDpr=function(v){try{window.__axCurDpr=v;Object.defineProperty(window,'devicePixelRatio',{configurable:true,get:function(){return window.__axCurDpr;}});window.dispatchEvent(new Event('resize'));window.__axTuneLiveEngines(window.__axNativeGameOn,window.__axNativeGameSvc,res,window.__axTargetFps,v);}catch(e){}};" +
                "var oldOverlay=document.getElementById('ax-game-hud-overlay');if(oldOverlay)oldOverlay.remove();" +
                "var stId='ax-native-game-css';var st=document.getElementById(stId);" +
                "if(on){" +
                "var is3dSvc=svc==='geofs'||svc==='roadarium'||svc==='horizon-flight';" +
                "window.__axDprIdx=dprLevels.length-1;window.__axSetDpr(dprLevels[window.__axDprIdx]);" +
                "window.__axTuneLiveEngines(true,svc,res,tfps,dprLevels[window.__axDprIdx]);" +
                "if(!st&&(document.head||document.documentElement)){st=document.createElement('style');st.id=stId;(document.head||document.documentElement).appendChild(st);}" +
                "if(st){st.textContent='html *:not(canvas):not(video){box-shadow:none!important;text-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}canvas,video{transform:translateZ(0)!important;will-change:transform!important;touch-action:none!important;}[class*=\\\"ad-banner\\\" i],[id*=\\\"google_ads\\\" i],[id*=\\\"ad_container\\\" i],.adsbygoogle,[id*=\\\"onetrust\\\" i],[id*=\\\"cookiebot\\\" i],[class*=\\\"cookie-banner\\\" i],[class*=\\\"cookie-consent\\\" i],[id*=\\\"intercom\\\" i],[id*=\\\"crisp\\\" i],[id*=\\\"drift-widget\\\" i],[class*=\\\"chat-widget\\\" i],[class*=\\\"newsletter-popup\\\" i]{display:none!important;pointer-events:none!important;}'+(is3dSvc?'':'section:not(:first-of-type),article,main > div + div,footer,aside,[class*=\\\"comment\\\" i],[class*=\\\"related\\\" i],[class*=\\\"recommend\\\" i]{content-visibility:auto!important;contain-intrinsic-size:auto 320px!important;}html *:not(canvas):not(video){animation-duration:0.001ms!important;animation-iteration-count:1!important;}');}" +
                "window.__axLayoutPasses=0;window.__axRunAutoLayout(true);" +
                "if(!window.__axLayoutDomBound){window.__axLayoutDomBound=true;document.addEventListener('DOMContentLoaded',function(){if(window.__axNativeGameOn)window.__axRunAutoLayout(true);},true);window.addEventListener('load',function(){if(window.__axNativeGameOn)window.__axRunAutoLayout(true);},true);}" +
                "if(!window.__axHudRaf&&window.__axOrigRaf){" +
                "var ws=performance.now(),fr=0,gs=0;" +
                "var tick=function(now){" +
                "if(!window.__axNativeGameOn){window.__axHudRaf=0;return;}" +
                "fr++;var el=now-ws;" +
                "if(el>=1000){" +
                "var fps=(fr*1000)/el;var ms=el/Math.max(1,fr);fr=0;ws=now;" +
                "var floorFps=window.__axTargetFps>=120?52:(window.__axTargetFps===30?21:((window.__axNativeGameSvc==='geofs'||window.__axNativeGameSvc==='roadarium'||window.__axNativeGameSvc==='horizon-flight')?36:32));" +
                "if(fps<floorFps&&window.__axDprIdx>0){gs=0;window.__axDprIdx--;window.__axSetDpr(dprLevels[window.__axDprIdx]);}" +
                "else if(fps>=floorFps+16&&window.__axDprIdx<dprLevels.length-1){gs++;if(gs>=3){gs=0;window.__axDprIdx++;window.__axSetDpr(dprLevels[window.__axDprIdx]);}}" +
                "else{gs=0;}" +
                "if((window.__axLayoutPasses||0)<5){window.__axLayoutPasses=(window.__axLayoutPasses||0)+1;window.__axRunAutoLayout(false);}" +
                "window.__axTuneLiveEngines(true,window.__axNativeGameSvc,res,window.__axTargetFps,window.__axCurDpr||1);" +
                "try{if(window.chrome&&window.chrome.webview)window.chrome.webview.postMessage({type:'ax-game-stats',fps:Math.round(fps),frameMs:Number(ms.toFixed(1)),scalePct:Math.round((window.__axCurDpr||1)*100),ctxLost:window.__axCtxLost||0,serviceId:window.__axNativeGameSvc,offloaded:(window.__axOffloadCount||0)+(window.__axPausedMedia||0),pausedMedia:window.__axPausedMedia||0,serverOffload:false});}catch(e){}" +
                "}" +
                "window.__axHudRaf=window.__axOrigRaf.call(window,tick);" +
                "};" +
                "window.__axHudRaf=window.__axOrigRaf.call(window,tick);" +
                "}" +
                "}else{" +
                "if(st)st.remove();" +
                "window.__axTuneLiveEngines(false,svc,res,60,1.0);" +
                "if(window.__axOrigDpr){try{Object.defineProperty(window,'devicePixelRatio',window.__axOrigDpr);window.dispatchEvent(new Event('resize'));}catch(e){}}" +
                "}" +
                "}catch(e){}};" +
                "window.__axApplyGameState({enabled:" + enabledLit + ",serviceId:'" + svcLit + "',resolution:'" + resLit + "',targetFps:" + fpsVal + "});" +
                "}catch(e){}})();";
        }

        private string BuildNativeGameModeUpdateScript()
        {
            string enabledLit = _gameModeEnabled ? "true" : "false";
            string svcLit = (_gameServiceId ?? "geofs").Replace("'", "");
            string resLit = (_gameResolution ?? "720p").Replace("'", "");
            int fpsVal = (_gameTargetFps == 30 || _gameTargetFps == 120) ? _gameTargetFps : 60;
            return "(function(){try{if(typeof window.__axApplyGameState==='function'){window.__axApplyGameState({enabled:" + enabledLit + ",serviceId:'" + svcLit + "',resolution:'" + resLit + "',targetFps:" + fpsVal + "});}}catch(e){}})();";
        }

        private void PushGameModeToOpenTabs()
        {
            ApplyGameModeSystemState(_gameModeEnabled);
            string updateJs = BuildNativeGameModeUpdateScript();
            foreach (KeyValuePair<string, WebView2> kv in _tabViews)
            {
                try
                {
                    if (kv.Value != null && kv.Value.CoreWebView2 != null)
                    {
                        kv.Value.CoreWebView2.ExecuteScriptAsync(updateJs);
                    }
                }
                catch { }
            }
        }

        private void PushThemeToOpenTabs()
        {
            ApplyNativeWindowEffects();
            if (_popupForm != null && !_popupForm.IsDisposed)
            {
                _popupForm.ApplyWindowCornersAndTheme(_preferredColorScheme != CoreWebView2PreferredColorScheme.Light);
            }
            try
            {
                if (_webView != null && _webView.CoreWebView2 != null)
                {
                    _webView.CoreWebView2.Profile.PreferredColorScheme = _preferredColorScheme;
                }
            }
            catch { }
            foreach (KeyValuePair<string, WebView2> kv in _tabViews)
            {
                try
                {
                    if (kv.Value != null && kv.Value.CoreWebView2 != null)
                    {
                        kv.Value.CoreWebView2.Profile.PreferredColorScheme = _preferredColorScheme;
                        kv.Value.CoreWebView2.ExecuteScriptAsync(BuildThemeAndContextScript(kv.Value.CoreWebView2.Source ?? ""));
                    }
                }
                catch { }
            }
        }

        private static bool IsAuthPopupUrl(string url)
        {
            if (string.IsNullOrWhiteSpace(url)) return false;
            string low = url.ToLowerInvariant();
            return low.Contains("accounts.google.com") || low.Contains("tiktok.com") ||
                low.Contains("appleid.apple.com") || low.Contains("facebook.com") ||
                low.Contains("discord.com") || low.Contains("github.com/login") ||
                low.Contains("login.microsoftonline.com") || low.Contains("oauth") ||
                low.Contains("authorize") || low.Contains("signin");
        }

        private void PushShieldSettingsToOpenTabs()
        {
            foreach (KeyValuePair<string, WebView2> kv in _tabViews)
            {
                try
                {
                    if (kv.Value != null && kv.Value.CoreWebView2 != null)
                    {
                        string pageUrl = kv.Value.CoreWebView2.Source ?? "";
                        kv.Value.CoreWebView2.ExecuteScriptAsync(BuildShieldInjectScript(pageUrl));
                    }
                }
                catch { }
            }
        }

        private void AttachCommonCoreHandlers(CoreWebView2 core, string tabId, bool enableAdFilter)
        {
            core.Settings.IsScriptEnabled = true;
            core.Settings.IsWebMessageEnabled = true;
            core.Settings.AreDefaultScriptDialogsEnabled = true;
            // Allow fallback native context menus on website tabs while keeping Astravex host shell controlled
            core.Settings.AreDefaultContextMenusEnabled = (tabId != null);
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.AreDevToolsEnabled = true;
            core.Settings.IsGeneralAutofillEnabled = true;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsSwipeNavigationEnabled = true;
            core.Settings.IsBuiltInErrorPageEnabled = false;
            core.Settings.IsPasswordAutosaveEnabled = true;
            try { core.Profile.PreferredColorScheme = _preferredColorScheme; } catch { }
            string lastAttemptedUrl = "";
            ulong latestNavId = 0;

            if (tabId != null)
            {
                core.WebMessageReceived += delegate(object ws, CoreWebView2WebMessageReceivedEventArgs we) {
                    try
                    {
                        Dictionary<string, object> payload = null;
                        try
                        {
                            payload = _json.Deserialize<Dictionary<string, object>>(we.WebMessageAsJson);
                        }
                        catch { }
                        if (payload == null)
                        {
                            try
                            {
                                string rawStr = we.TryGetWebMessageAsString();
                                if (!string.IsNullOrEmpty(rawStr)) payload = _json.Deserialize<Dictionary<string, object>>(rawStr);
                            }
                            catch { }
                        }
                        if (payload != null)
                        {
                            string msgType = GetStr(payload, "type");
                            if (msgType == "astravex-ctx")
                            {
                                int ox = 0, oy = 0;
                                WebView2 tv;
                                if (_tabViews.TryGetValue(tabId, out tv) && tv != null)
                                {
                                    ox = tv.Left;
                                    oy = tv.Top;
                                }
                                EmitToHost(new {
                                    type = "context-menu",
                                    tabId = tabId,
                                    x = ox + Convert.ToInt32(GetDouble(payload, "x", 0)),
                                    y = oy + Convert.ToInt32(GetDouble(payload, "y", 0)),
                                    linkUrl = GetStr(payload, "linkUrl"),
                                    imageUrl = GetStr(payload, "imageUrl"),
                                    selectedText = GetStr(payload, "selectedText")
                                });
                            }
                            else if (msgType == "astravex-open-tab")
                            {
                                string openUrl = GetStr(payload, "url");
                                if (!string.IsNullOrWhiteSpace(openUrl) &&
                                    (openUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
                                     openUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase)))
                                {
                                    EmitToHost(new { type = "open-new-tab", tabId = tabId, url = openUrl });
                                }
                            }
                            else if (msgType == "ax-game-stats")
                            {
                                EmitToHost(new {
                                    type = "game-stats",
                                    tabId = tabId,
                                    fps = Math.Round(GetDouble(payload, "fps", 0)),
                                    frameMs = GetDouble(payload, "frameMs", 0),
                                    scalePct = Math.Round(GetDouble(payload, "scalePct", 100)),
                                    ctxLost = (int)Math.Round(GetDouble(payload, "ctxLost", 0)),
                                    serviceId = GetStr(payload, "serviceId"),
                                    nativeBoost = _gameModeEnabled,
                                    offloaded = (int)Math.Round(GetDouble(payload, "offloaded", 0)),
                                    pausedMedia = (int)Math.Round(GetDouble(payload, "pausedMedia", 0)),
                                    serverOffload = false
                                });
                            }
                        }
                    }
                    catch { }
                };
            }

            if (enableAdFilter)
            {
                AttachDownloadHandler(core);
                DateTime lastCrashReloadUtc = DateTime.MinValue;
                core.ProcessFailed += delegate(object s, CoreWebView2ProcessFailedEventArgs e) {
                    if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited ||
                        e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessUnresponsive ||
                        e.ProcessFailedKind == CoreWebView2ProcessFailedKind.FrameRenderProcessExited)
                    {
                        DateTime nowUtc = DateTime.UtcNow;
                        if ((nowUtc - lastCrashReloadUtc).TotalSeconds < 15) return;
                        lastCrashReloadUtc = nowUtc;
                        try { core.Reload(); } catch { }
                    }
                };

                core.NewWindowRequested += async delegate(object s, CoreWebView2NewWindowRequestedEventArgs e) {
                    if (string.IsNullOrWhiteSpace(e.Uri)) return;
                    string u = e.Uri.Trim();
                    string curSrc = "";
                    try { curSrc = core.Source ?? ""; } catch { }
                    bool shieldHere = _adBlockEnabled && !IsSiteShieldExempt(curSrc);
                    bool authPopup = IsAuthPopupUrl(u);
                    if (!authPopup && shieldHere && _blockPopups)
                    {
                        Uri targetUri;
                        bool isAdOrPopup = false;
                        if (Uri.TryCreate(u, UriKind.Absolute, out targetUri))
                        {
                            string th = targetUri.Host ?? "";
                            if (HostMatchesList(th, BlockedAdDomains)) isAdOrPopup = true;
                        }
                        if (isAdOrPopup || !e.IsUserInitiated)
                        {
                            e.Handled = true;
                            if (tabId != null)
                            {
                                EmitToHost(new { type = "ad-blocked", tabId = tabId, host = "popup" });
                            }
                            return;
                        }
                    }
                    if (u.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
                        u.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                    {
                        // Open a real Astravex popup window sharing _env so OAuth / TikTok / login popups preserve window.opener
                        if (_env != null && (authPopup || !shieldHere || !_blockPopups || (e.WindowFeatures != null && e.WindowFeatures.HasSize)))
                        {
                            CoreWebView2Deferral def = e.GetDeferral();
                            try
                            {
                                Form popForm = new Form();
                                popForm.Text = "Astravex Window";
                                popForm.StartPosition = FormStartPosition.CenterParent;
                                popForm.Width = (e.WindowFeatures != null && e.WindowFeatures.HasSize) ? Math.Max(420, (int)e.WindowFeatures.Width) : 540;
                                popForm.Height = (e.WindowFeatures != null && e.WindowFeatures.HasSize) ? Math.Max(480, (int)e.WindowFeatures.Height) : 700;
                                popForm.BackColor = (_preferredColorScheme == CoreWebView2PreferredColorScheme.Light) ? Color.White : Color.FromArgb(15, 17, 26);
                                WebView2 popWv = new WebView2();
                                popWv.Dock = DockStyle.Fill;
                                popForm.Controls.Add(popWv);
                                popForm.Show(this);
                                await popWv.EnsureCoreWebView2Async(_env);
                                popWv.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
                                popWv.CoreWebView2.Settings.AreBrowserAcceleratorKeysEnabled = false;
                                popWv.CoreWebView2.Settings.IsBuiltInErrorPageEnabled = false;
                                popWv.CoreWebView2.Settings.IsStatusBarEnabled = false;
                                try { popWv.CoreWebView2.Profile.PreferredColorScheme = _preferredColorScheme; } catch { }
                                string popLastUrl = u;
                                ulong popLatestNavId = 0;
                                popWv.CoreWebView2.NavigationStarting += delegate(object ps, CoreWebView2NavigationStartingEventArgs pe) {
                                    popLatestNavId = pe.NavigationId;
                                    if (!string.IsNullOrWhiteSpace(pe.Uri)) popLastUrl = pe.Uri;
                                };
                                popWv.CoreWebView2.NavigationCompleted += delegate(object ps, CoreWebView2NavigationCompletedEventArgs pe) {
                                    if (pe.IsSuccess)
                                    {
                                        try { popWv.CoreWebView2.ExecuteScriptAsync(BuildThemeAndContextScript(popWv.CoreWebView2.Source ?? popLastUrl, false)); } catch { }
                                    }
                                    else if (pe.NavigationId == popLatestNavId &&
                                             pe.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled &&
                                             !(popWv.CoreWebView2.Source ?? "").StartsWith("data:", StringComparison.OrdinalIgnoreCase))
                                    {
                                        try { popWv.CoreWebView2.NavigateToString(BuildAstravexErrorHtml(popLastUrl, pe.WebErrorStatus.ToString())); } catch { }
                                    }
                                };
                                popWv.CoreWebView2.WindowCloseRequested += delegate {
                                    try { popForm.Close(); } catch { }
                                };
                                popWv.CoreWebView2.DocumentTitleChanged += delegate {
                                    if (!string.IsNullOrWhiteSpace(popWv.CoreWebView2.DocumentTitle))
                                        popForm.Text = popWv.CoreWebView2.DocumentTitle + " - Astravex";
                                };
                                e.NewWindow = popWv.CoreWebView2;
                                e.Handled = true;
                            }
                            catch
                            {
                                e.Handled = true;
                                if (tabId != null)
                                {
                                    EmitToHost(new { type = "open-new-tab", tabId = tabId, url = u });
                                }
                                else
                                {
                                    try { core.Navigate(u); } catch { }
                                }
                            }
                            finally
                            {
                                def.Complete();
                            }
                            return;
                        }
                        e.Handled = true;
                        if (tabId != null)
                        {
                            EmitToHost(new { type = "open-new-tab", tabId = tabId, url = u });
                        }
                        else
                        {
                            core.Navigate(u);
                        }
                    }
                    else if (u.StartsWith("mailto:", StringComparison.OrdinalIgnoreCase) ||
                             u.StartsWith("tel:", StringComparison.OrdinalIgnoreCase))
                    {
                        e.Handled = true;
                        try
                        {
                            Process.Start(new ProcessStartInfo { FileName = u, UseShellExecute = true });
                        }
                        catch { }
                    }
                };

                // Domain-scoped filters ONLY — NEVER use "*" which stalls EVERY website request on the UI thread!
                for (int i = 0; i < BlockedAdDomains.Length; i++)
                {
                    try
                    {
                        core.AddWebResourceRequestedFilter("*://" + BlockedAdDomains[i] + "/*", CoreWebView2WebResourceContext.All);
                        core.AddWebResourceRequestedFilter("*://*." + BlockedAdDomains[i] + "/*", CoreWebView2WebResourceContext.All);
                    }
                    catch { }
                }
                for (int i = 0; i < BlockedTrackerDomains.Length; i++)
                {
                    try
                    {
                        core.AddWebResourceRequestedFilter("*://" + BlockedTrackerDomains[i] + "/*", CoreWebView2WebResourceContext.All);
                        core.AddWebResourceRequestedFilter("*://*." + BlockedTrackerDomains[i] + "/*", CoreWebView2WebResourceContext.All);
                    }
                    catch { }
                }
                for (int i = 0; i < BlockedGameBloatDomains.Length; i++)
                {
                    try
                    {
                        core.AddWebResourceRequestedFilter("*://" + BlockedGameBloatDomains[i] + "/*", CoreWebView2WebResourceContext.All);
                        core.AddWebResourceRequestedFilter("*://*." + BlockedGameBloatDomains[i] + "/*", CoreWebView2WebResourceContext.All);
                    }
                    catch { }
                }

                core.WebResourceRequested += delegate(object s, CoreWebView2WebResourceRequestedEventArgs e) {
                    if (_env == null || (!_adBlockEnabled && !_gameModeEnabled)) return;
                    string curSrc = "";
                    try { curSrc = core.Source ?? ""; } catch { }
                    if (IsSiteShieldExempt(curSrc)) return;
                    string uri = e.Request.Uri ?? "";
                    Uri parsedUri;
                    if (!Uri.TryCreate(uri, UriKind.Absolute, out parsedUri)) return;
                    string host = parsedUri.Host ?? "";
                    if (string.IsNullOrEmpty(host) || IsHostExemptFromAdBlock(host, uri)) return;
                    bool sameHost = false;
                    Uri curUri;
                    if (Uri.TryCreate(curSrc, UriKind.Absolute, out curUri))
                    {
                        sameHost = string.Equals(curUri.Host, host, StringComparison.OrdinalIgnoreCase);
                    }
                    bool blockBloat = _gameModeEnabled && !sameHost && HostMatchesList(host, BlockedGameBloatDomains);
                    bool blockThis = (_adBlockEnabled && ((_blockAds && HostMatchesList(host, BlockedAdDomains)) ||
                                     (_blockTrackers && HostMatchesList(host, BlockedTrackerDomains)))) ||
                                     blockBloat;
                    if (blockThis)
                    {
                        e.Response = _env.CreateWebResourceResponse(new MemoryStream(new byte[0]), 403, "Blocked", "Content-Type: text/plain");
                        if (tabId != null)
                        {
                            EmitToHost(new { type = "ad-blocked", tabId = tabId, host = host });
                        }
                    }
                };
            }

            core.SourceChanged += delegate {
                string src = core.Source ?? "";
                if (tabId != null && src.StartsWith("http", StringComparison.OrdinalIgnoreCase))
                    _tabUrls[tabId] = src;
                if (tabId == null || tabId == _activeTabId) _urlBox.Text = src;
                if (tabId != null || !_liteMode)
                {
                    EmitToHost(new {
                        type = "url-changed",
                        tabId = tabId,
                        url = src,
                        title = core.DocumentTitle,
                        favicon = core.FaviconUri,
                        canGoBack = core.CanGoBack,
                        canGoForward = core.CanGoForward
                    });
                }
            };

            core.NavigationStarting += delegate(object s, CoreWebView2NavigationStartingEventArgs e) {
                latestNavId = e.NavigationId;
                string uri = e.Uri ?? "";
                if (!string.IsNullOrWhiteSpace(uri) && !uri.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
                    lastAttemptedUrl = uri;
                if (tabId != null && uri.StartsWith("http", StringComparison.OrdinalIgnoreCase))
                    _tabUrls[tabId] = uri;
                if ((tabId == null || tabId == _activeTabId) && !string.IsNullOrWhiteSpace(uri) && !uri.StartsWith("https://astravex.local", StringComparison.OrdinalIgnoreCase))
                    _urlBox.Text = uri;
                if (!_liteMode)
                {
                    EmitToHost(new {
                        type = "history-state",
                        tabId = tabId,
                        url = uri,
                        canGoBack = core.CanGoBack,
                        canGoForward = core.CanGoForward,
                        isLoading = true
                    });
                }
            };

            core.NavigationCompleted += delegate(object s, CoreWebView2NavigationCompletedEventArgs e) {
                string src = core.Source ?? "";
                if (tabId != null && src.StartsWith("http", StringComparison.OrdinalIgnoreCase))
                    _tabUrls[tabId] = src;
                if (tabId == null || tabId == _activeTabId) _urlBox.Text = src;
                string failedUrl = lastAttemptedUrl;
                if (string.IsNullOrWhiteSpace(failedUrl) || failedUrl == "about:blank") failedUrl = src;
                if ((string.IsNullOrWhiteSpace(failedUrl) || failedUrl == "about:blank") && tabId != null)
                {
                    string savedUrl;
                    if (_tabUrls.TryGetValue(tabId, out savedUrl)) failedUrl = savedUrl;
                }
                bool isRealFailure = !e.IsSuccess &&
                    e.NavigationId == latestNavId &&
                    e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled &&
                    !src.StartsWith("data:", StringComparison.OrdinalIgnoreCase);

                if (!_liteMode)
                {
                    if (isRealFailure && tabId != null)
                    {
                        WebView2 failTv;
                        if (_tabViews.TryGetValue(tabId, out failTv) && failTv != null)
                        {
                            failTv.Visible = false;
                        }
                    }
                    EmitToHost(new {
                        type = "url-changed",
                        tabId = tabId,
                        url = isRealFailure && !string.IsNullOrWhiteSpace(failedUrl) ? failedUrl : src,
                        title = core.DocumentTitle,
                        favicon = core.FaviconUri,
                        canGoBack = core.CanGoBack,
                        canGoForward = core.CanGoForward,
                        isLoading = false,
                        isSuccess = e.IsSuccess,
                        errorStatus = isRealFailure ? e.WebErrorStatus.ToString() : null
                    });
                    if (tabId == null && e.IsSuccess)
                    {
                        _hostUiReady = true;
                        bool isMaxInit = (WindowState == FormWindowState.Maximized);
                        _lastReportedMaximized = isMaxInit;
                        EmitToHost(new { type = "window-state", maximized = isMaxInit });
                        if (!string.IsNullOrWhiteSpace(_pendingExternalUrl))
                        {
                            string pending = _pendingExternalUrl;
                            _pendingExternalUrl = null;
                            EmitToHost(new { type = "open-new-tab", url = pending });
                        }
                    }
                    else if (tabId != null && e.IsSuccess)
                    {
                        try { core.ExecuteScriptAsync(BuildShieldInjectScript(src)); } catch { }
                        try { core.ExecuteScriptAsync(BuildThemeAndContextScript(src)); } catch { }
                        try { core.ExecuteScriptAsync(BuildNativeGameModeUpdateScript()); } catch { }
                        WebView2 snapTv;
                        if (_tabViews.TryGetValue(tabId, out snapTv))
                        {
                            if (!_overlayHidden && (tabId == _activeTabId || _visibleTabIds.Contains(tabId)) && !snapTv.Visible)
                            {
                                snapTv.Visible = true;
                                snapTv.BringToFront();
                            }
                        }
                    }
                }
                else if (e.IsSuccess && !src.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
                {
                    try { core.ExecuteScriptAsync(BuildShieldInjectScript(src)); } catch { }
                    try { core.ExecuteScriptAsync(BuildThemeAndContextScript(src, tabId != null)); } catch { }
                }

                // In Lite/root views without React shell, render the matching Astravex Surprised Parrot HTML immediately
                if (isRealFailure && (_liteMode || tabId == null))
                {
                    try { core.NavigateToString(BuildAstravexErrorHtml(failedUrl, e.WebErrorStatus.ToString())); } catch { }
                }
            };

            core.FaviconChanged += delegate {
                if (!_liteMode && !string.IsNullOrWhiteSpace(core.FaviconUri))
                {
                    EmitToHost(new { type = "favicon-changed", tabId = tabId, favicon = core.FaviconUri });
                }
            };

            core.DocumentTitleChanged += delegate {
                if (tabId == null || tabId == _activeTabId)
                {
                    string suffix = _liteMode ? " - Astravex Lite" : " - Astravex Browser";
                    Text = string.IsNullOrWhiteSpace(core.DocumentTitle)
                        ? (_liteMode ? "Astravex Browser Lite" : "Astravex Browser")
                        : core.DocumentTitle + suffix;
                }
                if (!_liteMode)
                {
                    EmitToHost(new { type = "title-changed", tabId = tabId, title = core.DocumentTitle });
                }
            };

            core.HistoryChanged += delegate {
                if (!_liteMode)
                {
                    EmitToHost(new {
                        type = "history-state",
                        tabId = tabId,
                        canGoBack = core.CanGoBack,
                        canGoForward = core.CanGoForward
                    });
                }
            };

            if (tabId != null)
            {
                Action emitAudioState = delegate {
                    try
                    {
                        EmitToHost(new {
                            type = "audio-state",
                            tabId = tabId,
                            hasAudio = core.IsDocumentPlayingAudio && !core.IsMuted
                        });
                    }
                    catch { }
                };
                core.IsDocumentPlayingAudioChanged += delegate { emitAudioState(); };
                core.IsMutedChanged += delegate { emitAudioState(); };
            }
        }

        private Task<WebView2> GetOrCreateTabViewAsync(string tabId, bool restoreSavedUrl)
        {
            WebView2 existing;
            if (_tabViews.TryGetValue(tabId, out existing) && existing.CoreWebView2 != null)
                return Task.FromResult(existing);
            Task<WebView2> inFlight;
            if (_tabViewInitTasks.TryGetValue(tabId, out inFlight))
                return inFlight;
            if (_env == null) return Task.FromResult<WebView2>(null);

            Task<WebView2> initTask = CreateTabViewCoreAsync(tabId, restoreSavedUrl);
            _tabViewInitTasks[tabId] = initTask;
            return initTask;
        }

        private async Task<WebView2> CreateTabViewCoreAsync(string tabId, bool restoreSavedUrl)
        {
            try
            {
                if (_env == null) return null;
                Rectangle savedRect;
                bool hasSavedBounds = _tabBounds.TryGetValue(tabId, out savedRect);
                Rectangle initialBounds = hasSavedBounds
                    ? savedRect
                    : new Rectangle(0, _topBar.Visible ? _topBar.Height : 112, Math.Max(100, ClientSize.Width), Math.Max(100, ClientSize.Height - (_topBar.Visible ? _topBar.Height : 112)));
                bool shouldBeVisible = hasSavedBounds && !_overlayHidden && (tabId == _activeTabId || _visibleTabIds.Contains(tabId));
                WebView2 tabView = new WebView2();
                tabView.Visible = shouldBeVisible;
                tabView.BackColor = Color.FromArgb(14, 16, 26);
                tabView.Bounds = initialBounds;
                _tabViews[tabId] = tabView;
                _tabLastActiveUtc[tabId] = DateTime.UtcNow;
                Controls.Add(tabView);
                if (shouldBeVisible && tabId == _activeTabId) tabView.BringToFront();

                await tabView.EnsureCoreWebView2Async(_env);
                if (!string.IsNullOrEmpty(_customUserAgent))
                    tabView.CoreWebView2.Settings.UserAgent = _customUserAgent;
                try { await tabView.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync(BuildNativeGameModeBootstrapScript()); } catch { }
                AttachCommonCoreHandlers(tabView.CoreWebView2, tabId, true);

                if (restoreSavedUrl)
                {
                    string prevUrl;
                    if (_tabUrls.TryGetValue(tabId, out prevUrl) && !string.IsNullOrWhiteSpace(prevUrl))
                    {
                        NavigateNormalized(prevUrl, tabView.CoreWebView2);
                    }
                }

                return tabView;
            }
            catch
            {
                _tabViews.Remove(tabId);
                return null;
            }
            finally
            {
                _tabViewInitTasks.Remove(tabId);
            }
        }

        private void ConfigureNavButton(Button btn, string text, int width, EventHandler onClick)
        {
            btn.Text = text;
            btn.Dock = DockStyle.Left;
            btn.Width = width;
            btn.FlatStyle = FlatStyle.Flat;
            btn.FlatAppearance.BorderSize = 0;
            btn.ForeColor = Color.White;
            btn.BackColor = Color.FromArgb(43, 42, 56);
            btn.Click += onClick;
        }

        private static string GetStr(Dictionary<string, object> d, string k)
        {
            object v;
            return (d != null && d.TryGetValue(k, out v) && v != null) ? Convert.ToString(v) : "";
        }

        private static bool GetBool(Dictionary<string, object> d, string k, bool fallbackVal)
        {
            object v;
            if (d != null && d.TryGetValue(k, out v) && v != null)
            {
                try { return Convert.ToBoolean(v); } catch { }
            }
            return fallbackVal;
        }

        private static double GetDouble(Dictionary<string, object> d, string k, double fallbackVal)
        {
            object v;
            if (d != null && d.TryGetValue(k, out v) && v != null)
            {
                try { return Convert.ToDouble(v); } catch { }
            }
            return fallbackVal;
        }

        private double GetWindowScale()
        {
            try
            {
                using (Graphics g = CreateGraphics())
                {
                    return Math.Max(1.0, g.DpiX / 96.0);
                }
            }
            catch
            {
                return 1.0;
            }
        }

        private async Task InitializeEngineAsync()
        {
            try
            {
                string profileDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "AstravexBrowser",
                    "WebView2Profile"
                );
                Directory.CreateDirectory(profileDir);

                // Versioned flags file (v7): aggressive RAM/CPU protection for weak PCs.
                // Caps Chromium renderer processes (2 lite / 3 normal), trims V8 heap (224MB/384MB),
                // limits active WebGL contexts, disables Prerender2, and drops forced GPU rasterization/ignore-blocklist
                // flags that hang older integrated GPUs while keeping standard WebGL hardware support intact.
                _flagsFilePath = Path.Combine(profileDir, "engine_flags_v7.txt");
                long diskCacheBytes = _liteMode ? (32L * 1024L * 1024L) : (64L * 1024L * 1024L);
                int v8HeapMb = _liteMode ? 224 : 384;
                int procLimit = _liteMode ? 2 : 3;
                string activeFlags = "--process-per-site --renderer-process-limit=" + procLimit + " --enable-webgl --use-angle=d3d11 --max-active-webgl-contexts=3" +
                    " --js-flags=--max-old-space-size=" + v8HeapMb +
                    " --disk-cache-size=" + diskCacheBytes +
                    " --media-cache-size=33554432" +
                    " --disable-features=msWebOOUI,msPdfOOUI,msEdgeShoppingUI,msEdgeCollections,msEdgeSidebarV2,msEdgeDiscover,msEdgeTranslate,msEdgeReadAloud,msEdgeWallet,msEdgeRewards,msEdgeSpeechRecognition,msEdgeWebCapture,msEdgeVisualSearch,Translate,MediaRouter,OptimizationHints,AutofillServerCommunication,InterestFeedContentSuggestions,BackForwardCache,Prerender2" +
                    " --disable-background-networking --disable-component-update --disable-sync --disable-domain-reliability" +
                    " --disable-breakpad --disable-crash-reporter --no-pings --disable-default-apps --disable-speech-api" +
                    " --disable-client-side-phishing-detection --disable-hang-monitor --metrics-recording-only";
                if (!_liteMode && File.Exists(_flagsFilePath))
                {
                    string savedFlags = File.ReadAllText(_flagsFilePath).Trim();
                    if (!string.IsNullOrWhiteSpace(savedFlags)) activeFlags = savedFlags;
                }

                CoreWebView2EnvironmentOptions options = new CoreWebView2EnvironmentOptions(activeFlags);
                _env = await CoreWebView2Environment.CreateAsync(null, profileDir, options);
                await _webView.EnsureCoreWebView2Async(_env);

                CoreWebView2 core = _webView.CoreWebView2;

                string distDir = _liteMode ? null : FindBuiltUiFolder();
                if (distDir == null)
                {
                    // Native single-engine mode (used by --lite or if dist/ is missing): ultra-low RAM, full WebView2 speed!
                    if (_customWindowChrome)
                    {
                        _customWindowChrome = false;
                        Padding = new Padding(0);
                        try { SetWindowPos(Handle, IntPtr.Zero, 0, 0, 0, 0, 0x0027); } catch { }
                    }
                    _topBar.Visible = true;
                    AttachCommonCoreHandlers(core, null, true);
                    NavigateNormalized(_startUrl, core);
                    return;
                }

                AttachCommonCoreHandlers(core, null, false);
                core.WebMessageReceived += async delegate(object sender, CoreWebView2WebMessageReceivedEventArgs e) {
                    try
                    {
                        Dictionary<string, object> root = _json.Deserialize<Dictionary<string, object>>(e.WebMessageAsJson);
                        if (root == null) return;
                        string msgType = GetStr(root, "action");
                        if (string.IsNullOrEmpty(msgType)) msgType = GetStr(root, "type");
                        string tabId = GetStr(root, "tabId").Trim();
                        if (string.IsNullOrEmpty(tabId)) tabId = null;

                        if (msgType == "selectTab" && tabId != null)
                        {
                            bool asSplit = GetBool(root, "asSplit", false);
                            if (!asSplit)
                            {
                                _activeTabId = tabId;
                                _visibleTabIds.Clear();
                            }
                            _visibleTabIds.Add(tabId);
                            _tabLastActiveUtc[tabId] = DateTime.UtcNow;

                            bool existedBefore = _tabViews.ContainsKey(tabId);
                            WebView2 tv = await GetOrCreateTabViewAsync(tabId, !existedBefore);
                            foreach (KeyValuePair<string, WebView2> kv in _tabViews)
                            {
                                bool keepVisible = kv.Key == tabId || kv.Key == _activeTabId || _visibleTabIds.Contains(kv.Key);
                                kv.Value.Visible = !_overlayHidden && keepVisible;
                                if (keepVisible)
                                {
                                    ResumeTabSoft(kv.Value);
                                }
                                else if (_gameModeEnabled)
                                {
                                    ForceSuspendOnTrim(kv.Value);
                                }
                                else
                                {
                                    SuspendTabSoft(kv.Value);
                                }
                            }
                            if (tv != null && !_overlayHidden) tv.BringToFront();
                        }
                        else if (msgType == "closeTab" && tabId != null)
                        {
                            _tabViewInitTasks.Remove(tabId);
                            _visibleTabIds.Remove(tabId);
                            _tabBounds.Remove(tabId);
                            _tabUrls.Remove(tabId);
                            _tabLastRequestedUrl.Remove(tabId);
                            _tabLastActiveUtc.Remove(tabId);
                            _tabSnapshots.Remove(tabId);
                            WebView2 closingView;
                            if (_tabViews.TryGetValue(tabId, out closingView))
                            {
                                _tabViews.Remove(tabId);
                                Controls.Remove(closingView);
                                closingView.Dispose();
                                try { SetProcessWorkingSetSize(Process.GetCurrentProcess().Handle, new IntPtr(-1), new IntPtr(-1)); } catch { }
                            }
                            if (_activeTabId == tabId) _activeTabId = null;
                        }
                        else if (msgType == "navigate")
                        {
                            string nextUrl = GetStr(root, "url");
                            bool forceNav = GetBool(root, "force", false);
                            if (tabId != null)
                            {
                                string normNext = NormalizeUrlForCompare(nextUrl);
                                WebView2 tv = await GetOrCreateTabViewAsync(tabId, false);
                                if (tv != null && tv.CoreWebView2 != null)
                                {
                                    string currentSrc = "";
                                    try { currentSrc = tv.CoreWebView2.Source ?? ""; } catch { }
                                    string prevReq = "";
                                    _tabLastRequestedUrl.TryGetValue(tabId, out prevReq);
                                    bool hasLivePage = !string.IsNullOrWhiteSpace(currentSrc)
                                        && !currentSrc.StartsWith("about:blank", StringComparison.OrdinalIgnoreCase)
                                        && !currentSrc.StartsWith("https://astravex.local", StringComparison.OrdinalIgnoreCase);
                                    bool sameAsCurrent = hasLivePage && (
                                        NormalizeUrlForCompare(currentSrc) == normNext ||
                                        (!string.IsNullOrEmpty(prevReq) && prevReq == normNext)
                                    );
                                    ResumeTabSoft(tv);
                                    if (forceNav || !sameAsCurrent)
                                    {
                                        _tabUrls[tabId] = nextUrl;
                                        _tabLastRequestedUrl[tabId] = normNext;
                                        _tabLastActiveUtc[tabId] = DateTime.UtcNow;
                                        NavigateNormalized(nextUrl, tv.CoreWebView2);
                                    }
                                    else
                                    {
                                        _tabLastActiveUtc[tabId] = DateTime.UtcNow;
                                    }
                                }
                                else
                                {
                                    _tabUrls[tabId] = nextUrl;
                                    _tabLastRequestedUrl[tabId] = normNext;
                                }
                            }
                            else
                            {
                                NavigateNormalized(nextUrl, core);
                            }
                        }
                        else if (msgType == "setUserAgent")
                        {
                            string nextUa = GetStr(root, "ua").Trim();
                            if (string.IsNullOrEmpty(nextUa)) nextUa = GetStr(root, "userAgent").Trim();
                            if (!string.IsNullOrEmpty(nextUa))
                            {
                                _customUserAgent = nextUa;
                                core.Settings.UserAgent = nextUa;
                                foreach (WebView2 tv in _tabViews.Values)
                                {
                                    if (tv.CoreWebView2 != null)
                                    {
                                        tv.CoreWebView2.Settings.UserAgent = nextUa;
                                        tv.CoreWebView2.Reload();
                                    }
                                }
                            }
                        }
                        else if (msgType == "goBack")
                        {
                            WebView2 tv;
                            CoreWebView2 target = (tabId != null && _tabViews.TryGetValue(tabId, out tv)) ? tv.CoreWebView2 : core;
                            if (target != null && target.CanGoBack) target.GoBack();
                        }
                        else if (msgType == "goForward")
                        {
                            WebView2 tv;
                            CoreWebView2 target = (tabId != null && _tabViews.TryGetValue(tabId, out tv)) ? tv.CoreWebView2 : core;
                            if (target != null && target.CanGoForward) target.GoForward();
                        }
                        else if (msgType == "reload")
                        {
                            WebView2 tv;
                            CoreWebView2 target = (tabId != null && _tabViews.TryGetValue(tabId, out tv)) ? tv.CoreWebView2 : core;
                            if (target != null) target.Reload();
                        }
                        else if (msgType == "setMuted")
                        {
                            bool isMuted = GetBool(root, "muted", false);
                            WebView2 tv;
                            CoreWebView2 target = (tabId != null && _tabViews.TryGetValue(tabId, out tv)) ? tv.CoreWebView2 : core;
                            if (target != null) target.IsMuted = isMuted;
                        }
                        else if (msgType == "setZoom")
                        {
                            double zp = GetDouble(root, "zoomPercent", 100.0);
                            double factor = Math.Min(3.0, Math.Max(0.25, zp / 100.0));
                            WebView2 foundTv;
                            WebView2 tv = (tabId != null && _tabViews.TryGetValue(tabId, out foundTv)) ? foundTv : _webView;
                            if (tv != null) tv.ZoomFactor = factor;
                        }
                        else if (msgType == "openDevTools")
                        {
                            WebView2 tv;
                            CoreWebView2 target = (tabId != null && _tabViews.TryGetValue(tabId, out tv)) ? tv.CoreWebView2 : core;
                            if (target != null) target.OpenDevToolsWindow();
                        }
                        else if (msgType == "showNativePopover")
                        {
                            await ShowOrUpdateNativePopupAsync(root);
                        }
                        else if (msgType == "hideNativePopover")
                        {
                            HideNativePopup(false);
                        }
                        else if (msgType == "setOverlayCutouts")
                        {
                            // Deprecated: menus render in PopupOverlayForm so live WebView2 never needs SetWindowRgn cutouts
                        }
                        else if (msgType == "setOverlayHidden")
                        {
                            bool nextHidden = GetBool(root, "hidden", false);
                            _overlaySeq++;
                            int mySeq = _overlaySeq;
                            _overlayHidden = nextHidden;

                            if (nextHidden)
                            {
                                List<KeyValuePair<string, WebView2>> toSnap = new List<KeyValuePair<string, WebView2>>();
                                foreach (KeyValuePair<string, WebView2> kv in _tabViews)
                                {
                                    if (kv.Value.Visible && (kv.Key == _activeTabId || _visibleTabIds.Contains(kv.Key)))
                                    {
                                        string cachedSnap;
                                        if (_tabSnapshots.TryGetValue(kv.Key, out cachedSnap) && !string.IsNullOrEmpty(cachedSnap))
                                        {
                                            EmitToHost(new { type = "overlay-snapshot", tabId = kv.Key, dataUrl = cachedSnap });
                                        }
                                        toSnap.Add(kv);
                                    }
                                }
                                for (int i = 0; i < toSnap.Count; i++)
                                {
                                    if (mySeq != _overlaySeq || !_overlayHidden) break;
                                    await CaptureTabSnapshotAsync(toSnap[i].Key, toSnap[i].Value, true);
                                }
                                if (mySeq != _overlaySeq || !_overlayHidden) return;
                                await Task.Delay(20);
                                if (mySeq != _overlaySeq || !_overlayHidden) return;
                                foreach (KeyValuePair<string, WebView2> kv in _tabViews)
                                {
                                    kv.Value.Visible = false;
                                }
                            }
                            else
                            {
                                foreach (KeyValuePair<string, WebView2> kv in _tabViews)
                                {
                                    bool shouldShow = (kv.Key == _activeTabId || _visibleTabIds.Contains(kv.Key));
                                    kv.Value.Visible = shouldShow;
                                    Rectangle bRect;
                                    if (shouldShow && _tabBounds.TryGetValue(kv.Key, out bRect)) kv.Value.Bounds = bRect;
                                    if (shouldShow)
                                    {
                                        ResumeTabSoft(kv.Value);
                                        if (kv.Key == _activeTabId) kv.Value.BringToFront();
                                    }
                                }
                            }
                        }
                        else if (msgType == "hideWeb" || msgType == "hideContent")
                        {
                            if (tabId != null)
                            {
                                _visibleTabIds.Remove(tabId);
                                if (_activeTabId == tabId) _activeTabId = null;
                                WebView2 hideTv;
                                if (_tabViews.TryGetValue(tabId, out hideTv))
                                {
                                    hideTv.Visible = false;
                                    SuspendTabSoft(hideTv);
                                }
                            }
                            else
                            {
                                _visibleTabIds.Clear();
                                foreach (KeyValuePair<string, WebView2> kv in _tabViews)
                                {
                                    kv.Value.Visible = false;
                                    SuspendTabSoft(kv.Value);
                                }
                                if (_tabViews.Count == 0) _webView.Visible = false;
                            }
                        }
                        else if (msgType == "setBounds")
                        {
                            double xVal = GetDouble(root, "x", 0);
                            double yVal = GetDouble(root, "y", 0);
                            double wVal = GetDouble(root, "width", 0);
                            double hVal = GetDouble(root, "height", 0);
                            if (wVal > 0 && hVal > 0)
                            {
                                double dpr = GetDouble(root, "dpr", 0);
                                if (dpr <= 0) dpr = GetWindowScale();
                                int bx = _webView.Left + (int)Math.Round(xVal * dpr);
                                int by = _webView.Top + (int)Math.Round(yVal * dpr);
                                int bw = Math.Max(20, (int)Math.Round(wVal * dpr));
                                int bh = Math.Max(20, (int)Math.Round(hVal * dpr));
                                Rectangle rect = new Rectangle(bx, by, bw, bh);
                                if (tabId != null)
                                {
                                    bool asSplit = GetBool(root, "asSplit", false);
                                    _tabBounds[tabId] = rect;
                                    _visibleTabIds.Add(tabId);
                                    if (!asSplit && _activeTabId == null) _activeTabId = tabId;
                                    WebView2 tv = await GetOrCreateTabViewAsync(tabId, false);
                                    if (tv != null)
                                    {
                                        if (tv.Bounds != rect) tv.Bounds = rect;
                                        bool isVisibleNow = !_overlayHidden && (tabId == _activeTabId || _visibleTabIds.Contains(tabId));
                                        if (tv.Visible != isVisibleNow) tv.Visible = isVisibleNow;
                                        if (isVisibleNow)
                                        {
                                            ResumeTabSoft(tv);
                                            tv.BringToFront();
                                        }
                                    }
                                }
                                else
                                {
                                    if (_webView.Bounds != rect) _webView.Bounds = rect;
                                    if (!_webView.Visible) _webView.Visible = true;
                                }
                            }
                        }
                        else if (msgType == "setAdBlockEnabled")
                        {
                            _adBlockEnabled = GetBool(root, "enabled", true);
                            _chkAdBlock.Checked = _adBlockEnabled;
                            PushShieldSettingsToOpenTabs();
                        }
                        else if (msgType == "setShieldSettings")
                        {
                            _adBlockEnabled = GetBool(root, "enabled", true);
                            _blockAds = GetBool(root, "blockAds", true);
                            _blockPopups = GetBool(root, "blockPopups", true);
                            _blockTrackers = GetBool(root, "blockTrackers", true);
                            _cosmeticFilter = GetBool(root, "cosmeticFilter", true);
                            _shieldStrict = !GetStr(root, "level").Equals("standard", StringComparison.OrdinalIgnoreCase);
                            _shieldAllowlist.Clear();
                            object rawList;
                            if (root.TryGetValue("allowlist", out rawList) && rawList is System.Collections.ArrayList)
                            {
                                System.Collections.ArrayList al = (System.Collections.ArrayList)rawList;
                                for (int i = 0; i < al.Count && i < 64; i++)
                                {
                                    string item = Convert.ToString(al[i] ?? "").Trim().ToLowerInvariant();
                                    if (!string.IsNullOrEmpty(item)) _shieldAllowlist.Add(item);
                                }
                            }
                            _chkAdBlock.Checked = _adBlockEnabled;
                            PushShieldSettingsToOpenTabs();
                        }
                        else if (msgType == "setPreferredColorScheme")
                        {
                            string sch = GetStr(root, "scheme").Trim().ToLowerInvariant();
                            _preferredColorScheme = (sch == "light")
                                ? CoreWebView2PreferredColorScheme.Light
                                : CoreWebView2PreferredColorScheme.Dark;
                            PushThemeToOpenTabs();
                        }
                        else if (msgType == "setGameMode")
                        {
                            _gameModeEnabled = GetBool(root, "enabled", false);
                            string svc = GetStr(root, "serviceId").Trim();
                            if (!string.IsNullOrEmpty(svc)) _gameServiceId = svc;
                            string resVal = GetStr(root, "resolution").Trim();
                            if (!string.IsNullOrEmpty(resVal)) _gameResolution = resVal;
                            int fps = (int)Math.Round(GetDouble(root, "targetFps", 60));
                            _gameTargetFps = (fps == 30 || fps == 120) ? fps : 60;
                            _gameKeepBehind = GetBool(root, "keepBehind", true);
                            PushGameModeToOpenTabs();
                        }
                        else if (msgType == "saveFlags")
                        {
                            string nextFlags = GetStr(root, "flags").Trim();
                            if (!string.IsNullOrEmpty(nextFlags) && !string.IsNullOrEmpty(_flagsFilePath))
                                File.WriteAllText(_flagsFilePath, nextFlags);
                        }
                        else if (msgType == "show-windows-toast")
                        {
                            string toastTitle = GetStr(root, "title");
                            string toastBody = GetStr(root, "body");
                            ShowWindowsBalloon(toastTitle, toastBody);
                        }
                        else if (msgType == "openDownloadsFolder")
                        {
                            OpenDownloadsFolder();
                        }
                        else if (msgType == "openDownloadFile")
                        {
                            string dlId = GetStr(root, "downloadId");
                            NativeDownloadEntry d = FindDownload(dlId);
                            if (d != null && !string.IsNullOrEmpty(d.FullPath) && File.Exists(d.FullPath))
                            {
                                try { Process.Start(new ProcessStartInfo { FileName = d.FullPath, UseShellExecute = true }); } catch { }
                            }
                        }
                        else if (msgType == "showDownloadInFolder")
                        {
                            string dlId = GetStr(root, "downloadId");
                            NativeDownloadEntry d = FindDownload(dlId);
                            if (d != null && !string.IsNullOrEmpty(d.FullPath) && File.Exists(d.FullPath))
                            {
                                try { Process.Start(new ProcessStartInfo { FileName = "explorer.exe", Arguments = "/select,\\"" + d.FullPath + "\\"", UseShellExecute = true }); } catch { }
                            }
                            else OpenDownloadsFolder();
                        }
                        else if (msgType == "pauseDownload")
                        {
                            string dlId = GetStr(root, "downloadId");
                            NativeDownloadEntry d = FindDownload(dlId);
                            if (d != null && d.Operation != null && d.State == "in_progress")
                            {
                                try { d.Operation.Pause(); d.State = "paused"; d.CanResume = true; EmitDownloadEvent("download-progress", d); UpdateDownloadBadge(); } catch { }
                            }
                        }
                        else if (msgType == "resumeDownload")
                        {
                            string dlId = GetStr(root, "downloadId");
                            NativeDownloadEntry d = FindDownload(dlId);
                            if (d != null && d.Operation != null && (d.State == "paused" || d.CanResume))
                            {
                                try { d.Operation.Resume(); d.State = "in_progress"; EmitDownloadEvent("download-progress", d); UpdateDownloadBadge(); } catch { }
                            }
                        }
                        else if (msgType == "cancelDownload")
                        {
                            string dlId = GetStr(root, "downloadId");
                            NativeDownloadEntry d = FindDownload(dlId);
                            if (d != null && d.Operation != null && (d.State == "in_progress" || d.State == "paused"))
                            {
                                try { d.Operation.Cancel(); } catch { }
                            }
                        }
                        else if (msgType == "openDefaultAppsSettings")
                        {
                            try { Process.Start(new ProcessStartInfo { FileName = "ms-settings:defaultapps", UseShellExecute = true }); } catch { }
                        }
                        else if (msgType == "windowMinimize")
                        {
                            WindowState = FormWindowState.Minimized;
                        }
                        else if (msgType == "windowMaximize")
                        {
                            WindowState = (WindowState == FormWindowState.Maximized)
                                ? FormWindowState.Normal
                                : FormWindowState.Maximized;
                            bool isMaxNow = (WindowState == FormWindowState.Maximized);
                            _lastReportedMaximized = isMaxNow;
                            EmitToHost(new { type = "window-state", maximized = isMaxNow });
                        }
                        else if (msgType == "windowClose")
                        {
                            _isClosing = true;
                            Close();
                        }
                        else if (msgType == "windowDrag")
                        {
                            try
                            {
                                ReleaseCapture();
                                SendMessage(Handle, 0x00A1, new IntPtr(2), IntPtr.Zero);
                            }
                            catch { }
                        }
                        else if (msgType == "restartApp")
                        {
                            Application.Restart();
                            Environment.Exit(0);
                        }
                    }
                    catch { }
                };

                _topBar.Visible = false;
                _distDir = distDir;
                core.SetVirtualHostNameToFolderMapping(
                    "astravex.local",
                    distDir,
                    CoreWebView2HostResourceAccessKind.Allow
                );
                string hostEntryUrl = "https://astravex.local/index.html?standalone=1";
                if (_hasExplicitLaunchUrl && !string.IsNullOrWhiteSpace(_startUrl))
                {
                    hostEntryUrl += "&openUrl=" + Uri.EscapeDataString(_startUrl);
                }
                core.Navigate(hostEntryUrl);
                BeginInvoke((Action)(delegate { Task prewarmTask = EnsurePopupHostPrewarmedAsync(); }));
            }
            catch (WebView2RuntimeNotFoundException)
            {
                DialogResult choice = MessageBox.Show(
                    "محرك عرض Astravex المستقل غير مثبّت على هذا الجهاز بعد.\\nهل تريد تحميل المثبّت الرسمي الآن ليعمل Astravex كتطبيق مستقل بالكامل؟",
                    "Astravex Engine Setup",
                    MessageBoxButtons.YesNo,
                    MessageBoxIcon.Information
                );
                if (choice == DialogResult.Yes)
                {
                    try
                    {
                        Process.Start(new ProcessStartInfo
                        {
                            FileName = "https://go.microsoft.com/fwlink/p/?LinkId=2124701",
                            UseShellExecute = true
                        });
                    }
                    catch { }
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "تعذّر تهيئة محرك Astravex المستقل:\\n" + ex.Message,
                    "Astravex Engine Error",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        private static string FindBuiltUiFolder()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string[] candidates = new string[]
            {
                Path.Combine(baseDir, "dist"),
                Path.Combine(Directory.GetCurrentDirectory(), "dist"),
                Path.GetFullPath(Path.Combine(baseDir, "..", "dist")),
                Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "..", "dist"))
            };
            for (int i = 0; i < candidates.Length; i++)
            {
                if (File.Exists(Path.Combine(candidates[i], "index.html"))) return candidates[i];
            }
            return null;
        }

        private static string NormalizeUrlForCompare(string raw)
        {
            string s = (raw ?? "").Trim();
            if (string.IsNullOrEmpty(s)) return "";
            try
            {
                Uri u;
                if (Uri.TryCreate(s, UriKind.Absolute, out u))
                {
                    string h = (u.Host ?? "").ToLowerInvariant();
                    if (h.StartsWith("www.")) h = h.Substring(4);
                    string p = u.AbsolutePath == "/" ? "" : u.AbsolutePath.TrimEnd('/');
                    return h + p + u.Query;
                }
            }
            catch { }
            return s.ToLowerInvariant().TrimEnd('/');
        }

        private void NavigateNormalized(string raw, CoreWebView2 targetCore)
        {
            if (targetCore == null) return;
            string s = (raw ?? "").Trim();
            if (string.IsNullOrEmpty(s)) return;
            string target;
            if (s.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
                s.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            {
                target = s;
            }
            else if (s.Contains(".") && !s.Contains(" "))
            {
                target = "https://" + s;
            }
            else
            {
                target = "https://www.google.com/search?q=" + Uri.EscapeDataString(s);
            }
            targetCore.Navigate(target);
        }
    }
}
`;

/**
 * Generates a single all-in-one Windows batch installer (Astravex-Setup.bat) with CRLF endings.
 * - If run standalone (without extracted ZIP), automatically downloads the ready ZIP package with progress.
 * - Installs & compiles AstravexBrowser.exe (Full + Lite) using Windows' built-in C# compiler.
 * - Registers a real Windows Settings -> Apps -> Installed Apps entry pointing UninstallString to Uninstall-Astravex.bat.
 * - Lets the user pick Astravex (Full UI), Astravex Lite (Low RAM), or Uninstall.
 */
function getCompactEmbeddedIconBase64(): string {
  try {
    const raw = getBundledWindowsIcon();
    if (!raw || raw.length < 22) return '';
    const rsv = raw.readUInt16LE(0);
    const typ = raw.readUInt16LE(2);
    const count = raw.readUInt16LE(4);
    if (rsv !== 0 || typ !== 1 || count <= 0) return raw.toString('base64');

    interface IcoEntry {
      w: number;
      h: number;
      colors: number;
      reserved: number;
      planes: number;
      bpp: number;
      data: Buffer;
    }
    const entries: IcoEntry[] = [];
    for (let i = 0; i < count; i++) {
      const off = 6 + i * 16;
      if (off + 16 > raw.length) break;
      const wRaw = raw.readUInt8(off);
      const hRaw = raw.readUInt8(off + 1);
      const colors = raw.readUInt8(off + 2);
      const reserved = raw.readUInt8(off + 3);
      const planes = raw.readUInt16LE(off + 4);
      const bpp = raw.readUInt16LE(off + 6);
      const sz = raw.readUInt32LE(off + 8);
      const ioff = raw.readUInt32LE(off + 12);
      if (ioff + sz <= raw.length) {
        entries.push({
          w: wRaw === 0 ? 256 : wRaw,
          h: hRaw === 0 ? 256 : hRaw,
          colors,
          reserved,
          planes,
          bpp,
          data: raw.subarray(ioff, ioff + sz),
        });
      }
    }
    const keep = entries.filter((e) => e.w === 256 || e.w === 48 || e.w === 32 || e.w === 16);
    const chosen = keep.length > 0 ? keep : entries;
    const header = Buffer.alloc(6);
    header.writeUInt16LE(0, 0);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(chosen.length, 4);
    const dir = Buffer.alloc(16 * chosen.length);
    let offset = 6 + 16 * chosen.length;
    const chunks: Buffer[] = [header, dir];
    chosen.forEach((e, idx) => {
      const d = idx * 16;
      dir.writeUInt8(e.w === 256 ? 0 : e.w, d);
      dir.writeUInt8(e.h === 256 ? 0 : e.h, d + 1);
      dir.writeUInt8(e.colors, d + 2);
      dir.writeUInt8(e.reserved, d + 3);
      dir.writeUInt16LE(e.planes, d + 4);
      dir.writeUInt16LE(e.bpp, d + 6);
      dir.writeUInt32LE(e.data.length, d + 8);
      dir.writeUInt32LE(offset, d + 12);
      chunks.push(e.data);
      offset += e.data.length;
    });
    return Buffer.concat(chunks).toString('base64');
  } catch {
    return '';
  }
}

const RESTORE_FILE_ICONS_PS = `$ErrorActionPreference='SilentlyContinue'
$rk=[Microsoft.Win32.Registry]::CurrentUser
$n=0
function Clr($s){try{$k=$rk.OpenSubKey($s,[Microsoft.Win32.RegistryKeyPermissionCheck]::ReadWriteSubTree,[System.Security.AccessControl.RegistryRights]::ChangePermissions);if($k){$a=$k.GetAccessControl();$d=$false;foreach($r in @($a.GetAccessRules($true,$false,[System.Security.Principal.SecurityIdentifier]))){if($r.AccessControlType -eq [System.Security.AccessControl.AccessControlType]::Deny){[void]$a.RemoveAccessRuleSpecific($r);$d=$true}};if($d){$k.SetAccessControl($a)};$k.Close()}}catch{}}
$rx='^Astravex|AstravexBrowser\\.exe'
$fr=$rk.OpenSubKey('Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts',$true)
if($fr){foreach($e in @($fr.GetSubKeyNames())){if(!$e.StartsWith('.')){continue};$er='Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\'+$e;$ow=$rk.OpenSubKey($er+'\\OpenWithProgids',$true);if($ow){foreach($v in @($ow.GetValueNames())){if($v -match $rx){$ow.DeleteValue($v,$false);$n++}};$ow.Close()};foreach($u in @('UserChoice','UserChoiceLatest')){$ur=$er+'\\'+$u;$uk=$rk.OpenSubKey($ur,$false);if(!$uk){continue};$p=[string]$uk.GetValue('ProgId');if(!$p){$sp=$uk.OpenSubKey('ProgId',$false);if($sp){$p=[string]$sp.GetValue('');$sp.Close()}};$uk.Close();if($p -match $rx){Clr($ur+'\\ProgId');Clr $ur;$pe=$rk.OpenSubKey($er,$true);if($pe){$pe.DeleteSubKeyTree($u,$false);$pe.Close();$n++}}}};$fr.Close()}
$cr=$rk.OpenSubKey('Software\\Classes',$true)
if($cr){foreach($c in @($cr.GetSubKeyNames())){if(!$c.StartsWith('.')){continue};$ec=$cr.OpenSubKey($c,$true);if($ec){if(([string]$ec.GetValue('')) -match $rx){$ec.DeleteValue('',$false);$n++};$ec.Close()}};$cr.Close()}
try{Add-Type -Namespace Win32 -Name AxIconRestore -MemberDefinition '[System.Runtime.InteropServices.DllImport("shell32.dll")]public static extern void SHChangeNotify(int e,uint f,System.IntPtr a,System.IntPtr b);';[Win32.AxIconRestore]::SHChangeNotify(0x08000000,0,[IntPtr]::Zero,[IntPtr]::Zero)}catch{}
if($n -gt 0){Write-Host ("  [OK] Restored "+$n+" file icon/extension association(s) (.html / .svg / .webp / etc.).") -ForegroundColor Green}else{Write-Host "  [OK] No hijacked file icon associations found; Windows icons are clean." -ForegroundColor Cyan}
`;

const RESTORE_FILE_ICONS_PS_B64 = Buffer.from(RESTORE_FILE_ICONS_PS, 'utf16le').toString('base64');

/**
 * Generates the single all-in-one Windows batch installer (Astravex-Setup-v17.bat, v17.3 Standalone WebView2 Desktop Edition + Android APK Link) with CRLF endings.
 * - Compiles native Windows EXE (AstravexBrowser.exe via built-in csc.exe + AstravexZeroTools.cs + WebView2 + dist/ UI).
 * - Registers ONLY HTTP/HTTPS/ASTRAVEX URL protocols (never hijacks .html, .svg, .webp file icons) and restores any previously hijacked file icons.
 * - Safely upgrades older builds while keeping profile, bookmarks, customization settings, and backup EXE intact.
 * - Includes pre-compile self-heal guard for AstravexZeroTools.cs, a safe GPU/Shader Cache cleaner, and direct Android APK / Builder links.
 */
export function buildAstravexSetupBat(baseOrigin: string): string {
  const cleanOrigin = (baseOrigin || 'https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app').replace(/\/+$/, '');
  const zipUrl = `${cleanOrigin}/api/windows-ready-package`;
  const publicZipUrl = 'https://ais-pre-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app/api/windows-ready-package';
  const setupUrl = `${cleanOrigin}/api/windows-setup-bat-v17`;
  const apkUrl = `${cleanOrigin}/api/android-apk?auto=1`;
  const apkBuilderUrl = `${cleanOrigin}/api/android-apk-builder-bat`;
  const mobileInstallerUrl = `${cleanOrigin}/?standalone=1`;
  const iconUrl = `${cleanOrigin}/astravex.ico`;

  const script = `@echo off
setlocal
cd /d "%~dp0"
color 0B
title Astravex Browser v17.4 - Windows Setup [Native EXE Builder]

set "INSTALL_DIR=%LOCALAPPDATA%\\AstravexBrowser\\app"
set "PROFILE_DIR=%LOCALAPPDATA%\\AstravexBrowser\\WebView2Profile"
set "ZIP_URL=${zipUrl}"
set "PUBLIC_ZIP_URL=${publicZipUrl}"
set "SETUP_URL=${setupUrl}"
set "APK_URL=${apkUrl}"
set "APK_BUILDER_URL=${apkBuilderUrl}"
set "MOBILE_INSTALLER_URL=${mobileInstallerUrl}"
set "ICON_URL=${iconUrl}"
set "UNINSTALL_BAT=%INSTALL_DIR%\\Uninstall-Astravex.bat"
set "EXE_PATH=%INSTALL_DIR%\\AstravexBrowser.exe"
set "BACKUP_EXE=%INSTALL_DIR%\\AstravexBrowser.backup.exe"
set "NEW_EXE=%INSTALL_DIR%\\AstravexBrowser.new.exe"
set "ICON_PATH=%INSTALL_DIR%\\astravex.ico"
set "STAMP=%INSTALL_DIR%\\astravex_build_v17r12.stamp"
set "OLD_STAMP_13=%INSTALL_DIR%\\astravex_build_v13r5.stamp"
set "OLD_STAMP_14=%INSTALL_DIR%\\astravex_build_v14r0.stamp"
set "OLD_STAMP_15=%INSTALL_DIR%\\astravex_build_v15r0.stamp"
set "OLD_STAMP_16=%INSTALL_DIR%\\astravex_build_v16r0.stamp"
set "OLD_STAMP_17_2=%INSTALL_DIR%\\astravex_build_v17r2.stamp"
set "OLD_STAMP_17_3=%INSTALL_DIR%\\astravex_build_v17r3.stamp"
set "OLD_STAMP_17_4=%INSTALL_DIR%\\astravex_build_v17r4.stamp"
set "OLD_STAMP_17_5=%INSTALL_DIR%\\astravex_build_v17r5.stamp"
set "OLD_STAMP_17_6=%INSTALL_DIR%\\astravex_build_v17r6.stamp"
set "OLD_STAMP_17_7=%INSTALL_DIR%\\astravex_build_v17r7.stamp"
set "OLD_STAMP_17_8=%INSTALL_DIR%\\astravex_build_v17r8.stamp"
set "OLD_STAMP_17_9=%INSTALL_DIR%\\astravex_build_v17r9.stamp"
set "OLD_STAMP_17_10=%INSTALL_DIR%\\astravex_build_v17r10.stamp"
set "OLD_STAMP_17_11=%INSTALL_DIR%\\astravex_build_v17r11.stamp"
set "BUILD_LOG=%TEMP%\\astravex_build_v17.log"
set "FETCH_PS1=%TEMP%\\astravex_fetch_zip_v17.ps1"
set "_AX_FORCE_UPDATE=0"

powershell -NoProfile -ExecutionPolicy Bypass -Command "Write-Host '  +----------------------------------------------------------------------+' -ForegroundColor Cyan; Write-Host '  |   ASTRAVEX BROWSER v17.4 - Standalone WebView2 Desktop Edition   |' -ForegroundColor White; Write-Host '  |   Native EXE * Fast WebView2 Engine * Mobile Installer Included  |' -ForegroundColor DarkCyan; Write-Host '  +----------------------------------------------------------------------+' -ForegroundColor Cyan" 2>nul || (
echo ============================================================================
echo   Astravex Browser v17.4 - Standalone WebView2 Desktop Edition
echo   Native EXE - Fast WebView2 Engine - Mobile Installer Included
echo ============================================================================
)
echo.

if /i "%~1"=="--uninstall" (
    if exist "%UNINSTALL_BAT%" (
        call "%UNINSTALL_BAT%"
        exit /b 0
    )
    goto :FORCE_UNINSTALL
)

if /i "%~1"=="--restore-icons" (
    call :RUN_RESTORE_FILE_ICONS
    pause
    exit /b 0
)

if /i "%~1"=="--clear-gpu-cache" (
    call :RUN_CLEAR_GPU_CACHE
    pause
    exit /b 0
)

if /i "%~1"=="--android-apk" (
    call :OPEN_ANDROID_APK
    pause
    exit /b 0
)

:: Force fresh rebuild from updated INSTALL_DIR when invoked by Update
if /i "%~1"=="--auto-update" (
    echo [UPDATE] Safely updating Astravex to v17.4 while keeping your profile and backup...
    echo.
    del /f /q "%STAMP%" >nul 2>&1
    del /f /q "%OLD_STAMP_13%" >nul 2>&1
    del /f /q "%OLD_STAMP_14%" >nul 2>&1
    del /f /q "%OLD_STAMP_15%" >nul 2>&1
    del /f /q "%OLD_STAMP_16%" >nul 2>&1
    del /f /q "%OLD_STAMP_17_2%" >nul 2>&1
    del /f /q "%OLD_STAMP_17_3%" >nul 2>&1
    del /f /q "%OLD_STAMP_17_4%" >nul 2>&1
    del /f /q "%OLD_STAMP_17_5%" >nul 2>&1
    del /f /q "%OLD_STAMP_17_6%" >nul 2>&1
    del /f /q "%OLD_STAMP_17_7%" >nul 2>&1
    del /f /q "%OLD_STAMP_17_8%" >nul 2>&1
    del /f /q "%OLD_STAMP_17_9%" >nul 2>&1
    del /f /q "%OLD_STAMP_17_10%" >nul 2>&1
    del /f /q "%OLD_STAMP_17_11%" >nul 2>&1
    goto :CHECK_FILES_AND_BUILD
)

:: Detect upgrade from older build
if exist "%OLD_STAMP_13%" if not exist "%STAMP%" (
    echo [UPGRADE] Older Astravex v13.5 build detected.
    echo           Upgrading safely to v17.4...
    echo           Your bookmarks, history, settings and backup EXE are preserved.
    echo.
    call :RUN_CLEAR_GPU_CACHE
    goto :CHECK_FILES_AND_BUILD
)
if exist "%OLD_STAMP_14%" if not exist "%STAMP%" (
    echo [UPGRADE] Older Astravex v14.0 build detected.
    echo           Upgrading safely to v17.4...
    echo           Your bookmarks, history, settings and backup EXE are preserved.
    echo.
    call :RUN_CLEAR_GPU_CACHE
    goto :CHECK_FILES_AND_BUILD
)
if exist "%OLD_STAMP_15%" if not exist "%STAMP%" (
    echo [UPGRADE] Older Astravex v15.0 build detected.
    echo           Upgrading safely to v17.4...
    echo           Your bookmarks, history, settings and backup EXE are preserved.
    echo.
    call :RUN_CLEAR_GPU_CACHE
    goto :CHECK_FILES_AND_BUILD
)
if exist "%OLD_STAMP_16%" if not exist "%STAMP%" (
    echo [UPGRADE] Older Astravex v16.0 build detected.
    echo           Upgrading safely to v17.4...
    echo           Your bookmarks, history, settings and backup EXE are preserved.
    echo.
    call :RUN_CLEAR_GPU_CACHE
    goto :CHECK_FILES_AND_BUILD
)
if exist "%OLD_STAMP_17_2%" if not exist "%STAMP%" (
    echo [UPGRADE] Upgrading Astravex to v17.4 ^(Standalone WebView2 Desktop Edition^)...
    echo.
    goto :CHECK_FILES_AND_BUILD
)
if exist "%OLD_STAMP_17_3%" if not exist "%STAMP%" (
    echo [UPGRADE] Upgrading Astravex to v17.4 ^(Standalone WebView2 Desktop Edition^)...
    echo.
    goto :CHECK_FILES_AND_BUILD
)
if exist "%OLD_STAMP_17_9%" if not exist "%STAMP%" (
    echo [UPGRADE] Upgrading Astravex from v17r9 to v17.4 ^(Latest Browser Build^)...
    echo.
    goto :CHECK_FILES_AND_BUILD
)
if exist "%OLD_STAMP_17_10%" if not exist "%STAMP%" (
    echo [UPGRADE] Upgrading Astravex from v17r10 to v17.4 ^(Latest Browser + Mobile Installer^)...
    echo.
    goto :CHECK_FILES_AND_BUILD
)
if exist "%OLD_STAMP_17_11%" if not exist "%STAMP%" (
    echo [UPGRADE] Upgrading Astravex from v17r11 to v17.4 ^(Latest Browser + Mobile Installer^)...
    echo.
    goto :CHECK_FILES_AND_BUILD
)

:: Verify ALL critical files exist (not just EXE!) before jumping to menu
set "_AX_HEALTHY=1"
if not exist "%EXE_PATH%" set "_AX_HEALTHY=0"
if not exist "%STAMP%" set "_AX_HEALTHY=0"
if not exist "%INSTALL_DIR%\\Microsoft.Web.WebView2.Core.dll" set "_AX_HEALTHY=0"
if not exist "%INSTALL_DIR%\\Microsoft.Web.WebView2.WinForms.dll" set "_AX_HEALTHY=0"
if not exist "%INSTALL_DIR%\\WebView2Loader.dll" set "_AX_HEALTHY=0"
if not exist "%INSTALL_DIR%\\dist\\index.html" set "_AX_HEALTHY=0"

if "%_AX_HEALTHY%"=="1" (
    goto :CHOOSE_MODE
)

:: Self-heal: if EXE vanished while STAMP exists, report if Defender quarantined it, restore backup or rebuild
if not exist "%EXE_PATH%" if exist "%STAMP%" (
    echo [RECOVERY] AstravexBrowser.exe was missing from:
    echo            "%EXE_PATH%"
    powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $t = Get-MpThreatDetection -ErrorAction SilentlyContinue | Where-Object { ($_.Resources -join ' ') -match 'Astravex' } | Select-Object -First 1; if ($t) { Write-Host '[!] Windows Security flagged/quarantined AstravexBrowser.exe (unsigned local build).' -ForegroundColor Yellow; Write-Host '    If it vanishes again: Open Windows Security -> Protection history -> Restore/Allow.' -ForegroundColor Yellow } } catch {}" 2>nul
    if exist "%BACKUP_EXE%" if exist "%INSTALL_DIR%\\Microsoft.Web.WebView2.Core.dll" if exist "%INSTALL_DIR%\\WebView2Loader.dll" (
        echo [RECOVERY] Restoring AstravexBrowser.exe from safe local backup...
        copy /y "%BACKUP_EXE%" "%EXE_PATH%" >nul 2>&1
        if exist "%EXE_PATH%" goto :VERIFY_SHORTCUTS_AND_MENU
    )
    echo [RECOVERY] Rebuilding AstravexBrowser.exe cleanly from local files...
)

:CHECK_FILES_AND_BUILD
:: 1. Ensure AstravexZeroTools.cs, ALL WebView2 DLLs, and dist UI are ready in INSTALL_DIR
taskkill /f /im AstravexBrowser.exe >nul 2>&1
timeout /t 1 /nobreak >nul
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"

set "_AX_LOCAL_COMPLETE=0"
if exist "%~dp0AstravexZeroTools.cs" if exist "%~dp0Microsoft.Web.WebView2.Core.dll" if exist "%~dp0Microsoft.Web.WebView2.WinForms.dll" if exist "%~dp0WebView2Loader.dll" if exist "%~dp0dist\\index.html" (
    set "_AX_LOCAL_COMPLETE=1"
)

set "_AX_INSTALL_COMPLETE=0"
if exist "%INSTALL_DIR%\\AstravexZeroTools.cs" if exist "%INSTALL_DIR%\\Microsoft.Web.WebView2.Core.dll" if exist "%INSTALL_DIR%\\Microsoft.Web.WebView2.WinForms.dll" if exist "%INSTALL_DIR%\\WebView2Loader.dll" if exist "%INSTALL_DIR%\\dist\\index.html" (
    set "_AX_INSTALL_COMPLETE=1"
)

if "%_AX_LOCAL_COMPLETE%"=="1" (
    echo [1/5] [##--------] 20%%  Copying verified Astravex v17.4 files safely...
    if /i not "%~dp0"=="%INSTALL_DIR%\\" (
        xcopy /E /I /Y /Q "%~dp0*" "%INSTALL_DIR%\\" >nul
        if exist "%~f0" copy /y "%~f0" "%INSTALL_DIR%\\Astravex-Setup.bat" >nul 2>&1
    )
) else (
    echo [1/5] [##--------] 20%%  Downloading latest Astravex v17.4 package ^(ignoring old cached ZIPs^)...
    set "_AX_FORCE_UPDATE=1"
    call :FETCH_AND_EXTRACT_ZIP
    set "_AX_FORCE_UPDATE=0"
    if errorlevel 1 (
        if "%_AX_INSTALL_COMPLETE%"=="1" (
            echo [!] Online fetch unavailable; rebuilding safely from existing local files...
        ) else (
            if exist "%BACKUP_EXE%" if not exist "%EXE_PATH%" copy /y "%BACKUP_EXE%" "%EXE_PATH%" >nul 2>&1
            echo.
            echo [!] Could not locate Astravex-Windows-WebView2-Ready.zip yet.
            echo     Existing files and profile data were NOT deleted.
            echo     Please finish downloading the ZIP in your browser, extract it,
            echo     and double-click Astravex-Setup.bat inside the extracted folder.
            echo.
            pause
            exit /b 1
        )
    )
)

:PREPARE_ICON_AND_BUILD
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"
:: Unblock all files in INSTALL_DIR (removes Zone.Identifier Mark-of-the-Web so SmartScreen/Defender does not quarantine them)
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-ChildItem -LiteralPath $env:INSTALL_DIR -Recurse -ErrorAction SilentlyContinue | Unblock-File -ErrorAction SilentlyContinue" >nul 2>&1

:: Fetch icon cleanly only if not already bundled by ZIP extraction
if not exist "%ICON_PATH%" (
    echo       Downloading official Astravex icon...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri $env:ICON_URL -OutFile $env:ICON_PATH -UseBasicParsing -TimeoutSec 15 } catch {}" >nul 2>&1
)

if not exist "%PROFILE_DIR%" mkdir "%PROFILE_DIR%"
if exist "%PROFILE_DIR%\\engine_flags.txt" del /f /q "%PROFILE_DIR%\\engine_flags.txt" >nul 2>&1
if exist "%PROFILE_DIR%\\EBWebView\\Default\\Service Worker" rmdir /s /q "%PROFILE_DIR%\\EBWebView\\Default\\Service Worker" >nul 2>&1
if exist "%PROFILE_DIR%\\EBWebView\\Default\\Cache" rmdir /s /q "%PROFILE_DIR%\\EBWebView\\Default\\Cache" >nul 2>&1

:: 2. Ensure Astravex Rendering Runtime (silent one-time setup)
echo [2/5] [####------] 40%%  Checking Astravex Rendering Engine...
set "WV2_FOUND=0"
reg query "HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" /v pv >nul 2>&1 && set "WV2_FOUND=1"
reg query "HKLM\\SOFTWARE\\Microsoft\\EdgeUpdate\\Clients\\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" /v pv >nul 2>&1 && set "WV2_FOUND=1"
reg query "HKCU\\Software\\Microsoft\\EdgeUpdate\\Clients\\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" /v pv >nul 2>&1 && set "WV2_FOUND=1"

if "%WV2_FOUND%"=="0" (
    echo       Installing Astravex Rendering Engine ^(one-time setup, max 60s^)...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; $inst = Join-Path $env:TEMP 'AstravexRuntimeSetup.exe'; Invoke-WebRequest -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $inst -UseBasicParsing -TimeoutSec 25; $p = Start-Process -FilePath $inst -ArgumentList '/silent /install' -PassThru; if ($p) { [void]$p.WaitForExit(60000) } } catch {}"
)

:: 3. Verify all dependencies, self-heal any legacy CS1009 regex escapes, backup working EXE, and compile AstravexBrowser.exe atomically
echo [3/5] [######----] 60%%  Building AstravexBrowser.exe v17.4 safely ^(with local backup^)...
set "CSC=%WINDIR%\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe"

if exist "%EXE_PATH%" (
    for %%A in ("%EXE_PATH%") do if %%~zA GTR 10240 copy /y "%EXE_PATH%" "%BACKUP_EXE%" >nul 2>&1
)

if not exist "%CSC%" (
    echo [!] Built-in Windows .NET Framework 4.x compiler ^(csc.exe^) was not found.
    pause
    exit /b 1
)

if not exist "%INSTALL_DIR%\\AstravexZeroTools.cs" goto :MISSING_SOURCE_ERR
if not exist "%INSTALL_DIR%\\Microsoft.Web.WebView2.Core.dll" goto :MISSING_SOURCE_ERR
if not exist "%INSTALL_DIR%\\Microsoft.Web.WebView2.WinForms.dll" goto :MISSING_SOURCE_ERR
if not exist "%INSTALL_DIR%\\WebView2Loader.dll" goto :MISSING_SOURCE_ERR

:: Safety net: patch legacy single-escaped regex dots if an older cached AstravexZeroTools.cs is present
powershell -NoProfile -ExecutionPolicy Bypass -Command "$cs = Join-Path $env:INSTALL_DIR 'AstravexZeroTools.cs'; if (Test-Path $cs) { $raw = [IO.File]::ReadAllText($cs); $fixed = $raw; $bs = [string][char]92; foreach ($dom in @('accounts.google','tiktok.com','appleid.apple','facebook.com','discord.com','login.microsoftonline','youtube.com','youtu.be')) { $parts = $dom.Split('.'); $old = $parts[0] + $bs + '.' + $parts[1]; $new = $parts[0] + $bs + $bs + '.' + $parts[1]; if ($fixed.Contains($old) -and -not $fixed.Contains($new)) { $fixed = $fixed.Replace($old, $new) } }; if ($fixed -ne $raw) { [IO.File]::WriteAllText($cs, $fixed, (New-Object System.Text.UTF8Encoding($false))) } }" >nul 2>&1

del /f /q "%NEW_EXE%" >nul 2>&1
del /f /q "%BUILD_LOG%" >nul 2>&1
if exist "%ICON_PATH%" (
    "%CSC%" /nologo /target:winexe /platform:x64 /optimize+ /win32icon:"%ICON_PATH%" /out:"%NEW_EXE%" /r:System.dll /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll /r:"%INSTALL_DIR%\\Microsoft.Web.WebView2.Core.dll" /r:"%INSTALL_DIR%\\Microsoft.Web.WebView2.WinForms.dll" "%INSTALL_DIR%\\AstravexZeroTools.cs" >"%BUILD_LOG%" 2>&1
)
if not exist "%NEW_EXE%" (
    echo       Retrying build without embedded icon resource...
    "%CSC%" /nologo /target:winexe /platform:x64 /optimize+ /out:"%NEW_EXE%" /r:System.dll /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll /r:"%INSTALL_DIR%\\Microsoft.Web.WebView2.Core.dll" /r:"%INSTALL_DIR%\\Microsoft.Web.WebView2.WinForms.dll" "%INSTALL_DIR%\\AstravexZeroTools.cs" >"%BUILD_LOG%" 2>&1
)
set "_NEW_EXE_OK=0"
if exist "%NEW_EXE%" (
    for %%A in ("%NEW_EXE%") do if %%~zA GTR 10240 set "_NEW_EXE_OK=1"
)
if "%_NEW_EXE_OK%"=="1" (
    taskkill /f /im AstravexBrowser.exe >nul 2>&1
    timeout /t 1 /nobreak >nul
    move /y "%NEW_EXE%" "%EXE_PATH%" >nul 2>&1
    if not exist "%EXE_PATH%" copy /y "%NEW_EXE%" "%EXE_PATH%" >nul 2>&1
    if exist "%EXE_PATH%" (
        for %%A in ("%EXE_PATH%") do if %%~zA GTR 10240 del /f /q "%NEW_EXE%" >nul 2>&1
    )
) else if exist "%BUILD_LOG%" (
    echo.
    echo [!] Compiler log:
    type "%BUILD_LOG%"
)
if not exist "%EXE_PATH%" if exist "%BACKUP_EXE%" (
    echo [RECOVERY] New build swap did not complete; restoring working backup EXE...
    copy /y "%BACKUP_EXE%" "%EXE_PATH%" >nul 2>&1
)
set "_FINAL_EXE_OK=0"
if exist "%EXE_PATH%" (
    for %%A in ("%EXE_PATH%") do if %%~zA GTR 10240 set "_FINAL_EXE_OK=1"
)
if "%_FINAL_EXE_OK%"=="0" (
    echo.
    echo [!] Could not produce AstravexBrowser.exe at:
    echo     "%EXE_PATH%"
    if exist "%BUILD_LOG%" type "%BUILD_LOG%"
    echo     If Windows Security removed the file, open Windows Security -^>
    echo     Protection history and allow/restore AstravexBrowser.exe.
    pause
    exit /b 1
)

:: Refresh backup copy and unblock compiled EXE
copy /y "%EXE_PATH%" "%BACKUP_EXE%" >nul 2>&1
powershell -NoProfile -ExecutionPolicy Bypass -Command "Unblock-File -LiteralPath $env:EXE_PATH -ErrorAction SilentlyContinue; Unblock-File -LiteralPath $env:BACKUP_EXE -ErrorAction SilentlyContinue" >nul 2>&1
del /f /q "%OLD_STAMP_13%" >nul 2>&1
del /f /q "%OLD_STAMP_14%" >nul 2>&1
del /f /q "%OLD_STAMP_15%" >nul 2>&1
del /f /q "%OLD_STAMP_16%" >nul 2>&1
del /f /q "%OLD_STAMP_17_2%" >nul 2>&1
del /f /q "%OLD_STAMP_17_3%" >nul 2>&1
del /f /q "%OLD_STAMP_17_4%" >nul 2>&1
del /f /q "%OLD_STAMP_17_5%" >nul 2>&1
del /f /q "%OLD_STAMP_17_6%" >nul 2>&1
del /f /q "%OLD_STAMP_17_7%" >nul 2>&1
del /f /q "%OLD_STAMP_17_8%" >nul 2>&1
del /f /q "%OLD_STAMP_17_9%" >nul 2>&1
del /f /q "%OLD_STAMP_17_10%" >nul 2>&1
del /f /q "%OLD_STAMP_17_11%" >nul 2>&1
echo v17r12>"%STAMP%"
goto :AFTER_BUILD_OK

:MISSING_SOURCE_ERR
echo [!] Required Astravex Engine libraries or AstravexZeroTools.cs are missing in "%INSTALL_DIR%".
echo     Restoring backup EXE if available and re-running download check...
if exist "%BACKUP_EXE%" if not exist "%EXE_PATH%" copy /y "%BACKUP_EXE%" "%EXE_PATH%" >nul 2>&1
pause
exit /b 1

:AFTER_BUILD_OK
:: 4. Register AstravexBrowser.exe in Windows Settings (Apps, Uninstall & Web Links HTTP/HTTPS ONLY - never overwrite file icons!)
echo [4/5] [########--] 80%%  Registering Astravex v17.4 (HTTP/HTTPS links only, keeping file icons)...
> "%UNINSTALL_BAT%" echo @echo off
>> "%UNINSTALL_BAT%" echo setlocal
>> "%UNINSTALL_BAT%" echo title Uninstall Astravex Browser
>> "%UNINSTALL_BAT%" echo echo Removing Astravex Browser from your PC...
>> "%UNINSTALL_BAT%" echo taskkill /f /im AstravexBrowser.exe ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexBrowser" /f ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\AstravexBrowser.exe" /f ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo reg delete "HKCU\\Software\\Classes\\astravex" /f ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo reg delete "HKCU\\Software\\Classes\\AstravexURL" /f ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo reg delete "HKCU\\Software\\Classes\\AstravexHTML" /f ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo reg delete "HKCU\\Software\\Classes\\AstravexBrowserHTML" /f ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo reg delete "HKCU\\Software\\Classes\\Applications\\AstravexBrowser.exe" /f ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo reg delete "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser" /f ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo reg delete "HKCU\\Software\\RegisteredApplications" /v "AstravexBrowser" /f ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo powershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${RESTORE_FILE_ICONS_PS_B64} ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo ie4uinit.exe -ClearIconCache ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo ie4uinit.exe -show ^>nul 2^>^&1
>> "%UNINSTALL_BAT%" echo powershell -NoProfile -ExecutionPolicy Bypass -Command "$d=[Environment]::GetFolderPath('Desktop'); Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $d 'Astravex Browser.lnk'),(Join-Path $d 'Astravex Lite.lnk'); $m=Join-Path ([Environment]::GetFolderPath('Programs')) 'Astravex Browser'; if(Test-Path $m){Remove-Item -Recurse -Force $m}"
>> "%UNINSTALL_BAT%" echo set "INST=%%LOCALAPPDATA%%\\AstravexBrowser\\app"
>> "%UNINSTALL_BAT%" echo cd /d "%%TEMP%%"
>> "%UNINSTALL_BAT%" echo echo [OK] Astravex Browser uninstalled and file icons restored.
>> "%UNINSTALL_BAT%" echo pause
>> "%UNINSTALL_BAT%" echo if exist "%%INST%%" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep 1; Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $env:INST"

reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexBrowser" /v "DisplayName" /t REG_SZ /d "Astravex Browser" /f >nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexBrowser" /v "DisplayVersion" /t REG_SZ /d "17.4.0" /f >nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexBrowser" /v "Publisher" /t REG_SZ /d "Astravex" /f >nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexBrowser" /v "InstallLocation" /t REG_SZ /d "%INSTALL_DIR%" /f >nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexBrowser" /v "DisplayIcon" /t REG_SZ /d "%EXE_PATH%,0" /f >nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexBrowser" /v "UninstallString" /t REG_SZ /d "cmd.exe /c \\"%UNINSTALL_BAT%\\"" /f >nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexBrowser" /v "QuietUninstallString" /t REG_SZ /d "cmd.exe /c \\"%UNINSTALL_BAT%\\"" /f >nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexBrowser" /v "NoModify" /t REG_DWORD /d 1 /f >nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexBrowser" /v "NoRepair" /t REG_DWORD /d 1 /f >nul

reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\AstravexBrowser.exe" /ve /t REG_SZ /d "%EXE_PATH%" /f >nul
reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\AstravexBrowser.exe" /v "Path" /t REG_SZ /d "%INSTALL_DIR%" /f >nul
reg add "HKCU\\Software\\Classes\\astravex" /ve /t REG_SZ /d "URL:Astravex Browser Protocol" /f >nul
reg add "HKCU\\Software\\Classes\\astravex" /v "URL Protocol" /t REG_SZ /d "" /f >nul
reg add "HKCU\\Software\\Classes\\astravex\\DefaultIcon" /ve /t REG_SZ /d "%EXE_PATH%,0" /f >nul
reg add "HKCU\\Software\\Classes\\astravex\\shell\\open\\command" /ve /t REG_SZ /d "\\"%EXE_PATH%\\" \\"%%1\\"" /f >nul

reg add "HKCU\\Software\\Classes\\AstravexURL" /ve /t REG_SZ /d "Astravex Web Link" /f >nul
reg add "HKCU\\Software\\Classes\\AstravexURL" /v "FriendlyTypeName" /t REG_SZ /d "Astravex Web Link" /f >nul
reg add "HKCU\\Software\\Classes\\AstravexURL\\Application" /v "ApplicationName" /t REG_SZ /d "Astravex Browser" /f >nul
reg add "HKCU\\Software\\Classes\\AstravexURL\\Application" /v "ApplicationDescription" /t REG_SZ /d "Astravex Browser - Standalone Native Desktop Browser" /f >nul
reg add "HKCU\\Software\\Classes\\AstravexURL\\Application" /v "ApplicationIcon" /t REG_SZ /d "%EXE_PATH%,0" /f >nul
reg add "HKCU\\Software\\Classes\\AstravexURL\\Application" /v "AppUserModelID" /t REG_SZ /d "Astravex.Browser.Desktop" /f >nul
reg add "HKCU\\Software\\Classes\\AstravexURL\\shell\\open\\command" /ve /t REG_SZ /d "\\"%EXE_PATH%\\" \\"%%1\\"" /f >nul

:: Clean up legacy file-hijacking ProgIds and file-type associations (.html/.htm/.shtml/.svg/.webp)
reg delete "HKCU\\Software\\Classes\\AstravexBrowserHTML" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\AstravexHTML\\DefaultIcon" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\AstravexHTML\\Application" /f >nul 2>&1
reg add "HKCU\\Software\\Classes\\AstravexHTML\\shell\\open\\command" /ve /t REG_SZ /d "\\"%EXE_PATH%\\" \\"%%1\\"" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\Applications\\AstravexBrowser.exe\\SupportedTypes" /f >nul 2>&1
reg delete "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities\\FileAssociations" /f >nul 2>&1

reg add "HKCU\\Software\\Classes\\Applications\\AstravexBrowser.exe" /v "FriendlyAppName" /t REG_SZ /d "Astravex Browser" /f >nul
reg add "HKCU\\Software\\Classes\\Applications\\AstravexBrowser.exe\\DefaultIcon" /ve /t REG_SZ /d "%EXE_PATH%,0" /f >nul
reg add "HKCU\\Software\\Classes\\Applications\\AstravexBrowser.exe\\shell\\open\\command" /ve /t REG_SZ /d "\\"%EXE_PATH%\\" \\"%%1\\"" /f >nul

reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser" /ve /t REG_SZ /d "Astravex Browser" /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\DefaultIcon" /ve /t REG_SZ /d "%EXE_PATH%,0" /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\shell\\open\\command" /ve /t REG_SZ /d "\\"%EXE_PATH%\\"" /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\InstallInfo" /v "ReinstallCommand" /t REG_SZ /d "\\"%EXE_PATH%\\"" /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\InstallInfo" /v "HideIconsCommand" /t REG_SZ /d "cmd.exe /c exit 0" /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\InstallInfo" /v "ShowIconsCommand" /t REG_SZ /d "cmd.exe /c exit 0" /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\InstallInfo" /v "IconsVisible" /t REG_DWORD /d 1 /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities" /v "ApplicationName" /t REG_SZ /d "Astravex Browser" /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities" /v "ApplicationDescription" /t REG_SZ /d "Astravex Browser - Standalone Native Desktop Browser" /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities" /v "ApplicationIcon" /t REG_SZ /d "%EXE_PATH%,0" /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities\\Startmenu" /v "StartMenuInternet" /t REG_SZ /d "AstravexBrowser" /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities\\URLAssociations" /v "http" /t REG_SZ /d "AstravexURL" /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities\\URLAssociations" /v "https" /t REG_SZ /d "AstravexURL" /f >nul
reg add "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities\\URLAssociations" /v "astravex" /t REG_SZ /d "astravex" /f >nul
reg add "HKCU\\Software\\RegisteredApplications" /v "AstravexBrowser" /t REG_SZ /d "Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities" /f >nul

:: Automatically restore .html / .svg / .webp / other file icons if a previous version hijacked them
call :RUN_RESTORE_FILE_ICONS

:VERIFY_SHORTCUTS_AND_MENU
:: 5. Create Desktop & Start Menu shortcuts pointing to verified AstravexBrowser.exe with official icon
echo [5/5] [##########] 100%% Creating Desktop and Start Menu shortcuts with icon...
if not exist "%EXE_PATH%" (
    echo [!] AstravexBrowser.exe missing, attempting backup restore...
    if exist "%BACKUP_EXE%" copy /y "%BACKUP_EXE%" "%EXE_PATH%" >nul 2>&1
)
if not exist "%EXE_PATH%" (
    echo [!] AstravexBrowser.exe missing, skipping broken shortcut creation.
    pause
    exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $desk = [Environment]::GetFolderPath('Desktop'); $menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Astravex Browser'; if (-not (Test-Path $menu)) { New-Item -ItemType Directory -Path $menu | Out-Null }; $exe = $env:EXE_PATH; $ico = $env:ICON_PATH; $icoLoc = if (Test-Path $ico) { $ico + ',0' } else { $exe + ',0' }; foreach ($pair in @(@('Astravex Browser.lnk', ''), @('Astravex Lite.lnk', '--lite'))) { foreach ($dir in @($desk, $menu)) { $p = Join-Path $dir $pair[0]; if (Test-Path $p) { Remove-Item -Force $p -ErrorAction SilentlyContinue }; $lnk = $ws.CreateShortcut($p); $lnk.TargetPath = $exe; $lnk.Arguments = $pair[1]; $lnk.WorkingDirectory = $env:INSTALL_DIR; $lnk.IconLocation = $icoLoc; $lnk.Description = 'Astravex Browser v17.4'; $lnk.Save() } }; try { $q = [char]34; $def = '[System.Runtime.InteropServices.DllImport(' + $q + 'shell32.dll' + $q + ')] public static extern void SHChangeNotify(int wEventId, uint uFlags, System.IntPtr dwItem1, System.IntPtr dwItem2);'; Add-Type -Namespace Win32 -Name ShellNotify -MemberDefinition $def; [Win32.ShellNotify]::SHChangeNotify(0x08000000, 0, [System.IntPtr]::Zero, [System.IntPtr]::Zero) } catch {}"
ie4uinit.exe -ClearIconCache >nul 2>&1
ie4uinit.exe -show >nul 2>&1

echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "Write-Host '  [OK] AstravexBrowser.exe [v17.4 Standalone Desktop] + backup are ready!' -ForegroundColor Green" 2>nul || echo [OK] AstravexBrowser.exe v17.4 is verified and ready!

:CHOOSE_MODE
echo.
echo ============================================================================
echo   Astravex Browser Manager (v17.4) - Choose an option:
echo     [1] Launch Astravex            (v17.4 Standalone Desktop Browser)
echo     [2] Launch Astravex Lite       (Ultra-Low RAM Native EXE)
echo     [3] Update to Latest           (Safe atomic update + keep backup)
echo     [4] Reinstall / Repair         (Restore missing DLLs or rebuild EXE)
echo     [5] Set as Default Browser     (Open Windows Default Apps)
echo     [6] Clear GPU / Shader Cache   (Fix PC lag - keeps bookmarks ^& data)
echo     [7] Verify Integrity Report    (Check all required EXE/DLL/UI files)
echo     [8] Uninstall Astravex         (Remove app, shortcuts and registry)
echo     [9] Restore System File Icons  (Fix .html / .svg / .webp icons now)
echo     [10] Android APK / Builder     (Open APK link ^& download APK Builder)
echo     [11] Mobile App Link           (Open fullscreen mobile web app)
echo ============================================================================
echo   Android APK Link  : %APK_URL%
echo   APK Builder Link  : %APK_BUILDER_URL%
echo   Mobile App Link   : %MOBILE_INSTALLER_URL%
echo.
set "CHOICE="
set /p "CHOICE=Enter option [1-11] (default 1): "
if "%CHOICE%"=="" set "CHOICE=1"

if "%CHOICE%"=="1" (
    if not exist "%EXE_PATH%" if exist "%BACKUP_EXE%" copy /y "%BACKUP_EXE%" "%EXE_PATH%" >nul 2>&1
    if not exist "%EXE_PATH%" goto :CHECK_FILES_AND_BUILD
    start "" "%EXE_PATH%"
    exit /b 0
)
if "%CHOICE%"=="2" (
    if not exist "%EXE_PATH%" if exist "%BACKUP_EXE%" copy /y "%BACKUP_EXE%" "%EXE_PATH%" >nul 2>&1
    if not exist "%EXE_PATH%" goto :CHECK_FILES_AND_BUILD
    start "" "%EXE_PATH%" --lite
    exit /b 0
)
if "%CHOICE%"=="3" goto :DO_UPDATE
if /i "%CHOICE%"=="u" goto :DO_UPDATE
if /i "%CHOICE%"=="update" goto :DO_UPDATE
if "%CHOICE%"=="4" (
    del /f /q "%STAMP%" >nul 2>&1
    goto :CHECK_FILES_AND_BUILD
)
if "%CHOICE%"=="5" (
    echo.
    echo [..] Opening Windows Default Apps. Select "Astravex Browser" for HTTP/HTTPS web links.
    start "" "ms-settings:defaultapps"
    goto :CHOOSE_MODE
)
if "%CHOICE%"=="6" (
    call :RUN_CLEAR_GPU_CACHE
    pause
    goto :CHOOSE_MODE
)
if /i "%CHOICE%"=="c" (
    call :RUN_CLEAR_GPU_CACHE
    pause
    goto :CHOOSE_MODE
)
if /i "%CHOICE%"=="cache" (
    call :RUN_CLEAR_GPU_CACHE
    pause
    goto :CHOOSE_MODE
)
if "%CHOICE%"=="7" goto :VERIFY_INTEGRITY_REPORT
if "%CHOICE%"=="8" (
    if exist "%UNINSTALL_BAT%" (
        call "%UNINSTALL_BAT%"
        exit /b 0
    )
    goto :FORCE_UNINSTALL
)
if "%CHOICE%"=="9" (
    call :RUN_RESTORE_FILE_ICONS
    pause
    goto :CHOOSE_MODE
)
if "%CHOICE%"=="10" (
    call :OPEN_ANDROID_APK
    pause
    goto :CHOOSE_MODE
)
if /i "%CHOICE%"=="apk" (
    call :OPEN_ANDROID_APK
    pause
    goto :CHOOSE_MODE
)
if "%CHOICE%"=="11" (
    echo.
    echo [MOBILE] Opening Astravex Mobile App ^(Chrome/Safari: Add to Home Screen^):
    echo          %MOBILE_INSTALLER_URL%
    start "" "%MOBILE_INSTALLER_URL%"
    pause
    goto :CHOOSE_MODE
)
if not exist "%EXE_PATH%" if exist "%BACKUP_EXE%" copy /y "%BACKUP_EXE%" "%EXE_PATH%" >nul 2>&1
if not exist "%EXE_PATH%" goto :CHECK_FILES_AND_BUILD
start "" "%EXE_PATH%"
exit /b 0

:OPEN_ANDROID_APK
echo.
echo [ANDROID] Astravex Android APK / Package link:
echo           %APK_URL%
echo [ANDROID] Automated Windows APK Builder (.bat):
echo           %APK_BUILDER_URL%
echo [MOBILE]  Tap-to-Run Mobile Installer File:
echo           %MOBILE_INSTALLER_URL%
start "" "%APK_BUILDER_URL%"
exit /b 0

:RUN_RESTORE_FILE_ICONS
echo.
echo [RESTORE] Restoring .html / .htm / .shtml / .svg / .webp file icons safely...
reg delete "HKCU\\Software\\Classes\\AstravexBrowserHTML" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\AstravexHTML\\DefaultIcon" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\AstravexHTML\\Application" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\Applications\\AstravexBrowser.exe\\SupportedTypes" /f >nul 2>&1
reg delete "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities\\FileAssociations" /f >nul 2>&1
powershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${RESTORE_FILE_ICONS_PS_B64}
ie4uinit.exe -ClearIconCache >nul 2>&1
ie4uinit.exe -show >nul 2>&1
exit /b 0

:RUN_CLEAR_GPU_CACHE
echo.
echo [CLEAN] Closing AstravexBrowser.exe and clearing GPU/shader cache only...
echo         Bookmarks, history, logins, and studio settings are NOT touched.
taskkill /f /im AstravexBrowser.exe >nul 2>&1
timeout /t 1 /nobreak >nul
for %%R in ("%PROFILE_DIR%" "%PROFILE_DIR%\\EBWebView" "%PROFILE_DIR%\\EBWebView\\Default") do (
    for %%D in ("GPUCache" "DawnCache" "DawnGraphiteCache" "DawnWebGPUCache" "ShaderCache" "GrShaderCache" "Code Cache") do (
        if exist "%%~R\\%%~D" (
            rmdir /s /q "%%~R\\%%~D" >nul 2>&1
            echo   [OK] Cleared %%~D
        )
    )
)
echo [OK] GPU and shader cache cleanup finished.
exit /b 0

:VERIFY_INTEGRITY_REPORT
echo.
echo [CHECK] Inspecting "%INSTALL_DIR%"...
for %%F in ("AstravexBrowser.exe" "AstravexBrowser.backup.exe" "AstravexZeroTools.cs" "Microsoft.Web.WebView2.Core.dll" "Microsoft.Web.WebView2.WinForms.dll" "WebView2Loader.dll" "astravex.ico" "dist\\index.html" "astravex_build_v17r12.stamp") do (
    if exist "%INSTALL_DIR%\\%%~F" (
        echo   [OK] %%~F
    ) else (
        echo   [MISSING] %%~F
    )
)
echo.
pause
goto :CHOOSE_MODE

:DO_UPDATE
echo.
echo [..] Preparing latest Astravex v17.4 update (existing files backed up)...
if exist "%EXE_PATH%" copy /y "%EXE_PATH%" "%BACKUP_EXE%" >nul 2>&1
taskkill /f /im AstravexBrowser.exe >nul 2>&1
timeout /t 1 /nobreak >nul
del /f /q "%STAMP%" >nul 2>&1
del /f /q "%OLD_STAMP_13%" >nul 2>&1
del /f /q "%OLD_STAMP_14%" >nul 2>&1
del /f /q "%OLD_STAMP_15%" >nul 2>&1
del /f /q "%OLD_STAMP_16%" >nul 2>&1
del /f /q "%OLD_STAMP_17_2%" >nul 2>&1
del /f /q "%OLD_STAMP_17_3%" >nul 2>&1
del /f /q "%OLD_STAMP_17_4%" >nul 2>&1
del /f /q "%OLD_STAMP_17_5%" >nul 2>&1
del /f /q "%OLD_STAMP_17_6%" >nul 2>&1
del /f /q "%OLD_STAMP_17_7%" >nul 2>&1
del /f /q "%OLD_STAMP_17_8%" >nul 2>&1
del /f /q "%OLD_STAMP_17_9%" >nul 2>&1
del /f /q "%OLD_STAMP_17_10%" >nul 2>&1
del /f /q "%OLD_STAMP_17_11%" >nul 2>&1
set "_AX_FORCE_UPDATE=1"
call :FETCH_AND_EXTRACT_ZIP
set "_AX_FORCE_UPDATE=0"
if errorlevel 1 (
    if not exist "%EXE_PATH%" if exist "%BACKUP_EXE%" copy /y "%BACKUP_EXE%" "%EXE_PATH%" >nul 2>&1
    echo [!] Update paused until Astravex-Windows-WebView2-Ready.zip is downloaded.
    pause
    goto :CHOOSE_MODE
)
goto :PREPARE_ICON_AND_BUILD

:FORCE_UNINSTALL
taskkill /f /im AstravexBrowser.exe >nul 2>&1
reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexBrowser" /f >nul 2>&1
reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\AstravexBrowser.exe" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\astravex" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\AstravexURL" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\AstravexHTML" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\AstravexBrowserHTML" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\Applications\\AstravexBrowser.exe" /f >nul 2>&1
reg delete "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser" /f >nul 2>&1
reg delete "HKCU\\Software\\RegisteredApplications" /v "AstravexBrowser" /f >nul 2>&1
call :RUN_RESTORE_FILE_ICONS
powershell -NoProfile -ExecutionPolicy Bypass -Command "$d=[Environment]::GetFolderPath('Desktop'); Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $d 'Astravex Browser.lnk'),(Join-Path $d 'Astravex Lite.lnk'); $m=Join-Path ([Environment]::GetFolderPath('Programs')) 'Astravex Browser'; if(Test-Path $m){Remove-Item -Recurse -Force $m}"
echo [OK] Astravex Browser removed and file icons restored.
pause
exit /b 0

:FETCH_AND_EXTRACT_ZIP
set "_AX_BAT_DIR=%~dp0"
> "%FETCH_PS1%" echo $ErrorActionPreference = 'Stop'
>> "%FETCH_PS1%" echo [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
>> "%FETCH_PS1%" echo $zipUrl = $env:ZIP_URL
>> "%FETCH_PS1%" echo $publicZipUrl = $env:PUBLIC_ZIP_URL
>> "%FETCH_PS1%" echo $batDir = $env:_AX_BAT_DIR
>> "%FETCH_PS1%" echo $installDir = $env:INSTALL_DIR
>> "%FETCH_PS1%" echo $forceUpdate = ($env:_AX_FORCE_UPDATE -eq '1')
>> "%FETCH_PS1%" echo $dlDir = [Environment]::GetFolderPath('UserProfile') + '\\Downloads'
>> "%FETCH_PS1%" echo function Test-IsZip([string]$p) {
>> "%FETCH_PS1%" echo   if (-not $p -or -not (Test-Path $p)) { return $false }
>> "%FETCH_PS1%" echo   if ((Get-Item $p).Length -lt 500000) { return $false }
>> "%FETCH_PS1%" echo   $fs = [System.IO.File]::OpenRead($p)
>> "%FETCH_PS1%" echo   try { return ($fs.ReadByte() -eq 0x50 -and $fs.ReadByte() -eq 0x4B) } finally { $fs.Dispose() }
>> "%FETCH_PS1%" echo }
>> "%FETCH_PS1%" echo function Find-LocalZip([Nullable[datetime]]$newerThan = $null) {
>> "%FETCH_PS1%" echo   $cand = @()
>> "%FETCH_PS1%" echo   foreach ($dir in @($batDir, $dlDir)) {
>> "%FETCH_PS1%" echo     if ($dir -and (Test-Path $dir)) {
>> "%FETCH_PS1%" echo       $cand += Get-ChildItem -Path $dir -Filter 'Astravex-Windows-WebView2-Ready*.zip' -ErrorAction SilentlyContinue
>> "%FETCH_PS1%" echo       $cand += Get-ChildItem -Path $dir -Filter 'Astravex-Windows-Ready*.zip' -ErrorAction SilentlyContinue
>> "%FETCH_PS1%" echo     }
>> "%FETCH_PS1%" echo   }
>> "%FETCH_PS1%" echo   foreach ($f in ($cand ^| Sort-Object LastWriteTime -Descending)) {
>> "%FETCH_PS1%" echo     if ($newerThan -and $f.LastWriteTime -lt $newerThan) { continue }
>> "%FETCH_PS1%" echo     if (Test-IsZip $f.FullName) { return $f.FullName }
>> "%FETCH_PS1%" echo   }
>> "%FETCH_PS1%" echo   return $null
>> "%FETCH_PS1%" echo }
>> "%FETCH_PS1%" echo $zipFile = $null
>> "%FETCH_PS1%" echo $tmpZip = Join-Path $env:TEMP 'Astravex-Windows-WebView2-Ready.zip'
>> "%FETCH_PS1%" echo $curlExe = Join-Path $env:WINDIR 'System32\\curl.exe'
>> "%FETCH_PS1%" echo function Invoke-DownloadZip([string]$u) {
>> "%FETCH_PS1%" echo   if (Test-Path $tmpZip) { Remove-Item -Force $tmpZip -ErrorAction SilentlyContinue }
>> "%FETCH_PS1%" echo   $bustUrl = $u + '?t=' + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
>> "%FETCH_PS1%" echo   Write-Host ('      Fetching Astravex v17.4 package from: ' + $u)
>> "%FETCH_PS1%" echo   if (Test-Path $curlExe) {
>> "%FETCH_PS1%" echo     try { ^& $curlExe -fL --connect-timeout 8 --max-time 45 --progress-bar -o $tmpZip $bustUrl } catch {}
>> "%FETCH_PS1%" echo   } else {
>> "%FETCH_PS1%" echo     try { $ProgressPreference = 'SilentlyContinue'; Invoke-WebRequest -Uri $bustUrl -OutFile $tmpZip -UseBasicParsing -TimeoutSec 35 } catch {}
>> "%FETCH_PS1%" echo   }
>> "%FETCH_PS1%" echo   if (Test-IsZip $tmpZip) { return $tmpZip }
>> "%FETCH_PS1%" echo   if (Test-Path $tmpZip) { Remove-Item -Force $tmpZip -ErrorAction SilentlyContinue }
>> "%FETCH_PS1%" echo   return $null
>> "%FETCH_PS1%" echo }
>> "%FETCH_PS1%" echo $zipFile = Invoke-DownloadZip $zipUrl
>> "%FETCH_PS1%" echo if (-not $zipFile) {
>> "%FETCH_PS1%" echo   $since = (Get-Date).AddSeconds(-10)
>> "%FETCH_PS1%" echo   Write-Host '      Opening package download in your browser (authenticated session)...'
>> "%FETCH_PS1%" echo   Start-Process ($zipUrl + '?t=' + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds())
>> "%FETCH_PS1%" echo   Write-Host '      Waiting up to 45s for Astravex-Windows-WebView2-Ready.zip in Downloads...'
>> "%FETCH_PS1%" echo   for ($i = 0; $i -lt 23; $i++) {
>> "%FETCH_PS1%" echo     Start-Sleep -Seconds 2
>> "%FETCH_PS1%" echo     $zipFile = Find-LocalZip $since
>> "%FETCH_PS1%" echo     if ($zipFile) { break }
>> "%FETCH_PS1%" echo   }
>> "%FETCH_PS1%" echo }
>> "%FETCH_PS1%" echo if (-not $zipFile -and $publicZipUrl -and $publicZipUrl -ne $zipUrl) {
>> "%FETCH_PS1%" echo   $zipFile = Invoke-DownloadZip $publicZipUrl
>> "%FETCH_PS1%" echo }
>> "%FETCH_PS1%" echo if (-not $zipFile -and -not $forceUpdate) { $zipFile = Find-LocalZip }
>> "%FETCH_PS1%" echo if (-not $zipFile) { exit 1 }
>> "%FETCH_PS1%" echo Write-Host ('      Extracting ' + [System.IO.Path]::GetFileName($zipFile) + ' safely...')
>> "%FETCH_PS1%" echo $ex = Join-Path $env:TEMP 'Astravex-Extract-v17'
>> "%FETCH_PS1%" echo if (Test-Path $ex) { Remove-Item -Recurse -Force $ex }
>> "%FETCH_PS1%" echo Expand-Archive -Force -Path $zipFile -DestinationPath $ex
>> "%FETCH_PS1%" echo $src = Join-Path $ex 'Astravex-WebView2-App'
>> "%FETCH_PS1%" echo if (-not (Test-Path $src)) { $src = $ex }
>> "%FETCH_PS1%" echo if (-not (Test-Path $installDir)) { New-Item -ItemType Directory -Path $installDir -Force ^| Out-Null }
>> "%FETCH_PS1%" echo $oldDist = Join-Path $installDir 'dist'
>> "%FETCH_PS1%" echo if (Test-Path $oldDist) { Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $oldDist }
>> "%FETCH_PS1%" echo Get-ChildItem -LiteralPath $src -Recurse -ErrorAction SilentlyContinue ^| Unblock-File -ErrorAction SilentlyContinue
>> "%FETCH_PS1%" echo Copy-Item -Recurse -Force (Join-Path $src '*') $installDir
>> "%FETCH_PS1%" echo Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $ex
>> "%FETCH_PS1%" echo exit 0

powershell -NoProfile -ExecutionPolicy Bypass -File "%FETCH_PS1%"
set "FETCH_ERR=%errorlevel%"
del /f /q "%FETCH_PS1%" >nul 2>&1
exit /b %FETCH_ERR%
`;

  return script.replace(/\r?\n/g, '\r\n');
}

export const RUN_ASTRAVEX_WINDOWS_BAT = buildAstravexSetupBat(
  'https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app'
);

export const RUN_ASTRAVEX_LITE_BAT = `@echo off\r\nsetlocal\r\ncd /d "%~dp0"\r\ntitle Astravex Browser Lite - Low RAM Native EXE\r\nif exist "%LOCALAPPDATA%\\AstravexBrowser\\app\\AstravexBrowser.exe" (\r\n    start "" "%LOCALAPPDATA%\\AstravexBrowser\\app\\AstravexBrowser.exe" --lite %*\r\n    exit /b 0\r\n)\r\nif exist "%LOCALAPPDATA%\\AstravexBrowser\\app\\AstravexBrowser.backup.exe" (\r\n    copy /y "%LOCALAPPDATA%\\AstravexBrowser\\app\\AstravexBrowser.backup.exe" "%LOCALAPPDATA%\\AstravexBrowser\\app\\AstravexBrowser.exe" >nul 2>&1\r\n    if exist "%LOCALAPPDATA%\\AstravexBrowser\\app\\AstravexBrowser.exe" (\r\n        start "" "%LOCALAPPDATA%\\AstravexBrowser\\app\\AstravexBrowser.exe" --lite %*\r\n        exit /b 0\r\n    )\r\n)\r\nif exist "%~dp0Astravex-Setup.bat" (\r\n    call "%~dp0Astravex-Setup.bat"\r\n    exit /b 0\r\n)\r\nif exist "%LOCALAPPDATA%\\AstravexBrowser\\app\\Astravex-Setup.bat" (\r\n    call "%LOCALAPPDATA%\\AstravexBrowser\\app\\Astravex-Setup.bat"\r\n    exit /b 0\r\n)\r\necho [!] AstravexBrowser.exe was not found. Please run Astravex-Setup.bat to restore it.\r\npause\r\nexit /b 1\r\n`;

export const INSTALL_STANDALONE_APP_BAT = RUN_ASTRAVEX_WINDOWS_BAT;

export const UNINSTALL_ASTRAVEX_BAT = `@echo off
setlocal
title Uninstall Astravex Browser

echo ============================================================================
echo   Uninstalling Astravex Browser and Astravex Lite from your PC...
echo ============================================================================
echo.

taskkill /f /im AstravexBrowser.exe >nul 2>&1

echo Removing Windows registry entries...
reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AstravexBrowser" /f >nul 2>&1
reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\AstravexBrowser.exe" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\astravex" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\AstravexURL" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\AstravexHTML" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\AstravexBrowserHTML" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\Applications\\AstravexBrowser.exe" /f >nul 2>&1
reg delete "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser" /f >nul 2>&1
reg delete "HKCU\\Software\\RegisteredApplications" /v "AstravexBrowser" /f >nul 2>&1

echo Restoring Windows file icons (.html / .svg / .webp)...
powershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${RESTORE_FILE_ICONS_PS_B64}
ie4uinit.exe -ClearIconCache >nul 2>&1
ie4uinit.exe -show >nul 2>&1

echo Removing Desktop and Start Menu shortcuts...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$desk = [Environment]::GetFolderPath('Desktop'); Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $desk 'Astravex Browser.lnk'), (Join-Path $desk 'Astravex Lite.lnk'), (Join-Path $desk 'Astravex Browser (Lite - Low RAM).lnk'); $menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Astravex Browser'; if (Test-Path $menu) { Remove-Item -Recurse -Force $menu }"

set "INSTALL_DIR=%LOCALAPPDATA%\\AstravexBrowser\\app"
cd /d "%TEMP%"

echo.
echo [OK] Astravex Browser has been removed from your PC and file icons were restored.
echo      (Your saved browsing profile at %LOCALAPPDATA%\\AstravexBrowser\\WebView2Profile was kept.)
pause
if exist "%INSTALL_DIR%" start /b "" cmd /c "timeout /t 1 /nobreak >nul & rmdir /s /q "%INSTALL_DIR%""
exit /b 0
`.replace(/\r?\n/g, '\r\n');

export const RESTORE_FILE_ICONS_BAT = `@echo off
setlocal
title Restore Windows File Icons (.html / .svg / .webp)
echo ============================================================================
echo   Restoring .html, .htm, .shtml, .svg, .webp and system file icons...
echo   (Astravex Browser stays installed for HTTP/HTTPS web links.)
echo ============================================================================
echo.
reg delete "HKCU\\Software\\Classes\\AstravexBrowserHTML" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\AstravexHTML\\DefaultIcon" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\AstravexHTML\\Application" /f >nul 2>&1
reg delete "HKCU\\Software\\Classes\\Applications\\AstravexBrowser.exe\\SupportedTypes" /f >nul 2>&1
reg delete "HKCU\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities\\FileAssociations" /f >nul 2>&1
powershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${RESTORE_FILE_ICONS_PS_B64}
ie4uinit.exe -ClearIconCache >nul 2>&1
ie4uinit.exe -show >nul 2>&1
echo.
echo [OK] Done! If any folder still shows an old icon, press F5 in Explorer.
pause
exit /b 0
`.replace(/\r?\n/g, '\r\n');

export const LAUNCH_INSTANT_EDGE_APP_BAT = `@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
title Astravex Standalone Browser Launcher

set "EXE_PATH=%LOCALAPPDATA%\\AstravexBrowser\\app\\AstravexBrowser.exe"
if exist "%EXE_PATH%" (
    start "" "%EXE_PATH%" %1
    exit /b 0
)

if exist "%~dp0Astravex-Setup.bat" (
    call "%~dp0Astravex-Setup.bat"
    exit /b %ERRORLEVEL%
)

echo [!] AstravexBrowser.exe is not installed yet. Run Astravex-Setup.bat first.
pause
exit /b 1
`.replace(/\r?\n/g, '\r\n');

export const GITHUB_ACTIONS_WINDOWS_EXE_YML = `name: Build Astravex Windows EXE
on:
  workflow_dispatch:
jobs:
  build-windows:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with:
          dotnet-version: '8.0.x'
      - name: Publish Standalone Windows EXE
        run: |
          dotnet publish AstravexWebView2.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o publish-win-x64
          xcopy /E /I /Y dist publish-win-x64\\dist
      - uses: actions/upload-artifact@v4
        with:
          name: Astravex-Windows-x64
          path: publish-win-x64/
`;

