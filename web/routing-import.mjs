import {base,group,slug} from './core.mjs'
import {load,JSON_SCHEMA} from './js-yaml.mjs'

export function yaml(text){
 try{return load(text,{schema:JSON_SCHEMA})}
 catch(e){throw Error('Ошибка YAML'+(e.mark?' в строке '+(e.mark.line+1):''))}
}
const list=x=>Array.isArray(x)?x:x==null?[]:[x]
const simple=x=>typeof x==='string'&&x.trim()&&!/[,\r\n]/.test(x)
function publicUrl(value){
 try{
  const u=new URL(value)
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&!/\s/.test(value)
 }catch{return false}
}
export function routing(src,notes){
 const section=src.routing??src
 const rules=section.rules
 if(!Array.isArray(rules)||!rules.length)throw Error('Нужен непустой список rules или routing.rules')
 const xray=!!src.routing||typeof rules[0]==='object'
 const p={name:xray?'Xray':'SSClash',proxy:true,chunk:true,fake:false,remote:'DoU 8.8.8.8',local:'DoU 77.88.8.8',hosts:[],strategy:'AsIs'}
 for(const k of ['direct','proxyRules','block'])p[k]={sites:[],ips:[],cats:[],extra:[],exe:[],apps:[],sets:[]}
 const seen=new Set(),skips=[],warnings=new Set()
 const warn=s=>warnings.add(s)
 const outs=list(src.outbounds)
 function target(tag){
  if(!simple(tag)||/^(PASS|COMPATIBLE)$/i.test(tag))return
  const proto=xray?outs.find(o=>o?.tag===tag)?.protocol:null
  const t=(proto||tag).toLowerCase()
  if(['direct','freedom','pass-direct'].includes(t))return 'direct'
  if(['reject','reject-drop','block','blocked','blackhole'].includes(t))return 'block'
  if(t!=='proxy')warn('Пользовательские выходы сведены к PROXY. Проверьте назначение групп.')
  return 'proxy'
 }
 let fallback=false,last,accepted=0
 function setDefault(k){
  if(!k||k==='block'){warn('Блокировку по умолчанию перенести нельзя. Проверьте глобальный прокси.');return}
  p.proxy=k==='proxy'
  fallback=true
 }
 if(xray&&outs[0])setDefault(target(outs[0].tag||outs[0].protocol))
 if(['AsIs','IPIfNonMatch','IPOnDemand'].includes(section.domainStrategy))p.strategy=section.domainStrategy
 const providers=src['rule-providers']||{}
 const used=new Set()
 function clash(line){
  if(typeof line!=='string'||/[\r\n]/.test(line))return
  const a=line.split(',').map(s=>s.trim())
  const type=a.shift().toUpperCase()
  const nr=a.length>1&&a.at(-1)==='no-resolve'
  if(nr)a.pop()
  const k=target(a.pop())
  if(!k)return
  if(type==='MATCH'||type==='FINAL'){
   if(a.length||k==='block')return
   setDefault(k)
   return true
  }
  const v=a.join(','),g=group(p,k)
  if(!v)return
  if(type==='RULE-SET'){
   if(!Object.hasOwn(providers,v))return
   const d=providers[v]
   if(!d||!publicUrl(d.url)||used.has(v))return
   const ref=/^(tachyon|roscomvpn|runetfreedom|loyalsoldier)-(geosite|geoip)-([a-z0-9_.!@-]+)$/.exec(v)
   if(ref&&d.url.startsWith(base+'out/')&&d.url.endsWith('/'+v+'.txt'))g.cats.push(ref.slice(1).join(':'))
   else{
    const format=d.format||'yaml'
    if(!['domain','ipcidr','classical'].includes(d.behavior)||!['text','yaml','mrs'].includes(format)||format==='mrs'&&d.behavior==='classical')return
    const id=slug.test(v)?v:'import-set-'+(used.size+1)
    if(id!==v)warn('Имена некоторых провайдеров адаптированы.')
    const h=Number(d.interval??86400)/3600
    if(!Number.isInteger(h)||h<1)warn('Интервалы обновления округлены до целых часов.')
    g.sets.push([id,d.url,d.behavior,format,Number.isFinite(h)?Math.max(1,Math.round(h)):24,target(d.proxy||'DIRECT')==='proxy'?'PROXY':'DIRECT'].join(' '))
    warn('Перед публикацией проверьте, что адреса Rule-set публичные.')
   }
   used.add(v)
  }else if(type==='PROCESS-NAME'&&simple(v)&&/\.exe$/i.test(v))g.exe.push(v)
  else if(type==='PROCESS-NAME'&&/^[\w]+(?:\.[\w]+)+$/.test(v))g.apps.push(v)
  else if(['IP-CIDR','IP-CIDR6','GEOIP'].includes(type)&&simple(v))g.ips.push(type==='GEOIP'?'geoip:'+v:v)
  else if(['DOMAIN','DOMAIN-SUFFIX','DOMAIN-KEYWORD','DOMAIN-REGEX','GEOSITE'].includes(type)&&simple(v))
   g.sites.push(({DOMAIN:'full','DOMAIN-SUFFIX':'domain','DOMAIN-KEYWORD':'keyword','DOMAIN-REGEX':'regexp',GEOSITE:'geosite'})[type]+':'+v)
  else if(/^(DST-PORT|SRC-PORT|SRC-IP-CIDR|PROCESS-NAME|PROCESS-PATH|NETWORK|AND|OR|NOT|DOMAIN-REGEX|IP-ASN)$/.test(type))g.extra.push(type+','+v)
  else return
  if(nr)warn('Параметр no-resolve не переносится.')
  return k
 }
 function xr(r){
  if(!r||typeof r!=='object'||r.enabled===false||Object.keys(r).some(f=>!['type','ruleTag','outboundTag','domain','ip','port','network','enabled','comment'].includes(f)))return
  const k=target(r.outboundTag)
  if(!k)return
  const g=group(p,k)
  const fields=['domain','ip','port','network'].filter(f=>r[f]!=null)
  if(fields.length!==1)return
  const field=fields[0],items=list(r[field])
  if(!items.length)return
  if(field==='network'||field==='port'){
   const v=String(r[field])
   if(field==='network'?!/^(tcp|udp)$/.test(v):!/^\d+(-\d+)?$/.test(v))return
   g.extra.push((field==='network'?'NETWORK,':'DST-PORT,')+v)
  }else{
   if(!items.every(simple)||items.some(x=>x.includes('://')))return
   if(field==='domain')for(const v of items)g.sites.push(/^(domain|full|regexp|keyword|geosite|ext):/.test(v)?v:'keyword:'+v)
   else for(const v of items)g.ips.push(v)
   if(items.some(v=>v.startsWith('ext:')))warn('Для ext: нужны исходные DAT. Проверьте совместимость клиента.')
  }
  return k
 }
 rules.forEach((r,i)=>{
  if(xray&&i===rules.length-1&&['tcp,udp','udp,tcp'].includes(r?.network)&&r.enabled!==false&&Object.keys(r).every(f=>['network','type','outboundTag','ruleTag','enabled','comment'].includes(f))){
   const dest=target(r.outboundTag)
   if(dest&&dest!=='block'){setDefault(dest);accepted++;return}
  }
  const k=xray?xr(r):clash(r)
  if(!k){skips.push(i+1);return}
  accepted++
  if(k===true){if(i!==rules.length-1)warn('MATCH перенесён в конец.');return}
  if(last!==k&&seen.has(k))warn('Чередующиеся направления сгруппированы. Приоритет может измениться.')
  seen.add(k);last=k
 })
 if(!accepted)throw Error('Нет переносимых правил. Проверьте формат и условия маршрутизации.')
 p.order=[...new Set([...seen,'block','proxy','direct'])].join('-')
 if(!fallback)warn('Не определён маршрут по умолчанию. Включён глобальный прокси.')
 if(skips.length)notes.push('Пропущено правил '+skips.length+' (условия или выходы не поддерживаются) · № '+skips.slice(0,20).join(', ')+(skips.length>20?'…':''))
 const dns=src.dns||{}
 p.fake=dns['enhanced-mode']==='fake-ip'
 function server(value){
  if(typeof value!=='string')return
  if(/^[\d.]+$/.test(value)||/^[\da-f]*:[\da-f:]+$/i.test(value))return 'DoU '+value
  if(publicUrl(value)&&/^https:\/\/[\d.]+\//.test(value))return 'DoH '+new URL(value).hostname+' '+value
 }
 const servers=list(xray?dns.servers:dns.nameserver)
 const local=list(xray?servers[1]:dns['direct-nameserver'])
 p.remote=server(servers[0])||p.remote
 p.local=server(local[0])||p.local
 for(const [host,ip] of Object.entries(xray?dns.hosts||{}:src.hosts||{}))if(typeof ip==='string'&&/^[\da-f:.]+$/i.test(ip)&&!/[\s=]/.test(host))p.hosts.push(host+' = '+ip)
 notes.push('Импортируются правила без подключений. Проверьте DNS и порядок групп. Для отсутствующих или сложных DNS используются настройки по умолчанию.',...warnings)
 return p
}
