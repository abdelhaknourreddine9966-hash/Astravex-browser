import {
  ASTRAVEX_CHROMIUM_DEFAULT_VERSION,
  ASTRAVEX_STANDARD_COMPAT_UA,
  ASTRAVEX_WEBCORE_VERSION,
  AstravexEngineConfig,
  DEFAULT_ASTRAVEX_ENGINE_CONFIG,
  MOZILLA_GECKO_DEFAULT_VERSION,
  MOZILLA_GECKO_DESKTOP_UA,
} from '../types';

export interface WebCoreBuildResult {
  buildHash: string;
  modeLabel: string;
  lineCount: number;
  generatedCode: string;
  resolvedFields: {
    userAgent: string;
    platform: string;
    vendor: string;
    locale: string;
    acceptLanguage: string;
  };
}

function hashQuickHex(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function deriveWebCoreConfig(
  prev: AstravexEngineConfig,
  patch: Partial<AstravexEngineConfig>
): AstravexEngineConfig {
  const next: AstravexEngineConfig = {
    ...DEFAULT_ASTRAVEX_ENGINE_CONFIG,
    ...prev,
    ...patch,
    customPrefs: {
      ...DEFAULT_ASTRAVEX_ENGINE_CONFIG.customPrefs,
      ...(prev.customPrefs || {}),
      ...(patch.customPrefs || {}),
    },
  };

  if (patch.pinnedUserAgent !== undefined && patch.pinnedUserAgent.trim() === '') {
    next.pinnedUserAgent = '';
    if (next.engineFamily === 'gecko') {
      if (patch.vendor === undefined) next.vendor = '';
      if (patch.platform === undefined) next.platform = 'Win32';
    } else if (next.engineFamily === 'chromium') {
      if (patch.vendor === undefined) next.vendor = 'Google Inc.';
      if (patch.platform === undefined) next.platform = 'Win32';
    } else {
      if (patch.platform === undefined) next.platform = '';
      if (patch.vendor === undefined) next.vendor = '';
    }
  }

  return next;
}

export function buildWebCoreRuntimeCode(config: AstravexEngineConfig): WebCoreBuildResult {
  const ua = (config.pinnedUserAgent || '').trim();
  const isChromium = config.engineFamily === 'chromium';
  const isGecko =
    !isChromium &&
    config.engineFamily !== 'webcore' &&
    (config.engineFamily === 'gecko' || /Gecko\/\d+|Firefox\/\d+/i.test(ua) || !ua);
  const isAutoNative = !isChromium && !isGecko && !ua;
  const isWebCoreNative = /AstravexWebCore/i.test(ua);
  const modeLabel = isChromium
    ? `Chromium Blink/V8 · Chrome ${ASTRAVEX_CHROMIUM_DEFAULT_VERSION}`
    : isGecko
    ? `Mozilla Gecko · Firefox ${MOZILLA_GECKO_DEFAULT_VERSION}`
    : isAutoNative
    ? `Astravex WebCore v${ASTRAVEX_WEBCORE_VERSION} (Auto Native)`
    : isWebCoreNative
    ? `Astravex WebCore v${ASTRAVEX_WEBCORE_VERSION} Native`
    : 'Astravex Engine (Custom Identity)';
  const locale = (config.acceptLanguage || 'ar,en-US').split(',')[0].trim() || 'ar';

  const resolvedFields = {
    userAgent: isChromium
      ? ua || ASTRAVEX_STANDARD_COMPAT_UA
      : isGecko
      ? ua || MOZILLA_GECKO_DESKTOP_UA
      : ua || '(native-browser)',
    platform: config.platform || (isGecko || isChromium ? 'Win32' : '(native)'),
    vendor: isChromium ? config.vendor || 'Google Inc.' : isGecko ? '' : config.vendor || 'Astravex WebCore',
    locale,
    acceptLanguage: config.acceptLanguage || 'ar,en-US;q=0.9,en;q=0.8',
  };

  const identityHook = isAutoNative
    ? `  // Auto Native: keeps real browser navigator identity intact`
    : `  function defineField(name, val, allowEmpty) {
    if (!allowEmpty && !val) return;
    try {
      Object.defineProperty(root.navigator, name, {
        get: function () { return val; },
        configurable: true,
        enumerable: true
      });
    } catch (e) {}
  }
  defineField('userAgent', RUNTIME.userAgent, false);
  defineField('platform', RUNTIME.platform, false);
  defineField('vendor', RUNTIME.vendor, ${isGecko ? 'true' : 'false'});
  defineField('language', RUNTIME.locale, false);${isGecko ? `\n  defineField('productSub', '20100101', false);\n  defineField('buildID', '20181001000000', false);` : ''}`;

  const generatedCode = `/* ${modeLabel} — ${isChromium ? 'Chromium Services Connected Runtime' : 'Mozilla Services Connected Runtime'} */
(function (root) {
  'use strict';
  var RUNTIME = ${JSON.stringify(
    {
      engine: isChromium ? 'Chromium (Blink / V8)' : isGecko ? 'Mozilla Gecko (Firefox)' : 'Astravex WebCore',
      version: isChromium ? ASTRAVEX_CHROMIUM_DEFAULT_VERSION : isGecko ? MOZILLA_GECKO_DEFAULT_VERSION : ASTRAVEX_WEBCORE_VERSION,
      mode: isChromium ? 'chromium' : isGecko ? 'gecko' : isAutoNative ? 'auto-native' : 'custom-identity',
      userAgent: resolvedFields.userAgent,
      platform: resolvedFields.platform,
      vendor: resolvedFields.vendor,
      locale: resolvedFields.locale,
      acceptLanguage: resolvedFields.acceptLanguage,
      chromiumServices: {
        statusApi: '/api/chromium/status',
        chromeWebStoreApi: '/api/extensions/store',
        desktopLauncher: '/api/electron-desktop-package',
        webview2RuntimeUrl: 'https://go.microsoft.com/fwlink/p/?LinkId=2124703',
      },
      mozillaServices: {
        versionsApi: 'https://product-details.mozilla.org/1.0/firefox_versions.json',
        addonsApi: 'https://addons.mozilla.org/api/v5/addons/',
        mdnApi: 'https://developer.mozilla.org/api/v1/search',
        proxyHub: '/api/firefox/status',
        desktopLauncher: '/api/firefox/desktop-package',
      },
      transport: {
        http3Quic: true,
        brotli: true,
        zstd: true,
        v8FastJson: true,
        backForwardCache: true,
      },
      subsystems: {
        htmlCodeParser: config.htmlCodeParser !== false,
        gpuCompositor: config.gpuCompositor !== false,
        kineticScroll: config.kineticScroll !== false,
        frameIsolation: config.frameIsolation !== false,
        jsSandbox: config.jsSandbox !== false,
        trackerShield: config.trackerShield !== false,
        h264HardwareDecode: config.h264HardwareDecode !== false,
      },
      screenProfile: config.screenProfile,
    },
    null,
    2
  )};
${identityHook}
  var hostRuntime = root.chrome && root.chrome.webview ? 'webview2' : root.AstravexElectron ? 'electron' : 'web';
  root.__ASTRAVEX_WEBCORE__ = {
    engine: RUNTIME.engine,
    version: RUNTIME.version,
    mode: RUNTIME.mode,
    hostRuntime: hostRuntime,
    chromiumServices: RUNTIME.chromiumServices,
    mozillaServices: RUNTIME.mozillaServices,
    transport: RUNTIME.transport,
    subsystems: RUNTIME.subsystems,
    getDiagnostics: function () {
      var mem = root.performance && root.performance.memory;
      return {
        engine: RUNTIME.engine + ' ' + RUNTIME.version,
        hostRuntime: hostRuntime,
        url: root.location ? root.location.href : '',
        domNodes: root.document ? root.document.querySelectorAll('*').length : 0,
        heapUsedMB: mem ? Math.round((mem.usedJSHeapSize || 0) / 1048576) : null,
      };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);`;

  return {
    buildHash: `${isChromium ? 'cr' : isGecko ? 'gk' : 'wc2'}-${hashQuickHex(generatedCode)}`,
    modeLabel,
    lineCount: generatedCode.split('\n').length,
    generatedCode,
    resolvedFields,
  };
}
