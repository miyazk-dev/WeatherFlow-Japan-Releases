#!/usr/bin/env python3
"""Build pre-generated HTML/CSS for WeatherFlow's static GitHub Pages site.

Usage: python3 build-static-pack.py SITE_ROOT [OUTPUT]
SITE_ROOT contains the unbundled or previously bundled HTML and the source CSS.
OUTPUT defaults to SITE_ROOT. Only generated files are written, with no dependencies.
"""
from pathlib import Path
from ast import literal_eval
import hashlib
from html import escape,unescape
import json
import re
import sys

source=Path(sys.argv[1]).resolve()
dest=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else source
rendered={}
generated=set()
SAFE_CSS=re.compile(r'<link rel="stylesheet" href="([^"]+)"(?: data-wf-css="([^"]+)")?>')
INLINE=re.compile(r'<style\b[^>]*>[\s\S]*?</style>')
NAV=re.compile(r'<nav class="atlas-tabs"[^>]*>[\s\S]*?</nav>')
ANCHOR=re.compile(r'<a href="([^"]+)"([^>]*)>')
RULE='<script type="speculationrules" id="wf-prefetch-rules">'+json.dumps({
    'prefetch':[{'where':{'selector_matches':'a[data-wf-prefetch]'},'eagerness':'moderate'}]
},separators=(',',':'))+'</script>'
SHELL_CSS='''
/* Browser-native transition between static documents. No browser-side router. */
@view-transition { navigation: auto; }
::view-transition-old(root),::view-transition-new(root){animation-duration:100ms}
@media(prefers-reduced-motion:reduce){
 ::view-transition-group(root),::view-transition-old(root),::view-transition-new(root){animation:none}
}
'''
MAIN_LINKS={'','index.html','weather-tools-beta.html','radar.html','guide.html','features.html'}

def relative_url(url):
 return url.split('?',1)[0].removeprefix('./')

def pack(folder,urls,role):
 contents=[]
 for url in urls:
  leaf=relative_url(url)
  if not re.fullmatch(r'[A-Za-z0-9._-]+\.css',leaf):raise ValueError(f'unsafe CSS source: {leaf}')
  data=(folder/leaf).read_text()
  if re.search(r'@(?:import|namespace)\b',data,re.I):raise ValueError(f'Unsupported CSS import or namespace: {leaf}')
  contents.append(f'/* {leaf} */\n'+data)
 css='\n'.join(contents)+(SHELL_CSS if role=='shell' else '\n')
 name='wf-'+role+'-'+hashlib.sha256(css.encode()).hexdigest()[:12]+'.css'
 key=folder.relative_to(source)/name
 rendered[key]=css
 generated.add(key)
 return '<link rel="stylesheet" href="./'+name+'" data-wf-css="'+escape('|'.join(urls),quote=True)+'">'

def css_groups(section,folder,is_pwa,keep_parallel=False):
 matches=list(SAFE_CSS.finditer(section))
 entries=[]
 for m in matches:
  urls=unescape(m[2]).split('|') if m[2] else [unescape(m[1])]
  entries.extend((url,m) for url in urls)
 if not entries:return section
 groups=[]
 for url,m in entries:
  f=relative_url(url)
  if keep_parallel or (not is_pwa and f=='style.css'):role='keep'
  elif not is_pwa and f in {'atlas-aligned-v1-daylight.css','daylight-v1.css'}:role='shell'
  else:role='pwa' if is_pwa else 'page'
  if role=='keep' or not groups or groups[-1][0]!=role:groups.append((role,[]))
  groups[-1][1].append((url,m))
 pieces={}
 for role,members in groups:
  urls=[url for url,m in members]
  start=members[0][1].start()
  mark=members[0][1].group(0) if role=='keep' else pack(folder,urls,role)
  pieces[start]=pieces.get(start,'')+mark
 return SAFE_CSS.sub(lambda m:pieces.get(m.start(),''),section)

def build_html(file,is_pwa):
 s=file.read_text()
 # Never move bundled CSS across inline CSS, where cascade order could change.
 head,tail=s.split('</head>',1)
 fragments=INLINE.split(head)
 styles=INLINE.findall(head)
 head=''.join(css_groups(chunk,file.parent,is_pwa,file.name=='weather.html')+(styles[i] if i<len(styles) else '') for i,chunk in enumerate(fragments))
 head=re.sub(r'<script type="speculationrules" id="wf-prefetch-rules">[\s\S]*?</script>','',head)
 head=re.sub(r'<style id="wf-navigation-motion">[\s\S]*?</style>','',head)
 if not is_pwa and file.name=='weather.html':head+='<style id="wf-navigation-motion">'+SHELL_CSS+'</style>'
 if not is_pwa:
  def eligible(m):
   rest=m[2].replace(' data-wf-prefetch','')
   if relative_url(m[1]) in MAIN_LINKS and 'aria-current=' not in rest and '#' not in m[1] and '?' not in m[1]:
    rest+=' data-wf-prefetch'
   return '<a href="'+m[1]+'"'+rest+'>'
  tail=NAV.sub(lambda m:ANCHOR.sub(eligible,m[0]),tail,1)
 return head+(RULE if not is_pwa else '')+'</head>'+tail

for folder in (source,source/'pwa'):
 for file in sorted(folder.glob('*.html')):
  rendered[file.relative_to(source)]=build_html(file,folder!=source)
sw=(source/'pwa/sw.js').read_text()
bundle_urls=sorted('./'+k.name for k in generated if k.parent==Path('pwa'))
m=re.search(r'const source = \[([\s\S]*?)\];',sw)
assert m,'Missing PWA cache manifest'
entries=[u for u in literal_eval('['+m[1]+']') if not u.endswith('.css')]
new_urls=entries+bundle_urls
assert all((source/'pwa'/u).exists() or Path('pwa')/u.removeprefix('./') in generated for u in new_urls)
sw=sw[:m.start()]+'const source = '+json.dumps(new_urls,ensure_ascii=False,separators=(',',':'))+';'+sw[m.end():]
fingerprint=hashlib.sha256()
for url in new_urls:
 key=Path('pwa')/('index.html' if url=='./' else url.removeprefix('./'))
 fingerprint.update(str(key).encode())
 fingerprint.update(rendered[key].encode() if key in rendered else (source/key).read_bytes())
digest=fingerprint.hexdigest()[:12]
sw=re.sub(r"const cacheName = prefix \+ '[^']+';",f"const cacheName = prefix + 'static-{digest}';",sw,count=1)
rendered[Path('pwa/sw.js')]=sw
for key,val in rendered.items():
 out=dest/key
 out.parent.mkdir(parents=True,exist_ok=True)
 out.write_text(val)
print(f'{len([k for k in rendered if k.suffix==".html"])} static pages, {len(generated)} content-versioned CSS bundles')
