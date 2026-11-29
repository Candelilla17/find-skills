package com.watchfacestudio.render

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Typeface
import android.util.LruCache
import com.watchfacestudio.shared.Diseno
import com.watchfacestudio.shared.FuenteEmbebida
import java.io.File
import java.util.Base64

/**
 * Tipografías del diseño. Las fuentes base (Arial, Georgia, Verdana, Courier New) se aproximan con las
 * del sistema. Las tipografías personales se escriben en la caché de la app para poder cargarlas.
 */
internal class FuentesEsfera(private val contexto: Context) {
    private var clave: Int = 0
    private val personales = HashMap<String, Typeface>()

    /** Prepara las tipografías incrustadas del diseño. Solo vuelve a leerlas cuando cambian. */
    fun preparar(diseno: Diseno) {
        val nueva = diseno.fuentes.hashCode()
        if (nueva == clave) return
        clave = nueva
        personales.clear()
        val carpeta = File(contexto.cacheDir, "fuentes").apply { mkdirs() }
        for (fuente in diseno.fuentes) {
            cargar(carpeta, fuente)?.let { personales[fuente.nombre] = it }
        }
    }

    private fun cargar(carpeta: File, fuente: FuenteEmbebida): Typeface? = try {
        val base64 = fuente.dataUrl.substringAfter("base64,", "")
        val bytes = Base64.getDecoder().decode(base64)
        val archivo = File(carpeta, "f${bytes.size}-${bytes.contentHashCode()}.ttf")
        if (!archivo.exists()) archivo.writeBytes(bytes)
        Typeface.createFromFile(archivo)
    } catch (_: Exception) {
        null
    }

    fun tipografia(nombre: String, negrita: Boolean): Typeface {
        val base = personales[nombre] ?: when (nombre) {
            "Georgia" -> Typeface.SERIF
            "Courier New" -> Typeface.MONOSPACE
            else -> Typeface.SANS_SERIF
        }
        return if (negrita) Typeface.create(base, Typeface.BOLD) else base
    }
}

/** Imágenes del diseño decodificadas, con un límite de memoria (los relojes tienen poca RAM). */
internal class ImagenesEsfera {
    private val cache = object : LruCache<String, Bitmap>(LIMITE_KB) {
        override fun sizeOf(clave: String, valor: Bitmap): Int = valor.byteCount / 1024
    }

    /** Bitmap de una imagen en data URL (PNG, JPEG o WEBP en base64), o null si no se puede leer. */
    fun obtener(dataUrl: String): Bitmap? {
        if (dataUrl.isEmpty()) return null
        cache.get(dataUrl)?.let { return it }
        val bitmap = try {
            val bytes = Base64.getDecoder().decode(dataUrl.substringAfter("base64,", ""))
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        } catch (_: Exception) {
            null
        } ?: return null
        cache.put(dataUrl, bitmap)
        return bitmap
    }

    private companion object {
        const val LIMITE_KB = 6 * 1024
    }
}
