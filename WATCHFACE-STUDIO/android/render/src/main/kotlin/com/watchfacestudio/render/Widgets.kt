package com.watchfacestudio.render

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import com.watchfacestudio.shared.Elemento
import com.watchfacestudio.shared.faseLunar
import com.watchfacestudio.shared.parseValores
import java.time.ZonedDateTime
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/** Redondeo como Math.round de JavaScript (la mitad hacia arriba). */
private fun redondear(valor: Double): Long = floor(valor + 0.5).toLong()

private fun clamp01(valor: Double): Double = valor.coerceIn(0.0, 1.0)

private val ETIQUETA_CONDICION = mapOf(
    "soleado" to "Soleado",
    "parcial" to "Parcialmente nublado",
    "nublado" to "Nublado",
    "lluvia" to "Lluvia",
    "tormenta" to "Tormenta",
    "nieve" to "Nieve",
    "niebla" to "Niebla",
)

/** Dibuja un widget de datos o de esfera, con el origen en el centro del elemento. */
internal fun dibujarWidget(lienzo: Lienzo, el: Elemento, color: Int) {
    val canvas = lienzo.canvas
    canvas.save()
    when (el.tipo) {
        "clima" -> dibujarClima(lienzo, el, color)
        "altimetro" -> dibujarAltimetro(lienzo, el, color)
        "barometro" -> dibujarBarometro(lienzo, el, color)
        "contador" -> dibujarContador(lienzo, el, color)
        "grafico" -> dibujarGrafico(lienzo, el, color)
        "brujula" -> dibujarBrujula(lienzo, el, color)
        "luna" -> dibujarLuna(lienzo, el, color)
        "anillos" -> dibujarAnillos(lienzo, el, color)
        "bisel" -> dibujarBisel(lienzo, el, color)
        "ventana_fecha" -> dibujarVentanaFecha(lienzo, el, color)
        else -> Unit
    }
    canvas.restore()
}

private fun Lienzo.tipo(el: Elemento, tamano: Float, negrita: Boolean = false) =
    tipografia(el.texto("fuente", "Arial"), tamano, negrita)

// ---------------------------------------------------------------------------------------------
// Clima
// ---------------------------------------------------------------------------------------------

private fun dibujarClima(l: Lienzo, el: Elemento, color: Int) {
    val t = el.numero("tamano", 10.0).toFloat()
    val alto = t * 4.6f
    l.canvas.save()
    l.canvas.translate(0f, -alto * 0.22f)
    dibujarIconoClima(l, el.texto("condicion", "soleado"), t * 1.3f, color)
    l.canvas.restore()

    val unidad = if (el.texto("unidad", "c") == "f") "F" else "C"
    val temperatura = el.numero("temperatura", 21.0)
    val valor = if (unidad == "F") temperatura * 9.0 / 5.0 + 32.0 else temperatura
    l.texto("${redondear(valor)}°$unidad", 0f, alto * 0.14f, l.tipo(el, t * 0.9f, true), t * 0.9f, color)
    l.texto(
        ETIQUETA_CONDICION[el.texto("condicion", "soleado")] ?: "",
        0f, alto * 0.36f, l.tipo(el, t * 0.4f), t * 0.4f, color, alfa = 0.85f,
    )
    val ciudad = el.texto("ciudad")
    if (ciudad.isNotEmpty()) {
        l.texto(ciudad, 0f, alto * 0.47f, l.tipo(el, t * 0.34f), t * 0.34f, color, alfa = 0.85f * 0.6f)
    }
}

