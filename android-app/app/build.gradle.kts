plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val resolvedCompileSdk = (findProperty("astravexCompileSdk") as String?)?.toIntOrNull() ?: 35
val resolvedTargetSdk = (findProperty("astravexTargetSdk") as String?)?.toIntOrNull() ?: 35

android {
    namespace = "com.astravex.browser"
    compileSdk = resolvedCompileSdk

    buildFeatures {
        buildConfig = true
    }

    defaultConfig {
        applicationId = "com.astravex.browser"
        minSdk = 21
        targetSdk = resolvedTargetSdk
        versionCode = 174
        versionName = "17.4.0"
        multiDexEnabled = true
        buildConfigField(
            "String",
            "HOME_URL",
            "\"https://ais-pre-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app/?standalone=1\""
        )

        ndk {
            abiFilters.addAll(listOf("armeabi-v7a", "arm64-v8a", "x86", "x86_64"))
        }
    }

    signingConfigs {
        getByName("debug") {
            enableV1Signing = true
            enableV2Signing = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
        debug {
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.multidex:multidex:2.0.1")
    implementation("com.google.android.material:material:1.12.0")
}
