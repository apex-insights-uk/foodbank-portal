'use strict';

/* Apex Insights demo of a foodbank referral portal.
   Everything is made up and kept in memory. Nothing is sent or saved.
   Phone numbers use Ofcom's drama ranges (07700 900xxx, 01632 960xxx).
   Postcodes use the made-up "DM0" area. */

const CALL_NUMBER = '01632 960123';
const NO_REPLY = `Don't reply to this number. Call ${CALL_NUMBER}.`;
const HOUR = 36e5;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const FORM = {
  pack: [
    ['single', 'Just me', 'Single (1)'],
    ['couple', 'Two adults', 'Couple (2)'],
    ['small', 'Family of 3 or 4', 'Small family (3 to 4)'],
    ['large', 'Family of 5 or 6', 'Large family (5 to 6)'],
    ['kettle', 'I only have a kettle (1 or 2 people)', 'Kettle pack (1 to 2)'],
  ],
  baby: ['Baby milk', 'Baby food', 'Wipes', 'Baby toiletries', 'Nappies'],
  diet: ['Vegetarian', 'Vegan', 'Halal'],
  allergy: ['Gluten', 'Lactose', 'Nuts'],
  drink: ['Tea', 'Coffee'],
  toiletries: ['Shampoo', 'Conditioner', 'Shower gel', 'Deodorant (men)', 'Deodorant (women)', 'Toothpaste', 'Toothbrushes', 'Razors', 'Shaving foam or gel'],
  sanitary: ['Pads', 'Reusable pads', 'Incontinence pads', 'Tampons', 'Menstrual cup (small)', 'Menstrual cup (large)'],
  household: ['Cloth', 'Cleaning spray or wipes', 'Fabric conditioner', 'Tissues or kitchen roll', 'Tin opener', 'Washing-up liquid', 'Soap powder', 'Toilet cleaner'],
  pet: ['Wet', 'Dry', 'Any'],
  extras: ['Swim or gymnastics voucher', 'Barbering voucher'],
};

/* Made-up totals for the items report, standing in for earlier weeks. */
const PAST_FORMS = 38;
const PAST_COUNTS = {
  'Tea': 29, 'Coffee': 17, 'Toothpaste': 24, 'Shower gel': 21, 'Shampoo': 19, 'Deodorant (women)': 12,
  'Deodorant (men)': 10, 'Washing-up liquid': 22, 'Soap powder': 20, 'Tin opener': 6, 'Pads': 14,
  'Nappies': 7, 'Baby milk': 4, 'Vegetarian': 5, 'Halal': 6, 'Gluten': 2, 'Cat food': 5, 'Dog food': 8,
  'Barbering voucher': 3, 'Swim or gymnastics voucher': 4, 'Toilet cleaner': 16, 'Tissues or kitchen roll': 13,
};
const PAST_COMMENTS = [
  { text: "Our cooker is broken, so things that don't need an oven would help.", when: '3 days ago' },
  { text: 'No pork please.', when: '4 days ago' },
  { text: 'My son is 4. Any snacks for him would be great.', when: '6 days ago' },
  { text: 'I finish work at 2 on Fridays. Is there anything later?', when: '9 days ago' },
];

let S;
const $ = (sel) => document.querySelector(sel);

/* ---------- helpers ---------- */

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const pad = (n) => String(n).padStart(2, '0');
const uid = () => Math.random().toString(36).slice(2, 10);
const token = () => Array.from({ length: 12 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
const normPostcode = (p) => String(p || '').replace(/\s+/g, '').toUpperCase();
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDay = (d) => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
const fmtLongDay = (d) => `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
const fmtClock = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
function fmtTime(t) {
  const [h, m] = t.split(':').map(Number);
  if (h === 12 && m === 0) return '12 noon';
  const suffix = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 || 12;
  return m ? `${h12}.${pad(m)}${suffix}` : `${h12}${suffix}`;
}
function at(dateIso, time) {
  const d = fromIso(dateIso);
  const [h, m] = time.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d;
}
function ago(ts) {
  const h = Math.round((Date.now() - ts) / HOUR);
  if (h < 1) return 'just now';
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
const centre = (id) => S.centres.find((c) => c.id === id);
const rec = (id) => S.records.find((r) => r.id === id);
const isClosed = (centreId, date) => S.closures.find((c) => c.centreId === centreId && c.date === date);
const linkUrl = (r) => `https://forms.example.org/p/${r.token}`;

function sessionLabel(s, withCentre = true) {
  const base = `${fmtDay(fromIso(s.date))}, ${fmtTime(s.start)} to ${fmtTime(s.end)}`;
  return withCentre ? `${base}, ${centre(s.centreId).name}` : base;
}
function makeSession(centreId, date, idx) {
  const h = centre(centreId).hours[idx];
  return { key: `${centreId}|${date}|${idx}`, centreId, date, start: h.start, end: h.end, ts: +at(date, h.start) };
}
function sessionFromKey(key) {
  const [centreId, date, idx] = key.split('|');
  return makeSession(centreId, date, Number(idx));
}
/* Sessions a recipient can pick: at least 24 hours away, not on a closed day. */
function bookable() {
  const out = [];
  const base = startOfDay(new Date());
  for (let i = 0; i < 15; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const date = isoDate(d);
    S.centres.forEach((c) => c.hours.forEach((h, idx) => {
      if (h.day !== d.getDay() || isClosed(c.id, date)) return;
      const s = makeSession(c.id, date, idx);
      if (s.ts - Date.now() >= 24 * HOUR) out.push(s);
    }));
  }
  return out.sort((a, b) => a.ts - b.ts);
}
/* First session of a centre a set number of days or more ahead (negative looks back). */
function findSession(centreId, fromDays, step = 1) {
  const base = startOfDay(new Date());
  for (let i = 0; i < 14; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + fromDays + i * step);
    const idx = centre(centreId).hours.findIndex((h) => h.day === d.getDay());
    if (idx > -1) {
      const s = makeSession(centreId, isoDate(d), idx);
      if (step > 0 || s.ts < Date.now() - 2 * HOUR) return s;
    }
  }
  return null;
}
function loadPref(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
}
function savePref(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* private window, fine */ }
}

/* ---------- seed data ---------- */

function answers(extra) {
  return Object.assign({
    name: '', postcode: '', pack: 'single', kids: false, book: false, baby: [], nappy: '', diet: [], dietOther: '',
    allergy: [], allergyOther: '', bbd: 'Yes', drink: ['Tea'], sugar: 'Yes', toiletries: [], sanitary: [], household: [],
    cat: '', dog: '', extras: [], session: '', comments: '',
  }, extra);
}
function record(extra) {
  return Object.assign({
    id: uid(), code: '', mobile: '', postcode: '', delivery: false, address: '', status: 'waiting', sentAt: Date.now(),
    nudged: false, name: '', answers: null, session: null, collected: null, reminded: false, token: token(),
    linkUsed: false, onPhone: false, filledBy: '', fresh: false,
  }, extra);
}

