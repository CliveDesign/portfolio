/* Password-protected work.
   Protected content is published only in encrypted form (as base64 text) (AES-256-GCM, with the key derived from the
   password by PBKDF2-SHA256), so nothing readable sits on the server. The password is checked by
   trying to decrypt: a wrong one simply fails. Once unlocked, the password is kept for this browser
   tab only, so the case study and the prototype open without asking twice. */
window.cfProtect = (() => {
  const KEY = 'cf-pw-2';
  const store = {
    get() {
      try { const v = sessionStorage.getItem(KEY); if (v) return v; } catch (e) {}
      /* a page of this site that opened this tab (such as the case study opening the project) can pass it on */
      try { return window.opener && window.opener.location.origin === location.origin ? window.opener.sessionStorage.getItem(KEY) : null; } catch (e) { return null; }
    },
    set(v) { try { sessionStorage.setItem(KEY, v); } catch (e) {} },
    clear() { try { sessionStorage.removeItem(KEY); } catch (e) {} }
  };
  const supported = !!(window.crypto && crypto.subtle && window.DecompressionStream && window.isSecureContext);
  const files = {};
  const load = url => (files[url] = files[url] || fetch(url).then(r => {
    if (!r.ok) throw Object.assign(new Error('missing'), { code: 'missing' });
    return r.text();
  }).then(t => {
    const bin = atob(t.replace(/\s+/g, '')), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }).catch(e => { delete files[url]; throw e; }));

  /* Returns [{path, mime, bytes}] or throws an error whose code is 'password', 'missing' or 'format'. */
  async function open(url, pw) {
    const buf = await load(url);
    if (String.fromCharCode(buf[0], buf[1], buf[2], buf[3]) !== 'CFE1') throw Object.assign(new Error('format'), { code: 'format' });
    const iter = new DataView(buf.buffer).getUint32(4);
    const salt = buf.slice(8, 24), iv = buf.slice(24, 36), ct = buf.slice(36);
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    let plain;
    try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct); }
    catch (e) { throw Object.assign(new Error('password'), { code: 'password' }); }
    const raw = new Uint8Array(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const hl = new DataView(raw.buffer).getUint32(0);
    const head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + hl)));
    let o = 4 + hl;
    return head.map(([path, mime, len]) => { const bytes = raw.subarray(o, o + len); o += len; return { path, mime, bytes }; });
  }

  /* Wires up a .lock form. unlock(pw) must resolve when the content is shown, or throw like open(). */
  function form(root, unlock) {
    const f = root.querySelector('form'), input = root.querySelector('input[type=password]'),
          btn = root.querySelector('button[type=submit]'), msg = root.querySelector('.lock-msg');
    const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('bad', !!bad); };
    const busy = on => { btn.disabled = on; root.classList.toggle('busy', on); btn.querySelector('.t').textContent = on ? btn.dataset.busy : btn.dataset.idle; };
    const run = async (pw, quiet) => {
      busy(true); if (!quiet) say('');
      try { await unlock(pw); store.set(pw); return true; }
      catch (e) {
        if (e.code === 'password') { store.clear(); if (!quiet) { say('That password didn’t work. Check it and try again.', true); input.select(); } }
        else say('This couldn’t be opened right now. Please refresh the page and try again.', true);
        return false;
      } finally { busy(false); }
    };
    if (!supported) {
      say('This browser can’t open protected work. Please try a recent version of Chrome, Safari, Edge or Firefox.', true);
      btn.disabled = true; input.disabled = true; return;
    }
    f.addEventListener('submit', e => { e.preventDefault(); const pw = input.value; if (pw) run(pw); else input.focus(); });
    const saved = store.get();
    if (saved) run(saved, true);
  }
  return { open, store, form, supported };
})();
