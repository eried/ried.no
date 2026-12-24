const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(x => x != null && x !== ''));
  return e;
};
const LABEL = { pos: 'Positive', ipos: 'Indirectly positive', ind: 'Independent', ineg: 'Indirectly negative', neg: 'Negative', none: 'Nothing on record' };
const COLS = ['none', 'neg', 'ineg', 'ind', 'ipos', 'pos'];
const MAIN = ['KrF', 'H', 'FrP', 'V', 'SV', 'Sp', 'R', 'MDG', 'Ap'];
const GROUP = { rep: 'Storting', gov: 'Government', local: 'Local', former: 'Former representative', org: 'Organisation', person: 'Spokesperson', voice: 'Public voice' };
const ORDER = ['gov', 'rep', 'org', 'person', 'local', 'former', 'voice'];
const STRONG = ['neg', 'ineg', 'pos', 'ipos', 'ind', 'none'];
const VOTE = { for: 'For', against: 'Against', absent: 'Absent', 'not in Storting': '' };
const MONTH = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const nice = t => t.replace(/\b(20\d\d)-(\d\d)(?:-(\d\d))?(?!\d)/g, (m, y, mo, d) => MONTH[mo - 1] ? (d ? +d + ' ' : '') + MONTH[mo - 1] + ' ' + y : m);
const when = d => d ? ` (${nice(d)})` : '';
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const mark = r => el('span', { class: 'r ' + r }, el('span', { class: 'dot' }), LABEL[r]);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

function sources(urls) {
  if (!urls || !urls.length) return null;
  const seen = {};
  return el('p', { class: 'src' }, 'Sources: ', urls.map(u => {
    const h = host(u);
    seen[h] = (seen[h] || 0) + 1;
    return el('a', { href: u, rel: 'noopener' }, h + (seen[h] > 1 ? ' ' + seen[h] : ''));
  }));
}
function accounts(p) {
  const a = [['X', p.x], ['Instagram', p.ig], ['Facebook', p.fb], ['Web', p.web]].filter(x => x[1]).map(([n, u]) => el('a', { href: u, rel: 'noopener' }, n));
  if (p.email) a.push(el('a', { href: 'mailto:' + p.email }, p.email));
  return a.length ? el('p', { class: 'src' }, 'Contact: ', a) : null;
}

const TOPIC = { fsd: 'Tesla FSD', selfdriving: 'Self-driving', driver_assist: 'Driver assistance' };
const SIDE = { for: ['ipos', 'For'], against: ['ineg', 'Against'], mixed: ['ind', 'Both ways'], neutral: ['ind', 'Neutral'] };
function more(list) {
  if (!list || !list.length) return null;
  const line = i => el('li', {}, el('time', {}, i.d ? nice(i.d) : 'No date'), el('span', {},
    el('span', { class: 'r ' + SIDE[i.s][0] }, el('span', { class: 'dot' }), (TOPIC[i.t] ? TOPIC[i.t] + ': ' : '') + SIDE[i.s][1].toLowerCase()), el('br'),
    (i.n ? i.n + ': ' : '') + nice(i.w) + ' ', el('a', { href: i.u, rel: 'noopener', class: 'small' }, host(i.u))));
  const own = list.filter(i => i.t !== 'tesla'), firm = list.filter(i => i.t === 'tesla');
  return [own.length ? el('details', {}, el('summary', {}, plural(own.length, 'dated statement')), el('ul', { class: 'time' }, own.map(line))) : null,
    firm.length ? el('details', {}, el('summary', {}, `${firm.length} on Tesla as a company or Elon Musk (does not count)`), el('ul', { class: 'time' }, firm.map(line))) : null];
}

/* Tooltip */
const tip = $('#tip');
function hover(node, text) {
  node.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    tip.textContent = text;
    tip.style.opacity = 1;
    tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + 'px';
    tip.style.top = Math.min(e.clientY + 16, innerHeight - tip.offsetHeight - 8) + 'px';
  });
  node.addEventListener('pointerleave', () => { tip.style.opacity = 0; });
  return node;
}

