// Same-origin tabs share an atomic claim even without Web Locks. Never store a score or identity here.
export function claimSitting(id, finish = false) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('examlet-shadow', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('claims');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('claims', 'readwrite');
      const claims = tx.objectStore('claims');
      const request = claims.get(id);
      let outcome;
      request.onsuccess = () => {
        outcome = request.result;
        if (finish === 'release') {
          if (outcome === 'pending') claims.delete(id);
        } else if (finish) claims.put('sent', id);
        else if (!outcome) claims.add('pending', id);
      };
      tx.oncomplete = () => { db.close(); resolve(outcome); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}
