import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capture, classify, emptyState, recordInteraction, updateStatus } from '../web/domain.mjs';

const date = '2026-01-01T12:00:00Z';
const values = { alias: ' Visitante demo ', email: ' Demo@EXAMPLE.COM ', consent: true, kind: 'lead' };

test('clasifica preguntas con tildes y combina respuestas de la base', () => {
  const match = classify('¿Precios y horarios del sábado?');
  assert.equal(match.kind, 'faq');
  assert.deepEqual(match.entries.map(entry => entry.id), ['precios', 'horarios']);
  assert.equal(classify('¿Están en Marte?').kind, 'unknown');
});

test('prioriza la derivación humana y reconoce el interés de reserva', () => {
  assert.equal(classify('Un asesor para reservar').kind, 'handoff');
  assert.equal(classify('Quiero cotización de precios').kind, 'lead');
  assert.equal(classify('¿Qué precios tienen?').kind, 'faq');
});

test('exige consentimiento y un correo ficticio antes de registrar', () => {
  const state = emptyState();
  assert.throws(() => capture(state, { ...values, consent: false }, '1', date), /consentimiento/);
  assert.throws(() => capture(state, { ...values, email: 'demo@example.org' }, '1', date), /correo ficticio/);
  assert.throws(() => capture(state, { ...values, alias: ' ' }, '1', date), /alias/);
  assert.deepEqual(state, emptyState());
});

test('crea una derivación con consentimiento fechado y registra cambios de estado', () => {
  const state = capture(emptyState(), { ...values, kind: 'handoff' }, '1', date);
  assert.deepEqual(state.leads[0], {
    id: '1', alias: 'Visitante demo', email: 'demo@example.com', kind: 'handoff', status: 'Nuevo',
    createdAt: date, consentAt: date, consentVersion: 1
  });
  const updated = updateStatus(state, '1', 'En revisión', date);
  assert.equal(updated.leads[0].status, 'En revisión');
  assert.equal(state.leads[0].status, 'Nuevo');
  assert.deepEqual(updated.events.map(event => event.kind), ['status', 'captured']);
  assert.equal(updateStatus(updated, '1', 'En revisión', date), updated);
  assert.throws(() => updateStatus(updated, '1', 'Obsoleto', date), /Estado/);
});

test('limita el registro de actividad y omite mensajes de usuario', () => {
  let state = emptyState();
  for (let index = 0; index < 101; index++) {
    state = recordInteraction(state, classify('Nota sintética privada ' + index), date);
  }
  assert.equal(state.events.length, 100);
  assert.deepEqual(state.events[0], { kind: 'unknown', detail: '', date });
});
