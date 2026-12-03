plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val run = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

android {
    namespace = "com.rafa.meet"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.rafa.meet"
        minSdk = 26
        targetSdk = 34
        versionCode = run
        versionName = "1.0.$run"
        buildConfigField("String", "START_URL", "\"https://rafa-studio-ai.vercel.app/meet\"")
        buildConfigField("String", "HOST", "\"rafa-studio-ai.vercel.app\"")
    }
    buildFeatures { buildConfig = true }

    signingConfigs {
        // Chave própria (opcional, via segredos do GitHub). Sem ela, usa a chave de depuração guardada no cache do build.
        create("rafa") {
            System.getenv("RAFA_KEYSTORE")?.let {
                storeFile = file(it)
                storePassword = System.getenv("RAFA_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("RAFA_KEY_ALIAS")
                keyPassword = System.getenv("RAFA_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
            signingConfig = if (System.getenv("RAFA_KEYSTORE") != null) signingConfigs.getByName("rafa") else signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
