package com.watchfacestudio.reloj

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Canvas
import android.graphics.Rect
import android.os.BatteryManager
import android.view.SurfaceHolder
import androidx.wear.watchface.CanvasType
import androidx.wear.watchface.ComplicationSlotsManager
import androidx.wear.watchface.DrawMode
import androidx.wear.watchface.Renderer
import androidx.wear.watchface.WatchFace
import androidx.wear.watchface.WatchFaceService
import androidx.wear.watchface.WatchFaceType
import androidx.wear.watchface.WatchState
import androidx.wear.watchface.style.CurrentUserStyleRepository
import androidx.wear.watchface.style.UserStyleSchema
import com.watchfacestudio.render.OpcionesRender
import com.watchfacestudio.render.RenderizadorEsfera
import java.time.ZonedDateTime

/** Servicio de la esfera: el reloj la lista en el selector de esferas como "WatchFace Studio". */
class WatchFaceStudioService : WatchFaceService() {

    override fun createUserStyleSchema(): UserStyleSchema = UserStyleSchema(emptyList())

    override fun createComplicationSlotsManager(
        currentUserStyleRepository: CurrentUserStyleRepository,
    ): ComplicationSlotsManager = ComplicationSlotsManager(emptyList(), currentUserStyleRepository)

    override suspend fun createWatchFace(
        surfaceHolder: SurfaceHolder,
        watchState: WatchState,
        complicationSlotsManager: ComplicationSlotsManager,
        currentUserStyleRepository: CurrentUserStyleRepository,
    ): WatchFace = WatchFace(
        WatchFaceType.DIGITAL,
        EsferaRenderer(this, surfaceHolder, currentUserStyleRepository, watchState),
    )
}

/** Dibuja el diseño recibido en cada frame. Cada segundo en modo activo, cada minuto en ambiente. */
internal class EsferaRenderer(
    private val contexto: Context,
    surfaceHolder: SurfaceHolder,
    estilo: CurrentUserStyleRepository,
    estadoReloj: WatchState,
) : Renderer.CanvasRenderer2<EsferaRenderer.Recursos>(
    surfaceHolder,
    estilo,
    estadoReloj,
    CanvasType.HARDWARE,
    INTERVALO_INTERACTIVO_MS,
    false,
) {
    class Recursos : Renderer.SharedAssets {
        override fun onDestroy() = Unit
    }

    private val repositorio = DisenoRepositorio(contexto)
    private val renderizador = RenderizadorEsfera(contexto)

    override suspend fun createSharedAssets(): Recursos = Recursos()

    override fun renderHighlightLayer(canvas: Canvas, bounds: Rect, zonedDateTime: ZonedDateTime, sharedAssets: Recursos) = Unit

    override fun render(canvas: Canvas, bounds: Rect, zonedDateTime: ZonedDateTime, sharedAssets: Recursos) {
        val ambiente = renderParameters.drawMode == DrawMode.AMBIENT
        renderizador.dibujar(
            canvas,
            repositorio.actual(),
            zonedDateTime,
            OpcionesRender(ambiente = ambiente, bateria = nivelBateria()),
        )
    }

    /** Nivel real de la batería del reloj (0–100), o null si no se puede leer. */
    private fun nivelBateria(): Int? {
        val intent = contexto.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED)) ?: return null
        val nivel = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
        val escala = intent.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
        return if (nivel >= 0 && escala > 0) (nivel * 100) / escala else null
    }

    private companion object {
        const val INTERVALO_INTERACTIVO_MS = 1000L
    }
}
