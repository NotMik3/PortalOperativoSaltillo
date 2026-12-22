Portal de Operaciones | CEDIS Saltillo

Plataforma integral de gestión, seguimiento y control operativo.

El Portal de Operaciones del CEDIS Saltillo es una herramienta centralizada diseñada para facilitar la administración, supervisión y análisis de los principales indicadores de operación.

Integra en un solo entorno los módulos de Faltante Operativo, Tiendas, Producción, Plantillas, WOW y Productividad, permitiendo consultar, registrar, actualizar y compartir información entre los integrantes del equipo.

Su diseño está orientado a un entorno de trabajo controlado, donde todos los usuarios acceden a la misma información y pueden colaborar sin necesidad de iniciar sesión.

1. Sincronización y almacenamiento de información

El portal utiliza un esquema de almacenamiento híbrido que combina la persistencia local de cada dispositivo con la sincronización de información mediante un servidor compartido.

Esto permite mantener la continuidad operativa incluso cuando existen interrupciones de conectividad.

¿Cómo funciona?
Almacenamiento local: cada dispositivo conserva una copia de los datos para mantener la información disponible.
Sincronización automática: los cambios se envían al servidor aproximadamente 600 milisegundos después de una modificación.
Actualización compartida: los demás dispositivos reciben los cambios en un intervalo aproximado de 5 segundos, sin necesidad de recargar la página.
Funcionamiento sin conexión: si se pierde la conexión, el portal continúa operando localmente y envía los cambios pendientes cuando se restablece la comunicación.
Preferencias individuales: la configuración visual y las preferencias personales permanecen almacenadas en cada dispositivo.
Información compartida y preferencias personales

La configuración de sincronización se administra desde:

src/data/storageKeys.js

Cada elemento cuenta con una propiedad shared: true/false, que determina si su información debe sincronizarse entre dispositivos.

Las preferencias personales que no se comparten incluyen:

Modo claro u oscuro.
Paleta visual seleccionada.
Colores personalizados de cada tema.
Colores de fondo y preferencias visuales individuales.

Los íconos animados y efectos visuales del dashboard son una excepción: su configuración es compartida por todo el equipo.

Indicador de conexión

El encabezado del portal muestra en todo momento el estado de sincronización:

Estado	Significado
Local	El dispositivo trabaja sin conexión al servidor compartido.
Sincronizado	La información está conectada y sincronizada con la nube.
Guardando…	Se está enviando información al servidor.
Sin conexión	No se puede establecer comunicación con el servidor.
2. Personalización e identidad visual

El portal incorpora opciones de personalización para adaptar su apariencia a las preferencias del equipo, manteniendo una experiencia visual consistente.

Paletas y temas

Desde Configuración → Personalización → Paletas es posible modificar los colores de cada tema.

Cada tema permite configurar independientemente:

Color principal.
Color secundario.
Color oscuro.

También se incluye la opción Restablecer colores, que permite recuperar los valores originales.

El tema Blur cuenta con una configuración independiente de sus tres colores, sin afectar las demás paletas.

Alertas y efectos visuales

Los íconos animados del dashboard pueden activarse o desactivarse desde:

Configuración → Personalización → Alertas y efectos visuales.

Esta preferencia se comparte entre todos los dispositivos.

Las animaciones respetan la configuración del sistema operativo y se detienen automáticamente cuando está activada la preferencia de reducción de movimiento.

Logo e ícono de la pestaña

Los recursos gráficos del portal se encuentran en la carpeta public/.

Archivos principales:

favicon.ico
favicon-*.png
apple-touch-icon.png
icon-*.png

Cuando se modifica el logotipo, es necesario regenerar los archivos correspondientes y actualizar el parámetro de versión ?v= en los enlaces de index.html.

Esto evita que los navegadores continúen mostrando versiones anteriores debido a la memoria caché.

3. Implementación en la nube | Opción A
Vercel + Upstash Redis

Esta alternativa permite publicar el portal en internet y habilitar la sincronización compartida entre todos los dispositivos del equipo, sin administrar un servidor físico.

Configuración inicial

Paso 1. Publicar el repositorio

Subir el proyecto a GitHub.
Importar el repositorio desde Vercel.
Seleccionar Vite como framework.
Mantener la configuración de compilación predeterminada del proyecto.

Paso 2. Conectar la base de datos

Desde el panel de Vercel:

Entrar a Storage o Marketplace.
Crear una instancia de Upstash Redis.
Conectar la instancia al proyecto.

La integración configura automáticamente las variables de entorno:

KV_REST_API_URL
KV_REST_API_TOKEN

Paso 3. Desplegar nuevamente

Ejecutar un nuevo despliegue (Redeploy) para que la aplicación reconozca las variables de entorno.

Una vez completado, ingresar a la URL del portal y verificar que el indicador del encabezado muestre Sincronizado.

