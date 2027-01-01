import fs from 'node:fs';
import path from 'node:path';
import type { ZipEntryItem } from './windowsPackageBuilder';

const DEFAULT_ORIGIN = 'https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app';

export const APPLE_SDK_CONFIG = {
  sdkName: 'Apple iOS / iPadOS SDK (Xcode)',
  minIosVersion: '15.0',
  swiftVersion: '5.0',
  framework: 'SwiftUI + UIKit + WebKit (WKWebView)',
  bundleIdentifier: 'com.astravex.browser',
  deviceFamily: 'iPhone & iPad (Universal)',
  xcodeSelectCmd: 'sudo xcode-select --switch /Applications/Xcode.app/Contents/Developer',
  sdkPathCmd: 'xcrun --sdk iphoneos --show-sdk-path',
  cloudBuildPlatform: 'GitHub Actions (macos-latest)',
  cocoapodsInstallCmd: 'sudo gem install cocoapods',
} as const;

function readPublicFile(relPath: string): Buffer | null {
  try {
    const full = path.join(process.cwd(), 'public', relPath);
    if (fs.existsSync(full)) return fs.readFileSync(full);
  } catch {}
  return null;
}

/**
 * Generates an LF-only macOS setup & verification script for Apple SDK / iOS SDK (Xcode).
 * Also prints clear Cloud Build guidance when executed on Windows/Linux (since Xcode requires macOS).
 */
