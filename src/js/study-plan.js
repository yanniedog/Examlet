import { el, store } from './core.js';

export function studyPlan(minutes, remaining) {
  if (remaining !== null && remaining <= 0) return el('p', { text: 'Your results are available for review.' });
  const warning = el('p', { role: 'status' });
  const date = new Date();
  date.setDate(date.getDate() + 1);
  const tomorrow = date.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
  const message = el('p');
  const toggle = el('input', { type: 'checkbox' });
  const key = date.toDateString();
  toggle.checked = store.get('rest-date', '') === key;
  function refresh() {
    const plan = remaining === 1 ? 'Check your booking and ID before the exam.' :
      remaining === 2 ? 'Review confident misses and confirm travel plans.' : 'Review due items, then practise weak areas.';
    message.textContent = toggle.checked ? `Tomorrow (${tomorrow}): rest day.` :
      `Tomorrow (${tomorrow}), ${remaining === 1 ? 5 : minutes} minutes. ${plan}`;
  }
  toggle.addEventListener('change', () => {
    warning.textContent = '';
    if (!store.set('rest-date', toggle.checked ? key : '')) {
      toggle.checked = !toggle.checked;
      warning.textContent = 'Could not save this preference on this device.';
    }
    refresh();
  });
  refresh();
  return el('div', { class: 'card' }, message, el('label', { class: 'check' }, toggle, ' Take tomorrow off practice'), warning);
}

export function checklist(mode, date) {
  const key = 'exam-checklist:' + mode;
  const previous = store.get(key, {});
  const flags = previous?.date === date ? previous.flags || {} : {};
  const warning = el('p', { role: 'status' });
  return el('div', { class: 'card', 'data-checklist': key, 'data-date': date }, el('h3', { text: 'Before the exam' }),
    ...['Check your booking, time and venue.', 'Pack the required ID.', 'Confirm travel and arrival time.'].map((text, i) => {
      const input = el('input', { type: 'checkbox' });
      input.checked = !!flags[i];
      input.addEventListener('change', () => {
        const current = store.get(key, {});
        const next = { ...(current?.date === date ? current.flags : {}), [i]: input.checked };
        warning.textContent = store.set(key, { date, flags: next }) ? '' : 'Could not save this checklist.';
      });
      return el('label', { class: 'check' }, input, text);
    }), warning);
}

export function confidencePicker(state, id, save) {
  state.confidence ||= {};
  const group = el('div', { class: 'row', role: 'group', 'aria-label': 'Confidence before answering' });
  group.append(el('span', { class: 'muted small', text: 'Confidence (optional)' }));
  for (const value of ['Sure', 'Unsure', 'Guess']) {
    const button = el('button', {
      type: 'button', class: 'btn btn-sm btn-ghost', text: value,
      'aria-pressed': String(state.confidence[id] === value),
      onclick: () => {
        state.confidence[id] = state.confidence[id] === value ? null : value;
        for (const b of group.querySelectorAll('button')) {
          const pressed = b.textContent === state.confidence[id];
          b.setAttribute('aria-pressed', String(pressed));
          b.classList.toggle('btn-ghost', !pressed);
        }
        save();
      },
    });
    button.classList.toggle('btn-ghost', state.confidence[id] !== value);
    group.append(button);
  }
  return group;
}

globalThis.window?.addEventListener('storage', event => {
  for (const list of document.querySelectorAll('[data-checklist]')) {
    if (event.key && !event.key.endsWith(list.dataset.checklist)) continue;
    const current = store.get(list.dataset.checklist, {});
    list.querySelectorAll('input').forEach((input, i) => {
      input.checked = current?.date === list.dataset.date && !!current?.flags?.[i];
    });
  }
});
