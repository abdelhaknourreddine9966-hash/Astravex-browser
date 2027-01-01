import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Code2,
  Play,
  FolderOpen,
  Download,
  Terminal,
  Globe,
  Loader2,
  Trash2,
  Check,
  Copy,
  Sparkles,
  Send,
  RotateCcw,
  Wand2,
  PanelRightClose,
  PanelRightOpen,
  FileCode,
  FilePlus2,
  Rocket,
  ExternalLink,
  Square,
  FolderTree,
} from 'lucide-react';
import { AppLanguage } from '../types';
import { getLanguageDir } from '../lib/i18n';
import {
  applyServerCreditsSnapshot,
  checkCanUseNetAi,
  getOrCreateNetClientId,
  loadLocalNetCredits,
  NetCreditsState,
  syncServerNetCredits,
} from '../lib/netCredits';

interface CodeStudioViewProps {
  isDark: boolean;
  isOffline?: boolean;
  language?: AppLanguage;
  onNavigateHome: () => void;
  onOpenUrlInNewTab?: (url: string, title?: string) => void;
}

type CodeLangId =
  | 'cpp'
  | 'c'
  | 'python'
  | 'html'
  | 'javascript'
  | 'typescript'
  | 'rust'
  | 'go'
  | 'java'
  | 'php'
  | 'ruby'
  | 'sql';

interface LangTemplate {
  id: CodeLangId;
  label: string;
  ext: string;
  badge: string;
  code: string;
}

interface AgentStepLog {
  action: string;
  path?: string;
  detail: string;
}

interface AiChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  steps?: AgentStepLog[];
  modelVersion?: string;
  publishedUrl?: string;
  retryPrompt?: string;
  error?: boolean;
}

type ThinkingModeOption = 'auto' | 'xhigh' | 'low';

const CODE_TEMPLATES: LangTemplate[] = [
  {
    id: 'html',
    label: 'Web Project (HTML/CSS/JS)',
    ext: 'index.html',
    badge: 'WEB',
    code: `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Astravex Web Project</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="card">
    <h1>مرحباً بك في استوديو المواقع متعدد الملفات ✓</h1>
    <p id="msg">اطلب من Gemini 4 Hydrogen بناء موقع كامل أو إضافة ملفات وصفحات ونشرها برابط مباشر.</p>
    <button id="demoBtn" type="button">جرّب التفاعل</button>
  </main>
  <script src="app.js"></script>
</body>
</html>`,
  },
  {
    id: 'cpp',
    label: 'C++ (G++ 20)',
    ext: 'main.cpp',
    badge: 'C++',
    code: `#include <iostream>
#include <vector>
#include <string>

int main() {
    std::vector<std::string> langs = {"C++20", "Python", "Rust", "HTML/CSS/JS"};
    std::cout << "Hello from Astravex C++ Engine!\\n";
    for (const auto& l : langs) {
        std::cout << "Supported: " << l << "\\n";
    }
    return 0;
}
`,
  },
  {
    id: 'c',
    label: 'C (GCC C17)',
    ext: 'main.c',
    badge: 'C',
    code: `#include <stdio.h>

int main(void) {
    printf("Astravex Native C17 Runner ready!\\n");
    for (int i = 1; i <= 5; i++) {
        printf("Square(%d) = %d\\n", i, i * i);
    }
    return 0;
}
`,
  },
  {
    id: 'python',
    label: 'Python 3',
    ext: 'main.py',
    badge: 'PY',
    code: `def greet(name: str) -> str:
    return f"مرحبًا بك في محرر Python داخل {name}!"

print(greet("Astravex Browser"))
nums = [x ** 2 for x in range(1, 7)]
print("Squares:", nums)
`,
  },
  {
    id: 'javascript',
    label: 'JavaScript (Node/Local)',
    ext: 'app.js',
    badge: 'JS',
    code: `const items = ['Astravex', 'C++', 'Python', 'WebAssembly'];
console.log('Running JavaScript:', items.join(' · '));
console.log('2^10 =', 2 ** 10);
`,
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    ext: 'index.ts',
    badge: 'TS',
    code: `interface User {
  name: string;
  role: 'dev' | 'creator';
}
const dev: User = { name: 'Astravex Dev', role: 'dev' };
console.log(\`\${dev.name} [\${dev.role}] ready!\`);
`,
  },
  {
    id: 'rust',
    label: 'Rust',
    ext: 'main.rs',
    badge: 'RS',
    code: `fn main() {
    let primes = [2, 3, 5, 7, 11, 13];
    println!("Astravex Rust Runner: {:?}", primes);
}
`,
  },
  {
    id: 'go',
    label: 'Go (Golang)',
    ext: 'main.go',
    badge: 'GO',
    code: `package main
import "fmt"

func main() {
    fmt.Println("Astravex Go Engine Ready!")
}
`,
  },
  {
    id: 'java',
    label: 'Java (OpenJDK)',
    ext: 'Main.java',
    badge: 'JAVA',
    code: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from Astravex Java Runner!");
    }
}
`,
  },
  {
    id: 'php',
    label: 'PHP 8',
    ext: 'index.php',
    badge: 'PHP',
    code: `<?php
echo "Astravex PHP Runner Ready!\\n";
echo "Sum(1..10) = " . array_sum(range(1, 10)) . "\\n";
`,
  },
  {
    id: 'ruby',
    label: 'Ruby',
    ext: 'main.rb',
    badge: 'RB',
    code: `puts "Astravex Ruby Runner Ready!"
p (1..5).map { |n| n * n }
`,
  },
  {
    id: 'sql',
    label: 'SQL (SQLite)',
    ext: 'query.sql',
    badge: 'SQL',
    code: `CREATE TABLE themes (id INTEGER PRIMARY KEY, name TEXT, category TEXT);
INSERT INTO themes (name, category) VALUES ('Sakura Blossom', 'Anime'), ('Pure Void', 'OLED');
SELECT * FROM themes;
`,
  },
];

const DEFAULT_WEB_STARTER_FILES: Record<string, string> = {
  'index.html': CODE_TEMPLATES[0].code,
  'styles.css': `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #0f172a;
  color: #f8fafc;
  font-family: system-ui, -apple-system, sans-serif;
}
.card {
  max-width: 520px;
  padding: 28px 32px;
  border-radius: 18px;
  background: #1e293b;
  border: 1px solid rgba(56, 189, 248, 0.35);
  text-align: center;
}
button {
  margin-top: 14px;
  padding: 10px 20px;
  border: 0;
  border-radius: 10px;
  background: #0284c7;
  color: #fff;
  font-weight: 700;
  cursor: pointer;
}
`,
  'app.js': `const btn = document.getElementById('demoBtn');
