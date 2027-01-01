import { AppLanguage } from '../types';

export interface LanguageOption {
  code: AppLanguage;
  name: string;
  nativeName: string;
  dir: 'rtl' | 'ltr';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
  { code: 'fr', name: 'French', nativeName: 'Français', dir: 'ltr' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', dir: 'ltr' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', dir: 'ltr' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', dir: 'ltr' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', dir: 'ltr' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', dir: 'ltr' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', dir: 'ltr' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', dir: 'ltr' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', dir: 'ltr' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', dir: 'ltr' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', dir: 'ltr' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', dir: 'rtl' },
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', dir: 'rtl' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', dir: 'ltr' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', dir: 'ltr' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', dir: 'ltr' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', dir: 'ltr' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', dir: 'ltr' },
];

export function getLanguageDir(lang: AppLanguage): 'rtl' | 'ltr' {
  return lang === 'ar' || lang === 'ur' || lang === 'fa' ? 'rtl' : 'ltr';
}

export interface TranslationDict {
  home: string;
  newTab: string;
  omniboxPlaceholder: string;
  back: string;
  forward: string;
  reload: string;
  bookmarks: string;
  history: string;
  downloads: string;
  plugins: string;
  chromeStore: string;
  settings: string;
  games3d: string;
  cloudGaming: string;
  videoLibrary: string;
  offlineMessages: string;
  flags: string;
  devTools: string;
  printPage: string;
  screenShare: string;
  stopScreenShare: string;
  captureShot: string;
  savePage: string;
  copyLink: string;
  findInPage: string;
  zoomLabel: string;
  fullscreen: string;
  exitFullscreen: string;
  clearHistory: string;
  lightMode: string;
  darkMode: string;
  online: string;
  offline: string;
  connect: string;
  disconnect: string;
  languageTitle: string;
  languageDesc: string;
  settingsTitle: string;
  pluginsTitle: string;
  pluginsSearchPlaceholder: string;
  pluginsSearchBtn: string;
  installInVortex: string;
  installedRemove: string;
  allOfflinePlayable: string;
  videoOfflineNotice: string;
  profileAvatarLabel: string;
  pickAvatarBtn: string;
  removeAvatarBtn: string;
  senderNameLabel: string;
  createGroup: string;
  joinByCode: string;
  sendBtn: string;
  offlineSitesOnlyTitle: string;
  offlineSitesOnlyDesc: string;
  retryBtn: string;
  fastEngine: string;
  independentEngine: string;
  independentEngineTitle: string;
  independentEngineDesc: string;
  switchToFastEngine: string;
  returnHome: string;
  loadingTimeoutHome: string;
  loadingPageLabel: string;
  screenSharePromptTitle: string;
  screenSharePromptDesc: string;
  allowScreenShare: string;
  notificationsConfirmTitle: string;
  notificationsConfirmQuestion: string;
  allowNotifications: string;
  deny: string;
  downloadChromeExt: string;
  chromeExtTitle: string;
  chromeExtDesc: string;
  shortcutNew: string;
  privacyReport: string;
  liveWeather: string;
  bingNewsTitle: string;
  themeCustomizeTitle: string;
  themeCustomizeDesc: string;
  engineSectionTitle: string;
  engineSectionDesc: string;
  desktopMode: string;
  mobileMode: string;
  autoPlatformPc: string;
  autoPlatformMobile: string;
  pureOfflineVideoDesc: string;
  braveSearch: string;
  vpnLabel: string;
  freeVpn: string;
  proVpn: string;
  vpnConnected: string;
  vpnDisconnected: string;
  vpnNodeLabel: string;
  noAccountRequired: string;
  readerMode: string;
  exitReaderMode: string;
  crossPlatformTitle: string;
  crossPlatformDesc: string;
  braveEngine: string;
  braveEngineDesc: string;
  duckDuckGoSearch: string;
  memorySaver: string;
  sleepIdleTabs: string;
  tabSleepingLabel: string;
  splitView: string;
  closeSplitView: string;
  liteBoost: string;
  liteBoostActive: string;
  blockScriptsSite: string;
  glassStyleLabel: string;
}