private fun dibujarIconoClima(l: Lienzo, condicion: String, s: Float, color: Int) {
    val canvas = l.canvas
    val relleno = l.pincel(color)
    val trazo = l.pincel(color, trazo = true, grosor = max(1.5f, s * 0.08f)).apply { strokeCap = Paint.Cap.ROUND }

    fun sol(x: Float, y: Float, r: Float) {
        canvas.drawCircle(x, y, r, relleno)
        for (i in 0 until 8) {
            val a = i * PI / 4
            canvas.drawLine(
                x + (cos(a) * r * 1.35).toFloat(), y + (sin(a) * r * 1.35).toFloat(),
                x + (cos(a) * r * 1.85).toFloat(), y + (sin(a) * r * 1.85).toFloat(), trazo,
            )
        }
    }

    fun nube(x: Float, y: Float, tam: Float) {
        canvas.drawCircle(x - tam * 0.25f, y, tam * 0.24f, relleno)
        canvas.drawCircle(x + tam * 0.05f, y - tam * 0.16f, tam * 0.32f, relleno)
        canvas.drawCircle(x + tam * 0.36f, y + tam * 0.02f, tam * 0.22f, relleno)
        canvas.drawRect(x - tam * 0.25f, y, x - tam * 0.25f + tam * 0.83f, y + tam * 0.26f, relleno)
    }

    when (condicion) {
        "parcial" -> {
            sol(-s * 0.22f, -s * 0.22f, s * 0.3f)
            nube(s * 0.12f, s * 0.1f, s * 0.6f)
        }
        "nublado" -> nube(0f, 0f, s * 0.8f)
        "lluvia" -> {
            nube(0f, -s * 0.18f, s * 0.8f)
            for (x in listOf(-s * 0.25f, 0f, s * 0.25f)) {
                canvas.drawLine(x, s * 0.28f, x - s * 0.08f, s * 0.5f, trazo)
            }
        }
        "tormenta" -> {
            nube(0f, -s * 0.18f, s * 0.8f)
            val rayo = Path().apply {
                moveTo(s * 0.05f, s * 0.2f)
                lineTo(-s * 0.12f, s * 0.45f)
                lineTo(s * 0.04f, s * 0.45f)
                lineTo(-s * 0.08f, s * 0.7f)
                lineTo(s * 0.16f, s * 0.38f)
                lineTo(s * 0.02f, s * 0.38f)
                close()
            }
            canvas.drawPath(rayo, relleno)
        }
        "nieve" -> {
            nube(0f, -s * 0.18f, s * 0.8f)
            for (x in listOf(-s * 0.25f, 0f, s * 0.25f)) {
                canvas.drawCircle(x, s * 0.4f, s * 0.05f, relleno)
            }
        }
        "niebla" -> for (y in listOf(-s * 0.25f, 0f, s * 0.25f)) {
            canvas.drawLine(-s * 0.4f, y, s * 0.4f, y, trazo)
        }
        else -> sol(0f, 0f, s * 0.42f)
    }
}

// ---------------------------------------------------------------------------------------------
// Altímetro, barómetro, contador
// ---------------------------------------------------------------------------------------------

private fun dibujarAltimetro(l: Lienzo, el: Elemento, color: Int) {
    val t = el.numero("tamano", 10.0).toFloat()
    val alto = t * 2.9f
    val valor = if (el.texto("unidad") == "ft") el.numero("altitud") * 3.28084 else el.numero("altitud")
    l.texto(el.texto("etiqueta"), 0f, -alto * 0.3f, l.tipo(el, t * 0.42f, true), t * 0.42f, color, alfa = 0.75f)
    l.texto(redondear(valor).toString(), 0f, alto * 0.08f, l.tipo(el, t * 1.05f, true), t * 1.05f, color)
    l.texto(el.texto("unidad"), 0f, alto * 0.38f, l.tipo(el, t * 0.42f), t * 0.42f, color, alfa = 0.75f)
}

private fun dibujarBarometro(l: Lienzo, el: Elemento, color: Int) {
    val t = el.numero("tamano", 10.0).toFloat()
    val ancho = t * 4.4f
    val alto = t * 2.9f
    val tendencia = when (el.texto("tendencia")) {
        "subiendo" -> "Subiendo"
        "bajando" -> "Bajando"
        else -> "Estable"
    }
    val presion = el.numero("presion", 1013.0)
    l.texto(el.texto("etiqueta"), 0f, -alto * 0.3f, l.tipo(el, t * 0.42f, true), t * 0.42f, color, alfa = 0.75f)
    l.texto(redondear(presion).toString(), 0f, alto * 0.06f, l.tipo(el, t * 0.95f, true), t * 0.95f, color)
    l.texto("hPa · $tendencia", 0f, alto * 0.3f, l.tipo(el, t * 0.4f), t * 0.4f, color, alfa = 0.75f)

    val relleno = clamp01((presion - 950.0) / 100.0).toFloat()
    val x0 = -ancho * 0.35f
    val y0 = alto * 0.42f
    l.canvas.drawRoundRect(RectF(x0, y0, x0 + ancho * 0.7f, y0 + t * 0.18f), t * 0.09f, t * 0.09f, l.pincel(el.color("colorFondo", 0xFF2A3143.toInt())))
    l.canvas.drawRoundRect(RectF(x0, y0, x0 + ancho * 0.7f * relleno, y0 + t * 0.18f), t * 0.09f, t * 0.09f, l.pincel(color))
}

private fun dibujarContador(l: Lienzo, el: Elemento, color: Int) {
    val t = el.numero("tamano", 10.0).toFloat()
    val alto = t * 2.8f
    l.texto(el.texto("etiqueta"), 0f, -alto * 0.32f, l.tipo(el, t * 0.42f, true), t * 0.42f, color, alfa = 0.8f)
    l.texto(el.texto("valor"), 0f, alto * 0.06f, l.tipo(el, t, true), t, color)
    l.texto(el.texto("unidad"), 0f, alto * 0.36f, l.tipo(el, t * 0.4f), t * 0.4f, color, alfa = 0.7f)
}

