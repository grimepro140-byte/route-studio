import json, gzip, hashlib, urllib.request, time, ipaddress
from pathlib import Path
from dat_reader import _fields, _site, _ip, read_dat

base = 'https://grimepro140-byte.github.io/tachyon-dat/'
def fetch(url):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url,timeout=90) as response:
                return response.read()
        except OSError:
            if attempt == 2:
                raise
            time.sleep(3)

def varint(value):
    out = bytearray()
    while value >= 128:
        out.append((value & 127) | 128)
        value >>= 7
    out.append(value)
    return bytes(out)

def field(number, data):
    return varint(number*8+2) + varint(len(data)) + data

def extract(project, kind, needed):
    if project == 'tachyon':
        manifest = json.loads(fetch(base+'build.json'))
        body = gzip.decompress(fetch(base+manifest['data'][kind].removeprefix('./')))
        if hashlib.sha256(body).hexdigest() != manifest['files'][kind]['sha256']:
            raise ValueError('Tachyon checksum mismatch')
    elif project == 'roscomvpn':
        manifest = json.loads(fetch(base+project+'/catalog.json'))
        sha = manifest['assets'][kind+'.dat'][0]
        url = f'https://raw.githubusercontent.com/hydraponique/roscomvpn-{kind}/{sha}/release/{kind}.dat'
        body = fetch(url)
        if hashlib.sha256(body).hexdigest() != fetch(url+'.sha256').decode().split()[0]:
            raise ValueError('RoscomVPN checksum mismatch')
    else:
        body = fetch(base+project+'/'+kind+'.dat')
    found = {}
    for number,wire,raw in _fields(body):
        if (number,wire)!=(1,2):
            continue
        name = next(v.decode().lower() for n,w,v in _fields(raw) if n==1 and w==2)
        if name in needed:
            found[name]=raw
    if needed-set(found):
        raise ValueError(f'Missing categories {needed-set(found)}')
    return found

def mihomo(raw,kind):
    parsed = _site(raw) if kind=='geosite' else _ip(raw)
    if parsed.get('inverse'):
        raise ValueError('Inverse GeoIP requires a separate rule')
    types={'full':'DOMAIN','suffix':'DOMAIN-SUFFIX','regex':'DOMAIN-REGEX','keyword':'DOMAIN-KEYWORD'}
    for row in parsed['entries']:
        value=row['value']
        if kind=='geoip':
            network=ipaddress.ip_network(value,strict=False)
            yield ('IP-CIDR6' if network.version==6 else 'IP-CIDR')+','+str(network)
        else:
            yield types[row['type']]+','+value

profiles=json.loads(Path('web/profiles.json').read_text())
required={}
for p in profiles:
    for group in ('direct','proxyRules','block'):
        for ref in p[group]['cats']:
            source,kind,name=ref.split(':')
            required.setdefault((source,kind),set()).add(name)
data={key:extract(*key,names) for key,names in required.items()}
for p in profiles:
    root=Path('web/out')/p['id']
    refs=set(ref for g in ('direct','proxyRules','block') for ref in p[g]['cats'])
    for kind in ('geoip','geosite'):
        chunks=[]
        for ref in sorted(refs):
            project,db,name=ref.split(':')
            if db!=kind:
                continue
            raw=data[project,kind][name]
            key=ref.replace(':','-')
            chunk=bytearray(field(1,key.upper().encode()))
            for n,w,v in _fields(raw):
                if n==1:
                    continue
                if w==2:
                    chunk.extend(field(n,v))
                elif w==0:
                    chunk.extend(varint(n*8)+varint(v))
                else:
                    raise ValueError('Unexpected category field')
            chunks.append(field(1,bytes(chunk)))
            with (root/(key+'.txt')).open('w',encoding='utf-8') as output:
                for line in mihomo(raw,kind):
                    output.write(line+'\n')
        if chunks:
            path=root/(kind+'.dat')
            path.write_bytes(b''.join(chunks))
            assert len(read_dat(path,kind))==len(chunks)
