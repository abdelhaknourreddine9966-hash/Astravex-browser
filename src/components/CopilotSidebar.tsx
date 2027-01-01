import React, { useState, useRef, useEffect } from 'react';
import Markdown from 'react-markdown';
import {
  Sparkles,
  Send,
  X,
  Cpu,
  Mic,
  Volume2,
  BookOpen,
  StopCircle,
  Trash2,
  Copy,
  Check,
  Languages,
  Globe,
  ExternalLink,
  CheckCircle2,
  ShieldCheck,
  UserCheck,
  SlidersHorizontal,
  Compass,
  HelpCircle,
  Eye,
  MousePointerClick,
  Zap,
} from 'lucide-react';
import { AppLanguage, CopilotMessage, GuideStep } from '../types';
import { getLanguageDir } from '../lib/i18n';
import { NetCreditsState } from '../lib/netCredits';

export interface AssistantLiveStatus {
  isDark: boolean;
  vpnEnabled: boolean;
  shieldEnabled: boolean;
  gameMode: boolean;
  accountName: string | null;
  accountSignedIn: boolean;
  currentSiteLabel?: string;
  currentSiteUrl?: string;
}

interface CopilotSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  messages: CopilotMessage[];
  isReplying: boolean;
  onSendMessage: (text: string, highThinking: boolean) => void;
  onSummarizePage: () => void;
  onTranslatePage: () => void;
  onClearMessages: () => void;
  onOpenUrl?: (url: string, explicitTitle?: string, favicon?: string) => void;
  isDark: boolean;
  language?: AppLanguage;
  isOffline?: boolean;
  netCredits?: NetCreditsState;
  liveStatus?: AssistantLiveStatus;
  guideModePreference?: 'coach' | 'auto';
  onToggleGuideModePreference?: () => void;
  onReplayGuideSteps?: (
    steps: GuideStep[],
    fallbackActions?: CopilotMessage['fallbackActions']
  ) => void;
  onRunFallbackActions?: (
    actions: NonNullable<CopilotMessage['fallbackActions']>
  ) => void;
  onQuickBrowserCommand?: (command: 'login' | 'toggle_vpn' | 'toggle_theme' | 'hide_wallpaper' | 'settings') => void;
}

