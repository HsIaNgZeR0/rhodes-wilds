"""下載並整理終末地物品圖示。需要 Pillow；來源記錄於 endfield-sources.json。"""
import concurrent.futures, hashlib, io, json, urllib.request
from pathlib import Path
from PIL import Image, ImageDraw
ROOT=Path(__file__).resolve().parent.parent
manifest_path=ROOT/'assets/icon/endfield-sources.json'
manifest=json.loads(manifest_path.read_text(encoding='utf8'))
cache=ROOT/'work/endfield-originals';cache.mkdir(parents=True,exist_ok=True)
def prepare(entry):
    cached=cache/(entry['sourceId']+'.webp')
    if not cached.exists():
        req=urllib.request.Request(entry['imageUrl'],headers={'User-Agent':'RhodesWilds-asset-import/1.0'})
        with urllib.request.urlopen(req,timeout=30) as response: cached.write_bytes(response.read())
    raw=cached.read_bytes();im=Image.open(io.BytesIO(raw)).convert('RGBA');original=im.size
    bounds=im.getchannel('A').point(lambda a:255 if a>8 else 0).getbbox()
    if not bounds: raise ValueError('圖示完全透明：'+entry['sourceId'])
    im=im.crop(bounds);im.thumbnail((112,112),Image.Resampling.LANCZOS)
    output=Image.new('RGBA',(128,128));output.alpha_composite(im,((128-im.width)//2,(128-im.height)//2))
    output.save(ROOT/'assets/icon'/(entry['icon']+'.png'),optimize=True)
    entry.update(originalSize=list(original),crop=list(bounds),sourceSha256=hashlib.sha256(raw).hexdigest())
    return output
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool: images=list(pool.map(prepare,manifest['assets']))
manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
# 檢視用接觸表只放 work/，不放入遊戲資產。
sheet=Image.new('RGB',(7*152,6*156),'#18232d');draw=ImageDraw.Draw(sheet)
for n,(entry,im) in enumerate(zip(manifest['assets'],images)):
    x=(n%7)*152;y=(n//7)*156;sheet.paste(im,(x+12,y),im);draw.text((x+6,y+132),entry['gameId'],fill='#e8eef4')
sheet.save(ROOT/'work/endfield-icons-contact.png')
print('完成 '+str(len(images))+' 張 128×128 本機圖示，來源與裁切資訊已記錄。')
