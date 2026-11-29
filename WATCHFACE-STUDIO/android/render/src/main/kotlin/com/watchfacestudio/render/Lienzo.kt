package com.watchfacestudio.render

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import com.watchfacestudio.shared.Diseno
import com.watchfacestudio.shared.Hora
import java.time.ZonedDateTime
import kotlin.math.max
import kotlin.math.roundToInt

/** Estado de un dibujo: lienzo, diseño, hora de referencia y recursos compartidos. */
internal class Lienzo(
    val canvas: Canvas,
    val diseno: Diseno,
    val ahora: ZonedDateTime,
    val hora: Hora,
    val ambiente: Boolean,
    val bateria: Int?,
    val fuentes: FuentesEsfera,
    val imagenes: ImagenesEsfera,
) {
    fun tipografia(nombre: String, tamano: Float, negrita: Boolean = false): Typeface =
        fuentes.tipografia(nombre, negrita)

    /** Pincel de relleno o de trazo. `alfa` multiplica la opacidad, como `globalAlpha` en la web. */
    fun pincel(color: Int, alfa: Float = 1f, trazo: Boolean = false, grosor: Float = 0f): Paint =
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            this.color = conAlfa(color, alfa)
            style = if (trazo) Paint.Style.STROKE else Paint.Style.FILL
            strokeWidth = grosor
        }

    /**
     * Texto centrado en (x, y). Con `medio` = true usa la línea media (equivale a textBaseline "middle").
     */
    fun texto(
        texto: String,
        x: Float,
        y: Float,
        tipo: Typeface,
        tamano: Float,
        color: Int,
        alfa: Float = 1f,
        alineacion: Paint.Align = Paint.Align.CENTER,
        medio: Boolean = true,
        sombra: Boolean = false,
    ) {
        val paint = pincel(color, alfa).apply {
            typeface = tipo
            textSize = tamano
            textAlign = alineacion
            if (sombra) {
                // Misma sombra que la web: desenfoque max(2, t·0.18) y desplazamiento vertical max(1, t·0.06).
                setShadowLayer(max(2f, tamano * 0.18f), 0f, max(1f, tamano * 0.06f), 0x99000000.toInt())
            }
        }
        val base = if (medio) {
            val metricas = paint.fontMetrics
            y - (metricas.ascent + metricas.descent) / 2f
        } else {
            y
        }
        canvas.drawText(texto, x, base, paint)
    }

    fun medirTexto(texto: String, tipo: Typeface, tamano: Float): Float =
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = tipo
            textSize = tamano
        }.measureText(texto)

    companion object {
        fun conAlfa(color: Int, alfa: Float): Int = Color.argb(
            (Color.alpha(color) * alfa.coerceIn(0f, 1f)).roundToInt(),
            Color.red(color),
            Color.green(color),
            Color.blue(color),
        )
    }
}