export const CopilotSidebar: React.FC<CopilotSidebarProps> = ({
  isOpen,
  onClose,
  messages,
  isReplying,
  onSendMessage,
  onSummarizePage,
  onTranslatePage,
  onClearMessages,
  onOpenUrl,
  isDark,
  language = 'ar',
  isOffline = false,
  netCredits,
  liveStatus,
  guideModePreference = 'coach',
  onToggleGuideModePreference,
  onReplayGuideSteps,
  onRunFallbackActions,
  onQuickBrowserCommand,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [input, setInput] = useState('');
  const [highThinking, setHighThinking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [isOpen, messages, isReplying]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isReplying) return;
    onSendMessage(input.trim(), highThinking);
    setInput('');
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSpeak = async (text: string, msgId: string) => {
    if (isSpeaking === msgId) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      setIsSpeaking(null);
      return;
    }
    try {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsSpeaking(msgId);
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voiceName: 'Kore' }),
      });
      const data = await res.json();
      const b64 = data.audioBase64 || data.audio;
      const mime = data.mimeType || 'audio/wav';
      if (b64) {
        const src = b64.startsWith('data:') ? b64 : `data:${mime};base64,${b64}`;
        const audio = new Audio(src);
        audioRef.current = audio;
        audio.onended = () => {
          setIsSpeaking(null);
          audioRef.current = null;
        };
        await audio.play();
      } else {
        setIsSpeaking(null);
      }
    } catch {
      setIsSpeaking(null);
    }
  };

  const startVoiceRecording = async () => {
    if (isOffline) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Audio = String(reader.result || '').split(',')[1] || '';
          if (!base64Audio) return;
          setIsTranscribing(true);
          try {
            const res = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64: base64Audio, mimeType: 'audio/webm' }),
            });
            const data = await res.json();
            const spoken = data.transcript || data.text;
            if (spoken) {
              setInput((prev) => (prev ? `${prev} ${spoken}` : spoken));
            }
          } catch {
          } finally {
            setIsTranscribing(false);
          }
        };
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      setIsRecording(false);
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const starterPrompts = isAr
    ? [
        'ابني لي موقع متجر إلكتروني متكامل وانشره كرابط URL مباشر',
        'أين أنا الآن؟ وماذا ترى على شاشتي؟',
        'علّمني خطوة بخطوة كيف أشغّل VPN',
        'أرني بالدائرة كيف أخفي الخلفية أو أحفظ التبويب',
      ]
    : [
        'Build a complete online store website and publish a live URL',
        'Where am I right now? What do you see on my screen?',
        'Guide me step by step to turn on VPN',
        'Show me with the spotlight circle how to hide the wallpaper or bookmark a tab',
      ];

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <aside
      dir={dir}
      className={`vortex-glass-bar fixed inset-y-0 end-0 md:static w-[min(360px,94vw)] md:w-[390px] max-w-[94vw] md:max-w-none shrink-0 flex flex-col border-s z-50 md:z-30 shadow-2xl md:shadow-none overflow-hidden ${
        isDark
          ? 'border-white/12 text-slate-100'
          : 'border-slate-300/80 text-slate-900'
      }`}
    >
      {/* Header */}
      <div
        className={`astravex-app-panel flex items-center justify-between px-3.5 py-3 border-b border-x-0 border-t-0 shrink-0 ${
          isDark ? 'border-white/10' : 'border-slate-200/85'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-sky-500 via-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-sm font-extrabold leading-tight truncate">
                {isAr ? 'مساعد Astravex الذكي' : 'Astravex AI Copilot'}
              </h2>
              {netCredits && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold font-mono tabular-nums shrink-0 ${
                    isOffline
                      ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                      : netCredits.remaining <= 5
                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-400'
                      : isDark
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-emerald-500/15 text-emerald-800 border border-emerald-500/25'
                  }`}
                  title={isAr ? 'الرصيد المرتبط بالإنترنت فقط (حد أقصى 45)' : 'Online-only Net Credits (max 45)'}
                >
                  {isOffline ? (isAr ? 'بدون نت' : 'Offline') : `Net ${netCredits.remaining}/${netCredits.max}`}
                </span>
              )}
            </div>
            <p className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isAr
                ? 'يفهم أي شيء · يتحكم بالمتصفح والحساب · دليل المبتدئ'
                : 'Understands anything · Controls browser & account · Guide'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onClearMessages}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-900/5 text-slate-600 hover:text-slate-900'
            }`}
            title={isAr ? 'محادثة جديدة' : 'New chat'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-900/5 text-slate-600 hover:text-slate-900'
            }`}
            title={isAr ? 'إغلاق المساعد' : 'Close Assistant'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Screen Sight & Browser State Bar */}
      {liveStatus && (
        <div
          className={`px-3 py-2 border-b space-y-1.5 shrink-0 ${
            isDark ? 'border-white/8 bg-white/[0.03] text-slate-300' : 'border-slate-200/80 bg-white/45 text-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-bold">
              <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-emerald-700 dark:text-emerald-400 shrink-0">{isAr ? 'أرى الآن:' : 'Seeing:'}</span>
              <span className="truncate" title={liveStatus.currentSiteUrl || ''}>
                {liveStatus.currentSiteLabel || 'Astravex'}
              </span>
            </div>
            {onToggleGuideModePreference && (
              <button
                type="button"
                onClick={onToggleGuideModePreference}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-extrabold border shrink-0 transition-colors cursor-pointer ${
                  guideModePreference === 'coach'
                    ? isDark
                      ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                      : 'bg-amber-500/15 border-amber-500/35 text-amber-800'
                    : isDark
                    ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-300'
                    : 'bg-indigo-500/15 border-indigo-500/35 text-indigo-800'
                }`}
                title={
                  isAr
                    ? 'التبديل بين إرشادك بالدائرة على الشاشة أو التنفيذ التلقائي مباشرة'
                    : 'Switch between on-screen spotlight guide or direct auto-execution'
                }
              >
                {guideModePreference === 'coach' ? (
                  <>
                    <MousePointerClick className="w-3 h-3" />
                    <span>{isAr ? 'توجيه بالدائرة' : 'Spotlight Guide'}</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3 h-3" />
                    <span>{isAr ? 'تنفيذ تلقائي' : 'Auto Execute'}</span>
                  </>
                )}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 text-[10px] font-semibold overflow-x-auto no-scrollbar">
            <span className="flex items-center gap-1 shrink-0">
              <UserCheck className={`w-3 h-3 ${liveStatus.accountSignedIn ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`} />
              <span>{liveStatus.accountName || (isAr ? 'زائر (بدون حساب)' : 'Guest')}</span>
            </span>
            <span className="opacity-30">•</span>
            <span className={liveStatus.vpnEnabled ? 'text-emerald-700 dark:text-emerald-400 shrink-0' : 'text-slate-500 dark:text-slate-400 shrink-0'}>
              VPN {liveStatus.vpnEnabled ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'مغلق' : 'OFF'}
            </span>
            <span className="opacity-30">•</span>
            <span className={liveStatus.shieldEnabled ? 'text-sky-700 dark:text-sky-400 shrink-0' : 'text-slate-500 dark:text-slate-400 shrink-0'}>
              {isAr ? 'الحماية' : 'Shield'} {liveStatus.shieldEnabled ? (isAr ? 'مفعّلة' : 'ON') : isAr ? 'مغلقة' : 'OFF'}
            </span>
            <span className="opacity-30">•</span>
            <span className="shrink-0">{liveStatus.isDark ? (isAr ? 'ليلي' : 'Dark') : isAr ? 'نهاري' : 'Light'}</span>
          </div>
        </div>
      )}

      {/* Quick Beginner & Page Actions Bar */}
      <div
        className={`p-2 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 ${
          isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-200/75 bg-white/35'
        }`}
      >
        <button
          type="button"
          onClick={() =>
            onSendMessage(
              isAr
                ? 'أنا مبتدئ، اشرح لي أهم مميزات المتصفح وكيف أستخدمها خطوة بخطوة'
                : 'Explain the key browser features and how to use them step by step',
              false
            )
          }
          disabled={isReplying || isOffline}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
            isDark
              ? 'bg-sky-500/15 border-sky-500/30 hover:bg-sky-500/25 text-sky-300'
              : 'bg-sky-500/15 border-sky-500/30 hover:bg-sky-500/25 text-sky-800'
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>{isAr ? 'دليل المبتدئ' : 'Quick Guide'}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onSendMessage(isAr ? 'فعّل درع الحماية وفعّل VPN لحمايتي' : 'Enable Ad Shield and VPN protection', false)
          }
          disabled={isReplying || isOffline}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
            isDark
              ? 'bg-emerald-500/10 border-emerald-500/25 hover:bg-emerald-500/20 text-emerald-300'
              : 'bg-emerald-500/12 border-emerald-500/30 hover:bg-emerald-500/22 text-emerald-800'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{isAr ? 'تفعيل الحماية' : 'Enable Protection'}</span>
        </button>

        <button
          type="button"
          onClick={onSummarizePage}
          disabled={isReplying || isOffline}
          className={`astravex-app-card flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer disabled:opacity-50 ${
            isDark
              ? 'text-indigo-300'
              : 'text-indigo-700'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>{isAr ? 'تلخيص' : 'Summarize'}</span>
        </button>

        <button
          type="button"
          onClick={onTranslatePage}
          disabled={isReplying || isOffline}
          className={`astravex-app-card flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer disabled:opacity-50 ${
            isDark
              ? 'text-sky-300'
              : 'text-sky-700'
          }`}
        >
          <Languages className="w-3.5 h-3.5" />
          <span>{isAr ? 'ترجمة' : 'Translate'}</span>
        </button>

        <button
          type="button"
          onClick={() => setHighThinking((v) => !v)}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors shrink-0 cursor-pointer ${
            highThinking
              ? 'bg-indigo-600 border-indigo-500 text-white'
              : `astravex-app-card ${isDark ? 'text-slate-300' : 'text-slate-700'}`
          }`}
          title={isAr ? 'تفعيل التفكير العميق للأسئلة المعقدة' : 'Enable deep reasoning for complex prompts'}
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>{isAr ? 'تفكير عميق' : 'Deep Think'}</span>
        </button>
      </div>

      {/* Messages List */}
      <div className="flex-1 overflow-y-auto vortex-smooth-scroll p-3.5 space-y-3.5">
        {messages.length <= 1 && (
          <div className="space-y-2 pb-1">
            <div className={`text-[11px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isAr ? 'جرّب أن تقول لي:' : 'Try asking:'}
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {starterPrompts.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSendMessage(p, highThinking)}
                  className={`astravex-app-card text-start text-xs px-3 py-2 rounded-xl cursor-pointer ${
                    isDark
                      ? 'text-slate-200'
                      : 'text-slate-800'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col gap-1.5 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`p-3 rounded-2xl text-xs sm:text-[13px] leading-relaxed max-w-[94%] ${
                msg.role === 'user'
                  ? 'bg-indigo-600 text-white rounded-br-xs shadow-sm'
                  : msg.isError
                  ? isDark
                    ? 'bg-rose-500/15 text-rose-200 border border-rose-500/35 rounded-bl-xs'
                    : 'bg-rose-50/90 text-rose-900 border border-rose-300 rounded-bl-xs'
                  : `astravex-app-card rounded-bl-xs ${isDark ? 'text-slate-100' : 'text-slate-900'}`
              }`}
            >
              {/* Executed Browser / Account Action Confirmations */}
              {msg.executedActions && msg.executedActions.length > 0 && (
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {msg.executedActions.map((act, idx) => {
                    const Icon =
                      act.category === 'account'
                        ? UserCheck
                        : act.category === 'navigation'
                        ? Compass
                        : SlidersHorizontal;
                    return (
                      <div
                        key={idx}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          act.status === 'done'
                            ? isDark
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : isDark
                            ? 'bg-sky-500/15 border-sky-500/35 text-sky-300'
                            : 'bg-sky-50 border-sky-200 text-sky-700'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <Icon className="w-3 h-3 shrink-0 opacity-80" />
                        <span>{act.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {msg.role === 'assistant' ? (
                <div className="prose prose-sm dark:prose-invert max-w-none break-words [&>p]:mb-2 [&>p:last-child]:mb-0 [&>ul]:ps-4 [&>ol]:ps-4">
                  <Markdown>{msg.content}</Markdown>
                </div>
              ) : (
                <p className="whitespace-pre-wrap">{msg.content}</p>
              )}

              {msg.isError && onQuickBrowserCommand && (
                <div className="mt-2.5 pt-2 border-t border-rose-400/25 space-y-1.5">
                  <div className={`text-[10px] font-bold ${isDark ? 'text-amber-300' : 'text-amber-800'}`}>
                    {isAr
                      ? 'أدوات المتصفح المباشرة (تعمل فوراً بدون استهلاك رصيد الذكاء الاصطناعي):'
                      : 'Direct browser tools (work immediately without using Net Credits):'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onQuickBrowserCommand('login')}
                      className="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold cursor-pointer"
                    >
                      {isAr ? 'تسجيل دخول Astravex' : 'Astravex Sign In'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickBrowserCommand('toggle_theme')}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        isDark ? 'bg-white/10 border-white/15 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    >
                      {isAr ? 'تبديل الليلي/النهاري' : 'Toggle Dark/Light'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickBrowserCommand('toggle_vpn')}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        isDark ? 'bg-white/10 border-white/15 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    >
                      {isAr ? 'تبديل VPN' : 'Toggle VPN'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickBrowserCommand('hide_wallpaper')}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        isDark ? 'bg-white/10 border-white/15 text-slate-100' : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    >
                      {isAr ? 'إخفاء/إظهار الخلفية' : 'Show/Hide Wallpaper'}
                    </button>
                  </div>
                </div>
              )}

              {/* Interactive On-Screen Circle Steps Replay & Quick Auto-Execute */}
              {msg.guideSteps && msg.guideSteps.length > 0 && (
                <div className="mt-2.5 pt-2.5 border-t border-white/10 space-y-2">
                  <div className="space-y-1">
                    {msg.guideSteps.map((step, sIdx) => (
                      <div
                        key={sIdx}
                        className={`flex items-start gap-2 text-[11px] px-2 py-1 rounded-lg ${
                          isDark ? 'bg-black/25 text-slate-200' : 'bg-white text-slate-700'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                          {sIdx + 1}
                        </span>
                        <span className="leading-snug">{step.title}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {onReplayGuideSteps && (
                      <button
                        type="button"
                        onClick={() => onReplayGuideSteps(msg.guideSteps!, msg.fallbackActions)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                      >
                        <MousePointerClick className="w-3.5 h-3.5" />
                        <span>
                          {isAr
                            ? `أرني الدائرة على الشاشة (${msg.guideSteps.length})`
                            : `Show Spotlight (${msg.guideSteps.length})`}
                        </span>
                      </button>
                    )}
                    {onRunFallbackActions && msg.fallbackActions && msg.fallbackActions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onRunFallbackActions(msg.fallbackActions!)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          isDark
                            ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-300 hover:bg-indigo-500/30'
                            : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                        }`}
                      >
                        <Zap className="w-3 h-3" />
                        <span>{isAr ? 'نفّذ عني الآن' : 'Execute for me'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {msg.sources && msg.sources.length > 0 && (
                <div className={`mt-2.5 pt-2 border-t space-y-1 ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
                  <div className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-400 flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    <span>{isAr ? 'روابط ومصادر:' : 'Sources & Links:'}</span>
                  </div>
                  {msg.sources.map((src, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => onOpenUrl && onOpenUrl(src.url, src.title)}
                      className="w-full text-start text-[11px] text-sky-700 dark:text-sky-400 hover:underline flex items-center gap-1 truncate cursor-pointer"
                    >
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{src.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {msg.role === 'assistant' && (
              <div className="flex items-center gap-1.5 px-1">
                <button
                  type="button"
                  onClick={() => handleSpeak(msg.content, msg.id)}
                  className={`flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                    isSpeaking === msg.id
                      ? 'bg-indigo-600 text-white'
                      : isDark
                      ? 'bg-white/5 hover:bg-white/10 text-slate-400'
                      : 'bg-slate-900/5 hover:bg-slate-900/10 text-slate-700'
                  }`}
                >
                  <Volume2 className="w-3 h-3" />
                  <span>{isSpeaking === msg.id ? (isAr ? 'إيقاف' : 'Stop') : isAr ? 'استماع' : 'Listen'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopy(msg.content, msg.id)}
                  className={`flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                    isDark
                      ? 'bg-white/5 hover:bg-white/10 text-slate-400'
                      : 'bg-slate-900/5 hover:bg-slate-900/10 text-slate-700'
                  }`}
                >
                  {copiedId === msg.id ? (
                    <Check className="w-3 h-3 text-emerald-500" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedId === msg.id ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                </button>

                <span className={`text-[10px] font-mono tabular-nums ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>{msg.timestamp}</span>
              </div>
            )}
          </div>
        ))}

        {/* Follow-up Suggestion Chips */}
        {!isReplying && lastAssistantMsg?.suggestions && lastAssistantMsg.suggestions.length > 0 && (
          <div className="pt-1 flex flex-wrap gap-1.5">
            {lastAssistantMsg.suggestions.map((sug, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onSendMessage(sug, highThinking)}
                className={`astravex-app-card text-start text-[11px] font-semibold px-2.5 py-1.5 rounded-xl cursor-pointer ${
                  isDark
                    ? 'text-sky-300'
                    : 'text-sky-800'
                }`}
              >
                {sug}
              </button>
            ))}
          </div>
        )}

        {/* Thinking Indicator */}
        {isReplying && (
          <div className="flex items-start">
            <div
              className={`astravex-app-card px-3.5 py-2.5 rounded-2xl rounded-bl-xs flex items-center gap-2 text-xs ${
                isDark
                  ? 'text-sky-300'
                  : 'text-indigo-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 animate-spin" />
              <span>
                {highThinking
                  ? isAr
                    ? 'جاري التفكير العميق وتنفيذ طلبك...'
                    : 'Deep thinking & running your request...'
                  : isAr
                  ? 'جاري الفهم والرد...'
                  : 'Thinking & replying...'}
              </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Box */}
      <form
        onSubmit={handleSubmit}
        className={`astravex-app-panel p-3 border-t border-x-0 border-b-0 shrink-0 ${
          isDark ? 'border-white/10' : 'border-slate-200/80'
        }`}
      >
        <div
          className={`astravex-app-input flex items-center gap-1.5 rounded-xl p-1.5 transition-colors ${
            isDark
              ? 'focus-within:border-sky-400/70'
              : 'focus-within:border-indigo-500'
          }`}
        >
          <button
            type="button"
            onClick={isRecording ? stopVoiceRecording : startVoiceRecording}
            disabled={isTranscribing || isOffline}
            className={`p-2 rounded-lg transition-colors cursor-pointer disabled:opacity-40 ${
              isRecording
                ? 'bg-rose-600 text-white'
                : isDark
                ? 'hover:bg-white/5 text-sky-400'
                : 'hover:bg-slate-100 text-indigo-600'
            }`}
            title={isRecording ? (isAr ? 'إيقاف التسجيل' : 'Stop recording') : isAr ? 'تحدث بالصوت' : 'Voice input'}
          >
            {isRecording ? <StopCircle className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isOffline
                ? isAr
                  ? 'الذكاء الاصطناعي مرتبط بالإنترنت — اتصل أولاً...'
                  : 'AI requires internet connection...'
                : isTranscribing
                ? isAr
                  ? 'جاري تحويل صوتك لنص...'
                  : 'Transcribing your voice...'
                : isAr
                ? 'اسألني أي شيء أو اطلب تغيير أي إعداد في المتصفح أو الحساب...'
                : 'Ask anything or command any browser setting or task...'
            }
            className="flex-1 bg-transparent px-1.5 py-1.5 text-xs sm:text-sm outline-none"
          />

          <button
            type="submit"
            disabled={!input.trim() || isReplying}
            className="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white transition-colors cursor-pointer"
            title={isAr ? 'إرسال' : 'Send'}
          >
            <Send className="w-4 h-4 rtl:rotate-180" />
          </button>
        </div>
      </form>
    </aside>
  );
};
