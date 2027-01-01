import { knowledge } from './knowledge.mjs';
import { capture, classify, emptyState, kinds, recordInteraction, statuses, updateStatus } from './domain.mjs';

const byId = id => document.getElementById(id);
const storageKey = 'domux-lead-starter:v1';
const dateFormat = new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' });
const now = () => new Date().toISOString();
const conversation = byId('conversation');
const messageInput = byId('message');
const leadForm = byId('lead-form');
let leadKind = 'lead';
let leadTrigger = null;
let state = load();
let modelEnabled = false;
let revision = 0;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function reportStorageError(message) {
  const error = byId('storage-error');
  error.textContent = message;
  error.hidden = !message;
}

function load() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return emptyState();
    const saved = JSON.parse(raw);
    if (Array.isArray(saved?.leads) && Array.isArray(saved?.events)) return saved;
    throw new Error('Invalid storage');
  } catch {
    reportStorageError('No se pudieron leer los datos locales. Puedes borrar los datos de la demo para reiniciar.');
    return emptyState();
  }
}

function change(transform) {
  try {
    const next = transform(load());
    localStorage.setItem(storageKey, JSON.stringify(next));
    state = next;
    reportStorageError('');
    return true;
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    reportStorageError('No se pudo guardar el cambio en este navegador.');
    return false;
  }
}

function bubble(text, sender = 'assistant') {
  const wrapper = element('div', '', 'bubble ' + sender);
  wrapper.append(element('span', sender === 'assistant' ? knowledge.business : 'Tú', 'sr-only'), element('p', text));
  conversation.append(wrapper);
  conversation.scrollTop = conversation.scrollHeight;
  return wrapper;
}

function openForm(kind, trigger) {
  leadKind = kind;
  leadTrigger = trigger;
  byId('lead-title').textContent = kind === 'handoff' ? 'Solicitar derivación humana' : 'Registrar solicitud';
  leadForm.hidden = false;
  byId('lead-error').hidden = true;
  byId('lead-title').focus();
}

function closeForm(focus) {
  leadForm.reset();
  leadForm.hidden = true;
  if (focus) (leadTrigger ?? messageInput).focus();
  leadTrigger = null;
}

async function improve(entry, original) {
  try {
    const response = await fetch('/api/answer', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: entry.id })
    });
    if (response.ok) return (await response.json()).answer || original;
  } catch {
    // The configured answer remains available when the model fails.
  }
  return original;
}

async function send(value) {
  const message = value.trim();
  if (!message) return;
  bubble(message, 'visitor');
  const result = classify(message);
  if (change(current => recordInteraction(current, result, now()))) render();
  const currentRevision = revision;
  const reply = modelEnabled && result.entries?.length === 1
    ? await improve(result.entries[0], result.answer)
    : result.answer;
  if (currentRevision !== revision) return;
  const answer = bubble(reply);
  if (['lead', 'handoff', 'unknown'].includes(result.kind)) {
    const kind = result.kind === 'lead' ? 'lead' : 'handoff';
    const button = element('button', kind === 'lead' ? 'Registrar solicitud' : 'Pedir derivación', 'link');
    button.type = 'button';
    button.addEventListener('click', () => openForm(kind, button));
    answer.append(button);
    conversation.scrollTop = conversation.scrollHeight;
  }
}

function render() {
  byId('total-leads').textContent = state.leads.length;
  byId('total-open').textContent = state.leads.filter(lead => lead.status !== 'Cerrado').length;
  byId('total-handoff').textContent = state.leads.filter(lead => lead.kind === 'handoff').length;
  const leads = byId('leads');
  leads.replaceChildren();
  if (!state.leads.length) leads.append(element('p', 'Las solicitudes aparecerán aquí cuando se guarden desde el chat.', 'empty'));
  for (const lead of state.leads) {
    const row = element('article', '', 'row');
    const details = element('div');
    details.append(element('h3', lead.alias), element('p', lead.email), element('p', kinds[lead.kind]));
    const select = element('select');
    select.setAttribute('aria-label', 'Estado de ' + lead.alias);
    for (const value of statuses) select.append(new Option(value, value));
    select.value = lead.status;
    select.addEventListener('change', () => {
      if (change(current => updateStatus(current, lead.id, select.value, now()))) {
        render();
        Array.from(leads.querySelectorAll('select'))[state.leads.findIndex(item => item.id === lead.id)]?.focus();
      } else {
        select.value = lead.status;
      }
    });
    row.append(details, select);
    leads.append(row);
  }
  const events = byId('events');
  events.replaceChildren();
  if (!state.events.length) events.append(element('p', 'Aún no hay actividad.', 'empty'));
  for (const event of state.events) {
    const row = element('article', '', 'row');
    const details = element('div');
    details.append(element('h3', kinds[event.kind]), element('p', event.detail));
    const date = new Date(event.date);
    const time = element('time', dateFormat.format(date));
    time.dateTime = event.date;
    row.append(details, time);
    events.append(row);
  }
}

function showPanel(view) {
  for (const id of ['leads', 'events']) {
    byId(id).hidden = id !== view;
    byId('show-' + id).setAttribute('aria-pressed', String(id === view));
  }
}

byId('chat-title').textContent = knowledge.business;
byId('avatar').textContent = knowledge.business.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
bubble(knowledge.greeting);
for (const entry of knowledge.entries) {
  const button = element('button', entry.label);
  button.type = 'button';
  button.addEventListener('click', () => send(entry.question));
  byId('prompts').append(button);
}
byId('message-form').addEventListener('submit', event => {
  event.preventDefault();
  send(messageInput.value);
  messageInput.value = '';
});
byId('open-lead').addEventListener('click', event => openForm('lead', event.currentTarget));
byId('cancel-lead').addEventListener('click', () => closeForm(true));
leadForm.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(leadForm);
  const error = byId('lead-error');
  try {
    const saved = change(current => capture(current, {
      alias: fields.get('alias'),
      email: fields.get('email'),
      consent: fields.has('consent'),
      kind: leadKind
    }, crypto.randomUUID(), now()));
    if (!saved) throw new Error('No se guardó la solicitud. Revisa el almacenamiento local.');
    closeForm(true);
    showPanel('leads');
    render();
    bubble('Tu solicitud quedó registrada en el panel.');
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
  }
});
byId('show-leads').addEventListener('click', () => showPanel('leads'));
byId('show-events').addEventListener('click', () => showPanel('events'));
byId('reset').addEventListener('click', () => {
  if (!window.confirm('¿Borrar las solicitudes y la actividad de esta demo en este navegador?')) return;
  try {
    localStorage.removeItem(storageKey);
    reportStorageError('');
  } catch {
    reportStorageError('No se pudieron borrar los datos de este navegador.');
    return;
  }
  revision++;
  state = emptyState();
  closeForm(false);
  showPanel('leads');
  render();
  conversation.replaceChildren();
  bubble(knowledge.greeting);
});
window.addEventListener('storage', event => {
  if (event.key !== storageKey && event.key !== null) return;
  state = load();
  render();
});
render();
fetch('/api/config').then(response => response.json()).then(config => {
  modelEnabled = config.modelEnabled === true;
  if (modelEnabled) byId('mode').textContent = 'Modelo local habilitado';
}).catch(() => {});