const AR: TranslationDict = {
  home: 'الرئيسية',
  newTab: 'علامة تبويب جديدة',
  omniboxPlaceholder: 'ابحث في Astravex أو أدخل رابط الموقع... (Ctrl+L)',
  back: 'السابق',
  forward: 'التالي',
  reload: 'تحديث الصفحة',
  bookmarks: 'المفضلة',
  history: 'سجل التصفح',
  downloads: 'التنزيلات',
  plugins: 'متجر وإضافات Astravex',
  chromeStore: 'سوق Chrome الإلكتروني المباشر',
  settings: 'الإعدادات واللغة والثيم',
  games3d: 'ألعاب 3D بدون نت',
  cloudGaming: 'Cloud Gaming السحابي',
  videoLibrary: 'مكتبة الفيديو 4K (بالنت وبدون نت)',
  offlineMessages: 'رسائل وجروبات بدون نت',
  flags: 'Astravex Flags المتقدمة',
  devTools: 'أدوات المطور (DevTools)',
  printPage: 'طباعة الصفحة',
  screenShare: 'مشاركة الشاشة (Screen Share)',
  stopScreenShare: 'إيقاف مشاركة الشاشة',
  captureShot: 'التقاط لقطة شاشة',
  savePage: 'حفظ الصفحة الحالية',
  copyLink: 'نسخ ومشاركة الرابط',
  findInPage: 'البحث داخل الصفحة',
  zoomLabel: 'التكبير',
  fullscreen: 'ملء الشاشة',
  exitFullscreen: 'إنهاء ملء الشاشة',
  clearHistory: 'مسح سجل التصفح',
  lightMode: 'الوضع الأبيض الفاتح',
  darkMode: 'الوضع الليلي',
  online: 'متصل',
  offline: 'غير متصل',
  connect: 'اتصال',
  disconnect: 'إلغاء الاتصال',
  languageTitle: 'لغة واجهة المتصفح (Multi-Language)',
  languageDesc: 'اختر لغة القوائم والأدوات واتجاه الواجهة فوراً (RTL / LTR)',
  settingsTitle: 'إعدادات متصفح Astravex والهاردوير',
  pluginsTitle: 'متجر وإدارة إضافات Astravex',
  pluginsSearchPlaceholder: 'ابحث عن أي إضافة (مثل: uBlock, Grammarly, Tampermonkey, Momentum)...',
  pluginsSearchBtn: 'بحث',
  installInVortex: 'تثبيت في Astravex',
  installedRemove: 'مثبتة (إزالة)',
  allOfflinePlayable: 'تشغيل الكل بدون نت ✓',
  videoOfflineNotice: 'مكتبة فيديو بدون نت 100%: شغّل جميع الفيديوهات المعروضة هنا فوراً بالمعالج وكرت الشاشة بدون إنترنت وبدون الحاجة للحفظ المسبق.',
  profileAvatarLabel: 'صورتك واسمك في الجروب',
  pickAvatarBtn: 'صورة من الملفات',
  removeAvatarBtn: 'إزالة',
  senderNameLabel: 'اسمك في الجروب',
  createGroup: 'إنشاء جروب',
  joinByCode: 'انضمام بكود',
  sendBtn: 'إرسال',
  offlineSitesOnlyTitle: 'المواقع الخارجية تحتاج اتصالاً بالإنترنت',
  offlineSitesOnlyDesc: 'تصفح المواقع عبر البروكسي يتطلب إنترنت، بينما يمكنك تشغيل مكتبة الفيديو والألعاب والرسائل بدون نت الآن.',
  retryBtn: 'إعادة التحقق',
  fastEngine: 'تصفح Astravex السريع',
  independentEngine: 'Astravex PC',
  independentEngineTitle: 'Astravex PC مفعّل',
  independentEngineDesc: 'تصفح خفيف وسريع للكمبيوتر.',
  switchToFastEngine: 'العودة',
  returnHome: 'العودة للشاشة الرئيسية',
  loadingTimeoutHome: 'طال التحميل كثيراً — تم إعادتك إلى الشاشة الرئيسية.',
  loadingPageLabel: 'جاري تحميل الصفحة...',
  screenSharePromptTitle: 'طلب مشاركة الشاشة',
  screenSharePromptDesc: 'يرغب الموقع في مشاركة شاشتك ليظهر فوق كل الشاشات. هل تريد السماح بذلك؟',
  allowScreenShare: 'السماح بمشاركة الشاشة',
  notificationsConfirmTitle: 'طلب تفعيل الإشعارات',
  notificationsConfirmQuestion: 'هل أنت متأكد من تفعيل الإشعارات؟',
  allowNotifications: 'نعم، تفعيل الإشعارات',
  deny: 'إلغاء / رفض',
  downloadChromeExt: 'تنزيل إضافة Chrome (التبويب الجديد .zip)',
  chromeExtTitle: 'إضافة متصفح Chrome (New Tab MV3)',
  chromeExtDesc: 'حوّل متصفح Astravex إلى إضافة Chrome رسمية تفتح تلقائياً في صفحة التبويب الجديد عبر manifest.json و index.html.',
  shortcutNew: 'اختصار جديد',
  privacyReport: 'تقرير الخصوصية والحماية',
  liveWeather: 'الطقس المباشر',
  bingNewsTitle: 'أخبار Bing المباشرة',
  themeCustomizeTitle: 'تخصيص ثيم Astravex والوضع الأبيض',
  themeCustomizeDesc: 'بدّل بين الوضع الأبيض الفاتح والوضع الليلي وألوان المتصفح والخلفية',
  engineSectionTitle: 'إعدادات الكمبيوتر وإضافات التصدير',
  engineSectionDesc: 'تفعيل هوية سطح المكتب وتصدير المتصفح كإضافة Chrome أو حزمة Tauri لسطح المكتب.',
  desktopMode: 'وضع سطح المكتب (PC)',
  mobileMode: 'وضع الجوال السريع',
  autoPlatformPc: 'منصة كمبيوتر (PC) تلقائياً',
  autoPlatformMobile: 'منصة جوال تلقائياً',
  pureOfflineVideoDesc: 'كل الفيديوهات تعمل بدون إنترنت وبمشغل GPU مباشر بدون حفظ مسبق.',
  braveSearch: 'بحث الويب',
  vpnLabel: 'Astravex VPN المدمج',
  freeVpn: 'VPN مجاني',
  proVpn: 'VPN برو (Multi-Hop)',
  vpnConnected: 'متصل ومشفّر',
  vpnDisconnected: 'متوقف',
  vpnNodeLabel: 'خادم النفق',
  noAccountRequired: 'بدون حساب أو تسجيل',
  readerMode: 'وضع القراءة',
  exitReaderMode: 'الخروج من وضع القراءة',
  crossPlatformTitle: 'يعمل على جميع الأجهزة والأنظمة',
  crossPlatformDesc: 'Windows · macOS · Linux · Android · iPhone · iPad بدون قيود وبدون الحاجة لحساب.',
  braveEngine: 'Astravex Shield',
  braveEngineDesc: 'حماية مدمجة لحجب الإعلانات والمتتبعات وترقية HTTPS تلقائياً.',
  duckDuckGoSearch: 'بحث الويب',
  memorySaver: 'موفّر الذاكرة وتجميد التبويبات',
  sleepIdleTabs: 'تجميد التبويبات الخلفية',
  tabSleepingLabel: 'تبويب مجمّد لتوفير الرام',
  splitView: 'عرض منقسم',
  closeSplitView: 'إغلاق الانقسام',
  liteBoost: 'خفيف-آمن',
  liteBoostActive: 'خفيف-آمن مفعّل ✓',
  blockScriptsSite: 'حظر السكربتات (لهذا الموقع)',
  glassStyleLabel: 'شفافية زجاجية فائقة (Firefox Glass)',
};

