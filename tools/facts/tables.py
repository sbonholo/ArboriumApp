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
        if re.search(r'\.(csv|txt|md|zip)$',f['key'],re.I) and f['size']<80e6:
            b=get(f['links']['self']); open('w_'+f['key'].replace('/','_'),'wb').write(b)
            if f['key'].endswith('.zip'):
                z=zipfile.ZipFile(io.BytesIO(b)); print(z.namelist())
            else: print('HEAD',f['key'],b[:1500].decode('utf8','replace'))
else:
    for page in ('https://www.fs.usda.gov/rds/archive/catalog/RDS-2016-0005','https://agdatacommons.nal.usda.gov/articles/dataset/Urban_tree_database/27006565'):
        try:
            t=get(page).decode('utf8','replace'); links=sorted(set(re.findall(r'href="([^"]*(?:zip|csv|download|ndownloader|box\.com)[^"]*)"',t,re.I))); print('LINKS',links[:40]); print('TEXT',re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' ',t))[:2500])
        except Exception as e: print('ERR',page,e)
