import { getData } from './core.js';
import { dayStart, dayEnd } from './windows.js';

const label = (timestamp) => new Intl.DateTimeFormat('en-AU', {
  day: 'numeric', month: 'long', timeZone: 'Australia/Hobart',
}).format(timestamp);

async function connect() {
  const panel = document.querySelector('[data-learner-path]');
  if (!panel) return;
  if (panel.dataset.learnerPath === 'timed' && new URLSearchParams(location.search).get('mode') !== 'exam') return;
  const text = panel.querySelector('[data-learner-window]');
  try {
    const site = await getData('site');
    const survey = site.debrief.study_survey;
    if (!survey?.enabled || survey.exam_id !== 'racgp-akt') { panel.hidden = true; return; }
    const starts = dayStart(survey.opens);
    const closes = dayEnd(survey.closes);
    if (!Number.isFinite(starts) || !Number.isFinite(closes) || starts > closes) {
      panel.hidden = true;
      return;
    }
    const now = Date.now();
    const dateRange = `${label(starts)} to ${label(closes)} (Hobart time)`;
    const status = now < starts ? `The survey runs ${dateRange}, after the real AKT.`
      : now > closes ? `The survey for this sitting closed ${label(closes)} (Hobart time).`
      : `The survey is open ${dateRange}.`;
    text.textContent = `${status} It asks how you prepared, not what was on the exam.`;
    const link = panel.querySelector('a');
    link.textContent = now >= starts && now <= closes
      ? 'Give optional preparation feedback' : 'View optional preparation check-in';
    panel.hidden = false;
  } catch {
    text.textContent = 'Check the preparation feedback window. Never share exam questions or cases.';
    panel.hidden = false;
  }
}

connect();