const EN: TranslationDict = {
  home: 'Home',
  newTab: 'New Tab',
  omniboxPlaceholder: 'Search Astravex or enter any URL (auto-opens on paste)... (Ctrl+L)',
  back: 'Back',
  forward: 'Forward',
  reload: 'Reload',
  bookmarks: 'Bookmarks',
  history: 'History',
  downloads: 'Downloads',
  plugins: 'Astravex Extensions & Store',
  chromeStore: 'Chrome Web Store Direct',
  settings: 'Settings, Language & Theme',
  games3d: 'Offline 3D Games',
  cloudGaming: 'Cloud Gaming',
  videoLibrary: '4K Video Library (Online & Offline)',
  offlineMessages: 'Offline Messages & Groups',
  flags: 'Advanced Astravex Flags',
  devTools: 'Developer Tools (DevTools)',
  printPage: 'Print Page',
  screenShare: 'Share Screen',
  stopScreenShare: 'Stop Sharing',
  captureShot: 'Take Screenshot',
  savePage: 'Save Current Page',
  copyLink: 'Copy & Share Link',
  findInPage: 'Find in Page',
  zoomLabel: 'Zoom',
  fullscreen: 'Fullscreen',
  exitFullscreen: 'Exit Fullscreen',
  clearHistory: 'Clear Browsing History',
  lightMode: 'Light (White) Mode',
  darkMode: 'Dark Mode',
  online: 'Online',
  offline: 'Offline',
  connect: 'Connect',
  disconnect: 'Go Offline',
  languageTitle: 'Browser Language (Multi-Language)',
  languageDesc: 'Switch menus, tools, and layout direction (RTL / LTR) instantly',
  settingsTitle: 'Astravex Browser & Hardware Settings',
  pluginsTitle: 'Astravex Extensions Store & Manager',
  pluginsSearchPlaceholder: 'Search any Chrome extension (e.g., uBlock, Grammarly, Tampermonkey, Momentum)...',
  pluginsSearchBtn: 'Search',
  installInVortex: 'Add to Astravex',
  installedRemove: 'Installed (Remove)',
  allOfflinePlayable: 'Play All Offline',
  videoOfflineNotice: '100% Offline Video Library: watch every listed video right now via CPU/GPU with zero internet and zero pre-saving.',
  profileAvatarLabel: 'Your Avatar & Display Name',
  pickAvatarBtn: 'Photo from Files',
  removeAvatarBtn: 'Remove',
  senderNameLabel: 'Your Name in Group',
  createGroup: 'Create Group',
  joinByCode: 'Join by Code',
  sendBtn: 'Send',
  offlineSitesOnlyTitle: 'External websites require an active connection',
  offlineSitesOnlyDesc: 'Browsing external websites uses the proxy server, while Video Library, 3D Games, and Offline Messages work without internet.',
  retryBtn: 'Retry Connection',
  fastEngine: 'Astravex Fast PC',
  independentEngine: 'Astravex PC',
  independentEngineTitle: 'Astravex PC Active',
  independentEngineDesc: 'Lightweight PC web browsing.',
  switchToFastEngine: 'Return',
  returnHome: 'Return Home',
  loadingTimeoutHome: 'Page took too long to respond — returned to Home screen.',
  loadingPageLabel: 'Loading page...',
  screenSharePromptTitle: 'Screen Share Request',
  screenSharePromptDesc: 'A website or tool wants to share your screen as an overlay above all screens. Allow screen sharing?',
  allowScreenShare: 'Allow Screen Share',
  notificationsConfirmTitle: 'Notification Permission',
  notificationsConfirmQuestion: 'Are you sure you want to enable notifications?',
  allowNotifications: 'Yes, Enable Notifications',
  deny: 'Deny / Cancel',
  downloadChromeExt: 'Download Chrome Extension (New Tab .zip)',
  chromeExtTitle: 'Chrome Extension (MV3 New Tab)',
  chromeExtDesc: 'Load Astravex as your Chrome Extension opening in every New Tab via manifest.json and index.html.',
  shortcutNew: 'New Shortcut',
  privacyReport: 'Privacy & Tracker Shield',
  liveWeather: 'Live Weather',
  bingNewsTitle: 'Live Bing News',
  themeCustomizeTitle: 'Astravex Theme & White Light Mode',
  themeCustomizeDesc: 'Switch between crisp White Light mode, Dark mode, accent presets, and wallpapers',
  engineSectionTitle: 'PC Desktop Mode & Export Bundles',
  engineSectionDesc: 'Configure Windows Desktop spoofing and export Astravex as a Chrome Extension or Tauri Desktop bundle.',
  desktopMode: 'Desktop Site (PC)',
  mobileMode: 'Mobile View',
  autoPlatformPc: 'Auto Platform: PC',
  autoPlatformMobile: 'Auto Platform: Mobile',
  pureOfflineVideoDesc: 'All catalog & device videos stream offline directly via CPU/GPU without saving first.',
  braveSearch: 'Web Search',
  vpnLabel: 'Integrated Astravex VPN',
  freeVpn: 'Free VPN',
  proVpn: 'Premium Multi-Hop VPN',
  vpnConnected: 'Protected Tunnel ON',
  vpnDisconnected: 'VPN Off',
  vpnNodeLabel: 'Relay Node',
  noAccountRequired: 'No Account Required',
  readerMode: 'Reader Mode',
  exitReaderMode: 'Exit Reader Mode',
  crossPlatformTitle: 'Cross-Platform Edition',
  crossPlatformDesc: 'Built for Windows, macOS, Linux, Android, iPhone & iPad — browse instantly with no account required.',
  braveEngine: 'Astravex Shield',
  braveEngineDesc: 'Built-in ad & tracker blocking and automatic HTTPS upgrade.',
  duckDuckGoSearch: 'Web Search',
  memorySaver: 'Memory Saver & Sleeping Tabs',
  sleepIdleTabs: 'Sleep Idle Tabs',
  tabSleepingLabel: 'Sleeping to save RAM',
  splitView: 'Split View',
  closeSplitView: 'Exit Split',
  liteBoost: 'Safe Lite Boost',
  liteBoostActive: 'Lite Boost ON ✓',
  blockScriptsSite: 'Block Scripts (Site)',
  glassStyleLabel: 'Firefox Frosted Glass UI',
};

