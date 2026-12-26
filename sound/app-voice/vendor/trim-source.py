from pathlib import Path
import re,gzip,sys
source=Path(sys.argv[1]);s=(source/'espeak-ng.js').read_text(); raw=(source/'espeak-ng.data').read_bytes(); m=re.search(r'loadPackage\(\{files:\[(.*?)\],remote_package_size:(\d+)\}\)',s)
records=re.findall(r'\{filename:"([^"]+)",start:(\d+),end:(\d+)\}',m[1]);buf=bytearray();new=[]
for n,a,b in records:
 rel=n.split('/espeak-ng-data/',1)[1]
 if rel in ('en_dict','ru_dict','intonations','phondata','phonindex','phontab','lang/gmw/en','lang/gmw/en-US','lang/zle/ru') or rel.startswith('voices/!v/'):
  new.append('{filename:"%s",start:%d,end:%d}'%(n,len(buf),len(buf)+int(b)-int(a)));buf.extend(raw[int(a):int(b)])
out=Path(sys.argv[2]);out.mkdir(exist_ok=True)
s=s[:m.start()]+('loadPackage({files:['+','.join(new)+'],remote_package_size:'+str(len(buf))+'})')+s[m.end():];(out/'espeak-ng.mjs').write_text(s)
(out/'espeak-ng.data.gz').write_bytes(gzip.compress(buf,compresslevel=9,mtime=0))
(out/'espeak-ng-COPYING.txt').write_bytes((source/'COPYING').read_bytes())
print('trimmed',len(records),len(new),len(buf),(out/'espeak-ng.data.gz').stat().st_size)

for i in range(0,(out/'espeak-ng.data.gz').stat().st_size,1048576):
 (out/('voice-data-%02d.bin'%(i//1048576))).write_bytes((out/'espeak-ng.data.gz').read_bytes()[i:i+1048576])
