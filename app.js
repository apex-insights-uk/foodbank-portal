'use strict';

/* Apex Insights demo of a foodbank referral portal.
   Everything is made up and kept in memory. Nothing is sent or saved.
   Phone numbers use Ofcom's drama ranges (07700 900xxx, 01632 960xxx).
   Postcodes use the made-up "DM0" area. */

const CALL_NUMBER = '01632 960123';
const NO_REPLY = `Don't reply to this number. Call ${CALL_NUMBER}.`;
const HOUR = 36e5;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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
  if (h < 36) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} days ago`;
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
    session: closedSession, answers: answers({ name: 'Jamie R.', pack: 'small', kids: true, book: true, diet: ['Halal'], sanitary: ['Pads'] }) });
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
  [alex, jamie, chris, sam].forEach((r) => { r.linkUsed = true; });
  robin.linkUsed = true;
  S.emails.push(
    { id: uid(), recId: sam.id, at: sam.sentAt + 2 * HOUR, label: 'New' },
    { id: uid(), recId: jamie.id, at: jamie.sentAt + 3 * HOUR, label: 'New' },
    { id: uid(), recId: chris.id, at: chris.sentAt + HOUR, label: 'Delivery' },
    { id: uid(), recId: alex.id, at: alex.sentAt + 5 * HOUR, label: 'New' },
  );
}

/* ---------- actions ---------- */

function toast(msg, quote) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = esc(msg) + (quote ? `<q>${esc(quote)}</q>` : '');
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), quote ? 7000 : 4000);
}

function sendText(r, body, withLink) {
  if (r.mobile === 'No mobile') {
    toast('No mobile number, so no text was sent. Tell them on the call.');
  } else if (r.onPhone) {
    S.phone.messages.push({ id: uid(), body, link: withLink ? r.id : null, at: Date.now(), fresh: true });
    S.phone.unread += 1;
    toast(`Text sent to ${r.mobile}. See the phone.`);
  } else {
    toast(`Text to ${r.mobile} (demo, not really sent):`, body);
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
    toast(`Form from ${r.code} sent to staff, not the warehouse. The postcode doesn't match.`);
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
  if (!fillNow) sendText(r, linkText(r), true);
  navigate('#dashboard');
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

const STATUS_NAMES = { waiting: 'Waiting', check: 'Waiting: check postcode', booked: 'Booked', noreply: 'No reply' };
const statusName = (r) => STATUS_NAMES[r.status];
const route = () => (location.hash.replace('#', '') || 'dashboard');

function loginView() {
  return `<div class="login"><form class="login-box" data-form="login">
    <img src="logo.svg" alt="" width="56" height="56" class="login-logo">
    <h1>Referral portal</h1>
    <p class="sub">Sign in with your work account.</p>
    <div class="field"><label for="email">Email</label><input type="email" id="email" name="email" value="jo@example.org" autocomplete="off"></div>
    <div class="field"><label for="pw">Password</label><input type="password" id="pw" name="pw" value="demo-password" autocomplete="off"></div>
    <button class="btn" type="submit">Sign in</button>
    <p class="login-note">Demo: just press Sign in. A real portal would add a second step, such as a code from an app.</p>
  </form></div>`;
}

function needsAction() {
  return S.records.filter((r) => r.status === 'noreply' || r.status === 'check' || closedBooking(r)).length;
}
const closedBooking = (r) => r.status === 'booked' && r.session && r.session.ts > Date.now() && isClosed(r.session.centreId, r.session.date);