const FR: TranslationDict = {
  ...EN,
  home: 'Accueil',
  newTab: 'Nouvel onglet',
  omniboxPlaceholder: 'Rechercher sur Astravex ou saisir une URL... (Ctrl+L)',
  back: 'Précédent',
  forward: 'Suivant',
  reload: 'Actualiser',
  bookmarks: 'Favoris',
  history: 'Historique',
  downloads: 'Téléchargements',
  plugins: 'Boutique et Extensions',
  settings: 'Paramètres, Langue et Thème',
  screenShare: 'Partager l’écran',
  stopScreenShare: 'Arrêter le partage',
  captureShot: 'Capture d’écran',
  savePage: 'Enregistrer la page',
  copyLink: 'Copier le lien',
  findInPage: 'Rechercher dans la page',
  zoomLabel: 'Zoom',
  fullscreen: 'Plein écran',
  exitFullscreen: 'Quitter le plein écran',
  clearHistory: 'Effacer l’historique',
  lightMode: 'Mode clair',
  darkMode: 'Mode sombre',
  online: 'En ligne',
  offline: 'Hors ligne',
  connect: 'Connecter',
  disconnect: 'Déconnecter',
  languageTitle: 'Langue du navigateur',
  languageDesc: 'Changer la langue de l’interface et la direction instantanément',
  settingsTitle: 'Paramètres Astravex & Matériel',
  pluginsTitle: 'Boutique d’extensions Astravex',
  pluginsSearchBtn: 'Rechercher',
  installInVortex: 'Ajouter à Astravex',
  installedRemove: 'Installée (Retirer)',
  videoLibrary: 'Vidéothèque 4K (En ligne & Hors ligne)',
  offlineMessages: 'Messages hors ligne',
  pickAvatarBtn: 'Photo depuis fichiers',
  createGroup: 'Créer groupe',
  joinByCode: 'Rejoindre',
  sendBtn: 'Envoyer',
};