/* Party chart */
function partyRow(p, D) {
  const f = p.vote.for || 0, a = p.vote.against || 0;
  const track = el('span', { class: 'track' }, COLS.map(c => {
    const cell = el('i');
    if (p.fsd.r === c) cell.append(hover(el('span', { class: 'dot ' + c }), 'Tesla FSD: ' + LABEL[c]));
    if (p.gen.r === c && !(c === 'none' && p.fsd.r === 'none')) cell.append(hover(el('span', { class: 'dot ring ' + c }), 'Self-driving in general: ' + LABEL[c]));
    return cell;
  }));
  const vote = el('span', { class: 'vote' });
  if (f) vote.append(el('span', { class: 'f', style: `width:${f / 29 * 34}%` }), el('em', { style: `left:calc(50% + ${f / 29 * 34}% + 6px)` }, f));
  if (a) vote.append(el('span', { class: 'a', style: `width:${a / 29 * 34}%` }), el('em', { style: `right:calc(50% + ${a / 29 * 34}% + 6px)` }, a));
  hover(vote, f + a ? `${f} for, ${a} against, ${p.vote.absent || 0} absent` : 'No seat in 2022');
  const why = el('div', { class: 'why', id: 'why-' + p.id, hidden: true });
  const btn = el('button', {
    'aria-expanded': 'false', 'aria-controls': 'why-' + p.id,
    'aria-label': `${p.name}. Tesla FSD: ${LABEL[p.fsd.r]}. Self-driving in general: ${LABEL[p.gen.r]}. 2022 vote: ${f} for, ${a} against.`,
    onclick: () => toggle()
  }, el('span', { class: 'n' }, p.id), track, vote);
  const toggle = open => {
    const show = open ?? why.hidden;
    if (show && !why.childNodes.length) why.append(...detail(p, D));
    why.hidden = !show;
    btn.setAttribute('aria-expanded', show);
  };
  const row = el('div', { class: 'prow', id: 'party-' + p.id }, btn, why);
  row.toggle = toggle;
  return row;
}
function detail(p, D) {
  const own = D.people.filter(x => x.party === p.id && x.r !== 'none').sort((a, b) => COLS.indexOf(a.r) - COLS.indexOf(b.r));
  const quiet = D.people.filter(x => x.party === p.id && x.r === 'none' && (x.group === 'rep' || x.group === 'gov'));
  const names = l => el('div', { class: 'names' }, l.map(x => el('button', { onclick: () => find(x.name) }, x.name)));
  const reason = p.fsd.r === 'none'
    ? `They never spoke about Tesla FSD, and neither did the party. They can still ask it to take a side.`
    : p.fsd.r === 'pos'
      ? 'They never spoke about it themselves. Their party spokesperson wants it approved.'
      : 'They never spoke about it themselves. Their party runs the ministry that chose to wait, so they could have pushed for another line.';
  return [
    el('div', { class: 'full' }, el('p', { class: 'small' }, `${p.name}. ${p.leader && p.leader !== 'not found' ? 'Leader: ' + p.leader + '. ' : ''}${plural(p.seats, 'seat')} in the Storting.`)),
    el('div', {}, el('h4', {}, 'Tesla FSD: ' + LABEL[p.fsd.r]), el('p', {}, nice(p.fsd.ev), when(p.fsd.date))),
    el('div', {}, el('h4', {}, 'Self-driving in general: ' + LABEL[p.gen.r]), el('p', {}, nice(p.gen.ev), when(p.gen.date))),
    el('div', { class: 'full' }, el('h4', {}, 'Direct: people who spoke'), own.length
      ? el('ul', { style: 'list-style:none' }, own.map(x => el('li', { style: 'margin-top:6px' }, el('b', {}, x.name), ` (${GROUP[x.group]}) `, mark(x.r), el('br'), nice(x.ev))))
      : el('p', {}, 'Nobody found.')),
    quiet.length ? el('div', { class: 'full' }, el('h4', {}, `Indirect: ${quiet.length} more who sit for the party`), el('p', { style: 'margin-bottom:8px' }, reason), names(quiet)) : null,
    p.more ? el('div', { class: 'full' }, more(p.more)) : null,
    el('div', { class: 'full' }, sources(p.urls), accounts(p))
  ].filter(Boolean);
}

