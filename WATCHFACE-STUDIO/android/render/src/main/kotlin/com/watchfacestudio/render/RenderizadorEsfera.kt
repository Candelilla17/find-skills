package com.watchfacestudio.render

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import com.watchfacestudio.shared.Diseno
import com.watchfacestudio.shared.Elemento
import com.watchfacestudio.shared.Hora
import com.watchfacestudio.shared.anguloManecilla
import com.watchfacestudio.shared.datosCalendario
import com.watchfacestudio.shared.formatearFecha
import com.watchfacestudio.shared.formatearHora
import com.watchfacestudio.shared.horaDeZona
import com.watchfacestudio.shared.horaEnPalabras
import java.time.ZonedDateTime
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

/** Opciones de dibujo. `ambiente` oculta el segundero (modo de bajo consumo del reloj). */
data class OpcionesRender(
    val ambiente: Boolean = false,
    /** Nivel real de batería (0–100) para los elementos de batería. Si es null se usa el valor del diseño. */
    val bateria: Int? = null,
    /** Recorta el diseño a la forma de la pantalla (círculo, cuadrado o rectángulo redondeado). */
    val recortar: Boolean = true,
)

/**
 * Dibuja un diseño de WatchFace Studio en un Canvas de Android. Reproduce el renderizador web
 * (js/reloj.js, js/elementos.js y js/widgets.js) con las mismas reglas de posición, escala y color.
 */
class RenderizadorEsfera(contexto: Context) {
    private val fuentes = FuentesEsfera(contexto)
    private val imagenes = ImagenesEsfera()

    /** Dibuja el diseño ajustado (manteniendo proporción y centrado) al tamaño del Canvas. */
    fun dibujar(canvas: Canvas, diseno: Diseno, ahora: ZonedDateTime, opciones: OpcionesRender = OpcionesRender()) {
        fuentes.preparar(diseno)
        val escala = min(canvas.width / diseno.ancho.toFloat(), canvas.height / diseno.alto.toFloat())
        val dx = (canvas.width - diseno.ancho * escala) / 2f
        val dy = (canvas.height - diseno.alto * escala) / 2f

        canvas.drawColor(Color.BLACK)
        canvas.save()
        canvas.translate(dx, dy)
        canvas.scale(escala, escala)
        if (opciones.recortar) canvas.clipPath(trazarForma(diseno.forma, diseno.ancho.toFloat(), diseno.alto.toFloat()))

        val lienzo = Lienzo(
            canvas = canvas,
            diseno = diseno,
            ahora = ahora,
            hora = Hora.de(ahora),
            ambiente = opciones.ambiente,
            bateria = opciones.bateria,
            fuentes = fuentes,
            imagenes = imagenes,
        )
        pintarFondo(lienzo)
        for (elemento in diseno.elementos) {
            if (!elemento.visible) continue
            if (opciones.ambiente && elemento.tipo == "manecilla" && elemento.texto("tipoManecilla") == "segundo") continue
            dibujarElemento(lienzo, elemento)
        }
        canvas.restore()
    }

    /** Genera un bitmap cuadrado del diseño (para la vista previa del teléfono). */
    fun generarBitmap(diseno: Diseno, ahora: ZonedDateTime, lado: Int): Bitmap {
        val bitmap = Bitmap.createBitmap(lado, lado, Bitmap.Config.ARGB_8888)
        dibujar(Canvas(bitmap), diseno, ahora)
        return bitmap
    }

    private fun pintarFondo(lienzo: Lienzo) {
        val fondo = lienzo.diseno.fondo
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val ancho = lienzo.diseno.ancho.toFloat()
        val alto = lienzo.diseno.alto.toFloat()
        if (fondo.degradado) {
            val angulo = Math.toRadians(fondo.angulo)
            val cx = ancho / 2f
            val cy = alto / 2f
            val radio = max(ancho, alto) / 2f
            val dx = (cos(angulo) * radio).toFloat()
            val dy = (sin(angulo) * radio).toFloat()
            paint.shader = LinearGradient(cx - dx, cy - dy, cx + dx, cy + dy, fondo.color, fondo.color2, Shader.TileMode.CLAMP)
        } else {
            paint.color = fondo.color
        }
        lienzo.canvas.drawRect(0f, 0f, ancho, alto, paint)
    }

