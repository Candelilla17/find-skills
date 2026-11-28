// Datos en vivo para los widgets: clima (Open-Meteo, sin clave) y ubicación del navegador.
// Si el usuario no concede la ubicación o no hay conexión, la función lanza un error legible
// y el diseño conserva los últimos valores guardados.

const URL_CLIMA = 'https://api.open-meteo.com/v1/forecast';

/** Traduce el código de condición del servicio (WMO) a las condiciones del widget. */
export function mapearCodigoClima(codigo) {
  const c = Number(codigo);
  if (c === 0) return 'soleado';
  if (c === 1 || c === 2) return 'parcial';
  if (c === 3) return 'nublado';
  if (c === 45 || c === 48) return 'niebla';
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'lluvia';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'nieve';
  if (c >= 95 && c <= 99) return 'tormenta';
  return 'nublado';
}

/** Convierte la respuesta del servicio en los valores de los widgets de clima y presión. */
export function parseClima(json) {
  const actual = json?.current;
  if (!actual || !Number.isFinite(actual.temperature_2m)) {
    throw new Error('La respuesta del servicio de clima no incluye la temperatura.');
  }
  return {
    temperatura: Math.round(actual.temperature_2m * 10) / 10,
    condicion: mapearCodigoClima(actual.weather_code),
    presion: Number.isFinite(actual.surface_pressure) ? Math.round(actual.surface_pressure) : null,
  };
}

/** Consulta el clima actual de una coordenada. fetchFn permite probarla sin red. */
export async function consultarClima(latitud, longitud, fetchFn = globalThis.fetch) {
  const parametros = new URLSearchParams({
    latitude: String(latitud),
    longitude: String(longitud),
    current: 'temperature_2m,weather_code,surface_pressure',
    timezone: 'auto',
  });
  const respuesta = await fetchFn(`${URL_CLIMA}?${parametros.toString()}`);
  if (!respuesta.ok) throw new Error(`El servicio de clima respondió con error ${respuesta.status}.`);
  return parseClima(await respuesta.json());
}

/** Ubicación del navegador: latitud, longitud y altitud (la altitud puede venir vacía). */
export function obtenerUbicacion(opciones = {}) {
  return new Promise((resolver, rechazar) => {
    if (!globalThis.navigator?.geolocation) {
      rechazar(new Error('Este navegador no permite leer la ubicación.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (posicion) => resolver({
        latitud: posicion.coords.latitude,
        longitud: posicion.coords.longitude,
        altitud: posicion.coords.altitude,
      }),
      (error) => rechazar(new Error(error.code === 1
        ? 'Permiso de ubicación denegado. Ajusta el valor a mano.'
        : 'No se pudo obtener la ubicación. Ajusta el valor a mano.')),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000, ...opciones },
    );
  });
}