/* People */
let all = [], shown = 25;
function card(x) {
  const v = VOTE[x.vote];
  return el('article', { class: 't person' },
    el('div', { class: 'top' }, el('h3', {}, x.name), x.party ? el('span', { class: 'chip' }, x.party) : null, el('span', { class: 'small' }, nice(x.role || GROUP[x.group]))),
    el('div', { class: 'facts' },
      el('span', {}, el('span', { class: 'k' }, x.group === 'org' || x.group === 'voice' ? 'Position: ' : x.group === 'person' ? 'Speaking for the employer: ' : 'Own words: '), mark(x.r)),
      x.via && x.via !== 'none' ? el('span', {}, el('span', { class: 'k' }, 'Via party: '), mark(x.via)) : null,
      v || x.v24 || x.v26 ? el('span', {}, el('span', { class: 'k' }, 'Votes: '), [['2022', x.vote], ['2024', x.v24], ['2026', x.v26]].filter(y => VOTE[y[1]]).map(y => y[0] + ' ' + VOTE[y[1]].toLowerCase()).join(', ')) : null,
      x.org ? el('span', {}, el('span', { class: 'k' }, x.group === 'person' ? 'Works for: ' : 'What it is: '), x.org) : null),
    el('p', {}, x.r === 'none' && !x.urls.length ? 'Searched by name. Nothing found on Tesla FSD, self-driving cars or driver assistance.' : nice(x.ev), x.r !== 'none' ? when(x.date) : ''),
    x.note ? el('p', { class: 'small' }, nice(x.note)) : null,
    more(x.more),
    el('div', { class: 'links' }, [sources(x.urls), accounts(x)]));
}
function filtered() {
  const q = $('#q').value.trim().toLowerCase(), g = $('#fg').value, p = $('#fp').value, r = $('#fr').value;
  return all.filter(x => (!q || (x.name + ' ' + x.role + ' ' + (x.org || '')).toLowerCase().includes(q))
    && (!g || (g === 'com' ? x.com === 'Samferdselskomiteen' : g === 'body' ? x.group === 'org' : g === 'spoke' ? x.group === 'person' : x.group === g))
    && (!p || x.party === p) && (!r || x.r === r));
}
function draw() {
  const l = filtered();
  $('#count').textContent = `${l.length} of ${all.length}`;
  $('#list').replaceChildren(...l.slice(0, shown).map(card));
  $('#more').hidden = l.length <= shown;
}
function find(name) {
  for (const i of ['#fg', '#fp', '#fr']) $(i).value = '';
  $('#q').value = name;
  shown = 25;
  draw();
  $('#people').scrollIntoView();
}

/* Copy blocks */
const handle = u => '@' + u.replace(/\/$/, '').split('/').pop();
function block(title, text, items, wide) {
  const pre = el('pre', {}, '');
  const modes = { 'X handles': () => items.filter(i => i.x).map(i => handle(i.x)).join(' '), 'Names and links': () => items.map(i => [i.name, i.x || i.fb || i.ig || i.web || i.email].filter(Boolean).join(': ')).join('\n') };
  let mode = 'X handles';
  const tabs = Object.keys(modes).map(m => el('button', { class: 'btn', onclick: () => { mode = m; paint(); } }, m));
  const copy = el('button', { class: 'btn', onclick: async () => {
    try { await navigator.clipboard.writeText(pre.textContent); copy.textContent = 'Copied'; }
    catch { getSelection().selectAllChildren(pre); copy.textContent = 'Press Ctrl+C'; }
    setTimeout(() => { copy.textContent = 'Copy'; }, 1500);
  } }, 'Copy');
  const paint = () => { pre.textContent = modes[mode](); tabs.forEach(t => { t.classList.toggle('on', t.textContent === mode); t.setAttribute('aria-pressed', t.textContent === mode); }); };
  paint();
  return el('div', { class: 't ' + (wide ? 'w4' : 'w2') }, el('h3', {}, title), el('p', { class: 'small' }, text), pre, el('div', { class: 'row', style: 'margin:0' }, copy, tabs));
}