export function buildIosSetupSh(baseOrigin: string): string {
  const cleanOrigin = (baseOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
  const zipUrl = `${cleanOrigin}/api/ios-package`;

  const script = `#!/usr/bin/env bash
set -euo pipefail

APP_DIR="\${PWD}/Astravex-iOS-App"
ZIP_URL="${zipUrl}"
BUILD_NOW=0
if [ "\${1:-}" = "--build" ]; then
  BUILD_NOW=1
fi

echo "============================================================================"
echo "  Astravex Browser  (Apple SDK / iOS SDK - Xcode Setup & Build)"
echo "============================================================================"
echo ""

OS_NAME="\$(uname -s 2>/dev/null || echo Unknown)"
if [ "\$OS_NAME" != "Darwin" ]; then
  echo "[!] Apple Xcode and iOS SDK only run on macOS."
  echo "    Detected OS: \$OS_NAME"
  echo ""
  echo "    To build AstravexBrowser.ipa from Windows or Linux:"
  echo "      1. Download the project ZIP: \$ZIP_URL"
  echo "      2. Extract and push it to a GitHub repository."
  echo "      3. Open the Actions tab -> 'Build Astravex iOS IPA (Apple SDK)' -> Run workflow."
  echo "      4. Download the generated AstravexBrowser.ipa artifact."
  echo "      (Or use Codemagic / Expo EAS / AWS EC2 Mac / MacStadium.)"
  exit 0
fi

echo "[1/4] Checking Xcode installation..."
if [ ! -d "/Applications/Xcode.app/Contents/Developer" ]; then
  echo "[!] Xcode not found at /Applications/Xcode.app."
  echo "    Please install Xcode from the Mac App Store or https://developer.apple.com/xcode/"
  echo "    Then re-run this script."
  exit 1
fi

ACTIVE_DEV="\$(xcode-select -p 2>/dev/null || true)"
if [ "\$ACTIVE_DEV" != "/Applications/Xcode.app/Contents/Developer" ]; then
  echo "    [>>] Switching developer tools to Xcode..."
  sudo xcode-select --switch /Applications/Xcode.app/Contents/Developer
fi
echo "    [OK] Developer dir: \$(xcode-select -p)"

echo "[2/4] Verifying Apple iOS SDK link..."
SDK_PATH="\$(xcrun --sdk iphoneos --show-sdk-path)"
SDK_VER="\$(xcrun --sdk iphoneos --show-sdk-version 2>/dev/null || echo unknown)"
echo "    [OK] iOS SDK \$SDK_VER found at: \$SDK_PATH"

if command -v pod >/dev/null 2>&1; then
  echo "    [OK] CocoaPods installed: \$(pod --version)"
else
  echo "    [i] CocoaPods is optional for this pure Swift/SwiftUI project."
  echo "        If you add external pods later, install with: sudo gem install cocoapods"
fi

echo "[3/4] Preparing Astravex Xcode project..."
if [ -f "./AstravexBrowser.xcodeproj/project.pbxproj" ]; then
  PROJ_DIR="\${PWD}"
elif [ -f "\${APP_DIR}/AstravexBrowser.xcodeproj/project.pbxproj" ]; then
  PROJ_DIR="\${APP_DIR}"
else
  TMP_ZIP="\$(mktemp /tmp/astravex-ios-XXXXXX.zip)"
  echo "    [>>] Downloading project from \$ZIP_URL ..."
  curl -fL --progress-bar "\$ZIP_URL" -o "\$TMP_ZIP"
  mkdir -p "\$APP_DIR"
  unzip -qo "\$TMP_ZIP" -d "\${PWD}"
  rm -f "\$TMP_ZIP"
  PROJ_DIR="\${APP_DIR}"
fi

echo "[4/4] Ready: \${PROJ_DIR}/AstravexBrowser.xcodeproj"
if [ "\$BUILD_NOW" = "1" ]; then
  echo "    [>>] Building unsigned iOS Release archive via xcodebuild..."
  cd "\$PROJ_DIR"
  rm -rf build
  xcodebuild \\
    -project AstravexBrowser.xcodeproj \\
    -scheme AstravexBrowser \\
    -configuration Release \\
    -sdk iphoneos \\
    -derivedDataPath build/DerivedData \\
    CODE_SIGNING_ALLOWED=NO \\
    CODE_SIGNING_REQUIRED=NO \\
    CODE_SIGN_IDENTITY="" \\
    build
  mkdir -p build/Payload
  cp -R build/DerivedData/Build/Products/Release-iphoneos/AstravexBrowser.app build/Payload/
  (cd build && zip -qr AstravexBrowser.ipa Payload)
  echo "    [OK] Built: \${PROJ_DIR}/build/AstravexBrowser.ipa"
else
  echo "    [>>] Opening project in Xcode..."
  open "\${PROJ_DIR}/AstravexBrowser.xcodeproj" || true
fi
`;

  return script.replace(/\r\n/g, '\n');
}

/**
 * Generates a complete, valid Apple SDK / iOS SDK (Xcode Swift + SwiftUI + WKWebView)
 * project package with universal iPhone & iPad support and a GitHub Actions macOS Cloud Build workflow.
 */
export function buildIosPackageEntries(baseOrigin: string): ZipEntryItem[] {
  const cleanOrigin = (baseOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
  const appStartUrl = `${cleanOrigin}/?standalone=1&platform=ios`;
  const root = 'Astravex-iOS-App';

  const appSwift = `import SwiftUI

@main
struct AstravexBrowserApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                .preferredColorScheme(.dark)
        }
    }
}
`;

  const contentViewSwift = `import SwiftUI
import UIKit
import WebKit

private let astravexStartURL = URL(string: "${appStartUrl}")!

struct ContentView: View {
    @State private var loadError: String?
    @State private var isLoading = true
    @State private var reloadToken = 0

    var body: some View {
        ZStack(alignment: .top) {
            Color(red: 0.024, green: 0.035, blue: 0.086)
                .ignoresSafeArea()

            AstravexWebView(
                url: astravexStartURL,
                reloadToken: reloadToken,
                isLoading: $isLoading,
                loadError: $loadError
            )
            .ignoresSafeArea(.container, edges: [.bottom])

            if isLoading && loadError == nil {
                ProgressView()
                    .progressViewStyle(.linear)
                    .tint(Color(red: 0.22, green: 0.74, blue: 0.97))
                    .frame(height: 2)
            }

            if let message = loadError {
                VStack(spacing: 14) {
                    Image(systemName: "wifi.exclamationmark")
                        .font(.system(size: 40, weight: .semibold))
                        .foregroundColor(Color(red: 0.22, green: 0.74, blue: 0.97))
                    Text("Astravex Browser")
                        .font(.title3.bold())
                        .foregroundColor(.white)
                    Text(message)
                        .font(.footnote)
                        .foregroundColor(Color.white.opacity(0.75))
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 28)
                    Button(action: {
                        loadError = nil
                        reloadToken += 1
                    }) {
                        Text("إعادة المحاولة · Retry")
                            .font(.subheadline.bold())
                            .foregroundColor(.white)
                            .padding(.horizontal, 22)
                            .padding(.vertical, 10)
                            .background(Color.indigo)
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Color(red: 0.024, green: 0.035, blue: 0.086))
            }
        }
    }
}

struct AstravexWebView: UIViewRepresentable {
    let url: URL
    let reloadToken: Int
    @Binding var isLoading: Bool
    @Binding var loadError: String?

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.allowsAirPlayForMediaPlayback = true
        config.allowsPictureInPictureMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.javaScriptCanOpenWindowsAutomatically = true
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        config.applicationNameForUserAgent = "AstravexiOS/3.0"

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 0.024, green: 0.035, blue: 0.086, alpha: 1.0)
        webView.scrollView.backgroundColor = UIColor(red: 0.024, green: 0.035, blue: 0.086, alpha: 1.0)
        webView.scrollView.bounces = true

        let refresh = UIRefreshControl()
        refresh.tintColor = UIColor(red: 0.22, green: 0.74, blue: 0.97, alpha: 1.0)
        refresh.addTarget(context.coordinator, action: #selector(Coordinator.handleRefresh(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refresh

        context.coordinator.webView = webView
        context.coordinator.lastReloadToken = reloadToken
        webView.load(URLRequest(url: url, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 30))
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        if context.coordinator.lastReloadToken != reloadToken {
            context.coordinator.lastReloadToken = reloadToken
            if uiView.url == nil {
                uiView.load(URLRequest(url: url))
            } else {
                uiView.reload()
            }
        }
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        var parent: AstravexWebView
        weak var webView: WKWebView?
        var lastReloadToken = 0

        init(_ parent: AstravexWebView) {
            self.parent = parent
        }

        @objc func handleRefresh(_ sender: UIRefreshControl) {
            webView?.reload()
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
                sender.endRefreshing()
            }
        }

        func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
            DispatchQueue.main.async {
                self.parent.isLoading = true
                self.parent.loadError = nil
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            DispatchQueue.main.async {
                self.parent.isLoading = false
                webView.scrollView.refreshControl?.endRefreshing()
            }
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            handleError(error)
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            handleError(error)
        }

        private func handleError(_ error: Error) {
            let nsErr = error as NSError
            if nsErr.code == NSURLErrorCancelled { return }
            DispatchQueue.main.async {
                self.parent.isLoading = false
                self.webView?.scrollView.refreshControl?.endRefreshing()
                self.parent.loadError = error.localizedDescription
            }
        }

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            if let reqURL = navigationAction.request.url,
               let scheme = reqURL.scheme?.lowercased(),
               scheme != "http" && scheme != "https" && scheme != "about" && scheme != "blob" && scheme != "data" {
                UIApplication.shared.open(reqURL, options: [:], completionHandler: nil)
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }

        func webView(
            _ webView: WKWebView,
            createWebViewWith configuration: WKWebViewConfiguration,
            for navigationAction: WKNavigationAction,
            windowFeatures: WKWindowFeatures
        ) -> WKWebView? {
            if navigationAction.targetFrame == nil {
                webView.load(navigationAction.request)
            }
            return nil
        }

        func webView(
            _ webView: WKWebView,
            runJavaScriptAlertPanelWithMessage message: String,
            initiatedByFrame frame: WKFrameInfo,
            completionHandler: @escaping () -> Void
        ) {
            guard let root = topViewController() else {
                completionHandler()
                return
            }
            let alert = UIAlertController(title: "Astravex", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
            root.present(alert, animated: true)
        }

        func webView(
            _ webView: WKWebView,
            runJavaScriptConfirmPanelWithMessage message: String,
            initiatedByFrame frame: WKFrameInfo,
            completionHandler: @escaping (Bool) -> Void
        ) {
            guard let root = topViewController() else {
                completionHandler(false)
                return
            }
            let alert = UIAlertController(title: "Astravex", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
            root.present(alert, animated: true)
        }

        private func topViewController() -> UIViewController? {
            UIApplication.shared.connectedScenes
                .compactMap { $0 as? UIWindowScene }
                .flatMap { $0.windows }
                .first { $0.isKeyWindow }?
                .rootViewController
        }
    }
}
`;

  const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleDevelopmentRegion</key>
    <string>$(DEVELOPMENT_LANGUAGE)</string>
    <key>CFBundleDisplayName</key>
    <string>Astravex</string>
    <key>CFBundleExecutable</key>
    <string>$(EXECUTABLE_NAME)</string>
    <key>CFBundleIdentifier</key>
    <string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
    <key>CFBundleInfoDictionaryVersion</key>
    <string>6.0</string>
    <key>CFBundleName</key>
    <string>$(PRODUCT_NAME)</string>
    <key>CFBundlePackageType</key>
    <string>APPL</string>
    <key>CFBundleShortVersionString</key>
    <string>3.0.0</string>
    <key>CFBundleVersion</key>
    <string>3</string>
    <key>LSRequiresIPhoneOS</key>
    <true/>
    <key>UILaunchScreen</key>
    <dict>
        <key>UIColorName</key>
        <string></string>
    </dict>
    <key>UISupportedInterfaceOrientations</key>
    <array>
        <string>UIInterfaceOrientationPortrait</string>
        <string>UIInterfaceOrientationLandscapeLeft</string>
        <string>UIInterfaceOrientationLandscapeRight</string>
    </array>
    <key>UISupportedInterfaceOrientations~ipad</key>
    <array>
        <string>UIInterfaceOrientationPortrait</string>
        <string>UIInterfaceOrientationPortraitUpsideDown</string>
        <string>UIInterfaceOrientationLandscapeLeft</string>
        <string>UIInterfaceOrientationLandscapeRight</string>
    </array>
    <key>UIStatusBarStyle</key>
    <string>UIStatusBarStyleLightContent</string>
    <key>UIViewControllerBasedStatusBarAppearance</key>
    <false/>
    <key>NSAppTransportSecurity</key>
    <dict>
        <key>NSAllowsArbitraryLoads</key>
        <true/>
    </dict>
    <key>NSCameraUsageDescription</key>
    <string>Astravex Browser uses the camera only when you allow a website to access it.</string>
    <key>NSMicrophoneUsageDescription</key>
    <string>Astravex Browser uses the microphone for voice search and websites you allow.</string>
    <key>NSPhotoLibraryUsageDescription</key>
    <string>Astravex Browser accesses photos only when you choose to upload a file.</string>
    <key>CFBundleURLTypes</key>
    <array>
        <dict>
            <key>CFBundleURLName</key>
            <string>com.astravex.browser</string>
            <key>CFBundleURLSchemes</key>
            <array>
                <string>astravex</string>
            </array>
        </dict>
    </array>
</dict>
</plist>
`;

  const assetsContents = `{
  "info" : {
    "author" : "xcode",
    "version" : 1
  }
}
`;

  const appIconContents = `{
  "images" : [
    {
      "filename" : "AppIcon-512.png",
      "idiom" : "universal",
      "platform" : "ios",
      "size" : "1024x1024"
    }
  ],
  "info" : {
    "author" : "xcode",
    "version" : 1
  }
}
`;

  // Valid minimal Xcode project (objectVersion = 56) targeting Apple iOS SDK 15.0+ Universal
  const pbxproj = `// !$*UTF8*$!
{
	archiveVersion = 1;
	classes = {
	};
	objectVersion = 56;
	objects = {

/* Begin PBXBuildFile section */
		AX0000000000000000000001 /* AstravexBrowserApp.swift in Sources */ = {isa = PBXBuildFile; fileRef = AX0000000000000000000011 /* AstravexBrowserApp.swift */; };
		AX0000000000000000000002 /* ContentView.swift in Sources */ = {isa = PBXBuildFile; fileRef = AX0000000000000000000012 /* ContentView.swift */; };
		AX0000000000000000000003 /* Assets.xcassets in Resources */ = {isa = PBXBuildFile; fileRef = AX0000000000000000000013 /* Assets.xcassets */; };
		AX0000000000000000000004 /* WebKit.framework in Frameworks */ = {isa = PBXBuildFile; fileRef = AX0000000000000000000015 /* WebKit.framework */; };
/* End PBXBuildFile section */

/* Begin PBXFileReference section */
		AX0000000000000000000010 /* AstravexBrowser.app */ = {isa = PBXFileReference; explicitFileType = wrapper.application; includeInIndex = 0; path = AstravexBrowser.app; sourceTree = BUILT_PRODUCTS_DIR; };
		AX0000000000000000000011 /* AstravexBrowserApp.swift */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = AstravexBrowserApp.swift; sourceTree = "<group>"; };
		AX0000000000000000000012 /* ContentView.swift */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = ContentView.swift; sourceTree = "<group>"; };
		AX0000000000000000000013 /* Assets.xcassets */ = {isa = PBXFileReference; lastKnownFileType = folder.assetcatalog; path = Assets.xcassets; sourceTree = "<group>"; };
		AX0000000000000000000014 /* Info.plist */ = {isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = Info.plist; sourceTree = "<group>"; };
		AX0000000000000000000015 /* WebKit.framework */ = {isa = PBXFileReference; lastKnownFileType = wrapper.framework; name = WebKit.framework; path = System/Library/Frameworks/WebKit.framework; sourceTree = SDKROOT; };
/* End PBXFileReference section */

/* Begin PBXFrameworksBuildPhase section */
		AX0000000000000000000020 /* Frameworks */ = {
			isa = PBXFrameworksBuildPhase;
			buildActionMask = 2147483647;
			files = (
				AX0000000000000000000004 /* WebKit.framework in Frameworks */,
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
/* End PBXFrameworksBuildPhase section */

/* Begin PBXGroup section */
		AX0000000000000000000030 = {
			isa = PBXGroup;
			children = (
				AX0000000000000000000031 /* AstravexBrowser */,
				AX0000000000000000000032 /* Frameworks */,
				AX0000000000000000000033 /* Products */,
			);
			sourceTree = "<group>";
		};
		AX0000000000000000000031 /* AstravexBrowser */ = {
			isa = PBXGroup;
			children = (
				AX0000000000000000000011 /* AstravexBrowserApp.swift */,
				AX0000000000000000000012 /* ContentView.swift */,
				AX0000000000000000000013 /* Assets.xcassets */,
				AX0000000000000000000014 /* Info.plist */,
			);
			path = AstravexBrowser;
			sourceTree = "<group>";
		};
		AX0000000000000000000032 /* Frameworks */ = {
			isa = PBXGroup;
			children = (
				AX0000000000000000000015 /* WebKit.framework */,
			);
			name = Frameworks;
			sourceTree = "<group>";
		};
		AX0000000000000000000033 /* Products */ = {
			isa = PBXGroup;
			children = (
				AX0000000000000000000010 /* AstravexBrowser.app */,
			);
			name = Products;
			sourceTree = "<group>";
		};
/* End PBXGroup section */

/* Begin PBXNativeTarget section */
		AX0000000000000000000040 /* AstravexBrowser */ = {
			isa = PBXNativeTarget;
			buildConfigurationList = AX0000000000000000000061 /* Build configuration list for PBXNativeTarget "AstravexBrowser" */;
			buildPhases = (
				AX0000000000000000000050 /* Sources */,
				AX0000000000000000000020 /* Frameworks */,
				AX0000000000000000000051 /* Resources */,
			);
			buildRules = (
			);
			dependencies = (
			);
			name = AstravexBrowser;
			productName = AstravexBrowser;
			productReference = AX0000000000000000000010 /* AstravexBrowser.app */;
			productType = "com.apple.product-type.application";
		};
/* End PBXNativeTarget section */

/* Begin PBXProject section */
		AX0000000000000000000045 /* Project object */ = {
			isa = PBXProject;
			attributes = {
				BuildIndependentTargetsInParallel = 1;
				LastSwiftUpdateCheck = 1600;
				LastUpgradeCheck = 1600;
				TargetAttributes = {
					AX0000000000000000000040 = {
						CreatedOnToolsVersion = 16.0;
					};
				};
			};
			buildConfigurationList = AX0000000000000000000060 /* Build configuration list for PBXProject "AstravexBrowser" */;
			compatibilityVersion = "Xcode 14.0";
			developmentRegion = en;
			hasScannedForEncodings = 0;
			knownRegions = (
				en,
				ar,
				Base,
			);
			mainGroup = AX0000000000000000000030;
			productRefGroup = AX0000000000000000000033 /* Products */;
			projectDirPath = "";
			projectRoot = "";
			targets = (
				AX0000000000000000000040 /* AstravexBrowser */,
			);
		};
/* End PBXProject section */

/* Begin PBXResourcesBuildPhase section */
		AX0000000000000000000051 /* Resources */ = {
			isa = PBXResourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
				AX0000000000000000000003 /* Assets.xcassets in Resources */,
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
/* End PBXResourcesBuildPhase section */

/* Begin PBXSourcesBuildPhase section */
		AX0000000000000000000050 /* Sources */ = {
			isa = PBXSourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
				AX0000000000000000000001 /* AstravexBrowserApp.swift in Sources */,
				AX0000000000000000000002 /* ContentView.swift in Sources */,
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
/* End PBXSourcesBuildPhase section */

/* Begin XCBuildConfiguration section */
		AX0000000000000000000070 /* Debug */ = {
			isa = XCBuildConfiguration;
			buildSettings = {
				ALWAYS_SEARCH_USER_PATHS = NO;
				CLANG_ENABLE_MODULES = YES;
				CLANG_ENABLE_OBJC_ARC = YES;
				DEBUG_INFORMATION_FORMAT = dwarf;
				ENABLE_TESTABILITY = YES;
				IPHONEOS_DEPLOYMENT_TARGET = 15.0;
				MTL_ENABLE_DEBUG_INFO = INCLUDE_SOURCE;
				ONLY_ACTIVE_ARCH = YES;
				SDKROOT = iphoneos;
				SWIFT_OPTIMIZATION_LEVEL = "-Onone";
			};
			name = Debug;
		};
		AX0000000000000000000071 /* Release */ = {
			isa = XCBuildConfiguration;
			buildSettings = {
				ALWAYS_SEARCH_USER_PATHS = NO;
				CLANG_ENABLE_MODULES = YES;
				CLANG_ENABLE_OBJC_ARC = YES;
				DEBUG_INFORMATION_FORMAT = "dwarf-with-dsym";
				ENABLE_NS_ASSERTIONS = NO;
				IPHONEOS_DEPLOYMENT_TARGET = 15.0;
				SDKROOT = iphoneos;
				SWIFT_COMPILATION_MODE = wholemodule;
				SWIFT_OPTIMIZATION_LEVEL = "-O";
			};
			name = Release;
		};
		AX0000000000000000000072 /* Debug */ = {
			isa = XCBuildConfiguration;
			buildSettings = {
				ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;
				CODE_SIGN_STYLE = Automatic;
				CURRENT_PROJECT_VERSION = 3;
				GENERATE_INFOPLIST_FILE = NO;
				INFOPLIST_FILE = AstravexBrowser/Info.plist;
				IPHONEOS_DEPLOYMENT_TARGET = 15.0;
				MARKETING_VERSION = 3.0.0;
				PRODUCT_BUNDLE_IDENTIFIER = com.astravex.browser;
				PRODUCT_NAME = "$(TARGET_NAME)";
				SWIFT_VERSION = 5.0;
				TARGETED_DEVICE_FAMILY = "1,2";
			};
			name = Debug;
		};
		AX0000000000000000000073 /* Release */ = {
			isa = XCBuildConfiguration;
			buildSettings = {
				ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;
				CODE_SIGN_STYLE = Automatic;
				CURRENT_PROJECT_VERSION = 3;
				GENERATE_INFOPLIST_FILE = NO;
				INFOPLIST_FILE = AstravexBrowser/Info.plist;
				IPHONEOS_DEPLOYMENT_TARGET = 15.0;
				MARKETING_VERSION = 3.0.0;
				PRODUCT_BUNDLE_IDENTIFIER = com.astravex.browser;
				PRODUCT_NAME = "$(TARGET_NAME)";
				SWIFT_VERSION = 5.0;
				TARGETED_DEVICE_FAMILY = "1,2";
			};
			name = Release;
		};
/* End XCBuildConfiguration section */

/* Begin XCConfigurationList section */
		AX0000000000000000000060 /* Build configuration list for PBXProject "AstravexBrowser" */ = {
			isa = XCConfigurationList;
			buildConfigurations = (
				AX0000000000000000000070 /* Debug */,
				AX0000000000000000000071 /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		};
		AX0000000000000000000061 /* Build configuration list for PBXNativeTarget "AstravexBrowser" */ = {
			isa = XCConfigurationList;
			buildConfigurations = (
				AX0000000000000000000072 /* Debug */,
				AX0000000000000000000073 /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		};
/* End XCConfigurationList section */
	};
	rootObject = AX0000000000000000000045 /* Project object */;
}
`;

  const ghWorkflow = `name: Build Astravex iOS IPA (Apple SDK)

on:
  workflow_dispatch:
  push:
    branches: [ main, master ]

jobs:
  build-ios:
    runs-on: macos-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Select Xcode and verify Apple iOS SDK
        run: |
          xcode-select -p
          xcrun --sdk iphoneos --show-sdk-path
          xcrun --sdk iphoneos --show-sdk-version

      - name: Build AstravexBrowser.ipa (Release, unsigned)
        run: |
          rm -rf build
          xcodebuild \\
            -project AstravexBrowser.xcodeproj \\
            -scheme AstravexBrowser \\
            -configuration Release \\
            -sdk iphoneos \\
            -derivedDataPath build/DerivedData \\
            CODE_SIGNING_ALLOWED=NO \\
            CODE_SIGNING_REQUIRED=NO \\
            CODE_SIGN_IDENTITY="" \\
            build
          mkdir -p build/Payload
          cp -R build/DerivedData/Build/Products/Release-iphoneos/AstravexBrowser.app build/Payload/
          cd build && zip -qr AstravexBrowser.ipa Payload

      - name: Upload AstravexBrowser.ipa artifact
        uses: actions/upload-artifact@v4
        with:
          name: AstravexBrowser-iOS-IPA
          path: build/AstravexBrowser.ipa
          if-no-files-found: error
`;

  const readmeAr = `============================================================================
  Astravex Browser — مشروع Apple SDK / iOS SDK (Xcode + Swift + SwiftUI)
============================================================================

1) على أجهزة macOS (Xcode الرسمي):
   - ثبّت Xcode من App Store أو موقع مطوري أبل.
   - اضبط المسار في Terminal:
     sudo xcode-select --switch /Applications/Xcode.app/Contents/Developer
   - تحقق من ربط حزمة iOS SDK:
     xcrun --sdk iphoneos --show-sdk-path
   - أو شغّل السكربت التلقائي:
     chmod +x Astravex-iOS-Setup.sh
     ./Astravex-iOS-Setup.sh
   - لبناء ملف AstravexBrowser.ipa تلقائياً من Terminal:
     ./Astravex-iOS-Setup.sh --build
   - لتوقيع التطبيق وتشغيله على iPhone أو iPad:
     افتح AstravexBrowser.xcodeproj -> Signing & Capabilities -> اختر Team -> Run.

2) على أجهزة Windows و Linux (البناء السحابي Cloud Build بدون جهاز Mac):
   - ارفع محتويات هذا المجلد إلى مستودع GitHub.
   - افتح تبويب Actions -> اختر "Build Astravex iOS IPA (Apple SDK)" -> Run workflow.
   - يقوم GitHub Actions تلقائياً بتشغيل خادم macos-latest مع Apple SDK وبناء ملف AstravexBrowser.ipa.
   - يمكنك أيضاً استخدام Codemagic أو Expo EAS أو MacStadium / AWS EC2 Mac.

3) CocoaPods (اختياري):
   - هذا المشروع مكتوب بـ Swift/SwiftUI نقي ولا يحتاج مكتبات خارجية.
   - إذا أضفت مكتبات CocoaPods لاحقاً:
     sudo gem install cocoapods

رابط التشغيل: ${appStartUrl}
`;

  const readmeEn = `============================================================================
  Astravex Browser — Apple SDK / iOS SDK Project (Xcode + Swift + SwiftUI)
============================================================================

1) On macOS (Xcode):
   - Install Xcode from the Mac App Store or developer.apple.com.
   - Point command-line tools to Xcode:
     sudo xcode-select --switch /Applications/Xcode.app/Contents/Developer
   - Verify the Apple iOS SDK path:
     xcrun --sdk iphoneos --show-sdk-path
   - Or run the helper script:
     chmod +x Astravex-iOS-Setup.sh
     ./Astravex-iOS-Setup.sh
   - Pass --build to compile build/AstravexBrowser.ipa via xcodebuild:
     ./Astravex-iOS-Setup.sh --build

2) On Windows & Linux (Cloud Build — no Mac required):
   - Push this folder to a GitHub repository.
   - Open Actions -> "Build Astravex iOS IPA (Apple SDK)" -> Run workflow.
   - Runs on macos-latest and uploads AstravexBrowser.ipa as an artifact.
   - Alternatives: Codemagic, Expo EAS, MacStadium, AWS EC2 Mac.

3) CocoaPods (optional):
   - Pure SwiftUI + WebKit project; no external pods required.
   - If you add pods later: sudo gem install cocoapods

Target URL: ${appStartUrl}
`;

  const entries: ZipEntryItem[] = [
    { name: `${root}/AstravexBrowser.xcodeproj/project.pbxproj`, content: Buffer.from(pbxproj, 'utf8') },
    { name: `${root}/AstravexBrowser/AstravexBrowserApp.swift`, content: Buffer.from(appSwift, 'utf8') },
    { name: `${root}/AstravexBrowser/ContentView.swift`, content: Buffer.from(contentViewSwift, 'utf8') },
    { name: `${root}/AstravexBrowser/Info.plist`, content: Buffer.from(infoPlist, 'utf8') },
    { name: `${root}/AstravexBrowser/Assets.xcassets/Contents.json`, content: Buffer.from(assetsContents, 'utf8') },
    { name: `${root}/AstravexBrowser/Assets.xcassets/AppIcon.appiconset/Contents.json`, content: Buffer.from(appIconContents, 'utf8') },
    { name: `${root}/Astravex-iOS-Setup.sh`, content: Buffer.from(buildIosSetupSh(cleanOrigin), 'utf8') },
    { name: `${root}/.github/workflows/build-ios-ipa.yml`, content: Buffer.from(ghWorkflow, 'utf8') },
    { name: `${root}/README-IOS-AR.txt`, content: Buffer.from(readmeAr, 'utf8') },
    { name: `${root}/README-IOS.txt`, content: Buffer.from(readmeEn, 'utf8') },
  ];

  const icon512 = readPublicFile('pwa-512x512.png') || readPublicFile('apple-touch-icon.png');
  if (icon512) {
    entries.push({
      name: `${root}/AstravexBrowser/Assets.xcassets/AppIcon.appiconset/AppIcon-512.png`,
      content: icon512,
    });
  }

  return entries;
}
