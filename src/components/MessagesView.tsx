import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Hash,
  Home,
  ImagePlus,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Trash2,
  UserPlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { AppLanguage } from '../types';
import { getLanguageDir, getTranslations } from '../lib/i18n';

export interface OfflineGroup {
  id: string;
  name: string;
  code: string;
  description: string;
  createdBy: string;
  createdByAvatar?: string;
  createdAt: string;
}

export interface OfflineMessage {
  id: string;
  groupId: string;
  senderName: string;
  senderAvatar?: string;
  text: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  createdAt: string;
  pendingSync?: boolean;
}

interface MessagesViewProps {
  isDark: boolean;
  isOffline: boolean;
  onNavigateHome: () => void;
  language?: AppLanguage;
}

const LS_GROUPS_KEY = 'vortex_offline_groups_v1';
const LS_MESSAGES_KEY = 'vortex_offline_messages_v1';
const LS_SENDER_KEY = 'vortex_msg_sender_name_v1';
const LS_AVATAR_KEY = 'vortex_msg_sender_avatar_v1';
const BROADCAST_CHANNEL_NAME = 'vortex_offline_groups_v1';

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function makeGroupCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'VTX-';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function mergeGroups(prev: OfflineGroup[], incoming: OfflineGroup[]): OfflineGroup[] {
  const byId = new Map<string, OfflineGroup>();
  const byCode = new Map<string, OfflineGroup>();
  for (const g of prev) {
    if (!g?.id) continue;
    byId.set(g.id, g);
    if (g.code) byCode.set(g.code.toUpperCase(), g);
  }
  for (const g of incoming) {
    if (!g?.id || !g?.name) continue;
    const codeKey = String(g.code || '').toUpperCase();
    if (!byId.has(g.id) && (!codeKey || !byCode.has(codeKey))) {
      byId.set(g.id, g);
      if (codeKey) byCode.set(codeKey, g);
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function mergeMessages(prev: OfflineMessage[], incoming: OfflineMessage[]): OfflineMessage[] {
  const map = new Map<string, OfflineMessage>();
  for (const m of prev) {
    if (m?.id) map.set(m.id, m);
  }
  for (const m of incoming) {
    if (!m?.id || !m?.groupId) continue;
    const existing = map.get(m.id);
    map.set(m.id, {
      ...m,
      pendingSync: existing && existing.pendingSync && m.pendingSync ? true : Boolean(m.pendingSync),
    });
  }
  return Array.from(map.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  isDark,
  isOffline,
  onNavigateHome,
  language = 'ar',
}) => {
  const t = getTranslations(language);
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const defaultSenderName = isAr ? 'مستخدم Astravex' : 'Astravex User';
  const [senderName, setSenderName] = useState<string>(() => {
    try {
      return localStorage.getItem(LS_SENDER_KEY) || (language === 'ar' ? 'مستخدم Astravex' : 'Astravex User');
    } catch {
      return language === 'ar' ? 'مستخدم Astravex' : 'Astravex User';
    }
  });
  const [senderAvatar, setSenderAvatar] = useState<string>(() => {
    try {
      return localStorage.getItem(LS_AVATAR_KEY) || '';
    } catch {
      return '';
    }
  });
  const [groups, setGroups] = useState<OfflineGroup[]>(() =>
    readStorageJson<OfflineGroup[]>(LS_GROUPS_KEY, [])
  );
  const [messages, setMessages] = useState<OfflineMessage[]>(() =>
    readStorageJson<OfflineMessage[]>(LS_MESSAGES_KEY, [])
  );
  const [activeGroupId, setActiveGroupId] = useState<string | null>(() => {
    const initial = readStorageJson<OfflineGroup[]>(LS_GROUPS_KEY, []);
    return initial[0]?.id || null;
  });

  // Modals / forms
  const [modalMode, setModalMode] = useState<null | 'create' | 'join' | 'packet'>(null);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [packetTextInput, setPacketTextInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Composer
  const [draftText, setDraftText] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; dataUrl: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const groupsRef = useRef(groups);
  groupsRef.current = groups;
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  // Persist locally
  useEffect(() => {
    try {
      localStorage.setItem(LS_GROUPS_KEY, JSON.stringify(groups));
    } catch {}
  }, [groups]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_MESSAGES_KEY, JSON.stringify(messages.slice(-1500)));
    } catch {}
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_SENDER_KEY, senderName);
    } catch {}
  }, [senderName]);

  useEffect(() => {
    try {
      if (senderAvatar) {
        localStorage.setItem(LS_AVATAR_KEY, senderAvatar);
      } else {
        localStorage.removeItem(LS_AVATAR_KEY);
      }
    } catch {}
  }, [senderAvatar]);

  useEffect(() => {
    if (!activeGroupId && groups.length > 0) {
      setActiveGroupId(groups[0].id);
    } else if (activeGroupId && !groups.some((g) => g.id === activeGroupId)) {
      setActiveGroupId(groups[0]?.id || null);
    }
  }, [groups, activeGroupId]);

  const broadcastLocal = useCallback((type: string, payload: unknown) => {
    try {
      channelRef.current?.postMessage({ type, payload });
    } catch {}
  }, []);

  // Flush any locally queued groups/messages to local/LAN server when reachable
  const syncWithServer = useCallback(async () => {
    if (isOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    try {
      const res = await fetch('/api/messages/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(1800),
        body: JSON.stringify({
          groups: groupsRef.current,
          messages: messagesRef.current.map(({ pendingSync: _omit, ...rest }) => rest),
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.groups)) {
        setGroups((prev) => mergeGroups(prev, data.groups));
      }
      if (Array.isArray(data?.messages)) {
        setMessages((prev) =>
          mergeMessages(
            prev.map((m) => ({ ...m, pendingSync: false })),
            data.messages.map((m: OfflineMessage) => ({ ...m, pendingSync: false }))
          )
        );
      }
    } catch {
      // Pure offline mode: keep everything safely stored in localStorage & BroadcastChannel
    }
  }, [isOffline]);

  // BroadcastChannel (0-internet instant multi-tab/multi-window sync) + Local Server SSE
  useEffect(() => {
    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channelRef.current = bc;
      bc.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'group:created' && msg.payload) {
          setGroups((prev) => mergeGroups(prev, [msg.payload as OfflineGroup]));
        } else if (msg.type === 'message:created' && msg.payload) {
          setMessages((prev) => mergeMessages(prev, [msg.payload as OfflineMessage]));
        } else if (msg.type === 'sync:bundle' && msg.payload) {
          const b = msg.payload as { groups?: OfflineGroup[]; messages?: OfflineMessage[] };
          if (Array.isArray(b.groups)) setGroups((prev) => mergeGroups(prev, b.groups!));
          if (Array.isArray(b.messages)) setMessages((prev) => mergeMessages(prev, b.messages!));
        }
      };
    }

    let es: EventSource | null = null;
    if (!isOffline && (typeof navigator === 'undefined' || navigator.onLine)) {
      try {
        es = new EventSource('/api/messages/stream');
      es.addEventListener('init', (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          if (Array.isArray(data?.groups)) {
            setGroups((prev) => mergeGroups(prev, data.groups));
          }
          if (Array.isArray(data?.messages)) {
            setMessages((prev) => mergeMessages(prev, data.messages));
          }
        } catch {}
      });
      es.addEventListener('group:created', (ev) => {
        try {
          const g = JSON.parse((ev as MessageEvent).data) as OfflineGroup;
          setGroups((prev) => mergeGroups(prev, [g]));
        } catch {}
      });
      es.addEventListener('message:created', (ev) => {
        try {
          const m = JSON.parse((ev as MessageEvent).data) as OfflineMessage;
          setMessages((prev) => mergeMessages(prev, [{ ...m, pendingSync: false }]));
        } catch {}
      });
        es.addEventListener('sync:updated', (ev) => {
          try {
            const data = JSON.parse((ev as MessageEvent).data);
            if (Array.isArray(data?.groups)) setGroups((prev) => mergeGroups(prev, data.groups));
            if (Array.isArray(data?.messages)) setMessages((prev) => mergeMessages(prev, data.messages));
          } catch {}
        });
      } catch {}
    }

    void syncWithServer();

    return () => {
      try {
        bc?.close();
      } catch {}
      channelRef.current = null;
      try {
        es?.close();
      } catch {}
    };
  }, [syncWithServer, isOffline]);

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === activeGroupId) || null,
    [groups, activeGroupId]
  );

  const activeMessages = useMemo(
    () => (activeGroupId ? messages.filter((m) => m.groupId === activeGroupId) : []),
    [messages, activeGroupId]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, activeGroupId]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newGroupName.trim();
    if (!cleanName) return;
    const cleanSender = senderName.trim() || defaultSenderName;
    const localGroup: OfflineGroup = {
      id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      code: makeGroupCode(),
      description: newGroupDesc.trim(),
      createdBy: cleanSender,
      createdByAvatar: senderAvatar || undefined,
      createdAt: new Date().toISOString(),
    };

    setGroups((prev) => mergeGroups(prev, [localGroup]));
    setActiveGroupId(localGroup.id);
    broadcastLocal('group:created', localGroup);
    setNewGroupName('');
    setNewGroupDesc('');
    setModalMode(null);
    setFeedback({
      type: 'ok',
      text: isAr
        ? `تم إنشاء جروب "${localGroup.name}" بنجاح (الكود: ${localGroup.code}) — يعمل بدون نت.`
        : `Created group "${localGroup.name}" (${localGroup.code}) — works offline.`,
    });

    try {
      await fetch('/api/messages/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(localGroup),
      });
    } catch {}
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = joinCodeInput.trim().toUpperCase();
    if (!cleanCode) return;

    const localMatch = groups.find((g) => g.code.toUpperCase() === cleanCode);
    if (localMatch) {
      setActiveGroupId(localMatch.id);
      setJoinCodeInput('');
      setModalMode(null);
      setFeedback({
        type: 'ok',
        text: isAr ? `تم فتح جروب "${localMatch.name}".` : `Opened group "${localMatch.name}".`,
      });
      return;
    }

    try {
      const res = await fetch('/api/messages/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleanCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.group) {
        setGroups((prev) => mergeGroups(prev, [data.group]));
        setActiveGroupId(data.group.id);
        setJoinCodeInput('');
        setModalMode(null);
        setFeedback({
          type: 'ok',
          text: isAr ? `تم الانضمام إلى جروب "${data.group.name}".` : `Joined group "${data.group.name}".`,
        });
        await syncWithServer();
        return;
      }
    } catch {}

    setFeedback({
      type: 'err',
      text: isAr
        ? 'لم يُعثر على جروب بهذا الكود محلياً — تأكد من الكود أو استورد حزمة الجروب بدون نت.'
        : 'No group found with that code locally — verify the code or import an offline group packet.',
    });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    const cleanText = draftText.trim();
    if (!cleanText && !attachment) return;

    const cleanSender = senderName.trim() || defaultSenderName;
    const msg: OfflineMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      groupId: activeGroup.id,
      senderName: cleanSender,
      senderAvatar: senderAvatar || undefined,
      text: cleanText,
      attachmentName: attachment?.name,
      attachmentDataUrl: attachment?.dataUrl,
      createdAt: new Date().toISOString(),
      pendingSync: true,
    };

    setMessages((prev) => mergeMessages(prev, [msg]));
    broadcastLocal('message:created', msg);
    setDraftText('');
    setAttachment(null);

    try {
      const res = await fetch('/api/messages/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(msg),
      });
      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, pendingSync: false } : m))
        );
      }
    } catch {
      // Remains saved locally in browser + queued for automatic sync
    }
  };

  const handlePickAvatarFile = (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({
        type: 'err',
        text: isAr ? 'يرجى اختيار ملف صورة صالح (PNG / JPG / WebP).' : 'Please select a valid image file (PNG / JPG / WebP).',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) return;
      const img = new Image();
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setSenderAvatar(rawDataUrl.slice(0, 150_000));
          return;
        }
        const minSide = Math.min(img.width, img.height) || 1;
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        setSenderAvatar(compressed);
        setFeedback({
          type: 'ok',
          text: isAr ? 'تم تحديث صورتك المصغرة وحفظها محلياً ✓' : 'Updated and saved your avatar locally ✓',
        });
      };
      img.onerror = () => {
        setFeedback({
          type: 'err',
          text: isAr ? 'تعذرت قراءة ملف الصورة المختار.' : 'Failed to read selected image file.',
        });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handlePickAttachment = (file?: File | null) => {
    if (!file) return;
    if (file.size > 1_500_000) {
      setFeedback({
        type: 'err',
        text: isAr ? 'الحد الأقصى للمرفق بدون نت هو 1.5 ميجابايت.' : 'Offline attachment size limit is 1.5 MB.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({ name: file.name, dataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExportOfflinePacket = async () => {
    const bundle = {
      v: 1,
      exportedAt: new Date().toISOString(),
      groups: activeGroup ? [activeGroup] : groups,
      messages: activeGroup
        ? messages.filter((m) => m.groupId === activeGroup.id)
        : messages,
    };
    const encoded = JSON.stringify(bundle);
    setPacketTextInput(encoded);
    try {
      await navigator.clipboard.writeText(encoded);
      setFeedback({
        type: 'ok',
        text: isAr
          ? 'تم نسخ حزمة المحادثة بدون نت — أرسلها لأي جهاز ليقوم باستيرادها ومشاهدتها.'
          : 'Copied offline chat packet — share it with any device to import and view.',
      });
    } catch {}
  };

  const handleImportOfflinePacket = async () => {
    try {
      const parsed = JSON.parse(packetTextInput.trim());
      const incGroups = Array.isArray(parsed?.groups) ? (parsed.groups as OfflineGroup[]) : [];
      const incMsgs = Array.isArray(parsed?.messages) ? (parsed.messages as OfflineMessage[]) : [];
      if (incGroups.length === 0 && incMsgs.length === 0) {
        setFeedback({
          type: 'err',
          text: isAr ? 'حزمة المزامنة فارغة أو غير صالحة.' : 'Sync packet is empty or invalid.',
        });
        return;
      }
      setGroups((prev) => mergeGroups(prev, incGroups));
      setMessages((prev) => mergeMessages(prev, incMsgs));
      if (incGroups[0]?.id) setActiveGroupId(incGroups[0].id);
      broadcastLocal('sync:bundle', { groups: incGroups, messages: incMsgs });
      setModalMode(null);
      setPacketTextInput('');
      setFeedback({
        type: 'ok',
        text: isAr
          ? `تم استيراد ${incGroups.length} جروب و ${incMsgs.length} رسالة بدون نت.`
          : `Imported ${incGroups.length} group(s) and ${incMsgs.length} offline message(s).`,
      });
      await syncWithServer();
    } catch {
      setFeedback({
        type: 'err',
        text: isAr ? 'صيغة حزمة المزامنة غير صالحة.' : 'Invalid sync packet format.',
      });
    }
  };

  const copyGroupCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {}
  };

  return (
    <div
      dir={dir}
      className={`astravex-app-shell h-full w-full flex overflow-hidden ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      {/* Left/Right Groups Sidebar (264px fixed) */}
      <aside
        className={`astravex-app-panel w-[264px] shrink-0 border-0 border-e flex flex-col ${
          isDark ? 'border-white/10' : 'border-slate-200/80'
        }`}
      >
        <div className={`p-4 border-b space-y-3 ${isDark ? 'border-white/10' : 'border-slate-200/80'}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4 text-sky-500 dark:text-sky-400" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-bold truncate">{t.offlineMessages}</h1>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1">
                  {isOffline ? <WifiOff className="w-3 h-3 text-amber-500 dark:text-amber-400" /> : null}
                  <span>
                    {isOffline
                      ? isAr
                        ? 'وضع بدون نت (محلي + حزم)'
                        : 'Offline Mode (Local + Packets)'
                      : isAr
                      ? 'نشط محلياً وعلى الشبكة'
                      : 'Active Locally & on LAN'}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onNavigateHome}
              title={t.home}
              className="astravex-app-card p-1.5 rounded-lg transition-colors cursor-pointer text-slate-700 dark:text-slate-300"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] text-slate-600 dark:text-slate-400">{t.profileAvatarLabel}</label>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handlePickAvatarFile(e.target.files?.[0] || null);
                e.target.value = '';
              }}
            />
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                title={t.pickAvatarBtn}
                className="w-10 h-10 rounded-full bg-sky-500/20 border border-sky-400/40 flex items-center justify-center shrink-0 overflow-hidden cursor-pointer hover:border-sky-300 transition-colors"
              >
                {senderAvatar ? (
                  <img src={senderAvatar} alt={senderName} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xs font-extrabold text-sky-300">
                    {(senderName.trim() || 'V').slice(0, 2).toUpperCase()}
                  </span>
                )}
              </button>
              <div className="flex-1 min-w-0 space-y-1">
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder={t.senderNameLabel}
                  className="astravex-app-input w-full px-2.5 py-1.5 rounded-lg text-xs outline-none text-slate-900 dark:text-white"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="astravex-app-card flex-1 py-1 px-2 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer text-indigo-700 dark:text-sky-300"
                  >
                    <ImagePlus className="w-3 h-3" />
                    <span>{t.pickAvatarBtn}</span>
                  </button>
                  {senderAvatar && (
                    <button
                      type="button"
                      onClick={() => setSenderAvatar('')}
                      title={t.removeAvatarBtn}
                      className="py-1 px-2 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{t.removeAvatarBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setModalMode('create')}
              className="py-2 px-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.createGroup}</span>
            </button>
            <button
              type="button"
              onClick={() => setModalMode('join')}
              className="astravex-app-card py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors text-slate-800 dark:text-slate-200"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{t.joinByCode}</span>
            </button>
          </div>
        </div>

        {/* Groups List */}
        <div className="flex-1 overflow-y-auto vortex-smooth-scroll p-2.5 space-y-1.5">
          {groups.length === 0 ? (
            <div className="p-4 text-center space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <Users className="w-8 h-8 mx-auto text-slate-500" />
              <p className="leading-relaxed">
                {isAr
                  ? 'لا توجد جروبات بعد. أنشئ جروباً جديداً الآن وأرسل الرسائل بدون نت.'
                  : 'No groups yet. Create a new group now and chat offline.'}
              </p>
            </div>
          ) : (
            groups.map((grp) => {
              const selected = grp.id === activeGroupId;
              const count = messages.filter((m) => m.groupId === grp.id).length;
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setActiveGroupId(grp.id)}
                  className={`w-full text-start p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    selected
                      ? 'bg-sky-500/20 border-sky-500/50 text-sky-950 dark:text-white'
                      : 'astravex-app-card text-slate-800 dark:text-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
                      <span className="truncate">{grp.name}</span>
                    </div>
                    <div className="text-[10px] text-slate-600 dark:text-slate-400 font-mono mt-0.5 tabular-nums" dir="ltr">
                      {grp.code}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-md bg-slate-900/10 dark:bg-black/30 text-slate-700 dark:text-slate-300 shrink-0">
                    {count}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Offline Packet Sync Footer */}
        <div className={`p-3 border-t space-y-1.5 ${isDark ? 'border-white/10' : 'border-slate-200/80'}`}>
          <button
            type="button"
            onClick={() => setModalMode('packet')}
            className={`w-full py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              isDark
                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/35 text-emerald-300'
                : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-400/50 text-emerald-800'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'مزامنة حزم بدون نت' : 'Offline Packet Sync'}</span>
          </button>
          <button
            type="button"
            onClick={() => void syncWithServer()}
            className="w-full py-1.5 px-3 rounded-lg text-[11px] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{isAr ? 'تحديث الشبكة المحلية LAN' : 'Sync Local LAN'}</span>
          </button>
        </div>
      </aside>

      {/* Main Conversation Workspace */}
      <section className="flex-1 flex flex-col min-w-0">
        {feedback && (
          <div
            className={`px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 border-b ${
              feedback.type === 'ok'
                ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-200'
                : 'bg-amber-950/60 border-amber-500/30 text-amber-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="p-1 hover:bg-white/10 rounded">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {!activeGroup ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="astravex-app-panel max-w-md w-full rounded-2xl p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center mx-auto">
                <Users className="w-6 h-6 text-sky-500" />
              </div>
              <h2 className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {t.offlineMessages} (astravex://message)
              </h2>
              <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {isAr
                  ? 'أنشئ جروبات محلية وأرسل الرسائل والملفات بدون إنترنت عبر التبويبات أو أجهزة الشبكة المحلية.'
                  : 'Create local groups and send messages or attachments offline across tabs or nearby LAN devices.'}
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalMode('create')}
                  className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.createGroup}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode('join')}
                  className="astravex-app-card px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer text-slate-800 dark:text-slate-200"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{t.joinByCode}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Group Header */}
            <header className="vortex-glass-bar px-5 py-3.5 border-b flex items-center justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <h2 className="text-sm font-bold flex items-center gap-2 truncate">
                  <Hash className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />
                  <span className="truncate">{activeGroup.name}</span>
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                  {activeGroup.description || (isAr ? `أنشئ بواسطة ${activeGroup.createdBy}` : `Created by ${activeGroup.createdBy}`)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void copyGroupCode(activeGroup.code)}
                  title={isAr ? 'نسخ كود الجروب لمشاركته' : 'Copy group code to share'}
                  className="astravex-app-card px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer text-indigo-700 dark:text-sky-300"
                >
                  {copiedCode === activeGroup.code ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span dir="ltr">{activeGroup.code}</span>
                </button>
              </div>
            </header>

            {/* Messages Timeline */}
            <div className="flex-1 overflow-y-auto vortex-smooth-scroll px-5 py-4 space-y-3">
              {activeMessages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center">
                  <div className="space-y-2 max-w-sm">
                    <MessageSquare className="w-9 h-9 text-slate-500 mx-auto" />
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {isAr ? 'لا توجد رسائل في هذا الجروب بعد' : 'No messages in this group yet'}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {isAr
                        ? 'اكتب أول رسالة في الأسفل — تُحفظ فوراً بدون إنترنت وتُشارك عبر الشبكة المحلية أو حزم الأوفلاين.'
                        : 'Write the first message below — saved instantly offline and synced over LAN or offline packets.'}
                    </p>
                  </div>
                </div>
              ) : (
                activeMessages.map((msg) => {
                  const isMine = msg.senderName === (senderName.trim() || defaultSenderName);
                  const avatarSrc = msg.senderAvatar || (isMine ? senderAvatar : '');
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 border space-y-1.5 ${
                          isMine
                            ? isDark
                              ? 'bg-sky-600/20 border-sky-500/35 text-slate-100'
                              : 'bg-sky-500/12 border-sky-400/40 text-slate-900'
                            : 'astravex-app-card text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4 text-[11px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-6 h-6 rounded-full bg-sky-500/20 border border-sky-400/35 flex items-center justify-center shrink-0 overflow-hidden">
                              {avatarSrc ? (
                                <img
                                  src={avatarSrc}
                                  alt={msg.senderName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className={`text-[10px] font-bold ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                                  {(msg.senderName || 'V').slice(0, 1).toUpperCase()}
                                </span>
                              )}
                            </div>
                            <span className={`font-bold truncate ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>{msg.senderName}</span>
                          </div>
                          <span className="text-slate-400 font-mono tabular-nums shrink-0" dir="ltr">
                            {new Date(msg.createdAt).toLocaleTimeString('en-GB', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                            {msg.pendingSync ? (isAr ? ' · محلي' : ' · Local') : ''}
                          </span>
                        </div>
                        {msg.text && (
                          <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                            {msg.text}
                          </p>
                        )}
                        {msg.attachmentDataUrl && (
                          <div className="pt-1">
                            {msg.attachmentDataUrl.startsWith('data:image/') ? (
                              <img
                                src={msg.attachmentDataUrl}
                                alt={msg.attachmentName || 'Image'}
                                className="max-h-60 rounded-xl border border-white/10 object-contain"
                              />
                            ) : (
                              <a
                                href={msg.attachmentDataUrl}
                                download={msg.attachmentName || 'attachment'}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/30 border border-white/10 text-xs text-sky-300 hover:text-white"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>{msg.attachmentName || (isAr ? 'ملف مرفق' : 'Attachment')}</span>
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSendMessage}
              className="vortex-glass-bar p-3.5 border-t space-y-2 shrink-0"
            >
              {attachment && (
                <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-sky-500/15 border border-sky-400/35 text-xs text-sky-900 dark:text-sky-200">
                  <span className="truncate">{attachment.name}</span>
                  <button type="button" onClick={() => setAttachment(null)} className="p-0.5 hover:bg-black/10 dark:hover:bg-white/10 rounded">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => handlePickAttachment(e.target.files?.[0] || null)}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title={isAr ? 'إرفاق صورة أو ملف (بدون نت)' : 'Attach image or file (offline)'}
                  className="astravex-app-card p-2.5 rounded-xl cursor-pointer transition-colors text-slate-700 dark:text-slate-300"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder={
                    isAr
                      ? `أرسل رسالة إلى #${activeGroup.name} بدون نت...`
                      : `Message #${activeGroup.name} offline...`
                  }
                  className="astravex-app-input flex-1 px-4 py-2.5 rounded-xl text-xs outline-none text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>{t.sendBtn}</span>
                </button>
              </div>
            </form>
          </>
        )}
      </section>

      {/* Modals: Create / Join / Offline Packet Sync */}
      {modalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div className="vortex-glass-popover max-w-md w-full rounded-2xl border border-slate-300/80 dark:border-white/15 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {modalMode === 'create'
                  ? t.createGroup
                  : modalMode === 'join'
                    ? t.joinByCode
                    : isAr
                      ? 'مزامنة حزم بدون نت'
                      : 'Offline Packet Sync'}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalMode === 'create' && (
              <form onSubmit={handleCreateGroup} className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                    {isAr ? 'اسم الجروب' : 'Group Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder={isAr ? 'فريق العمل المحلي...' : 'Local Team...'}
                    className="astravex-app-input w-full px-3 py-2 rounded-xl text-xs outline-none text-slate-900 dark:text-white"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                    {isAr ? 'الوصف (اختياري)' : 'Description (optional)'}
                  </label>
                  <input
                    type="text"
                    value={newGroupDesc}
                    onChange={(e) => setNewGroupDesc(e.target.value)}
                    placeholder={isAr ? 'محادثة محلية بدون نت' : 'Offline local chat'}
                    className="astravex-app-input w-full px-3 py-2 rounded-xl text-xs outline-none text-slate-900 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  {t.createGroup}
                </button>
              </form>
            )}

            {modalMode === 'join' && (
              <form onSubmit={handleJoinByCode} className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                    {isAr ? 'كود الجروب' : 'Group Code'}
                  </label>
                  <input
                    type="text"
                    required
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="e.g. VTX-4A9C"
                    dir="ltr"
                    className="astravex-app-input w-full px-3 py-2 rounded-xl text-xs font-mono outline-none text-slate-900 dark:text-white"
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  {t.joinByCode}
                </button>
              </form>
            )}

            {modalMode === 'packet' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isAr
                    ? 'صدّر أو الصق حزمة المحادثة لمشاركتها عبر الأجهزة بدون إنترنت.'
                    : 'Export or paste a chat packet to share conversations across offline devices.'}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleExportOfflinePacket()}
                    className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    {isAr ? 'تصدير ونسخ الحزمة' : 'Export & Copy Packet'}
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={packetTextInput}
                  onChange={(e) => setPacketTextInput(e.target.value)}
                  placeholder={isAr ? 'الصق نص حزمة المزامنة (JSON) هنا...' : 'Paste chat packet JSON here...'}
                  dir="ltr"
                  className="astravex-app-input w-full p-2.5 rounded-xl text-[11px] font-mono outline-none text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => void handleImportOfflinePacket()}
                  className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  {isAr ? 'استيراد ودمج بدون نت' : 'Import & Merge Offline'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