function seed() {
  const now = Date.now();
  S = {
    user: null,
    dash: loadPref('dash', 'board'),
    tableFilter: 'all',
    centres: [
      { id: 'c1', name: 'Riverside Hall', address: '4 Riverside Road', hours: [{ day: 1, start: '10:00', end: '12:00' }, { day: 4, start: '13:00', end: '15:00' }] },
      { id: 'c2', name: 'Mill Lane Church', address: 'Mill Lane', hours: [{ day: 2, start: '10:00', end: '12:00' }, { day: 5, start: '10:00', end: '12:00' }] },
      { id: 'c3', name: 'Station Road Community Centre', address: '21 Station Road', hours: [{ day: 3, start: '14:00', end: '16:00' }, { day: 6, start: '10:00', end: '12:00' }] },
      { id: 'c4', name: 'Orchard Library', address: '2 Orchard Place', hours: [{ day: 1, start: '13:00', end: '15:00' }, { day: 5, start: '13:30', end: '15:30' }] },
    ],
    closures: [],
    records: [],
    emails: [],
    openEmail: null,
    search: '',
    nextCode: 412,
    phone: { screen: 'messages', open: null, submitted: null, messages: [], unread: 0 },
  };

  const closedSession = findSession('c2', 3);
  S.closures.push({ id: uid(), centreId: 'c2', date: closedSession.date, reason: 'Funeral' });

  const alex = record({ code: 'DEMO-0399', mobile: '07700 900399', postcode: 'DM0 3AA', status: 'booked', sentAt: now - 30 * HOUR, name: 'Alex M.', filledBy: 'Online form',
    session: findSession('c1', 2), answers: answers({ name: 'Alex M.', pack: 'couple', toiletries: ['Shampoo', 'Toothpaste'], household: ['Washing-up liquid'], drink: ['Tea', 'Coffee'] }) });
  const jamie = record({ code: 'DEMO-0397', mobile: '07700 900397', postcode: 'DM0 5BB', status: 'booked', sentAt: now - 40 * HOUR, name: 'Jamie R.', filledBy: 'Online form',
    session: closedSession, answers: answers({ name: 'Jamie R.', pack: 'small', kids: true, book: true, diet: ['Halal'], sanitary: ['Pads'], baby: ['Nappies', 'Wipes'], nappy: '4', household: ['Washing-up liquid', 'Soap powder'], toiletries: ['Shampoo', 'Toothpaste', 'Toothbrushes'], dog: 'Dry', comments: 'Two of the kids are under 5.' }) });
  const chris = record({ code: 'DEMO-0396', mobile: '07700 900396', postcode: 'DM0 2CD', status: 'booked', delivery: true, address: '8 Example Court, DM0 2CD', sentAt: now - 20 * HOUR, name: 'Chris D.', filledBy: 'Jo (phone call)',
    answers: answers({ name: 'Chris D.', pack: 'kettle', comments: 'Lives alone, no cooker at the moment.' }) });
  const sam = record({ code: 'DEMO-0394', mobile: '07700 900394', postcode: 'DM0 6EF', status: 'booked', sentAt: now - 4 * 24 * HOUR, name: 'Sam T.', filledBy: 'Online form',
    session: findSession('c3', -1, -1), answers: answers({ name: 'Sam T.', dog: 'Dry', household: ['Soap powder'] }) });
  const robin = record({ code: 'DEMO-0401', mobile: '07700 900401', postcode: 'DM0 7XT', status: 'check', sentAt: now - 5 * HOUR, name: 'Robin K.', filledBy: 'Online form',
    session: findSession('c4', 2), answers: answers({ name: 'Robin K.', postcode: 'DM0 7XY', pack: 'large', kids: true, baby: ['Nappies', 'Wipes'], nappy: '4', comments: 'Two of the kids are under 5.' }) });

  S.records.push(
    record({ code: 'DEMO-0405', mobile: '07700 900405', postcode: 'DM0 4AB', sentAt: now - 3 * HOUR }),
    record({ code: 'DEMO-0403', mobile: '07700 900403', postcode: 'DM0 8GH', sentAt: now - 27 * HOUR, nudged: true }),
    robin, alex, jamie, chris, sam,
    record({ code: 'DEMO-0398', mobile: '07700 900398', postcode: 'DM0 1JK', status: 'noreply', sentAt: now - 50 * HOUR, nudged: true }),
    record({ code: 'DEMO-0392', mobile: '07700 900392', postcode: 'DM0 9LM', status: 'noreply', sentAt: now - 74 * HOUR, nudged: true }),
  );
  [alex, jamie, chris, sam, robin].forEach((r) => { r.linkUsed = true; });
  S.emails.push(
    { id: uid(), recId: sam.id, at: sam.sentAt + 2 * HOUR, label: 'New' },
    { id: uid(), recId: jamie.id, at: jamie.sentAt + 3 * HOUR, label: 'New' },
    { id: uid(), recId: chris.id, at: chris.sentAt + HOUR, label: 'Delivery' },
    { id: uid(), recId: alex.id, at: alex.sentAt + 5 * HOUR, label: 'New' },
  );
}

/* ---------- actions ---------- */

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function sendText(r, body, withLink) {
  if (r.mobile === 'No mobile') {
    toast('No mobile, so no text sent');
  } else if (r.onPhone) {
    S.phone.messages.push({ id: uid(), body, link: withLink ? r.id : null, at: Date.now(), fresh: true });
    S.phone.unread += 1;
    toast('Text sent');
  } else {
    toast(`Text sent to ${r.mobile}`);
  }
}
const linkText = (r) => `Hi, please fill in this short form so we can make up your parcel: ${linkUrl(r)} The link works once. ${NO_REPLY}`;
const nudgeText = (r) => `Reminder: your parcel form is still waiting for you: ${linkUrl(r)} ${NO_REPLY}`;
function bookingText(r) {
  if (r.delivery) return `Thanks, we've got your form. We'll call you to arrange a delivery time. ${NO_REPLY}`;
  const c = centre(r.session.centreId);
  return `Your parcel is booked: ${c.name}, ${c.address}, ${fmtDay(fromIso(r.session.date))} between ${fmtTime(r.session.start)} and ${fmtTime(r.session.end)}. It's several bags, so bring a trolley or backpack if you can. ${NO_REPLY}`;
}
function reminderText(r) {
  const c = centre(r.session.centreId);
  return `Reminder: collect your parcel tomorrow between ${fmtTime(r.session.start)} and ${fmtTime(r.session.end)} at ${c.name}, ${c.address}. ${NO_REPLY}`;
}

function makeEmail(r, label) {
  S.emails.push({ id: uid(), recId: r.id, at: Date.now(), label: label || (r.delivery ? 'Delivery' : 'New') });
}
function book(r, label) {
  r.status = 'booked';
  r.collected = null;
  r.reminded = false;
  r.fresh = true;
  makeEmail(r, label);
  sendText(r, bookingText(r));
}

