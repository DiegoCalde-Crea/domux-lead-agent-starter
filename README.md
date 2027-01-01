# DOMUX · Agente de atención y captación

Demo independiente para **Taller Nube**, un negocio ficticio. El chat clasifica consultas, responde con una base editable y abre un formulario de contacto o de derivación humana. El panel muestra las solicitudes, sus estados y la actividad de este navegador.

![Chat y panel con dos solicitudes ficticias](docs/demo.png)

## Instalación y demo

Requiere Node.js **22.13 o posterior** y npm. El modo predeterminado funciona sin instalar dependencias, sin claves y sin acceso a Internet.

```sh
npm start
```

Abre [http://127.0.0.1:4173](http://127.0.0.1:4173).

1. Pulsa **Precios** para ver una respuesta de la base.
2. Escribe «Quiero reservar». Registra la solicitud con el alias `Visitante demo` y el correo `visitante@example.com`. Marca el consentimiento.
3. Escribe «Quiero hablar con una persona» y pulsa **Pedir derivación**. Guarda otra solicitud con el correo ficticio `contacto@example.com`.
4. Cambia un estado en el panel y abre **Actividad**. Recarga para verificar que las solicitudes, estados y actividad se conservan.
5. Usa **Borrar datos de la demo** para limpiar los registros.

## Configuración y personalización

- Edita [web/knowledge.mjs](web/knowledge.mjs) para cambiar el negocio, saludo, preguntas sugeridas y respuestas. Usa un identificador único por entrada y palabras clave individuales que aparezcan en las preguntas sugeridas. El avatar se deriva del nombre del negocio.
- Edita [web/domain.mjs](web/domain.mjs) para cambiar las reglas de clasificación y captura. Si cambias los estados, revisa también los contadores en [web/app.mjs](web/app.mjs).
- Copia `.env.example` a `.env` si necesitas cambiar el puerto o habilitar el adaptador. Reinicia el servidor al cambiar estas variables.

| Variable | Valor inicial | Uso |
| --- | --- | --- |
| `PORT` | `4173` | Puerto de la demo en `127.0.0.1`. |
| `MODEL_ENABLED` | `false` | Activa el adaptador al usar `true` y configurar un modelo. |
| `MODEL_PORT` | `11434` | Puerto del servicio de modelos en `127.0.0.1`. |
| `MODEL_NAME` | Vacío | Nombre de un modelo disponible en un servidor local compatible con `/v1/chat/completions`. |

El adaptador opcional reformula una entrada de la base cuando la consulta coincide con una sola FAQ. El servicio recibe la respuesta ficticia configurada. Si falla o supera tres segundos, la demo usa la respuesta original.

## Privacidad y límites

- Usa un alias y un correo de prueba en `example.com`. La demo guarda el alias, correo, tipo, estado y fecha y versión del consentimiento en el almacenamiento del navegador, por origen. El texto de la conversación se conserva solo en pantalla hasta que se recarga.
- El registro guarda las últimas 100 actividades con categoría, fecha y detalles como tema o estado. El botón de borrado limpia solicitudes y actividad del navegador.
- La derivación crea una solicitud visible en el panel. La demo funciona sin WhatsApp, Meta, correo saliente ni contactos humanos reales.
- La clasificación usa palabras clave en español y puede equivocarse con preguntas ambiguas. El panel local carece de cuentas de operador y de sincronización entre dispositivos. Está pensado para una demostración local con datos ficticios.
- Licencia pendiente de decisión antes de una eventual publicación. El proyecto aún no concede una licencia de redistribución.

## Pruebas y evidencia

```sh
npm run check
```

Este comando comprueba que hay cero dependencias npm directas y transitivas, aplica un escaneo heurístico de secretos y ejecuta las pruebas de dominio y del servidor. Con cambios preparados en Git, `npm run check:secrets -- --staged` revisa el contenido del índice. El escaneo informa rutas y tipos de coincidencia y complementa la revisión manual.

La prueba de navegador opcional usa Python y Playwright, separados de la demo. Con el servidor iniciado y Playwright configurado con Chromium, ejecuta `python scripts/browser-smoke.py`. En Windows, puedes usar Edge instalado configurando `DEMO_BROWSER_CHANNEL=msedge`. `DEMO_URL` permite probar otro puerto y `DEMO_SCREENSHOT=1` regenera la captura con los datos ficticios del guion.

Validación de esta versión en Windows con Node.js 26.15 y Microsoft Edge. Pasaron las 7 pruebas de Node y el recorrido de navegador. El recorrido verificó la respuesta de la base, el consentimiento obligatorio, el rechazo de un dominio distinto de `example.com`, la captura, la derivación, la actividad, la persistencia tras recarga, el ancho móvil de 375 px y el borrado. También comprobó que las solicitudes de red de la página se limitaron al servidor local con el adaptador apagado. El adaptador se probó con una respuesta simulada y un fallo simulado del modelo.

## Estado de fases

| Fase | Estado |
| --- | --- |
| 01 · Base funcional | Chat, clasificación, consentimiento, seguimiento y derivación local implementados. |
| 01 · Validación | 7 pruebas automatizadas y recorrido de navegador aprobados. |
| 02 · Preparación para portafolio | Pendiente de decidir la licencia y revisar el material de publicación. |

## English summary

DOMUX Lead Agent Starter is a standalone Spanish-language customer service and lead capture demo for a fictional workshop. Start it with `npm start` (Node.js 22.13+) and open `http://127.0.0.1:4173`. It uses editable FAQ rules, consent-based capture, local status tracking, an activity log and simulated human handoff. Use a synthetic alias and an `example.com` address. The browser stores records locally and offers a reset. The default demo uses no API keys. An optional loopback-only model can rephrase configured FAQ answers. Run `npm run check` for automated checks. Redistribution licensing is pending.
