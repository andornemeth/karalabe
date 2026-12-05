import re,sys
page=open('src/page.html').read()
js='\n'.join(re.sub(r'^(export |import .*$)','',open('src/'+f+'.js').read(),flags=re.M) for f in ('slicer','veg','main','soup','cups','season','boot'))
CDN='https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'
for out,url in (('index.html',CDN),('artifact.html',CDN),('test.html','./node_modules/three/build/three.module.js')):
    pre='' if out=='artifact.html' else '<!doctype html><html lang="hu"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>body{margin:0}</style>'
    open(out,'w').write(pre+page.replace('__THREE_URL__',url).replace('/*__JS__*/',js))
print('built')
