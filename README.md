# Portal Operaciones · CEDIS Saltillo

Dashboard operativo (faltante, tiendas, producción, plantillas, WOW, productividad). Sin inicio de sesión:
pensado para un entorno controlado donde todo el equipo ve y edita lo mismo.

## Cómo funciona el guardado

- Cada dispositivo guarda una copia local (como antes) **y**, si hay servidor, sincroniza los datos compartidos.
- Cualquier cambio se envía en ~0.6 s y los demás dispositivos lo reciben en unos 5 s, sin recargar.
- Si se cae la conexión, la app sigue funcionando y envía los cambios al reconectar.
- Preferencias personales (modo oscuro, paleta, **colores elegidos para cada tema**, colores de fondo) **no** se comparten.
  Qué se comparte y qué no se decide en `src/data/storageKeys.js` (`shared: true/false`).
- Indicador en el encabezado: **Local** (sin servidor) · **Sincronizado** · **Guardando…** · **Sin conexión**.

## Personalización

- **Configuración → Personalización → Paletas:** cada tema permite elegir sus colores (Principal, Secundario, Oscuro) y
  "Restablecer colores". El tema Blur tiene sus 3 colores propios.
- **Íconos animados del dashboard:** se activan o desactivan en Configuración → Personalización → *Alertas y efectos visuales*
  (es una preferencia compartida; se detienen solos si el sistema pide reducir movimiento).
- **Logo de la pestaña:** archivos en `public/` (`favicon.ico`, `favicon-*.png`, `apple-touch-icon.png`, `icon-*.png`).
  Si cambias el logo, regénéralos y sube el número `?v=` de los enlaces en `index.html` (los navegadores guardan el favicon en caché).

## Opción A · Demo en la nube (Vercel + Upstash Redis)

1. Sube el repo a GitHub e impórtalo en Vercel (Framework: Vite; no hay que cambiar nada más).
2. En Vercel: **Storage → Create / Marketplace → Upstash Redis** y conéctalo al proyecto.
   Esto crea solas las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN`.
3. **Redeploy**. Abre la URL: el encabezado debe decir **Sincronizado**.
4. Comparte la URL (o un QR) con los asistentes. El primer dispositivo que abra la app con datos
   guardados los sube a la nube; los demás los reciben.

> Antes de la presentación: abre la URL en dos dispositivos y cambia algo para comprobar que viaja.
> Ojo con los límites del plan gratuito de Upstash (comandos por día/mes): cada dispositivo consulta
> cambios cada 5 s (ajustable con `VITE_SYNC_INTERVAL_MS`). Con muchos asistentes conviene subirlo a 8000–10000.
> Cualquiera con el enlace puede ver y editar: no compartas la URL fuera de la sala.

## Si el indicador dice "Local" o "Sin nube"

Significa que ese dispositivo nunca logró hablar con el servidor compartido. Haz clic en el indicador (abre `/api/state`)
o entra a `https://TU-URL/api/state` y mira qué responde:

| Qué ves | Causa | Solución |
|---|---|---|
| `{"versions":{...}}` | La API funciona | Recarga la app; debe decir **Sincronizado** |
| `{"error":"Faltan variables de entorno de Redis..."}` | No está conectada la base de datos | Vercel → Storage → Upstash Redis → conectar al proyecto → **Redeploy** |
| Página de inicio de sesión de Vercel | **Deployment Protection** bloquea la API | Vercel → Settings → Deployment Protection → desactivarla (o usar el dominio de producción) |
| 404 | La carpeta `api/` no se desplegó | Verifica que `api/state.js` esté en GitHub y haz Redeploy |
| (sin respuesta) en `npm run dev` | En desarrollo no hay API | Corre `npm run serve` en otra terminal |

## Opción B · Servidor privado de la empresa (migración futura)

No requiere login ni servicios externos; sólo Node (la misma versión que usa Vercel, ver "engines" en package.json):

```bash
npm install
npm run build
PORT=8080 DATA_FILE=/ruta/segura/state.json npm run serve
```

Abre `http://IP-DEL-SERVIDOR:8080` desde cualquier equipo de la red. Los datos viven en `DATA_FILE`
(haz respaldo de ese archivo). El frontend es **el mismo**: sólo cambia quién responde en `/api/state`.
Si la empresa prefiere una base de datos (PostgreSQL, SQL Server…), basta con escribir otro "store"
en `server/stores/` con 4 funciones (`versions`, `get`, `set`, `del`); ver `server/core.js`.

## Desarrollo

```bash
npm install
npm run dev                  # app en modo desarrollo (local)
npm run serve                # (otra terminal) API en :8080; /api se redirige solo
npm test                     # pruebas de sincronización y de la API
```

## Estructura

```
api/state.js              función serverless (Vercel)
server/                   API de estado: core.js, stores/ (archivo, Redis), server.js (servidor privado)
src/App.jsx               estructura general, barra lateral y carga de archivos
src/components/           pestañas (DashboardTab, StoresTab, PlantillasTab, ...) cargadas bajo demanda
src/data/                 almacenamiento y sincronización (syncStore, useSyncedState, useAppData, storageKeys)
src/config/defaults.js    valores por defecto y catálogos
src/utils/                procesamiento de Excel y cálculos
tests/                    pruebas automáticas
```

## Faltante operativo por turno

Al cargar un archivo de Excel con registros de varios turnos, se guarda en el historial el desglose por turno
(según la hora de cada registro). El dashboard calcula las líneas eliminadas de cada turno y el acumulado
(suma de los 3 turnos) **solo con el historial**, por lo que todos los dispositivos muestran lo mismo.
Por cada turno se usa la carga más reciente que lo cubre. Los archivos cargados con versiones anteriores no
tienen desglose: se atribuyen a un solo turno hasta que se vuelvan a cargar.

## Limitaciones conocidas

- Si dos personas editan **el mismo bloque de datos** al mismo tiempo (por ejemplo, comentarios del
  histórico), gana el último en guardar. Para uso intensivo conviene guardar por registro en una base de datos.
- Las funciones que enlazan archivos Excel del disco ("Actualizar") dependen del navegador del equipo
  (Chrome/Edge de escritorio); en celulares sólo se consulta lo ya cargado.
