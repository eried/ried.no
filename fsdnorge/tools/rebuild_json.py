"""Builds data/data.json from the CSV files in data/. Fix the CSV files, then run this.
Usage: python rebuild_json.py [page folder]
The date comes from the chip at the top of index.html."""
import csv, json, os, re, sys

PAGE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
R = {'Positive': 'pos', 'Indirectly positive': 'ipos', 'Independent': 'ind',
     'Indirectly negative': 'ineg', 'Negative': 'neg', 'No public position found': 'none'}
TOPIC = {'Tesla FSD': 'fsd', 'Self-driving': 'selfdriving', 'Driver assistance': 'driver_assist', 'Tesla or Musk': 'tesla'}
PNAME = {'Høyre': 'H', 'Venstre': 'V', 'Senterpartiet': 'Sp', 'Fremskrittspartiet': 'FrP', 'Arbeiderpartiet': 'Ap', 'Rødt': 'R', 'SV': 'SV', 'Sosialistisk Venstreparti': 'SV',
         'KrF': 'KrF', 'Kristelig Folkeparti': 'KrF', 'MDG': 'MDG', 'Miljøpartiet De Grønne': 'MDG', 'Partiet Sentrum': 'Sentrum', 'FrP': 'FrP', 'Ap': 'Ap', 'Sp': 'Sp'}
MONTH = 'January February March April May June July August September October November December'.split()


def load(name):
    with open(os.path.join(PAGE, 'data', name), encoding='utf-8-sig', newline='') as f:
        head, *rows = csv.reader(f)
    bad = [i for i, r in enumerate(rows, 2) if len(r) != len(head)]
    if bad:
        sys.exit(f'{name}: wrong number of columns in line {bad}')
    return [dict(zip(head, r)) for r in rows]


def acc(r):
    return dict(x=r['x'], ig=r['instagram'], fb=r['facebook'], email=r['email'])


def said(r):
    return dict(date=r['date'], ev=r['evidence'], urls=r['sources'].split())


def count(s):
    """'5 for, 4 absent' becomes {'for': 5, 'absent': 4}"""
    return {k: int(n) for n, k in re.findall(r'(\d+) (for|against|absent)', s)}


votes = {r['name']: r for r in load('votes.csv')}
parties = []
for r in load('parties.csv'):
    v = votes.get(r['name'], dict(vote_2024='', vote_2026=''))
    parties.append(dict(id=r['party'], name=r['name'], leader=r['leader'],
                        fsd=dict(r=R[r['tesla_fsd']], date=r['tesla_fsd_date'], ev=r['tesla_fsd_evidence']),
                        gen=dict(r=R[r['self_driving']], date=r['self_driving_date'], ev=r['self_driving_evidence']),
                        urls=r['sources'].split(), **acc(r),
                        vote={k: int(r['vote_2022_' + k]) for k in ('for', 'against', 'absent') if int(r['vote_2022_' + k])},
                        seats=int(r['seats']), v24=count(v['vote_2024']), v26=count(v['vote_2026'])))
people = []
for r in load('people.csv'):
    v = votes.get(r['name'], {})
    people.append(dict(id=v.get('id') or r['name'], name=r['name'], party=r['party'], group=r['group'], role=r['role'], com=r['committee'],
                       via=R[r['party_position_on_tesla_fsd']], vote=r['vote_2022'], r=R[r['own_position']], **said(r), **acc(r)))
    for k, c in (('v24', 'vote_2024'), ('v26', 'vote_2026')):
        if v.get(c):
            people[-1][k] = v[c]
bodies = [dict(id=r['name'], name=r['name'], kind=r['kind'], org=r['organisation'], role=r['role'], r=R[r['position']],
               **said(r), **acc(r)) for r in load('bodies.csv')]
clubs = [dict(name=r['name'], type=r['type'], members=r['members'], members_date=r['members_date'], x=r['x'], ig=r['ig'], fb=r['fb'], web=r['web'],
              other=r['other'], note=r['note'], position=r['position'],
              tesla='tesla' in (r['name'] + r['type']).lower() and 'site' not in r['type'].lower()) for r in load('clubs.csv')]
voices = []
for r in load('voices.csv'):
    c = next((c for c in clubs if c['name'].startswith(r['name'] + ' (')), {})  # a club that is also a voice, Tesla Owners Club Norway (TOCN)
    voices.append(dict(id=c['name'][len(r['name']) + 2:-1] if c else r['name'], name=r['name'], group='voice', party='', role=r['role'], r=R[r['position']],
                       **said(r), note=r['note'], x=r['x'], ig=c.get('ig', ''), fb=c.get('fb', ''), web=r['web'], email=''))

# every dated statement goes to the person or body, else to the party
where = {x['name']: x for x in people + bodies + voices}
byid = {p['id']: p for p in parties}
lost = []
for r in load('statements.csv'):
    item = dict(d=r['date'], t=TOPIC[r['topic']], s=r['direction'], w=r['what'], u=r['source'])
    t = where.get({'Statens vegvesen': 'Statens vegvesen (SVV)'}.get(r['name'], r['name'])) or byid.get(PNAME.get(r['name']))
    if not t and r['party'] in byid and item['t'] != 'tesla':
        t = byid[r['party']]
        item['n'] = r['name']
    if t:
        t.setdefault('more', []).append(item)
    else:
        lost.append(r['name'])
for x in people + bodies + voices + parties:
    x.get('more', []).sort(key=lambda i: i['d'], reverse=True)

d, m, y = re.search(r'Checked (\d+) (\w+) (\d{4})', open(os.path.join(PAGE, 'index.html'), encoding='utf-8').read()).groups()
data = dict(updated=f'{y}-{MONTH.index(m) + 1:02}-{int(d):02}', parties=parties, people=people, bodies=bodies, clubs=clubs, voices=voices)
with open(os.path.join(PAGE, 'data/data.json'), 'w', encoding='utf-8', newline='') as f:
    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
print({k: v if k == 'updated' else len(v) for k, v in data.items()}, 'statements not on a card:', sorted(set(lost)))
print('votes.csv names without a row:', sorted(set(votes) - {x['name'] for x in people + parties}))