function shell(inner) {
  const now = route();
  const link = (id, label, count) => `<a href="#${id}" ${now === id ? 'aria-current="page"' : ''}>${label}${count ? `<span class="count">${count}</span>` : ''}</a>`;
  return `<div class="app">
    <nav class="side" aria-label="Portal">
      <div class="brand"><img src="logo.svg" alt="" width="36" height="36"><span>Referral portal<small>Demo foodbank</small></span></div>
      <div class="nav">
        ${link('dashboard', 'Dashboard', needsAction())}
        ${link('new', 'New referral')}
        ${link('search', 'Search')}
        ${link('centres', 'Centres')}
        ${link('items', 'Items report')}
        ${link('warehouse', 'Warehouse emails')}
      </div>
      <p class="who">Signed in as ${esc(S.user)}<br><button type="button" class="link-btn" data-action="logout">Sign out</button></p>
    </nav>
    <main class="main">${inner}</main>
  </div>`;
}

function ticket(r) {
  const title = r.name ? esc(r.name) : '<span class="muted-name">No name yet</span>';
  const tags = r.delivery ? ' <span class="tag tag-delivery">Delivery</span>' : '';
  let body = '';
  let actions = '';
  const btn = (action, label, kind = 'btn-quiet') => `<button type="button" class="btn btn-small ${kind}" data-action="${action}" data-id="${r.id}">${label}</button>`;
  if (r.status === 'waiting') {
    body = `<p class="ticket-when">Link sent ${ago(r.sentAt)}${r.nudged ? '. Reminder sent' : ''}.</p>`;
    actions = btn('fill', 'Fill in for them') + btn('time', r.nudged ? 'Demo: 48 hours pass' : 'Demo: 24 hours pass', 'btn-demo');
  } else if (r.status === 'check') {
    body = `<p class="ticket-when">${r.session ? esc(sessionLabel(r.session)) : 'Delivery'}</p>
      <p class="ticket-flag">Postcode on the form (${esc(r.answers.postcode)}) doesn't match the referral (${esc(r.postcode)}). Check before it goes to the warehouse.</p>`;
    actions = btn('approve', 'Checked, send to warehouse', '') + btn('view', 'View form');
  } else if (r.status === 'noreply') {
    body = `<p class="ticket-when">Link sent ${ago(r.sentAt)}. Reminder sent. No form back, so give them a call.</p>`;
    actions = btn('fill', 'Fill in for them', '') + btn('resend', 'Send link again');
  } else if (r.delivery) {
    body = `<p class="ticket-when">Delivery to ${esc(r.address)}</p><p class="ticket-ok">Call to arrange a time.</p>`;
    actions = btn('view', 'View form');
  } else {
    const past = r.session.ts < Date.now();
    const closed = closedBooking(r);
    body = `<p class="ticket-when">${esc(sessionLabel(r.session))}</p>`;
    if (closed) {
      body += `<p class="ticket-flag">This centre is closed that day (${esc(closed.reason.toLowerCase())}). Rebook them.</p>`;
      actions = btn('rebook', 'Rebook', '') + btn('view', 'View form');
    } else if (past && r.collected === false) {
      body += '<p class="ticket-flag">Not collected.</p>';
      actions = btn('rebook', 'Rebook', '');
    } else if (past) {
      body += '<p class="ticket-ok">Collected, unless you mark it.</p>';
      actions = btn('missed', 'Mark not collected') + btn('view', 'View form');
    } else {
      body += r.reminded ? '<p class="ticket-ok">Reminder text sent.</p>' : '';
      actions = btn('rebook', 'Rebook') + btn('view', 'View form') + (r.reminded ? '' : btn('remind', 'Demo: day before', 'btn-demo'));
    }
  }
  const cls = `ticket is-${r.status}${r.fresh ? ' is-new' : ''}`;
  return `<article class="${cls}">
    <div class="ticket-top"><span class="ticket-name">${title}${tags}</span><span class="ticket-code">${esc(r.code)}</span></div>
    <p class="ticket-meta">${esc(r.mobile)}, ${esc(r.postcode)}</p>
    ${body}
    <div class="ticket-actions">${actions}</div>
  </article>`;
}

