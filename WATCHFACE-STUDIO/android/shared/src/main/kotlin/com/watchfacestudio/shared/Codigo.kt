package com.watchfacestudio.shared

import java.io.ByteArrayInputStream
import java.util.Base64
import java.util.zip.GZIPInputStream

/**
 * Códigos de transferencia "WFS1:" generados por la web: JSON comprimido con gzip y codificado en
 * base64url. Así el diseño se puede copiar y pegar en el teléfono sin archivos.
 */
object CodigoTransferencia {
    const val PREFIJO = "WFS1:"

    /** Devuelve el JSON del diseño contenido en el código. Lanza [DisenoInvalidoException] si no sirve. */
    fun decodificar(codigo: String): String {
        val texto = codigo.trim()
        if (!texto.startsWith(PREFIJO)) throw DisenoInvalidoException("El código no es de WatchFace Studio.")
        return try {
            val comprimido = Base64.getUrlDecoder().decode(texto.substring(PREFIJO.length))
            GZIPInputStream(ByteArrayInputStream(comprimido)).use { it.readBytes().toString(Charsets.UTF_8) }
        } catch (_: Exception) {
            throw DisenoInvalidoException("El código está incompleto o dañado. Copia de nuevo el código completo.")
        }
    }
}
