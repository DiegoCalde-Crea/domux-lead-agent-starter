import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../server.mjs';

async function start(t, env, fetcher) {
  const server = createApp(env, fetcher).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  return {
    get: path => fetch(origin + path),
    post: (body, source = origin) => fetch(origin + '/api/answer', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: source },
      body: JSON.stringify(body)
    })
  };
}

test('sirve el HTML y sus módulos con el modelo apagado', async t => {
  const { get, post } = await start(t, {});
  const page = await get('/');
  assert.match(await page.text(), /Panel de seguimiento/);
  assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
  for (const path of ['/style.css', '/app.mjs', '/domain.mjs', '/knowledge.mjs', '/channel.mjs']) assert.equal((await get(path)).status, 200);
  assert.deepEqual(await (await get('/api/config')).json(), { modelEnabled: false, channelSimulatorEnabled: false });
  assert.equal((await post({ id: 'precios' })).status, 404);
  assert.equal((await get('/.env')).status, 404);
});

test('el adaptador local recibe solo la FAQ configurada y revierte si falla', async t => {
  let calls = 0;
  const fetcher = async (url, options) => {
    calls++;
    assert.equal(url, 'http://127.0.0.1:11434/v1/chat/completions');
    const body = JSON.parse(options.body);
    assert.equal(body.model, 'fixture');
    assert.match(body.messages[1].content, /25 créditos ficticios/);
    assert.doesNotMatch(options.body, /No compartir/);
    if (calls === 2) throw new Error('Model unavailable');
    return Response.json({ choices: [{ message: { content: 'Respuesta formateada.' } }] });
  };
  const { get, post } = await start(t, { MODEL_ENABLED: 'true', MODEL_NAME: 'fixture', CHANNEL_SIMULATOR_ENABLED: 'true' }, fetcher);
  assert.deepEqual(await (await get('/api/config')).json(), { modelEnabled: true, channelSimulatorEnabled: true });
  assert.equal((await post({ id: 'precios' }, 'http://outside.example')).status, 403);
  assert.equal((await post({ id: 'ausente' })).status, 400);
  assert.equal((await post({ id: 'a'.repeat(1025) })).status, 413);
  assert.deepEqual(await (await post({ id: 'precios', message: 'No compartir' })).json(), { answer: 'Respuesta formateada.' });
  assert.match((await (await post({ id: 'precios' })).json()).answer, /25 créditos ficticios/);
  assert.equal(calls, 2);
});
