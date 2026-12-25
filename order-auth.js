// Order page: someone who is not signed in makes an account (or signs in) in a pop-up when they press "Send order".
// site.js calls window.bdAccount(name) and gets the new session, or null if they closed the pop-up.
import { SB, h, authForm } from './auth-form.js';

const meta = document.querySelector('meta[name=bd-db]');
if (meta) {
  const db = JSON.parse(meta.content);
  let sbP = null;
  const client = () => (sbP ||= import(SB).then(({ createClient }) => createClient(db.url, db.key)));
  client(); // load it early so the pop-up opens without a wait
  window.bdAccount = name => new Promise(async resolve => {
    const sb = await client();
    let result = null;
    const d = h('dialog', { class: 'auth-pop', 'aria-label': 'Create an account to send your order' },
      h('button', { type: 'button', class: 'auth-x', 'aria-label': 'Close', onclick: () => d.close() }, '×'),
      authForm(sb, { mode: 'up', name,
        title: up => up ? 'One last step' : 'Welcome back',
        lead: up => up ? 'Make a free account to send your order. Then you can follow it, pay and message me, all in one place.' : 'Sign in and your order goes straight to me.',
        done: s => { result = s; d.close(); } }));
    d.addEventListener('close', () => { d.remove(); resolve(result); });
    d.addEventListener('click', ev => { if (ev.target === d) d.close(); });
    document.body.append(d); d.showModal();
  });
}
