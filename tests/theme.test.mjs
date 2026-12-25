/* theme.js is copied, byte for byte, in keys, pays and paste (lucafchala.com's
   copies.yml compares them); the behaviour is tested here. What it pins: the page
   that comes back to the screen without being loaded again (Back button, a tab
   left open) follows the theme and language chosen meanwhile on another site. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const CODE = readFileSync(new URL('../theme.js', import.meta.url), 'utf8');

function page(cookies) {
  const jar = { ...cookies };
  const on = {};
  const add = (type, f) => { (on[type] ||= []).push(f); };
  const document = {
    documentElement: { dataset: {}, lang: '' },
    hidden: false,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: add,
    get cookie() { return Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '); },
    set cookie(line) { const [k, v] = line.split(';')[0].split('='); jar[k] = v; },
  };
  const window = { matchMedia: () => ({ matches: false }) };
  const ctx = { window, document, addEventListener: add, matchMedia: window.matchMedia, navigator: { language: 'pt-BR' }, location: { hostname: 'keys.lucafchala.com', protocol: 'https:' }, localStorage: { getItem: () => null, setItem() {} } };
  vm.runInNewContext(CODE, ctx);
  return { jar, document, P: window.lfPrefs, fire: (type, ev = {}) => (on[type] || []).forEach((f) => f(ev)), now: () => [document.documentElement.dataset.theme, window.lfPrefs.lang].join(' ') };
}

test('Back button: a page kept whole by the browser follows the new choice', () => {
  const p = page({ lf_theme: 'dark', lf_lang: 'pt' });
  const seen = [];
  p.P.onLang((l) => seen.push(l));
  Object.assign(p.jar, { lf_theme: 'light', lf_lang: 'en' });
  p.fire('pageshow', { persisted: false });
  assert.equal(p.now(), 'dark pt', 'an ordinary load reads the cookies by itself');
  p.fire('pageshow', { persisted: true });
  assert.equal(p.now(), 'light en');
  assert.deepEqual(seen, ['en'], 'the page scripts redraw once');
});

test('a tab left open follows when it comes to the front, not while hidden', () => {
  const p = page({ lf_theme: 'dark', lf_lang: 'pt' });
  Object.assign(p.jar, { lf_theme: 'light', lf_lang: 'en' });
  p.document.hidden = true;
  p.fire('visibilitychange');
  assert.equal(p.now(), 'dark pt');
  p.document.hidden = false;
  p.fire('visibilitychange');
  assert.equal(p.now(), 'light en');
  p.fire('visibilitychange');
  assert.equal(p.now(), 'light en', 'nothing toggles back');
});

test('no cookie, or a strange value, changes nothing', () => {
  const p = page({});
  assert.equal(p.now(), 'dark pt');
  p.fire('pageshow', { persisted: true });
  Object.assign(p.jar, { lf_theme: 'blue', lf_lang: 'fr' });
  p.fire('visibilitychange');
  assert.equal(p.now(), 'dark pt');
});
