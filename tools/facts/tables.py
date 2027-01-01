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
    import subprocess
    for n,u in (('itree2023','https://www.itreetools.org/documents/1099/UnderstandingiTree2023.pdf'),('chicago','https://research.fs.usda.gov/download/treesearch/4285.pdf')):
        try:
            open('g.pdf','wb').write(get(u)); subprocess.run(['pdftotext','-layout','g.pdf','g.txt'],check=True)
            print('DATA',n+'.txt',base64.b64encode(gzip.compress(open('g.txt','rb').read())).decode())
        except Exception as e: print('ERR',u,e)
