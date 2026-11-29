package com.watchfacestudio.shared

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.booleanOrNull
import java.util.UUID

/** Error con un mensaje en español, listo para mostrar a la persona. */
class DisenoInvalidoException(mensaje: String) : Exception(mensaje)

/** Formas de pantalla admitidas (mismos identificadores que la web). */
val FORMAS_PANTALLA: Set<String> = setOf("circulo", "cuadrado", "rectangulo")

/** Los 25 tipos de elemento del editor web. */
val TIPOS_ELEMENTO: Set<String> = setOf(
    "texto", "hora_digital", "hora_palabras", "hora_binaria", "hora_zona", "fecha", "calendario",
    "mensajes", "bateria", "gps", "arena", "track", "marcadores", "manecilla", "imagen",
    "clima", "altimetro", "barometro", "grafico", "brujula", "contador", "luna", "anillos", "bisel",
    "ventana_fecha",
)

const val MAX_ELEMENTOS = 300
const val MAX_FUENTES = 10
private val REGEX_FUENTE = Regex(
    "^data:(font/(ttf|otf|woff2?)|application/(octet-stream|x-font-ttf|font-sfnt|font-woff2?|vnd\\.ms-opentype));base64,",
)

/** Fondo de la esfera: color sólido o degradado lineal. Colores en ARGB. */
data class Fondo(val degradado: Boolean, val color: Int, val color2: Int, val angulo: Double)

/** Tipografía personal incrustada como data URL (base64). */
data class FuenteEmbebida(val nombre: String, val dataUrl: String)

/**
 * Un elemento del diseño. Se conserva el JSON tal cual lo guardó la web: al haber sido normalizado
 * antes de exportarse, trae todos los campos. Los accesores usan un valor por defecto si falta alguno.
 */
class Elemento(val json: JsonObject) {
    val tipo: String = json.texto("tipo") ?: ""
    val id: String = json.texto("id") ?: ""
    val visible: Boolean = (json["visible"] as? JsonPrimitive)?.booleanOrNull ?: true

    fun texto(clave: String, defecto: String = ""): String = json.texto(clave) ?: defecto

    fun numero(clave: String, defecto: Double = 0.0): Double =
        (json[clave] as? JsonPrimitive)?.doubleOrNull?.takeIf { it.isFinite() } ?: defecto

    fun entero(clave: String, defecto: Int = 0): Int = numero(clave, defecto.toDouble()).toInt()

    fun color(clave: String, defecto: Int): Int = colorHex(json.texto(clave)) ?: defecto

    override fun toString(): String = "Elemento($tipo, $id)"
}

/** Diseño ya validado, listo para dibujar. */
data class Diseno(
    val id: String,
    val nombre: String,
    val forma: String,
    val ancho: Int,
    val alto: Int,
    val fondo: Fondo,
    val fuentes: List<FuenteEmbebida>,
    val elementos: List<Elemento>,
)

/**
 * Lee y valida un diseño exportado por WatchFace Studio (JSON). Reproduce las reglas de `validarDiseno`
 * de la web: versión 1, medidas enteras entre 100 y 1000, forma válida, máximo de elementos y tipos
 * conocidos. Lanza [DisenoInvalidoException] con un mensaje legible si algo no cumple.
 */
fun parsearDiseno(texto: String): Diseno {
    val raiz = try {
        Json.parseToJsonElement(texto) as? JsonObject
    } catch (_: Exception) {
        null
    } ?: throw DisenoInvalidoException("El archivo no contiene un diseño válido.")

    if ((raiz["version"] as? JsonPrimitive)?.doubleOrNull != 1.0) {
        throw DisenoInvalidoException("La versión del archivo no es compatible con este estudio.")
    }

    val ancho = medida(raiz, "ancho")
    val alto = medida(raiz, "alto")
    val forma = raiz.texto("forma") ?: ""
    if (forma !in FORMAS_PANTALLA) throw DisenoInvalidoException("La forma de la pantalla no es válida.")

    val elementosBrutos = raiz["elementos"] as? JsonArray
    if (elementosBrutos == null || elementosBrutos.size > MAX_ELEMENTOS) {
        throw DisenoInvalidoException("La lista de elementos no es válida (máximo $MAX_ELEMENTOS).")
    }
    val elementos = elementosBrutos.map { bruto ->
        val objeto = bruto as? JsonObject ?: throw DisenoInvalidoException("Uno de los elementos del archivo no es válido.")
        val tipo = objeto.texto("tipo") ?: ""
        if (tipo !in TIPOS_ELEMENTO) {
            throw DisenoInvalidoException("Tipo de elemento no admitido: \"${tipo.take(30)}\".")
        }
        Elemento(objeto)
    }

    val fuentes = (raiz["fuentes"] as? JsonArray).orEmpty()
        .mapNotNull { it as? JsonObject }
        .filter { objeto ->
            objeto.texto("nombre") != null && REGEX_FUENTE.containsMatchIn(objeto.texto("dataURL") ?: "")
        }
        .take(MAX_FUENTES)
        .map { objeto ->
            FuenteEmbebida(
                nombre = limpiarNombreFuente(objeto.texto("nombre") ?: "").ifBlank { "Tipografía personal" },
                dataUrl = objeto.texto("dataURL") ?: "",
            )
        }

    val fondoBruto = raiz["fondo"] as? JsonObject
    val fondo = Fondo(
        degradado = fondoBruto?.texto("tipo") == "degradado",
        color = colorHex(fondoBruto?.texto("color")) ?: 0xFF101114.toInt(),
        color2 = colorHex(fondoBruto?.texto("color2")) ?: 0xFF2A2F3A.toInt(),
        angulo = (fondoBruto?.let { (it["angulo"] as? JsonPrimitive)?.doubleOrNull } ?: 90.0).coerceIn(0.0, 360.0),
    )

    return Diseno(
        id = raiz.texto("id")?.takeIf { it.isNotBlank() }?.take(64) ?: UUID.randomUUID().toString(),
        nombre = (raiz.texto("nombre") ?: "Sin título").trim().take(80).ifBlank { "Sin título" },
        forma = forma,
        ancho = ancho,
        alto = alto,
        fondo = fondo,
        fuentes = fuentes,
        elementos = elementos,
    )
}

private fun medida(raiz: JsonObject, clave: String): Int {
    val valor = (raiz[clave] as? JsonPrimitive)?.doubleOrNull
    val valida = valor != null && valor == Math.floor(valor) && valor >= 100 && valor <= 1000
    if (!valida) throw DisenoInvalidoException("Las medidas del diseño deben ser enteros entre 100 y 1000 píxeles.")
    return valor!!.toInt()
}

private fun limpiarNombreFuente(nombre: String): String =
    nombre.replace(Regex("[^\\p{L}\\p{N} -]"), "").trim().take(40)

/** Color "#rrggbb" a ARGB. Devuelve null si no es un color hexadecimal de seis dígitos. */
fun colorHex(valor: String?): Int? {
    if (valor == null || !Regex("^#[0-9a-fA-F]{6}$").matches(valor)) return null
    return (0xFF000000.toInt() or valor.substring(1).toInt(16))
}

private fun JsonObject.texto(clave: String): String? = (this[clave] as? JsonPrimitive)?.contentOrNull