// ---------------------------------------------------------------------------------------------
// Gráfico, brújula, luna, anillos, bisel, ventana de fecha
// ---------------------------------------------------------------------------------------------

private fun dibujarGrafico(l: Lienzo, el: Elemento, color: Int) {
    val canvas = l.canvas
    val ancho = el.numero("ancho", 100.0).toFloat()
    val alto = el.numero("alto", 60.0).toFloat()
    val valores = parseValores(el.texto("valores")).map { max(0.0, it).toFloat() }
    val pad = max(4f, min(ancho, alto) * 0.06f)
    val etiquetaAlto = el.numero("tamano", 4.0).toFloat() * 1.4f
    val x0 = -ancho / 2f + pad
    val y0 = -alto / 2f + etiquetaAlto
    val anchoArea = ancho - pad * 2f
    val altoArea = alto - etiquetaAlto - pad
    val tamano = el.numero("tamano", 4.0).toFloat()

    l.texto(
        el.texto("etiqueta"), -ancho / 2f + pad, -alto / 2f + etiquetaAlto / 2f,
        l.tipo(el, tamano * 0.9f, true), tamano * 0.9f, color, alfa = 0.8f, alineacion = Paint.Align.LEFT,
    )
    canvas.drawRect(x0, y0 + altoArea, x0 + anchoArea, y0 + altoArea + max(1f, pad * 0.25f), l.pincel(el.color("colorFondo", 0xFF2A3143.toInt())))
    if (valores.isEmpty()) return

    val maximo = max(1f, valores.max())
    val paso = anchoArea / valores.size
    if (el.texto("estilo") == "linea") {
        val linea = Path()
        valores.forEachIndexed { i, v ->
            val x = x0 + paso * i + paso / 2f
            val y = y0 + altoArea - (v / maximo) * altoArea
            if (i == 0) linea.moveTo(x, y) else linea.lineTo(x, y)
        }
        canvas.drawPath(linea, l.pincel(color, trazo = true, grosor = max(2f, pad * 0.5f)).apply { strokeJoin = Paint.Join.ROUND })
        valores.forEachIndexed { i, v ->
            canvas.drawCircle(x0 + paso * i + paso / 2f, y0 + altoArea - (v / maximo) * altoArea, max(1.5f, pad * 0.35f), l.pincel(color))
        }
    } else {
        valores.forEachIndexed { i, v ->
            val altura = (v / maximo) * altoArea
            canvas.drawRect(
                x0 + paso * i + paso * 0.15f, y0 + altoArea - altura,
                x0 + paso * i + paso * 0.85f, y0 + altoArea,
                l.pincel(color),
            )
        }
    }
}

private fun dibujarBrujula(l: Lienzo, el: Elemento, color: Int) {
    val canvas = l.canvas
    val radio = el.numero("radio", 60.0).toFloat()
    val rumbo = (((redondear(el.numero("rumbo", 0.0)) % 360) + 360) % 360).toDouble()
    val t = max(6f, radio * 0.12f)
    val colorEscala = el.color("colorFondo", 0xFF3B4252.toInt())
    canvas.drawCircle(0f, 0f, radio, l.pincel(colorEscala, trazo = true, grosor = max(2f, radio * 0.05f)))

    for (d in 0 until 360 step 10) {
        val a = (d - rumbo) * PI / 180
        val largo = if (d % 30 == 0) radio * 0.16f else radio * 0.07f
        val grosor = if (d % 30 == 0) max(2f, radio * 0.03f) else max(1f, radio * 0.015f)
        canvas.drawLine(
            (sin(a) * radio).toFloat(), (-cos(a) * radio).toFloat(),
            (sin(a) * (radio - largo)).toFloat(), (-cos(a) * (radio - largo)).toFloat(),
            l.pincel(color, trazo = true, grosor = grosor),
        )
    }

    val letras = l.tipografia(el.texto("fuente", "Arial"), t * 1.2f, negrita = true)
    for ((d, letra) in listOf(0 to "N", 90 to "E", 180 to "S", 270 to "O")) {
        val a = (d - rumbo) * PI / 180
        l.texto(letra, (sin(a) * radio * 0.66).toFloat(), (-cos(a) * radio * 0.66).toFloat(), letras, t * 1.2f, color)
    }

    val flecha = Path().apply {
        moveTo(0f, -radio * 0.52f)
        lineTo(-t * 0.5f, -radio * 0.78f)
        lineTo(t * 0.5f, -radio * 0.78f)
        close()
    }
    canvas.drawPath(flecha, l.pincel(color))
    l.texto("${rumbo.toInt()}°", 0f, radio * 0.22f, l.tipo(el, t * 1.1f), t * 1.1f, color)
}

