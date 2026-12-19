// Offline validation. Editorial review still has to verify the page and its support for the key.
export function referenceProblems(entries) {
  const problems = [];
  for (const { id, sources } of entries) {
    if (!Array.isArray(sources) || !sources.length) {
      problems.push(`${id}: missing sources`);
      continue;
    }
    for (const [index, source] of sources.entries()) {
      const at = `${id} source ${index + 1}`;
      const { url, accessed } = source ?? {};
      let ref;
      try { ref = new URL(url); } catch { /* Report together with the other invalid links. */ }
      if (ref?.protocol !== 'https:' || ref.username || ref.password || !/[^/]/.test(ref.pathname)) {
        problems.push(`${at}: expected a deep HTTPS link without credentials`);
      }
      const day = Date.parse(accessed);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(accessed) || !Number.isFinite(day) ||
          new Date(day).toISOString().slice(0, 10) !== accessed) {
        problems.push(`${at}: invalid access date`);
      }
      for (const field of ['publisher', 'title', 'version']) {
        if (typeof source?.[field] !== 'string' || !source[field].trim()) problems.push(`${at}: missing ${field}`);
      }
    }
  }
  return problems;
}