function dashboardView() {
  const waiting = S.records.filter((r) => r.status === 'waiting' || r.status === 'check')
    .sort((a, b) => (a.status === 'check' ? -1 : 0) - (b.status === 'check' ? -1 : 0) || b.sentAt - a.sentAt);
  const booked = S.records.filter((r) => r.status === 'booked')
    .sort((a, b) => (closedBooking(b) ? 1 : 0) - (closedBooking(a) ? 1 : 0) || (a.session ? a.session.ts : 9e15) - (b.session ? b.session.ts : 9e15));
  const noreply = S.records.filter((r) => r.status === 'noreply').sort((a, b) => a.sentAt - b.sentAt);
  const closedCount = booked.filter(closedBooking).length;
  const col = (key, title, desc, list, empty) => `<section class="col col-${key}">
    <div class="col-head"><h2>${title}</h2><span class="n">${list.length}</span></div>
    <p class="col-desc">${desc}</p>
    <div class="stack">${list.length ? list.map(ticket).join('') : `<p class="empty">${empty}</p>`}</div>
  </section>`;
  return shell(`
    <div class="page-head"><div><h1>Dashboard</h1><p>Everyone with a referral, by where they are.</p></div>
      <a class="btn" href="#new">New referral</a></div>
    ${closedCount ? `<div class="alert"><p><strong>${closedCount} ${closedCount === 1 ? 'person is' : 'people are'} booked at a centre that's closed that day.</strong> They're at the top of Booked.</p><a class="link-btn" href="#centres">See closures</a></div>` : ''}
    <div class="board">
      ${col('waiting', 'Waiting', 'Link sent, no form back yet. A reminder goes after 24 hours.', waiting, 'No one waiting.')}
      ${col('booked', 'Booked', 'Form back and sent to the warehouse. Counts as collected unless you mark it.', booked, 'No bookings yet.')}
      ${col('noreply', 'No reply', 'No form after 48 hours. No more texts go out, so give them a call.', noreply, 'No one to call.')}
    </div>`);
}

function newView() {
  return shell(`
    <div class="page-head"><div><h1>New referral</h1><p>Add the voucher, mobile and postcode. They get a text with a link to the form.</p></div></div>
    <form class="form-grid" data-form="referral" novalidate>
      <p class="form-error" data-errors hidden></p>
      <div class="field"><label for="code">Voucher code</label><input type="text" id="code" name="code" value="DEMO-0${S.nextCode}" autocomplete="off"></div>
      <div class="field"><label for="mobile">Mobile number</label><input type="tel" id="mobile" name="mobile" value="07700 900${S.nextCode}" autocomplete="off"><span class="hint">The text with the form link goes here.</span></div>
      <div class="field"><label for="postcode">Postcode</label><input type="text" id="postcode" name="postcode" value="DM0 4QR" autocomplete="off"><span class="hint">The form asks for it again, to check it's the right person.</span></div>
      <label class="check"><input type="checkbox" name="delivery" data-toggle="address-box"><span><strong>Delivery</strong><br>Only if they can't get to a centre. The form won't offer collection.</span></label>
      <div class="field reveal" id="address-box" hidden><label for="address">Delivery address</label><textarea id="address" name="address" rows="3"></textarea></div>
      <div class="form-actions">
        <button class="btn" type="submit">Send the form link</button>
        <button class="btn btn-quiet" type="button" data-action="fill-now">Fill in for them now</button>
      </div>
      <p class="note">Use "Fill in for them now" if they have no phone or would rather talk you through it.</p>
    </form>`);
}