function readPack(form) {
  const fd = new FormData(form);
  const one = (k) => String(fd.get(k) || '').trim();
  const all = (k) => fd.getAll(k).map(String);
  return {
    name: one('name'), postcode: one('postcode'), pack: one('pack'), kids: !!fd.get('kids'), book: !!fd.get('book'),
    baby: all('baby'), nappy: one('nappy'), diet: all('diet'), dietOther: one('dietOther'), allergy: all('allergy'),
    allergyOther: one('allergyOther'), bbd: one('bbd'), drink: all('drink'), sugar: one('sugar'),
    toiletries: all('toiletries'), sanitary: all('sanitary'), household: all('household'), cat: one('cat'), dog: one('dog'),
    extras: all('extras'), session: one('session'), comments: one('comments'),
  };
}

function submitPack(form) {
  const r = rec(form.dataset.id);
  const mode = form.dataset.mode;
  const a = readPack(form);
  const missing = [];
  if (!a.name) missing.push(['name', mode === 'phone' ? 'your name' : 'their name']);
  if (mode === 'phone' && !a.postcode) missing.push(['postcode', 'your postcode']);
  if (!a.pack) missing.push(['pack', 'who the parcel is for']);
  if (!r.delivery && !a.session) missing.push(['session', 'when to collect']);
  const box = form.querySelector('[data-errors]');
  if (missing.length) {
    box.hidden = false;
    box.textContent = `Please add ${missing.map((m) => m[1]).join(', ')}.`;
    const first = form.querySelector(`[name="${missing[0][0]}"]`);
    if (first) first.focus();
    box.scrollIntoView({ block: 'nearest' });
    return;
  }
  r.name = a.name;
  r.answers = a;
  r.linkUsed = true;
  r.filledBy = mode === 'staff' ? `${S.user} (phone call)` : 'Online form';
  if (!r.delivery) r.session = sessionFromKey(a.session);
  if (mode === 'phone' && normPostcode(a.postcode) !== normPostcode(r.postcode)) {
    r.status = 'check';
    r.fresh = true;
    toast('Postcode mismatch: sent to staff to check');
  } else {
    book(r);
  }
  if (mode === 'phone') {
    S.phone.submitted = r.id;
    renderPhone();
  } else {
    closeModal();
    refreshPhone();
  }
  renderStaff();
}

function addReferral(form, fillNow) {
  const fd = new FormData(form);
  const v = (k) => String(fd.get(k) || '').trim();
  const code = v('code').toUpperCase();
  const delivery = !!fd.get('delivery');
  const errors = [];
  if (!code) errors.push('the voucher code');
  if (!v('mobile') && !fillNow) errors.push('a mobile number');
  if (!v('postcode')) errors.push('the postcode');
  if (delivery && !v('address')) errors.push('the delivery address');
  const box = form.querySelector('[data-errors]');
  const dupe = S.records.find((r) => r.code === code);
  if (errors.length || dupe) {
    box.hidden = false;
    box.textContent = dupe ? `${code} is already in the portal (${statusName(dupe)}). Search for it instead.` : `Please add ${errors.join(', ')}.`;
    return;
  }
  const r = record({ code, mobile: v('mobile') || 'No mobile', postcode: v('postcode').toUpperCase(), delivery, address: delivery ? v('address') : '', onPhone: !fillNow, fresh: true });
  S.records.unshift(r);
  S.nextCode += 1;
  closeModal();
  if (!fillNow) sendText(r, linkText(r), true);
  if (route() !== 'dashboard') navigate('#dashboard'); else renderStaff();
  refreshPhone();
  if (fillNow) openFillIn(r);
}

function navigate(hash) {
  history.pushState(null, '', hash);
  S.openEmail = null;
  renderStaff();
  window.scrollTo(0, 0);
}
/* Re-draw the phone only on the messages screen, so a half-filled form is never wiped. */
function refreshPhone() {
  if (S.phone.screen === 'messages') renderPhone();
  else updateBadge();
}
function updateBadge() {
  const badge = $('#fab-badge');
  badge.hidden = !S.phone.unread;
  badge.textContent = S.phone.unread;
}

/* ---------- staff views ---------- */

const STATUS_NAMES = { waiting: 'Waiting', check: 'Waiting', booked: 'Booked', noreply: 'No reply' };
const statusName = (r) => STATUS_NAMES[r.status];
const route = () => (location.hash.replace('#', '') || 'dashboard');
const closedBooking = (r) => r.status === 'booked' && r.session && r.session.ts > Date.now() && isClosed(r.session.centreId, r.session.date);

/* What staff must do, if anything. */
function flagOf(r) {
  if (r.status === 'check') return 'Check postcode';
  if (r.status === 'noreply') return 'Call';
  if (closedBooking(r)) return 'Centre closed';
  if (r.status === 'booked' && r.session && r.session.ts < Date.now() && r.collected === false) return 'Not collected';
  return '';
}
function whereShort(r) {
  if (r.delivery) return r.status === 'booked' ? 'Delivery' : 'Delivery, form not back';
  if (r.session) return `${fmtDay(fromIso(r.session.date))}, ${centre(r.session.centreId).name}`;
  return 'Not booked yet';
}
function subline(r) {
  if (r.status === 'waiting') return `Link sent ${ago(r.sentAt)}${r.nudged ? ', reminded' : ''}`;
  if (r.status === 'noreply') return `Link sent ${ago(r.sentAt)}, no form back`;
  const past = r.session && r.session.ts < Date.now() && r.collected !== false;
  return whereShort(r) + (past ? ', collected' : '');
}

function loginView() {
  return `<div class="login"><form class="login-box" data-form="login">
    <img src="logo.svg" alt="" width="44" height="44" class="login-logo">
    <h1>Sign in</h1>
    <p class="sub">Referral portal</p>
    <div class="field"><label for="email">Work email</label><input type="email" id="email" name="email" value="jo@example.org" autocomplete="off"></div>
    <div class="field"><label for="pw">Password</label><input type="password" id="pw" name="pw" value="demo-password" autocomplete="off"></div>
    <button class="btn" type="submit">Sign in</button>
    <p class="login-note">Demo: just press Sign in.</p>
  </form></div>`;
}

function shell(inner) {
  const now = route();
  const link = (id, label, alias) => `<a href="#${id}" ${now === id || now === alias ? 'aria-current="page"' : ''}>${label}</a>`;
  return `<div class="app">
    <header class="top">
      <a class="brand" href="#dashboard"><img src="logo.svg" alt="" width="26" height="26"><span>Referral portal</span></a>
      <nav class="nav" aria-label="Portal">
        ${link('dashboard', 'Dashboard')}${link('referrals', 'Referrals', 'search')}${link('centres', 'Centres')}${link('items', 'Items')}${link('warehouse', 'Warehouse')}
      </nav>
      <div class="top-right">
        <button type="button" class="btn btn-small" data-action="new">New referral</button>
        <span class="who">${esc(S.user)}</span>
        <button type="button" class="link-btn" data-action="logout">Sign out</button>
      </div>
    </header>
    <main class="main">${inner}</main>
  </div>`;
}

