"""Builds data/data.json and the CSV files from the research notes.
Usage: python build.py <notes folder> <raw data folder> <output folder>"""
import csv, json, re, sys, os, collections

NOTES, RAW, OUT = sys.argv[1:4]
R = {'positive': 'pos', 'indirectly positive': 'ipos', 'independent': 'ind',
     'indirectly negative': 'ineg', 'negative': 'neg', 'no public position found': 'none'}
PARTY = {'A': 'Ap'}
FSD = {'Ap': 'ineg', 'KrF': 'pos'}
VOTE = {1: 'absent', 2: 'for', 3: 'against'}
URL = re.compile(r'https?://[^\s<>|;]+')


def rating(s):
    s = re.sub(r'^\d\.\s*', '', s.strip().lower())
    s = re.sub(r'\s*\(.*', '', s)
    return R[s]


def urls(s):
    s = re.sub(r'\[[^\]]*\]\(([^)\s]+)\)', r' \1 ', s)
    out = []
    for u in URL.findall(s):
        u = u.rstrip(',.')
        if u not in out:
            out.append(u)
    return out


def one(s):
    u = urls(s)
    return u[0].replace('https://twitter.com/', 'https://x.com/') if u else ''


def mail(s):
    m = re.search(r'[\w.+-]+@[\w-]+(\.[\w-]+)+', s)
    return m.group(0) if m else ''


def tables(path):
    """Yields (heading, rows as dicts) for every markdown table."""
    head, cols, rows = '', None, []
    for line in open(path, encoding='utf-8').read().splitlines() + ['']:
        if line.startswith('|'):
            c = [x.strip() for x in line.strip().strip('|').split('|')]
            if cols is None:
                cols = c
            elif not set(''.join(c)) <= set('-: '):
                rows.append(dict(zip(cols, c)))
        else:
            if cols:
                yield head, cols, rows
            cols, rows = None, []
            if line.startswith('#'):
                head = line.strip('# ').strip()


def note(n):
    return os.path.join(NOTES, n)


def row(r):
    return dict(r=rating(r['Rating']), date='' if r['Date'] == 'none' else r['Date'],
                ev=r['Evidence in one sentence'], urls=urls(r['URL(s)']),
                x=one(r['X']), ig=one(r['Instagram']), fb=one(r['Facebook']), email=mail(r['Public email']))


# 2022 vote
v = json.load(open(os.path.join(RAW, 'st/vr19649.json'), encoding='utf-8'))
v = v[[k for k in v if k.endswith('_liste')][0]]
vote = {x['representant']['id']: VOTE[x['votering']] for x in v}
vname = {x['representant']['fornavn'] + ' ' + x['representant']['etternavn']: VOTE[x['votering']] for x in v}
pvote = collections.defaultdict(collections.Counter)
for x in v:
    p = x['representant']['parti']['id']
    pvote[PARTY.get(p, p)][VOTE[x['votering']]] += 1

# representatives
mps = list(csv.DictReader(open(os.path.join(RAW, 'mps.csv'), encoding='utf-8')))
got = {}
for i in range(1, 5):
    for r in csv.DictReader(open(os.path.join(RAW, f'out_batch{i}.csv'), encoding='utf-8-sig')):
        got[r['id']] = dict(r=rating(r['rating']), date=r['date'] if r['date'] != 'none' else '', ev=r['evidence'],
                            urls=urls(r['url']), x=one(r['x']), ig=one(r['instagram']), fb=one(r['facebook']), email=mail(r['email']))
com, extra = {}, []
for h, c, rows in tables(note('04_storting_record_and_local.md')):
    if h.startswith('Transport committee'):
        com = {r['Name']: row(r) for r in rows}
    if h.startswith('Other Storting'):
        extra = rows
OVER = {  # vote only is never a personal rating
    'Dagfinn Henrik Olsen': dict(r='none', date='', ev='Nothing said on record. Only votes with the party: for rule changes on self-driving vehicles in 2022, against concrete targets for automated transport in 2024.')}
people = []
for m in mps:
    d = got.get(m['id']) or com[m['name']]
    d = {**d, **OVER.get(m['name'], {})}
    p = PARTY.get(m['party'], m['party'])
    people.append(dict(id=m['id'], name=m['name'], party=p, group='rep', role='Storting, ' + m['county'],
                       com=m['committee'], via=FSD.get(p, 'none'), vote=vote.get(m['id'], 'not in Storting'),
                       **{**d, 'email': d['email'] or m['email']}))
