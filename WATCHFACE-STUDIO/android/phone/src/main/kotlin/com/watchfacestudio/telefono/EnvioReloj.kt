package com.watchfacestudio.telefono

import android.content.Context
import com.google.android.gms.wearable.Asset
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import com.watchfacestudio.shared.Protocolo

/** Resultado de buscar el reloj o de enviarle un diseño. */
sealed class ResultadoEnvio {
    data class Enviado(val reloj: String) : ResultadoEnvio()
    data class RelojListo(val reloj: String) : ResultadoEnvio()
    data object SinReloj : ResultadoEnvio()
    data class Error(val mensaje: String) : ResultadoEnvio()
}

/**
 * Envía el diseño al reloj con la Wearable Data Layer. Solo llega a relojes donde la esfera está
 * instalada: la app del reloj declara la capacidad [Protocolo.CAPACIDAD_RELOJ].
 */
object EnvioReloj {

    /** Busca un reloj alcanzable con la esfera instalada. */
    fun buscarReloj(contexto: Context, alResultado: (ResultadoEnvio) -> Unit) {
        Wearable.getCapabilityClient(contexto)
            .getCapability(Protocolo.CAPACIDAD_RELOJ, CapabilityClient.FILTER_REACHABLE)
            .addOnSuccessListener { informacion ->
                val nodos = informacion.nodes
                if (nodos.isEmpty()) {
                    alResultado(ResultadoEnvio.SinReloj)
                } else {
                    alResultado(ResultadoEnvio.RelojListo(nodos.joinToString { it.displayName }))
                }
            }
            .addOnFailureListener {
                alResultado(ResultadoEnvio.Error("No se pudo buscar el reloj. Comprueba que esté conectado al teléfono."))
            }
    }

    /** Escribe el diseño en la Data Layer. Los relojes conectados lo reciben y actualizan la esfera. */
    fun enviar(contexto: Context, json: String, alResultado: (ResultadoEnvio) -> Unit) {
        Wearable.getCapabilityClient(contexto)
            .getCapability(Protocolo.CAPACIDAD_RELOJ, CapabilityClient.FILTER_REACHABLE)
            .addOnSuccessListener { informacion ->
                val nodos = informacion.nodes
                if (nodos.isEmpty()) {
                    alResultado(ResultadoEnvio.SinReloj)
                    return@addOnSuccessListener
                }
                val mapa = PutDataMapRequest.create(Protocolo.RUTA_DISENO)
                mapa.dataMap.putAsset(Protocolo.CLAVE_ASSET, Asset.createFromBytes(json.toByteArray(Charsets.UTF_8)))
                mapa.dataMap.putLong(Protocolo.CLAVE_ENVIADO, System.currentTimeMillis())
                val peticion = mapa.asPutDataRequest().setUrgent()
                Wearable.getDataClient(contexto).putDataItem(peticion)
                    .addOnSuccessListener {
                        alResultado(ResultadoEnvio.Enviado(nodos.joinToString { it.displayName }))
                    }
                    .addOnFailureListener {
                        alResultado(ResultadoEnvio.Error("El envío al reloj falló. Inténtalo de nuevo."))
                    }
            }
            .addOnFailureListener {
                alResultado(ResultadoEnvio.Error("No se pudo buscar el reloj. Comprueba que esté conectado al teléfono."))
            }
    }
}
