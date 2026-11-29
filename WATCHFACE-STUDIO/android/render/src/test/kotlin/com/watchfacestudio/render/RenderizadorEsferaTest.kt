package com.watchfacestudio.render

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import com.watchfacestudio.shared.parsearDiseno
import java.io.File
import java.time.ZoneId
import java.time.ZonedDateTime
import kotlin.test.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Dibuja diseños reales en un bitmap con gráficos nativos. Comprueba que se pinta algo y guarda los PNG
 * en build/salida-pruebas para revisarlos a mano frente a la vista previa de la web.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class RenderizadorEsferaTest {

    private val ahora: ZonedDateTime = ZonedDateTime.of(2026, 11, 28, 10, 10, 30, 0, ZoneId.of("Europe/Madrid"))

    private fun leer(nombre: String): String =
        javaClass.getResourceAsStream("/$nombre")?.bufferedReader()?.use { it.readText() }
            ?: error("Falta el recurso $nombre")

    private fun guardar(bitmap: Bitmap, nombre: String) {
        val carpeta = File("build/salida-pruebas").apply { mkdirs() }
        File(carpeta, nombre).outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    private fun pixelesNoNegros(bitmap: Bitmap): Int {
        var contador = 0
        val fila = IntArray(bitmap.width)
        for (y in 0 until bitmap.height step 4) {
            bitmap.getPixels(fila, 0, bitmap.width, 0, y, bitmap.width, 1)
            for (pixel in fila) if (pixel != Color.BLACK) contador++
        }
        return contador
    }

    private fun pixelesDistintos(a: Bitmap, b: Bitmap): Int {
        var contador = 0
        val filaA = IntArray(a.width)
        val filaB = IntArray(a.width)
        for (y in 0 until a.height) {
            a.getPixels(filaA, 0, a.width, 0, y, a.width, 1)
            b.getPixels(filaB, 0, b.width, 0, y, b.width, 1)
            for (x in filaA.indices) if (filaA[x] != filaB[x]) contador++
        }
        return contador
    }

    @Test
    fun dibujaTodosLosTiposDeElemento() {
        val diseno = parsearDiseno(leer("todos-los-tipos.json"))
        val bitmap = Bitmap.createBitmap(466, 466, Bitmap.Config.ARGB_8888)
        RenderizadorEsfera(RuntimeEnvironment.getApplication()).dibujar(Canvas(bitmap), diseno, ahora)
        guardar(bitmap, "todos-los-tipos.png")
        assertTrue(pixelesNoNegros(bitmap) > 5000, "el diseño debería verse, no quedar en negro")
    }

    @Test
    fun disenoDigitalSeDibujaEnPantallaRedonda() {
        val diseno = parsearDiseno(leer("diseno-digital.json"))
        val bitmap = Bitmap.createBitmap(454, 454, Bitmap.Config.ARGB_8888)
        RenderizadorEsfera(RuntimeEnvironment.getApplication()).dibujar(Canvas(bitmap), diseno, ahora)
        guardar(bitmap, "diseno-digital-454.png")
        // Las esquinas quedan fuera del círculo: deben seguir negras.
        assertTrue(bitmap.getPixel(2, 2) == Color.BLACK, "las esquinas de una pantalla redonda deben quedar fuera")
    }

    @Test
    fun modoAmbienteOcultaElSegundero() {
        // El diseño de referencia solo tiene manecilla de minutos: se añade una de segundos al final de la
        // lista, para que quede encima de los demás elementos y se vea en el dibujo.
        val segundero = "{\"id\": \"segundero\", \"tipo\": \"manecilla\", \"tipoManecilla\": \"segundo\", " +
            "\"largo\": 180, \"ancho\": 2, \"color\": \"#ff5a4e\", \"x\": 233, \"y\": 233}"
        val conSegundero = leer("todos-los-tipos.json").replaceFirst(
            Regex("\\]\\s*,\\s*\"creadoEn\""),
            ",$segundero], \"creadoEn\"",
        )
        val diseno = parsearDiseno(conSegundero)
        val normal = Bitmap.createBitmap(466, 466, Bitmap.Config.ARGB_8888)
        val ambiente = Bitmap.createBitmap(466, 466, Bitmap.Config.ARGB_8888)
        val renderizador = RenderizadorEsfera(RuntimeEnvironment.getApplication())
        renderizador.dibujar(Canvas(normal), diseno, ahora)
        renderizador.dibujar(Canvas(ambiente), diseno, ahora, OpcionesRender(ambiente = true))
        guardar(normal, "segundero-normal.png")
        guardar(ambiente, "segundero-ambiente.png")
        // El fondo del diseño no es negro, así que se comparan los píxeles que cambian entre ambas versiones.
        val cambiados = pixelesDistintos(normal, ambiente)
        assertTrue(cambiados > 50, "el segundero debe desaparecer en ambiente (píxeles cambiados: $cambiados)")
    }
}