    private fun dibujarElemento(lienzo: Lienzo, el: Elemento) {
        val canvas = lienzo.canvas
        val opacidad = el.numero("opacidad", 1.0).toFloat().coerceIn(0f, 1f)
        val grados = if (el.tipo == "manecilla") {
            anguloManecilla(el.texto("tipoManecilla", "hora"), lienzo.hora)
        } else {
            el.numero("rot", 0.0)
        }
        val escala = el.numero("escala", 1.0).toFloat()
        val conCapa = opacidad < 1f
        if (conCapa) {
            canvas.saveLayerAlpha(-4000f, -4000f, 4000f, 4000f, (opacidad * 255).roundToInt())
        }
        canvas.save()
        canvas.translate(el.numero("x", 0.0).toFloat(), el.numero("y", 0.0).toFloat())
        canvas.rotate(grados.toFloat())
        canvas.scale(escala, escala)

        val color = el.color("color", Color.WHITE)
        when (el.tipo) {
            "texto", "hora_digital", "hora_palabras", "hora_zona", "fecha" -> dibujarTexto(lienzo, el, color)
            "bateria" -> dibujarBateria(lienzo, el, color)
            "gps" -> dibujarGps(lienzo, el, color)
            "hora_binaria" -> dibujarBinaria(lienzo, el)
            "calendario" -> dibujarCalendario(lienzo, el, color)
            "mensajes" -> dibujarMensaje(lienzo, el, color)
            "arena" -> dibujarArena(lienzo, el)
            "track" -> dibujarTrack(lienzo, el, color)
            "marcadores" -> dibujarMarcadores(lienzo, el, color)
            "manecilla" -> dibujarManecilla(lienzo, el, color)
            "imagen" -> dibujarImagen(lienzo, el)
            else -> dibujarWidget(lienzo, el, color)
        }

        canvas.restore()
        if (conCapa) canvas.restore()
    }

    // ---------------------------------------------------------------------------------------------
    // Texto y horas
    // ---------------------------------------------------------------------------------------------

    private fun dibujarTexto(lienzo: Lienzo, el: Elemento, color: Int) {
        val formato12 = el.texto("formato", "24") == "12"
        val contenido = when (el.tipo) {
            "hora_digital" -> formatearHora(lienzo.hora, formato12)
            "hora_palabras" -> horaEnPalabras(lienzo.hora)
            "hora_zona" -> formatearHora(horaDeZona(el.texto("zona", "Europe/Madrid"), lienzo.ahora), formato12)
            "fecha" -> formatearFecha(el.texto("formato", "dia-numero"), lienzo.ahora.toLocalDate())
            else -> el.texto("texto")
        }
        val tamano = el.numero("tamano", 16.0).toFloat()
        lienzo.texto(
            texto = contenido,
            x = 0f,
            y = 0f,
            tipo = lienzo.tipografia(el.texto("fuente", "Arial"), tamano, el.texto("peso") == "negrita"),
            tamano = tamano,
            color = color,
            sombra = el.texto("sombra") == "si",
        )
    }

    private fun dibujarBinaria(lienzo: Lienzo, el: Elemento) {
        val t = el.numero("tamano", 4.0).toFloat()
        val r = t * 0.42f
        val cs = t * 2.4f
        val rs = t * 1.9f
        val encendido = el.color("color", Color.WHITE)
        val apagado = el.color("colorApagado", 0xFF2A3143.toInt())
        val valores = listOf(lienzo.hora.h, lienzo.hora.m, lienzo.hora.s)
        valores.forEachIndexed { columna, valor ->
            val x = (columna - 1) * cs
            for (fila in 0 until 6) {
                val peso = 1 shl (5 - fila)
                val y = (fila - 2.5f) * rs
                val paint = lienzo.pincel(if ((valor and peso) != 0) encendido else apagado)
                lienzo.canvas.drawCircle(x, y, r, paint)
            }
        }
    }

