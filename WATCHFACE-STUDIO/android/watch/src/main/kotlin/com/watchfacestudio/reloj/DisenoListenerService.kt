package com.watchfacestudio.reloj

import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.Wearable
import com.google.android.gms.wearable.WearableListenerService
import com.watchfacestudio.shared.Protocolo

/**
 * Recibe el diseño que envía la app del teléfono (DataItem en /watchfacestudio/diseno) y lo guarda para
 * que la esfera lo muestre. Si el diseño no es válido, se ignora y se conserva el anterior.
 */
class DisenoListenerService : WearableListenerService() {

    override fun onDataChanged(eventos: DataEventBuffer) {
        val repositorio = DisenoRepositorio(this)
        for (evento in eventos) {
            if (evento.type != DataEvent.TYPE_CHANGED) continue
            val item = evento.dataItem
            if (item.uri.path != Protocolo.RUTA_DISENO) continue
            val asset = DataMapItem.fromDataItem(item).dataMap.getAsset(Protocolo.CLAVE_ASSET) ?: continue
            try {
                val respuesta = Tasks.await(Wearable.getDataClient(this).getFdForAsset(asset))
                val json = respuesta.inputStream.use { it.readBytes().toString(Charsets.UTF_8) }
                repositorio.guardar(json)
            } catch (_: Exception) {
                // Diseño ilegible o asset no disponible: se mantiene el diseño anterior.
            }
        }
    }
}