const TIMELINE = [
  ['2020-10-20', 'USA: a small group of drivers gets the first version.', 'https://thedriven.io/2020/10/22/tesla-begins-roll-out-of-full-self-driving-to-small-group-of-testers/', 'world'],
  ['2021-09-15', 'Canada: Tesla starts testing on Canadian roads.', 'https://electrek.co/2021/09/15/tesla-starts-testing-full-self-driving-beta-software-canadian-roads/', 'world'],
  ['2022-03', 'Canada: the first owners get it.', 'https://www.notateslaapp.com/news/734/tesla-fsd-beta-officially-rolls-out-in-canada-with-beta-10111', 'world'],
  ['2022-11-24', 'USA and Canada: open to everyone who has bought it.', 'https://electrek.co/2022/11/24/tesla-full-self-driving-beta-available-all-owners-north-america/', 'world'],
  ['2025-02-11', 'Mexico: owners get it, the first in Latin America.', 'https://thedriven.io/2025/02/13/tesla-offers-full-self-driving-outside-us-and-canada-for-first-time/', 'world'],
  ['2025-03-18', 'Statens vegvesen lets Tesla test one car in Norway, with trained staff only.', 'https://elbil.no/tesla-far-lov-til-a-teste-selvkjoring-i-norge/', 'no'],
  ['2025-09-18', 'Australia and New Zealand: open to customers, the first countries that drive on the left.', 'https://thedriven.io/2025/09/18/tesla-officially-launches-fsd-in-australia-potentially-changing-transport-sector-forever/', 'world'],
  ['2025-11-12', 'Ford BlueCruise gets approval in Norway: hands off on selected motorways.', 'https://www.motor.no/aktuelt/ford-forst-i-norge-na-er-det-lov-a-kjore-uten-a-holde-i-rattet/335664', 'no'],
  ['2025-11-23', 'South Korea: the first owners get it.', 'https://teslanorth.com/2025/11/23/teslas-fsd-just-went-live-in-its-7th-country', 'world'],
  ['2026-04-10', 'The Netherlands is first in Europe to approve Tesla FSD.', 'https://www.rdw.nl/en/news/2026/rdw-explanation-of-european-type-approval-tesla-with-provisional-validity-in-the-netherlands', 'eu'],
  ['2026-04-20', 'Statens vegvesen says the name must change before approval in Norway.', 'https://www.tek.no/nyheter/nyhet/i/pB1l76/statens-vegvesen-tesla-maa-endre-navn-paa-full-selvkjoering-i-norge', 'no'],
  ['2026-05-20', 'Lithuania accepts it. Estonia follows on 29 May.', 'https://tadnorge.no/en/', 'eu'],
  ['2026-05-21', 'China: Tesla says it is available. For whom is unclear, and full approval was still missing in early December.', ['https://thenextweb.com/news/tesla-fsd-china-launch-years-delayed', 'https://cnevpost.com/2026/12/04/musk-tesla-fsd-could-win-china-eu-approval-dec/'], 'world'],
  ['2026-05-29', 'Canada: three drivers have crossed the country, 6,051 km, and report that they never had to take over.', 'https://evwire.com/p/tesla-fsd-supervised-completes-first-coast-to-coast-drive-across-canada', 'world'],
  ['2026-06-09', 'Denmark accepts it. Belgium follows on 10 June.', 'https://tadnorge.no/en/', 'eu'],
  ['2026-09-07', 'Slovenia accepts it. Czechia follows on 21 September and Croatia on 29 September.', 'https://tadnorge.no/en/', 'eu'],
  ['2026-10-08', 'KrF asks the minister if Norway would recognise it nationally, like Denmark.', 'https://www.stortinget.no/no/Saker-og-publikasjoner/Sporsmal/Skriftlige-sporsmal-og-svar/Skriftlig-sporsmal/?qnid=127642', 'no'],
  ['2026-10-13', 'Tesla drops the FSD name in Norway. It is now Tesla Assisted Driving.', 'https://www.tek.no/nyheter/nyhet/i/vl9npm/tesla-vraker-full-selvkjoering-navnet', 'no'],
  ['2026-10-16', 'The minister answers: wait for the EU, then follow an EU approval under the EEA agreement.', 'https://www.stortinget.no/no/Saker-og-publikasjoner/Sporsmal/Skriftlige-sporsmal-og-svar/Skriftlig-sporsmal/?qnid=127642', 'no'],
  ['2026-10-16', 'Slovakia accepts it. Latvia follows on 26 October.', 'https://tadnorge.no/en/', 'eu'],
  ['2026-10-30', 'Statens vegvesen rules out early approval and customer demos.', 'https://itavisen.no/2026/10/30/tesla-fsd-vegvesenet-oppdatering-oktober-2026/', 'no'],
  ['2026-11-10', 'Finland accepts it. Italy follows on 19 November.', 'https://tadnorge.no/en/', 'eu'],
  ['2026-12-11', 'Latin America: Tesla says Chile, Colombia, Uruguay and Argentina are next.', 'https://teslanorth.com/2026/12/12/tesla-fsd-supervised-south-america-four-countries/', 'world'],
  ['2026-12-15', 'The EU committee votes yes: 22 for, 0 against. Norway has no vote.', 'https://ec.europa.eu/transparency/comitology-register/screen/documents/120276/1/consult?lang=en', 'eu'],
  ['2026-12-17', 'Chile: open to customers, the first in South America. No approval from an authority was found.', 'https://tecnautas.cl/2026/12/18/tesla-lanza-en-chile-full-self-driving-supervisado-su-sistema-de-asistencia-a-la-conduccion-mas-avanzado/', 'world'],
  ['2026-12-19', 'KrF asks Norway to follow the EU and approve it.', 'https://www.adressa.no/nyheter/innenriks/i/AR3J25/krf-politiker-ber-norge-foelge-eu-og-godkjenne-teslas-selvkjoering', 'no'],
  ['2026-12-21', 'The minister is worried, and waits for the formal EU decision.', 'https://www.vg.no/nyheter/i/GPQxjV/tesla-kan-faa-groent-lys-i-norge-bekymret', 'no'],
  ['2026-12-21', 'Switzerland: the road office confirms an approval, by press reports.', 'https://evxl.co/2026/12/21/switzerland-tesla-assisted-driving-chf-99-ahead-of-eu/', 'eu'],
  ['2026-12-22', 'Germany accepts it, as EU country number 13.', 'https://itavisen.no/2026/12/22/tesla-fsd-tyskland-norge-strengere-krav/', 'eu'],
  ['Jan 2027', 'EU documents expected. Then Statens vegvesen talks to the ministry, then to Tesla. No date for Norway.', 'https://www.vegvesen.no/fag/trafikk/its-portalen/its-i-statens-vegvesen/metr/forerstottesystemer/', 'no']
];
const COUNTRIES = [['Netherlands', '2026-04-10'], ['Lithuania', '2026-05-20'], ['Estonia', '2026-05-29'], ['Denmark', '2026-06-09'], ['Belgium', '2026-06-10'], ['Slovenia', '2026-09-07'], ['Czechia', '2026-09-21'], ['Croatia', '2026-09-29'], ['Slovakia', '2026-10-16'], ['Latvia', '2026-10-26'], ['Finland', '2026-11-10'], ['Italy', '2026-11-19'], ['Germany', '2026-12-22']];

