pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "WatchFaceStudio"

// shared: lógica pura (JVM). render: dibujo en Canvas de Android. watch: esfera para Wear OS. phone: app del teléfono.
include(":shared", ":render", ":watch", ":phone")
