package com.watchfacestudio.reloj

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.widget.TextView

/** Pantalla de estado: muestra qué diseño recibió el reloj y cómo activar la esfera. */
class RelojActivity : Activity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val repositorio = DisenoRepositorio(this)
        val diseno = repositorio.actual()
        val texto = if (repositorio.hayDisenoRecibido()) {
            "WatchFace Studio\n\nDiseño recibido:\n${diseno.nombre}\n${diseno.ancho} × ${diseno.alto} px\n\n" +
                "Para verla, mantén pulsada la esfera actual y elige WatchFace Studio."
        } else {
            getString(com.watchfacestudio.reloj.R.string.reloj_sin_diseno)
        }
        setContentView(
            TextView(this).apply {
                text = texto
                setTextColor(Color.WHITE)
                setBackgroundColor(Color.BLACK)
                textSize = 13f
                gravity = Gravity.CENTER
                setPadding(48, 48, 48, 48)
            },
        )
    }
}
