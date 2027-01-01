import { knowledge } from './knowledge.mjs';

export const statuses = ['Nuevo', 'En revisión', 'Cerrado'];
export const kinds = {
  faq: 'Consulta resuelta',
  lead: 'Interés de contacto',
  handoff: 'Derivación humana',
  unknown: 'Consulta sin respuesta',
  captured: 'Solicitud registrada',
  status: 'Estado actualizado'
};

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

export function classify(message) {
  const words = new Set(normalize(message).match(/[a-z]+/g));
  if (['persona', 'humano', 'humana', 'asesor', 'asesora', 'agente', 'reclamo'].some(word => words.has(word))) {
    return { kind: 'handoff', answer: 'Puedo dejar una solicitud de derivación en el panel de esta demo.' };
  }
  if (['reservar', 'reserva', 'inscribir', 'inscribirme', 'contacto', 'contacten', 'cotizar', 'cotizacion'].some(word => words.has(word))) {
    return { kind: 'lead', answer: 'Puedes registrar una solicitud de contacto en la demo con un alias y un correo ficticio.' };
  }
  const matches = knowledge.entries.filter(entry => entry.terms.some(term => words.has(normalize(term))));
  if (matches.length) {
    return { kind: 'faq', entries: matches, answer: matches.map(entry => entry.answer).join('\n\n') };
  }
  return { kind: 'unknown', answer: 'No encontré una respuesta en la base de conocimiento. Puedes consultar por precios, horarios y talleres, o pedir una derivación.' };
}

export function emptyState() {
  return { leads: [], events: [] };
}

function log(state, kind, detail, date) {
  return { ...state, events: [{ kind, detail, date }, ...state.events].slice(0, 100) };
}

export function recordInteraction(state, result, date) {
  return log(state, result.kind, result.entries?.map(entry => entry.label).join(', ') ?? '', date);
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
  const lead = { id, alias, email, kind: input.kind, status: statuses[0], createdAt: date, consentAt: date, consentVersion: 1 };
  return log({ ...state, leads: [lead, ...state.leads] }, 'captured', kinds[input.kind], date);
}

export function updateStatus(state, id, status, date) {
  if (!statuses.includes(status)) throw new Error('Estado inválido.');
  const existing = state.leads.find(lead => lead.id === id);
  if (!existing || existing.status === status) return state;
  const leads = state.leads.map(lead => lead.id === id ? { ...lead, status } : lead);
  return log({ ...state, leads }, 'status', status, date);
}
