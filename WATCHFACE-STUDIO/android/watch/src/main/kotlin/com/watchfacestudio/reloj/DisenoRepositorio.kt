package com.watchfacestudio.reloj

import android.content.Context
import com.watchfacestudio.shared.Diseno
import com.watchfacestudio.shared.Protocolo
import com.watchfacestudio.shared.parsearDiseno
import java.io.File

/**
 * Guarda el último diseño recibido del teléfono y lo entrega a la esfera. Si todavía no llegó ningún
 * diseño, muestra el diseño inicial incluido en la app.
 */
class DisenoRepositorio(private val contexto: Context) {
    private val archivo = File(contexto.filesDir, Protocolo.ARCHIVO_DISENO_RELOJ)
    private var fechaLeida = -1L
    private var recibido: Diseno? = null
    private val inicial: Diseno by lazy {
        contexto.assets.open("diseno-inicial.json").bufferedReader().use { parsearDiseno(it.readText()) }
    }

    /** Diseño a mostrar. Solo vuelve a leer el archivo cuando cambia (lo escribe el servicio de datos). */
    @Synchronized
    fun actual(): Diseno {
        val fecha = archivo.lastModified()
        if (fecha != fechaLeida) {
            fechaLeida = fecha
            recibido = if (fecha == 0L) {
                null
            } else {
                try {
                    parsearDiseno(archivo.readText())
                } catch (_: Exception) {
                    null
                }
            }
        }
        return recibido ?: inicial
    }

    /** true si el teléfono ya envió algún diseño. */
    @Synchronized
    fun hayDisenoRecibido(): Boolean = archivo.exists()

    /** Valida el JSON recibido y lo guarda de forma atómica. Lanza si el diseño no es válido. */
    @Synchronized
    fun guardar(json: String): Diseno {
        val diseno = parsearDiseno(json)
        val temporal = File(contexto.filesDir, "diseno.tmp")
        temporal.writeText(json)
        if (!temporal.renameTo(archivo)) {
            archivo.delete()
            temporal.renameTo(archivo)
        }
        recibido = diseno
        fechaLeida = archivo.lastModified()
        return diseno
    }
}
