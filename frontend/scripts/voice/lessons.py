# Saves every live lesson to a file, ready to be recorded: python3 scripts/voice/lessons.py lessons.json
import sys
import json,urllib.request,concurrent.futures as F,time
B='https://adult-edu.org/api/v1'
def g(p):
  for k in range(4):
    try:return json.load(urllib.request.urlopen(urllib.request.Request(B+p,headers={'User-Agent':'Mozilla/5.0'}),timeout=30))
    except Exception as e:
      err=e;time.sleep(3*(k+1))
  raise err
T=g('/tracks');T=T if isinstance(T,list) else T.get('tracks') or T.get('data');ids=[]
for t in T:
  d=g('/tracks/'+t['slug'])
  for x in d['topics']:
    for l in x['lessons']:ids.append((t['slug'],x['title'],l['id']))
def one(i):
  r=g('/lessons/'+i[2]);r=r.get('lesson') or r.get('data') or r;c=r['contentBlocks'];c=json.loads(c) if isinstance(c,str) else c
  return dict(track=i[0],topic=i[1],id=r['id'],title=r['title'],summary=r.get('summary'),contentBlocks=c)
with F.ThreadPoolExecutor(8) as e:L=list(e.map(one,ids))
json.dump(L,open(sys.argv[1],'w'),ensure_ascii=False);print(len(T),'courses',len(L),'lessons')