ids = {p['name'] for p in people}

# former members with a statement
for r in extra:
    if 'not now' in r['Role on that date']:
        p = re.search(r'\((\w+)\)', r['Party or organisation']).group(1)
        p = PARTY.get(p, p)
        people.append(dict(id=r['Name'], name=r['Name'], party=p, group='former', role='Former Storting member', com='',
                           via=FSD.get(p, 'none'), vote=vname.get(r['Name'], 'not in Storting'), **row(r)))

# government
for h, c, rows in tables(note('02_government.md')):
    if 'Name' not in c or 'Rating' not in c:
        continue
    for r in rows:
        if r['Name'] in ids:
            continue
        p = re.search(r'\((\w+)\)', r['Party or organisation']).group(1)
        people.append(dict(id=r['Name'], name=r['Name'], party=p, group='gov', role=r['Role on that date'], com='',
                           via=FSD.get(p, 'none'), vote=vname.get(r['Name'], 'not in Storting'), **row(r)))
        ids.add(r['Name'])

# local
for h, c, rows in tables(note('04_storting_record_and_local.md')):
    if 'Name' in c and (h.startswith('Part 2') or h.startswith('Local org')):
        for r in rows:
            m = re.search(r'\((\w+)\)', r['Party or organisation'])
            p = {'FNB': 'Folkets'}.get(m.group(1), m.group(1)) if m else ''
            people.append(dict(id=r['Name'], name=r['Name'], party=p, group='local', role=r['Role on that date'], com='',
                               via='none', vote='not in Storting', **row(r)))

# bodies and spokespeople
bodies = []
for h, c, rows in tables(note('01_public_bodies_and_timeline.md')):
    if 'Name' in c and 'Rating' in c:
        for r in rows:
            person = 'Party tie' in r['Party or organisation']
            bodies.append(dict(id=r['Name'], name=r['Name'], kind='person' if person else 'org',
                               org=r['Party or organisation'].replace('. Party tie: none documented', '') if person else r['Party or organisation'],
                               tie='None documented' if person else '', role=r['Role on that date'], **row(r)))

# parties
SHORT = {'Folkets Parti': 'Folkets', 'Alliansen - Alternativ for Norge': 'Alliansen', 'Generasjonspartiet': 'GP', 'Konservativt': 'Kons',
         'Kystpartiet': 'Kyst', 'Liberalistene': 'Lib', 'Nordkalottfolket': 'NKF', 'Norgesdemokratene': 'ND', 'Partiet DNI': 'DNI',
         'Partiet Sentrum': 'Sentrum', 'Pensjonistpartiet': 'PP', 'Piratpartiet': 'Pirat'}
wd = {}
p_ = os.path.join(RAW, 'party_handles.json')
if os.path.exists(p_):
    wd = json.load(open(p_, encoding='utf-8'))
parties = []
for h, c, rows in tables(note('03_parties_and_election.md')):
    if 'Rating: Tesla FSD' not in c:
        continue
    for r in rows:
        m = re.search(r'\(([^)]+)\)\s*$', r['Name'])
        short = m.group(1) if m else r['Name']
        short = SHORT.get(short, short)
        raw = list(r.values())  # two Date and two Evidence columns share a name
        parties.append(dict(id=short, name=re.sub(r'\s*\([^)]+\)\s*$', '', r['Name']), leader=r['Leader now'],
                            fsd=dict(r=rating(r['Rating: Tesla FSD'])), gen=dict(r=rating(r['Rating: self-driving in general'])),
                            urls=urls(r['URL(s)']), x=one(r['X']), ig=one(r['Instagram']), fb=one(r['Facebook']), email=mail(r['Public email'])))
# duplicate column names: read the party rows again by position
for line in open(note('03_parties_and_election.md'), encoding='utf-8'):
    c = [x.strip() for x in line.strip().strip('|').split('|')]
    if len(c) == 13 and c[0] != 'Name' and not set(c[0]) <= set('-'):
        n = re.sub(r'\s*\([^)]+\)\s*$', '', c[0])
        for p in parties:
            if p['name'] == n:
                p['fsd'].update(date='' if c[3] == 'none' else c[3], ev=c[4])
                p['gen'].update(date='' if c[6] == 'none' else c[6], ev=c[7])