const days = Math.ceil((new Date('2027-09-13T00:00:00+02:00') - Date.now()) / 864e5);
if (days > 0) $('#days').textContent = `${plural(days, 'day')} left. `;
$('#timeline').append(...TIMELINE.map(([d, t, u, r]) => el('li', { 'data-r': r }, el('time', {}, nice(d)), el('span', {}, t + ' ', ...[].concat(u).flatMap(x => [el('a', { href: x, rel: 'noopener', class: 'small' }, host(x)), ' '])))));
$('#regions').append(...[['', 'All'], ['no', 'Norway'], ['eu', 'Europe'], ['world', 'Rest of the world']].map(([r, t]) => {
  const b = el('button', { class: r ? 'btn' : 'btn on', type: 'button', 'aria-pressed': String(!r) }, t);
  b.onclick = () => {
    $('#regions').querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    $('#timeline').querySelectorAll('li').forEach(x => { x.hidden = !!r && x.dataset.r !== r; });
  };
  return b;
}));
$('#countries').append(el('tr', {}, el('th', {}, 'Country'), el('th', {}, 'Since'), el('th', {}, 'Country'), el('th', {}, 'Since')),
  ...COUNTRIES.slice(0, 7).map((c, i) => el('tr', {}, [...c, ...(COUNTRIES[i + 7] || ['', ''])].map(t => el('td', {}, nice(t))))));

