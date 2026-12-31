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
const VOTE = { for: 'For', against: 'Against', absent: 'Did not vote', 'not in Storting': '' };
const MONTH = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const nice = t => t.replace(/\b(20\d\d)-(\d\d)(?:-(\d\d))?(?!\d)/g, (m, y, mo, d) => MONTH[mo - 1] ? (d ? +d + ' ' : '') + MONTH[mo - 1] + ' ' + y : m);
const when = d => d ? ` (${nice(d)})` : '';
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const mark = r => el('span', { class: 'r ' + r }, el('span', { class: 'dot' }), LABEL[r]);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const shut = u => /(^|\.)(e24|itavisen|nrk|roedt|aftenbladet|dagbladet|ruter)\.no$/.test(host(u)); // these sites ask programs to stay away

function sources(urls) {
  if (!urls || !urls.length) return null;
  const seen = {};
  return el('p', { class: 'src' }, 'Sources: ', urls.flatMap(u => {
    const h = host(u);
    seen[h] = (seen[h] || 0) + 1;
    const a = el('a', { href: u, rel: 'noopener' }, h + (seen[h] > 1 ? ' ' + seen[h] : ''));
    return shut(u) ? [a, '(closed to programs) '] : [a];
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
  const side = i => i.t === 'tesla' ? ['ind', 'Does not count'] : SIDE[i.s];
  const line = i => el('li', {}, el('time', {}, i.d ? nice(i.d) : 'No date'), el('span', {},
    el('span', { class: 'r ' + side(i)[0] }, el('span', { class: 'dot' }), (TOPIC[i.t] ? TOPIC[i.t] + ': ' : '') + side(i)[1].toLowerCase()), el('br'),
    (i.n ? i.n + ': ' : '') + nice(i.w) + ' ', el('a', { href: i.u, rel: 'noopener', class: 'small' }, host(i.u)), shut(i.u) ? el('span', { class: 'small' }, ' (closed to programs)') : null));
  const own = list.filter(i => i.t !== 'tesla'), firm = list.filter(i => i.t === 'tesla');
  return [own.length ? el('details', {}, el('summary', {}, plural(own.length, 'dated statement')), el('ul', { class: 'time' }, own.map(line))) : null,
    firm.length ? el('details', {}, el('summary', {}, `${firm.length} on Tesla as a company or Elon Musk (does not count)`), el('ul', { class: 'time' }, firm.map(line))) : null];
}

/* What the words behind a rating are about */
const about = x => {
  const t = (x.more || []).map(i => i.t);
  return t.includes('fsd') ? 'Tesla FSD' : t.includes('driver_assist') && !t.includes('selfdriving') ? 'driver assistance in general' : 'self-driving in general';
};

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
  hover(vote, f + a ? `${f} for, ${a} against, ${p.vote.absent || 0} did not vote` : 'No seat in 2022');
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
    ? 'I found nothing from them or from the party on Tesla FSD. They can still be asked.'
    : p.fsd.r === 'pos'
      ? 'I found nothing from them on Tesla FSD. The transport spokesperson of the party wants it approved.'
      : 'I found nothing from them on Tesla FSD, so their own view is not known. The line comes from the minister.';
  return [
    el('div', { class: 'full' }, el('p', { class: 'small' }, `${p.name}. ${p.leader && p.leader !== 'not found' ? 'Leader: ' + p.leader + '. ' : ''}${plural(p.seats, 'seat')} in the Storting.`)),
    el('div', {}, el('h4', {}, 'Tesla FSD: ' + LABEL[p.fsd.r]), el('p', {}, nice(p.fsd.ev), when(p.fsd.date))),
    el('div', {}, el('h4', {}, 'Self-driving in general: ' + LABEL[p.gen.r]), el('p', {}, nice(p.gen.ev), when(p.gen.date))),
    el('div', { class: 'full' }, el('h4', {}, 'Direct: people who spoke'), own.length
      ? el('ul', { style: 'list-style:none' }, own.map(x => el('li', { style: 'margin-top:6px' }, el('b', {}, x.name), ` (${GROUP[x.group]}) on ${about(x)}: `, mark(x.r), el('br'), nice(x.ev))))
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
      el('span', {}, el('span', { class: 'k' }, x.group === 'org' || x.group === 'voice' ? 'Position: ' : x.group === 'person' ? 'Speaking for the employer: ' : x.r === 'none' ? 'Own words: ' : `Own words on ${about(x)}: `), mark(x.r)),
      x.via && x.via !== 'none' ? el('span', {}, el('span', { class: 'k' }, 'Via party: '), mark(x.via)) : null,
      v || x.v24 || x.v26 ? el('span', {}, el('span', { class: 'k' }, 'Votes: '), [['2022', x.vote], ['2024', x.v24], ['2026 (used cars)', x.v26]].filter(y => VOTE[y[1]]).map(y => y[0] + ' ' + VOTE[y[1]].toLowerCase()).join(', ')) : null,
      x.org ? el('span', {}, el('span', { class: 'k' }, x.group === 'person' ? 'Works for: ' : 'What it is: '), x.org) : null),
    el('p', {}, x.r === 'none' && !x.urls.length && !x.kind ? 'Searched by name. Nothing found on Tesla FSD, self-driving cars or driver assistance.' : nice(x.ev), x.r !== 'none' ? when(x.date) : ''),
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
  ['2016-04-21', 'Transport minister Ketil Solvik-Olsen (FrP) talks with Elon Musk on stage at the government\'s transport conference in Oslo, and asks about self-driving vehicles.', ['https://www.regjeringen.no/en/sub/regjeringens-omstillingskonferanser/transport-solutions-for-the-future/id2477629', 'https://www.newsinenglish.no/2016/04/22/tesla-founder-thanks-norway/'], 'no'],
  ['2019-04-04', 'Forbrukertilsynet writes to Tesla that the marketing of Autopilot and Summon is misleading. It is a letter, not a decision, and it is about marketing, not about approval.', 'https://www.forbrukertilsynet.no/wp-content/uploads/2021/08/Tesla-brev.pdf', 'no'],
  ['2020-10-20', 'USA: a small group of drivers gets the first version.', 'https://thedriven.io/2020/10/22/tesla-begins-roll-out-of-full-self-driving-to-small-group-of-testers/', 'world'],
  ['2020-11-02', 'Elon Musk writes that Canada and Norway are next. No date is given.', ['https://www.tek.no/nyheter/nyhet/i/GaaKeQ/musk-norge-er-neste-land-paa-listen', 'https://electrek.co/2020/11/02/tesla-expand-full-self-driving-canada-norway-next/'], 'no'],
  ['2021-09-15', 'Canada: Tesla starts testing on Canadian roads.', 'https://electrek.co/2021/09/15/tesla-starts-testing-full-self-driving-beta-software-canadian-roads/', 'world'],
  ['2021-09-21', 'Elon Musk says Norway may be ready in a few months, if it is approved. Statens vegvesen says that it is not allowed, and that the name is misleading.', 'https://www.tek.no/nyheter/nyhet/i/Jxl5j6/musk-bekrefter-at-full-selvkjoering-snart-er-klar-for-norge', 'no'],
  ['2022-03', 'Canada: the first owners get it.', 'https://www.notateslaapp.com/news/734/tesla-fsd-beta-officially-rolls-out-in-canada-with-beta-10111', 'world'],
  ['2022-11-24', 'USA and Canada: open to everyone who has bought it.', 'https://electrek.co/2022/11/24/tesla-full-self-driving-beta-available-all-owners-north-america/', 'world'],
  ['2025-02-11', 'Mexico: owners get it, the first in Latin America.', 'https://thedriven.io/2025/02/13/tesla-offers-full-self-driving-outside-us-and-canada-for-first-time/', 'world'],
  ['2025-03-11', 'The EU vehicle committee hears of a request from a car maker for supervised full self-driving. Norway\'s road agency is on the attendance list.', 'https://ec.europa.eu/transparency/comitology-register/core/api/integration/ers/476669/108225/1/attachment', 'eu'],
  ['2025-03-18', 'Statens vegvesen lets Tesla test one car in Norway, with trained staff only.', 'https://elbil.no/tesla-far-lov-til-a-teste-selvkjoring-i-norge/', 'no'],
  ['2025-09-18', 'Australia and New Zealand: open to customers, the first countries that drive on the left.', 'https://thedriven.io/2025/09/18/tesla-officially-launches-fsd-in-australia-potentially-changing-transport-sector-forever/', 'world'],
  ['2025-09-25', 'A test with another kind of system: an electric truck without a cab and with nobody on board crosses the border at Ørje twice. With a green customs message it drives on, with a red one it has to stop.', ['https://gemini.no/2025/10/her-kjorer-lastebilen-over-grensa-uten-sjafor/', 'https://trans.info/en/einride-crossing-border-422879'], 'no'],
  ['2025-10-07', 'USA: NHTSA opens an investigation of traffic violations with FSD on. 58 reports, 14 crashes, 23 injured. No conclusion yet.', 'https://static.nhtsa.gov/odi/inv/2025/INOA-PE25012-19171.pdf', 'world'],
  ['2025-11-12', 'Ford BlueCruise gets approval in Norway: hands off on selected motorways.', 'https://www.motor.no/aktuelt/ford-forst-i-norge-na-er-det-lov-a-kjore-uten-a-holde-i-rattet/335664', 'no'],
  ['2025-11-23', 'South Korea: the first owners get it, only in cars built in the USA.', ['https://teslanorth.com/2025/11/23/teslas-fsd-just-went-live-in-its-7th-country', 'https://en.sedaily.com/finance/2026/07/10/tesla-launches-fsd-v14-lite-in-korea-for-us-made-model-3-y'], 'world'],
  ['2026-03-18', 'USA: the road safety agency NHTSA steps up its investigation of FSD in glare, fog and dust. 9 crashes, 1 death. No conclusion yet.', 'https://static.nhtsa.gov/odi/inv/2026/INOA-EA26002-10023.pdf', 'world'],
  ['2026-04-10', 'The Netherlands is first in Europe to approve Tesla FSD.', 'https://www.rdw.nl/en/news/2026/rdw-explanation-of-european-type-approval-tesla-with-provisional-validity-in-the-netherlands', 'eu'],
  ['2026-04-15', 'The UN rule for driver assistance, Regulation 171, becomes part of the Norwegian car rules. It does not cover the exemptions that Tesla uses.', 'https://www.regjeringen.no/no/sub/eos-notatbasen/notatene/2025/juni/sikkerhetsforordningen-for-motorvogner-2019-endringsbestemmelser-for-innarbeiding-av-fnece-regelverk/id3116611/', 'no'],
  ['2026-04-16', 'Ford BlueCruise opens for owners in Norway: more than 10,000 Mustang Mach-E, by Ford\'s count.', 'https://ford-no.mynewsdesk.com/pressreleases/naa-kan-10-000-norske-mustang-mach-e-eiere-kjoere-uten-hendene-paa-rattet-paa-utvalgte-strekninger-3443130', 'no'],
  ['2026-04-20', 'Statens vegvesen says the name must change before approval in Norway.', 'https://www.tek.no/nyheter/nyhet/i/pB1l76/statens-vegvesen-tesla-maa-endre-navn-paa-full-selvkjoering-i-norge', 'no'],
  ['2026-05-04', 'In an EU expert group Statens vegvesen backs many of the road safety council ETSC\'s worries, above all about the exemption route Tesla uses. It names that EEA countries have no part in the vote. The minutes do not name the system, ETSC\'s letter does, and they show no call for a no. The EU committee discusses Tesla\'s system the day after.', ['https://circabc.europa.eu/rest/download/eab9088f-d286-4287-a825-77529eb48ab1', 'https://etsc.eu/wp-content/uploads/ETSC-Letter-Ensuring-transparent-and-inclusive-EU-policy-making-for-assisted-driving-systems.pdf'], 'no'],
  ['2026-05-20', 'Lithuania accepts it. Estonia follows on 29 May.', ['https://www.electrive.com/2026/05/21/tesla-gets-green-light-for-fsd-supervised-in-lithuania/', 'https://www.transpordiamet.ee/uudised/transpordiamet-kiitis-heaks-tesla-juhiabisusteemi-hollandi-tuubikinnituse'], 'eu'],
  ['2026-05-21', 'China: Tesla says it is available. For whom is unclear.', 'https://thenextweb.com/news/tesla-fsd-china-launch-years-delayed', 'world'],
  ['2026-05-29', 'Canada: three drivers have crossed the country, 6,051 km, and report that they never had to take over.', 'https://evwire.com/p/tesla-fsd-supervised-completes-first-coast-to-coast-drive-across-canada', 'world'],
  ['2026-06-09', 'Denmark accepts it. Belgium follows on 10 June.', ['https://www.fstyr.dk/nyheder/2026/jun/teslas-foererassistentsystem-fsd-supervised-er-foreloebigt-godkendt-i-danmark', 'https://belgashare.be/newsrooms/70/press-releases/34186/belgium-approves-tesla-self-driving-technology-for-public-roads/'], 'eu'],
  ['2026-06-30', 'The EU committee meets. Before it, Norway sends input on speed limits, misleading driver information and marketing that does not match the manual.', 'https://www.stortinget.no/no/Saker-og-publikasjoner/Sporsmal/Skriftlige-sporsmal-og-svar/Skriftlig-sporsmal/?qnid=127642', 'no'],
  ['2026-07-22', 'France says it cannot accept the system in its current state. On 4 December, after tests and changes by Tesla, France says that it will vote yes in the EU.', ['https://next.ink/248526/la-france-dit-non-au-fsd-de-tesla-mais-veut-des-vehicules-autonomes-homologues-des-2027/', 'https://www.ecologie.gouv.fr/presse/systeme-conduite-assistee-tesla-apres-son-adaptation-france-soutient-deploiement'], 'eu'],
  ['2026-08-06', 'Reuters: Statens vegvesen has reviewed the Dutch data, which are not the same as what Tesla publishes. It is one of six authorities that will not release them, because of trade secrets.', 'https://live.euronext.com/en/financial-news/pressured-tesla-european-regulators-keep-full-self-driving-safety-data-secret', 'no'],
  ['2026-09-07', 'Slovenia accepts it. Czechia follows on 21 September and Croatia on 28 September.', ['https://www.gov.si/novice/2026-09-08-slovenija-odpira-vrata-naprednim-tehnologijam-avtomatizirane-voznje/', 'https://fdrive.cz/clanky/tesla-dostala-zelenou-pro-fsd-v-cesku-prvni-auta-ho-dostanou-behem-nekolika-dnu-17579', 'https://md.gov.cz/Media/Media-a-tiskove-zpravy/Ceska-republika-uznala-prozatimni-schvaleni-system', 'https://autonet.bug.hr/propisi/teslin-fsd-pod-nadzorom-ipak-odobren-u-hrvatskoj-63235'], 'eu'],
  ['2026-09-29', 'Norway signs the EU declaration on cross-border tests of self-driving vehicles.', 'https://transport.ec.europa.eu/news-events/news/portugal-slovakia-and-norway-join-cross-border-initiative-autonomous-vehicle-testbeds-2026-09-29_en', 'no'],
  ['2026-10-06', 'The EU committee does not vote. Authorities in most countries said that they were not ready. Norway had sent input before the June meeting, and sent none before this one.', ['https://www.stortinget.no/no/Saker-og-publikasjoner/Sporsmal/Skriftlige-sporsmal-og-svar/Skriftlig-sporsmal/?qnid=127642', 'https://web.archive.org/web/20261023090515/https://www.vegvesen.no/fag/trafikk/its-portalen/its-i-statens-vegvesen/metr/forerstottesystemer/'], 'eu'],
  ['2026-10-08', 'KrF\'s transport spokesperson asks if Norway would consider recognising it nationally if the EU approves it, and points to Denmark.', 'https://www.stortinget.no/no/Saker-og-publikasjoner/Sporsmal/Skriftlige-sporsmal-og-svar/Skriftlig-sporsmal/?qnid=127642', 'no'],
  ['2026-10-08', 'Tesla drops the FSD name in Norway and the rest of Europe. It is now Tesla Assisted Driving.', 'https://www.tek.no/nyheter/nyhet/i/vl9npm/tesla-vraker-full-selvkjoering-navnet', 'no'],
  ['2026-10-16', 'The minister answers: wait for the EU, then relate to an EU approval in line with the EEA agreement. Names sudden takeover as a risk, and speed limits and hands off as breaks with the rules of today.', 'https://www.stortinget.no/no/Saker-og-publikasjoner/Sporsmal/Skriftlige-sporsmal-og-svar/Skriftlig-sporsmal/?qnid=127642', 'no'],
  ['2026-10-16', 'Slovakia accepts it. Latvia follows on 26 October.', ['https://www.mindop.sk/media/tlacove-spravy/detail/slovensko-umoznilo-ciastocne-autonomne-riadenie-aut', 'https://lvportals.lv/dienaskartiba/396226-latvija-atzist-niderlande-izsniegto-provizorisko-tipa-apstiprinajumu-tesla-izstradatajai-vaditaja-paligsistemai-2026'], 'eu'],
  ['2026-10-30', 'Statens vegvesen rules out an earlier start as long as the system does not meet UN Regulation 171, and holds back customer demos.', ['https://web.archive.org/web/20261115165926/https://www.vegvesen.no/fag/trafikk/its-portalen/its-i-statens-vegvesen/metr/forerstottesystemer/', 'https://itavisen.no/2026/10/30/tesla-fsd-vegvesenet-oppdatering-oktober-2026/'], 'no'],
  ['2026-11-10', 'Finland accepts it. Italy follows on 19 November.', ['https://www.traficom.fi/en/news/teslas-driver-assistance-system-now-permitted-finnish-roads', 'https://www.mit.gov.it/comunicazione/news/guida-assistita-libera-del-mit-al-sistema-tesla'], 'eu'],
  ['2026-11-21', 'Oslo Ap adopts its programme for 2027 to 2031 on 21 to 22 November. It has no word on self-driving, the 2023 programme had one line. Silence is not a no.', 'https://oslo.arbeiderpartiet.no/nyheter/vi-lager-nytt-bystyreprogram/', 'no'],
  ['2026-12-04', 'China: Tesla starts sending the current version to owners, hands on the wheel, newer cars only. Tesla calls the approval partial, and no statement from an authority was found. A simpler version from February 2025 was suspended.', ['https://carnewschina.com/2026/12/04/tesla-starts-pushing-its-fsd-based-driver-assistance-to-owners-in-china-pulls-eap-from-its-website/', 'https://cnevpost.com/2026/12/04/musk-tesla-fsd-could-win-china-eu-approval-dec/'], 'world'],
  ['2026-12-07', 'The minister tells the Storting that EU type approved vehicles can be registered in Norway, with no stricter technical rules than the common EU rules. The question was about buses.', 'https://www.stortinget.no/no/Saker-og-publikasjoner/Sporsmal/Skriftlige-sporsmal-og-svar/Skriftlig-sporsmal/?qnid=131350', 'no'],
  ['2026-12-11', 'Latin America: Tesla says Chile, Colombia, Uruguay and Argentina are next.', 'https://teslanorth.com/2026/12/12/tesla-fsd-supervised-south-america-four-countries/', 'world'],
  ['2026-12-12', 'Uruguay: the first cars get it. Colombia follows on 13 December. Not all owners yet.', ['https://www.elobservador.com.uy/ciencia-y-tecnologia/un-tesla-manejo-solo-374-km-rivera-montevideo-y-varios-usuarios-muestran-como-funciona-otros-puntos-uruguay-n6067156', 'https://www.elcolombiano.com/tecnologia/carros-tesla-fsd-que-se-manejan-solos-ya-recorren-las-calles-de-medellin-BD45133301'], 'world'],
  ['2026-12-15', 'The EU committee votes yes: 22 for, 0 against, 1 abstained, and 4 countries were not represented. Norway takes part in the meetings, but has no vote and must leave the room during the vote. The text of the decision is not public yet.', ['https://ec.europa.eu/transparency/comitology-register/core/api/integration/ers/561602/120276/1/attachment', 'https://ec.europa.eu/transparency/comitology-register/core/api/integration/ers/rulesProcedure/C35300'], 'eu'],
  ['2026-12-17', 'Chile: official launch for customers. No approval from an authority was found.', 'https://tecnautas.cl/2026/12/18/tesla-lanza-en-chile-full-self-driving-supervisado-su-sistema-de-asistencia-a-la-conduccion-mas-avanzado/', 'world'],
  ['2026-12-18', 'KrF\'s transport spokesperson asks Norway to follow the EU and approve it. No party decision was found.', ['https://www.finansavisen.no/motor/2026/12/18/8404672/krf-politiker-ber-staten-godkjenne-teslas-selvkjoring', 'https://www.adressa.no/nyheter/innenriks/i/AR3J25/krf-politiker-ber-norge-foelge-eu-og-godkjenne-teslas-selvkjoering'], 'no'],
  ['2026-12-18', 'Switzerland approves it by its own rules, after a request at the end of November. By press reports the driver must keep hands on the wheel. Tesla announced the start on 21 December.', ['https://blog.astra.admin.ch/automatisiertes-oder-assistiertes-fahren-die-wichtigsten-unterschiede-zwischen-den-stufen-2-und-3/', 'https://www.20min.ch/story/tesla-fahrassistent-in-der-schweiz-zugelassen-99-fr-im-monat-103690086'], 'eu'],
  ['2026-12-21', 'The minister repeats the same three concerns, and waits for the formal EU decision.', 'https://www.vg.no/nyheter/i/GPQxjV/tesla-kan-faa-groent-lys-i-norge-bekymret', 'no'],
  ['2026-12-22', 'Germany accepts it, as EU country number 13.', 'https://www.electrive.com/2026/12/23/germany-approves-teslas-driver-assistance-system/', 'eu'],
  ['2026-12-28', 'Sweden accepts it, as EU country number 14, without waiting for the formal EU decision. Norway is now the only country in Scandinavia without it.', ['https://swedenherald.com/article/teslas-supervised-self-driving-feature-approved-for-use-in-sweden', 'https://www.tv2.no/broom/na-sier-ogsa-svenskene-ja/19570711/'], 'eu'],
  ['2026-12-28', 'Saudi Arabia: Tesla says that it is approved and comes soon, the first in the Middle East. The Saudi authority has only confirmed trials. Malaysia and Thailand are announced the same week. None has a start date.', ['https://teslant.com/en/news/tesla-fsd-supervised-saudi-arabia-approval-sar-419-month-2026-12', 'https://driveteslacanada.ca/news/tesla-fsd-supervised-saudi-arabia/', 'https://www.notateslaapp.com/news/5275/tesla-fsd-approved-in-3-new-countries-in-asia-middle-east'], 'world'],
  ['Jan 2027', 'EU documents expected, mid January is an estimate. Then Statens vegvesen talks to the ministry, then to Tesla. No date for Norway. It is not settled if the EU decision needs its own EEA step, the agency says that it is assessing the law. For Ford BlueCruise in 2025 the agency and the ministry concluded that the EU approval applied in Norway, by Ford\'s account.', ['https://www.vegvesen.no/fag/trafikk/its-portalen/its-i-statens-vegvesen/metr/forerstottesystemer/', 'https://www.adressa.no/nyheter/innenriks/i/AR3J25/krf-politiker-ber-norge-foelge-eu-og-godkjenne-teslas-selvkjoering', 'https://ford-no.mynewsdesk.com/pressreleases/ford-utvider-den-haandfrie-bluecruise-teknologien-til-elektriske-puma-og-ranger-ladbar-hybrid-3415956'], 'no'],
  ['2027-01-29', 'Oslo Høyre decides its local programme on 29 to 30 January. The draft wants to open up for self-driving transport. It does not name Tesla FSD.', ['https://hoyre.no/content/uploads/sites/408/2026/11/2.-utkast-til-Oslo-Hoyres-bystyreprogram-2027-2031.pdf', 'https://hoyre.no/oslo/aktuelt/byen-var-er-full-av-muligheter/'], 'no'],
  ['2027-02-13', 'Oslo MDG decides its local programme on 13 to 14 February. The proposal asks the state for local power to regulate and limit self-driving vehicles. It does not name Tesla FSD.', 'http://oslo.mdg.no/wp/files/2026/12/Endelig-forslag-fra-Oslo-MDGs-programkomite-1.pdf', 'no']
];
const COUNTRIES = [['Netherlands', '2026-04-10'], ['Lithuania', '2026-05-20'], ['Estonia', '2026-05-29'], ['Denmark', '2026-06-09'], ['Belgium', '2026-06-10'], ['Slovenia', '2026-09-07'], ['Czechia', '2026-09-21'], ['Croatia', '2026-09-28'], ['Slovakia', '2026-10-16'], ['Latvia', '2026-10-26'], ['Finland', '2026-11-10'], ['Italy', '2026-11-19'], ['Germany', '2026-12-22'], ['Sweden', '2026-12-28']];

const days = Math.ceil((new Date('2027-09-13T00:00:00+02:00') - Date.now()) / 864e5);
if (days > 0) $('#days').textContent = `${plural(days, 'day')} left. `;
$('#timeline').append(...TIMELINE.map(([d, t, u, r]) => el('li', { 'data-r': r }, el('time', {}, nice(d)), el('span', {}, t + ' ', ...[].concat(u).flatMap(x => [el('a', { href: x, rel: 'noopener', class: 'small' }, host(x)), shut(x) ? ' (closed to programs) ' : ' '])))));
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
  const cell = (v, grey) => el('td', {}, v.for || v.against ? el('span', { class: 'r ' + (grey ? 'ind' : v.for ? 'ipos' : 'ineg') }, el('span', { class: 'dot' }), v.for ? `Yes ${v.for}` : `No ${v.against}`) : '');
  $('#votes').append(el('tr', {}, ['Party', '2022', '2024', '2026 (used cars)'].map(h => el('th', {}, h))),
    ...MAIN.map(i => el('tr', {}, el('td', {}, el('b', {}, i)), cell(by[i].vote), cell(by[i].v24), cell(by[i].v26, true))));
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
    block('Want it, or want the technology faster: politicians', 'Jørgen H. Kristiansen (KrF) and Per Tarjei Åsvold (GP) asked for approval. The others want self-driving vehicles or driver assistance faster, and did not ask for Tesla FSD.', [...party(['pos']), ...pol(['pos', 'ipos'])]),
    block('Want to wait or want limits: politicians', 'The party that runs the ministry, and politicians who want to wait, want limits or criticised a self-driving project. I found no words on Tesla FSD from most of them. Accounts are missing where none was found.', [...party(['ineg', 'neg']), ...pol(['ineg', 'neg'])]),
    block('Want it, or want the technology faster: people, clubs and organisations', 'In favour of Tesla FSD or of the technology.', org(['pos', 'ipos'])),
    block('Against it now, or want to wait or limit it: organisations', 'All in an official role.', org(['neg', 'ineg'])),
    block('Neutral media and sites', 'Cover the case without taking a side.', D.voices.filter(v => v.r === 'ind' && (v.x || v.web))),
    block('Tesla clubs and groups', 'Clubs, Facebook groups and forums.', D.clubs.filter(c => c.tesla))
  );
  $('#clubtable').append(el('tr', {}, ['Name', 'Type', 'Members', 'Links'].map(h => el('th', {}, h))), ...D.clubs.map(c => el('tr', {},
    el('td', {}, el('b', {}, c.name)), el('td', {}, c.type), el('td', {}, c.members),
    el('td', { class: 'src' }, [['X', c.x], ['Facebook', c.fb], ['Instagram', c.ig], ['Web', c.web]].filter(l => l[1]).map(([n, u]) => el('a', { href: u, rel: 'noopener' }, n))))));
  addEventListener('hashchange', open);
  if (location.hash) open();
}).catch(() => { $('#chart').textContent = 'The data did not load. Reload the page, or open the files under "Use the data".'; });
