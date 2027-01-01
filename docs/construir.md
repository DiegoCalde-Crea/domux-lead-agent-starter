# Cómo construir y adaptar la demo

## 1. Levanta la base web

1. Crea una carpeta de proyecto vacía con `web/`, `test/`, `scripts/` y `docs/`. Crea un `package.json` de tipo `module` usando el [manifiesto](../package.json) como referencia. El comando `npm start` ejecuta el servidor con Node.js 22.13 o posterior. Los scripts usan módulos nativos.
2. Crea [`server.mjs`](../server.mjs) con `node:http`. Escucha en `127.0.0.1`, define qué archivos web pueden servirse y reserva `GET /api/config` para publicar las opciones de demo. Sirve primero [`web/index.html`](../web/index.html) y [`web/style.css`](../web/style.css). Añade el chat, el formulario y el panel con controles etiquetados.
3. Carga [`web/app.mjs`](../web/app.mjs) como módulo desde el HTML. Añade `.env.example` para documentar opciones y copia el [`.gitignore`](../.gitignore) para excluir archivos locales. Arranca el servidor y comprueba que ves el saludo de Taller Nube.

## 2. Implementa el conocimiento y la conversación

En [`web/knowledge.mjs`](../web/knowledge.mjs), define el negocio y una lista de entradas con `id`, `label`, `question`, `terms` y `answer`. Esta entrada sintética ilustra cómo añadir una pregunta.

```js
{
  id: 'materiales',
  label: 'Materiales',
  question: '¿Qué materiales necesito?',
  terms: ['materiales', 'herramientas'],
  answer: 'La demo incluye arcilla y herramientas para cada participante.'
}
```

Añádela al final de `entries` y recarga. Prueba tanto el botón **Materiales** como la misma consulta escrita a mano. Observa el tema en **Actividad**.

En [`web/domain.mjs`](../web/domain.mjs), convierte cada mensaje en una categoría. La derivación tiene prioridad sobre el interés de contacto. Después se prueban saludos cortos y coincidencias de FAQ. La normalización ignora mayúsculas y tildes. Añade un término a la entrada si debería activar esa FAQ. Añádelo a la regla de interés o de derivación si debería abrir un formulario. Prueba «Quiero reservar» y «Quiero un asesor para reservar» para comprobar dicha prioridad.

El navegador mantiene los temas de la última FAQ y los usa en frases como «¿Y eso qué incluye?». `classify` recibe esos identificadores como contexto. Define `followup` en una entrada para dar más detalle cuando el visitante retome el tema. `app.mjs` guarda hasta 40 entradas en la memoria del navegador cuando el visitante marca su opción. La prueba rápida muestra cómo activar, recargar y borrar la memoria persistente.

Para adaptar la demo a otro negocio, sustituye `business`, `greeting` y las entradas por material propio. Cambia los términos de intención y los plazos de interés para que encajen con su oferta. Escribe al menos una pregunta natural por intención y añade una comprobación de las palabras que se puedan confundir.

## 3. Captura y cualifica solicitudes

En `index.html`, crea el formulario con alias, correo, tema, plazo y consentimiento. En `domain.mjs`, `capture` valida el contacto y los campos de cualificación, crea el registro inicial y fecha el consentimiento. `app.mjs` entrega los valores, añade un identificador local y persiste el estado en `localStorage`. Agrupa actualización de ficha y evento en una escritura.

Para cambiar la cualificación, edita las opciones de tema en la base de conocimiento y los plazos en `timeframes`. Si añades un campo, recórrelo en el HTML, la lectura de `FormData`, la validación, el registro y la fila del panel. Actualiza el texto y la versión del consentimiento si cambias qué se almacena. Prueba guardar con y sin la casilla, con `visitante@example.com` y con un dominio de prueba distinto.

## 4. Implementa la operación del panel

| Módulo | Cómo construirlo | Cómo usarlo |
| --- | --- | --- |
| Solicitudes | Renderiza las fichas de `state.leads` y conecta el selector con `updateStatus`. | Cambia una ficha a **En revisión** y luego a **Cerrado**. Comprueba el contador de abiertas. |
| Derivación | Reutiliza el formulario con tipo `handoff`. Al guardarlo, fija la pausa local. El botón de reanudación cambia ese estado y añade una actividad. | Escribe «Necesito ayuda del equipo», guarda la derivación y recarga. Prueba **Reanudar asistente**. |
| Seguimiento | En una ficha abierta, conecta el botón con `simulateFollowup`. Guarda la fecha y un evento local. | Pulsa **Simular seguimiento** y comprueba la entrada en **Actividad**. |
| Registro y borrado | Añade eventos desde las operaciones de dominio, limita el registro a 100 entradas y da un control para quitar la clave de almacenamiento de la demo. | Revisa **Actividad** y usa **Borrar datos de la demo** para restaurar el saludo y dejar el panel vacío. |

La pausa y la ficha de derivación son locales. El registro de seguimiento representa un recordatorio efectuado en la simulación.

## 5. Prueba adaptadores opcionales

**Modelo local.** Copia `.env.example` a `.env`. Si ya tienes un servidor de modelos local con un modelo cargado, configura `MODEL_ENABLED=true`, `MODEL_NAME=modelo-demo` (sustituye el ejemplo por su nombre instalado) y `MODEL_PORT` con el puerto correspondiente. Inicia la demo y pulsa **Precios**. En `server.mjs`, el adaptador recibe un identificador de FAQ, selecciona la respuesta configurada y solicita una reformulación a una API compatible con `/v1/chat/completions` en loopback. Desactiva el servicio para probar la respuesta de reserva.

**Bandeja simulada.** Configura `CHANNEL_SIMULATOR_ENABLED=true` y reinicia. Pulsa **Simular mensaje de bandeja**, abre el formulario de la respuesta y guarda una ficha. Cambia `sample` en [`web/channel.mjs`](../web/channel.mjs) para ensayar otra intención. La ficha y la actividad conservan la etiqueta de origen.

**Proveedor o canal autorizado, diseño para una extensión.** Define variables de ejemplo como `CHANNEL_ENABLED=false`, `CHANNEL_PROVIDER=` y `CHANNEL_WEBHOOK_SECRET=` únicamente en documentación o en un archivo de ejemplo. En una implementación autorizada, el servidor verificaría la autenticidad del evento con el SDK del proveedor, usaría un identificador externo para evitar duplicados y traduciría el mensaje a texto y canal. Mantén el bot en pausa durante la intervención humana y registra el consentimiento antes de almacenar datos de contacto. De forma análoga, un proveedor de IA recibiría solo los datos necesarios desde el servidor. Protege rutas de operador y configura retención y borrado antes de usar datos reales. Prueba primero con un adaptador falso y sin capacidad de envío. La demo incluye el simulador de entrada y el adaptador de modelo local descritos arriba.

## 6. Ejecuta las comprobaciones

Ejecuta `npm run check` después de editar reglas, datos o servidor. Las pruebas viven en [`test/domain.test.mjs`](../test/domain.test.mjs) y [`test/server.test.mjs`](../test/server.test.mjs). Añade un caso junto a la regla que cambies y verifica la guía rápida en el navegador.

Para repetir la prueba de navegador en una máquina con Python, instala Playwright para Python y su navegador Chromium de pruebas (`python -m pip install playwright` y `python -m playwright install chromium`). Inicia la demo en otra terminal y ejecuta `python scripts/browser-smoke.py`. Puedes usar Edge ya instalado siguiendo las variables del [README](../README.md#pruebas-y-evidencia). El guion crea un perfil de navegador aislado y usa datos ficticios.
