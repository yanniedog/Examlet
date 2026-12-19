import { el, store } from './core.js';

export function studyPlan(minutes, remaining) {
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
    store.set('rest-date', toggle.checked ? key : '');
    refresh();
  });
  refresh();
  return el('div', { class: 'card' }, message, el('label', {}, toggle, ' Take tomorrow off practice'));
}

export function checklist() {
  return el('div', { class: 'card' }, el('h3', { text: 'Before the exam' }),
    ...['Check your booking, time and venue.', 'Pack the required ID.', 'Confirm travel and arrival time.'].map(text =>
      el('p', {}, el('label', {}, el('input', { type: 'checkbox' }), ' ' + text))));
}

export function confidencePicker(state, id, save) {
  state.confidence ||= {};
  const group = el('div', { class: 'row', role: 'group', 'aria-label': 'Confidence before answering' });
  group.append(el('span', { class: 'muted small', text: 'Confidence (optional)' }));
  for (const [value, label] of [['Sure', 'Mark as sure'], ['Unsure', 'Mark as unsure'], ['Guess', 'Mark as a guess']]) {
    const button = el('button', {
      type: 'button', class: 'btn btn-sm btn-ghost', text: label, value,
      'aria-pressed': String(state.confidence[id] === value),
      onclick: () => {
        state.confidence[id] = state.confidence[id] === value ? null : value;
        for (const b of group.querySelectorAll('button')) {
          const pressed = b.value === state.confidence[id];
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
