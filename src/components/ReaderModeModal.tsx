import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  X,
  Volume2,
  StopCircle,
  Sparkles,
  Loader2,
  ExternalLink,
  Minus,
  Plus,
  Copy,
  Check,
  Clock,
} from 'lucide-react';
import { AppLanguage, WebPageData } from '../types';
import { getLanguageDir } from '../lib/i18n';

type ReaderTheme = 'paper' | 'dark' | 'oled' | 'light';

interface ReaderModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  url: string;
  title: string;
  webData?: WebPageData;
  isDark: boolean;
  language?: AppLanguage;
  onSummarizeWithAi: (articleText: string) => void;
}

export const ReaderModeModal: React.FC<ReaderModeModalProps> = ({
  isOpen,
  onClose,
  url,
  title,
  webData,
  isDark,
  language = 'ar',
  onSummarizeWithAi,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>(isDark ? 'dark' : 'paper');
  const [fontSize, setFontSize] = useState<number>(18);
  const [lineHeight, setLineHeight] = useState<number>(1.85);
  const [loading, setLoading] = useState(false);
  const [extractedTitle, setExtractedTitle] = useState(title);
  const [paragraphs, setParagraphs] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (audioEl) {
        audioEl.pause();
        setAudioEl(null);
      }
      setIsSpeaking(false);
      return;
    }

    const baseParagraphs = (webData?.paragraphs || []).filter((p) => p.trim().length > 20);
    setExtractedTitle(webData?.title || title || url);
    if (baseParagraphs.length >= 3) {
      setParagraphs(baseParagraphs);
      return;
    }

    if (!/^https?:\/\//i.test(url)) {
      setParagraphs(
        baseParagraphs.length
          ? baseParagraphs
          : [
              isAr
                ? 'افتح أي مقال أو موقع ويب لتفعيل وضع القراءة المريح.'
                : 'Open any article or webpage to enable distraction-free Reader Mode.',
            ]
      );
      return;
    }

    let active = true;
    setLoading(true);
    fetch(`/api/scrape?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(7000) })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok || data?.ok === false) {
          throw new Error(data?.error || `HTTP ${r.status}`);
        }
        return data;
      })
      .then((data) => {
        if (!active) return;
        if (data?.title) setExtractedTitle(data.title);
        const list = Array.isArray(data?.paragraphs)
          ? data.paragraphs.filter((p: string) => typeof p === 'string' && p.trim().length > 20)
          : [];
        const markdownParagraphs =
          list.length > 0
            ? list
            : String(data?.markdown || '')
                .split(/\n{2,}/)
                .map((p) => p.replace(/^#+\s*/, '').trim())
                .filter((p) => p.length > 20);
        if (markdownParagraphs.length > 0) {
          setParagraphs(markdownParagraphs);
        } else if (data?.description) {
          setParagraphs([data.description]);
        } else {
          setParagraphs([
            isAr
              ? 'لم يتم العثور على نص مقالي طويل في هذه الصفحة، يمكنك تصفحها في الوضع العادي أو سؤال المساعد الذكي عنها.'
              : 'No long article body was detected on this page.',
          ]);
        }
      })
      .catch(() => {
        if (!active) return;
        setParagraphs(
          baseParagraphs.length
            ? baseParagraphs
            : [isAr ? 'تعذر استخراج نص هذه الصفحة حالياً.' : 'Unable to extract article text right now.']
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, url, title, webData, isAr]);

  const fullText = useMemo(() => paragraphs.join('\n\n'), [paragraphs]);
  const wordCount = useMemo(() => {
    const clean = fullText.trim();
    return clean ? clean.split(/\s+/).length : 0;
  }, [fullText]);
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 190));

  if (!isOpen) return null;

  const themeClasses: Record<ReaderTheme, string> = {
    paper: 'bg-[#f6eed9] text-[#2c2416]',
    light: 'bg-white text-slate-900',
    dark: 'bg-[#121727] text-slate-100',
    oled: 'bg-black text-zinc-100',
  };

  const handleToggleSpeak = async () => {
    if (isSpeaking && audioEl) {
      audioEl.pause();
      setAudioEl(null);
      setIsSpeaking(false);
      return;
    }
    const sample = `${extractedTitle}\n\n${paragraphs.slice(0, 6).join('\n')}`.slice(0, 1300);
    if (!sample.trim()) return;
    setIsSpeaking(true);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: sample, voiceName: 'Kore' }),
      });
      const data = await res.json();
      if (data?.audioBase64) {
        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
        setAudioEl(audio);
        audio.onended = () => {
          setIsSpeaking(false);
          setAudioEl(null);
        };
        await audio.play();
      } else {
        setIsSpeaking(false);
      }
    } catch {
      setIsSpeaking(false);
    }
  };

  return (
    <div dir={dir} className={`fixed inset-0 z-[115] flex flex-col ${themeClasses[readerTheme]} transition-colors`}>
      {/* Reader Control Bar */}
      <div className="px-4 sm:px-8 py-3 border-b border-current/10 flex items-center justify-between gap-3 flex-wrap shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <BookOpen className="w-5 h-5 text-emerald-500 shrink-0" />
          <span className="text-sm font-extrabold">{isAr ? 'وضع القراءة المريح' : 'Reader Mode'}</span>
          <span className="inline-flex items-center gap-1 text-[11px] opacity-70 px-2 py-0.5 rounded-md bg-current/8">
            <Clock className="w-3 h-3" />
            <span>
              {isAr ? `${readingMinutes} دقيقة قراءة · ${wordCount} كلمة` : `${readingMinutes} min read · ${wordCount} words`}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Font Controls */}
          <div className="flex items-center gap-1 rounded-lg border border-current/15 px-1.5 py-1 text-xs">
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(14, s - 2))}
              className="p-1 rounded hover:bg-current/10 cursor-pointer"
              title={isAr ? 'تصغير الخط' : 'Decrease font size'}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono px-1.5 tabular-nums">{fontSize}px</span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(30, s + 2))}
              className="p-1 rounded hover:bg-current/10 cursor-pointer"
              title={isAr ? 'تكبير الخط' : 'Increase font size'}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLineHeight((l) => (l >= 2.1 ? 1.65 : Number((l + 0.2).toFixed(2))))}
            className="px-2.5 py-1.5 rounded-lg border border-current/15 text-xs font-semibold hover:bg-current/10 cursor-pointer"
          >
            {isAr ? 'تباعد الأسطر' : 'Line spacing'}
          </button>

          {/* Themes */}
          <div className="flex items-center gap-1 rounded-lg border border-current/15 p-1">
            {(
              [
                { id: 'paper' as const, label: isAr ? 'ورقي' : 'Paper', swatch: 'bg-[#f6eed9]' },
                { id: 'light' as const, label: isAr ? 'أبيض' : 'White', swatch: 'bg-white' },
                { id: 'dark' as const, label: isAr ? 'ليلي' : 'Dark', swatch: 'bg-[#121727]' },
                { id: 'oled' as const, label: 'OLED', swatch: 'bg-black' },
              ]
            ).map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => setReaderTheme(th.id)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  readerTheme === th.id ? 'bg-indigo-600 text-white' : 'hover:bg-current/10'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full border border-current/30 ${th.swatch}`} />
                <span>{th.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleToggleSpeak()}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              isSpeaking ? 'bg-rose-600 text-white' : 'bg-sky-600 hover:bg-sky-500 text-white'
            }`}
          >
            {isSpeaking ? <StopCircle className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{isSpeaking ? (isAr ? 'إيقاف القراءة' : 'Stop Reading') : isAr ? 'استماع صوتي' : 'Listen'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSummarizeWithAi(
                isAr
                  ? `لخّص لي هذا المقال في أهم النقاط بشكل واضح ومبسط:\n\n${extractedTitle}\n\n${fullText.slice(0, 3200)}`
                  : `Summarize this article clearly in key bullet points:\n\n${extractedTitle}\n\n${fullText.slice(0, 3200)}`
              );
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAr ? 'تلخيص بالذكاء' : 'AI Summary'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(`${extractedTitle}\n${url}\n\n${fullText}`).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="p-1.5 rounded-lg border border-current/15 hover:bg-current/10 cursor-pointer"
            title={isAr ? 'نسخ المقال' : 'Copy article'}
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-current/10 hover:bg-rose-600 hover:text-white text-xs font-bold cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>{isAr ? 'إغلاق' : 'Close'}</span>
          </button>
        </div>
      </div>

      {/* Article Body */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-8">
        <article className="max-w-3xl mx-auto space-y-6">
          <header className="space-y-3 pb-5 border-b border-current/12">
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-snug">{extractedTitle}</h1>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-sky-500 hover:underline break-all"
              dir="ltr"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>{url}</span>
            </a>
          </header>

          {loading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-sm opacity-75">
              <Loader2 className="w-5 h-5 animate-spin text-sky-500" />
              <span>{isAr ? 'جاري تنسيق النص وتنظيف الصفحة من المشتتات...' : 'Formatting article & clearing distractions...'}</span>
            </div>
          ) : (
            <div className="space-y-5" style={{ fontSize: `${fontSize}px`, lineHeight }}>
              {paragraphs.map((p, idx) => (
                <p key={idx} className="opacity-92">
                  {p}
                </p>
              ))}
            </div>
          )}
        </article>
      </div>
    </div>
  );
};