function row(r, sub) {
  const flag = flagOf(r);
  return `<button type="button" class="row${r.fresh ? ' is-new' : ''}" data-action="open" data-id="${r.id}">
    <span class="row-main"><span class="row-name">${esc(r.name || r.code)}</span><span class="row-sub">${esc(sub || subline(r))}</span></span>
    <span class="row-side">${flag ? `<span class="flag">${flag}</span>` : ''}${r.name ? `<span class="row-code">${esc(r.code)}</span>` : ''}</span>
  </button>`;
}
const rowsOf = (list) => `<div class="rows">${list.map((r) => row(r)).join('')}</div>`;

function groups() {
  const waiting = S.records.filter((r) => r.status === 'waiting' || r.status === 'check')
    .sort((a, b) => (b.status === 'check') - (a.status === 'check') || b.sentAt - a.sentAt);
  const booked = S.records.filter((r) => r.status === 'booked')
    .sort((a, b) => !!closedBooking(b) - !!closedBooking(a) || (a.session ? a.session.ts : 9e15) - (b.session ? b.session.ts : 9e15));
  const noreply = S.records.filter((r) => r.status === 'noreply').sort((a, b) => a.sentAt - b.sentAt);
  return { waiting, booked, noreply };
}

/* Design A: three columns by status. */
function boardView() {
  const g = groups();
  const col = (key, title, list, empty) => `<section class="col">
    <header class="col-head"><span class="dot dot-${key}"></span><h2>${title}</h2><span class="n">${list.length}</span></header>
    ${list.length ? rowsOf(list) : `<p class="empty">${empty}</p>`}
  </section>`;
  return `<div class="board">
    ${col('waiting', 'Waiting', g.waiting, 'No one waiting')}
    ${col('booked', 'Booked', g.booked, 'No bookings yet')}
    ${col('noreply', 'No reply', g.noreply, 'No one to call')}
  </div>`;
}

/* Design B: what needs doing, then the week as it happens. */
function todayView() {
  const now = Date.now();
  const order = { 'Check postcode': 0, 'Centre closed': 1, 'Not collected': 2, 'Call': 3 };
  const needs = S.records.filter(flagOf).sort((a, b) => order[flagOf(a)] - order[flagOf(b)] || a.sentAt - b.sentAt);
  const upcoming = S.records.filter((r) => r.status === 'booked' && r.session && r.session.ts >= now && !closedBooking(r)).sort((a, b) => a.session.ts - b.session.ts);
  const deliveries = S.records.filter((r) => r.status === 'booked' && r.delivery);
  const waiting = S.records.filter((r) => r.status === 'waiting').sort((a, b) => b.sentAt - a.sentAt);
  const recent = S.records.filter((r) => r.status === 'booked' && r.session && r.session.ts < now && r.collected !== false).sort((a, b) => b.session.ts - a.session.ts);
  const days = [];
  upcoming.forEach((r) => {
    let d = days.find((x) => x.date === r.session.date);
    if (!d) { d = { date: r.session.date, list: [] }; days.push(d); }
    d.list.push(r);
  });
  const section = (title, count, body) => `<section class="agenda-section"><header class="col-head"><h2>${title}</h2><span class="n">${count}</span></header>${body}</section>`;
  const timed = (r) => row(r, `${centre(r.session.centreId).name}, ${fmtTime(r.session.start)} to ${fmtTime(r.session.end)}`);
  return `<div class="agenda">
    <div class="agenda-col">
      ${section('Needs you', needs.length, needs.length ? rowsOf(needs) : '<p class="empty">Nothing needs you right now.</p>')}
      ${waiting.length ? section('Waiting for a form', waiting.length, rowsOf(waiting)) : ''}
    </div>
    <div class="agenda-col">
      ${section('Collections', upcoming.length, days.length ? days.map((d) => `<h3 class="day">${fmtDay(fromIso(d.date))}</h3><div class="rows">${d.list.map(timed).join('')}</div>`).join('') : '<p class="empty">No collections booked.</p>')}
      ${deliveries.length ? section('Deliveries to arrange', deliveries.length, rowsOf(deliveries)) : ''}
      ${recent.length ? section('Collected', recent.length, rowsOf(recent)) : ''}
    </div>
  </div>`;
}

/* Design C: one table with filter tabs. */
function tableRows(list, empty) {
  if (!list.length) return `<p class="empty">${empty}</p>`;
  return `<div class="table-wrap"><table class="list">
    <thead><tr><th>Name</th><th>Voucher</th><th>Status</th><th>Collection</th><th>Link sent</th></tr></thead>
    <tbody>${list.map((r) => {
      const flag = flagOf(r);
      return `<tr data-action="open" data-id="${r.id}" tabindex="0" class="${r.fresh ? 'is-new' : ''}">
        <td>${r.name ? esc(r.name) : '<span class="note">No name yet</span>'}</td>
        <td class="num">${esc(r.code)}</td>
        <td><span class="status"><span class="dot dot-${r.status}"></span>${statusName(r)}</span>${flag ? `<span class="flag">${flag}</span>` : ''}</td>
        <td>${esc(whereShort(r))}</td>
        <td>${ago(r.sentAt)}${r.nudged ? ', reminded' : ''}</td>
      </tr>`;
    }).join('')}</tbody>
  </table></div>`;
}
function tableView() {
  const order = { check: 0, noreply: 1, waiting: 2, booked: 3 };
  const all = S.records.slice().sort((a, b) => order[a.status] - order[b.status] || b.sentAt - a.sentAt);
  const filters = [
    ['all', 'All', all],
    ['needs', 'Needs action', all.filter(flagOf)],
    ['waiting', 'Waiting', all.filter((r) => r.status === 'waiting' || r.status === 'check')],
    ['booked', 'Booked', all.filter((r) => r.status === 'booked')],
    ['noreply', 'No reply', all.filter((r) => r.status === 'noreply')],
  ];
  const current = filters.find((f) => f[0] === S.tableFilter) || filters[0];
  return `<div class="tabs" role="tablist">${filters.map(([k, label, list]) =>
    `<button type="button" role="tab" aria-selected="${k === current[0]}" data-action="filter" data-filter="${k}">${label}<span class="n">${list.length}</span></button>`).join('')}</div>
    ${tableRows(current[2], 'No one here.')}`;
}

function dashboardView() {
  const g = groups();
  const sub = S.dash === 'today'
    ? fmtLongDay(new Date())
    : `${g.waiting.length} waiting, ${g.booked.length} booked, ${g.noreply.length} to call.`;
  const views = { board: boardView, today: todayView, table: tableView };
  return shell(`<div class="page-head"><div><h1>Dashboard</h1><p>${sub}</p></div></div>${(views[S.dash] || boardView)()}`);
}

