import { knowledge } from './knowledge.mjs';
import { channels } from './channel.mjs';

export const statuses = ['Nuevo', 'En revisión', 'Cerrado'];
export const timeframes = ['Por definir', 'Esta semana', 'Este mes'];
export const kinds = {
  greeting: 'Saludo',
  faq: 'Consulta resuelta',
  lead: 'Interés de contacto',
  handoff: 'Derivación humana',
  unknown: 'Consulta sin respuesta',
  captured: 'Solicitud registrada',
  status: 'Estado actualizado',
  followup: 'Seguimiento simulado',
  resumed: 'Asistente reanudado'
};

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

export function classify(message, previousTopics = [], source = 'web') {
  const words = new Set(normalize(message).match(/[a-z]+/g));
  const reply = (kind, answer, entries) => ({ kind, answer, entries, source });
  if (['persona', 'humano', 'humana', 'asesor', 'asesora', 'agente', 'reclamo'].some(word => words.has(word))) {
    return reply('handoff', 'Puedo dejar una solicitud de derivación en el panel de esta demo.');
  }
  if (['reservar', 'reserva', 'inscribir', 'inscribirme', 'contacto', 'contacten', 'cotizar', 'cotizacion'].some(word => words.has(word))) {
    return reply('lead', 'Puedes registrar una solicitud de contacto en la demo. Indica el tema y para cuándo te interesa, junto con un alias y un correo ficticio.');
  }
  if (['hola', 'buenas', 'gracias'].some(word => words.has(word)) && words.size <= 3) {
    return reply('greeting', 'Puedo ayudarte con precios, horarios o talleres. También puedes pedir una reserva o hablar con una persona.');
  }
  const matches = knowledge.entries.filter(entry => entry.terms.some(term => words.has(normalize(term))));
  if (!matches.length && ['eso', 'incluye', 'detalles', 'entonces'].some(word => words.has(word))) {
    matches.push(...knowledge.entries.filter(entry => previousTopics.includes(entry.id)));
  }
  if (matches.length) {
    return reply('faq', matches.map(entry => entry.answer).join('\n\n'), matches);
  }
  return reply('unknown', 'No encontré una respuesta en la base de conocimiento. Puedes consultar por precios, horarios y talleres, o pedir una derivación.');
}

export function emptyState() {
  return { leads: [], events: [] };
}

function log(state, kind, detail, date) {
  return { ...state, events: [{ kind, detail, date }, ...state.events].slice(0, 100) };
}

export function recordInteraction(state, result, date) {
  const topics = result.entries?.map(entry => entry.label) ?? [];
  const detail = [channels[result.source], ...topics].join(' · ');
  return log(state, result.kind, detail, date);
}

export function capture(state, input, id, date) {
  const alias = input.alias.trim();
  const email = input.email.trim().toLowerCase();
  if (input.consent !== true) throw new Error('Marca la casilla de consentimiento para continuar.');
  if (!alias || alias.length > 60) throw new Error('Usa un alias de 1 a 60 caracteres.');
  if (email.length > 120 || !/^[a-z0-9][a-z0-9._+-]*@example\.com$/.test(email)) {
    throw new Error('Usa un correo ficticio como visitante@example.com.');
  }
  if (!['lead', 'handoff'].includes(input.kind)) throw new Error('Tipo de solicitud inválido.');
  const topic = input.topic || '';
  const timeframe = input.timeframe ?? timeframes[0];
  const source = input.source ?? 'web';
  if (topic && !knowledge.entries.some(entry => entry.id === topic)) throw new Error('Tema inválido.');
  if (!timeframes.includes(timeframe) || !Object.hasOwn(channels, source)) throw new Error('Cualificación inválida.');
  const lead = {
    id, alias, email, kind: input.kind, status: statuses[0], createdAt: date, consentAt: date,
    consentVersion: 2, topic, timeframe, source
  };
  const next = { ...state, leads: [lead, ...state.leads] };
  return log(input.kind === 'handoff' ? { ...next, paused: true } : next, 'captured', kinds[input.kind], date);
}

export function updateStatus(state, id, status, date) {
  if (!statuses.includes(status)) throw new Error('Estado inválido.');
  const existing = state.leads.find(lead => lead.id === id);
  if (!existing || existing.status === status) return state;
  const leads = state.leads.map(lead => lead.id === id ? { ...lead, status } : lead);
  return log({ ...state, leads }, 'status', status, date);
}

export function simulateFollowup(state, id, date) {
  const lead = state.leads.find(item => item.id === id);
  if (!lead || lead.lastFollowup || lead.status === 'Cerrado') return state;
  const leads = state.leads.map(item => item.id === id ? { ...item, lastFollowup: date } : item);
  return log({ ...state, leads }, 'followup', 'Recordatorio registrado en la demo', date);
}

export function resumeAssistant(state, date) {
  if (!state.paused) return state;
  return log({ ...state, paused: false }, 'resumed', 'Control devuelto al chat', date);
}
