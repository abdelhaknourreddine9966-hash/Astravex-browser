import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ZipEntryItem } from './windowsPackageBuilder';

const DEFAULT_ORIGIN = 'https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app';

export const ANDROID_SDK_CONFIG = {
  sdkName: 'Android 17 (Cinnamon Bun Preview)',
  compileSdk: 37,
  targetSdk: 37,
  minSdk: 21,
  agpVersion: '8.9.0',
  kotlinVersion: '2.1.0',
  gradleVersion: '8.11.1',
  javaVersion: 17,
  abiFilters: ['armeabi-v7a', 'arm64-v8a', 'x86', 'x86_64'],
  signingSchemes: ['v1', 'v2'],
  minAndroidStudio: '2024.3.1 (Meerkat)',
} as const;

export interface AndroidToolchainCapability {
  hasJava17: boolean;
  hasGradle: boolean;
  androidSdkRoot: string | null;
  installedPlatforms: number[];
  prebuiltApkPath: string | null;
  canCompileApkOnServer: boolean;
}

function commandExists(bin: string): string | null {
  try {
    const out = execFileSync('which', [bin], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return out || null;
  } catch {
    return null;
  }
}

function detectJava17(): boolean {
  const javaBin = commandExists('java');
  if (!javaBin) return false;
  try {
    const out = execFileSync(javaBin, ['-version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const match = out.match(/version\s+"(\d+)(?:\.(\d+))?/i);
    if (!match) return false;
    const major = Number(match[1] === '1' ? match[2] || '0' : match[1]);
    return major >= 17;
  } catch {
    return false;
  }
}

function findPrebuiltApk(): string | null {
  const candidates = [
    path.join(process.cwd(), 'public', 'assets', 'AstravexBrowser.apk'),
    path.join(os.tmpdir(), 'astravex-apk-cache', 'AstravexBrowser.apk'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p) && fs.statSync(p).size > 50_000) return p;
    } catch {}
  }
  return null;
}

export function getAndroidToolchainCapability(): AndroidToolchainCapability {
  const hasJava17 = detectJava17();
  const hasGradle = Boolean(commandExists('gradle'));
  const envSdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || '';
  const sdkCandidates = [
    envSdk,
    '/usr/lib/android-sdk',
    path.join(os.homedir(), 'Android', 'Sdk'),
  ].filter(Boolean);
  let androidSdkRoot: string | null = null;
  const installedPlatforms: number[] = [];
  for (const cand of sdkCandidates) {
    const platDir = path.join(cand, 'platforms');
    if (fs.existsSync(platDir) && fs.existsSync(path.join(cand, 'build-tools'))) {
      androidSdkRoot = cand;
      try {
        for (const name of fs.readdirSync(platDir)) {
          const m = name.match(/^android-(\d+)$/);
          if (m) installedPlatforms.push(Number(m[1]));
        }
        installedPlatforms.sort((a, b) => b - a);
      } catch {}
      break;
    }
  }
  const prebuiltApkPath = findPrebuiltApk();
  return {
    hasJava17,
    hasGradle,
    androidSdkRoot,
    installedPlatforms,
    prebuiltApkPath,
    canCompileApkOnServer: Boolean(hasJava17 && hasGradle && androidSdkRoot),
  };
}

let inFlightApkBuild: Promise<{ ok: boolean; apkPath?: string; error?: string }> | null = null;

export async function buildOrFetchServerApk(
  entries: ZipEntryItem[]
): Promise<{ ok: boolean; apkPath?: string; error?: string; capability: AndroidToolchainCapability }> {
  const capability = getAndroidToolchainCapability();
  if (capability.prebuiltApkPath) {
    return { ok: true, apkPath: capability.prebuiltApkPath, capability };
  }
  if (!capability.canCompileApkOnServer || !capability.androidSdkRoot) {
    return {
      ok: false,
      error: 'Android SDK / JDK 17 / Gradle are not installed in this container runtime. Use the automated APK Builder script (.bat / .sh) or GitHub Actions workflow.',
      capability,
    };
  }

  if (!inFlightApkBuild) {
    inFlightApkBuild = (async () => {
      const workRoot = path.join(os.tmpdir(), `astravex-apk-build-${Date.now()}`);
      const cacheDir = path.join(os.tmpdir(), 'astravex-apk-cache');
      const finalApkPath = path.join(cacheDir, 'AstravexBrowser.apk');
      try {
        for (const item of entries) {
          const cleanName = item.name.replace(/^Astravex-Android-App\//, '');
          const dest = path.join(workRoot, cleanName);
          await fs.promises.mkdir(path.dirname(dest), { recursive: true });
          await fs.promises.writeFile(dest, item.content);
        }
        const escapedSdk = String(capability.androidSdkRoot).replace(/\\/g, '/');
        await fs.promises.writeFile(path.join(workRoot, 'local.properties'), `sdk.dir=${escapedSdk}\n`, 'utf8');

        const pickedSdk =
          capability.installedPlatforms.find((v) => v >= 37) ||
          capability.installedPlatforms[0] ||
          ANDROID_SDK_CONFIG.compileSdk;
        const gradleArgs = [
          'assembleDebug',
          '--no-daemon',
          `-PastravexCompileSdk=${pickedSdk}`,
          `-PastravexTargetSdk=${pickedSdk}`,
        ];
        await new Promise<void>((resolve, reject) => {
          execFile(
            'gradle',
            gradleArgs,
            {
              cwd: workRoot,
              env: { ...process.env, ANDROID_HOME: capability.androidSdkRoot! },
              maxBuffer: 10 * 1024 * 1024,
            },
            (err, _stdout, stderr) => {
              if (err) return reject(new Error(stderr || err.message));
              resolve();
            }
          );
        });

        const builtApk = path.join(workRoot, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
        if (!fs.existsSync(builtApk)) {
          throw new Error('Gradle completed without producing app-debug.apk');
        }
        await fs.promises.mkdir(cacheDir, { recursive: true });
        await fs.promises.copyFile(builtApk, finalApkPath);
        return { ok: true, apkPath: finalApkPath };
      } catch (e: any) {
        return { ok: false, error: e?.message || 'Failed to build Android APK' };
      } finally {
        await fs.promises.rm(workRoot, { recursive: true, force: true }).catch(() => {});
        inFlightApkBuild = null;
      }
    })();
  }

  const res = await inFlightApkBuild;
  return { ...res, capability };
}

/**
 * Automated Windows APK Builder (.bat + embedded pure ASCII PowerShell).
 * - Zero manual installs required: auto-bootstraps JDK 17, Android cmdline-tools, SDK 37 (Android 17, with fallback),
 *   and Gradle 8.11.1 (AGP 8.9.0 compatible) only if not already present in %LOCALAPPDATA%\Astravex\AndroidToolchain.
 * - Compiles a real installable universal AstravexBrowser.apk (minSdk 21, ARM/ARM64/x86/x86_64, V1+V2 signing).
 */
export function buildAndroidApkBuilderBat(baseOrigin: string): string {
  const cleanOrigin = (baseOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
  const pkgUrl = `${cleanOrigin}/api/android-package`;
  const publicPkgUrl = 'https://ais-pre-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app/api/android-package';

  const script = `@echo off
setlocal
cd /d "%~dp0"
title Astravex Browser v17.4 - Automated Android APK Builder

set "AX_SELF=%~f0"
set "AX_ORIGIN=${cleanOrigin}"
set "AX_PKG_URL=${pkgUrl}"
set "AX_PUBLIC_PKG_URL=${publicPkgUrl}"
set "AX_SCRIPT_DIR=%~dp0"
set "AX_PS1=%TEMP%\\astravex-apk-builder-%RANDOM%%RANDOM%.ps1"

powershell -NoProfile -ExecutionPolicy Bypass -Command "$c=[IO.File]::ReadAllText($env:AX_SELF); $m='###_'+'PS_START'+'_###'; $i=$c.IndexOf($m); if($i -lt 0){exit 2}; [IO.File]::WriteAllText($env:AX_PS1, $c.Substring($i+$m.Length))"
if not exist "%AX_PS1%" (
  echo [!] Failed to extract automated APK builder helper script.
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%AX_PS1%"
set "BUILD_ERR=%errorlevel%"
del /f /q "%AX_PS1%" >nul 2>&1

if not "%BUILD_ERR%"=="0" (
  echo.
  echo [!] Android APK build failed with code %BUILD_ERR%.
  pause
  exit /b %BUILD_ERR%
)

echo.
echo [DONE] AstravexBrowser.apk is ready on your Desktop!
pause
exit /b 0
###_PS_START_###
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ProgressPreference = 'SilentlyContinue'

$origin = $env:AX_ORIGIN
$pkgUrl = $env:AX_PKG_URL
$publicPkgUrl = $env:AX_PUBLIC_PKG_URL
$scriptDir = $env:AX_SCRIPT_DIR
$dlDir = [Environment]::GetFolderPath('UserProfile') + '\\Downloads'
$workDir = Join-Path $env:LOCALAPPDATA 'Astravex\\AndroidAPKBuilder'
$toolDir = Join-Path $env:LOCALAPPDATA 'Astravex\\AndroidToolchain'
New-Item -ItemType Directory -Force -Path $workDir, $toolDir | Out-Null

Write-Host '============================================================================'
Write-Host '  Astravex Browser v17.4 for Android - Automated APK Builder'
Write-Host '============================================================================'
Write-Host ''

function Test-IsZip([string]$p) {
  if (-not $p -or -not (Test-Path $p)) { return $false }
  if ((Get-Item $p).Length -lt 1024) { return $false }
  $fs = [IO.File]::OpenRead($p)
  try { return ($fs.ReadByte() -eq 0x50 -and $fs.ReadByte() -eq 0x4B) } finally { $fs.Dispose() }
}

function Download-File([string]$url, [string]$dest) {
  Write-Host ('    [>>] Downloading ' + [IO.Path]::GetFileName($dest) + '...')
  try {
    Invoke-WebRequest -Uri $url -OutFile $dest -UseBasicParsing -TimeoutSec 300
  } catch {
    $wc = New-Object System.Net.WebClient
    $wc.DownloadFile($url, $dest)
  }
}

function Find-LocalAndroidZip([Nullable[datetime]]$newerThan = $null) {
  $cand = @()
  foreach ($dir in @($scriptDir, $dlDir)) {
    if ($dir -and (Test-Path $dir)) {
      $cand += Get-ChildItem -Path $dir -Filter 'Astravex-Android-App*.zip' -ErrorAction SilentlyContinue
    }
  }
  foreach ($f in ($cand | Sort-Object LastWriteTime -Descending)) {
    if ($newerThan -and $f.LastWriteTime -lt $newerThan) { continue }
    if (Test-IsZip $f.FullName) { return $f.FullName }
  }
  return $null
}

# Step 1: Prepare Android Kotlin project source
Write-Host '[1/5] [####---------------- 20%] Preparing Astravex Android project source...'
$projDir = Join-Path $workDir 'Astravex-Android-App'
if ((Test-Path (Join-Path $scriptDir 'settings.gradle.kts')) -and (Test-Path (Join-Path $scriptDir 'app\\build.gradle.kts'))) {
  $projDir = $scriptDir.TrimEnd('\\')
  Write-Host ('    [OK] Using local project folder: ' + $projDir)
} else {
  $tmpZip = Join-Path $workDir 'Astravex-Android-App.zip'
  $readyZip = $null
  if (Test-Path $tmpZip) { Remove-Item -Force $tmpZip -ErrorAction SilentlyContinue }
  try { Download-File ($pkgUrl + '?t=' + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()) $tmpZip } catch {}
  if (Test-IsZip $tmpZip) { $readyZip = $tmpZip }
  if (-not $readyZip -and $publicPkgUrl -and $publicPkgUrl -ne $pkgUrl) {
    if (Test-Path $tmpZip) { Remove-Item -Force $tmpZip -ErrorAction SilentlyContinue }
    try { Download-File ($publicPkgUrl + '?t=' + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()) $tmpZip } catch {}
    if (Test-IsZip $tmpZip) { $readyZip = $tmpZip }
  }
  if (-not $readyZip) {
    $since = (Get-Date).AddSeconds(-10)
    Write-Host '    [>>] Opening Android package download in your browser...'
    Start-Process ($pkgUrl + '?t=' + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds())
    Write-Host '    [>>] Waiting up to 45s for Astravex-Android-App.zip in Downloads...'
    for ($i = 0; $i -lt 23; $i++) {
      Start-Sleep -Seconds 2
      $readyZip = Find-LocalAndroidZip $since
      if ($readyZip) { break }
    }
  }
  if (-not $readyZip) { $readyZip = Find-LocalAndroidZip }
  if (-not $readyZip) { throw 'Could not download a valid Astravex-Android-App.zip archive.' }
  if (Test-Path $projDir) { Remove-Item -Recurse -Force $projDir }
  Expand-Archive -Force -Path $readyZip -DestinationPath $workDir
  if (-not (Test-Path (Join-Path $projDir 'settings.gradle.kts'))) {
    throw 'Missing settings.gradle.kts inside extracted Astravex-Android-App.'
  }
  Write-Host ('    [OK] Extracted Android project to: ' + $projDir)
}

# Step 2: Ensure JDK 17+
Write-Host '[2/5] [########------------ 40%] Checking Java JDK 17...'
$javaHome = $null
$existingJava = Get-Command java -ErrorAction SilentlyContinue
if ($existingJava) {
  try {
    $verOut = (& java -version 2>&1) -join [Environment]::NewLine
    if ($verOut -match 'version "(\d+)') {
      if ([int]$Matches[1] -ge 17) {
        $javaHome = Split-Path (Split-Path $existingJava.Source -Parent) -Parent
      }
    }
  } catch {}
}
$cachedJdk = Join-Path $toolDir 'jdk17'
if (-not $javaHome -and (Test-Path (Join-Path $cachedJdk 'bin\\java.exe'))) {
  $javaHome = $cachedJdk
}
if (-not $javaHome) {
  $jdkZip = Join-Path $toolDir 'temurin-jdk17.zip'
  $jdkExtract = Join-Path $toolDir 'jdk17-extract'
  Download-File 'https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse' $jdkZip
  if (Test-Path $jdkExtract) { Remove-Item -Recurse -Force $jdkExtract }
  Expand-Archive -Force -Path $jdkZip -DestinationPath $jdkExtract
  $innerJdk = Get-ChildItem -Path $jdkExtract -Directory | Select-Object -First 1
  if (Test-Path $cachedJdk) { Remove-Item -Recurse -Force $cachedJdk }
  Move-Item -Force $innerJdk.FullName $cachedJdk
  Remove-Item -Force -ErrorAction SilentlyContinue $jdkZip
  Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $jdkExtract
  $javaHome = $cachedJdk
}
$env:JAVA_HOME = $javaHome
$env:PATH = (Join-Path $javaHome 'bin') + ';' + $env:PATH
Write-Host ('    [OK] JAVA_HOME = ' + $javaHome)

# Step 3: Ensure Android 17 SDK (API 37, with graceful fallback to 36/35/34) + Command-Line Tools
Write-Host '[3/5] [############-------- 60%] Checking Android 17 SDK (API 37) & build-tools...'
$sdkRoot = $env:ANDROID_HOME
if (-not $sdkRoot) { $sdkRoot = $env:ANDROID_SDK_ROOT }
$stdSdk = Join-Path $env:LOCALAPPDATA 'Android\\Sdk'
if (-not $sdkRoot -and (Test-Path $stdSdk)) { $sdkRoot = $stdSdk }
if (-not $sdkRoot) { $sdkRoot = Join-Path $toolDir 'android-sdk' }
New-Item -ItemType Directory -Force -Path $sdkRoot | Out-Null

$sdkManager = Join-Path $sdkRoot 'cmdline-tools\\latest\\bin\\sdkmanager.bat'
if (-not (Test-Path $sdkManager)) {
  $cmdZip = Join-Path $toolDir 'commandlinetools-win.zip'
  $cmdTmp = Join-Path $toolDir 'cmdline-extract'
  Download-File 'https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip' $cmdZip
  if (Test-Path $cmdTmp) { Remove-Item -Recurse -Force $cmdTmp }
  Expand-Archive -Force -Path $cmdZip -DestinationPath $cmdTmp
  $latestDir = Join-Path $sdkRoot 'cmdline-tools\\latest'
  New-Item -ItemType Directory -Force -Path (Split-Path $latestDir -Parent) | Out-Null
  if (Test-Path $latestDir) { Remove-Item -Recurse -Force $latestDir }
  $innerCmd = Join-Path $cmdTmp 'cmdline-tools'
  if (Test-Path $innerCmd) {
    Move-Item -Force $innerCmd $latestDir
  } else {
    Move-Item -Force $cmdTmp $latestDir
  }
  Remove-Item -Force -ErrorAction SilentlyContinue $cmdZip
  Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $cmdTmp
}

$chosenSdk = $null
foreach ($api in @(37, 36, 35, 34)) {
  if (Test-Path (Join-Path $sdkRoot ("platforms\\android-" + $api + "\\android.jar"))) {
    $chosenSdk = $api
    break
  }
}
if (-not $chosenSdk) {
  Write-Host '    [>>] Accepting Android SDK licenses and installing Android 17 (API 37)...'
  $yesLines = 1..40 | ForEach-Object { 'y' }
  $yesLines | & $sdkManager "--sdk_root=$sdkRoot" --licenses | Out-Null
  & $sdkManager "--sdk_root=$sdkRoot" 'platform-tools' | Out-Null
  foreach ($api in @(37, 36, 35, 34)) {
    try {
      & $sdkManager "--sdk_root=$sdkRoot" ("platforms;android-" + $api) ("build-tools;" + $api + ".0.0")
      if (Test-Path (Join-Path $sdkRoot ("platforms\\android-" + $api + "\\android.jar"))) {
        $chosenSdk = $api
        break
      }
    } catch {}
  }
  if (-not $chosenSdk) {
    & $sdkManager "--sdk_root=$sdkRoot" 'platforms;android-34' 'build-tools;34.0.0'
    $chosenSdk = 34
  }
}
$env:ANDROID_HOME = $sdkRoot
$env:ANDROID_SDK_ROOT = $sdkRoot
[IO.File]::WriteAllText((Join-Path $projDir 'local.properties'), ('sdk.dir=' + $sdkRoot.Replace('\\', '/') + [char]10), [Text.UTF8Encoding]::new($false))
Write-Host ('    [OK] ANDROID_HOME = ' + $sdkRoot + ' (API ' + $chosenSdk + ')')

# Step 4: Ensure Gradle 8.11.1 (AGP 8.9.0 compatible for Android 17)
Write-Host '[4/5] [################---- 80%] Checking Gradle 8.11.1...'
$gradleExe = $null
$cachedGradleBat = Join-Path $toolDir 'gradle-8.11.1\\bin\\gradle.bat'
if (Test-Path $cachedGradleBat) { $gradleExe = $cachedGradleBat }
if (-not $gradleExe) {
  $grZip = Join-Path $toolDir 'gradle-8.11.1-bin.zip'
  Download-File 'https://services.gradle.org/distributions/gradle-8.11.1-bin.zip' $grZip
  Expand-Archive -Force -Path $grZip -DestinationPath $toolDir
  Remove-Item -Force -ErrorAction SilentlyContinue $grZip
  $gradleExe = $cachedGradleBat
}
Write-Host ('    [OK] Gradle = ' + $gradleExe)

# Step 5: Compile universal signed Debug APK (minSdk 21, ARM/ARM64/x86/x86_64, V1+V2)
Write-Host ('[5/5] [#################### 100%] Compiling AstravexBrowser.apk (API ' + $chosenSdk + ', minSdk 21)...')
Push-Location $projDir
try {
  & $gradleExe assembleDebug --no-daemon ("-PastravexCompileSdk=" + $chosenSdk) ("-PastravexTargetSdk=" + $chosenSdk)
  if ($LASTEXITCODE -ne 0) { throw ('Gradle build exited with code ' + $LASTEXITCODE) }
} finally {
  Pop-Location
}

$builtApk = Join-Path $projDir 'app\\build\\outputs\\apk\\debug\\app-debug.apk'
if (-not (Test-Path $builtApk)) { throw 'Built APK not found after Gradle finished.' }

$desktopApk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'AstravexBrowser.apk'
$localApk = Join-Path $workDir 'AstravexBrowser.apk'
Copy-Item -Force $builtApk $desktopApk
Copy-Item -Force $builtApk $localApk

Write-Host ''
Write-Host ('[OK] APK successfully built: ' + $desktopApk)
Write-Host ('[OK] Size: ' + [Math]::Round((Get-Item $desktopApk).Length / 1MB, 2) + ' MB')

# Auto-install onto USB-connected Android device if adb finds one
$adbExe = Join-Path $sdkRoot 'platform-tools\\adb.exe'
if (Test-Path $adbExe) {
  try {
    $state = (& $adbExe get-state 2>$null | Out-String).Trim()
    if ($state -eq 'device') {
      Write-Host '[>>] Connected Android phone detected via USB! Installing AstravexBrowser.apk...'
      & $adbExe install -r $desktopApk
      & $adbExe shell am start -n com.astravex.browser/.MainActivity | Out-Null
      Write-Host '[OK] Astravex Browser installed and launched on your phone!'
    }
  } catch {}
}

try { Start-Process 'explorer.exe' ('/select,"' + $desktopApk + '"') } catch {}
exit 0
`;

  return script.replace(/\r?\n/g, '\r\n');
}

/**
 * Automated Linux / macOS / WSL / Termux APK Builder Script (LF line endings).
 * Bootstraps JDK 17, Android SDK commandlinetools (Android 17 / API 37 with fallback), and Gradle 8.11.1 automatically,
 * compiles universal AstravexBrowser.apk (minSdk 21, all ABIs, V1+V2), and installs via ADB if connected.
 */
export function buildAndroidApkBuilderSh(baseOrigin: string): string {
  const cleanOrigin = (baseOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
  const pkgUrl = `${cleanOrigin}/api/android-package`;

  const script = `#!/usr/bin/env bash
set -euo pipefail

PKG_URL="${pkgUrl}"
WORK_DIR="\${HOME}/astravex-android-builder"
TOOL_DIR="\${HOME}/.local/share/astravex-android-toolchain"
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"

OS_NAME="$(uname -s)"
ARCH_NAME="$(uname -m)"
IS_TERMUX=0
if [ -d "/data/data/com.termux" ] || [[ "\${PREFIX:-}" == *"com.termux"* ]]; then
  IS_TERMUX=1
fi

step_msg() {
  echo "[\$1] [\$2] \$3"
}

fetch_file() {
  local url="\$1"
  local dest="\$2"
  echo "    [>>] Downloading \$(basename "\$dest")..."
  if command -v curl >/dev/null 2>&1; then
    curl -fL --progress-bar "\$url" -o "\$dest"
  elif command -v wget >/dev/null 2>&1; then
    wget --show-progress -O "\$dest" "\$url"
  else
    echo "[!] curl or wget is required."
    exit 1
  fi
}

extract_zip() {
  local zip_path="\$1"
  local out_dir="\$2"
  if command -v unzip >/dev/null 2>&1; then
    unzip -qo "\$zip_path" -d "\$out_dir"
  else
    python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])" "\$zip_path" "\$out_dir"
  fi
}

echo "============================================================================"
echo "  Astravex Browser for Android - Automated APK Builder"
echo "============================================================================"
echo ""

mkdir -p "\$WORK_DIR" "\$TOOL_DIR"

# Step 1: Project Source
step_msg "1/5" "####---------------- 20%" "Preparing Astravex Android project source..."
if [ -f "\$SCRIPT_DIR/settings.gradle.kts" ] && [ -f "\$SCRIPT_DIR/app/build.gradle.kts" ]; then
  PROJ_DIR="\$SCRIPT_DIR"
  echo "    [OK] Using local project folder: \$PROJ_DIR"
else
  TMP_ZIP="\$(mktemp /tmp/astravex-android-XXXXXX.zip 2>/dev/null || echo "\$WORK_DIR/Astravex-Android-App.zip")"
  fetch_file "\$PKG_URL" "\$TMP_ZIP"
  rm -rf "\$WORK_DIR/Astravex-Android-App"
  extract_zip "\$TMP_ZIP" "\$WORK_DIR"
  rm -f "\$TMP_ZIP"
  PROJ_DIR="\$WORK_DIR/Astravex-Android-App"
  echo "    [OK] Extracted project to: \$PROJ_DIR"
fi

# Step 2: Java JDK 17+
step_msg "2/5" "########------------ 40%" "Checking Java JDK 17+..."
FOUND_JAVA_HOME=""
if command -v java >/dev/null 2>&1; then
  JAVA_MAJ="$(java -version 2>&1 | sed -n 's/.*version "\\([0-9]*\\).*/\\1/p' | head -n 1 || echo "0")"
  if [ "\${JAVA_MAJ:-0}" -ge 17 ]; then
    FOUND_JAVA_HOME="$(dirname "$(dirname "$(readlink -f "$(command -v java)" 2>/dev/null || command -v java)")")"
  fi
fi

CACHED_JDK="\$TOOL_DIR/jdk17"
if [ -z "\$FOUND_JAVA_HOME" ] && [ -x "\$CACHED_JDK/bin/java" ]; then
  FOUND_JAVA_HOME="\$CACHED_JDK"
fi

if [ -z "\$FOUND_JAVA_HOME" ]; then
  if [ "\$IS_TERMUX" -eq 1 ]; then
    echo "    [>>] Installing OpenJDK 17 in Termux..."
    pkg update -y && pkg install -y openjdk-17
    FOUND_JAVA_HOME="\$(dirname "\$(dirname "\$(command -v java)")")"
  else
    ADOPT_OS="linux"
    [ "\$OS_NAME" = "Darwin" ] && ADOPT_OS="mac"
    ADOPT_ARCH="x64"
    case "\$ARCH_NAME" in
      aarch64|arm64) ADOPT_ARCH="aarch64" ;;
    esac
    JDK_URL="https://api.adoptium.net/v3/binary/latest/17/ga/\${ADOPT_OS}/\${ADOPT_ARCH}/jdk/hotspot/normal/eclipse"
    JDK_TAR="\$TOOL_DIR/temurin-jdk17.tar.gz"
    JDK_TMP="\$TOOL_DIR/jdk-extract"
    fetch_file "\$JDK_URL" "\$JDK_TAR"
    rm -rf "\$JDK_TMP" "\$CACHED_JDK"
    mkdir -p "\$JDK_TMP"
    tar -xzf "\$JDK_TAR" -C "\$JDK_TMP"
    INNER_JDK="$(find "\$JDK_TMP" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
    if [ "\$ADOPT_OS" = "mac" ] && [ -d "\$INNER_JDK/Contents/Home" ]; then
      mv "\$INNER_JDK/Contents/Home" "\$CACHED_JDK"
    else
      mv "\$INNER_JDK" "\$CACHED_JDK"
    fi
    rm -rf "\$JDK_TAR" "\$JDK_TMP"
    FOUND_JAVA_HOME="\$CACHED_JDK"
  fi
fi
export JAVA_HOME="\$FOUND_JAVA_HOME"
export PATH="\$JAVA_HOME/bin:\$PATH"
echo "    [OK] JAVA_HOME = \$JAVA_HOME"

# Step 3: Android 17 SDK (API 37, with graceful fallback to 36/35/34) + Command-Line Tools
step_msg "3/5" "############-------- 60%" "Checking Android 17 SDK (API 37) & build-tools..."
SDK_ROOT="\${ANDROID_HOME:-\${ANDROID_SDK_ROOT:-}}"
if [ -z "\$SDK_ROOT" ] && [ -d "\${HOME}/Android/Sdk" ]; then
  SDK_ROOT="\${HOME}/Android/Sdk"
fi
if [ -z "\$SDK_ROOT" ] && [ -d "\${HOME}/Library/Android/sdk" ]; then
  SDK_ROOT="\${HOME}/Library/Android/sdk"
fi
if [ -z "\$SDK_ROOT" ]; then
  SDK_ROOT="\$TOOL_DIR/android-sdk"
fi
mkdir -p "\$SDK_ROOT"

SDKMANAGER="\$SDK_ROOT/cmdline-tools/latest/bin/sdkmanager"
if [ ! -x "\$SDKMANAGER" ]; then
  CMD_OS="linux"
  [ "\$OS_NAME" = "Darwin" ] && CMD_OS="mac"
  CMD_URL="https://dl.google.com/android/repository/commandlinetools-\${CMD_OS}-11076708_latest.zip"
  CMD_ZIP="\$TOOL_DIR/commandlinetools.zip"
  CMD_TMP="\$TOOL_DIR/cmdline-tmp"
  fetch_file "\$CMD_URL" "\$CMD_ZIP"
  rm -rf "\$CMD_TMP" "\$SDK_ROOT/cmdline-tools/latest"
  mkdir -p "\$CMD_TMP" "\$SDK_ROOT/cmdline-tools"
  extract_zip "\$CMD_ZIP" "\$CMD_TMP"
  if [ -d "\$CMD_TMP/cmdline-tools" ]; then
    mv "\$CMD_TMP/cmdline-tools" "\$SDK_ROOT/cmdline-tools/latest"
  else
    mv "\$CMD_TMP" "\$SDK_ROOT/cmdline-tools/latest"
  fi
  chmod +x "\$SDK_ROOT/cmdline-tools/latest/bin/"* 2>/dev/null || true
  rm -rf "\$CMD_ZIP" "\$CMD_TMP"
fi

CHOSEN_SDK=""
for API in 37 36 35 34; do
  if [ -f "\$SDK_ROOT/platforms/android-\${API}/android.jar" ]; then
    CHOSEN_SDK="\$API"
    break
  fi
done

if [ -z "\$CHOSEN_SDK" ]; then
  echo "    [>>] Accepting Android SDK licenses & installing Android 17 (API 37)..."
  set +o pipefail
  yes | "\$SDKMANAGER" --sdk_root="\$SDK_ROOT" --licenses >/dev/null 2>&1 || true
  set -o pipefail
  "\$SDKMANAGER" --sdk_root="\$SDK_ROOT" "platform-tools" >/dev/null 2>&1 || true
  for API in 37 36 35 34; do
    if "\$SDKMANAGER" --sdk_root="\$SDK_ROOT" "platforms;android-\${API}" "build-tools;\${API}.0.0"; then
      if [ -f "\$SDK_ROOT/platforms/android-\${API}/android.jar" ]; then
        CHOSEN_SDK="\$API"
        break
      fi
    fi
  done
  if [ -z "\$CHOSEN_SDK" ]; then
    "\$SDKMANAGER" --sdk_root="\$SDK_ROOT" "platforms;android-34" "build-tools;34.0.0"
    CHOSEN_SDK="34"
  fi
fi

export ANDROID_HOME="\$SDK_ROOT"
export ANDROID_SDK_ROOT="\$SDK_ROOT"
printf 'sdk.dir=%s\n' "\$SDK_ROOT" > "\$PROJ_DIR/local.properties"
echo "    [OK] ANDROID_HOME = \$SDK_ROOT (API \$CHOSEN_SDK)"

# Step 4: Gradle 8.11.1 (AGP 8.9.0 compatible for Android 17)
step_msg "4/5" "################---- 80%" "Checking Gradle 8.11.1..."
GRADLE_BIN=""
CACHED_GRADLE="\$TOOL_DIR/gradle-8.11.1/bin/gradle"
if [ -x "\$CACHED_GRADLE" ]; then
  GRADLE_BIN="\$CACHED_GRADLE"
fi
if [ -z "\$GRADLE_BIN" ]; then
  GR_ZIP="\$TOOL_DIR/gradle-8.11.1-bin.zip"
  fetch_file "https://services.gradle.org/distributions/gradle-8.11.1-bin.zip" "\$GR_ZIP"
  extract_zip "\$GR_ZIP" "\$TOOL_DIR"
  rm -f "\$GR_ZIP"
  chmod +x "\$CACHED_GRADLE"
  GRADLE_BIN="\$CACHED_GRADLE"
fi
echo "    [OK] Gradle = \$GRADLE_BIN"

# Step 5: Compile universal AstravexBrowser.apk (minSdk 21, ARM/ARM64/x86/x86_64, V1+V2)
step_msg "5/5" "#################### 100%" "Compiling AstravexBrowser.apk (API \$CHOSEN_SDK, minSdk 21)..."
(cd "\$PROJ_DIR" && "\$GRADLE_BIN" assembleDebug --no-daemon "-PastravexCompileSdk=\${CHOSEN_SDK}" "-PastravexTargetSdk=\${CHOSEN_SDK}")

BUILT_APK="\$PROJ_DIR/app/build/outputs/apk/debug/app-debug.apk"
if [ ! -f "\$BUILT_APK" ]; then
  echo "[!] Build finished without producing app-debug.apk"
  exit 1
fi

FINAL_APK="\${HOME}/AstravexBrowser.apk"
cp -f "\$BUILT_APK" "\$FINAL_APK"
[ -d "\${HOME}/Desktop" ] && cp -f "\$BUILT_APK" "\${HOME}/Desktop/AstravexBrowser.apk" && FINAL_APK="\${HOME}/Desktop/AstravexBrowser.apk"
if [ "\$IS_TERMUX" -eq 1 ] && [ -d "/sdcard/Download" ] && [ -w "/sdcard/Download" ]; then
  cp -f "\$BUILT_APK" "/sdcard/Download/AstravexBrowser.apk"
  FINAL_APK="/sdcard/Download/AstravexBrowser.apk"
fi

echo ""
echo "[OK] AstravexBrowser.apk built cleanly at: \$FINAL_APK"

ADB_BIN="\$SDK_ROOT/platform-tools/adb"
if [ ! -x "\$ADB_BIN" ]; then
  ADB_BIN="$(command -v adb || true)"
fi
if [ -n "\$ADB_BIN" ] && "\$ADB_BIN" get-state >/dev/null 2>&1; then
  echo "[>>] Connected Android device detected! Installing APK via ADB..."
  "\$ADB_BIN" install -r "\$FINAL_APK"
  "\$ADB_BIN" shell am start -n com.astravex.browser/.MainActivity >/dev/null 2>&1 || true
  echo "[OK] Astravex Browser installed and launched on your phone!"
fi
`;

  return script.replace(/\r\n/g, '\n');
}
