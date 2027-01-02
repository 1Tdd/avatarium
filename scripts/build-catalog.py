"""Build metadata only. Never changes cloud files or manifest references."""
import json,pathlib,re,unicodedata,datetime,email.utils
TODAY=datetime.date.today()
ROOT=pathlib.Path(__file__).resolve().parents[1]
source=json.loads((ROOT/'audit/catalog-source.json').read_text('utf8'))
remote=json.loads((ROOT/'audit/pcloud-share-current.json').read_text('utf8'))['metadata']
files={f['name']:f for f in remote['contents']}
rows=json.loads((ROOT/'audit/label-provenance.json').read_text('utf8'))
provenance={(r['pack'],r['nome_nuovo']):r['metodo'] for r in rows}
categories=json.loads((ROOT/'scripts/categories.json').read_text('utf8'))
CATEGORY={folder:name for name,folders in categories['packs'].items() for folder in folders}
# The same pictures on a dark background: "Dark versions/<folder> (Dark)" with its own manifest. They belong to their pack and are not counted twice.
DARK='Dark versions';dark_files={f['name']:f for f in files[DARK]['contents']} if DARK in files else {}
out=ROOT/'public/data';(out/'packs').mkdir(parents=True,exist_ok=True)
def slug(s):return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()).strip('-')
pack_summaries=[];search=[];all_images=[]
for p in source:
 folder=p['folder'];pid=slug(folder);rf=files[folder];rfiles={f['name']:f for f in rf['contents']};images=[]
 title=folder.split(' - ',1)[1]
 # The category filter of the site. A new pack must be placed in scripts/categories.json first, so none ends up in a vague group.
 universe=CATEGORY.get(folder) or categories['platforms'].get(p['platform'])
 assert universe,f'{folder}: add it to a category in scripts/categories.json'
 franchises=[]
 if title not in ['General','Other','PS One Classics','PS2 Classics','Adults','Animated Avatars','Pop Culture Animated','Disney Collection','Disney TV and Junior','Wildlife','20th Century','Marvel','Pixar','Star Wars','Rockstar Icons','Classics','Adult Swim','ASL Heroes']:
  franchise=re.sub(r' (Season \d+|S\d+.*|II|III|IV)$','',title);franchises.append(franchise)
 for x in p['images']:
  # Names are shown exactly as they are in the library: fix a wrong one on pCloud, never here.
  name=x['name'];assert name.strip(),x['path']
  provisional='descrizione' in provenance.get((folder,name),'')
  # Tag mixed Disney packs only where the label explicitly names a franchise.
  if p['platform']=='Disney Plus' and ' - ' in x['name']:
   tag=x['name'].split(' - ')[0]
   if tag not in ['Unconfirmed portrait']:franchises.append(tag)
  f=rfiles[x['path'].split('/',1)[1]];assert f['size']==x['bytes']
  item=dict(id=str(f['fileid']),name=name,path=x['path'],bytes=x['bytes'],width=x['width'],height=x['height'],animated=x['animated'],provisional=provisional)
  images.append(item);all_images.append(item)
  search.append(dict(pack=pid,id=item['id'],name=name,animated=x['animated'],px=min(x['width'],x['height'])))
 # Refresh source-backed search labels without changing filenames.
 summary=dict(id=pid,title=title,folder=folder,folderId=rf['folderid'],added=email.utils.parsedate_to_datetime(rf['created']).date().isoformat(),platform=p['platform'],universe=universe,franchises=sorted(set(franchises)),count=len(images),animated=sum(x['animated'] for x in images),bytes=sum(x['bytes'] for x in images),manifest=p['manifest'],manifestId=files[p['manifest']]['fileid'],manifestBytes=files[p['manifest']]['size'],preview=images[:3])
 dark_images=None;df=dark_files.pop(f'{folder} (Dark)',None)
 if df:
  manifest=dark_files.pop(f'pack - {folder} (Dark).json');dfiles={f['name']:f for f in df['contents']};dark_images=[]
  for item,entry in zip(images,search[-len(images):]):
   f=dfiles[item['path'].split('/',1)[1]];assert (f['width'],f['height'])==(item['width'],item['height']),f['name']
   dark_images.append({**item,'id':str(f['fileid']),'path':f"{DARK}/{df['name']}/{f['name']}",'bytes':f['size'],'base':item['id']});item['dark']=entry['dark']=str(f['fileid'])
  summary['dark']=dict(folder=df['name'],folderId=df['folderid'],bytes=sum(x['bytes'] for x in dark_images),manifest=manifest['name'],manifestId=manifest['fileid'],manifestBytes=manifest['size'],preview=dark_images[:3])
 pack_summaries.append(summary)
 (out/'packs'/f'{pid}.json').write_text(json.dumps(dict(**summary,images=images,**(dict(darkImages=dark_images) if dark_images else {})),ensure_ascii=False,separators=(',',':')),encoding='utf8')
assert not dark_files,f'Dark versions without a pack: {list(dark_files)}'
assert len(pack_summaries)==len(source) and len({x['id'] for x in all_images})==len(all_images)
summary=dict(version=TODAY.strftime('%Y.%m.%d'),auditedAt=TODAY.isoformat(),packCount=len(pack_summaries),imageCount=len(all_images),animatedCount=sum(x['animated'] for x in all_images),imageBytes=sum(x['bytes'] for x in all_images),rootFolderId=remote['folderid'],globalManifestId=files['avatarium-all-avatars.json']['fileid'],globalManifestBytes=files['avatarium-all-avatars.json']['size'],packs=pack_summaries)
# A renamed pack gets a new address: drop the page data of the old one (and add the old address to public/_redirects).
for f in (out/'packs').glob('*.json'):
 if f.stem not in {p['id'] for p in pack_summaries}:f.unlink();print('Removed',f.name)
(out/'catalog.json').write_text(json.dumps(summary,ensure_ascii=False,separators=(',',':')),encoding='utf8')
(out/'search.json').write_text(json.dumps(search,ensure_ascii=False,separators=(',',':')),encoding='utf8')
config=dict(shareCode='kZKKkV7ZVz5DoM2iQT0H8FcDgRrkUFXp8boV',shareUrl='https://e.pcloud.link/publink/show?code=kZKKkV7ZVz5DoM2iQT0H8FcDgRrkUFXp8boV',apiOrigin='https://eapi.pcloud.com',downloadsEnabled=True,previewsEnabled=True,previewLimitBytes=16*1024*1024,siteUrl='',contactEmail='',contactUrl='',torboxReferralUrl='',downloadAudit=None)
previous=ROOT/'public/site-config.json'
if previous.exists():
 for k,v in json.loads(previous.read_text('utf8')).items():
  if k in ('siteUrl','contactEmail','contactUrl','torboxReferralUrl','libraryArchive','googleVerification','bingVerification') and v:config[k]=v
import runpy;runpy.run_path(str(ROOT/'scripts/sync-counts.py'))
audit=ROOT/'audit/pcloud-download-audit.json'
if audit.exists():config['downloadAudit']=json.loads(audit.read_text('utf8'))
(ROOT/'public/site-config.json').write_text(json.dumps(config,indent=2),encoding='utf8')
print(f'Catalog built: {len(pack_summaries)} packs / {len(all_images)} images; only metadata in public/data.')