    // ---------------------------------------------------------------------------------------------
    // Indicadores: batería, GPS, arena, progreso, marcadores, manecillas e imagen
    // ---------------------------------------------------------------------------------------------

    private fun dibujarBateria(lienzo: Lienzo, el: Elemento, color: Int) {
        val canvas = lienzo.canvas
        val alto = el.numero("tamano", 14.0).toFloat()
        val ancho = alto * 2.6f
        val grosor = max(1.5f, alto * 0.12f)
        val x0 = -ancho / 2f
        val y0 = -alto / 2f
        canvas.drawRoundRect(RectF(x0, y0, x0 + ancho, y0 + alto), alto * 0.22f, alto * 0.22f, lienzo.pincel(color, trazo = true, grosor = grosor))
        canvas.drawRect(x0 + ancho + 1f, -alto / 4f, x0 + ancho + 1f + ancho * 0.06f, alto / 4f, lienzo.pincel(color))

        // En el reloj el nivel es el real de la batería; en la vista previa, el valor del diseño.
        val nivel = (lienzo.bateria ?: el.numero("nivel", 75.0).toInt()).coerceIn(0, 100)
        val relleno = grosor + 2f
        val anchoNivel = (ancho - relleno * 2f) * (nivel / 100f)
        if (anchoNivel >= 1f) {
            val colorNivel = if (nivel <= 20) 0xFFF87171.toInt() else color
            canvas.drawRoundRect(
                RectF(x0 + relleno, y0 + relleno, x0 + relleno + anchoNivel, y0 + alto - relleno),
                2f, 2f, lienzo.pincel(colorNivel),
            )
        }
    }

    private fun dibujarGps(lienzo: Lienzo, el: Elemento, color: Int) {
        val canvas = lienzo.canvas
        val t = el.numero("tamano", 8.0).toFloat()
        val fuenteNegrita = lienzo.tipografia("Arial", t * 0.85f, negrita = true)
        val fuenteNormal = lienzo.tipografia("Arial", t * 0.8f)
        val anchoGps = lienzo.medirTexto("GPS", fuenteNegrita, t * 0.85f)
        val coordenadas = el.texto("texto")

        val pin = t * 0.6f
        val hueco = t * 0.25f
        val separacion = t * 0.5f
        val barras = t * 1.24f
        val anchoLinea1 = pin + hueco + anchoGps + separacion + barras
        val x0 = -anchoLinea1 / 2f
        val lineaSuperior = -t * 0.5f

        val cx = x0 + pin / 2f
        val cy = lineaSuperior - t * 0.12f
        val r = t * 0.26f
        canvas.drawCircle(cx, cy, r, lienzo.pincel(color))
        val triangulo = Path().apply {
            moveTo(cx - r * 0.8f, cy + r * 0.5f)
            lineTo(cx, cy + r * 2.2f)
            lineTo(cx + r * 0.8f, cy + r * 0.5f)
            close()
        }
        canvas.drawPath(triangulo, lienzo.pincel(color))

        lienzo.texto("GPS", x0 + pin + hueco, lineaSuperior, fuenteNegrita, t * 0.85f, color, alineacion = Paint.Align.LEFT)

        val inicioBarras = x0 + anchoLinea1 - barras
        val base = lineaSuperior + t * 0.4f
        val senal = el.entero("senal", 4)
        for (i in 0 until 4) {
            val altura = t * (0.3f + i * 0.2f)
            val alfa = if (i >= senal) 0.25f else 1f
            canvas.drawRect(
                inicioBarras + i * t * 0.34f, base - altura,
                inicioBarras + i * t * 0.34f + t * 0.22f, base,
                lienzo.pincel(color, alfa),
            )
        }

        if (coordenadas.isNotEmpty()) {
            lienzo.texto(coordenadas, 0f, t * 0.85f, fuenteNormal, t * 0.8f, color)
        }
    }

