// The sign-in / create-account form clients see: on "My account" (account.js) and in the pop-up when they send an order (order-auth.js).
export const SB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
export const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'hidden' || k === 'disabled' || k === 'required') el[k] = true;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
};
export const kindly = m => /already registered|already been registered|already exists/i.test(m) ? 'There is already an account with that email. Sign in instead.'
  : /invalid login|invalid credentials/i.test(m) ? 'That email and password do not match.'
  : /password/i.test(m) && /least|short|weak/i.test(m) ? 'Use a password of at least 10 characters.'
  : /rate|too many/i.test(m) ? 'Too many tries. Please wait a few minutes.'
  : /email/i.test(m) && /invalid/i.test(m) ? 'That email does not look right.' : m;

let n = 0;
// sb: a Supabase client. done(session) runs once they are in.
export function authForm(sb, { mode = 'up', name = '', title, lead, done }) {
  const id = 'af' + ++n;
  const wrap = h('div', { class: 'auth' });
  const draw = () => {
    const isUp = mode === 'up';
    const err = h('p', { class: 'auth-err', role: 'alert' });
    const nm = h('input', { id: id + 'n', autocomplete: 'name', maxlength: 80, required: true, value: name, placeholder: 'First and last name' });
    const em = h('input', { id: id + 'e', type: isUp ? 'email' : 'text', autocomplete: isUp ? 'email' : 'username', autocapitalize: 'none', spellcheck: 'false', required: true, placeholder: 'you@example.com' });
    const who = () => { const v = em.value.trim(); return isUp || v.includes('@') ? v : v.toLowerCase() + '@breathtaking-decorz.test'; };
    const pw = h('input', { id: id + 'p', type: 'password', autocomplete: isUp ? 'new-password' : 'current-password', minlength: isUp ? 10 : null, required: true, placeholder: isUp ? 'At least 10 characters' : '' });
    const eye = h('button', { type: 'button', class: 'eye', 'aria-label': 'Show password', 'aria-pressed': 'false', onclick: () => { const show = pw.type === 'password'; pw.type = show ? 'text' : 'password'; eye.setAttribute('aria-pressed', String(show)); eye.textContent = show ? 'Hide' : 'Show'; } }, 'Show');
    const go = h('button', { class: 'btn', type: 'submit' }, isUp ? 'Create my account' : 'Sign in');
    const form = h('form', { class: 'auth-card', novalidate: true, onsubmit: async ev => {
      ev.preventDefault(); err.textContent = '';
      if (isUp && !nm.value.trim()) return (err.textContent = 'Write your name.', nm.focus());
      if (isUp ? !/^\S+@\S+\.\S+$/.test(em.value.trim()) : !em.value.trim()) return (err.textContent = 'Write your email.', em.focus());
      if (isUp ? pw.value.length < 10 : !pw.value) return (err.textContent = isUp ? 'Use a password of at least 10 characters.' : 'Write your password.', pw.focus());
      go.disabled = true; go.textContent = isUp ? 'Creating…' : 'Signing in…';
      const { data, error } = isUp
        ? await sb.auth.signUp({ email: em.value.trim(), password: pw.value, options: { data: { kind: 'client', name: nm.value.trim() } } })
        : await sb.auth.signInWithPassword({ email: who(), password: pw.value });
      go.disabled = false; go.textContent = isUp ? 'Create my account' : 'Sign in';
      if (error) return (err.textContent = kindly(error.message));
      if (!data.session) return (err.textContent = 'Your account is made. Please sign in.', mode = 'in', draw());
      dispatchEvent(new Event('bd-auth'));
      done(data.session);
    } },
      h('div', { class: 'auth-tabs', role: 'tablist' }, [['up', 'Sign up'], ['in', 'Sign in']].map(([k, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === mode), onclick: () => { if (k !== mode) { name = nm.value; mode = k; draw(); } } }, t))),
      h('h2', {}, title?.(isUp) || (isUp ? 'Create your account' : 'Welcome back')),
      h('p', { class: 'auth-lead' }, lead?.(isUp) || (isUp ? 'Follow your order step by step, pay when it is ready, and message me any time.' : 'Sign in to see your orders and messages.')),
      isUp ? h('div', { class: 'auth-f' }, h('label', { for: id + 'n' }, 'Your name'), nm) : null,
      h('div', { class: 'auth-f' }, h('label', { for: id + 'e' }, 'Email'), em),
      h('div', { class: 'auth-f' }, h('label', { for: id + 'p' }, isUp ? 'Choose a password' : 'Password'), h('div', { class: 'pw' }, pw, eye)),
      err, go,
      h('p', { class: 'auth-switch' }, isUp ? 'Already have an account? ' : 'New here? ', h('button', { type: 'button', onclick: () => { name = nm.value; mode = isUp ? 'in' : 'up'; draw(); } }, isUp ? 'Sign in' : 'Sign up')));
    wrap.replaceChildren(form);
    requestAnimationFrame(() => (isUp && !nm.value ? nm : em).focus({ preventScroll: true }));
  };
  draw();
  return wrap;
}
