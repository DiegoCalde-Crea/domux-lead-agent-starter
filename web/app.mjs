import { knowledge } from './knowledge.mjs';
import { channels, simulatedChannel } from './channel.mjs';
import { capture, classify, emptyState, kinds, recordInteraction, resumeAssistant, simulateFollowup, statuses, timeframes, updateStatus } from './domain.mjs';

const byId = id => document.getElementById(id);
const storageKey = 'domux-lead-starter:v1';
const dateFormat = new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' });
const now = () => new Date().toISOString();
const conversation = byId('conversation');
const messageInput = byId('message');
const leadForm = byId('lead-form');
let leadKind = 'lead';
let leadSource = 'web';
let leadTrigger = null;
let state = load();
let session = state.memory ?? { turns: [], topics: [] };
let modelEnabled = false;
let revision = 0;
let busy = false;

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

function displayTurn(turn) {
  const wrapper = bubble(turn.text, turn.sender);
  if (turn.action) {
    const button = element('button', turn.action === 'lead' ? 'Registrar solicitud' : 'Pedir derivación', 'link');
    button.type = 'button';
    button.addEventListener('click', () => openForm(turn.action, button, turn.source));
    wrapper.append(button);
    conversation.scrollTop = conversation.scrollHeight;
  }
}

function restoreChat() {
  conversation.replaceChildren();
  bubble(knowledge.greeting);
  for (const turn of session.turns) displayTurn(turn);
}

function addTurn(turn) {
  session = { ...session, turns: [...session.turns, turn].slice(-40) };
  displayTurn(turn);
}

function openForm(kind, trigger, source = 'web') {
  leadKind = kind;
  leadSource = source;
  leadTrigger = trigger;
  byId('lead-title').textContent = kind === 'handoff' ? 'Solicitar derivación humana' : 'Registrar solicitud';
  if (!byId('topic').value && session.topics.length === 1) byId('topic').value = session.topics[0];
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

function renderControls() {
  const paused = state.paused === true;
  byId('pause').hidden = !paused;
  byId('remember').checked = Boolean(state.memory);
  for (const control of document.querySelectorAll('#message-form input, #message-form button, #prompts button, #sample-channel')) {
    control.disabled = paused || busy;
  }
}

async function send(value, source = 'web') {
  const message = value.trim();
  if (!message || busy || state.paused) return;
  addTurn({ text: message, sender: 'visitor' });
  const result = classify(message, session.topics, source);
  if (result.entries) session = { ...session, topics: result.entries.map(entry => entry.id) };
  const currentRevision = revision;
  let reply = result.answer;
  if (modelEnabled && result.entries?.length === 1) {
    busy = true;
    renderControls();
    reply = await improve(result.entries[0], result.answer);
    busy = false;
    renderControls();
  }
  if (currentRevision !== revision) return;
  const action = result.kind === 'unknown' ? 'handoff' : ['lead', 'handoff'].includes(result.kind) ? result.kind : null;
  addTurn({ text: reply, sender: 'assistant', action, source });
  if (change(current => recordInteraction(current.memory ? { ...current, memory: session } : current, result, now()))) render();
}

function render() {
  renderControls();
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
    const qualification = [knowledge.entries.find(entry => entry.id === lead.topic)?.label, lead.timeframe, channels[lead.source]].filter(Boolean);
    if (qualification.length) details.append(element('p', qualification.join(' · ')));
    if (lead.lastFollowup) {
      details.append(element('p', 'Seguimiento simulado registrado'));
    } else if (lead.status !== 'Cerrado') {
      const followup = element('button', 'Simular seguimiento', 'link');
      followup.type = 'button';
      followup.setAttribute('aria-label', 'Simular seguimiento de ' + lead.alias);
      followup.addEventListener('click', () => {
        if (change(current => simulateFollowup(current, lead.id, now()))) {
          render();
          byId('show-leads').focus();
        }
      });
      details.append(followup);
    }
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
restoreChat();
byId('topic').append(new Option('Por definir', ''));
for (const entry of knowledge.entries) byId('topic').append(new Option(entry.label, entry.id));
for (const timeframe of timeframes) byId('timeframe').append(new Option(timeframe, timeframe));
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
byId('sample-channel').addEventListener('click', () => send(simulatedChannel.sample, simulatedChannel.id));
byId('remember').addEventListener('change', event => {
  const remember = event.currentTarget.checked;
  change(current => ({ ...current, memory: remember ? session : null }));
  renderControls();
});
byId('resume').addEventListener('click', () => {
  if (change(current => resumeAssistant(current, now()))) {
    render();
    messageInput.focus();
  }
});
byId('cancel-lead').addEventListener('click', () => closeForm(true));
leadForm.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(leadForm);
  const error = byId('lead-error');
  const confirmation = {
    text: leadKind === 'handoff'
      ? 'Tu derivación quedó registrada. El asistente está en pausa hasta que se reanude desde la demo.'
      : 'Tu solicitud quedó registrada en el panel.',
    sender: 'assistant'
  };
  try {
    const saved = change(current => {
      const next = capture(current, {
        alias: fields.get('alias'),
        email: fields.get('email'),
        consent: fields.has('consent'),
        kind: leadKind,
        topic: fields.get('topic'),
        timeframe: fields.get('timeframe'),
        source: leadSource
      }, crypto.randomUUID(), now());
      return current.memory
        ? { ...next, memory: { ...session, turns: [...session.turns, confirmation].slice(-40) } }
        : next;
    });
    if (!saved) throw new Error('No se guardó la solicitud. Revisa el almacenamiento local.');
    closeForm(true);
    showPanel('leads');
    render();
    addTurn(confirmation);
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
  session = { turns: [], topics: [] };
  closeForm(false);
  showPanel('leads');
  render();
  restoreChat();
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
  byId('sample-channel').hidden = config.channelSimulatorEnabled !== true;
}).catch(() => {});