    private fun dibujarArena(lienzo: Lienzo, el: Elemento) {
        val canvas = lienzo.canvas
        val alto = el.numero("tamano", 40.0).toFloat()
        val ancho = alto * 0.62f
        val mh = alto / 2f
        val mw = ancho / 2f
        val fraccion = if (el.texto("automatico") == "manual") {
            (el.numero("llenado", 50.0) / 100.0).coerceIn(0.0, 1.0).toFloat()
        } else {
            (lienzo.hora.s / 60f).coerceIn(0f, 1f)
        }
        val grosor = max(1.5f, alto * 0.035f)
        val color = el.color("color", Color.WHITE)
        val colorArena = el.color("colorArena", 0xFFF59E0B.toInt())

        for (y in listOf(-mh - 6f, mh + 1f)) {
            canvas.drawRoundRect(RectF(-mw - 4f, y, mw + 4f, y + 5f), 2f, 2f, lienzo.pincel(color))
        }

        val superior = Path().apply {
            moveTo(-mw, -mh); lineTo(mw, -mh); lineTo(0f, 0f); close()
        }
        val inferior = Path().apply {
            moveTo(-mw, mh); lineTo(mw, mh); lineTo(0f, 0f); close()
        }
        val arena = lienzo.pincel(colorArena)

        canvas.save()
        canvas.clipPath(superior)
        canvas.drawRect(-mw, -(1 - fraccion) * mh, mw, 0f, arena)
        canvas.restore()

        canvas.save()
        canvas.clipPath(inferior)
        canvas.drawRect(-mw, mh - fraccion * mh, mw, mh, arena)
        canvas.restore()

        if (el.texto("automatico") != "manual" && fraccion > 0f && fraccion < 1f) {
            canvas.drawRect(-grosor / 2f, 0f, grosor / 2f, mh - fraccion * mh, arena)
        }

        val marco = Path().apply {
            moveTo(-mw, -mh); lineTo(mw, -mh); lineTo(0f, 0f); lineTo(mw, mh); lineTo(-mw, mh); close()
        }
        canvas.drawPath(marco, lienzo.pincel(color, trazo = true, grosor = grosor).apply { strokeJoin = Paint.Join.ROUND })
    }

    private fun dibujarTrack(lienzo: Lienzo, el: Elemento, color: Int) {
        val canvas = lienzo.canvas
        val radio = el.numero("radio", 100.0).toFloat()
        val grosor = el.numero("grosor", 10.0).toFloat()
        val valor = el.numero("valor", 0.0).toFloat()
        val colorFondo = el.color("colorFondo", 0xFF2A3143.toInt())
        val arco = RectF(-radio, -radio, radio, radio)

        val pista = lienzo.pincel(colorFondo, trazo = true, grosor = grosor).apply { strokeCap = Paint.Cap.ROUND }
        canvas.drawArc(arco, 0f, 360f, false, pista)

        if (valor > 0f) {
            val progreso = lienzo.pincel(color, trazo = true, grosor = grosor).apply { strokeCap = Paint.Cap.ROUND }
            canvas.drawArc(arco, -90f, valor / 100f * 360f, false, progreso)
        }

        val texto = el.texto("texto")
        if (texto.isNotEmpty()) {
            lienzo.texto(
                texto, 0f, 0f,
                lienzo.tipografia(el.texto("fuente", "Arial"), el.numero("tamano", 12.0).toFloat()),
                el.numero("tamano", 12.0).toFloat(), color,
            )
        }
    }

