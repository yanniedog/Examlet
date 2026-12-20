import { createHash } from 'node:crypto';

// New programmes need a separate scope decision and exact verified source paths.
const USMLE = 'https://www.usmle.org';
const publication = new Map([['usmle', {
  origin: USMLE,
  adr: 'docs/decisions/ADR-0013-usmle-study-guide.md',
  reviewPath: 'docs/reviews/content/RV-USMLE-0001.md',
  record: 'RV-USMLE-0001',
  stages: new Map([
    ['step-1', ['/step-exams/step-1/step-1-exam-content', '/exam-resources/step-1-materials/step-1-test-question-formats']],
    ['step-2-ck', ['/step-exams/step-2-ck/step-2-ck-exam-content', '/exam-resources/step-2-ck-materials/step-2-ck-sample-test-questions']],
    ['step-3', ['/step-exams/step-3/step-3-exam-content', '/exam-resources/step-3-materials/step-3-formats-questions']],
  ]),
  resources: ['/exam-resources', '/performance-data'],
}]]);

const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

function hasFrontField(document, key, value) {
  const prefix = key + ':';
  const header = document.match(/^---\n([\s\S]*?)\n---(?:\n|$)/)?.[1] ?? '';
  const entries = header.split('\n').filter((line) => line.startsWith(prefix));
  return entries.length === 1 && entries[0] === prefix + ' ' + value;
}

export function validateProgramGuides(guides, ledger, read) {
  const programIds = guides.map(({ id }) => id);
  if (new Set(programIds).size !== programIds.length) throw new Error('Duplicate program guide ID');
  for (const guide of guides) {
    const { status, ...content } = guide;
    const policy = publication.get(content.id);
    const fail = (message) => { throw new Error(`Program guide ${content.id}: ${message}`); };
    if (!policy) fail('no publication policy');
    if (content.stages.length !== policy.stages.size ||
        content.resources.length !== policy.resources.length) fail('official source list incomplete');
    const seen = new Set();
    for (const stage of content.stages) {
      const paths = policy.stages.get(stage.id);
      if (!paths || seen.has(stage.id) ||
          stage.outline !== policy.origin + paths[0] ||
          stage.samples !== policy.origin + paths[1]) fail('invalid official Step source');
      seen.add(stage.id);
    }
    if (content.resources.some(({ url }, index) => url !== policy.origin + policy.resources[index])) {
      fail('invalid official resource source');
    }
    if (status !== 'reviewed') fail('content is not reviewed');
    const decision = read(policy.adr);
    if (!hasFrontField(decision, 'status', 'accepted')) fail('scope decision is not accepted');
    const entry = Object.hasOwn(ledger, content.id) && ledger[content.id];
    const digest = sha256(JSON.stringify(content));
    if (!entry || entry.contentSha256 !== digest ||
        entry.reviewPath !== policy.reviewPath) fail('missing or stale provenance');
    const review = read(policy.reviewPath);
    if (entry.reviewSha256 !== sha256(review) ||
        !hasFrontField(review, 'record', policy.record) ||
        !hasFrontField(review, 'program', content.id) ||
        !hasFrontField(review, 'content_sha256', digest) ||
        !hasFrontField(review, 'verdict', 'pass')) fail('missing, stale or non-passing review record');
  }
}
