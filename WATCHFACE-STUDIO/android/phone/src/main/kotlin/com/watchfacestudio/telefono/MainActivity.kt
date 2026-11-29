package com.watchfacestudio.telefono

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.IntentCompat
import com.watchfacestudio.render.RenderizadorEsfera
import com.watchfacestudio.shared.CodigoTransferencia
import com.watchfacestudio.shared.Diseno
import com.watchfacestudio.shared.DisenoInvalidoException
import com.watchfacestudio.shared.parsearDiseno
import java.time.ZonedDateTime

/** Diseño cargado: el JSON tal como se enviará y el diseño ya validado para la vista previa. */
private class DisenoCargado(val json: String, val diseno: Diseno)

class MainActivity : AppCompatActivity() {

    private lateinit var vistaPrevia: ImageView
    private lateinit var resumen: TextView
    private lateinit var entradaCodigo: EditText
    private lateinit var btnEnviar: Button
    private lateinit var estadoReloj: TextView
    private lateinit var estadoEnvio: TextView
    private lateinit var renderizador: RenderizadorEsfera
    private var cargado: DisenoCargado? = null

    private val selectorArchivo = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) leerUri(uri)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        renderizador = RenderizadorEsfera(this)

        vistaPrevia = findViewById(R.id.vistaPrevia)
        resumen = findViewById(R.id.resumen)
        entradaCodigo = findViewById(R.id.entradaCodigo)
        btnEnviar = findViewById(R.id.btnEnviar)
        estadoReloj = findViewById(R.id.estadoReloj)
        estadoEnvio = findViewById(R.id.estadoEnvio)

        findViewById<Button>(R.id.btnAbrirArchivo).setOnClickListener {
            selectorArchivo.launch(arrayOf("application/json", "text/plain", "application/octet-stream"))
        }
        findViewById<Button>(R.id.btnUsarCodigo).setOnClickListener {
            usarTexto(entradaCodigo.text.toString())
        }
        btnEnviar.setOnClickListener { enviarAlReloj() }
        findViewById<Button>(R.id.btnInstrucciones).setOnClickListener { mostrarInstrucciones() }

        intent?.let { procesarIntent(it) }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        procesarIntent(intent)
    }

    override fun onResume() {
        super.onResume()
        comprobarReloj()
    }

    /** Abre un diseño llegado con "Compartir" o "Abrir con" desde otra app. */
    private fun procesarIntent(intent: Intent) {
        when (intent.action) {
            Intent.ACTION_SEND -> {
                val uri = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java)
                if (uri != null) {
                    leerUri(uri)
                } else {
                    intent.getStringExtra(Intent.EXTRA_TEXT)?.let { usarTexto(it) }
                }
            }
            Intent.ACTION_VIEW -> intent.data?.let { leerUri(it) }
        }
    }

    private fun leerUri(uri: Uri) {
        val texto = try {
            contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
        } catch (_: Exception) {
            null
        }
        if (texto == null) {
            mostrarError("No se pudo leer el archivo seleccionado.")
        } else {
            usarTexto(texto)
        }
    }

    /** Acepta un código WFS1 (copiado de la web) o el JSON del diseño. */
    private fun usarTexto(texto: String) {
        val limpio = texto.trim()
        if (limpio.isEmpty()) {
            mostrarError("Pega un código WFS1 o abre un archivo .json.")
            return
        }
        try {
            val json = if (limpio.startsWith(CodigoTransferencia.PREFIJO)) {
                CodigoTransferencia.decodificar(limpio)
            } else {
                limpio
            }
            val diseno = parsearDiseno(json)
            cargado = DisenoCargado(json, diseno)
            mostrarDiseno(diseno)
        } catch (error: DisenoInvalidoException) {
            mostrarError(error.message ?: "El diseño no es válido.")
        }
    }

    private fun mostrarDiseno(diseno: Diseno) {
        vistaPrevia.setImageBitmap(renderizador.generarBitmap(diseno, ZonedDateTime.now(), 480))
        resumen.text = "${diseno.nombre}\n${diseno.ancho} × ${diseno.alto} px · " +
            "${diseno.elementos.size} elementos"
        btnEnviar.isEnabled = true
        estadoEnvio.text = ""
    }

    private fun mostrarError(mensaje: String) {
        estadoEnvio.text = mensaje
        estadoEnvio.setTextColor(getColor(R.color.acento))
    }

    private fun comprobarReloj() {
        EnvioReloj.buscarReloj(this) { resultado ->
            estadoReloj.text = when (resultado) {
                is ResultadoEnvio.RelojListo -> "Reloj conectado: ${resultado.reloj}"
                is ResultadoEnvio.SinReloj ->
                    "No se detecta el reloj con la esfera instalada. Pulsa «Cómo instalar» para ver los pasos."
                is ResultadoEnvio.Error -> resultado.mensaje
                is ResultadoEnvio.Enviado -> "Reloj conectado: ${resultado.reloj}"
            }
        }
    }

    private fun enviarAlReloj() {
        val actual = cargado ?: return
        btnEnviar.isEnabled = false
        estadoEnvio.text = "Enviando…"
        EnvioReloj.enviar(this, actual.json) { resultado ->
            btnEnviar.isEnabled = true
            when (resultado) {
                is ResultadoEnvio.Enviado -> estadoEnvio.text =
                    "Enviado a ${resultado.reloj}. La esfera se actualiza en unos segundos."
                is ResultadoEnvio.SinReloj -> mostrarError(
                    "El reloj no tiene instalada la esfera. Pulsa «Cómo instalar» para ver los pasos.",
                )
                is ResultadoEnvio.Error -> mostrarError(resultado.mensaje)
                is ResultadoEnvio.RelojListo -> estadoEnvio.text = "Reloj listo: ${resultado.reloj}"
            }
        }
    }

    private fun mostrarInstrucciones() {
        AlertDialog.Builder(this)
            .setTitle(R.string.titulo_instrucciones)
            .setMessage(R.string.texto_instrucciones)
            .setPositiveButton(R.string.cerrar, null)
            .show()
    }
}
