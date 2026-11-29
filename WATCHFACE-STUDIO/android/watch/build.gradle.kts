plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.watchfacestudio.reloj"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.watchfacestudio.reloj"
        minSdk = 30
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

dependencies {
    implementation(project(":shared"))
    implementation(project(":render"))
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.wear.watchface:watchface:1.2.1")
    implementation("com.google.android.gms:play-services-wearable:19.0.0")
}