Paso 4. Compartir el acceso

Distribuir la URL entre los integrantes del equipo. También se puede generar un código QR para facilitar el acceso desde dispositivos móviles.

El primer dispositivo que abra la aplicación con información local podrá inicializar los datos compartidos en la nube; los demás dispositivos recibirán esa información mediante la sincronización.

Recomendaciones antes de una presentación

Antes de utilizar el portal en una reunión o sesión operativa:

Abrir la aplicación en al menos dos dispositivos.
Modificar un dato de prueba desde el primer dispositivo.
Verificar que el cambio aparezca automáticamente en el segundo.
Confirmar que ambos dispositivos indiquen una conexión sincronizada.

Consideración sobre el rendimiento: Upstash Redis tiene límites de consumo dependiendo del plan contratado. Debido a que cada dispositivo consulta los cambios periódicamente, se recomienda ajustar el intervalo de sincronización cuando exista una cantidad elevada de usuarios.

La variable VITE_SYNC_INTERVAL_MS permite modificar este comportamiento. Para grupos numerosos, puede considerarse un intervalo de entre 8,000 y 10,000 milisegundos.

Seguridad de acceso: esta implementación no incorpora autenticación de usuarios. Cualquier persona que tenga la URL podrá consultar y modificar la información compartida. Por ello, el enlace debe distribuirse exclusivamente entre los asistentes autorizados y mantenerse dentro del entorno controlado de trabajo.

4. Diagnóstico de conexión y sincronización

Si el indicador muestra Local o Sin nube, significa que el dispositivo no ha conseguido establecer comunicación con el servidor compartido.

Para identificar el problema, hacer clic en el indicador de conexión, que permite consultar /api/state, o abrir directamente:

https://TU-URL/api/state

La respuesta permitirá identificar el origen del problema.

Respuesta o comportamiento	Posible causa	Solución
{"versions":{...}}	La API responde correctamente.	Recargar el portal y verificar que aparezca Sincronizado.
{"error":"Faltan variables de entorno de Redis..."}	Redis no está conectado o faltan variables de entorno.	Conectar Upstash Redis desde Vercel Storage y ejecutar Redeploy.
Página de inicio de sesión de Vercel	Deployment Protection está bloqueando el acceso a la API.	Revisar Settings → Deployment Protection y configurar el acceso correspondiente.
Error 404	La carpeta api/ no está disponible en el despliegue.	Verificar que api/state.js esté incluido en GitHub y ejecutar Redeploy.
Sin respuesta al ejecutar npm run dev	El entorno de desarrollo no tiene una API activa.	Ejecutar npm run serve en una segunda terminal.
5. Implementación en infraestructura privada | Opción B
Servidor interno de la empresa

Como alternativa a los servicios en la nube, el portal puede ejecutarse directamente en un servidor privado de la empresa.

Esta implementación no requiere servicios externos ni autenticación integrada. Solamente necesita Node.js, utilizando una versión compatible con la indicada en la propiedad engines de package.json.

Instalación y ejecución
bash
npm install
npm run build
PORT=8080 DATA_FILE=/ruta/segura/state.json npm run serve


Una vez iniciado el servidor, el portal estará disponible para los equipos conectados a la red interna mediante:

http://IP-DEL-SERVIDOR:8080

Almacenamiento y respaldo

Los datos compartidos se almacenan en el archivo definido mediante DATA_FILE.

Es importante establecer una política de respaldos periódicos para proteger la información operativa y facilitar su recuperación ante cualquier eventualidad.

Migración a una base de datos empresarial

Si la infraestructura de la empresa requiere una solución más robusta, el sistema permite integrar otras tecnologías de almacenamiento, como:

PostgreSQL.
Microsoft SQL Server.
Otras bases de datos compatibles con la infraestructura corporativa.

Para ello, se puede desarrollar un nuevo adaptador (store) dentro de server/stores/, implementando las cuatro operaciones requeridas:

versions
get
set
del

La lógica principal de comunicación y sincronización permanece centralizada en server/core.js.

Ventaja principal: el frontend permanece exactamente igual. La única diferencia es el servicio que responde a las solicitudes de /api/state.

6. Entorno de desarrollo

Para trabajar en el proyecto localmente se requiere Node.js y npm.

Instalación de dependencias
bash
npm install

Ejecución en desarrollo

Se deben utilizar dos terminales:

Terminal 1 | Aplicación frontend

bash
npm run dev


Terminal 2 | API y sincronización

bash
npm run serve


La configuración de desarrollo permite redirigir automáticamente las solicitudes de /api hacia el servidor local.

Pruebas automáticas

Para ejecutar las pruebas de sincronización y funcionamiento de la API:

bash
npm test

7. Arquitectura y estructura del proyecto

