import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { knowledge } from './web/knowledge.mjs';

const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ['/app.mjs', ['app.mjs', 'text/javascript']],
  ['/domain.mjs', ['domain.mjs', 'text/javascript']],
  ['/knowledge.mjs', ['knowledge.mjs', 'text/javascript']],
  ['/channel.mjs', ['channel.mjs', 'text/javascript']]
]);

function json(response, status, payload) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(payload));
}

async function formatAnswer(answer, model, port, fetcher) {
  const result = await fetcher('http://127.0.0.1:' + port + '/v1/chat/completions', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(3000),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: false,
      temperature: 0,
      max_tokens: 200,
      messages: [
        { role: 'system', content: 'Resume en español esta respuesta de un negocio ficticio. Conserva hechos, cifras y condiciones. Devuelve solo el texto.' },
        { role: 'user', content: answer }
      ]
    })
  });
  if (!result.ok) throw new Error('Model request failed');
  const data = await result.json();
  const message = data.choices?.[0]?.message?.content;
  return typeof message === 'string' && message.trim() && message.length <= 800 ? message.trim() : answer;
}

export function createApp(env = process.env, fetcher = fetch) {
  const model = env.MODEL_NAME?.trim();
  const modelPort = Number(env.MODEL_PORT ?? 11434);
  const enabled = env.MODEL_ENABLED === 'true' && Boolean(model)
    && Number.isInteger(modelPort) && modelPort > 0 && modelPort <= 65535;

  return createServer(async (request, response) => {
    response.setHeader('cache-control', 'no-store');
    response.setHeader('x-content-type-options', 'nosniff');
    response.setHeader('content-security-policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    const host = request.headers.host;
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host ?? '')) {
      return json(response, 403, { error: 'Local host required' });
    }
    const path = request.url.split('?')[0];
    if (request.method === 'GET' && path === '/api/config') {
      return json(response, 200, { modelEnabled: enabled, channelSimulatorEnabled: env.CHANNEL_SIMULATOR_ENABLED === 'true' });
    }
    if (request.method === 'POST' && path === '/api/answer') {
      if (!enabled) return json(response, 404, { error: 'Model disabled' });
      if (request.headers.origin !== 'http://' + host || request.headers['content-type'] !== 'application/json') {
        return json(response, 403, { error: 'Same-origin JSON required' });
      }
      let body = '';
      try {
        for await (const chunk of request) {
          body += chunk;
          if (body.length > 1024) {
            json(response, 413, { error: 'Request too large' });
            return;
          }
        }
        body = JSON.parse(body);
      } catch {
        return json(response, 400, { error: 'Invalid JSON' });
      }
      const entry = knowledge.entries.find(item => item.id === body?.id);
      if (!entry) return json(response, 400, { error: 'Unknown knowledge entry' });
      try {
        return json(response, 200, { answer: await formatAnswer(entry.answer, model, modelPort, fetcher) });
      } catch {
        return json(response, 200, { answer: entry.answer });
      }
    }
    const file = request.method === 'GET' && files.get(path);
    if (!file) return json(response, 404, { error: 'Not found' });
    try {
      const body = await readFile(new URL('./web/' + file[0], import.meta.url));
      response.writeHead(200, { 'content-type': file[1] + '; charset=utf-8' });
      response.end(body);
    } catch {
      return json(response, 500, { error: 'Unable to read file' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 4173);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT inválido');
  createApp().listen(port, '127.0.0.1', () => console.log('Demo en http://127.0.0.1:' + port));
}