private fun dibujarLuna(l: Lienzo, el: Elemento, color: Int) {
    val canvas = l.canvas
    val r = el.numero("tamano", 40.0).toFloat() / 2f
    val fase = faseLunar(l.ahora.toInstant().toEpochMilli())
    val luzALaDerecha = fase < 0.5
    val terminador = (r * cos(2 * PI * fase)).toFloat()
    val colorSombra = el.color("colorSombra", 0xFF1D2230.toInt())

    canvas.drawCircle(0f, 0f, r, l.pincel(colorSombra))
    val mitad = Path().apply {
        if (luzALaDerecha) {
            addArc(RectF(-r, -r, r, r), -90f, 180f)
        } else {
            addArc(RectF(-r, -r, r, r), 90f, 180f)
        }
        close()
    }
    canvas.drawPath(mitad, l.pincel(color))

    if (terminador > 0f) {
        canvas.drawOval(RectF(-terminador, -r, terminador, r), l.pincel(colorSombra))
    } else if (terminador < 0f) {
        canvas.drawOval(RectF(terminador, -r, -terminador, r), l.pincel(color))
    }
}

private fun dibujarAnillos(l: Lienzo, el: Elemento, color: Int) {
    val canvas = l.canvas
    val valores = parseValores(el.texto("valores")).toMutableList()
    while (valores.size < 3) valores += 0.0
    val radio = el.numero("radio", 60.0).toFloat()
    val grosor = el.numero("grosor", 4.0).toFloat()
    val colores = listOf(
        color,
        el.color("colorSegundo", 0xFF34D399.toInt()),
        el.color("colorTercero", 0xFF38BDF8.toInt()),
    )
    val colorFondo = el.color("colorFondo", 0xFF2A3143.toInt())
    for (i in 0 until 3) {
        val r = radio - i * grosor * 1.5f
        if (r <= grosor) break
        val oval = RectF(-r, -r, r, r)
        canvas.drawArc(oval, 0f, 360f, false, l.pincel(colorFondo, trazo = true, grosor = grosor).apply { strokeCap = Paint.Cap.ROUND })
        val v = valores[i].coerceIn(0.0, 100.0).toFloat()
        if (v > 0f) {
            canvas.drawArc(oval, -90f, v / 100f * 360f, false, l.pincel(colores[i], trazo = true, grosor = grosor).apply { strokeCap = Paint.Cap.ROUND })
        }
    }
}

private fun dibujarBisel(l: Lienzo, el: Elemento, color: Int) {
    val canvas = l.canvas
    val radio = el.numero("radio", 100.0).toFloat()
    val grosorFino = max(1f, radio * 0.02f)
    for (m in 0 until 60) {
        val a = (m / 60.0) * 2 * PI
        val largo = if (m % 5 == 0) radio * 0.12f else radio * 0.05f
        val grosor = if (m % 5 == 0) grosorFino * 2f else grosorFino
        canvas.drawLine(
            (sin(a) * radio).toFloat(), (-cos(a) * radio).toFloat(),
            (sin(a) * (radio - largo)).toFloat(), (-cos(a) * (radio - largo)).toFloat(),
            l.pincel(color, trazo = true, grosor = grosor),
        )
    }
    val tamano = el.numero("tamano", 8.0).toFloat()
    val tipo = l.tipo(el, tamano, negrita = true)
    val radioTexto = radio - radio * 0.22f
    for (m in 5 until 60 step 5) {
        val a = (m / 60.0) * 2 * PI
        l.texto(m.toString(), (sin(a) * radioTexto).toFloat(), (-cos(a) * radioTexto).toFloat(), tipo, tamano, color)
    }
    l.texto("0", 0f, -radioTexto, tipo, tamano, color)
}

private fun dibujarVentanaFecha(l: Lienzo, el: Elemento, color: Int) {
    val t = el.numero("tamano", 10.0).toFloat()
    val ancho = t * 2.2f
    val alto = t * 1.8f
    l.canvas.drawRoundRect(
        RectF(-ancho / 2f, -alto / 2f, ancho / 2f, alto / 2f), alto * 0.18f, alto * 0.18f,
        l.pincel(el.color("colorFondo", 0xFF1F2937.toInt())),
    )
    l.texto(l.ahora.dayOfMonth.toString(), 0f, 0f, l.tipo(el, t, negrita = true), t, color)
}
