import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capture, classify, emptyState, recordInteraction, resumeAssistant, simulateFollowup, updateStatus } from '../web/domain.mjs';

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
  assert.equal(classify('Necesito ayuda del equipo').kind, 'handoff');
  assert.equal(classify('Quiero cotización de precios').kind, 'lead');
  assert.equal(classify('¿Qué precios tienen?').kind, 'faq');
});

test('se presenta como asistente cuando le preguntan su identidad', () => {
  assert.match(classify('¿Con quién hablo?').answer, /Soy el asistente virtual de Taller Nube/);
  assert.equal(classify('¿Eres una persona?').kind, 'identity');
  assert.equal(classify('¿Eres una IA?').kind, 'identity');
});

test('exige consentimiento y un correo ficticio antes de registrar', () => {
  const state = emptyState();
  assert.throws(() => capture(state, { ...values, consent: false }, '1', date), /consentimiento/);
  assert.throws(() => capture(state, { ...values, email: 'demo@example.org' }, '1', date), /correo ficticio/);
  assert.throws(() => capture(state, { ...values, alias: ' ' }, '1', date), /alias/);
  assert.throws(() => capture(state, { ...values, topic: 'inventado' }, '1', date), /Tema/);
  assert.deepEqual(state, emptyState());
});

test('crea una derivación con consentimiento fechado y registra cambios de estado', () => {
  const state = capture(emptyState(), {
    ...values, kind: 'handoff', topic: 'talleres', timeframe: 'Este mes', source: 'simulated'
  }, '1', date);
  assert.deepEqual(state.leads[0], {
    id: '1', alias: 'Visitante demo', email: 'demo@example.com', kind: 'handoff', status: 'Nuevo',
    createdAt: date, consentAt: date, consentVersion: 2, topic: 'talleres', timeframe: 'Este mes', source: 'simulated'
  });
  assert.equal(state.paused, true);
  assert.equal(resumeAssistant(state, date).paused, false);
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
  assert.deepEqual(state.events[0], { kind: 'unknown', detail: 'Chat web', date });
});

test('usa el tema previo para una pregunta contextual sin cambiar las prioridades', () => {
  assert.equal(classify('¿Y eso qué incluye?').kind, 'unknown');
  assert.deepEqual(classify('¿Y eso qué incluye?', ['precios']).entries.map(entry => entry.id), ['precios']);
  assert.equal(classify('Quiero un asesor para eso', ['precios']).kind, 'handoff');
  assert.equal(classify('Hola').kind, 'greeting');
});

test('registra un solo seguimiento simulado para una solicitud abierta', () => {
  const state = capture(emptyState(), values, '1', date);
  const tracked = simulateFollowup(state, '1', date);
  assert.equal(tracked.leads[0].lastFollowup, date);
  assert.equal(tracked.events[0].kind, 'followup');
  assert.equal(simulateFollowup(tracked, '1', date), tracked);
  const closed = updateStatus(state, '1', 'Cerrado', date);
  assert.equal(simulateFollowup(closed, '1', date), closed);
});
