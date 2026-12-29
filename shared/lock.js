// Backups locked with a password. The password is never saved, so a forgotten one can't be got back.
(function (root) {
  const ROUNDS = 600000, enc = new TextEncoder();
  const to64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
  const from64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function keyFrom(password, salt, rounds, use) {
    const base = await root.crypto.subtle.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
    return root.crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, [use]);
  }
  // The parts that aren't secret are still checked, so none of them can be changed unnoticed.
  const head = (f) => enc.encode(['BankGlance', f.locked, f.rounds, f.salt, f.iv].join('|'));
  const isLocked = (f) => f?.app === 'BankGlance' && f.locked != null;

  async function lock(state, password) {
    if (typeof password !== 'string' || password.length < 8) throw new Error('Use a password of at least 8 characters.');
    const salt = root.crypto.getRandomValues(new Uint8Array(16)), iv = root.crypto.getRandomValues(new Uint8Array(12));
    const f = { app: 'BankGlance', locked: 1, rounds: ROUNDS, salt: to64(salt), iv: to64(iv) };
    const data = await root.crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: head(f) }, await keyFrom(password, salt, ROUNDS, 'encrypt'), enc.encode(JSON.stringify(state)));
    return { ...f, data: to64(new Uint8Array(data)) };
  }
  async function unlock(f, password) {
    if (!isLocked(f)) throw new Error('That file is not a locked BankGlance backup.');
    if (f.locked !== 1) throw new Error('That backup was made by a newer BankGlance.');
    // A made-up number of rounds could freeze the page.
    if (!Number.isInteger(f.rounds) || f.rounds < 100000 || f.rounds > 5000000) throw new Error('That backup is damaged.');
    let salt, iv, data;
    try { salt = from64(f.salt); iv = from64(f.iv); data = from64(f.data); } catch { throw new Error('That backup is damaged.'); }
    try {
      return JSON.parse(new TextDecoder().decode(await root.crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: head(f) }, await keyFrom(password, salt, f.rounds, 'decrypt'), data)));
    } catch { throw new Error("That password didn't open it. If you're sure it's right, the file may be damaged."); }
  }
  // What's in a backup, to check before it replaces anything.
  function about(data) {
    if (data?.v !== 1 || !data.accounts || !Array.isArray(data.tx)) throw new Error('That file is not a BankGlance backup.');
    const d = data.tx.map((t) => t.date).sort();
    return { accounts: Object.keys(data.accounts).length, payments: d.length, from: d[0] || null, to: d[d.length - 1] || null, saved: data.backupAt || null };
  }
  root.BGLock = { lock, unlock, isLocked, about };
  if (typeof module !== 'undefined') module.exports = root.BGLock;
})(globalThis);
