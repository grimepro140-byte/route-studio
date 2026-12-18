export const base='https://grimepro140-byte.github.io/route-studio/'
export const viewer='https://grimepro140-byte.github.io/tachyon-dat/'
export const projects={tachyon:'Tachyon',runetfreedom:'RunetFreedom',loyalsoldier:'Loyalsoldier',roscomvpn:'RoscomVPN'}
export const groups={direct:'Direct',proxy:'Proxy',block:'Block'}
export const group=(p,k)=>p[k==='proxy'?'proxyRules':k]
export const targets=['Happ','INCY','Prizrak-Windows','Prizrak-Android','SSClash']
export const orderKeys=['block-proxy-direct','block-direct-proxy','proxy-block-direct','proxy-direct-block','direct-proxy-block','direct-block-proxy']
export const slug=/^[a-z0-9][a-z0-9_-]{0,47}$/
export const keyName=ref=>ref.replaceAll(':','-')
export const names={direct:'DIRECT',proxy:'PROXY',block:'REJECT'}
export function references(p){
 return [...new Set(Object.keys(groups).flatMap(k=>group(p,k).cats))]
}
export function conflicts(p){
 const seen=new Map(), errors=[]
 for(const k of Object.keys(groups)){
  for(const [type,items] of Object.entries(group(p,k))){
   for(const v of items){
    const id=type+':'+v.toLowerCase().replace(/^domain:/,'')
    if(seen.has(id)&&seen.get(id)!==k) errors.push(v+' · '+seen.get(id)+' / '+k)
    seen.set(id,k)
   }
  }
 }
 return errors
}
export function warnings(p,target){
 const messages=[]
 const all=Object.keys(groups).map(k=>group(p,k))
 if(!target.endsWith('Windows')&&all.some(g=>g.exe?.length))messages.push('EXE только для Windows')
 if(!target.endsWith('Android')&&all.some(g=>g.apps?.length))messages.push('Пакеты только для Android')
 if(!target.startsWith('Prizrak')&&target!=='SSClash'&&all.some(g=>g.extra?.length||g.sets?.length)) messages.push('Правила Mihomo и Rule-set пропущены')
 if(target==='SSClash'&&(p.RuleSetUrls||all.some(g=>[...g.sites,...g.ips].some(x=>/^geo(site|ip):/i.test(x)))))messages.push('Нужны внешние геобазы или провайдеры. Проверьте конфигурацию роутера.')
 if(target==='SSClash')messages.push('Фрагмент для config.yaml. DNS задаётся на роутере. Нужна группа PROXY.')
 return messages
}
export function validate(p){
 for(const [kind,field] of [['geosite','Geositeurl'],['geoip','Geoipurl']]){
  if(p[field]&&!/^https:\/\//.test(p[field]))throw Error('Требуется HTTPS · '+field)
  if(p[field]&&references(p).some(ref=>ref.split(':')[1]===kind))throw Error('Выберите один источник '+kind+' · внешний DAT или объединённый каталог')
 }
 if(!slug.test(p.id)||!p.name.trim()||!orderKeys.includes(p.order)) throw Error('Проверьте имя, ID и порядок правил')
 for(const dns of [p.remote,p.local]){
  if(!/^(DoH|DoU|DoT|TCP)\s+\S+/.test(dns)||dns.startsWith('DoH ')&&!/^DoH \S+ https:\/\/\S+$/.test(dns))throw Error('Для DoH укажите IP и HTTPS-адрес')
 }
 for(const line of p.hosts)if(!/^\S+\s*=\s*\S+$/.test(line))throw Error('DNS Hosts · домен = адрес')
 if(conflicts(p).length)throw Error('Устраните конфликты правил')
 for(const ref of references(p)){
  const [project,kind,id,...rest]=ref.split(':')
  if(!Object.hasOwn(projects,project)||!['geosite','geoip'].includes(kind)||!id||!/^[a-z0-9_.!@-]+$/i.test(id)||rest.length)throw Error('Некорректная категория '+ref)
 }
 const setNames=new Set()
 for(const k of Object.keys(groups)){
  const g=group(p,k)
  for(const line of g.sets||[]){
   const [id,url,behavior,format,hours,route,...rest]=line.split(/\s+/)
   if(!slug.test(id)||setNames.has(id)||!url?.startsWith('https://')||!['domain','ipcidr','classical'].includes(behavior)||!['text','yaml','mrs'].includes(format)||behavior==='classical'&&format==='mrs'||!Number.isInteger(+hours)||+hours<1||!['DIRECT','PROXY'].includes(route)||rest.length)throw Error('Проверьте Rule-set '+id)
   setNames.add(id)
  }
  for(const line of [...g.sites,...g.ips,...g.exe||[],...g.apps||[]])if(/[,\r\n]/.test(line))throw Error('Недопустимый разделитель в '+line)
 }
}
export function exportProfile(p,target){
 validate(p)
 const root=base+'out/'+p.id+'/'
 const config={Name:p.name,GlobalProxy:String(p.proxy),FakeDNS:String(p.fake),UseChunkFiles:String(p.chunk),RouteOrder:p.order,DomainStrategy:p.strategy,LastUpdated:String(p.updated||0),DnsHosts:Object.fromEntries(p.hosts.map(x=>x.split(/\s*=\s*/)))}
 for(const [prefix,value] of [['Remote',p.remote],['Domestic',p.local]]){
  const [type,ip,url]=value.split(/\s+/)
  config[prefix+'DNSType']=type
  config[prefix+'DNSIP']=config[prefix+'Dns']=ip
  config[prefix+'DNSDomain']=url||''
 }
 for(const field of ['Geoipurl','Geositeurl'])if(p[field])config[field]=p[field]
 const rules=[],providers={},urls={...p.RuleSetUrls}
 for(const k of p.order.split('-')){
  const g=group(p,k), prefix=groups[k], dest=names[k]
  const extra=[...g.extra||[]]
  for(const line of g.sets||[]){
   const [id,url,behavior,format,hours,proxy]=line.split(/\s+/)
   urls[id]={url,behavior,format,interval:+hours*3600,proxy}
   providers[id]={type:'http',...urls[id],path:'./rules/'+id+'.'+format}
   extra.push('RULE-SET,'+id)
  }
  if(target.startsWith('Prizrak')){
   const apps=target.endsWith('Windows')?g.exe:g.apps
   config[prefix+'Rules']=[...(apps||[]).map(x=>'PROCESS-NAME,'+x),...extra]
  }
  config[prefix+'Sites']=[...g.sites]
  config[prefix+'Ip']=[...g.ips]
  for(const rule of extra)rules.push(rule+','+dest)
  for(const ref of g.cats){
   const [,kind]=ref.split(':'),id=keyName(ref)
   config[kind==='geoip'?'Geoipurl':'Geositeurl']=root+kind+'.dat'
   config[prefix+(kind==='geoip'?'Ip':'Sites')].push(kind+':'+id)
   providers[id]={type:'http',behavior:'classical',format:'text',url:root+id+'.txt',interval:21600,path:'./rules/'+id+'.txt'}
   rules.push('RULE-SET,'+id+','+dest)
  }
  for(const v of g.sites)rules.push(domainRule(v)+','+dest)
  for(const v of g.ips)rules.push(ipRule(v)+','+dest)
 }
 if(target==='SSClash'){
  rules.push('MATCH,'+(p.proxy?'PROXY':'DIRECT'))
  return 'rule-providers: '+JSON.stringify(providers,null,2)+'\nrules:\n'+rules.map(x=>'  - '+JSON.stringify(x)).join('\n')+'\n'
 }
 if(target.startsWith('Prizrak'))config.RuleSetUrls=urls
 const scheme=target.startsWith('Prizrak')?'prizrak-box':target.toLowerCase()
 const encoded=Array.from(new TextEncoder().encode(JSON.stringify(config)),b=>String.fromCharCode(b)).join('')
 return scheme+'://routing/onadd/'+btoa(encoded)
}
export function domainRule(v){
 if(/^geosite:/i.test(v))return 'GEOSITE,'+v.slice(8)
 const match=/^(domain|full|keyword|regexp):(.+)$/.exec(v)
 if(!match)return 'DOMAIN-SUFFIX,'+v
 return ({domain:'DOMAIN-SUFFIX',full:'DOMAIN',keyword:'DOMAIN-KEYWORD',regexp:'DOMAIN-REGEX'})[match[1]]+','+match[2]
}
export function ipRule(v){
 if(/^geoip:/i.test(v))return 'GEOIP,'+v.slice(6)
 const ipv6=v.includes(':')
 return (ipv6?'IP-CIDR6,':'IP-CIDR,')+v+(v.includes('/')?'':ipv6?'/128':'/32')
}
export const outputName=t=>t==='SSClash'?'ssclash.yaml':t.toLowerCase()+'.deeplink'