for p in parties:
    p['vote'] = dict(pvote.get(p['id'], {}))
    p['seats'] = sum(1 for x in people if x['group'] == 'rep' and x['party'] == p['id'])
    for k, u in wd.get(p['id'], {}).items():
        p[k] = p.get(k) or u


def load(n):
    f = os.path.join(RAW, n)
    return list(csv.DictReader(open(f, encoding='utf-8-sig'))) if os.path.exists(f) else []


# voices: skip people already listed with their organisation, and reporters without a position
named = {b['name'] for b in bodies}
SKIP = {'Kent Andersen', 'Tesla Owners Club Norway'}
voices = []
for r in load('voices.csv'):
    if r['name'] in named or r['name'] in SKIP or rating(r['rating']) == 'none':
        continue
    voices.append(dict(id=r['name'], name=r['name'], group='voice', party='', role=', '.join(x for x in (r['role'], r['organisation']) if x and x != 'none'),
                       r=rating(r['rating']), date=r['date'], ev=r['evidence'], urls=urls(r['url']), note=r['note'],
                       x=one(r['x']), ig=one(r['instagram']), fb=one(r['facebook']), web=one(r['website']), email=''))
clubs = []
for r in load('clubs.csv'):
    if 'not opened' in r['opened'] and 'profile.php' in r['facebook']:
        continue
    clubs.append(dict(name=r['name'], type=r['type'], members=r['members'], members_date=r['members_date'], x=one(r['x']), ig=one(r['instagram']),
                      fb=one(r['facebook']), web=one(r['website']), other=r['other'], note=r['note'], position=r['fsd_position'],
                      tesla='tesla' in (r['name'] + r['type']).lower() and 'site' not in r['type'].lower()))
tocn = next(r for r in load('voices.csv') if r['name'] == 'Tesla Owners Club Norway')
voices.insert(0, dict(id='TOCN', name='Tesla Owners Club Norway', group='voice', party='', role='Owners club, 5,487 paying members', r='pos', date=tocn['date'],
                      ev=tocn['evidence'], urls=urls(tocn['url']), note=tocn['note'], x=one(tocn['x']), ig=one(tocn['instagram']), fb=one(tocn['facebook']), web=one(tocn['website']), email=''))

# X accounts opened one by one on 2026-12-23. These are suspended, empty or taken over by spam.
DEAD = set(open(os.path.join(RAW, 'x_dead.txt'), encoding='utf-8').read().lower().split())
WORDS = [('His presentation says', 'The presentation says'), ('on X he hints', 'on X hints'), ('The fund he manages owns', 'The managed fund owns'),
         ('no view of his own', 'no own view'), ('he criticises', 'criticises'), ('he called', 'called'), ('and calls herself a technology optimist', 'and a self-described technology optimist'),
         ('In a signed commentary criticises', 'A signed commentary criticises'), ('His articles', 'The articles'), ('Is mostly positive', 'Mostly positive')]
for x in parties + people + bodies + voices + clubs:
    if x['x'].rstrip('/').split('/')[-1].lower() in DEAD:
        x['x'] = ''
    for k in ('ev', 'note'):
        for a, b_ in WORDS:
            if k in x:
                x[k] = x[k].replace(a, b_)
for x in people + bodies + voices:
    x['ev'] = re.sub(r'\b(\d\d)\.(\d\d)\.(20\d\d)\b', r'\3-\2-\1', x['ev'])
    if x['name'] == 'Geir Gråbein Nordby':  # calls it impressive, does not argue against approval
        x['r'] = 'ind'
for b in bodies:
    if b['name'] == 'TØI':
        b['x'] = 'https://x.com/TOIforsk'
CONTACT = {'Rødt': dict(x='https://x.com/Raudt'), 'Miljøpartiet De Grønne': dict(x='https://x.com/Partiet'), 'Venstre': dict(x='https://x.com/Venstre')}
for p in parties:
    p.update(CONTACT.get(p['name'], {}))
    p['fsd']['ev'] = p['fsd']['ev'].replace('She is positive', 'The minister is positive')

