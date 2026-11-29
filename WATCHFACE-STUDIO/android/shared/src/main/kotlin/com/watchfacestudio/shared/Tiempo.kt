package com.watchfacestudio.shared

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Hora de reloj: horas 0–23, minutos y segundos. */
data class Hora(val h: Int, val m: Int, val s: Int) {
    companion object {
        fun de(zona: ZonedDateTime): Hora = Hora(zona.hour, zona.minute, zona.second)

        /** Hora de referencia de las vistas fijas de la web (10:10:30). */
        val FIJA = Hora(10, 10, 30)
    }
}

private val NUMEROS_ES = arrayOf(
    "cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez",
    "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte",
    "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete",
    "veintiocho", "veintinueve",
)
private val HORAS_ES = arrayOf(
    "doce", "una", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once",
)
private val ESPANOL = Locale.forLanguageTag("es")
private const val DIA_MS = 86_400_000.0
private const val CICLO_LUNAR_DIAS = 29.530588853
private val LUNA_NUEVA_REFERENCIA_MS = Instant.parse("2000-01-06T18:14:00Z").toEpochMilli().toDouble()

/** "10:10" (24 h) o "10:10 AM" (12 h), igual que `formatearHora` de la web. */
fun formatearHora(hora: Hora, formato12: Boolean): String {
    val minutos = hora.m.toString().padStart(2, '0')
    if (formato12) {
        val h12 = if (hora.h % 12 == 0) 12 else hora.h % 12
        return "$h12:$minutos ${if (hora.h < 12) "AM" else "PM"}"
    }
    return "${hora.h.toString().padStart(2, '0')}:$minutos"
}

/** La hora en palabras: "Son las diez y diez", "Es la una en punto", "Son las ocho menos cuarto"… */
fun horaEnPalabras(hora: Hora): String {
    var h = hora.h
    val sufijo: String
    val m = hora.m
    when {
        m == 0 -> sufijo = " en punto"
        m == 15 -> sufijo = " y cuarto"
        m == 30 -> sufijo = " y media"
        m == 45 -> {
            sufijo = " menos cuarto"
            h = (h + 1) % 24
        }
        m < 30 -> sufijo = " y ${NUMEROS_ES[m]}"
        else -> {
            sufijo = " menos ${NUMEROS_ES[60 - m]}"
            h = (h + 1) % 24
        }
    }
    val numeroHora = h % 12
    val prefijo = if (numeroHora == 1) "Es la una" else "Son las ${HORAS_ES[numeroHora]}"
    return prefijo + sufijo
}

/** Ángulo de una manecilla en grados (0 = las 12, sentido horario), igual que `anguloManecilla`. */
fun anguloManecilla(tipo: String, hora: Hora): Double = when (tipo) {
    "minuto" -> (hora.m + hora.s / 60.0) * 6.0
    "segundo" -> hora.s * 6.0
    else -> ((hora.h % 12) + hora.m / 60.0 + hora.s / 3600.0) * 30.0
}

/** Hora actual de una zona IANA ("Asia/Tokyo"). Si la zona no existe, devuelve la hora local. */
fun horaDeZona(zona: String, ahora: ZonedDateTime): Hora {
    val id = try {
        ZoneId.of(zona)
    } catch (_: Exception) {
        return Hora.de(ahora)
    }
    return Hora.de(ahora.withZoneSameInstant(id))
}

private fun quitarPuntos(texto: String): String = texto.replace(".", "")

/**
 * Fecha como en la web: "28", "sáb 28", "sáb, 28 nov", "28 nov", "28/11", "sábado", "noviembre de 2026".
 */
fun formatearFecha(formato: String, fecha: LocalDate): String {
    if (formato == "numerico") {
        return "${fecha.dayOfMonth.toString().padStart(2, '0')}/${fecha.monthValue.toString().padStart(2, '0')}"
    }
    val patron = when (formato) {
        "dia-semana" -> "EEE d"
        "fecha-completa" -> "EEE, d MMM"
        "dia-mes" -> "d MMM"
        "semana-larga" -> "EEEE"
        "mes-anio" -> "MMMM 'de' yyyy"
        else -> "d"
    }
    return quitarPuntos(DateTimeFormatter.ofPattern(patron, ESPANOL).format(fecha))
}

/** Datos del mes para el calendario: título, columna del día 1 (lunes = 0), número de días y día de hoy. */
data class DatosCalendario(val titulo: String, val primero: Int, val dias: Int, val hoy: Int)

fun datosCalendario(fecha: LocalDate): DatosCalendario {
    val titulo = DateTimeFormatter.ofPattern("MMMM 'de' yyyy", ESPANOL).format(fecha)
    return DatosCalendario(
        titulo = titulo.replaceFirstChar { it.uppercaseChar() },
        primero = (fecha.withDayOfMonth(1).dayOfWeek.value - DayOfWeek.MONDAY.value),
        dias = fecha.lengthOfMonth(),
        hoy = fecha.dayOfMonth,
    )
}

/** Números de un texto escrito a mano ("12, 40 7"). Lo que no es número se ignora. */
fun parseValores(texto: String?): List<Double> =
    (texto ?: "")
        .split(Regex("[,;\\s]+"))
        .filter { it.isNotEmpty() }
        .mapNotNull { it.toDoubleOrNull() }
        .filter { it.isFinite() }

/** Fase lunar de 0 (luna nueva) a 1 (siguiente luna nueva), según el ciclo sinódico medio. */
fun faseLunar(epochMillis: Long): Double {
    val dias = (epochMillis.toDouble() - LUNA_NUEVA_REFERENCIA_MS) / DIA_MS
    return (((dias / CICLO_LUNAR_DIAS) % 1.0) + 1.0) % 1.0
}