const ES: TranslationDict = {
  ...EN,
  home: 'Inicio',
  newTab: 'Nueva pestaña',
  omniboxPlaceholder: 'Buscar en Astravex o escribir una URL... (Ctrl+L)',
  back: 'Atrás',
  forward: 'Adelante',
  reload: 'Recargar',
  bookmarks: 'Marcadores',
  history: 'Historial',
  downloads: 'Descargas',
  plugins: 'Tienda y Extensiones',
  settings: 'Configuración, Idioma y Tema',
  screenShare: 'Compartir pantalla',
  stopScreenShare: 'Dejar de compartir',
  captureShot: 'Captura de pantalla',
  savePage: 'Guardar página',
  copyLink: 'Copiar enlace',
  findInPage: 'Buscar en la página',
  fullscreen: 'Pantalla completa',
  clearHistory: 'Borrar historial',
  lightMode: 'Modo claro',
  darkMode: 'Modo oscuro',
  online: 'Conectado',
  offline: 'Sin conexión',
  connect: 'Conectar',
  disconnect: 'Desconectar',
  languageTitle: 'Idioma del navegador',
  languageDesc: 'Cambia el idioma y la dirección al instante',
  settingsTitle: 'Configuración de Astravex y Hardware',
  pluginsSearchBtn: 'Buscar',
  installInVortex: 'Instalar en Astravex',
  videoLibrary: 'Videoteca 4K (Con y sin internet)',
  offlineMessages: 'Mensajes sin internet',
  pickAvatarBtn: 'Foto de archivos',
  createGroup: 'Crear grupo',
  joinByCode: 'Unirse con código',
  sendBtn: 'Enviar',
};

const DE: TranslationDict = {
  ...EN,
  home: 'Startseite',
  newTab: 'Neuer Tab',
  omniboxPlaceholder: 'Astravex durchsuchen oder URL eingeben... (Ctrl+L)',
  back: 'Zurück',
  forward: 'Vorwärts',
  reload: 'Neu laden',
  bookmarks: 'Lesezeichen',
  history: 'Verlauf',
  downloads: 'Downloads',
  plugins: 'Erweiterungen & Store',
  settings: 'Einstellungen, Sprache & Design',
  screenShare: 'Bildschirm teilen',
  stopScreenShare: 'Teilen beenden',
  captureShot: 'Screenshot aufnehmen',
  savePage: 'Seite speichern',
  copyLink: 'Link kopieren',
  findInPage: 'Auf Seite suchen',
  fullscreen: 'Vollbild',
  clearHistory: 'Verlauf löschen',
  lightMode: 'Heller Modus',
  darkMode: 'Dunkler Modus',
  online: 'Verbunden',
  offline: 'Offline',
  connect: 'Verbinden',
  disconnect: 'Trennen',
  languageTitle: 'Browsersprache',
  languageDesc: 'Sprache der Oberfläche sofort wechseln',
  settingsTitle: 'Astravex Einstellungen & Hardware',
  pluginsSearchBtn: 'Suchen',
  installInVortex: 'Zu Astravex hinzufügen',
  videoLibrary: '4K-Videothek (Online & Offline)',
  offlineMessages: 'Offline-Nachrichten',
  pickAvatarBtn: 'Bild wählen',
  createGroup: 'Gruppe erstellen',
  joinByCode: 'Mit Code beitreten',
  sendBtn: 'Senden',
};

const TR: TranslationDict = {
  ...EN,
  home: 'Ana Sayfa',
  newTab: 'Yeni Sekme',
  omniboxPlaceholder: 'Astravex’te ara veya URL gir... (Ctrl+L)',
  back: 'Geri',
  forward: 'İleri',
  reload: 'Yenile',
  bookmarks: 'Yer İmleri',
  history: 'Geçmiş',
  downloads: 'İndirilenler',
  plugins: 'Eklentiler ve Mağaza',
  settings: 'Ayarlar, Dil ve Tema',
  screenShare: 'Ekran Paylaş',
  stopScreenShare: 'Paylaşımı Durdur',
  captureShot: 'Ekran Görüntüsü Al',
  savePage: 'Sayfayı Kaydet',
  copyLink: 'Bağlantıyı Kopyala',
  findInPage: 'Sayfada Bul',
  fullscreen: 'Tam Ekran',
  clearHistory: 'Geçmişi Temizle',
  lightMode: 'Açık Tema',
  darkMode: 'Koyu Tema',
  online: 'Çevrimiçi',
  offline: 'Çevrimdışı',
  connect: 'Bağlan',
  disconnect: 'Bağlantıyı Kes',
  languageTitle: 'Tarayıcı Dili',
  languageDesc: 'Arayüz dilini anında değiştirin',
  settingsTitle: 'Astravex Ayarları ve Donanım',
  pluginsSearchBtn: 'Ara',
  installInVortex: 'Astravex’e Ekle',
  videoLibrary: '4K Video Kütüphanesi (Çevrimdışı)',
  offlineMessages: 'Çevrimdışı Mesajlar',
  pickAvatarBtn: 'Dosyadan Fotoğraf',
  createGroup: 'Grup Oluştur',
  joinByCode: 'Kod ile Katıl',
  sendBtn: 'Gönder',
};

