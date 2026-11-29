package com.watchfacestudio.shared

import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue
import org.junit.Test

class ValidacionTest {

    private fun diseno(
        version: String = "1",
        ancho: String = "466",
        alto: String = "466",
        forma: String = "\"circulo\"",
        elementos: String = "[{\"tipo\":\"hora_digital\",\"id\":\"a\"}]",
        fuentes: String = "[]",
    ): String = """
        {"version": $version, "nombre": "Prueba", "ancho": $ancho, "alto": $alto, "forma": $forma,
         "elementos": $elementos, "fuentes": $fuentes, "fondo": {"tipo": "color", "color": "#000000"}}
    """.trimIndent()

    private fun mensajeDeError(bloque: () -> Unit): String =
        assertFailsWith<DisenoInvalidoException>(block = bloque).message ?: ""

    @Test
    fun versionDistintaDeUnoSeRechaza() {
        assertTrue(mensajeDeError { parsearDiseno(diseno(version = "2")) }.contains("versión"))
    }

    @Test
    fun medidasFueraDeRangoOFraccionariasSeRechazan() {
        assertTrue(mensajeDeError { parsearDiseno(diseno(ancho = "50")) }.contains("medidas"))
        assertTrue(mensajeDeError { parsearDiseno(diseno(alto = "1001")) }.contains("medidas"))
        assertTrue(mensajeDeError { parsearDiseno(diseno(ancho = "466.5")) }.contains("medidas"))
    }

    @Test
    fun formaDesconocidaSeRechaza() {
        assertTrue(mensajeDeError { parsearDiseno(diseno(forma = "\"hexagono\"")) }.contains("forma"))
    }

    @Test
    fun tipoDeElementoDesconocidoSeRechaza() {
        val mensaje = mensajeDeError { parsearDiseno(diseno(elementos = "[{\"tipo\":\"cohete\"}]")) }
        assertTrue(mensaje.contains("Tipo de elemento no admitido"))
    }

    @Test
    fun demasiadosElementosSeRechazan() {
        val muchos = (1..301).joinToString(",", "[", "]") { "{\"tipo\":\"texto\"}" }
        assertTrue(mensajeDeError { parsearDiseno(diseno(elementos = muchos)) }.contains("máximo 300"))
    }

    @Test
    fun fuentesConDatoNoPermitidoSeDescartan() {
        val fuentes = "[{\"nombre\":\"Mala\",\"dataURL\":\"data:text/html;base64,AAAA\"}," +
            "{\"nombre\":\"Buena\",\"dataURL\":\"data:font/ttf;base64,AAAA\"}]"
        val diseno = parsearDiseno(diseno(fuentes = fuentes))
        assertEquals(listOf("Buena"), diseno.fuentes.map { it.nombre })
    }

    @Test
    fun jsonRotoSeRechaza() {
        assertTrue(mensajeDeError { parsearDiseno("{no es json") }.contains("no contiene un diseño válido"))
    }

    @Test
    fun codigoSinPrefijoSeRechaza() {
        assertTrue(mensajeDeError { CodigoTransferencia.decodificar("hola") }.contains("no es de WatchFace Studio"))
    }

    @Test
    fun codigoDanadoSeRechaza() {
        assertTrue(mensajeDeError { CodigoTransferencia.decodificar("WFS1:abc!!") }.contains("incompleto o dañado"))
    }

    @Test
    fun colorHexadecimalSeInterpreta() {
        assertEquals(0xFF7DD3FC.toInt(), colorHex("#7dd3fc"))
        assertEquals(null, colorHex("azul"))
        assertEquals(null, colorHex("#123"))
    }
}