const msg = document.getElementById('msg');
if (btn && msg) {
  btn.addEventListener('click', () => {
    msg.textContent = 'المشروع متعدد الملفات يعمل بسلاسة 100% ✓';
  });
}
`,
};

const EXT_TO_LANG: Record<string, CodeLangId> = {
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  h: 'cpp',
  c: 'c',
  py: 'python',
  html: 'html',
  htm: 'html',
  css: 'html',
  js: 'javascript',
  mjs: 'javascript',
  ts: 'typescript',
  rs: 'rust',
  go: 'go',
  java: 'java',
  php: 'php',
  rb: 'ruby',
  sql: 'sql',
};

function detectLanguageFromFilename(filename: string, fallback: CodeLangId = 'html'): CodeLangId {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  if (ext === 'html' || ext === 'htm' || ext === 'css') return 'html';
  return EXT_TO_LANG[ext] || fallback;
}

function normalizeLookupPath(rawHref: string): string {
  return rawHref
    .split('#')[0]
    .split('?')[0]
    .replace(/^\.?\//, '')
    .trim();
}

function bundleMultiFileHtmlPreview(files: Record<string, string>, preferredHtml?: string): string | null {
  const keys = Object.keys(files);
  const entryKey =
    (preferredHtml && /\.html?$/i.test(preferredHtml) && files[preferredHtml] !== undefined ? preferredHtml : '') ||
    (files['index.html'] !== undefined ? 'index.html' : '') ||
    keys.find((k) => /\.html?$/i.test(k));

  if (!entryKey) return null;
  let html = files[entryKey] || '';

  html = html.replace(/<link\b([^>]*?)href=["']([^"']+)["']([^>]*)>/gi, (full, pre, href, post) => {
    if (/^(?:https?:|data:|\/\/)/i.test(href) || !/stylesheet/i.test(pre + post)) {
      return full;
    }
    const clean = normalizeLookupPath(href);
    const matched = files[clean] ?? files[clean.split('/').pop() || ''];
    if (typeof matched === 'string') {
      return `<style data-file="${clean}">\n${matched}\n</style>`;
    }
    return full;
  });

  html = html.replace(/<script\b([^>]*?)src=["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (full, _pre, src) => {
    if (/^(?:https?:|data:|\/\/)/i.test(src)) {
      return full;
    }
    const clean = normalizeLookupPath(src);
    const matched = files[clean] ?? files[clean.split('/').pop() || ''];
    if (typeof matched === 'string') {
      return `<script data-file="${clean}">\n${matched.replace(/<\/script>/gi, '<\\/script>')}\n</script>`;
    }
    return full;
  });

  return html;
}

export const CodeStudioView: React.FC<CodeStudioViewProps> = ({
  isDark,
  isOffline = false,
  language = 'ar',
  onNavigateHome,
  onOpenUrlInNewTab,
}) => {
  const [selectedLang, setSelectedLang] = useState<CodeLangId>('html');
  const [projectFiles, setProjectFiles] = useState<Record<string, string>>(() => ({
    ...DEFAULT_WEB_STARTER_FILES,
  }));
  const [activeFile, setActiveFile] = useState<string>('index.html');
  const [stdinText, setStdinText] = useState('');
  const [running, setRunning] = useState(false);
  const [stdout, setStdout] = useState('');
  const [stderr, setStderr] = useState('');
  const [htmlPreviewDoc, setHtmlPreviewDoc] = useState<string | null>(() =>
    bundleMultiFileHtmlPreview(DEFAULT_WEB_STARTER_FILES, 'index.html'),
  );
  const [copied, setCopied] = useState(false);
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');

  const [publishedUrl, setPublishedUrl] = useState('');
  const [publishedSlug, setPublishedSlug] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [aiOpen, setAiOpen] = useState(true);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState('');
  const [liveSteps, setLiveSteps] = useState<AgentStepLog[]>([]);
  const [thinkingMode, setThinkingMode] = useState<ThinkingModeOption>('auto');
  const [netCredits, setNetCredits] = useState<NetCreditsState>(() => loadLocalNetCredits());
  const createWelcomeMessage = (): AiChatMessage => ({
    id: `welcome-g4h-${Date.now()}`,
    role: 'model',
    text:
      language === 'ar'
        ? 'أهلاً بك! أنا وكيل Gemini 4 Hydrogen البرمجي داخل CodeStudio. أنشئ ملفات متعددة، أعدّل على الكود الحالي مباشرة خطوة بخطوة، وأنشر لك الموقع كرابط URL مباشر جاهز للفتح!'
        : 'Welcome! I am the Gemini 4 Hydrogen autonomous coding agent. I create multi-file projects, edit existing code incrementally step by step, and publish your site to a live URL!',
  });
  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>(() => [createWelcomeMessage()]);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    lang: CodeLangId;
    files: Record<string, string>;
    activeFile: string;
  } | null>(null);

  useEffect(() => {
    const onCreditsEvt = (e: Event) => {
      const detail = (e as CustomEvent<NetCreditsState>).detail;
      if (detail) setNetCredits(detail);
    };
    window.addEventListener('astravex-net-credits-updated', onCreditsEvt);
    if (!isOffline) {
      void syncServerNetCredits().then(setNetCredits);
    }
    return () => window.removeEventListener('astravex-net-credits-updated', onCreditsEvt);
  }, [isOffline]);

  useEffect(() => {
    setAiMessages((prev) => {
      if (prev.length === 1 && prev[0].id.startsWith('welcome-g4h-')) {
        return [createWelcomeMessage()];
      }
      return prev;
    });
  }, [language]);

  const aiScrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortAgentRef = useRef<AbortController | null>(null);

  const code = projectFiles[activeFile] ?? '';
  const fileNames = useMemo(() => Object.keys(projectFiles), [projectFiles]);
  const hasAnyHtmlFile = useMemo(() => fileNames.some((f) => /\.html?$/i.test(f)), [fileNames]);

  useEffect(() => {
    const loadDropped = () => {
      try {
        const raw = sessionStorage.getItem('astravex_dropped_code_v1');
        if (!raw) return;
        sessionStorage.removeItem('astravex_dropped_code_v1');
        const parsed = JSON.parse(raw) as { filename?: string; text?: string };
        if (typeof parsed?.text === 'string') {
          const fname = (parsed.filename || 'snippet.txt').trim();
          const detected = detectLanguageFromFilename(fname, 'html');
          setSelectedLang(detected);
          setProjectFiles((prev) => {
            const next = { ...prev, [fname]: parsed.text! };
            setHtmlPreviewDoc(bundleMultiFileHtmlPreview(next, fname));
            return next;
          });
          setActiveFile(fname);
          setStdout('');
          setStderr('');
        }
      } catch {}
    };
    loadDropped();
    window.addEventListener('astravex-dropped-code', loadDropped);
    return () => window.removeEventListener('astravex-dropped-code', loadDropped);
  }, []);

  const handleAskGeminiRef = useRef<(overridePrompt?: string, isRetry?: boolean) => Promise<void>>(
    async () => {}
  );

  useEffect(() => {
    const runAutoBuild = () => {
      try {
        const pendingPrompt = sessionStorage.getItem('astravex_autobuild_prompt_v1');
        if (!pendingPrompt || !pendingPrompt.trim()) return;
        sessionStorage.removeItem('astravex_autobuild_prompt_v1');
        setAiOpen(true);
        const wantsNativeLang = /\b(?:c\+\+|cpp|python|rust|golang|java|ruby|php|sql)\b/i.test(pendingPrompt);
        if (!wantsNativeLang && !hasAnyHtmlFile) {
          const nextFiles = { ...DEFAULT_WEB_STARTER_FILES };
          setSelectedLang('html');
          setProjectFiles(nextFiles);
          setActiveFile('index.html');
          setHtmlPreviewDoc(bundleMultiFileHtmlPreview(nextFiles, 'index.html'));
        }
        window.setTimeout(() => {
          void handleAskGeminiRef.current(pendingPrompt.trim(), false);
        }, 90);
      } catch {}
    };
    runAutoBuild();
    window.addEventListener('astravex-autobuild-prompt', runAutoBuild);
    return () => window.removeEventListener('astravex-autobuild-prompt', runAutoBuild);
  }, [hasAnyHtmlFile]);

  useEffect(() => {
    if (aiScrollRef.current) {
      aiScrollRef.current.scrollTop = aiScrollRef.current.scrollHeight;
    }
  }, [aiMessages, aiLoading, liveSteps, aiStatus]);

  const activeTemplate = CODE_TEMPLATES.find((t) => t.id === selectedLang) || CODE_TEMPLATES[0];

  const handleSelectLanguage = (langId: CodeLangId) => {
    setSelectedLang(langId);
    const tpl = CODE_TEMPLATES.find((t) => t.id === langId);
    if (!tpl) return;
    if (langId === 'html') {
      const nextFiles = { ...DEFAULT_WEB_STARTER_FILES };
      setProjectFiles(nextFiles);
      setActiveFile('index.html');
      setHtmlPreviewDoc(bundleMultiFileHtmlPreview(nextFiles, 'index.html'));
    } else {
      setProjectFiles({ [tpl.ext]: tpl.code });
      setActiveFile(tpl.ext);
      setHtmlPreviewDoc(null);
    }
    setPublishedUrl('');
    setPublishedSlug('');
    setStdout('');
    setStderr('');
  };

  const handleOpenLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const fname = file.name || 'file.txt';
    const detected = detectLanguageFromFilename(fname, selectedLang);
    setSelectedLang(detected);
    setProjectFiles((prev) => {
      const next = { ...prev, [fname]: text };
      if (hasAnyHtmlFile || /\.html?$/i.test(fname)) {
        setHtmlPreviewDoc(bundleMultiFileHtmlPreview(next, fname));
      }
      return next;
    });
    setActiveFile(fname);
    setStdout('');
    setStderr('');
    e.target.value = '';
  };

  const handleCreateNewFile = () => {
    const clean = newFileName
      .trim()
      .replace(/\\/g, '/')
      .replace(/^(\.\/|\/)+/, '');
    if (!clean) return;
    if (projectFiles[clean] === undefined) {
      const defaultBody = /\.html?$/i.test(clean)
        ? `<!doctype html>\n<html lang="ar" dir="rtl">\n<head><meta charset="utf-8"><title>${clean}</title></head>\n<body>\n  <h1>${clean}</h1>\n</body>\n</html>\n`
        : /\.css$/i.test(clean)
        ? `/* ${clean} */\n`
        : '';
      setProjectFiles((prev) => ({ ...prev, [clean]: defaultBody }));
    }
    setActiveFile(clean);
    setNewFileName('');
    setNewFileOpen(false);
  };

  const handleDeleteFile = (pathToDelete: string) => {
    if (fileNames.length <= 1) return;
    setProjectFiles((prev) => {
      const next = { ...prev };
      delete next[pathToDelete];
      const remaining = Object.keys(next);
      if (activeFile === pathToDelete && remaining[0]) {
        setActiveFile(remaining[0]);
      }
      setHtmlPreviewDoc(bundleMultiFileHtmlPreview(next));
      return next;
    });
  };

  const runTargetCode = async (langToRun: CodeLangId, filesSnapshot: Record<string, string>, currentFile: string) => {
    setStderr('');
    setStdout('');

    if (langToRun === 'html' || Object.keys(filesSnapshot).some((k) => /\.html?$/i.test(k))) {
      const bundled = bundleMultiFileHtmlPreview(filesSnapshot, currentFile);
      if (bundled) {
        setHtmlPreviewDoc(bundled);
        setStdout(
          language === 'ar'
            ? 'تم تحديث المعاينة المباشرة للمشروع متعدد الملفات ✓'
            : 'Updated multi-file live preview ✓'
        );
        return;
      }
    }

    const codeToRun = filesSnapshot[currentFile] ?? '';
    if (langToRun === 'javascript' && isOffline) {
      const captured: string[] = [];
      try {
        const fakeConsole = {
          log: (...args: any[]) =>
            captured.push(args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')),
          error: (...args: any[]) => captured.push('[ERR] ' + args.map(String).join(' ')),
        };
        new Function('console', codeToRun)(fakeConsole);
        setStdout(captured.join('\n') || (language === 'ar' ? 'تم التنفيذ بنجاح ✓' : 'Executed successfully ✓'));
      } catch (err: any) {
        setStderr(String(err?.message || err));
      }
      return;
    }

    setRunning(true);
    try {
      const res = await fetch('/api/code/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: langToRun, code: codeToRun, stdin: stdinText }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (langToRun === 'javascript') {
          const captured: string[] = [];
          try {
            const fakeConsole = {
              log: (...args: any[]) => captured.push(args.map(String).join(' ')),
            };
            new Function('console', codeToRun)(fakeConsole);
            setStdout(captured.join('\n') || (language === 'ar' ? 'تم التنفيذ محلياً ✓' : 'Executed locally ✓'));
            return;
          } catch (jsErr: any) {
            setStderr(String(jsErr?.message || jsErr));
            return;
          }
        }
        setStderr(data?.error || (language === 'ar' ? 'تعذر تشغيل الكود حالياً' : 'Unable to execute code right now'));
        return;
      }
      const outParts = [data?.compilerOutput, data?.stdout].filter(Boolean).join('\n');
      const errParts = [data?.compilerError, data?.stderr].filter(Boolean).join('\n');
      setStdout(
        outParts ||
          (errParts ? '' : language === 'ar' ? '(تم التنفيذ بدون مخرجات نصية)' : '(Executed with no text output)')
      );
      setStderr(errParts);
    } catch (err: any) {
      setStderr(String(err?.message || (language === 'ar' ? 'فشل الاتصال بمحرك التشغيل' : 'Runner connection failed')));
    } finally {
      setRunning(false);
    }
  };

  const handleRunCode = async () => {
    await runTargetCode(selectedLang, projectFiles, activeFile);
  };

  const handlePublishSite = async () => {
    if (publishing || isOffline) return;
    setPublishing(true);
    try {
      const res = await fetch('/api/code/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: projectFiles,
          slug: publishedSlug || undefined,
          entryFile: activeFile.endsWith('.html') ? activeFile : 'index.html',
          title: 'Astravex CodeStudio Site',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.url) {
        setPublishedUrl(String(data.url));
        setPublishedSlug(String(data.slug || ''));
        setStdout(
          language === 'ar'
            ? `تم نشر الموقع بنجاح ✓\nالرابط المباشر: ${data.url}`
            : `Site published successfully ✓\nLive URL: ${data.url}`
        );
      } else {
        setStderr(data?.error || (language === 'ar' ? 'تعذر نشر الموقع الآن' : 'Unable to publish site right now'));
      }
    } catch (err: any) {
      setStderr(String(err?.message || (language === 'ar' ? 'فشل نشر الموقع' : 'Publish failed')));
    } finally {
      setPublishing(false);
    }
  };

  const handleCopyPublishedUrl = async () => {
    if (!publishedUrl) return;
    try {
      await navigator.clipboard.writeText(publishedUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1600);
    } catch {}
  };

  const handleAskGemini = async (overridePrompt?: string, isRetry = false) => {
    const promptText = (overridePrompt ?? aiInput).trim();
    if (!promptText || aiLoading) return;
    const netCheck = checkCanUseNetAi(!isOffline, 3, language);
    if (!netCheck.ok) {
      setAiMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text: promptText },
        {
          id: `e-${Date.now()}`,
          role: 'model',
          text: netCheck.error || (language === 'ar' ? 'رصيد الشبكة غير كافٍ أو لا يوجد إنترنت.' : 'Offline or Net Credits limit reached.'),
          error: true,
        },
      ]);
      if (!overridePrompt) setAiInput('');
      return;
    }

    if (!overridePrompt) setAiInput('');
    const userMsg: AiChatMessage = { id: `u-${Date.now()}`, role: 'user', text: promptText };
    const nextHistory = aiMessages
      .filter((m) => !m.id.startsWith('welcome-g4h') && !m.error)
      .slice(-16)
      .map((m) => ({
        role: m.role,
        text: m.text,
      }));
    if (!isRetry) {
      setAiMessages((prev) => [...prev, userMsg]);
    }

    setUndoSnapshot({
      lang: selectedLang,
      files: { ...projectFiles },
      activeFile,
    });
    setAiLoading(true);
    setAiStatus(language === 'ar' ? 'جاري تشغيل وكيل Gemini...' : 'Starting Gemini agent...');
    setLiveSteps([]);

    const controller = new AbortController();
    abortAgentRef.current = controller;
    const accumulatedSteps: AgentStepLog[] = [];
    let latestFiles: Record<string, string> = { ...projectFiles };
    let latestActiveFile = activeFile;
    let latestPublishedUrl = publishedUrl;
    let finishedCleanly = false;

    try {
      const res = await fetch('/api/code/ai-agent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Astravex-Client': getOrCreateNetClientId(),
        },
        body: JSON.stringify({
          prompt: promptText,
          files: projectFiles,
          activeFile,
          language: selectedLang,
          uiLanguage: language,
          stderr,
          history: nextHistory,
          thinkingMode,
          publishedSlug,
        }),
        signal: controller.signal,
      });

      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || !ct.includes('text/event-stream') || !res.body) {
        const errData = await res.json().catch(() => ({}));
        if (errData?.credits) {
          const synced = applyServerCreditsSnapshot(errData.credits);
          if (synced) setNetCredits(synced);
        }
        setAiMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'model',
            text:
              errData?.error ||
              (language === 'ar'
                ? 'تعذر تنفيذ الطلب حالياً — حاول مجدداً.'
                : 'Unable to execute request right now — please retry.'),
            retryPrompt: promptText,
            error: true,
          },
        ]);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let sepIdx = buffer.indexOf('\n\n');
        while (sepIdx !== -1) {
          const rawEvent = buffer.slice(0, sepIdx);
          buffer = buffer.slice(sepIdx + 2);
          sepIdx = buffer.indexOf('\n\n');

          const dataLine = rawEvent
            .split('\n')
            .filter((l) => l.startsWith('data:'))
            .map((l) => l.slice(5).trim())
            .join('');
          if (!dataLine) continue;

          let evt: any = null;
          try {
            evt = JSON.parse(dataLine);
          } catch {
            continue;
          }

          if (evt.type === 'status' && evt.message) {
            setAiStatus(String(evt.message));
          } else if (evt.type === 'step') {
            const stepItem: AgentStepLog = {
              action: String(evt.action || 'step'),
              path: evt.path ? String(evt.path) : undefined,
              detail: String(evt.detail || ''),
            };
            accumulatedSteps.push(stepItem);
            setLiveSteps([...accumulatedSteps]);
          } else if (evt.type === 'files_sync' && evt.files && typeof evt.files === 'object') {
            latestFiles = evt.files;
            latestActiveFile = evt.activeFile || latestActiveFile;
            setProjectFiles(latestFiles);
            setActiveFile(latestActiveFile);
            const hasHtml = Object.keys(latestFiles).some((k) => /\.html?$/i.test(k));
            if (hasHtml) {
              setSelectedLang('html');
              setHtmlPreviewDoc(bundleMultiFileHtmlPreview(latestFiles, latestActiveFile));
            } else if (latestActiveFile) {
              setSelectedLang(detectLanguageFromFilename(latestActiveFile, selectedLang));
            }
          } else if (evt.type === 'published' && evt.url) {
            latestPublishedUrl = String(evt.url);
            setPublishedUrl(latestPublishedUrl);
            if (evt.slug) setPublishedSlug(String(evt.slug));
          } else if (evt.type === 'done') {
            finishedCleanly = true;
            if (evt.files && typeof evt.files === 'object') {
              latestFiles = evt.files;
              setProjectFiles(latestFiles);
            }
            if (evt.activeFile) {
              latestActiveFile = String(evt.activeFile);
              setActiveFile(latestActiveFile);
            }
            if (evt.publishedUrl) {
              latestPublishedUrl = String(evt.publishedUrl);
              setPublishedUrl(latestPublishedUrl);
            }
            if (evt.publishedSlug) {
              setPublishedSlug(String(evt.publishedSlug));
            }

            if (evt.credits) {
              const synced = applyServerCreditsSnapshot(evt.credits);
              if (synced) setNetCredits(synced);
            }

            const hasHtml = Object.keys(latestFiles).some((k) => /\.html?$/i.test(k));
            const nextLang = hasHtml ? 'html' : detectLanguageFromFilename(latestActiveFile, selectedLang);
            setSelectedLang(nextLang);

            setAiMessages((prev) => [
              ...prev,
              {
                id: `m-${Date.now()}`,
                role: 'model',
                text: String(evt.reply || (language === 'ar' ? 'تم التنفيذ بنجاح ✓' : 'Completed successfully ✓')),
                steps: accumulatedSteps.slice(),
                modelVersion: String(evt.modelVersion || evt.model || 'gemini-4-hydrogen'),
                publishedUrl: latestPublishedUrl || undefined,
              },
            ]);

            await runTargetCode(nextLang, latestFiles, latestActiveFile);
          } else if (evt.type === 'error') {
            finishedCleanly = true;
            if (evt.credits) {
              const synced = applyServerCreditsSnapshot(evt.credits);
              if (synced) setNetCredits(synced);
            }
            setAiMessages((prev) => [
              ...prev,
              {
                id: `err-${Date.now()}`,
                role: 'model',
                text: String(evt.error || (language === 'ar' ? 'تعذر إكمال المهمة حالياً.' : 'Could not complete task.')),
                steps: accumulatedSteps.length ? accumulatedSteps.slice() : undefined,
                retryPrompt: promptText,
                error: true,
              },
            ]);
          }
        }
      }

      if (!finishedCleanly) {
        setAiMessages((prev) => [
          ...prev,
          {
            id: `m-${Date.now()}`,
            role: 'model',
            text:
              accumulatedSteps.length > 0
                ? language === 'ar'
                  ? 'تم تنفيذ الخطوات الظاهرة على الملفات ✓'
                  : 'Applied file steps ✓'
                : language === 'ar'
                ? 'انتهت الجلسة قبل اكتمال الرد — يمكنك إعادة المحاولة.'
                : 'Stream ended early — you can retry.',
            steps: accumulatedSteps.length ? accumulatedSteps.slice() : undefined,
            retryPrompt: accumulatedSteps.length === 0 ? promptText : undefined,
            error: accumulatedSteps.length === 0,
          },
        ]);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setAiMessages((prev) => [
          ...prev,
          {
            id: `stop-${Date.now()}`,
            role: 'model',
            text: language === 'ar' ? 'تم إيقاف الوكيل بناءً على طلبك.' : 'Agent stopped by user.',
            steps: accumulatedSteps.length ? accumulatedSteps.slice() : undefined,
          },
        ]);
      } else {
        setAiMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'model',
            text: String(
              err?.message ||
                (language === 'ar'
                  ? 'حدث خطأ أثناء الاتصال بخدمة الذكاء الاصطناعي.'
                  : 'Error connecting to AI service.')
            ),
            retryPrompt: promptText,
            error: true,
          },
        ]);
      }
    } finally {
      abortAgentRef.current = null;
      setAiLoading(false);
      setAiStatus('');
      setLiveSteps([]);
    }
  };
  handleAskGeminiRef.current = handleAskGemini;

  const handleStopAgent = () => {
    abortAgentRef.current?.abort();
  };

  const handleUndoAi = () => {
    if (!undoSnapshot) return;
    setSelectedLang(undoSnapshot.lang);
    setProjectFiles(undoSnapshot.files);
    setActiveFile(undoSnapshot.activeFile);
    setHtmlPreviewDoc(bundleMultiFileHtmlPreview(undoSnapshot.files, undoSnapshot.activeFile));
    setUndoSnapshot(null);
  };

  const handleDownloadSource = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile || activeTemplate.ext;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 300);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const quickAiPrompts =
    language === 'ar'
      ? [
          {
            label: '🛍️ موقع متجر متعدد الملفات + نشر',
            prompt:
              'ابني لي موقع متجر إلكتروني حديث ومتكامل متعدد الملفات (index.html و styles.css و app.js و data/products.js) باللغة العربية مع سلة تسوق تفاعلية، بحث، تصفية حسب التصنيف، ثم انشره كرابط URL مباشر.',
          },
          {
            label: '🎮 لعبة تفاعلية كاملة + نشر',
            prompt:
              'اصنع لي لعبة أركيد تفاعلية متكاملة متعدد الملفات (index.html و styles.css و game.js) مع لوحة نقاط ومستويات ومؤثرات صوتية وتحكم بالكيبورد والماوس، ثم انشرها برابط مباشر.',
          },
          {
            label: '📊 لوحة تحكم احترافية + نشر',
            prompt:
              'صمم لوحة تحكم إدارية احترافية متعدد الملفات (index.html و styles.css و dashboard.js) بإحصائيات ورسوم بيانية تفاعلية وجداول قابلة للفرز ثم انشرها على رابط مباشر.',
          },
          {
            label: '➕ أضف ميزة وصفحة جديدة',
            prompt: 'أضف للمشروع الحالي قسماً وصفحة جديدة مع الحفاظ التام على جميع الملفات والتصميم الموجود، وحدّث الرابط المنشور.',
          },
          {
            label: '⚡ مشروع C++ من ملفات متعددة',
            prompt: 'اكتب برنامج C++20 متكامل واحترافي في ملفات نظيفة مع شرح ما تم بناؤه.',
          },
        ]
      : [
          {
            label: '🛍️ Multi-File Store + Publish URL',
            prompt:
              'Build a complete modern multi-file e-commerce website (index.html, styles.css, app.js, data/products.js) with cart, search, category filter, and publish it to a live URL.',
          },
          {
            label: '🎮 Arcade Game + Publish URL',
            prompt:
              'Create a complete interactive Canvas arcade game split cleanly across index.html, styles.css, and game.js with score, levels, and controls, then publish it.',
          },
          {
            label: '📊 Pro Dashboard + Publish URL',
            prompt:
              'Design an interactive multi-file analytics dashboard (index.html, styles.css, dashboard.js) with charts and live filters, then publish it to a live URL.',
          },
          {
            label: '➕ Add Feature Incrementally',
            prompt: 'Add a new interactive feature/section to the existing project while preserving all existing code, and republish.',
          },
          {
            label: '⚡ C++20 Project',
            prompt: 'Write a clean C++20 program demonstrating algorithms and modern C++.',
          },
        ];

  return (
    <div
      dir={getLanguageDir(language)}
      className={`astravex-app-shell flex-1 flex flex-col overflow-y-auto vortex-smooth-scroll p-4 sm:p-5 ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      <div className="max-w-[1720px] mx-auto w-full space-y-3.5 flex-1 flex flex-col">
        {/* Top Bar */}
        <div
          className={`flex items-center justify-between flex-wrap gap-3 pb-3 border-b ${
            isDark ? 'border-white/10' : 'border-slate-200/80'
          }`}
        >
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-600 dark:text-sky-400">
              <Code2 className="w-4 h-4" />
              <span>
                {language === 'ar'
                  ? 'بيئة Astravex متعددة الملفات + وكيل البرمجة والنشر Gemini 4 Hydrogen'
                  : 'Astravex Multi-File Studio + Gemini 4 Hydrogen Autonomous Agent'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2 flex-wrap">
              <span>{language === 'ar' ? 'استوديو البرمجة والنشر الذكي' : 'AI Multi-File Code & Hosting Studio'}</span>
              <span className="px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-indigo-500/20 to-sky-500/20 border border-sky-400/35 text-sky-700 dark:text-sky-300 text-xs font-extrabold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Gemini 4 Hydrogen Agent</span>
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => void handlePublishSite()}
              disabled={publishing || isOffline}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
              <span>
                {publishedUrl
                  ? language === 'ar' ? 'تحديث الرابط المنشور' : 'Update Published URL'
                  : language === 'ar' ? 'نشر كموقع (URL)' : 'Publish Live URL'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAiOpen((o) => !o)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                aiOpen
                  ? 'bg-sky-600 border-sky-500 text-white'
                  : 'astravex-app-card text-sky-700 dark:text-sky-300'
              }`}
            >
              {aiOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
              <span>{language === 'ar' ? 'الوكيل الذكي' : 'AI Agent'}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".cpp,.cc,.c,.h,.hpp,.py,.html,.htm,.js,.ts,.rs,.go,.java,.php,.rb,.sql,.txt,.json,.css"
              onChange={(e) => void handleOpenLocalFile(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="astravex-app-card flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer text-slate-800 dark:text-slate-200"
            >
              <FolderOpen className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
              <span>{language === 'ar' ? 'إضافة ملف' : 'Import File'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSource}
              className="astravex-app-card flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer text-slate-800 dark:text-slate-200"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{activeFile}</span>
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              className="astravex-app-card px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer text-slate-800 dark:text-slate-200"
            >
              {language === 'ar' ? 'الرئيسية' : 'Home'}
            </button>
          </div>
        </div>

        {/* Live Published Site URL Bar */}
        {publishedUrl && (
          <div
            className={`flex items-center justify-between flex-wrap gap-2 px-4 py-2.5 rounded-xl border ${
              isDark
                ? 'bg-emerald-950/30 border-emerald-500/35 text-emerald-200'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-bold shrink-0">
                {language === 'ar' ? 'رابط الموقع المنشور:' : 'Live Published URL:'}
              </span>
              <code
                dir="ltr"
                className={`text-xs font-mono truncate px-2 py-0.5 rounded ${
                  isDark ? 'bg-black/40 text-emerald-300' : 'bg-white border border-emerald-200 text-emerald-700'
                }`}
              >
                {publishedUrl}
              </code>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyPublishedUrl()}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                  isDark
                    ? 'border-emerald-500/40 hover:bg-emerald-500/20 text-emerald-200'
                    : 'border-emerald-300 bg-white hover:bg-emerald-100 text-emerald-800'
                }`}
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? (language === 'ar' ? 'تم النسخ' : 'Copied') : language === 'ar' ? 'نسخ الرابط' : 'Copy URL'}</span>
              </button>
              {onOpenUrlInNewTab && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenUrlInNewTab(
                      publishedUrl,
                      language === 'ar' ? 'موقع CodeStudio المنشور' : 'Published CodeStudio Site'
                    )
                  }
                  className="flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{language === 'ar' ? 'فتح في تبويب المتصفح' : 'Open in Browser Tab'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Language Picker Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {CODE_TEMPLATES.map((tpl) => {
            const active = selectedLang === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectLanguage(tpl.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'astravex-app-card text-slate-800 dark:text-slate-200'
                }`}
              >
                {tpl.label}
              </button>
            );
          })}
        </div>

        {/* Main Workspace: AI Agent + Multi-File Editor + Live Preview */}
        <div
          className={`grid grid-cols-1 gap-4 flex-1 min-h-[520px] ${
            aiOpen ? 'lg:grid-cols-12' : 'lg:grid-cols-2'
          }`}
        >
          {/* Gemini 4 Hydrogen Autonomous Agent Panel */}
          {aiOpen && (
            <div
              className={`lg:col-span-4 astravex-app-panel rounded-2xl flex flex-col overflow-hidden min-h-[460px] max-h-[720px] ${
                isDark ? 'border-sky-500/30' : 'border-sky-300/70'
              }`}
            >
              <div
                className={`px-3.5 py-3 border-b flex items-center justify-between gap-2 ${
                  isDark ? 'border-white/10 bg-sky-950/25' : 'border-slate-200/80 bg-sky-500/10'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Wand2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-extrabold truncate">Gemini 4 Hydrogen</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold font-mono ${
                          isOffline
                            ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                            : netCredits.remaining <= 5
                            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                            : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        }`}
                        title={
                          language === 'ar'
                            ? 'مرتبط بالإنترنت فقط (حد أقصى 45 كريدت لكل 10 دقائق)'
                            : 'Online-only Net Credits cap (max 45 per 10 min)'
                        }
                      >
                        {isOffline
                          ? language === 'ar'
                            ? 'بدون نت'
                            : 'Offline'
                          : `Net ${netCredits.remaining}/${netCredits.max}`}
                      </span>
                    </div>
                    <div className={`text-[10px] truncate ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                      {language === 'ar' ? 'ينشئ ملفات متعددة ويعدّل وينشر URL' : 'Multi-file agent + live URL publisher'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    value={thinkingMode}
                    onChange={(e) => setThinkingMode(e.target.value as ThinkingModeOption)}
                    title={language === 'ar' ? 'مستوى عمق وزمن تفكير Gemini 4 Hydrogen' : 'Gemini 4 Hydrogen reasoning depth'}
                    className="astravex-app-input px-2 py-1 rounded-lg text-[10px] font-bold outline-none cursor-pointer text-sky-700 dark:text-sky-300"
                  >
                    <option value="auto">{language === 'ar' ? 'تلقائي (يطول حسب الطلب)' : 'Auto Depth'}</option>
                    <option value="xhigh">{language === 'ar' ? 'تفكير عميق جداً (XHigh)' : 'Deep (XHigh)'}</option>
                    <option value="low">{language === 'ar' ? 'سريع (Low)' : 'Fast (Low)'}</option>
                  </select>
                  {undoSnapshot && (
                    <button
                      type="button"
                      onClick={handleUndoAi}
                      className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer shrink-0 ${
                        isDark
                          ? 'border-white/15 hover:bg-white/10 text-slate-200'
                          : 'border-slate-300 hover:bg-slate-100 text-slate-700'
                      }`}
                      title={language === 'ar' ? 'إرجاع جميع الملفات قبل التعديل الأخير' : 'Revert files before last edit'}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{language === 'ar' ? 'تراجع' : 'Undo'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAiMessages([createWelcomeMessage()]);
                      setUndoSnapshot(null);
                      setPublishedUrl('');
                      setPublishedSlug('');
                    }}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer shrink-0 ${
                      isDark
                        ? 'border-white/15 hover:bg-white/10 text-slate-300'
                        : 'border-slate-300 hover:bg-slate-100 text-slate-700'
                    }`}
                    title={language === 'ar' ? 'بدء محادثة جديدة' : 'New fresh chat'}
                  >
                    {language === 'ar' ? 'جديد' : 'New'}
                  </button>
                </div>
              </div>

              {/* Quick AI Prompt Chips */}
              <div
                className={`px-3 py-2 border-b flex items-center gap-1.5 flex-wrap ${
                  isDark ? 'border-white/10 bg-black/15' : 'border-slate-200/80 bg-white/40'
                }`}
              >
                {quickAiPrompts.map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void handleAskGemini(qp.prompt)}
                    className="astravex-app-card px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50 text-slate-800 dark:text-slate-200"
                  >
                    {qp.label}
                  </button>
                ))}
              </div>

              {/* AI Messages Stream */}
              <div ref={aiScrollRef} className="flex-1 overflow-y-auto vortex-smooth-scroll p-3 space-y-2.5">
                {aiMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-3 rounded-xl text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-indigo-600 text-white ms-6'
                        : msg.error
                        ? isDark
                          ? 'bg-rose-950/50 border border-rose-500/40 text-rose-200 me-3'
                          : 'bg-rose-50/90 border border-rose-300 text-rose-900 me-3'
                        : 'astravex-app-card me-3 text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {msg.steps && msg.steps.length > 0 && (
                      <div className="mb-2 space-y-1 border-b border-slate-200/70 dark:border-white/10 pb-2">
                        {msg.steps.map((st, idx) => (
                          <div key={idx} className="flex items-center gap-1.5 text-[11px] text-sky-700 dark:text-sky-300 font-mono">
                            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="truncate">{st.detail}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="whitespace-pre-wrap">{msg.text}</div>

                    {msg.publishedUrl && (
                      <div className="mt-2 pt-2 border-t border-white/10 flex items-center gap-1.5 flex-wrap">
                        {onOpenUrlInNewTab && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenUrlInNewTab(
                                msg.publishedUrl!,
                                language === 'ar' ? 'موقع CodeStudio المنشور' : 'Published CodeStudio Site'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>{language === 'ar' ? 'فتح الموقع المنشور' : 'Open Published Site'}</span>
                          </button>
                        )}
                      </div>
                    )}

                    {msg.error && msg.retryPrompt && (
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={() => {
                          setAiMessages((prev) => prev.filter((m) => m.id !== msg.id));
                          void handleAskGemini(msg.retryPrompt, true);
                        }}
                        className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{language === 'ar' ? 'إعادة المحاولة الآن' : 'Retry now'}</span>
                      </button>
                    )}

                    {msg.modelVersion && (
                      <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono">
                          {msg.modelVersion}
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {aiLoading && (
                  <div
                    className={`p-3 rounded-xl text-xs space-y-2 border ${
                      isDark ? 'bg-[#222433]/80 border-sky-500/30 text-sky-200' : 'bg-sky-50/90 border-sky-300 text-sky-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Loader2 className="w-4 h-4 animate-spin shrink-0 text-sky-500 dark:text-sky-400" />
                        <span className="font-bold truncate">
                          {aiStatus || (language === 'ar' ? 'Gemini 4 Hydrogen يعمل على المشروع...' : 'Agent working...')}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleStopAgent}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer shrink-0"
                      >
                        <Square className="w-2.5 h-2.5 fill-current" />
                        <span>{language === 'ar' ? 'إيقاف' : 'Stop'}</span>
                      </button>
                    </div>
                    {liveSteps.length > 0 && (
                      <div className="space-y-1 border-t border-slate-200/70 dark:border-white/10 pt-2">
                        {liveSteps.map((st, idx) => (
                          <div key={idx} className="flex items-center gap-1.5 text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                            <Check className="w-3 h-3 shrink-0" />
                            <span className="truncate">{st.detail}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* AI Prompt Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAskGemini();
                }}
                className={`p-3 border-t space-y-2 ${isDark ? 'border-white/10 bg-black/15' : 'border-slate-200/80 bg-white/40'}`}
              >
                <div className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleAskGemini();
                      }
                    }}
                    placeholder={
                      language === 'ar'
                        ? 'اطلب أي مشروع بملفات متعددة: موقع، متجر، لعبة، أو أضف ميزة على المشروع الحالي...'
                        : 'Ask for any multi-file site, app, game, or incremental feature...'
                    }
                    className="astravex-app-input flex-1 rounded-xl px-3 py-2 text-xs outline-none resize-none text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    disabled={aiLoading || !aiInput.trim()}
                    className="h-10 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>{language === 'ar' ? 'نفّذ' : 'Build'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Multi-File Explorer + Code Editor */}
          <div
            className={`${aiOpen ? 'lg:col-span-4' : ''} astravex-app-panel rounded-2xl flex flex-col overflow-hidden min-h-[460px]`}
          >
            <div
              className={`flex items-center justify-between px-3.5 py-2 border-b text-xs ${
                isDark ? 'border-white/10 bg-black/20' : 'border-slate-200/80 bg-white/45'
              }`}
            >
              <div className="flex items-center gap-2 font-mono font-bold min-w-0">
                <FolderTree className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
                <span className="truncate">{activeFile}</span>
                <span className="text-[10px] text-slate-600 dark:text-slate-400 shrink-0">({fileNames.length})</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setNewFileOpen((v) => !v)}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    isDark ? 'hover:bg-white/10 text-sky-300' : 'hover:bg-slate-200/70 text-sky-700'
                  }`}
                  title={language === 'ar' ? 'ملف جديد' : 'New file'}
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-200/70 text-slate-700'
                  }`}
                  title="Copy File"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => void handleRunCode()}
                  disabled={running}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                  <span>
                    {hasAnyHtmlFile || selectedLang === 'html'
                      ? language === 'ar' ? 'معاينة' : 'Preview'
                      : language === 'ar' ? 'تشغيل' : 'Run'}
                  </span>
                </button>
              </div>
            </div>

            {/* Project File Tabs Strip */}
            <div
              className={`px-2.5 py-1.5 border-b flex items-center gap-1.5 overflow-x-auto ${
                isDark ? 'border-white/10 bg-black/15' : 'border-slate-200/80 bg-white/35'
              }`}
            >
              {fileNames.map((fname) => {
                const isAct = fname === activeFile;
                return (
                  <div
                    key={fname}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono shrink-0 border transition-colors ${
                      isAct
                        ? 'bg-sky-600 border-sky-500 text-white font-bold'
                        : 'astravex-app-card text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveFile(fname)}
                      className="flex items-center gap-1 cursor-pointer"
                    >
                      <FileCode className="w-3 h-3 shrink-0" />
                      <span>{fname}</span>
                    </button>
                    {fileNames.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFile(fname)}
                        className="opacity-70 hover:opacity-100 cursor-pointer"
                        title={language === 'ar' ? 'حذف الملف' : 'Delete file'}
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Inline New File Input */}
            {newFileOpen && (
              <div
                className={`px-3 py-2 border-b flex items-center gap-2 ${
                  isDark ? 'border-white/10 bg-black/15' : 'border-slate-200/80 bg-white/40'
                }`}
              >
                <input
                  type="text"
                  dir="ltr"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateNewFile();
                  }}
                  placeholder="e.g. pages/about.html or js/utils.js"
                  className="astravex-app-input flex-1 px-2.5 py-1 rounded-lg text-xs font-mono outline-none text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleCreateNewFile}
                  className="px-3 py-1 rounded-lg bg-sky-600 text-white text-xs font-bold cursor-pointer"
                >
                  {language === 'ar' ? 'إنشاء' : 'Add'}
                </button>
              </div>
            )}

            <textarea
              value={code}
              onChange={(e) => {
                const nextVal = e.target.value;
                setProjectFiles((prev) => {
                  const next = { ...prev, [activeFile]: nextVal };
                  if (hasAnyHtmlFile) {
                    setHtmlPreviewDoc(bundleMultiFileHtmlPreview(next, activeFile));
                  }
                  return next;
                });
              }}
              spellCheck={false}
              dir="ltr"
              className={`flex-1 w-full p-4 font-mono text-xs sm:text-sm leading-relaxed outline-none resize-none ${
                isDark ? 'bg-[#0e111b]/80 text-slate-100' : 'bg-white/75 text-slate-900'
              }`}
            />

            {selectedLang !== 'html' && !hasAnyHtmlFile && (
              <div className={`px-4 py-2 border-t flex items-center gap-2 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                <span className="text-[11px] font-mono text-slate-400 shrink-0">stdin:</span>
                <input
                  type="text"
                  value={stdinText}
                  onChange={(e) => setStdinText(e.target.value)}
                  dir="ltr"
                  placeholder="Optional standard input..."
                  className={`flex-1 bg-transparent text-xs font-mono outline-none ${
                    isDark ? 'text-slate-200' : 'text-slate-800'
                  }`}
                />
              </div>
            )}
          </div>

          {/* Live Output / Multi-File Web Preview */}
          <div
            className={`${aiOpen ? 'lg:col-span-4' : ''} astravex-app-panel rounded-2xl flex flex-col overflow-hidden min-h-[460px]`}
          >
            <div
              className={`flex items-center justify-between px-4 py-2.5 border-b text-xs ${
                isDark ? 'border-white/10 bg-black/20' : 'border-slate-200/80 bg-white/45'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {hasAnyHtmlFile || selectedLang === 'html' ? (
                  <Globe className="w-4 h-4 text-sky-500 dark:text-sky-400" />
                ) : (
                  <Terminal className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                )}
                <span>
                  {hasAnyHtmlFile || selectedLang === 'html'
                    ? language === 'ar' ? 'المعاينة المباشرة للمشروع' : 'Live Multi-File Preview'
                    : language === 'ar' ? 'المخرجات (Console / Compiler)' : 'Program Output'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStdout('');
                  setStderr('');
                  setHtmlPreviewDoc(null);
                }}
                className="p-1.5 rounded-lg hover:bg-rose-500/15 text-slate-600 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 cursor-pointer"
                title="Clear Output"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {(hasAnyHtmlFile || selectedLang === 'html') && htmlPreviewDoc ? (
              <iframe
                title="Astravex Multi-File Preview"
                sandbox="allow-scripts allow-forms allow-modals"
                srcDoc={htmlPreviewDoc}
                className="flex-1 w-full bg-white border-0 min-h-[420px]"
              />
            ) : (
              <div
                data-ax-keep-color="1"
                dir="ltr"
                className="flex-1 p-4 font-mono text-xs overflow-auto whitespace-pre-wrap bg-slate-950/90 text-emerald-300"
              >
                {stdout || stderr ? (
                  <>
                    {stdout && <div>{stdout}</div>}
                    {stderr && <div className="text-rose-400 mt-2">{stderr}</div>}
                  </>
                ) : (
                  <div className="text-slate-500">
                    {hasAnyHtmlFile
                      ? 'Ask Gemini 4 Hydrogen to build or modify files, or click Preview...'
                      : `Click "Run" or ask Gemini 4 Hydrogen to build ${activeTemplate.label}...`}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
