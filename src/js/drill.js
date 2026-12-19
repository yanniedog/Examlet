import { el, shuffle } from './core.js';
import { referenceURL } from './reference.js';

const root = document.querySelector('[data-drill]');
const questions = [...root.querySelector('template').content.querySelectorAll('article')];
let correct = 0;
const missed = [];

function run(items) {
  correct = 0;
  missed.length = 0;
  const show = index => {
    if (index === items.length) {
      const score = el('h2', { tabindex: '-1', text: `${correct} of ${items.length} correct` });
      root.replaceChildren(score, el('p', { text: 'Practice only. Your score covers just these questions.' }));
      if (missed.length) root.append(el('button', { class: 'btn', text: 'Retry missed questions', onclick: () => run([...missed]) }));
      root.append(el('button', { class: 'btn btn-ghost', text: 'Try all again', onclick: () => run(questions) }),
        el('a', { href: '/subjects', text: 'Choose another subject' }));
      const share = el('p', { role: 'status' });
      root.append(el('button', { class: 'btn btn-ghost', text: 'Copy practice link', onclick: async () => {
        const link = location.origin + location.pathname;
        try { await navigator.clipboard.writeText(link); share.textContent = 'Practice link copied.'; }
        catch { share.textContent = link; }
      } }), share);
      score.focus();
      return;
    }
    const original = items[index];
    const card = original.cloneNode(true);
    const choices = [...card.querySelectorAll('button')];
    const answer = choices[Number(card.dataset.answer)];
    const heading = card.querySelector('h2');
    heading.textContent = `Question ${index + 1} of ${items.length}`;
    if (choices.length === 4) card.querySelector('.stack').replaceChildren(...shuffle(choices));
    for (const choice of choices) choice.addEventListener('click', () => {
      if (choice.disabled) return;
      for (const option of choices) option.disabled = true;
      if (choice === answer) correct++;
      else missed.push(original);
      const result = el('h3', { tabindex: '-1', text: choice === answer ? 'Correct' : 'Correct answer — ' + answer.textContent });
      const url = referenceURL(card.dataset.url);
      card.append(result, el('p', { text: card.dataset.why }));
      if (url) card.append(el('a', { href: url.href, target: '_blank', rel: 'noopener', text: card.dataset.source + ' (opens in new tab)' }));
      card.append(el('button', { class: 'btn', text: index + 1 === items.length ? 'See results' : 'Next question', onclick: () => show(index + 1) }));
      result.focus();
    });
    root.replaceChildren(card);
    if (index || document.activeElement !== document.body) heading.focus();
  };
  show(0);
}
run(questions);