const RU: TranslationDict = {
  ...EN,
  home: 'Главная',
  newTab: 'Новая вкладка',
  omniboxPlaceholder: 'Поиск в Astravex или введите URL... (Ctrl+L)',
  back: 'Назад',
  forward: 'Вперёд',
  reload: 'Обновить',
  bookmarks: 'Закладки',
  history: 'История',
  downloads: 'Загрузки',
  plugins: 'Магазин расширений',
  settings: 'Настройки, Язык и Тема',
  screenShare: 'Поделиться экраном',
  stopScreenShare: 'Остановить показ',
  captureShot: 'Снимок экрана',
  savePage: 'Сохранить страницу',
  copyLink: 'Копировать ссылку',
  findInPage: 'Найти на странице',
  fullscreen: 'Полный экран',
  clearHistory: 'Очистить историю',
  lightMode: 'Светлая тема',
  darkMode: 'Тёмная тема',
  online: 'В сети',
  offline: 'Офлайн',
  connect: 'Подключить',
  disconnect: 'Отключить',
  languageTitle: 'Язык браузера',
  languageDesc: 'Мгновенное переключение языка интерфейса',
  settingsTitle: 'Настройки Astravex и оборудования',
  pluginsSearchBtn: 'Поиск',
  installInVortex: 'Установить в Astravex',
  videoLibrary: 'Видеотека 4K (Офлайн и Онлайн)',
  offlineMessages: 'Офлайн-сообщения',
  pickAvatarBtn: 'Фото из файлов',
  createGroup: 'Создать группу',
  joinByCode: 'Войти по коду',
  sendBtn: 'Отправить',
};

const ZH: TranslationDict = {
  ...EN,
  home: '主页',
  newTab: '新标签页',
  omniboxPlaceholder: '搜索 Astravex 或输入任意网址... (Ctrl+L)',
  back: '后退',
  forward: '前进',
  reload: '刷新',
  bookmarks: '书签',
  history: '历史记录',
  downloads: '下载管理',
  plugins: '扩展商店与插件',
  settings: '设置、语言与主题',
  screenShare: '屏幕共享',
  stopScreenShare: '停止共享',
  captureShot: '网页截图',
  savePage: '保存页面',
  copyLink: '复制链接',
  findInPage: '页面内查找',
  fullscreen: '全屏',
  clearHistory: '清除历史记录',
  lightMode: '浅色模式',
  darkMode: '深色模式',
  online: '在线',
  offline: '离线',
  connect: '连接',
  disconnect: '断开网络',
  languageTitle: '浏览器语言',
  languageDesc: '立即切换界面语言与排版方向',
  settingsTitle: 'Astravex 浏览器与硬件设置',
  pluginsSearchBtn: '搜索',
  installInVortex: '添加到 Astravex',
  videoLibrary: '4K 视频库（支持离线）',
  offlineMessages: '离线群组消息',
  pickAvatarBtn: '选择头像文件',
  createGroup: '创建群组',
  joinByCode: '输入代码加入',
  sendBtn: '发送',
};

const JA: TranslationDict = {
  ...EN,
  home: 'ホーム',
  newTab: '新しいタブ',
  omniboxPlaceholder: 'Astravex で検索または URL を入力... (Ctrl+L)',
  back: '戻る',
  forward: '進む',
  reload: '再読み込み',
  bookmarks: 'ブックマーク',
  history: '履歴',
  downloads: 'ダウンロード',
  plugins: '拡張機能ストア',
  settings: '設定・言語・テーマ',
  screenShare: '画面共有',
  stopScreenShare: '共有を停止',
  captureShot: 'スクリーンショット',
  savePage: 'ページを保存',
  copyLink: 'リンクをコピー',
  findInPage: 'ページ内検索',
  fullscreen: '全画面表示',
  clearHistory: '履歴を削除',
  lightMode: 'ライトモード',
  darkMode: 'ダークモード',
  online: 'オンライン',
  offline: 'オフライン',
  connect: '接続',
  disconnect: '切断',
  languageTitle: 'ブラウザの言語',
  languageDesc: 'UI言語を即座に切り替えます',
  settingsTitle: 'Astravex 設定とハードウェア',
  pluginsSearchBtn: '検索',
  installInVortex: 'Astravex に追加',
  videoLibrary: '4K ビデオライブラリ（オフライン対応）',
  offlineMessages: 'オフラインメッセージ',
  pickAvatarBtn: 'ファイルから画像',
  createGroup: 'グループ作成',
  joinByCode: 'コードで参加',
  sendBtn: '送信',
};

const KO: TranslationDict = {
  ...EN,
  home: '홈',
  newTab: '새 탭',
  omniboxPlaceholder: 'Astravex 검색 또는 URL 입력... (Ctrl+L)',
  back: '뒤로',
  forward: '앞으로',
  reload: '새로고침',
  bookmarks: '북마크',
  history: '방문 기록',
  downloads: '다운로드',
  plugins: '확장 프로그램 스토어',
  settings: '설정, 언어 및 테마',
  screenShare: '화면 공유',
  stopScreenShare: '공유 중지',
  captureShot: '스크린샷 찍기',
  savePage: '페이지 저장',
  copyLink: '링크 복사',
  findInPage: '페이지에서 찾기',
  fullscreen: '전체 화면',
  clearHistory: '방문 기록 삭제',
  lightMode: '라이트 모드',
  darkMode: '다크 모드',
  online: '온라인',
  offline: '오프라인',
  connect: '연결',
  disconnect: '연결 끊기',
  languageTitle: '브라우저 언어',
  languageDesc: '인터페이스 언어를 즉시 전환합니다',
  settingsTitle: 'Astravex 브라우저 및 하드웨어 설정',
  pluginsSearchBtn: '검색',
  installInVortex: 'Astravex에 추가',
  videoLibrary: '4K 비디오 라이브러리 (오프라인 지원)',
  offlineMessages: '오프라인 메시지',
  pickAvatarBtn: '파일에서 사진 선택',
  createGroup: '그룹 만들기',
  joinByCode: '코드로 참여',
  sendBtn: '전송',
};

