import React, { useState } from 'react';
import { Sparkles, Image as ImageIcon, Volume2, Download, Loader2, AlertCircle } from 'lucide-react';
import { AppLanguage } from '../types';
import { getLanguageDir } from '../lib/i18n';

interface AILabsViewProps {
  isDark: boolean;
  onNavigateHome: () => void;
  language?: AppLanguage;
}

export const AILabsView: React.FC<AILabsViewProps> = ({ isDark, onNavigateHome, language = 'ar' }) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [activeTab, setActiveTab] = useState<'tts' | 'image'>('tts');

  // Image Generator State
  const [imgPrompt, setImgPrompt] = useState('');
  const [imgQuality, setImgQuality] = useState<'1K' | '2K' | '4K'>('1K');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '9:16'>('1:1');
  const [generatingImg, setGeneratingImg] = useState(false);
  const [generatedImgUrl, setGeneratedImgUrl] = useState('');
  const [imgError, setImgError] = useState('');

  // TTS State
  const [ttsText, setTtsText] = useState('');
  const [selectedVoice, setSelectedVoice] = useState('Kore');
  const [generatingTts, setGeneratingTts] = useState(false);
  const [audioUrl, setAudioUrl] = useState('');
  const [ttsError, setTtsError] = useState('');

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imgPrompt.trim()) return;
    try {
      setGeneratingImg(true);
      setGeneratedImgUrl('');
      setImgError('');
      const res = await fetch('/api/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: imgPrompt, quality: imgQuality, aspectRatio, uiLanguage: language }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.imageUrl) {
        setGeneratedImgUrl(data.imageUrl);
      } else {
        setImgError(data.error || (isAr ? 'تعذر توليد الصورة.' : 'Could not generate image.'));
      }
    } catch (err: any) {
      setImgError(err?.message || (isAr ? 'حدث خطأ أثناء توليد الصورة.' : 'Error generating image.'));
    } finally {
      setGeneratingImg(false);
    }
  };

  const handleGenerateTts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ttsText.trim()) return;
    try {
      setGeneratingTts(true);
      setAudioUrl('');
      setTtsError('');
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: ttsText, voiceName: selectedVoice, uiLanguage: language }),
      });
      const data = await res.json().catch(() => ({}));
      const b64 = data.audioBase64 || data.audio;
      const mime = data.mimeType || 'audio/wav';
      if (res.ok && b64) {
        const url = b64.startsWith('data:') ? b64 : `data:${mime};base64,${b64}`;
        setAudioUrl(url);
        const audio = new Audio(url);
        await audio.play();
      } else {
        setTtsError(data.error || (isAr ? 'تعذر تحويل النص إلى صوت.' : 'Could not synthesize speech.'));
      }
    } catch (err: any) {
      setTtsError(err?.message || (isAr ? 'حدث خطأ أثناء تحويل النص إلى صوت.' : 'Error generating speech.'));
    } finally {
      setGeneratingTts(false);
    }
  };

  return (
    <div
      dir={dir}
      className={`astravex-app-shell flex-1 flex flex-col overflow-y-auto vortex-smooth-scroll p-4 sm:p-8 ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      <div className="max-w-4xl mx-auto w-full space-y-6">
        <div
          className={`flex items-center justify-between pb-4 border-b ${
            isDark ? 'border-white/10' : 'border-slate-300/60'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-400">
              <Sparkles className="w-4 h-4" />
              <span>{isAr ? 'مختبرات الذكاء الاصطناعي المتقدمة' : 'Advanced AI Media Labs'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isAr ? 'استوديو الوسائط والصوت' : 'Media & Voice Studio'}
            </h1>
          </div>
          <button
            onClick={onNavigateHome}
            className="astravex-app-card px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            {isAr ? 'العودة للرئيسية' : 'Back Home'}
          </button>
        </div>

        <div
          className={`flex items-center gap-2 border-b pb-2.5 ${
            isDark ? 'border-white/10' : 'border-slate-300/60'
          }`}
        >
          <button
            onClick={() => setActiveTab('tts')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'tts'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'astravex-app-card'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span>{isAr ? 'تحويل النص إلى صوت (TTS)' : 'Text-to-Speech (TTS)'}</span>
          </button>
          <button
            onClick={() => setActiveTab('image')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'image'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'astravex-app-card'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>{isAr ? 'توليد الصور (Image Gen)' : 'Image Generation'}</span>
          </button>
        </div>

        {activeTab === 'tts' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleGenerateTts}
              className="astravex-app-panel p-6 rounded-2xl space-y-4"
            >
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>{isAr ? 'أدخل النص لتحويله إلى صوت طبيعي' : 'Enter text to synthesize natural speech'}</span>
              </h3>
              <textarea
                value={ttsText}
                onChange={(e) => setTtsText(e.target.value)}
                rows={5}
                placeholder={isAr ? 'اكتب أي نص هنا بالعربية أو الإنجليزية...' : 'Type any text here...'}
                className="astravex-app-input w-full p-3 rounded-xl text-xs sm:text-sm outline-none resize-none"
              />

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {isAr ? 'اختر الصوت' : 'Select Voice'}
                </label>
                <select
                  value={selectedVoice}
                  onChange={(e) => setSelectedVoice(e.target.value)}
                  className="astravex-app-input w-full p-2.5 rounded-xl text-xs outline-none"
                >
                  <option value="Kore">{isAr ? 'Kore (هادئ ومتزن)' : 'Kore (Calm & Balanced)'}</option>
                  <option value="Puck">{isAr ? 'Puck (حيوي)' : 'Puck (Energetic)'}</option>
                  <option value="Fenrir">{isAr ? 'Fenrir (عميق وقوي)' : 'Fenrir (Deep & Bold)'}</option>
                  <option value="Zephyr">{isAr ? 'Zephyr (ناعم)' : 'Zephyr (Smooth)'}</option>
                </select>
              </div>

              {ttsError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{ttsError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={generatingTts}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {generatingTts ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
                <span>{generatingTts ? (isAr ? 'جاري التوليد...' : 'Generating...') : isAr ? 'تحويل النص إلى صوت' : 'Generate Speech'}</span>
              </button>
            </form>

            <div className="astravex-app-panel p-6 rounded-2xl flex flex-col items-center justify-center min-h-[300px]">
              {generatingTts ? (
                <div className="flex flex-col items-center gap-3 text-indigo-600 dark:text-indigo-400">
                  <Loader2 className="w-8 h-8 animate-spin" />
                  <p className="text-xs font-medium">{isAr ? 'جاري معالجة النطق الصوتي...' : 'Processing speech synthesis...'}</p>
                </div>
              ) : audioUrl ? (
                <div className="space-y-4 w-full text-center">
                  <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 font-semibold text-xs">
                    {isAr ? 'تم توليد الملف الصوتي بنجاح' : 'Audio generated successfully'}
                  </div>
                  <audio controls src={audioUrl} className="w-full" />
                  <a
                    href={audioUrl}
                    download="astravex-speech.wav"
                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isAr ? 'تحميل الصوت (WAV)' : 'Download Audio (WAV)'}</span>
                  </a>
                </div>
              ) : (
                <div className="text-center space-y-2 text-slate-600 dark:text-slate-400">
                  <Volume2 className="w-12 h-12 mx-auto opacity-45" />
                  <p className="text-xs">{isAr ? 'سيظهر مشغل الصوت هنا عند إتمام التحويل' : 'Audio player will appear here once ready'}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'image' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form
              onSubmit={handleGenerateImage}
              className="astravex-app-panel p-6 rounded-2xl space-y-4"
            >
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>{isAr ? 'وصف الصورة' : 'Image Prompt'}</span>
              </h3>
              <textarea
                value={imgPrompt}
                onChange={(e) => setImgPrompt(e.target.value)}
                rows={4}
                placeholder={
                  isAr
                    ? 'مثال: مدينة مستقبلية خضراء مع معمار زجاجي عند الغروب...'
                    : 'Example: Futuristic green city with glass architecture at sunset...'
                }
                className="astravex-app-input w-full p-3 rounded-xl text-xs sm:text-sm outline-none resize-none"
              />

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">{isAr ? 'الدقة' : 'Quality'}</label>
                  <select
                    value={imgQuality}
                    onChange={(e: any) => setImgQuality(e.target.value)}
                    className="astravex-app-input w-full p-2.5 rounded-xl text-xs outline-none"
                  >
                    <option value="1K">1K</option>
                    <option value="2K">2K</option>
                    <option value="4K">4K</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">{isAr ? 'نسبة الأبعاد' : 'Aspect Ratio'}</label>
                  <select
                    value={aspectRatio}
                    onChange={(e: any) => setAspectRatio(e.target.value)}
                    className="astravex-app-input w-full p-2.5 rounded-xl text-xs outline-none"
                  >
                    <option value="1:1">1:1</option>
                    <option value="16:9">16:9</option>
                    <option value="9:16">9:16</option>
                  </select>
                </div>
              </div>

              {imgError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{imgError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={generatingImg}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {generatingImg ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{generatingImg ? (isAr ? 'جاري توليد الصورة...' : 'Generating Image...') : isAr ? 'توليد الصورة' : 'Generate Image'}</span>
              </button>
            </form>

            <div className="astravex-app-panel p-6 rounded-2xl flex flex-col items-center justify-center min-h-[300px]">
              {generatingImg ? (
                <div className="flex flex-col items-center gap-3 text-indigo-600 dark:text-indigo-400">
                  <Loader2 className="w-8 h-8 animate-spin" />
                  <p className="text-xs font-medium">{isAr ? 'جاري توليد الصورة...' : 'Generating image...'}</p>
                </div>
              ) : generatedImgUrl ? (
                <div className="space-y-4 w-full">
                  <img
                    src={generatedImgUrl}
                    alt="Generated AI"
                    className="w-full rounded-xl shadow-lg object-contain max-h-[360px]"
                  />
                  <a
                    href={generatedImgUrl}
                    download="astravex-ai-image.png"
                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isAr ? 'تحميل الصورة' : 'Download Image'}</span>
                  </a>
                </div>
              ) : (
                <div className="text-center space-y-2 text-slate-600 dark:text-slate-400">
                  <ImageIcon className="w-12 h-12 mx-auto opacity-45" />
                  <p className="text-xs">{isAr ? 'ستظهر صورتك المُولدة هنا' : 'Your generated image will appear here'}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