    private fun dibujarMarcadores(lienzo: Lienzo, el: Elemento, color: Int) {
        val canvas = lienzo.canvas
        val n = el.entero("cantidad", 12).coerceAtLeast(1)
        val radio = el.numero("radio", 100.0).toFloat()
        val tamano = el.numero("tamano", 6.0).toFloat()
        val estilo = el.texto("estilo", "puntos")
        val fuente = lienzo.tipografia(el.texto("fuente", "Arial"), tamano)
        for (i in 0 until n) {
            val angulo = (i.toDouble() / n) * 2 * PI - PI / 2
            val x = (cos(angulo) * radio).toFloat()
            val y = (sin(angulo) * radio).toFloat()
            when (estilo) {
                "puntos" -> canvas.drawCircle(x, y, tamano / 2f, lienzo.pincel(color))
                "lineas" -> {
                    val largo = tamano * 2.5f
                    val arriba = -max(1f, tamano * 0.25f)
                    canvas.save()
                    canvas.translate(x, y)
                    canvas.rotate(Math.toDegrees(angulo).toFloat())
                    canvas.drawRect(-largo / 2f, arriba, largo / 2f, arriba + max(1f, tamano * 0.5f), lienzo.pincel(color))
                    canvas.restore()
                }
                else -> {
                    // Números: solo en las horas completas.
                    if ((i * 12) % n != 0) continue
                    val k = ((i * 12) / n) % 12
                    val etiqueta = if (estilo == "romanos") ROMANOS[k] else (if (k == 0) 12 else k).toString()
                    lienzo.texto(etiqueta, x, y, fuente, tamano, color)
                }
            }
        }
    }

    private fun dibujarManecilla(lienzo: Lienzo, el: Elemento, color: Int) {
        val a = el.numero("ancho", 4.0).toFloat() / 2f
        val largo = el.numero("largo", 60.0).toFloat()
        val cola = largo * 0.18f
        val forma = Path().apply {
            moveTo(0f, -largo); lineTo(a, 0f); lineTo(0f, cola); lineTo(-a, 0f); close()
        }
        lienzo.canvas.drawPath(forma, lienzo.pincel(color))
    }

    private fun dibujarImagen(lienzo: Lienzo, el: Elemento) {
        val canvas = lienzo.canvas
        val ancho = el.numero("ancho", 100.0).toFloat()
        val alto = el.numero("alto", 100.0).toFloat()
        val bitmap = lienzo.imagenes.obtener(el.texto("src"))
        if (bitmap == null) {
            val marcador = lienzo.pincel(0xFF6B7280.toInt(), trazo = true, grosor = 2f).apply {
                pathEffect = DashPathEffect(floatArrayOf(6f, 4f), 0f)
            }
            canvas.drawRect(-ancho / 2f, -alto / 2f, ancho / 2f, alto / 2f, marcador)
            return
        }

        val iw = bitmap.width.toFloat()
        val ih = bitmap.height.toFloat()
        val ajuste = el.texto("ajuste", "contener")
        var dw: Float
        var dh: Float
        if (ajuste == "estirar") {
            dw = ancho
            dh = alto
        } else {
            val escala = if (ajuste == "cubrir") max(ancho / iw, alto / ih) else min(ancho / iw, alto / ih)
            dw = iw * escala
            dh = ih * escala
        }
        val zoom = el.numero("zoom", 1.0).toFloat()
        dw *= zoom
        dh *= zoom

        val recorte = Path()
        when (el.texto("recorte", "ninguno")) {
            "circulo" -> recorte.addCircle(0f, 0f, min(ancho, alto) / 2f, Path.Direction.CW)
            "redondeado" -> recorte.addRoundRect(
                RectF(-ancho / 2f, -alto / 2f, ancho / 2f, alto / 2f),
                min(ancho, alto) * 0.22f, min(ancho, alto) * 0.22f, Path.Direction.CW,
            )
            else -> recorte.addRect(-ancho / 2f, -alto / 2f, ancho / 2f, alto / 2f, Path.Direction.CW)
        }

        canvas.save()
        canvas.clipPath(recorte)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply {
            colorFilter = filtroImagen(
                brillo = el.numero("brillo", 100.0).toFloat(),
                contraste = el.numero("contraste", 100.0).toFloat(),
                saturacion = el.numero("saturacion", 100.0).toFloat(),
            )
        }
        val destino = RectF(
            el.numero("despX", 0.0).toFloat() - dw / 2f,
            el.numero("despY", 0.0).toFloat() - dh / 2f,
            el.numero("despX", 0.0).toFloat() + dw / 2f,
            el.numero("despY", 0.0).toFloat() + dh / 2f,
        )
        canvas.drawBitmap(bitmap, null, destino, paint)
        canvas.restore()
    }