function referralsView() {
  const q = S.search.toLowerCase().replace(/\s+/g, '');
  const list = S.records.filter((r) => !q || [r.name, r.code, r.mobile, r.postcode].join('|').toLowerCase().replace(/\s+/g, '').includes(q))
    .sort((a, b) => b.sentAt - a.sentAt);
  return shell(`
    <div class="page-head"><div><h1>Referrals</h1><p>Everyone who has been referred.</p></div></div>
    <div class="field search-field"><input type="search" id="q" data-search value="${esc(S.search)}" placeholder="Name, voucher, mobile or postcode" aria-label="Search"></div>
    <div id="results">${tableRows(list, `No one matches "${esc(S.search)}".`)}</div>`);
}

function centresView() {
  const rows = S.centres.map((c) => `<tr><td>${esc(c.name)}<br><span class="note">${esc(c.address)}</span></td>
    <td>${c.hours.map((h) => `${DAY_NAMES[h.day]}, ${fmtTime(h.start)} to ${fmtTime(h.end)}`).join('<br>')}</td></tr>`).join('');
  const closures = S.closures.slice().sort((a, b) => a.date.localeCompare(b.date));
  return shell(`
    <div class="page-head"><div><h1>Centres</h1><p>The form only offers sessions that are open.</p></div></div>
    <div class="split">
      <div class="table-wrap"><table><thead><tr><th>Centre</th><th>Open every week</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div>
        <h2>Close a centre for a day</h2>
        <form class="form-grid" data-form="closure" novalidate>
          <p class="form-error" data-errors hidden></p>
          <div class="field"><label for="cl-centre">Centre</label><select id="cl-centre" name="centre">${S.centres.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="cl-date">Date</label><input type="date" id="cl-date" name="date" min="${isoDate(new Date())}"></div>
          <div class="field"><label for="cl-reason">Reason</label><input type="text" id="cl-reason" name="reason" placeholder="For example, a funeral"><span class="hint">Staff see this. Recipients don't.</span></div>
          <div class="form-actions"><button class="btn" type="submit">Add closure</button></div>
        </form>
        <ul class="closure-list">${closures.map((c) => `<li><span>${esc(centre(c.centreId).name)}<small>${fmtDay(fromIso(c.date))}, ${esc(c.reason.toLowerCase())}</small></span>
          <button type="button" class="link-btn" data-action="unclose" data-id="${c.id}">Remove</button></li>`).join('')}</ul>
      </div>
    </div>`);
}

function itemCounts() {
  const counts = Object.assign({}, PAST_COUNTS);
  const add = (k) => { counts[k] = (counts[k] || 0) + 1; };
  const done = S.records.filter((r) => r.answers);
  done.forEach((r) => {
    const a = r.answers;
    ['baby', 'diet', 'allergy', 'drink', 'toiletries', 'sanitary', 'household', 'extras'].forEach((k) => a[k].forEach(add));
    if (a.cat) add('Cat food');
    if (a.dog) add('Dog food');
  });
  return { counts, forms: PAST_FORMS + done.length };
}
function itemsView() {
  const { counts, forms } = itemCounts();
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 14);
  const max = top[0][1];
  const comments = S.records.filter((r) => r.answers && r.answers.comments).map((r) => ({ text: r.answers.comments, when: ago(r.sentAt) })).concat(PAST_COMMENTS);
  return shell(`
    <div class="page-head"><div><h1>Items</h1><p>How often each item is asked for, from ${forms} forms.</p></div></div>
    <div class="split">
      <ol class="bars">${top.map(([k, n]) => `<li class="bar-row"><span>${esc(k)}</span><span class="bar-track"><span class="bar-fill" style="width:${Math.round((n / max) * 100)}%"></span></span><span class="bar-n">${n}</span></li>`).join('')}</ol>
      <div><h2>What people wrote</h2>
        <ul class="quotes">${comments.map((c) => `<li>${esc(c.text)}<small>${esc(c.when)}</small></li>`).join('')}</ul></div>
    </div>`);
}

/* The parcel answers as label and value pairs. With all=false, only what was asked for. */
function answerRows(r, all) {
  const a = r.answers;
  const pack = FORM.pack.find((p) => p[0] === a.pack);
  const join = (arr) => arr.filter(Boolean).join(', ');
  const rows = [
    ['Pack', pack ? pack[2] : '', 'Not given'],
    ['Children', a.kids ? `Yes${a.book ? ', add a book' : ''}` : '', 'No'],
    ['Baby', join(a.baby.map((b) => (b === 'Nappies' && a.nappy ? `Nappies (size ${a.nappy})` : b))), 'None'],
    ['Diet', join(a.diet.concat([a.dietOther])), 'None'],
    ['Allergies', join(a.allergy.concat([a.allergyOther])), 'None'],
    ['Past best before', a.bbd === 'Yes' ? 'OK' : a.bbd === 'No' ? 'No' : '', 'Not answered'],
    ['Tea or coffee', join(a.drink), 'None'],
    ['Sugar', a.sugar, 'Not answered'],
    ['Toiletries', join(a.toiletries), 'None'],
    ['Period and continence', join(a.sanitary), 'None'],
    ['Household, no bleach', join(a.household), 'None'],
    ['Pet food', join([a.cat ? `Cat, ${a.cat.toLowerCase()}` : '', a.dog ? `Dog, ${a.dog.toLowerCase()}` : '']), 'None'],
    ['Vouchers', join(a.extras), 'None'],
  ];
  return all ? rows.map(([k, v, blank]) => [k, v || blank]) : rows.filter(([, v]) => v).map(([k, v]) => [k, v]);
}

/* The one-page sheet the warehouse prints. */
function printSheet(r, email) {
  const a = r.answers;
  const sent = new Date(email.at);
  const when = r.delivery
    ? `<strong>Delivery</strong>${esc(r.address)}`
    : `<strong>Collection</strong>${esc(fmtDay(fromIso(r.session.date)))}, ${fmtTime(r.session.start)} to ${fmtTime(r.session.end)}<br>${esc(centre(r.session.centreId).name)}, ${esc(centre(r.session.centreId).address)}`;
  return `<article class="sheet">
    <header class="sheet-head">
      <div><p class="sheet-code">${esc(r.code)}</p><h2>${esc(a.name)}</h2><p>${esc(r.mobile)}, ${esc(r.postcode)}</p></div>
      <p class="sheet-when">${when}</p>
    </header>
    <dl class="sheet-grid">${answerRows(r, true).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <p class="sheet-comments"><span>Comments</span>${a.comments ? esc(a.comments) : 'None'}</p>
    <footer class="sheet-foot">
      <p>Toilet roll, soap and masks go in every pack. Filled in by ${esc(r.filledBy)}, ${fmtDay(sent)} ${fmtClock(sent)}.</p>
      <p class="sheet-blanks"><span>Packed by<i></i></span><span>Delivery attempt 1<i></i></span><span>Delivery attempt 2<i></i></span></p>
    </footer>
  </article>`;
}
function emailSubject(e) {
  const r = rec(e.recId);
  const where = r.delivery ? 'Delivery' : `${centre(r.session.centreId).name}, ${fmtDay(fromIso(r.session.date))}`;
  return `${e.label === 'Rebooked' ? 'Rebooked: ' : ''}Parcel ${r.code}, ${where}`;
}
function warehouseView() {
  const emails = S.emails.slice().sort((a, b) => b.at - a.at);
  const open = S.emails.find((e) => e.id === S.openEmail);
  if (open) {
    const r = rec(open.recId);
    const when = new Date(open.at);
    return shell(`
      <div class="page-head"><h1>Warehouse email</h1>
        <div class="actions"><button type="button" class="btn btn-quiet" data-action="print">Open the PDF</button><button type="button" class="btn btn-quiet" data-action="mail-back">All emails</button></div></div>
      <div class="email-head">
        <span><b>To</b> warehouse@example.org</span>
        <span><b>Sent</b> ${fmtDay(when)}, ${fmtClock(when)}</span>
        <span><b>Subject</b> ${esc(emailSubject(open))}</span>
        <span><b>Attached</b> parcel-${esc(r.code)}.pdf, the sheet below on one page</span>
      </div>
      ${printSheet(r, open)}`);
  }
  return shell(`
    <div class="page-head"><div><h1>Warehouse</h1><p>Each booking emails the warehouse a one-page sheet, in the body and as a PDF.</p></div></div>
    <div class="mail-list">${emails.map((e) => `<button type="button" class="mail-item" data-action="mail" data-id="${e.id}">
      <span>${esc(emailSubject(e))}</span><small>${ago(e.at)}</small></button>`).join('')}</div>`);
}

