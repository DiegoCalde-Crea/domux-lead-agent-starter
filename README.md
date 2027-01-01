# DOMUX · Agente de atención y captación

Demo independiente para **Taller Nube**, un negocio ficticio. Incluye chat contextual con FAQ editable, memoria local voluntaria, captura y cualificación con consentimiento, derivación a una persona y un panel para cambiar estados y simular seguimiento.

![Conversación sobre un taller y solicitud ficticia en seguimiento](docs/demo.png)

## Prueba rápida

Abre una terminal en esta carpeta. Requiere Node.js **22.13 o posterior** y npm. El modo predeterminado funciona sin instalar dependencias, sin claves y sin acceso a Internet.

```sh
npm start
```

Abre [http://127.0.0.1:4173](http://127.0.0.1:4173).

1. Marca **Guardar conversación ficticia en este navegador**, pulsa **Precios** y pregunta «¿Y eso qué incluye?». Recarga para comprobar que se recupera el chat.
2. Escribe «Quiero reservar». Registra una solicitud con `Visitante demo` y `visitante@example.com`. Selecciona **Talleres** y **Este mes** y marca el consentimiento.
3. Cambia el estado a **En revisión** y pulsa **Simular seguimiento**. Abre **Actividad** para ver qué se registró.
4. Para probar el traspaso, escribe «Necesito ayuda del equipo», pulsa **Pedir derivación** y guarda otra solicitud con `contacto@example.com`. Observa la pausa del chat. Pulsa **Reanudar asistente** para devolverle el control.
5. Desmarca la opción de memoria para eliminar la copia persistente del chat. Usa **Borrar datos de la demo** para limpiar todas las solicitudes y la actividad del navegador.

## Construcción y personalización

La [guía de construcción](docs/construir.md) explica cómo recrear la base desde una carpeta vacía, cómo probar cada módulo y cómo adaptarlo a otro negocio. El flujo es **canal → clasificación y contexto → respuesta o formulario → almacenamiento local → panel y actividad**. El modelo opcional interviene solo al redactar una respuesta de FAQ.

El proyecto combina dos patrones. Un asistente de atención responde sobre un catálogo o servicio y da paso al seguimiento. Un asistente de captación comercial adapta la ficha a su objetivo y pausa la automatización al transferir el control. El CRM aporta la vista de estados y la trazabilidad. Aquí los tres se prueban con la oferta ficticia de Taller Nube.

- Edita [web/knowledge.mjs](web/knowledge.mjs) para cambiar el negocio, saludo, preguntas sugeridas y respuestas. Usa un identificador único por entrada y palabras clave individuales que aparezcan en las preguntas sugeridas. El avatar se deriva del nombre del negocio.
- Edita [web/domain.mjs](web/domain.mjs) para cambiar las reglas de clasificación, los plazos y los estados. Si cambias el estado de cierre, revisa también los contadores y el botón de seguimiento en [web/app.mjs](web/app.mjs).
- Edita [web/channel.mjs](web/channel.mjs) para cambiar el mensaje de bandeja de prueba y su etiqueta. Con el simulador habilitado, **Simular mensaje de bandeja** inyecta ese mensaje y conserva el origen al registrar la solicitud desde su respuesta.
- Copia `.env.example` a `.env` si necesitas cambiar el puerto o habilitar el adaptador. Reinicia el servidor al cambiar estas variables.

| Variable | Valor inicial | Uso |
| --- | --- | --- |
| `PORT` | `4173` | Puerto de la demo en `127.0.0.1`. |
| `MODEL_ENABLED` | `false` | Activa el adaptador al usar `true` y configurar un modelo. |
| `MODEL_PORT` | `11434` | Puerto del servicio de modelos en `127.0.0.1`. |
| `MODEL_NAME` | Vacío | Nombre de un modelo disponible en un servidor local compatible con `/v1/chat/completions`. |
| `CHANNEL_SIMULATOR_ENABLED` | `false` | Con `true`, muestra un botón para inyectar un mensaje ficticio desde otra bandeja. |

El adaptador opcional reformula una entrada de la base cuando la consulta coincide con una sola FAQ. El servicio recibe la respuesta ficticia configurada. Si falla o supera tres segundos, la demo usa la respuesta original.

## Privacidad y límites

- Usa un alias y un correo de prueba en `example.com`. La demo guarda la ficha (alias, correo, tema, plazo, origen, estado y consentimiento) en el almacenamiento del navegador, por origen. El contexto del último tema vive en la sesión. Con la memoria marcada, se guardan también hasta 40 mensajes de texto y el último tema tras recargar. Desmarcar elimina esa copia persistente. Usa solo contenido ficticio en el chat.
- El registro guarda las últimas 100 actividades con categoría, fecha y detalles como tema o estado. El botón de borrado limpia solicitudes, conversación guardada, pausa y actividad.
- La derivación crea una solicitud visible en el panel. La demo funciona sin WhatsApp, Meta, correo saliente ni contactos humanos reales.
- La clasificación usa palabras clave en español y puede equivocarse con preguntas ambiguas. El panel local carece de cuentas de operador y de sincronización entre dispositivos. Está pensado para una demostración local con datos ficticios.
- Licencia de redistribución pendiente de decisión.

## Pruebas y evidencia

```sh
npm run check
```

Este comando comprueba que hay cero dependencias npm directas y transitivas, aplica un escaneo heurístico de secretos y ejecuta las pruebas de dominio y del servidor. Con cambios preparados en Git, `npm run check:secrets -- --staged` revisa el contenido del índice. El escaneo informa rutas y tipos de coincidencia y complementa la revisión manual.

La prueba de navegador opcional usa Python y Playwright, separados de la demo. Con el servidor iniciado y Playwright configurado con Chromium, ejecuta `python scripts/browser-smoke.py`. En Windows, puedes usar Edge instalado configurando `DEMO_BROWSER_CHANNEL=msedge`. `DEMO_URL` permite probar otro puerto y `DEMO_SCREENSHOT=1` regenera la captura con datos ficticios. Para probar el simulador, inicia la demo con `CHANNEL_SIMULATOR_ENABLED=true` y ejecuta el guion con `DEMO_EXPECT_CHANNEL=1`. Mantén el modelo apagado para estos recorridos.

Validación de esta versión en Windows con Node.js 26.15 y Microsoft Edge. Pasaron 10 pruebas de Node y 2 recorridos de navegador, con el simulador de bandeja apagado y encendido. Se comprobó la presentación del asistente, respuesta contextual, memoria voluntaria, consentimiento obligatorio, correo ficticio, cualificación, derivación con pausa y reanudación, seguimiento, persistencia tras recarga, ancho móvil de 375 px y borrado. Todas las solicitudes de red de la página fueron al servidor local durante las pruebas. Las pruebas del adaptador usan una respuesta y un fallo simulados.

## Estado de fases

| Fase | Estado |
| --- | --- |
| 01 · Base funcional | Chat contextual, memoria voluntaria, cualificación con consentimiento, pausa por derivación, simulación de canal y seguimiento disponibles. |
| 01 · Validación | 10 pruebas de Node y 2 recorridos de navegador aprobados. |
| 02 · Preparación para portafolio | Pendiente de decidir la licencia y revisar el material de publicación. |

## English summary

DOMUX Lead Agent Starter is a standalone Spanish-language customer service and lead capture demo for a fictional workshop. Start it with `npm start` (Node.js 22.13+) and open `http://127.0.0.1:4173`. It includes contextual FAQ replies, opt-in chat memory, consent-based lead qualification, local status tracking, simulated follow-up and a human handoff that pauses the bot. Use a synthetic alias and an `example.com` address. The default demo uses no API keys. The optional local model and channel simulator are disabled by default. Run `npm run check` for automated checks or follow the Spanish construction guide to rebuild and adapt the project. Redistribution licensing is pending.
