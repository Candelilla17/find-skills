package com.watchfacestudio.shared

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import java.time.Instant
import java.time.LocalDate
import java.time.ZonedDateTime
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import org.junit.Test

/**
 * Compara la lógica Kotlin con la implementación web original. Los valores esperados se generaron
 * ejecutando js/elementos.js, js/widgets.js y js/transferencia.js (ver android/README.md).
 */
class ReferenciaWebTest {

    private val referencia: JsonObject = leer("referencia-web.json").let { Json.parseToJsonElement(it) as JsonObject }

    private fun leer(nombre: String): String =
        javaClass.getResourceAsStream("/$nombre")?.bufferedReader()?.use { it.readText() }
            ?: error("Falta el recurso $nombre")

    private fun lista(clave: String): JsonArray = referencia[clave] as JsonArray

    private fun JsonObject.cadena(clave: String): String = (this[clave] as JsonPrimitive).contentOrNull!!
    private fun JsonObject.real(clave: String): Double = (this[clave] as JsonPrimitive).doubleOrNull!!
    private fun JsonObject.entero(clave: String): Int = (this[clave] as JsonPrimitive).intOrNull!!

    @Test
    fun horasEnPalabrasCoincidenConLaWebEnLas1440Horas() {
        for (item in lista("horasEspanol").map { it as JsonObject }) {
            val hora = Hora(item.entero("h"), item.entero("m"), 0)
            assertEquals(item.cadena("texto"), horaEnPalabras(hora), "hora ${hora.h}:${hora.m}")
        }
    }

    @Test
    fun formatoDeHoraDe24Y12HorasCoincideConLaWeb() {
        for (item in lista("horas24").map { it as JsonObject }) {
            val hora = Hora(item.entero("h"), item.entero("m"), 0)
            assertEquals(item.cadena("texto"), formatearHora(hora, formato12 = false))
        }
        for (item in lista("horas12").map { it as JsonObject }) {
            val hora = Hora(item.entero("h"), item.entero("m"), 0)
            assertEquals(item.cadena("texto"), formatearHora(hora, formato12 = true), "hora ${hora.h}:${hora.m}")
        }
    }

    @Test
    fun angulosDeManecillasCoincidenConLaWeb() {
        for (item in lista("angulos").map { it as JsonObject }) {
            val hora = Hora(item.entero("h"), item.entero("m"), item.entero("s"))
            assertEquals(item.real("grados"), anguloManecilla(item.cadena("tipo"), hora), 1e-9)
        }
    }

    @Test
    fun faseLunarCoincideConLaWeb() {
        for (item in lista("fases").map { it as JsonObject }) {
            val ms = Instant.parse(item.cadena("iso")).toEpochMilli()
            assertEquals(item.real("fase"), faseLunar(ms), 1e-9, item.cadena("iso"))
        }
    }

    @Test
    fun parseValoresCoincideConLaWeb() {
        for (item in lista("valores").map { it as JsonObject }) {
            val esperados = (item["valores"] as JsonArray).map { (it as JsonPrimitive).doubleOrNull!! }
            val obtenidos = parseValores(item.cadena("texto"))
            assertEquals(esperados.size, obtenidos.size, "texto '${item.cadena("texto")}'")
            esperados.zip(obtenidos).forEach { (a, b) -> assertEquals(a, b, 1e-9) }
        }
    }

    @Test
    fun formatosDeFechaCoincidenConLaWeb() {
        val fecha = LocalDate.of(2026, 11, 28)
        for (item in lista("formatosFecha").map { it as JsonObject }) {
            assertEquals(item.cadena("texto"), formatearFecha(item.cadena("formato"), fecha), item.cadena("formato"))
        }
    }

    @Test
    fun calendarioCoincideConLaWeb() {
        val esperado = referencia["calendario"] as JsonObject
        val datos = datosCalendario(LocalDate.of(2026, 11, 28))
        assertEquals(esperado.cadena("titulo"), datos.titulo)
        assertEquals(esperado.entero("primero"), datos.primero)
        assertEquals(esperado.entero("dias"), datos.dias)
        assertEquals(esperado.entero("hoy"), datos.hoy)
    }

    @Test
    fun segundaZonaCoincideConLaWeb() {
        val esperado = (referencia["zona"] as JsonObject)["hora"] as JsonObject
        val ahora = ZonedDateTime.parse("2026-11-28T12:00:00Z")
        val hora = horaDeZona("Asia/Tokyo", ahora)
        assertEquals(esperado.entero("h"), hora.h)
        assertEquals(esperado.entero("m"), hora.m)
    }

    @Test
    fun codigoWfs1DeLaWebSeDecodificaAlMismoJson() {
        val wfs1 = referencia["wfs1"] as JsonObject
        val json = CodigoTransferencia.decodificar(wfs1.cadena("codigo"))
        assertEquals(wfs1.cadena("json"), json)
        assertEquals(wfs1.cadena("nombre"), parsearDiseno(json).nombre)
    }

    @Test
    fun todosLosTiposDeElementoSeAceptan() {
        val diseno = parsearDiseno(leer("todos-los-tipos.json"))
        assertEquals(25, diseno.elementos.size)
        assertEquals(TIPOS_ELEMENTO, diseno.elementos.map { it.tipo }.toSet())
        assertTrue(diseno.elementos.all { it.id.isNotBlank() })
    }

    @Test
    fun disenoDigitalDeLaPlantillaSeValida() {
        val diseno = parsearDiseno(leer("diseno-digital.json"))
        assertEquals(466, diseno.ancho)
        assertEquals("circulo", diseno.forma)
        assertEquals(3, diseno.elementos.size)
    }
}
