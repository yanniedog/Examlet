// Shared item furniture for AKT and KFP: the collapsed "About this question" panel
// (sources and review note) and the "Report an error" dialog.
import { checkNote } from './guard.js';
import { el, submit, setStatus, dialog, store } from './core.js';

// Use URL.hostname after parsing. Publisher citations require a named domain,
// even for publicly routable IPs. DNS and redirects still need editorial review.
export function publisherHost(hostname) {
  const host = hostname.replace(/\.$/, '');
  if (!host.includes('.') || host.includes(':') || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return false;
  if (host.split('.').some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return false;
  return !/(^|\.)(localhost|local|internal|lan|test|invalid|alt|example|example\.(org|net|com)|onion|home|home\.arpa)$/.test(host);
}

function directSource(url) {
  if (typeof url !== 'string' || !/^https:\/\/[^/\\]/i.test(url) || /[\s\\]/.test(url)) return false;
  try {
    const ref = new URL(url);
    return ref.protocol === 'https:' && !ref.username && !ref.password &&
      /[^/]/.test(ref.pathname) && publisherHost(ref.hostname);
  } catch {
    return false;
  }
}

export function sourceList(sources) {
  return sources.flatMap((s, i) => {
    const label = `${s.title} (${s.publisher}${s.version ? `, ${s.version}` : ''})`;
    const node = directSource(s.url)
      ? el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: label })
      : label;
    return i ? ['; ', node] : [node];
  });
}

// Why each option is right or wrong, collapsed by default.
export function optionNotes(item) {
  if (!item.option_notes) return null;
  return el('details', { class: 'about' }, el('summary', { class: 'muted small', text: 'Why each option' }),
    el('ul', { class: 'option-notes small' }, item.options.map((o) =>
      el('li', {}, el('strong', { text: `${o.key}. ${o.text}: ` }), item.option_notes[o.key] || ''))));
}

export function citation(item, onReport) {
  return el('div', { class: 'refs' },
    el('details', { class: 'about' }, el('summary', { class: 'muted small', text: 'About this question' }),
      el('p', { class: 'small' }, el('strong', { text: 'Sources: ' }),
        sourceList(item.sources)),
      el('p', { class: 'muted small', text: `Written from the cited guidelines and checked by Examlet's expert panel of AI clinician reviewers. Last reviewed ${item.written}.` })),
    el('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: onReport, text: 'Report an error' }));
}

export function reportDialog(item) {
  const status = el('p', { class: 'status', role: 'status' });
  const kind = el('select', { id: 'err-kind', name: 'kind' },
    ['incorrect-answer', 'outdated-guideline', 'unclear-wording', 'typo', 'other'].map((k) =>
      el('option', { value: k, text: k.replace('-', ' ').replace(/^\w/, (c) => c.toUpperCase()) })));
  const note = el('textarea', { id: 'err-note', name: 'note', maxlength: '280', rows: '3' });
  const send = el('button', { class: 'btn', type: 'submit', text: 'Send report' });
  const form = el('form', {},
    el('p', { text: `Item ${item.id}. Thank you: every confirmed error goes on the public error log.` }),
    el('div', { class: 'field' }, el('label', { for: 'err-kind', text: 'What is wrong?' }), kind),
    el('div', { class: 'field' }, el('label', { for: 'err-note', text: 'Details (optional, up to 280 characters)' }),
      note, el('span', { class: 'hint', text: 'Please do not include personal information or any content from a real exam.' })),
    send, status);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (send.disabled) return;
    send.disabled = true;
    try {
      const problem = await checkNote(note.value);
      if (problem) { setStatus(status, problem, 'bad'); return; }
      const noteText = note.value.trim();
      const sentKey = `report-sent:${item.id}:${kind.value}:${noteText}`;
      if (store.get(sentKey, false)) {
        setStatus(status, 'Thanks. Report received.', 'good');
        form.reset();
        return;
      }
      const res = await submit({ kind: 'report', item: item.id, problem: kind.value, note: noteText });
      if (res.ok) { store.set(sentKey, true); setStatus(status, 'Thanks. Report received.', 'good'); form.reset(); }
      else { setStatus(status, res.error || 'Could not send. Please check your connection and try again.', 'bad'); }
    } catch {
      setStatus(status, 'Could not check the note. Please try again.', 'bad');
    } finally {
      send.disabled = false;
    }
  });
  dialog('Report an error', form);
}