El proyecto está organizado por responsabilidades para facilitar su mantenimiento, ampliación y evolución.

text
api/
  state.js                 API serverless para Vercel

server/
  core.js                  Lógica central de estado
  stores/                  Adaptadores de almacenamiento
  server.js                Servidor privado Node.js

src/
  App.jsx                  Estructura general de la aplicación
  components/              Módulos y pestañas del portal
  data/
    syncStore              Motor de sincronización
    useSyncedState         Estado sincronizado
    useAppData             Administración de datos
    storageKeys            Configuración de almacenamiento
  config/
    defaults.js            Valores predeterminados y catálogos
  utils/                   Procesamiento de Excel y cálculos

tests/                     Pruebas automáticas
public/                    Recursos gráficos e identidad visual

Organización funcional

Los módulos del portal se cargan bajo demanda (lazy loading), lo que permite distribuir la carga de la aplicación y mejorar la experiencia de navegación.

Entre sus componentes principales se encuentran:

DashboardTab
StoresTab
PlantillasTab
Módulos de producción, WOW y productividad.

Esta estructura permite incorporar nuevas funcionalidades sin comprometer la organización general del sistema.

8. Faltante operativo por turno

El módulo de Faltante Operativo cuenta con un mecanismo de análisis histórico que permite identificar las líneas eliminadas por turno y calcular el acumulado general de operación.

Procesamiento de archivos Excel

Cuando se carga un archivo Excel que contiene registros de diferentes turnos, el sistema identifica el turno correspondiente a cada registro utilizando su hora de operación.

El desglose se conserva dentro del historial de cargas, permitiendo consultar posteriormente la información de cada turno.

Cálculo del faltante

El dashboard obtiene los resultados exclusivamente del historial compartido, evitando que cada dispositivo realice cálculos independientes con información distinta.

El sistema determina:

Líneas eliminadas del primer turno.
Líneas eliminadas del segundo turno.
Líneas eliminadas del tercer turno.
Acumulado general, correspondiente a la suma de los tres turnos.

Para cada turno se utiliza la carga histórica más reciente que contiene información correspondiente a ese periodo.

Compatibilidad con cargas anteriores

Los archivos cargados con versiones anteriores del portal no cuentan con el desglose histórico por turno.

En estos casos, la información se atribuye a un solo turno hasta que el archivo correspondiente vuelva a cargarse utilizando la versión actual.

Esto permite mantener la compatibilidad con el historial existente y actualizar progresivamente la información conforme se realizan nuevas cargas.

9. Consideraciones y limitaciones conocidas

El portal está diseñado para facilitar el trabajo colaborativo, aunque existen algunas consideraciones técnicas que deben tenerse presentes.

Edición simultánea

Cuando dos usuarios modifican simultáneamente el mismo bloque de información, prevalece el último cambio guardado.

Por ejemplo, esto puede suceder al editar los comentarios de un mismo registro histórico.

Para operaciones con un volumen elevado de usuarios o ediciones simultáneas, se recomienda evolucionar hacia un modelo de almacenamiento por registro, utilizando una base de datos que permita un mayor control de concurrencia.

Actualización de archivos Excel

Las funciones que permiten vincular archivos directamente desde el disco del equipo, como la opción Actualizar, dependen de las capacidades del navegador.

Su funcionamiento está orientado principalmente a Chrome y Microsoft Edge en equipos de escritorio.

En dispositivos móviles es posible consultar la información previamente cargada y sincronizada, pero no se dispone de la misma funcionalidad para actualizar archivos directamente desde el disco.

Dependencia de la conectividad

La sincronización compartida requiere comunicación con el servidor. Cuando no existe conexión, cada dispositivo continúa trabajando con su almacenamiento local hasta que se restablece la comunicación.

Por ello, para sesiones de trabajo colaborativo es recomendable verificar previamente el estado de conexión de todos los dispositivos.

10. Objetivo y evolución del portal

El Portal de Operaciones del CEDIS Saltillo busca consolidar en una sola plataforma las herramientas de seguimiento y control que requiere el equipo operativo.

Su arquitectura permite mantener una solución flexible, escalable y adaptable a las necesidades de la operación, con posibilidades de evolución hacia una infraestructura empresarial más robusta.

Principales beneficios:

Información operativa centralizada.
Consulta y edición compartida entre dispositivos.
Sincronización automática sin recargar la aplicación.
Continuidad de trabajo ante interrupciones de conexión.
Indicadores y cálculos basados en información histórica.
Personalización de la interfaz.
Arquitectura modular para incorporar nuevas funcionalidades.
Posibilidad de migrar de servicios en la nube a infraestructura privada.

El objetivo es contar con una plataforma única, accesible y confiable que facilite la toma de decisiones, mejore la visibilidad de la operación y fortalezca el control diario del CEDIS Saltillo.