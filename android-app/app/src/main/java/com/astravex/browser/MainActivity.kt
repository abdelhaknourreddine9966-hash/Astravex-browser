package com.astravex.browser

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import java.io.ByteArrayInputStream

/**
 * Astravex Browser native Android WebView app (minSdk 21).
 * Opens all websites natively without iframe restrictions, with dp-scaled mobile toolbar,
 * multi-tab support, built-in ad host blocking, downloads, fullscreen video, and edge-to-edge insets.
 */
class MainActivity : AppCompatActivity() {

    private val blockedAdHosts = listOf(
        "doubleclick.net",
        "googleadservices.com",
        "googlesyndication.com",
        "adnxs.com",
        "taboola.com",
        "outbrain.com"
    )

    private lateinit var tabContainer: FrameLayout
    private lateinit var urlInput: EditText
    private lateinit var progressBar: ProgressBar
    private lateinit var tabCountBtn: Button

    private val tabs = mutableListOf<WebView>()
    private var activeIndex = 0
    private var adBlockEnabled = true
    private var fullscreenView: View? = null
    private var fullscreenCallback: WebChromeClient.CustomViewCallback? = null
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private val fileChooserReqCode = 1042

    private fun dp(value: Int): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).toInt()
    }

    private fun roundedBg(colorHex: String, radiusDp: Int): GradientDrawable {
        return GradientDrawable().apply {
            setColor(Color.parseColor(colorHex))
            cornerRadius = dp(radiusDp).toFloat()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#0B0D17"))
        }

        // Responsive dp-scaled native dark toolbar that fits every phone width
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#161925"))
            setPadding(dp(6), dp(6), dp(6), dp(6))
        }

        val btnSize = dp(38)
        val btnGap = dp(4)
        val btnBack = makeBarButton("‹") { currentTab()?.let { if (it.canGoBack()) it.goBack() } }
        val btnReload = makeBarButton("↻") { currentTab()?.reload() }
        val btnHome = makeBarButton("⌂") { loadNormalized(BuildConfig.HOME_URL) }

        urlInput = EditText(this).apply {
            setSingleLine(true)
            setTextColor(Color.WHITE)
            setHintTextColor(Color.parseColor("#94A3B8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            hint = "Search or enter URL..."
            background = roundedBg("#23283A", 10)
            setPadding(dp(10), dp(6), dp(10), dp(6))
            imeOptions = EditorInfo.IME_ACTION_GO
            setOnEditorActionListener { _, actionId, _ ->
                if (actionId == EditorInfo.IME_ACTION_GO || actionId == EditorInfo.IME_ACTION_DONE) {
                    loadNormalized(text.toString())
                    true
                } else false
            }
        }

        tabCountBtn = makeBarButton("1") { showTabsDialog() }
        val btnNewTab = makeBarButton("+") { createAndSelectTab(BuildConfig.HOME_URL) }

        bar.addView(btnBack, LinearLayout.LayoutParams(btnSize, btnSize).apply { marginEnd = btnGap })
        bar.addView(btnReload, LinearLayout.LayoutParams(btnSize, btnSize).apply { marginEnd = btnGap })
        bar.addView(btnHome, LinearLayout.LayoutParams(btnSize, btnSize).apply { marginEnd = btnGap })
        bar.addView(urlInput, LinearLayout.LayoutParams(0, btnSize, 1f).apply { marginEnd = btnGap })
        bar.addView(tabCountBtn, LinearLayout.LayoutParams(btnSize, btnSize).apply { marginEnd = btnGap })
        bar.addView(btnNewTab, LinearLayout.LayoutParams(btnSize, btnSize))

        progressBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            visibility = View.GONE
        }

        tabContainer = FrameLayout(this)

        root.addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(progressBar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)))
        root.addView(tabContainer, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)

        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (fullscreenView != null) {
                    fullscreenView?.let { tabContainer.removeView(it) }
                    fullscreenView = null
                    fullscreenCallback?.onCustomViewHidden()
                    fullscreenCallback = null
                    return
                }
                val wv = currentTab()
                if (wv != null && wv.canGoBack()) {
                    wv.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        val initialUrl = intent?.dataString?.takeIf { it.startsWith("http") } ?: BuildConfig.HOME_URL
        createAndSelectTab(initialUrl)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val url = intent.dataString
        if (!url.isNullOrBlank() && url.startsWith("http")) {
            createAndSelectTab(url)
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == fileChooserReqCode) {
            val res = WebChromeClient.FileChooserParams.parseResult(resultCode, data)
            fileUploadCallback?.onReceiveValue(res)
            fileUploadCallback = null
        }
    }

    private fun makeBarButton(label: String, onClick: () -> Unit): Button {
        return Button(this).apply {
            text = label
            isAllCaps = false
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            background = roundedBg("#252B3D", 10)
            setPadding(0, 0, 0, 0)
            minimumWidth = 0
            minimumHeight = 0
            setOnClickListener { onClick() }
        }
    }

    private fun currentTab(): WebView? = tabs.getOrNull(activeIndex)

    @SuppressLint("SetJavaScriptEnabled")
    private fun createAndSelectTab(url: String) {
        val wv = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0B0D17"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
            settings.setSupportZoom(true)
            settings.builtInZoomControls = true
            settings.displayZoomControls = false
            settings.mediaPlaybackRequiresUserGesture = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            settings.userAgentString = settings.userAgentString + " AstravexAndroid/17.4"
            addJavascriptInterface(object {
                @JavascriptInterface
                fun isNative(): Boolean = true
            }, "AstravexAndroid")
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)

            setDownloadListener { dlUrl, userAgent, contentDisposition, mimeType, _ ->
                try {
                    val req = DownloadManager.Request(Uri.parse(dlUrl)).apply {
                        setMimeType(mimeType)
                        addRequestHeader("User-Agent", userAgent)
                        val name = URLUtil.guessFileName(dlUrl, contentDisposition, mimeType)
                        setTitle(name)
                        setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                        setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
                    }
                    val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                    dm.enqueue(req)
                    Toast.makeText(this@MainActivity, "Downloading...", Toast.LENGTH_SHORT).show()
                } catch (_: Exception) { }
            }

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                    if (!adBlockEnabled || request == null) return null
                    val host = request.url?.host?.lowercase() ?: return null
                    if (blockedAdHosts.any { host == it || host.endsWith(".$it") }) {
                        return WebResourceResponse("text/plain", "UTF-8", ByteArrayInputStream(ByteArray(0)))
                    }
                    return null
                }

                override fun onPageFinished(view: WebView?, finishedUrl: String?) {
                    if (view === currentTab() && !finishedUrl.isNullOrBlank()) {
                        urlInput.setText(finishedUrl)
                    }
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onProgressChanged(view: WebView?, newProgress: Int) {
                    if (view !== currentTab()) return
                    progressBar.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
                    progressBar.progress = newProgress
                }

                override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                    if (view == null) return
                    fullscreenView = view
                    fullscreenCallback = callback
                    tabContainer.addView(view, FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    ))
                }

                override fun onHideCustomView() {
                    fullscreenView?.let { tabContainer.removeView(it) }
                    fullscreenView = null
                    fullscreenCallback?.onCustomViewHidden()
                    fullscreenCallback = null
                }

                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    fileUploadCallback?.onReceiveValue(null)
                    fileUploadCallback = filePathCallback
                    return try {
                        val chooser = fileChooserParams?.createIntent()
                        if (chooser != null) {
                            @Suppress("DEPRECATION")
                            startActivityForResult(chooser, fileChooserReqCode)
                            true
                        } else {
                            fileUploadCallback = null
                            false
                        }
                    } catch (_: Exception) {
                        fileUploadCallback = null
                        false
                    }
                }
            }
        }

        tabs.add(wv)
        tabContainer.addView(wv, FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ))
        selectTab(tabs.lastIndex)
        loadNormalized(url)
    }

    private fun selectTab(index: Int) {
        if (index !in tabs.indices) return
        tabs.forEachIndexed { i, wv ->
            if (i == index) {
                wv.visibility = View.VISIBLE
                wv.onResume()
                wv.resumeTimers()
                wv.url?.let { urlInput.setText(it) }
            } else {
                wv.visibility = View.GONE
                wv.onPause()
            }
        }
        activeIndex = index
        tabCountBtn.text = tabs.size.toString()
    }

    private fun showTabsDialog() {
        val items = tabs.mapIndexed { i, wv ->
            val t = wv.title?.takeIf { it.isNotBlank() } ?: wv.url ?: "Tab ${i + 1}"
            if (i == activeIndex) "● $t" else t
        }.toTypedArray()

        AlertDialog.Builder(this)
            .setTitle("Tabs (${tabs.size})")
            .setItems(items) { _, which -> selectTab(which) }
            .setPositiveButton("+ New") { _, _ -> createAndSelectTab("https://www.google.com") }
            .setNeutralButton(if (adBlockEnabled) "Shield: ON" else "Shield: OFF") { _, _ ->
                adBlockEnabled = !adBlockEnabled
                Toast.makeText(this, if (adBlockEnabled) "Ad Shield ON" else "Ad Shield OFF", Toast.LENGTH_SHORT).show()
            }
            .setNegativeButton("Close") { _, _ ->
                if (tabs.size > 1) {
                    val closing = tabs.removeAt(activeIndex)
                    tabContainer.removeView(closing)
                    closing.destroy()
                    selectTab((activeIndex - 1).coerceAtLeast(0))
                }
            }
            .show()
    }

    private fun loadNormalized(raw: String) {
        val s = raw.trim()
        if (s.isEmpty()) return
        val target = when {
            s.startsWith("http://", true) || s.startsWith("https://", true) -> s
            s.contains(".") && !s.contains(" ") -> "https://$s"
            else -> "https://www.google.com/search?q=" + Uri.encode(s)
        }
        currentTab()?.loadUrl(target)
    }

    override fun onPause() {
        super.onPause()
        currentTab()?.onPause()
    }

    override fun onResume() {
        super.onResume()
        currentTab()?.onResume()
    }

    override fun onDestroy() {
        tabs.forEach { it.destroy() }
        tabs.clear()
        super.onDestroy()
    }
}