# round 2: every dated statement found, one file per search, and the two later votes
TOPIC = {'fsd': 'Tesla FSD', 'selfdriving': 'Self-driving', 'driver_assist': 'Driver assistance', 'tesla': 'Tesla or Musk'}
WEAK = re.compile(r'no words recorded|no view recorded|No own words|No opinion|Not quoted|only an example|No position\.|second hand: the county|county minutes were not found|date of the vo', re.I)
PNAME = {'Høyre': 'H', 'Venstre': 'V', 'Senterpartiet': 'Sp', 'Fremskrittspartiet': 'FrP', 'Arbeiderpartiet': 'Ap', 'Rødt': 'R', 'SV': 'SV', 'Sosialistisk Venstreparti': 'SV',
         'KrF': 'KrF', 'Kristelig Folkeparti': 'KrF', 'MDG': 'MDG', 'Miljøpartiet De Grønne': 'MDG', 'Partiet Sentrum': 'Sentrum', 'FrP': 'FrP', 'Ap': 'Ap', 'Sp': 'Sp'}
FIX = [('he and the government are', 'the minister and the government are'), (' Not about FSD.', ''), (', not FSD.', '.'), ('in his company', "in Musk's company"), ('and his support', 'and support'), ('MPs', 'representatives')]
RERATE = json.load(open(os.path.join(RAW, 'r2_ratings.json'), encoding='utf-8'))
for r in RERATE['add']:
    people.append({**dict(id=r['name'], group='local', com='', via='none', vote='not in Storting', x='', ig='', fb='', email=''), **r})
for x in people:
    x.update(RERATE['change'].get(x['name'], {}))
where = {x['name']: x for x in people + bodies + voices}
byid = {p['id']: p for p in parties}
statements, seen = [], set()
found = [r for f in sorted(os.listdir(os.path.join(RAW, 'r2'))) if f.endswith('.json') for r in json.load(open(os.path.join(RAW, 'r2', f), encoding='utf-8'))]
found.sort(key=lambda r: r['direction'] == 'neutral')  # when two searches found the same day, keep the one with a view
for r in found:
    if r['topic'] not in TOPIC or not r['opened'] or WEAK.search(r['what']):
        continue
    w = r['what']
    for a_, b_ in FIX:
        w = w.replace(a_, b_)
    w = re.sub(r' (Not|About) [^.]*FSD\.$', '', w)
    t = where.get({'Statens vegvesen': 'Statens vegvesen (SVV)'}.get(r['name'], r['name']))
    if not t and r['name'] in PNAME:
        t = byid[PNAME[r['name']]]
    k = (r['name'], r['date'] or r['url'], r['topic'])
    if k in seen:
        continue
    seen.add(k)
    item = dict(d=r['date'] or '', t=r['topic'], s=r['direction'], w=w, u=r['url'])
    statements.append(dict(name=r['name'], party=r['party'] or '', role=r['role_then'], date=item['d'], topic=TOPIC[r['topic']], direction=r['direction'], what=w, source=r['url']))
    if t:
        t.setdefault('more', []).append(item)
    elif r['party'] in byid and r['topic'] != 'tesla':
        byid[r['party']].setdefault('more', []).append({**item, 'n': r['name']})
for x in people + bodies + voices + parties:
    x.get('more', []).sort(key=lambda i: i['d'], reverse=True)
statements.sort(key=lambda r: r['date'], reverse=True)
for n_, i in (('v24', 23405), ('v26', 28760)):
    j = json.load(open(os.path.join(RAW, f'votes/{i}.json'), encoding='utf-8'))
    j = j[[k for k in j if k.endswith('_liste')][0]]
    who, tot = {}, collections.defaultdict(collections.Counter)
    for x in j:
        q = x['representant']['parti']['id']
        who[x['representant']['id']] = VOTE[x['votering']]
        tot[PARTY.get(q, q)][VOTE[x['votering']]] += 1
    for x in people:
        if x['group'] == 'rep' and x['id'] in who:
            x[n_] = who[x['id']]
    for q in parties:
        q[n_] = dict(tot.get(q['id'], {}))