    /** Brillo, contraste y saturación (en %) como una sola matriz de color, en el orden de la web. */
    private fun filtroImagen(brillo: Float, contraste: Float, saturacion: Float): ColorMatrixColorFilter {
        val b = brillo / 100f
        val c = contraste / 100f
        val s = saturacion / 100f
        val saturar = ColorMatrix().apply { setSaturation(s) }
        val brillar = ColorMatrix(floatArrayOf(b, 0f, 0f, 0f, 0f, 0f, b, 0f, 0f, 0f, 0f, 0f, b, 0f, 0f, 0f, 0f, 0f, 1f, 0f))
        val contrastar = ColorMatrix(
            floatArrayOf(
                c, 0f, 0f, 0f, (0.5f - 0.5f * c) * 255f,
                0f, c, 0f, 0f, (0.5f - 0.5f * c) * 255f,
                0f, 0f, c, 0f, (0.5f - 0.5f * c) * 255f,
                0f, 0f, 0f, 1f, 0f,
            ),
        )
        // Orden CSS: brightness -> contrast -> saturate (primero el brillo, luego contraste y saturación).
        val total = ColorMatrix(brillar.array)
        total.postConcat(contrastar)
        total.postConcat(saturar)
        return ColorMatrixColorFilter(total)
    }

    // ---------------------------------------------------------------------------------------------
    // Calendario y mensajes
    // ---------------------------------------------------------------------------------------------

    private fun dibujarCalendario(lienzo: Lienzo, el: Elemento, color: Int) {
        val canvas = lienzo.canvas
        val tamano = el.numero("tamano", 10.0).toFloat()
        val c = tamano * 1.6f
        val ancho = c * 7f
        val alto = c * 8f
        val datos = datosCalendario(lienzo.ahora.toLocalDate())
        val fuente = el.texto("fuente", "Arial")
        val colorHoy = el.color("colorHoy", 0xFF38BDF8.toInt())

        lienzo.texto(
            datos.titulo, 0f, -alto / 2f + c * 0.5f,
            lienzo.tipografia(fuente, tamano * 0.9f, negrita = true), tamano * 0.9f, color,
        )
        val letras = lienzo.tipografia(fuente, tamano * 0.75f)
        for ((i, letra) in DIAS_CORTOS.withIndex()) {
            lienzo.texto(letra, -ancho / 2f + c * i + c / 2f, -alto / 2f + c * 1.5f, letras, tamano * 0.75f, color, alfa = 0.6f)
        }

        val numeros = lienzo.tipografia(fuente, tamano)
        for (dia in 1..datos.dias) {
            val indice = datos.primero + dia - 1
            val cx = -ancho / 2f + (indice % 7) * c + c / 2f
            val cy = -alto / 2f + c * 2.5f + (indice / 7) * c
            if (dia == datos.hoy) {
                canvas.drawCircle(cx, cy, c * 0.42f, lienzo.pincel(colorHoy))
                lienzo.texto(dia.toString(), cx, cy, numeros, tamano, 0xFF0B0D12.toInt())
            } else {
                lienzo.texto(dia.toString(), cx, cy, numeros, tamano, color)
            }
        }
    }

