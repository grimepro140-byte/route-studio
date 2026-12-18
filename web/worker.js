const loaded = new Map();
const decoder = new TextDecoder();
function* fields(bytes) {
  let pos = 0;
  function readInt() {
    let value = 0;
    for (let scale = 1; pos < bytes.length && scale <= 2 ** 49; scale *= 128) {
      const byte = bytes[pos++];
      value += (byte & 127) * scale;
      if (byte < 128) return value;
    }
    throw Error('Повреждённый DAT');
  }
  while (pos < bytes.length) {
    const key = readInt(), wire = key % 8;
    if (wire === 0) yield [key >> 3, readInt()];
    else {
      const length = wire === 2 ? readInt() : wire === 1 ? 8 : wire === 5 ? 4 : -1;
      if (length < 0 || pos + length > bytes.length) throw Error('Повреждённый DAT');
      yield [key >> 3, bytes.subarray(pos, pos += length)];
    }
  }
}
function parseDAT(bytes) {
  const categories = new Map();
  for (const [field, value] of fields(bytes)) {
    if (field !== 1) continue;
    for (const [part, name] of fields(value)) {
      if (part !== 1) continue;
      categories.set(decoder.decode(name).toLowerCase(), value);
      break;
    }
  }
  return categories;
}
function* entries(data, kind) {
  for (const [field, raw] of fields(data)) {
    if (field !== 2) continue;
    const entry = new Map(fields(raw));
    if (kind === 'geosite') {
      yield { type: ['keyword','regex','suffix','full'][entry.get(1) ?? 0], value: decoder.decode(entry.get(2)) };
    } else {
      const address = entry.get(1), bits = entry.get(2) || 0;
      const value = address.length === 4 ? address.join('.') :
        Array.from({length: 8}, (_, i) => ((address[i*2] << 8) | address[i*2+1]).toString(16)).join(':');
      yield { type: 'cidr', value: value + '/' + bits, address, bits };
    }
  }
}
function parseNetwork(input) {
  const [host, mask, extra] = input.split('/');
  if (extra !== undefined || (mask !== undefined && !/^\d+$/.test(mask))) return null;
  const v4 = s => {
    const parts = s.split('.');
    return parts.length <= 4 && parts.every(p => /^(0|[1-9]\d{0,2})$/.test(p) && +p <= 255) ? parts.map(Number) : null;
  };
  const dotted = v4(host);
  if (dotted) {
    const bits = mask === undefined ? dotted.length * 8 : +mask;
    if (bits > 32 || (mask !== undefined && dotted.length !== 4)) return null;
    return {address: [...dotted, ...Array(4-dotted.length).fill(0)], bits};
  }
  if (!host.includes(':')) return null;
  const expanded = host.replace(/(?:\d+\.){3}\d+$/, ipv4 => {
    const octets = v4(ipv4);
    return octets ? [(octets[0]<<8)|octets[1], (octets[2]<<8)|octets[3]].map(n=>n.toString(16)).join(':') : ipv4;
  });
  const halves = expanded.split('::');
  if (halves.length > 2) return null;
  const parts = halves.map(half => half ? half.split(':') : []);
  const count = parts.flat().length, bits = mask === undefined ? 128 : +mask;
  if (bits > 128 || (halves.length === 1 ? count !== 8 : count >= 8) ||
      !parts.flat().every(part => /^[a-f\d]{1,4}$/i.test(part))) return null;
  const groups = halves.length === 1 ? parts[0] : [...parts[0], ...Array(8-count).fill('0'), ...parts[1]];
  return {address: groups.flatMap(part => { const n = parseInt(part,16); return [n >> 8, n & 255]; }), bits};
}
function overlaps(a, b) {
  if (a.address.length !== b.address.length) return false;
  const bits = Math.min(a.bits, b.bits);
  for (let i = 0; i < bits; i += 8) {
    if ((a.address[i/8] ^ b.address[i/8]) >> Math.max(0, 8 - (bits-i))) return false;
  }
  return true;
}
function load(url) {
  if (loaded.has(url)) {
    const pending = loaded.get(url);
    loaded.delete(url);
    loaded.set(url, pending);
    return pending;
  }
  const pending = fetch(url).then(response => {
    if (!response.ok) throw Error('Не удалось загрузить данные сборки');
    if (!url.split('?')[0].endsWith('.gz')) return response.arrayBuffer();
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }).then(buffer => parseDAT(new Uint8Array(buffer)));
  loaded.set(url, pending);
  if (loaded.size > 2) loaded.delete(loaded.keys().next().value);
  pending.catch(() => { if (loaded.get(url) === pending) loaded.delete(url); });
  return pending;
}
function matchesDomain(query,type,value){
 const domain=value.toLowerCase()
 if(type==='keyword')return query.includes(domain)
 if(type==='full')return query===domain
 if(type==='regex'||type==='regexp'){
  try{return new RegExp(value,'i').test(query)}catch{return false}
 }
 return query===domain||query.endsWith('.'+domain)
}
const root='https://grimepro140-byte.github.io/tachyon-dat/'
async function database(source,kind){
 if(source==='tachyon'){
  const manifest=await (await fetch(root+'build.json')).json()
  return load(new URL(manifest.data[kind],root).href)
 }
 if(source==='roscomvpn'){
  const manifest=await (await fetch(root+source+'/catalog.json')).json()
  return load('https://raw.githubusercontent.com/hydraponique/roscomvpn-'+kind+'/'+manifest.assets[kind+'.dat'][0]+'/release/'+kind+'.dat')
 }
 return load(root+source+'/'+kind+'.dat')
}
async function simulate(p,query){
 if(!query)throw Error('Введите домен, IP или EXE')
 const network=parseNetwork(query)
 const kind=network?'geoip':'geosite'
 const ordered=p.order.split('-').map(key=>[key.toUpperCase(),p[key==='proxy'?'proxyRules':key]])
 for(const [route,g] of ordered){
  if([...(g.exe||[]),...(g.apps||[])].some(x=>x.toLowerCase()===query))return route+' · приложение '+query
 }
 for(const [route,g] of ordered){
  for(const entry of network?g.ips:g.sites){
   if(network){
    const ip=parseNetwork(entry)
    if(ip&&overlaps(ip,network))return route+' · '+entry
   }else{
    const parts=/^(domain|keyword|regexp|full):(.+)$/.exec(entry)
    if(matchesDomain(query,parts?.[1],parts?.[2]||entry))return route+' · '+entry
   }
  }
  for(const ref of g.cats){
   const [source,db,name]=ref.split(':')
   if(db!==kind)continue
   const raw=(await database(source,kind)).get(name)
   if(!raw)throw Error('Категория недоступна · '+ref)
   for(const entry of entries(raw,kind)){
    if(network?overlaps(entry,network):matchesDomain(query,entry.type,entry.value))return route+' · '+ref+' · '+entry.value
   }
  }
 }
 return (p.proxy?'PROXY':'DIRECT')+' · маршрут по умолчанию'
}
self.onmessage=async({data})=>{
 try{self.postMessage(await simulate(data.p,data.query))}
 catch(error){self.postMessage(error.message)}
}
