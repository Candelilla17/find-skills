package com.watchfacestudio.shared

/**
 * Contrato entre la app del teléfono y la esfera del reloj (Wear OS Data Layer).
 * Ambos lados deben usar exactamente estos valores.
 */
object Protocolo {
    /** Ruta del DataItem que lleva el diseño. Cada envío escribe esta ruta con un campo "enviado" nuevo. */
    const val RUTA_DISENO = "/watchfacestudio/diseno"

    /** Clave del Asset (bytes UTF-8 del JSON del diseño) dentro del DataMap. */
    const val CLAVE_ASSET = "json"

    /** Clave con la marca de tiempo del envío (fuerza el cambio aunque el diseño sea el mismo). */
    const val CLAVE_ENVIADO = "enviado"

    /**
     * Capacidad que declara la app del reloj (res/values/wear.xml). El teléfono la busca para saber si el
     * reloj tiene instalada la esfera antes de enviar.
     */
    const val CAPACIDAD_RELOJ = "watchfacestudio_reloj"

    /** Nombre del archivo donde el reloj guarda el último diseño recibido. */
    const val ARCHIVO_DISENO_RELOJ = "diseno.json"
}