const PT: TranslationDict = {
  ...EN,
  home: 'Início',
  newTab: 'Nova aba',
  omniboxPlaceholder: 'Pesquisar no Astravex ou digitar URL... (Ctrl+L)',
  back: 'Voltar',
  forward: 'Avançar',
  reload: 'Recarregar',
  bookmarks: 'Favoritos',
  history: 'Histórico',
  downloads: 'Downloads',
  plugins: 'Extensões',
  settings: 'Configurações e Idioma',
  lightMode: 'Modo Claro',
  darkMode: 'Modo Escuro',
  online: 'Online',
  offline: 'Offline',
  languageTitle: 'Idioma do navegador',
  settingsTitle: 'Configurações do Astravex',
  pluginsSearchBtn: 'Pesquisar',
  videoLibrary: 'Biblioteca de Vídeos (Offline)',
};

const IT: TranslationDict = {
  ...EN,
  home: 'Home',
  newTab: 'Nuova scheda',
  omniboxPlaceholder: 'Cerca su Astravex o inserisci URL... (Ctrl+L)',
  back: 'Indietro',
  forward: 'Avanti',
  reload: 'Ricarica',
  bookmarks: 'Preferiti',
  history: 'Cronologia',
  downloads: 'Download',
  plugins: 'Estensioni',
  settings: 'Impostazioni e Lingua',
  lightMode: 'Modalità Chiara',
  darkMode: 'Modalità Scura',
  online: 'Online',
  offline: 'Offline',
  languageTitle: 'Lingua del browser',
  settingsTitle: 'Impostazioni Astravex',
  pluginsSearchBtn: 'Cerca',
  videoLibrary: 'Libreria Video (Offline)',
};

const HI: TranslationDict = {
  ...EN,
  home: 'होम',
  newTab: 'नया टैब',
  omniboxPlaceholder: 'Astravex में खोजें या URL लिखें... (Ctrl+L)',
  back: 'पीछे',
  forward: 'आगे',
  reload: 'रीलोड',
  bookmarks: 'बुकमार्क',
  history: 'इतिहास',
  downloads: 'डाउनलोड',
  plugins: 'एक्सटेंशन',
  settings: 'सेटिंग्स और भाषा',
  lightMode: 'लाइट मोड',
  darkMode: 'डार्क मोड',
  languageTitle: 'ब्राउज़र भाषा',
  settingsTitle: 'Astravex सेटिंग्स',
  pluginsSearchBtn: 'खोजें',
  videoLibrary: 'ऑफ़लाइन वीडियो लाइब्रेरी',
};

const ID: TranslationDict = {
  ...EN,
  home: 'Beranda',
  newTab: 'Tab Baru',
  omniboxPlaceholder: 'Cari di Astravex atau ketik URL... (Ctrl+L)',
  back: 'Kembali',
  forward: 'Maju',
  reload: 'Muat ulang',
  bookmarks: 'Markah',
  history: 'Riwayat',
  downloads: 'Unduhan',
  plugins: 'Ekstensi',
  settings: 'Pengaturan & Bahasa',
  lightMode: 'Mode Terang',
  darkMode: 'Mode Gelap',
  languageTitle: 'Bahasa Browser',
  settingsTitle: 'Pengaturan Astravex',
  pluginsSearchBtn: 'Cari',
  videoLibrary: 'Pustaka Video Offline',
};

const UR: TranslationDict = {
  ...EN,
  home: 'ہوم',
  newTab: 'نیا ٹیب',
  omniboxPlaceholder: 'Astravex میں تلاش کریں یا URL درج کریں... (Ctrl+L)',
  back: 'پیچھے',
  forward: 'آگے',
  reload: 'ریفریش',
  bookmarks: 'بک مارکس',
  history: 'ہسٹری',
  downloads: 'ڈاؤن لوڈز',
  plugins: 'ایکسٹینشنز',
  settings: 'ترتیبات اور زبان',
  lightMode: 'لائٹ موڈ',
  darkMode: 'ڈارک موڈ',
  languageTitle: 'براؤزر کی زبان',
  settingsTitle: 'Astravex ترتیبات',
  pluginsSearchBtn: 'تلاش',
  videoLibrary: 'آف لائن ویڈیو لائبریری',
};

const FA: TranslationDict = {
  ...EN,
  home: 'صفحه اصلی',
  newTab: 'زبانه جدید',
  omniboxPlaceholder: 'جستجو در Astravex یا وارد کردن آدرس... (Ctrl+L)',
  back: 'بازگشت',
  forward: 'جلو',
  reload: 'بارگذاری مجدد',
  bookmarks: 'نشانک‌ها',
  history: 'تاریخچه',
  downloads: 'دانلودها',
  plugins: 'فروشگاه و افزونه‌ها',
  settings: 'تنظیمات، زبان و پوسته',
  lightMode: 'حالت روشن',
  darkMode: 'حالت تیره',
  online: 'آنلاین',
  offline: 'آفلاین',
  languageTitle: 'زبان مرورگر',
  settingsTitle: 'تنظیمات Astravex',
  pluginsSearchBtn: 'جستجو',
  installInVortex: 'افزودن به Astravex',
  videoLibrary: 'کتابخانه ویدیو ۴K (آفلاین)',
  sendBtn: 'ارسال',
};