function syncSwitch() {
  document.querySelectorAll('[data-action="dash"]').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.dash === S.dash); });
}
function renderStaff() {
  const root = $('#staff-root');
  if (!S.user) { root.innerHTML = loginView(); return; }
  const views = { dashboard: dashboardView, referrals: referralsView, search: referralsView, centres: centresView, items: itemsView, warehouse: warehouseView };
  const r = route();
  root.innerHTML = (views[r] || dashboardView)();
  S.records.forEach((x) => { x.fresh = false; });
  if (r === 'new') openNew();
}

/* ---------- side panel ---------- */

function openModal(title, sub, body) {
  $('#modal-root').innerHTML = `<div class="modal-head"><div><h2 id="modal-title">${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>
    <button type="button" class="btn btn-small btn-quiet" data-action="modal-close">Close</button></div>
    <div class="modal-body">${body}</div>`;
  const d = $('#modal');
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
function closeModal() { const d = $('#modal'); if (d.open) d.close(); }

function referralForm() {
  return `<form class="form-grid" data-form="referral" novalidate>
    <p class="form-error" data-errors hidden></p>
    <div class="field"><label for="code">Voucher code</label><input type="text" id="code" name="code" value="DEMO-0${S.nextCode}" autocomplete="off"></div>
    <div class="field"><label for="mobile">Mobile</label><input type="tel" id="mobile" name="mobile" value="07700 900${S.nextCode}" autocomplete="off"></div>
    <div class="field"><label for="postcode">Postcode</label><input type="text" id="postcode" name="postcode" value="DM0 4QR" autocomplete="off"><span class="hint">The form asks for it again as a check.</span></div>
    <label class="check"><input type="checkbox" name="delivery" data-toggle="address-box"><span>Deliver it, they can't get to a centre</span></label>
    <div class="field" id="address-box" hidden><label for="address">Delivery address</label><textarea id="address" name="address" rows="2"></textarea></div>
    <div class="form-actions">
      <button class="btn" type="submit">Send the form link</button>
      <button class="btn btn-quiet" type="button" data-action="fill-now">Fill in for them now</button>
    </div>
  </form>`;
}
function openNew() {
  openModal('New referral', 'They get a text with a link to the form.', referralForm());
  const code = $('#modal #code');
  if (code) code.focus();
}
function openFillIn(r) {
  openModal(`Fill in for ${esc(r.code)}`, `On the phone with them. Mobile ${esc(r.mobile)}.`, packForm(r, 'staff'));
}
function detail(r) {
  const btn = (action, label, kind = 'btn-quiet') => `<button type="button" class="btn btn-small ${kind}" data-action="${action}" data-id="${r.id}">${label}</button>`;
  const facts = [
    ['Voucher', r.code], ['Mobile', r.mobile], ['Postcode', r.postcode],
    r.delivery ? ['Delivery', r.address] : ['Collection', r.session ? sessionLabel(r.session) : 'Not booked yet'],
    ['Link sent', ago(r.sentAt) + (r.nudged ? ', reminder sent' : '')],
    ['Filled in by', r.filledBy || 'Not yet'],
  ];
  let note = '';
  let actions = '';
  if (r.status === 'waiting') {
    actions = btn('fill', 'Fill in for them', '') + btn('time', r.nudged ? 'Demo: 48 hours pass' : 'Demo: 24 hours pass', 'btn-demo');
  } else if (r.status === 'check') {
    note = `The postcode on the form (${esc(r.answers.postcode)}) doesn't match the referral (${esc(r.postcode)}). It hasn't gone to the warehouse yet.`;
    actions = btn('approve', 'Checked, send to warehouse', '');
  } else if (r.status === 'noreply') {
    note = 'No form after 48 hours, so no more texts go out. Give them a call.';
    actions = btn('fill', 'Fill in for them', '') + btn('resend', 'Send link again');
  } else if (!r.delivery) {
    const past = r.session.ts < Date.now();
    const closed = closedBooking(r);
    if (closed) {
      note = `${esc(centre(r.session.centreId).name)} is closed that day (${esc(closed.reason.toLowerCase())}). Rebook them.`;
      actions = btn('rebook', 'Rebook', '');
    } else if (past && r.collected === false) {
      actions = btn('rebook', 'Rebook', '');
    } else if (past) {
      note = 'Counts as collected unless you mark it.';
      actions = btn('missed', 'Mark not collected');
    } else {
      actions = btn('rebook', 'Rebook') + (r.reminded ? '' : btn('remind', 'Demo: day before', 'btn-demo'));
    }
  }
  const parcel = r.answers ? answerRows(r, false) : [];
  return `<dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    ${note ? `<p class="callout">${note}</p>` : ''}
    ${actions ? `<div class="actions">${actions}</div>` : ''}
    ${r.answers ? `<h3 class="section-title">Parcel</h3><dl class="facts">${parcel.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${r.answers.comments ? `<p class="quote">${esc(r.answers.comments)}</p>` : ''}` : ''}`;
}
function openRecord(r) {
  openModal(esc(r.name || r.code), `<span class="dot dot-${r.status}"></span>${statusName(r)}${flagOf(r) ? `, ${flagOf(r).toLowerCase()}` : ''}`, detail(r));
}
function openRebook(r) {
  const options = bookable().filter((s) => !r.session || s.key !== r.session.key);
  openModal(`Rebook ${esc(r.name || r.code)}`, r.session ? `Now ${esc(sessionLabel(r.session))}` : '', `
    <form class="form-grid" data-form="rebook" data-id="${r.id}">
      <div class="field"><label for="rb">New day and place</label><select id="rb" name="session">${options.map((s) => `<option value="${s.key}">${esc(sessionLabel(s))}</option>`).join('')}</select>
      <span class="hint">They get a new booking text, and the warehouse gets an updated sheet.</span></div>
      <div class="form-actions"><button class="btn" type="submit">Rebook</button></div>
    </form>`);
}

/* ---------- pack form (phone and staff) ---------- */

function packForm(r, mode) {
  const phone = mode === 'phone';
  const id = (n) => `${mode}-${n}`;
  const checks = (name, opts) => `<div class="checks">${opts.map((o) => `<label class="check"><input type="checkbox" name="${name}" value="${esc(o)}"><span>${esc(o)}</span></label>`).join('')}</div>`;
  const yesno = (name) => `<div class="inline">${['Yes', 'No'].map((v) => `<label class="check"><input type="radio" name="${name}" value="${v}"><span>${v}</span></label>`).join('')}</div>`;
  const pet = (name, label) => `<div class="field"><label for="${id(name)}">${label}</label><select id="${id(name)}" name="${name}"><option value="">No, thanks</option>${FORM.pet.map((p) => `<option>${p}</option>`).join('')}</select></div>`;
  const sessions = r.delivery ? [] : bookable();
  return `<form class="pack" data-form="pack" data-id="${r.id}" data-mode="${mode}" novalidate>
    <p class="form-error" data-errors hidden></p>
    <div class="field"><label for="${id('name')}">${phone ? 'Your name' : 'Their name'}</label><input type="text" id="${id('name')}" name="name" autocomplete="${phone ? 'name' : 'off'}" value="${phone ? '' : esc(r.name)}">
      ${phone ? '<span class="hint">So the centre can find your parcel.</span>' : ''}</div>
    ${phone ? `<div class="field"><label for="${id('postcode')}">Your postcode</label><input type="text" id="${id('postcode')}" name="postcode" autocomplete="postal-code"><span class="hint">To check this form is yours.</span></div>` : ''}
    <fieldset><legend>Who is the parcel for?</legend><div class="checks one-col">${FORM.pack.map(([v, l]) => `<label class="check"><input type="radio" name="pack" value="${v}"><span>${esc(l)}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Children</legend>
      <label class="check"><input type="checkbox" name="kids" value="yes"><span>There are children at home</span></label>
      <label class="check"><input type="checkbox" name="book" value="yes"><span>Add a children's book</span></label></fieldset>
    <fieldset><legend>Baby items</legend>${checks('baby', FORM.baby)}
      <div class="field"><label for="${id('nappy')}">Nappy size</label><select id="${id('nappy')}" name="nappy"><option value="">Not needed</option>${[1, 2, 3, 4, 5, 6, 7].map((n) => `<option>${n}</option>`).join('')}</select></div></fieldset>
    <fieldset><legend>Diet</legend>${checks('diet', FORM.diet)}<input type="text" name="dietOther" placeholder="Anything else" aria-label="Other diet"></fieldset>
    <fieldset><legend>Allergies</legend>${checks('allergy', FORM.allergy)}<input type="text" name="allergyOther" placeholder="Any other allergy" aria-label="Other allergy"></fieldset>
    <fieldset><legend>Food past its best before date</legend><p class="legend-hint">It's still safe to eat. Is that OK?</p>${yesno('bbd')}</fieldset>
    <fieldset><legend>Tea or coffee</legend>${checks('drink', FORM.drink)}<p class="legend-hint">Sugar?</p>${yesno('sugar')}</fieldset>
    <p class="note">Toilet roll and soap go in every parcel. We add the items below if we have them.</p>
    <fieldset><legend>Toiletries</legend>${checks('toiletries', FORM.toiletries)}</fieldset>
    <fieldset><legend>Period and continence products</legend>${checks('sanitary', FORM.sanitary)}</fieldset>
    <fieldset><legend>Household</legend>${checks('household', FORM.household)}</fieldset>
    <fieldset><legend>Pet food</legend>${pet('cat', 'Cat food')}${pet('dog', 'Dog food')}</fieldset>
    <fieldset><legend>Vouchers</legend>${checks('extras', FORM.extras)}</fieldset>
    ${r.delivery
      ? `<p class="note">${phone ? "We'll deliver your parcel. We'll call you to arrange a time." : `Delivery to ${esc(r.address)}. Arrange a time on the call.`}</p>`
      : `<div class="field"><label for="${id('session')}">${phone ? 'When can you collect?' : 'Collection'}</label><select id="${id('session')}" name="session"><option value="">Choose a day and place</option>${sessions.map((s) => `<option value="${s.key}">${esc(sessionLabel(s))}</option>`).join('')}</select>
        <span class="hint">Only days at least 24 hours away are shown. Come any time in the opening hours. It's several bags, so bring a trolley or backpack if you can.</span></div>`}
    <div class="field"><label for="${id('comments')}">${phone ? 'Anything else we should know?' : 'Comments'}</label><textarea id="${id('comments')}" name="comments"></textarea></div>
    ${phone ? `<p class="privacy">We only use your answers to make up your parcel and arrange ${r.delivery ? 'delivery' : 'collection'}. Only the staff and volunteers who need them can see them. To ask about your data, call ${CALL_NUMBER}.</p>` : ''}
    <button class="btn" type="submit">${phone ? 'Send my form' : 'Book it'}</button>
  </form>`;
}

/* ---------- phone ---------- */

function phoneVisible() {
  return window.matchMedia('(min-width: 1181px)').matches || $('#phone-wrap').classList.contains('is-open');
}
function statusBar() {
  return `<div class="status-bar"><span>${fmtClock(new Date())}</span><span>5G</span></div>`;
}
function renderPhone() {
  const p = S.phone;
  const root = $('#phone-root');
  if (p.screen === 'messages') {
    const msgs = p.messages.map((m) => {
      const t = new Date(m.at);
      const body = m.link ? esc(m.body).replace(esc(linkUrl(rec(m.link))), `<a href="#" data-action="open-link" data-id="${m.link}">${esc(linkUrl(rec(m.link)))}</a>`) : esc(m.body);
      const html = `<div class="bubble${m.fresh ? ' is-new' : ''}">${body}</div><span class="bubble-time">${fmtClock(t)}</span>`;
      m.fresh = false;
      return html;
    }).join('');
    root.innerHTML = `${statusBar()}
      <div class="msg-head"><div class="msg-avatar" aria-hidden="true">P</div><p>Parcel booking</p><small>Text message</small></div>
      <div class="thread" id="thread">${msgs || '<p class="thread-empty">No texts yet. Add a new referral on the staff side and the text arrives here.</p>'}</div>
      <p class="no-reply-bar">This sender can't receive replies.</p>`;
    const th = $('#thread');
    th.scrollTop = th.scrollHeight;
    if (phoneVisible()) p.unread = 0;
  } else {
    const r = rec(p.open);
    let page;
    if (p.submitted === r.id) {
      page = r.status === 'check'
        ? `<div class="page-done"><div class="mark is-grey" aria-hidden="true">i</div><h1>Thanks, ${esc(r.name)}</h1><p>We need to check one detail before we make up your parcel. We'll call you on ${esc(r.mobile)}.</p></div>`
        : r.delivery
          ? `<div class="page-done"><div class="mark" aria-hidden="true">✓</div><h1>Thanks, ${esc(r.name)}</h1><p>We've got your form. We'll call you to arrange a delivery time.</p></div>`
          : `<div class="page-done"><div class="mark" aria-hidden="true">✓</div><h1>You're booked, ${esc(r.name)}</h1><p><strong>${esc(sessionLabel(r.session, false))}</strong><br>${esc(centre(r.session.centreId).name)}, ${esc(centre(r.session.centreId).address)}</p><p>We've sent you a text with these details. Bring a trolley or backpack if you can.</p></div>`;
    } else if (r.linkUsed) {
      page = `<div class="page-done"><div class="mark is-grey" aria-hidden="true">!</div><h1>This form has already been sent</h1><p>If anything has changed, call ${CALL_NUMBER}.</p></div>`;
    } else {
      page = `<h1>Your parcel form</h1><p class="lead">Tick what you need${r.delivery ? '' : ', then pick when to collect'}.</p>${packForm(r, 'phone')}`;
    }
    root.innerHTML = `${statusBar()}
      <div class="browser-bar"><button type="button" class="back" data-action="phone-back">Messages</button><span class="url">${esc(linkUrl(r).replace('https://', ''))}</span></div>
      <div class="page">${page}</div>`;
  }
  updateBadge();
}

/* ---------- events ---------- */

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const r = el.dataset.id ? rec(el.dataset.id) : null;
  switch (el.dataset.action) {
    case 'reset':
      closeModal();
      seed();
      history.pushState(null, '', location.pathname);
      renderStaff();
      renderPhone();
      syncSwitch();
      toast('Demo reset');
      break;
    case 'dash':
      S.dash = el.dataset.dash;
      savePref('dash', S.dash);
      syncSwitch();
      if (S.user && route() === 'dashboard') renderStaff();
      break;
    case 'filter':
      S.tableFilter = el.dataset.filter;
      renderStaff();
      break;
    case 'new': openNew(); break;
    case 'logout':
      S.user = null;
      closeModal();
      renderStaff();
      break;
    case 'fill': closeModal(); openFillIn(r); break;
    case 'open': openRecord(r); break;
    case 'modal-close': closeModal(); break;
    case 'rebook': openRebook(r); break;
    case 'time':
      r.sentAt -= 24 * HOUR;
      if (!r.nudged) {
        r.nudged = true;
        sendText(r, nudgeText(r), true);
      } else {
        r.status = 'noreply';
        toast(`${r.code} moved to No reply`);
      }
      r.fresh = true;
      closeModal();
      renderStaff();
      refreshPhone();
      break;
    case 'resend':
      Object.assign(r, { status: 'waiting', token: token(), linkUsed: false, sentAt: Date.now(), nudged: false, fresh: true });
      sendText(r, linkText(r), true);
      closeModal();
      renderStaff();
      refreshPhone();
      break;
    case 'approve':
      book(r);
      closeModal();
      renderStaff();
      refreshPhone();
      break;
    case 'missed':
      r.collected = false;
      r.fresh = true;
      closeModal();
      renderStaff();
      toast(`${r.name || r.code} marked as not collected`);
      break;
    case 'remind':
      r.reminded = true;
      sendText(r, reminderText(r));
      closeModal();
      renderStaff();
      refreshPhone();
      break;
    case 'unclose':
      S.closures = S.closures.filter((c) => c.id !== el.dataset.id);
      renderStaff();
      toast('Closure removed');
      break;
    case 'fill-now':
      addReferral(el.closest('form'), true);
      break;
    case 'mail': S.openEmail = el.dataset.id; renderStaff(); window.scrollTo(0, 0); break;
    case 'mail-back': S.openEmail = null; renderStaff(); break;
    case 'print': window.print(); break;
    case 'open-link':
      e.preventDefault();
      S.phone.screen = 'browser';
      S.phone.open = el.dataset.id;
      S.phone.submitted = null;
      renderPhone();
      break;
    case 'phone-back':
      S.phone.screen = 'messages';
      S.phone.submitted = null;
      renderPhone();
      break;
    case 'phone-open':
      $('#phone-wrap').classList.add('is-open');
      S.phone.unread = 0;
      renderPhone();
      break;
    case 'phone-close':
      $('#phone-wrap').classList.remove('is-open');
      break;
    default:
  }
});