fetch('data/data.json').then(r => r.json()).then(D => {
  const by = Object.fromEntries(D.parties.map(p => [p.id, p]));
  const minor = D.parties.filter(p => !MAIN.includes(p.id));
  const rows = MAIN.map(i => partyRow(by[i], D)), extra = minor.map(p => { const r = partyRow(p, D); r.hidden = true; return r; });
  $('#chart').append(...rows, ...extra);
  const cell = v => el('td', {}, v.for || v.against ? el('span', { class: 'r ' + (v.for ? 'ipos' : 'ineg') }, el('span', { class: 'dot' }), v.for ? `Yes ${v.for}` : `No ${v.against}`) : '');
  $('#votes').append(el('tr', {}, ['Party', '2022', '2024', '2026'].map(h => el('th', {}, h))),
    ...MAIN.map(i => el('tr', {}, el('td', {}, el('b', {}, i)), cell(by[i].vote), cell(by[i].v24), cell(by[i].v26))));
  const showSmall = on => { extra.forEach(r => { r.hidden = !on; }); $('#small').textContent = on ? 'Hide the small parties' : `Show the ${minor.length} small parties`; $('#small').setAttribute('aria-expanded', on); };
  $('#small').onclick = () => showSmall(extra[0].hidden);
  const open = () => {
    const r = document.getElementById('party-' + decodeURIComponent(location.hash.slice(1)));
    if (r) { if (r.hidden) showSmall(true); r.toggle(true); r.scrollIntoView(); }
  };

  all = [...D.people, ...D.bodies.map(b => ({ ...b, group: b.kind })), ...D.voices].sort((a, b) =>
    (a.r === 'none') - (b.r === 'none') || ORDER.indexOf(a.group) - ORDER.indexOf(b.group) || STRONG.indexOf(a.r) - STRONG.indexOf(b.r) || a.name.localeCompare(b.name, 'nb'));
  $('#fp').append(...[...new Set(D.people.map(p => p.party).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'nb')).map(p => el('option', { value: p }, p)));
  for (const i of ['#q', '#fg', '#fp', '#fr']) $(i).addEventListener('input', () => { shown = 25; draw(); });
  $('#more').onclick = () => { shown += 50; draw(); };
  draw();

  const rated = l => l.filter(x => x.x || x.fb || x.ig || x.web || x.email);
  const pol = r => rated(D.people.filter(x => r.includes(x.r)));
  const org = r => rated([...D.bodies.filter(b => b.kind === 'org' && r.includes(b.r)), ...D.voices.filter(v => r.includes(v.r))]);
  const party = r => rated(D.parties.filter(p => r.includes(p.fsd.r)));
  $('#copy').append(
    block('Positive: politicians', 'KrF asked for approval. The others want self-driving vehicles faster, without naming Tesla.', [...party(['pos']), ...pol(['pos', 'ipos'])]),
    block('Negative: politicians', 'The party that runs the ministry, and politicians who slow it down or are sceptical. Accounts are missing where none was found.', [...party(['ineg', 'neg']), ...pol(['ineg', 'neg'])]),
    block('Positive: people, clubs and organisations', 'In favour of Tesla FSD or of the technology.', org(['pos', 'ipos'])),
    block('Negative: organisations and media', 'Against it now, or want limits or delay. All in an official role.', org(['neg', 'ineg'])),
    block('Neutral media and sites', 'Cover the case without taking a side.', D.voices.filter(v => v.r === 'ind' && (v.x || v.web))),
    block('Tesla clubs and groups', 'Clubs, Facebook groups and forums.', D.clubs.filter(c => c.tesla))
  );
  $('#clubtable').append(el('tr', {}, ['Name', 'Type', 'Members', 'Links'].map(h => el('th', {}, h))), ...D.clubs.map(c => el('tr', {},
    el('td', {}, el('b', {}, c.name)), el('td', {}, c.type), el('td', {}, c.members),
    el('td', { class: 'src' }, [['X', c.x], ['Facebook', c.fb], ['Instagram', c.ig], ['Web', c.web]].filter(l => l[1]).map(([n, u]) => el('a', { href: u, rel: 'noopener' }, n))))));
  addEventListener('hashchange', open);
  if (location.hash) open();
}).catch(() => { $('#chart').textContent = 'The data did not load. Reload the page, or open the files under "Use the data".'; });
