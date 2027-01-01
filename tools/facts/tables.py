# Reads the two published tables behind the growth and wood figures and prints what is in them.
# Urban Tree Database (US Forest Service, RDS-2016-0005) and Global Wood Density Database v2 (Zenodo 18262736).
import urllib.request, json, re, io, zipfile, sys, base64, gzip
UA={'User-Agent':'Mozilla/5.0 ArboriumFacts/1.0'}
def get(u):
    print('GET',u,flush=True)
    return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=180).read()
which=sys.argv[1]
if which=='wood':
    j=json.loads(get('https://zenodo.org/api/records/18262736')); print('TITLE',j['metadata']['title'],'| LICENSE',j['metadata'].get('license'),'| DOI',j.get('doi'))
    for f in j['files']: print('FILE',f['key'],f['size'])
    for f in j['files']:
        if 'gwddagg' in f['key'] and re.search(r'\.(csv|txt|md|zip)$',f['key'],re.I) and f['size']<80e6:
            b=get(f['links']['self']); open('w_'+f['key'].replace('/','_'),'wb').write(b)
            if f['key'].endswith('.zip'):
                z=zipfile.ZipFile(io.BytesIO(b)); print(z.namelist())
            else: print('DATA',f['key'],base64.b64encode(gzip.compress(b)).decode()) if 'species' not in f['key'] else None
else:
    j=json.loads(get('https://api.figshare.com/v2/articles/27006565')); print('TITLE',j['title'],'| LICENSE',j.get('license'),'| DOI',j.get('doi')); print('REFS',j.get('references'),j.get('related_materials'))
    for f in j['files']: print('FILE',f['name'],f['size'],f['download_url'],f.get('is_link_only'))
    for f in j['files']:
        if f.get('is_link_only') or f['size']>150e6: continue
        b=get(f['download_url']); print('SIG',b[:8])
        if b[:2]==b'PK':
            z=zipfile.ZipFile(io.BytesIO(b))
            for n in z.namelist(): print('IN',n,z.getinfo(n).file_size)