document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-action]')) {
    e.preventDefault();
    e.target.click();
  }
});

document.addEventListener('submit', (e) => {
  const f = e.target;
  const kind = f.dataset.form;
  if (!kind) return;
  e.preventDefault();
  if (kind === 'login') {
    const email = String(new FormData(f).get('email') || 'staff');
    const name = email.split('@')[0] || 'Staff';
    S.user = name.charAt(0).toUpperCase() + name.slice(1);
    navigate(location.hash || '#dashboard');
  } else if (kind === 'referral') {
    addReferral(f, false);
  } else if (kind === 'pack') {
    submitPack(f);
  } else if (kind === 'rebook') {
    const r = rec(f.dataset.id);
    r.session = sessionFromKey(String(new FormData(f).get('session')));
    closeModal();
    book(r, 'Rebooked');
    renderStaff();
    refreshPhone();
    toast(`${r.name || r.code} rebooked`);
  } else if (kind === 'closure') {
    const fd = new FormData(f);
    const date = String(fd.get('date') || '');
    const reason = String(fd.get('reason') || '').trim() || 'Closed';
    if (!date) {
      const box = f.querySelector('[data-errors]');
      box.hidden = false;
      box.textContent = 'Please pick a date.';
      return;
    }
    S.closures.push({ id: uid(), centreId: String(fd.get('centre')), date, reason });
    const hit = S.records.filter((r) => closedBooking(r) && r.session.date === date && r.session.centreId === fd.get('centre')).length;
    renderStaff();
    toast(hit ? `Closure added. ${hit} booking${hit === 1 ? '' : 's'} to move` : 'Closure added');
  }
});

document.addEventListener('input', (e) => {
  if (e.target.matches('[data-search]')) {
    S.search = e.target.value;
    const q = S.search.toLowerCase().replace(/\s+/g, '');
    const list = S.records.filter((r) => !q || [r.name, r.code, r.mobile, r.postcode].join('|').toLowerCase().replace(/\s+/g, '').includes(q)).sort((a, b) => b.sentAt - a.sentAt);
    $('#results').innerHTML = tableRows(list, `No one matches "${esc(S.search)}".`);
  }
});
document.addEventListener('change', (e) => {
  const t = e.target.dataset.toggle;
  if (t) document.getElementById(t).hidden = !e.target.checked;
});

window.addEventListener('hashchange', () => {
  S.openEmail = null;
  closeModal();
  renderStaff();
  window.scrollTo(0, 0);
});

seed();
renderStaff();
renderPhone();
syncSwitch();