function searchRows() {
  const q = S.search.toLowerCase().replace(/\s+/g, '');
  const list = S.records.filter((r) => !q || [r.name, r.code, r.mobile, r.postcode].join('|').toLowerCase().replace(/\s+/g, '').includes(q));
  if (!list.length) return `<p class="empty">No one matches "${esc(S.search)}". Check the spelling, or add a new referral.</p>`;
  return `<div class="table-wrap"><table>
    <thead><tr><th>Name</th><th>Voucher</th><th>Mobile</th><th>Postcode</th><th>Status</th><th></th></tr></thead>
    <tbody>${list.map((r) => `<tr>
      <td>${r.name ? esc(r.name) : '<span class="muted-name">Not given yet</span>'}</td><td>${esc(r.code)}</td><td>${esc(r.mobile)}</td><td>${esc(r.postcode)}</td>
      <td><span class="status status-${r.status}">${statusName(r)}</span></td>
      <td><button type="button" class="btn btn-small btn-quiet" data-action="open" data-id="${r.id}">Open</button></td></tr>`).join('')}</tbody>
  </table></div>`;
}
function searchView() {
  return shell(`
    <div class="page-head"><div><h1>Search</h1><p>Find someone by name, voucher code, mobile or postcode.</p></div></div>
    <div class="field" style="max-width:520px;margin-bottom:18px"><label for="q">Search</label><input type="search" id="q" data-search value="${esc(S.search)}" placeholder="For example DEMO-0399 or Alex"></div>
    <div id="results">${searchRows()}</div>`);
}

