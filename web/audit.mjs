export function ipValid(s,v6=false){
 const parts=s.split('/'),ip=parts[0]
 if(parts.length>2||parts.length===2&&(!/^(0|[1-9]\d*)$/.test(parts[1])||Number(parts[1])>(v6?128:32)))return false
 if(!v6)return ip.split('.').length===4&&ip.split('.').every(n=>/^(0|[1-9]\d{0,2})$/.test(n)&&+n<256)
 if(!/^[a-f0-9:.]+$/i.test(ip))return false
 try{return !!new URL('http://['+ip+']/').hostname}catch{return false}
}
const portRange=s=>s.split('/').every(part=>{
 const [a,b=a]=part.split('-').map(Number)
 return /^\d{1,5}(-\d{1,5})?$/.test(part)&&a>=1&&a<=b&&b<=65535
})
function allRules(c){return [...c.rules,...Object.values(c['sub-rules']||{}).flat()]}
export function checkConfig(c){
 const problems=[]
 const groups=c['proxy-groups'],providers=c['proxy-providers']||{},lists=c['rule-providers']||{}
 const names=new Set(['DIRECT','REJECT','REJECT-DROP','PASS','COMPATIBLE','GLOBAL',...groups.map(g=>g.name),...(c.proxies||[]).map(d=>d.name)])
 for(const [k,v] of Object.entries(c))if(['port','socks-port','mixed-port','redir-port','tproxy-port'].includes(k)&&(!Number.isInteger(v)||v<0||v>65535))problems.push('Недопустимый порт · '+k)
 for(const [k,v] of [['DNS',c.dns?.listen],['Контроллер',c['external-controller']]])if(v&&!portRange(v.split(':').at(-1)))problems.push('Проверьте порт · '+k)
 for(const [k,o] of Object.entries(c.sniffer?.sniff||{}))for(const n of o.ports||[])if(!portRange(String(n)))problems.push('Порт распознавания · '+k)
 if(c.dns?.['fake-ip-range']&&!ipValid(c.dns['fake-ip-range']))problems.push('Проверьте диапазон Fake-IP')
 for(const g of groups){
  if(!g.proxies?.length&&!g.use?.length&&!((g['include-all']||g['include-all-providers'])&&Object.keys(providers).length)&&!((g['include-all']||g['include-all-proxies'])&&c.proxies?.length))problems.push('Нет источников серверов · '+g.name)
 }
 for(const [key,d] of [...Object.entries(providers),...Object.entries(lists)]){
  if(d.proxy&&!names.has(d.proxy))problems.push('Нет выхода '+d.proxy+' для '+key)
  if(d.type==='http'&&(d.url||Object.hasOwn(lists,key)&&lists[key]===d)){
   try{if(!['http:','https:'].includes(new URL(d.url).protocol))throw Error()}catch{problems.push('Проверьте URL · '+key)}
  }
 }
 for(const k of Object.keys(c.dns?.['nameserver-policy']||{}))if(k.startsWith('rule-set:'))for(const id of k.slice(9).split(','))if(!Object.hasOwn(lists,id))problems.push('Нет списка для DNS · '+id)
 function dns(v){
  if(typeof v==='string'&&v.includes('#')){
   const ref=v.split('#')[1].split('&')[0]
   if(ref&&!ref.includes('=')&&!['RULES','h3','disable-ipv6','skip-cert-verify'].includes(ref)&&!names.has(ref)&&!/^([a-z]+\d+|br-|wan|lan|utun|eth|wlan)/i.test(ref))problems.push('Проверьте маршрут DNS · '+ref)
  }else if(v&&typeof v==='object')Object.values(v).forEach(dns)
 }
 dns(c.dns)
 allRules(c).forEach((line,i)=>{
  const prefix='Правило № '+(i+1)+' · '
  for(const m of line.matchAll(/(?:^|\()\s*(IP-CIDR6?|SRC-IP-CIDR6?|DST-PORT|SRC-PORT|IN-PORT|RULE-SET)\s*,([^,)]*)/gi)){
   const k=m[1].toUpperCase(),v=m[2].trim()
   if(k==='RULE-SET'){if(!Object.hasOwn(lists,v))problems.push(prefix+'отсутствует список '+v)}
   else if(k.endsWith('PORT')){if(!portRange(v))problems.push(prefix+'порт 1–65535 или диапазон по возрастанию')}
   else if(!ipValid(v,k.endsWith('6')||k==='SRC-IP-CIDR'&&v.includes(':')))problems.push(prefix+'некорректный IP или CIDR')
  }
 })
 return problems
}
export function diff(a,b){
 const changes=[]
 function walk(x,y,path){
  if(x===y)return
  if(x&&y&&typeof x==='object'&&typeof y==='object'){
   for(const k of new Set([...Object.keys(x),...Object.keys(y)]))walk(x[k],y[k],path+(Array.isArray(x)?' №'+(+k+1):(path?' → ':'')+k))
   return
  }
  const value=z=>z===undefined?'—':/header|secret|password|token|key|auth|uuid|url|cookie|payload/i.test(path)||String(z).includes('://')?'[скрыто]':typeof z==='object'?'[раздел]':String(z).slice(0,125)
  changes.push(path+'   '+value(x)+' → '+value(y))
 }
 walk(a,b,'')
 return changes
}
export async function testSource(d){
 if(!d.url||d.type!=='http')return 'Локальный источник'
 const url=new URL(d.url)
 if(url.protocol!=='https:'||url.password||url.username)return 'Пропущено · нужен HTTPS без пароля'
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000)
 try{
  const r=await fetch(url,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
  if(!r.ok)return 'HTTP '+r.status
  const reader=r.body.getReader(),head=[]
  try{while(head.length<128){const {done,value}=await reader.read();if(done)break;head.push(...value.slice(0,128-head.length))}}finally{reader.cancel().catch(()=>{})}
  if(!head.length)return 'Пустой ответ'
  if(d.format==='mrs'&&!['40,181,47,253','77,82,83,1'].includes(head.slice(0,4).join()))return 'Неизвестный заголовок MRS'
  if(/^\s*<(?:!doctype|html)/i.test(new TextDecoder().decode(Uint8Array.from(head))))return 'Получена страница HTML'
  return 'Доступен'
 }catch(e){return ctrl.signal.aborted?'Тайм-аут':'Не проверено · сеть или CORS'}
 finally{clearTimeout(timer)}
}