data = dict(updated='2026-12-23', parties=parties, people=people, bodies=bodies, clubs=clubs, voices=voices)
os.makedirs(os.path.join(OUT, 'data'), exist_ok=True)
json.dump(data, open(os.path.join(OUT, 'data/data.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
NAMES = {b: a.capitalize() for a, b in R.items()}


def out(name, rows, cols):
    with open(os.path.join(OUT, 'data', name), 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow([c[0] for c in cols])
        for r in rows:
            w.writerow([c[1](r) for c in cols])


g = lambda k: (lambda r: ' '.join(r[k]) if isinstance(r[k], list) else r[k])
n = lambda k: (lambda r: NAMES[r[k]])
acc = [('x', g('x')), ('instagram', g('ig')), ('facebook', g('fb')), ('email', g('email'))]
ev = [('date', g('date')), ('evidence', g('ev')), ('sources', g('urls'))]
out('people.csv', people, [('name', g('name')), ('party', g('party')), ('group', g('group')), ('role', g('role')), ('committee', g('com')),
                           ('own_position', n('r')), ('party_position_on_tesla_fsd', n('via')), ('vote_2022', g('vote'))] + ev + acc)
out('bodies.csv', bodies, [('name', g('name')), ('kind', g('kind')), ('organisation', g('org')), ('party_tie', g('tie')), ('role', g('role')), ('position', n('r'))] + ev + acc)
out('parties.csv', parties, [('party', g('id')), ('name', g('name')), ('leader', g('leader')), ('seats', g('seats')),
                             ('tesla_fsd', lambda r: NAMES[r['fsd']['r']]), ('tesla_fsd_date', lambda r: r['fsd']['date']), ('tesla_fsd_evidence', lambda r: r['fsd']['ev']),
                             ('self_driving', lambda r: NAMES[r['gen']['r']]), ('self_driving_date', lambda r: r['gen']['date']), ('self_driving_evidence', lambda r: r['gen']['ev']),
                             ('vote_2022_for', lambda r: r['vote'].get('for', 0)), ('vote_2022_against', lambda r: r['vote'].get('against', 0)), ('vote_2022_absent', lambda r: r['vote'].get('absent', 0)),
                             ('sources', g('urls'))] + acc)

out('clubs.csv', clubs, [(k, g(k)) for k in ('name', 'type', 'members', 'members_date', 'position', 'x', 'fb', 'ig', 'web', 'other', 'note')])
out('voices.csv', voices, [('name', g('name')), ('role', g('role')), ('position', n('r'))] + ev + [('note', g('note')), ('x', g('x')), ('web', g('web'))])

out('statements.csv', statements, [(k, g(k)) for k in ('date', 'name', 'party', 'role', 'topic', 'direction', 'what', 'source')])

C = collections.Counter
print('people', len(people), C(p['group'] for p in people), 'dupes', [k for k, c in C(p['name'] for p in people).items() if c > 1])
print('reps', C(p['r'] for p in people if p['group'] == 'rep'), 'votes', C(p['vote'] for p in people if p['group'] == 'rep'))
print('gov', C(p['r'] for p in people if p['group'] == 'gov'), 'bodies', len(bodies), C(b['r'] for b in bodies))
print('parties', len(parties), C(p['fsd']['r'] for p in parties), C(p['gen']['r'] for p in parties), [(p['id'], p['seats'], p['vote']) for p in parties if p['seats']])
print('no email reps', [p['name'] for p in people if p['group'] == 'rep' and not p['email']])
print('rated without source', [p['name'] for p in people + bodies if p['r'] != 'none' and not p['urls']])
print('voices', C(x['r'] for x in voices), 'clubs', len(clubs), sum(c['tesla'] for c in clubs))
HE = re.compile(r'\b(he|she|his|her|him|himself|herself)\b', re.I)
print('pronouns', [(x.get('name'), x[k]) for x in people + bodies + voices + clubs for k in ('ev', 'note') if HE.search(x.get(k, ''))])
print('dash', [p['name'] for p in people + bodies if '\u2014' in json.dumps(p, ensure_ascii=False)])
print('statements', len(statements), C(r['topic'] for r in statements), 'pronouns', [(r['name'], r['what']) for r in statements if HE.search(r['what'])])
print('statement dash', [r['name'] for r in statements if '\u2014' in r['what']])
print('not placed', sorted({r['name'] for r in statements if r['name'] not in where and r['name'] not in PNAME and r['party'] not in byid}))
print('votes', [(p['id'], p['vote'], p['v24'], p['v26']) for p in parties if p['seats']])