function centresView() {
  const rows = S.centres.map((c) => `<tr><td><strong>${esc(c.name)}</strong><br>${esc(c.address)}</td>
    <td>${c.hours.map((h) => `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][h.day]}, ${fmtTime(h.start)} to ${fmtTime(h.end)}`).join('<br>')}</td></tr>`).join('');
  const closures = S.closures.slice().sort((a, b) => a.date.localeCompare(b.date));
  return shell(`
    <div class="page-head"><div><h1>Centres</h1><p>Weekly opening times, and days a centre is closed. The form only offers open sessions.</p></div></div>
    <div class="split">
      <div class="table-wrap"><table><thead><tr><th>Centre</th><th>Open every week</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="panel">
        <h2>Close a centre for a day</h2>
        <form class="form-grid" data-form="closure" novalidate>
          <p class="form-error" data-errors hidden></p>
          <div class="field"><label for="cl-centre">Centre</label><select id="cl-centre" name="centre">${S.centres.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="cl-date">Date</label><input type="date" id="cl-date" name="date" min="${isoDate(new Date())}"></div>
          <div class="field"><label for="cl-reason">Reason</label><input type="text" id="cl-reason" name="reason" placeholder="For example, a funeral"><span class="hint">Staff see this. Recipients don't.</span></div>
          <div class="form-actions"><button class="btn" type="submit">Add closure</button></div>
        </form>
        <ul class="closure-list">${closures.map((c) => `<li><span><strong>${esc(centre(c.centreId).name)}</strong><br>${fmtDay(fromIso(c.date))}: ${esc(c.reason)}</span>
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
    <div class="page-head"><div><h1>Items report</h1><p>How often each item is asked for, from ${forms} forms. Use it to plan what to stock up on.</p></div></div>
    <div class="split">
      <ol class="bars">${top.map(([k, n]) => `<li class="bar-row"><span>${esc(k)}</span><span class="bar-track"><span class="bar-fill" style="width:${Math.round((n / max) * 100)}%"></span></span><span class="bar-n">${n}</span></li>`).join('')}</ol>
      <div><h2 style="margin-bottom:12px">What people wrote</h2>
        <ul class="quotes">${comments.map((c) => `<li>${esc(c.text)}<small>${esc(c.when)}</small></li>`).join('')}</ul></div>
    </div>`);
}

function list(arr) { return arr && arr.length ? arr.join(', ') : 'None'; }
function sheet(r) {
  const a = r.answers;
  const pack = FORM.pack.find((p) => p[0] === a.pack);
  const rows = [
    ['sec', 'Referral'],
    ['Code', r.code], ['Filled in by', r.filledBy], ['Name', a.name], ['Phone number', r.mobile],
    ['Delivery or collection', r.delivery ? `Delivery: ${r.address}` : `Collection: ${sessionLabel(r.session)}`],
    ['sec', 'Pack'],
    ['Pack size', pack ? pack[2] : 'Not given'], ['Children', a.kids ? `Yes${a.book ? ', add a book' : ''}` : 'No'],
    ['Baby', a.baby.length ? `${list(a.baby)}${a.nappy ? `, nappies size ${a.nappy}` : ''}` : 'None'],
    ['Dietary', list(a.diet.concat(a.dietOther ? [a.dietOther] : []))], ['Allergies', list(a.allergy.concat(a.allergyOther ? [a.allergyOther] : []))],
    ['Past best before OK', a.bbd || 'Not given'], ['Tea or coffee', list(a.drink)], ['Sugar', a.sugar || 'Not given'],
    ['sec', 'Extras, if we have them'],
    ['Toiletries', list(a.toiletries)], ['Period and continence', list(a.sanitary)], ['Household (no bleach)', list(a.household)],
    ['Pet food', [a.cat ? `Cat: ${a.cat}` : '', a.dog ? `Dog: ${a.dog}` : ''].filter(Boolean).join(', ') || 'None'],
    ['Vouchers', list(a.extras)], ['Comments', a.comments || 'None'],
  ];
  return `<table class="sheet"><tbody>${rows.map(([k, v]) => k === 'sec'
    ? `<tr class="sec"><td colspan="2">${esc(v)}</td></tr>`
    : `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
    <p class="note" style="margin-top:12px">Toilet roll, soap and masks go in every pack.</p>`;
}
function emailSubject(e) {
  const r = rec(e.recId);
  const where = r.delivery ? 'Delivery' : `${centre(r.session.centreId).name}, ${fmtDay(fromIso(r.session.date))}`;
  return `${e.label === 'Rebooked' ? 'Rebooked: ' : ''}Parcel ${r.code}, ${where}`;
}
function warehouseView() {
  const list2 = S.emails.slice().sort((a, b) => b.at - a.at);
  const open = S.emails.find((e) => e.id === S.openEmail);
  if (open) {
    const r = rec(open.recId);
    const when = new Date(open.at);
    return shell(`
      <div class="page-head"><div><h1>Warehouse email</h1><p>What the warehouse gets, ready to print.</p></div>
        <button type="button" class="btn btn-quiet" data-action="mail-back">Back to all emails</button></div>
      <div class="email">
        <div class="email-head">
          <span><b>From</b> portal@example.org</span><span><b>To</b> warehouse@example.org</span>
          <span><b>Sent</b> ${fmtDay(when)}, ${pad(when.getHours())}:${pad(when.getMinutes())}</span>
          <span><b>Subject</b> ${esc(emailSubject(open))}</span>
        </div>
        <div class="email-body">${sheet(r)}
          <button type="button" class="attach no-print" data-action="print"><span class="pdf">PDF</span>parcel-${esc(r.code)}.pdf</button>
        </div>
      </div>`);
  }
  return shell(`
    <div class="page-head"><div><h1>Warehouse emails</h1><p>Each booking emails the warehouse: the form in the body, and as a PDF, so it prints either way. In this demo nothing is really sent.</p></div></div>
    <div class="mail-list">${list2.map((e) => `<button type="button" class="mail-item" data-action="mail" data-id="${e.id}">
      <span><strong>${esc(emailSubject(e))}</strong><br><small>To warehouse@example.org, with PDF</small></span><small>${ago(e.at)}</small></button>`).join('')}</div>`);
}

function renderStaff() {
  const root = $('#staff-root');
  if (!S.user) { root.innerHTML = loginView(); return; }
  const views = { dashboard: dashboardView, new: newView, search: searchView, centres: centresView, items: itemsView, warehouse: warehouseView };
  root.innerHTML = (views[route()] || dashboardView)();
  S.records.forEach((r) => { r.fresh = false; });
}

/* ---------- modal ---------- */

function openModal(title, sub, body) {
  $('#modal-root').innerHTML = `<div class="modal-head"><div><h2 id="modal-title">${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>
    <button type="button" class="btn btn-small btn-quiet" data-action="modal-close">Close</button></div>
    <div class="modal-body">${body}</div>`;
  const d = $('#modal');
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
function closeModal() { const d = $('#modal'); if (d.open) d.close(); }

function openFillIn(r) {
  openModal(`Fill in for ${esc(r.code)}`, `You're on the phone with them. Their mobile is ${esc(r.mobile)}.`, packForm(r, 'staff'));
}
function openRecord(r) {
  openModal(r.name ? esc(r.name) : esc(r.code), `${esc(r.code)}, ${statusName(r)}`, ticket(r) + (r.answers ? `<h3 style="margin:20px 0 10px">Their form</h3>${sheet(r)}` : ''));
}
function openRebook(r) {
  const options = bookable().filter((s) => !r.session || s.key !== r.session.key);
  openModal(`Rebook ${esc(r.name || r.code)}`, r.session ? `Now: ${esc(sessionLabel(r.session))}` : '', `
    <form class="form-grid" data-form="rebook" data-id="${r.id}">
      <div class="field"><label for="rb">New day and place</label><select id="rb" name="session">${options.map((s) => `<option value="${s.key}">${esc(sessionLabel(s))}</option>`).join('')}</select>
      <span class="hint">They get a new booking text, and the warehouse gets an updated email.</span></div>
      <div class="form-actions"><button class="btn" type="submit">Rebook</button></div>
    </form>`);
}

/* ---------- pack form (phone and staff) ---------- */

function packForm(r, mode) {
  const phone = mode === 'phone';
  const id = (n) => `${mode}-${n}`;
  const chips = (name, opts) => `<div class="chips">${opts.map((o) => `<label class="chip"><input type="checkbox" name="${name}" value="${esc(o)}"><span>${esc(o)}</span></label>`).join('')}</div>`;
  const yesno = (name) => `<div class="chips">${['Yes', 'No'].map((v) => `<label class="chip"><input type="radio" name="${name}" value="${v}"><span>${v}</span></label>`).join('')}</div>`;
  const pet = (name, label) => `<div class="field"><label for="${id(name)}">${label}</label><select id="${id(name)}" name="${name}"><option value="">No, thanks</option>${FORM.pet.map((p) => `<option>${p}</option>`).join('')}</select></div>`;
  const sessions = r.delivery ? [] : bookable();
  return `<form class="pack" data-form="pack" data-id="${r.id}" data-mode="${mode}" novalidate>
    <p class="form-error" data-errors hidden></p>
    <div class="field"><label for="${id('name')}">${phone ? 'Your name' : 'Their name'}</label><input type="text" id="${id('name')}" name="name" autocomplete="${phone ? 'name' : 'off'}" value="${phone ? '' : esc(r.name)}">
      ${phone ? '<span class="hint">So the centre can find your parcel.</span>' : ''}</div>
    ${phone ? `<div class="field"><label for="${id('postcode')}">Your postcode</label><input type="text" id="${id('postcode')}" name="postcode" autocomplete="postal-code"><span class="hint">To check this form is yours.</span></div>` : ''}
    <fieldset><legend>Who is the parcel for?</legend><div class="radios">${FORM.pack.map(([v, l]) => `<label class="radio"><input type="radio" name="pack" value="${v}"><span>${esc(l)}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>Children</legend>
      <label class="check"><input type="checkbox" name="kids" value="yes"><span>There are children at home</span></label>
      <label class="check"><input type="checkbox" name="book" value="yes"><span>Add a children's book</span></label></fieldset>
    <fieldset><legend>Baby items</legend>${chips('baby', FORM.baby)}
      <div class="field"><label for="${id('nappy')}">Nappy size</label><select id="${id('nappy')}" name="nappy"><option value="">Not needed</option>${[1, 2, 3, 4, 5, 6, 7].map((n) => `<option>${n}</option>`).join('')}</select></div></fieldset>
    <fieldset><legend>Diet</legend>${chips('diet', FORM.diet)}<input type="text" name="dietOther" placeholder="Anything else" aria-label="Other diet"></fieldset>
    <fieldset><legend>Allergies</legend>${chips('allergy', FORM.allergy)}<input type="text" name="allergyOther" placeholder="Any other allergy" aria-label="Other allergy"></fieldset>
    <fieldset><legend>Food past its best before date</legend><p class="legend-hint">It's still safe to eat. Is that OK?</p>${yesno('bbd')}</fieldset>
    <fieldset><legend>Tea or coffee</legend>${chips('drink', FORM.drink)}<p class="legend-hint">Sugar?</p>${yesno('sugar')}</fieldset>
    <p class="note">Toilet roll and soap go in every parcel. We add the items below if we have them.</p>
    <fieldset><legend>Toiletries</legend>${chips('toiletries', FORM.toiletries)}</fieldset>
    <fieldset><legend>Period and continence products</legend>${chips('sanitary', FORM.sanitary)}</fieldset>
    <fieldset><legend>Household</legend>${chips('household', FORM.household)}</fieldset>
    <fieldset><legend>Pet food</legend>${pet('cat', 'Cat food')}${pet('dog', 'Dog food')}</fieldset>
    <fieldset><legend>Vouchers</legend>${chips('extras', FORM.extras)}</fieldset>
    ${r.delivery
      ? `<p class="note note-warm">${phone ? "We'll deliver your parcel. We'll call you to arrange a time." : `Delivery to ${esc(r.address)}. Arrange a time on the call.`}</p>`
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
  const d = new Date();
  return `<div class="status-bar"><span>${pad(d.getHours())}:${pad(d.getMinutes())}</span><span>5G</span></div>`;
}
function renderPhone() {
  const p = S.phone;
  const root = $('#phone-root');
  if (p.screen === 'messages') {
    const msgs = p.messages.map((m) => {
      const t = new Date(m.at);
      const body = m.link ? esc(m.body).replace(esc(linkUrl(rec(m.link))), `<a href="#" data-action="open-link" data-id="${m.link}">${esc(linkUrl(rec(m.link)))}</a>`) : esc(m.body);
      const html = `<div class="bubble${m.fresh ? ' is-new' : ''}">${body}</div><span class="bubble-time">${pad(t.getHours())}:${pad(t.getMinutes())}</span>`;
      m.fresh = false;
      return html;
    }).join('');
    root.innerHTML = `${statusBar()}
      <div class="msg-head"><div class="msg-avatar" aria-hidden="true">P</div><p><strong>Parcel booking</strong></p><small>Text message</small></div>
      <div class="thread" id="thread">${msgs || '<p class="thread-empty">No texts yet. On the staff side, add a new referral and the text arrives here.</p>'}</div>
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
      toast('Demo reset.');
      break;
    case 'logout':
      S.user = null;
      renderStaff();
      break;
    case 'fill': closeModal(); openFillIn(r); break;
    case 'open': openRecord(r); break;
    case 'view': openRecord(r); break;
    case 'modal-close': closeModal(); break;
    case 'rebook': openRebook(r); break;
    case 'time':
      e.preventDefault();
      r.sentAt -= 24 * HOUR;
      if (!r.nudged) {
        r.nudged = true;
        sendText(r, nudgeText(r), true);
      } else {
        r.status = 'noreply';
        toast(`48 hours with no form. ${r.code} has moved to No reply, for a call. No more texts go out.`);
      }
      r.fresh = true;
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
      toast(`${r.name || r.code} marked as not collected.`);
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
      toast('Closure removed. That day is open for booking again.');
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
    toast(`${r.name || r.code} rebooked for ${sessionLabel(r.session)}.`);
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
    toast(hit ? `Closure added. ${hit} booking${hit === 1 ? ' needs' : 's need'} moving: see the dashboard.` : 'Closure added. No one was booked that day.');
  }
});

document.addEventListener('input', (e) => {
  if (e.target.matches('[data-search]')) {
    S.search = e.target.value;
    $('#results').innerHTML = searchRows();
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