    private fun dibujarMensaje(lienzo: Lienzo, el: Elemento, color: Int) {
        val canvas = lienzo.canvas
        val t = el.numero("tamano", 10.0).toFloat()
        val pad = t * 0.7f
        val maxTexto = t * 13f
        val fuente = el.texto("fuente", "Arial")
        val tipoNormal = lienzo.tipografia(fuente, t)
        val tipoNegrita = lienzo.tipografia(fuente, t * 0.8f, negrita = true)

        val lineas = dividirEnLineas(lienzo, el.texto("texto"), maxTexto, tipoNormal, t).take(3)
        val anchoTexto = lineas.maxOfOrNull { lienzo.medirTexto(it, tipoNormal, t) } ?: 0f
        val anchoRemitente = lienzo.medirTexto(el.texto("remitente"), tipoNegrita, t * 0.8f)
        val ancho = max(max(anchoTexto, anchoRemitente), t * 4f) + pad * 2f
        val alto = pad * 2f + (1 + lineas.size) * t * 1.3f
        val x0 = -ancho / 2f
        val y0 = -alto / 2f

        canvas.drawRoundRect(RectF(x0, y0, x0 + ancho, y0 + alto), t * 0.8f, t * 0.8f, lienzo.pincel(el.color("colorFondo", 0xFF1F2937.toInt())))
        lienzo.texto(
            el.texto("remitente"), x0 + pad, y0 + pad + t * 0.65f, tipoNegrita, t * 0.8f, color,
            alfa = 0.7f, alineacion = Paint.Align.LEFT,
        )
        lineas.forEachIndexed { i, linea ->
            lienzo.texto(linea, x0 + pad, y0 + pad + t * 1.3f * (i + 1) + t * 0.65f, tipoNormal, t, color, alineacion = Paint.Align.LEFT)
        }

        val badge = el.entero("badge", 0)
        if (badge > 0) {
            val bx = x0 + ancho
            val by = y0
            canvas.drawCircle(bx, by, t * 0.75f, lienzo.pincel(0xFFF87171.toInt()))
            lienzo.texto(
                min(99, badge).toString(), bx, by,
                lienzo.tipografia(fuente, (t * 0.8f).roundToInt().toFloat(), negrita = true),
                (t * 0.8f).roundToInt().toFloat(), 0xFFFFFFFF.toInt(),
            )
        }
    }

    /** Parte el texto en líneas que no superan `maxAncho` (igual que `dividirEnLineas` de la web). */
    private fun dividirEnLineas(lienzo: Lienzo, texto: String, maxAncho: Float, tipo: android.graphics.Typeface, tamano: Float): List<String> {
        val palabras = texto.split(Regex("\\s+")).filter { it.isNotEmpty() }
        val lineas = mutableListOf<String>()
        var actual = ""
        for (palabra in palabras) {
            val candidata = if (actual.isEmpty()) palabra else "$actual $palabra"
            if (actual.isEmpty() || lienzo.medirTexto(candidata, tipo, tamano) <= maxAncho) {
                actual = candidata
            } else {
                lineas += actual
                actual = palabra
            }
        }
        if (actual.isNotEmpty() || lineas.isEmpty()) lineas += actual
        return lineas
    }

    private companion object {
        val ROMANOS = arrayOf("XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI")
        val DIAS_CORTOS = arrayOf("L", "M", "X", "J", "V", "S", "D")
    }
}

/** Forma de la pantalla en coordenadas del diseño. */
internal fun trazarForma(forma: String, ancho: Float, alto: Float): Path = Path().apply {
    when (forma) {
        "circulo" -> addCircle(ancho / 2f, alto / 2f, min(ancho, alto) / 2f, Path.Direction.CW)
        "rectangulo" -> {
            val radio = min(ancho, alto) * 0.28f
            addRoundRect(RectF(0f, 0f, ancho, alto), radio, radio, Path.Direction.CW)
        }
        else -> addRect(0f, 0f, ancho, alto, Path.Direction.CW)
    }
}
