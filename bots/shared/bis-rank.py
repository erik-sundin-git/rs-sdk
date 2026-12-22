# Ranks every wearable item per slot for melee/ranged/magic from server/content/**/*.obj.
# Usage: python3 bots/shared/bis-rank.py [top_n]. Tuples: melee (str, best attack, melee def), ranged (range atk, range str, defs), magic (magic atk, magic def, melee def).
# Weapons still need the effective-damage check (attack speed, spells/ammo) from learnings/bis-targets.md.
import os,re,json,sys
root=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'server', 'content')
items={}
for dp,_,fs in os.walk(root):
    for f in fs:
        if not f.endswith('.obj'): continue
        cur=None
        for line in open(os.path.join(dp,f),errors='ignore'):
            line=line.strip()
            m=re.match(r'^\[(.+)\]$',line)
            if m: cur={'id':m.group(1),'file':os.path.relpath(os.path.join(dp,f),root),'p':{}}; items[cur['id']]=cur; continue
            if not cur or '=' not in line: continue
            k,v=line.split('=',1)
            if k=='param':
                pk,pv=v.split(',',1)
                try: cur['p'][pk]=int(pv)
                except: cur['p'][pk]=pv
            else: cur[k]=v
P=lambda it,k: it['p'].get(k,0) if isinstance(it['p'].get(k,0),int) else 0
wear=[it for it in items.values() if 'wearpos' in it and not it.get('certtemplate') and not it.get('certlink','').startswith('_')]
def score(it,style):
    if style=='melee': return (P(it,'strengthbonus'), max(P(it,'stabattack'),P(it,'slashattack'),P(it,'crushattack')), P(it,'stabdefence')+P(it,'slashdefence')+P(it,'crushdefence'))
    if style=='ranged': return (P(it,'rangeattack')+ (P(it,'rangebonus') if it['wearpos']=='quiver' else 0), P(it,'rangebonus'), P(it,'rangedefence')+P(it,'stabdefence')+P(it,'slashdefence')+P(it,'crushdefence'))
    return (P(it,'magicattack'), P(it,'magicdefence'), P(it,'stabdefence')+P(it,'slashdefence')+P(it,'crushdefence'))
N=int(sys.argv[1]) if len(sys.argv)>1 else 6
for style in ['melee','ranged','magic']:
    print('=====',style)
    for slot in sorted({it['wearpos'] for it in wear}):
        c=[it for it in wear if it['wearpos']==slot]
        c.sort(key=lambda it:score(it,style),reverse=True)
        print(' ',slot,'|',' ; '.join(f"{it.get('name','?')}[{it['id']}]{'2h' if it.get('wearpos2')=='lefthand' else ''}{score(it,style)}" for it in c[:N]))