const NL: TranslationDict = {
  ...EN,
  home: 'Startpagina',
  newTab: 'Nieuw tabblad',
  omniboxPlaceholder: 'Zoek met Astravex of typ een URL... (Ctrl+L)',
  back: 'Terug',
  forward: 'Vooruit',
  reload: 'Vernieuwen',
  bookmarks: 'Bladwijzers',
  history: 'Geschiedenis',
  downloads: 'Downloads',
  plugins: 'Extensies',
  settings: 'Instellingen & Taal',
  lightMode: 'Lichte modus',
  darkMode: 'Donkere modus',
  languageTitle: 'Browsertaal',
  settingsTitle: 'Astravex Instellingen',
  pluginsSearchBtn: 'Zoeken',
  videoLibrary: 'Offline Videobibliotheek',
};

const PL: TranslationDict = {
  ...EN,
  home: 'Strona główna',
  newTab: 'Nowa karta',
  omniboxPlaceholder: 'Szukaj w Astravex lub wpisz adres URL... (Ctrl+L)',
  back: 'Wstecz',
  forward: 'Dalej',
  reload: 'Odśwież',
  bookmarks: 'Zakładki',
  history: 'Historia',
  downloads: 'Pobrane',
  plugins: 'Rozszerzenia',
  settings: 'Ustawienia i Język',
  lightMode: 'Tryb jasny',
  darkMode: 'Tryb ciemny',
  languageTitle: 'Język przeglądarki',
  settingsTitle: 'Ustawienia Astravex',
  pluginsSearchBtn: 'Szukaj',
  videoLibrary: 'Biblioteka wideo offline',
};

const UK: TranslationDict = {
  ...EN,
  home: 'Головна',
  newTab: 'Нова вкладка',
  omniboxPlaceholder: 'Пошук в Astravex або введіть URL... (Ctrl+L)',
  back: 'Назад',
  forward: 'Вперед',
  reload: 'Оновити',
  bookmarks: 'Закладки',
  history: 'Історія',
  downloads: 'Завантаження',
  plugins: 'Розширення',
  settings: 'Налаштування та Мова',
  lightMode: 'Світла тема',
  darkMode: 'Темна тема',
  languageTitle: 'Мова браузера',
  settingsTitle: 'Налаштування Astravex',
  pluginsSearchBtn: 'Пошук',
  videoLibrary: 'Відеотека офлайн',
};

const VI: TranslationDict = {
  ...EN,
  home: 'Trang chủ',
  newTab: 'Tab mới',
  omniboxPlaceholder: 'Tìm với Astravex hoặc nhập URL... (Ctrl+L)',
  back: 'Quay lại',
  forward: 'Tiến tới',
  reload: 'Tải lại',
  bookmarks: 'Dấu trang',
  history: 'Lịch sử',
  downloads: 'Tải xuống',
  plugins: 'Tiện ích mở rộng',
  settings: 'Cài đặt & Ngôn ngữ',
  lightMode: 'Chế độ sáng',
  darkMode: 'Chế độ tối',
  languageTitle: 'Ngôn ngữ trình duyệt',
  settingsTitle: 'Cài đặt Astravex',
  pluginsSearchBtn: 'Tìm kiếm',
  videoLibrary: 'Thư viện video ngoại tuyến',
};

const TH: TranslationDict = {
  ...EN,
  home: 'หน้าแรก',
  newTab: 'แท็บใหม่',
  omniboxPlaceholder: 'ค้นหาใน Astravex หรือพิมพ์ URL... (Ctrl+L)',
  back: 'ย้อนกลับ',
  forward: 'ไปข้างหน้า',
  reload: 'โหลดใหม่',
  bookmarks: 'บุ๊กมาร์ก',
  history: 'ประวัติการเข้าชม',
  downloads: 'ดาวน์โหลด',
  plugins: 'ส่วนขยายและร้านค้า',
  settings: 'การตั้งค่าและภาษา',
  lightMode: 'โหมดสว่าง',
  darkMode: 'โหมดมืด',
  languageTitle: 'ภาษาของเบราว์เซอร์',
  settingsTitle: 'การตั้งค่า Astravex',
  pluginsSearchBtn: 'ค้นหา',
  videoLibrary: 'คลังวิดีโอออฟไลน์',
};

const DICTIONARIES: Record<AppLanguage, TranslationDict> = {
  ar: AR,
  en: EN,
  fr: FR,
  es: ES,
  de: DE,
  tr: TR,
  ru: RU,
  zh: ZH,
  ja: JA,
  ko: KO,
  pt: PT,
  it: IT,
  hi: HI,
  id: ID,
  ur: UR,
  fa: FA,
  nl: NL,
  pl: PL,
  uk: UK,
  vi: VI,
  th: TH,
};

export function getTranslations(lang: AppLanguage): TranslationDict {
  return DICTIONARIES[lang] || EN;
}

export function pickLang<T = string>(lang: AppLanguage | undefined, ar: T, en: T): T {
  return lang === 'ar' ? ar : en;
}

