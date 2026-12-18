import {yaml,routing} from './routing-import.mjs'
import {base,groups,group,validate,conflicts} from './core.mjs'
function strings(items,key){
 if(!Array.isArray(items)||items.some(x=>typeof x!=='string'))throw Error('Ожидается список строк · '+key)
 return items
}
function flag(value,fallback){
 if(value==null)return fallback
 if(['true',true,1,'1'].includes(value))return true
 if(['false',false,0,'0'].includes(value))return false
 throw Error('Некорректное значение переключателя')
}
function decode(text){
 const raw=text.trim()
 if(raw.startsWith('{'))return JSON.parse(raw)
 const match=/^(?:happ|incy|prizrak-box):\/\/(?:auto)?routing\/(?:onadd|add)\/(.+)$/is.exec(raw)
 if(!match)return yaml(raw)
 const body=decodeURIComponent(match[1]).replace(/\s/g,'').replaceAll('-','+').replaceAll('_','/')
 const bytes=Uint8Array.from(atob(body),c=>c.charCodeAt(0))
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
}
function adapt(src,notes){
 if(!Object.keys(src).some(k=>/^(Direct|Proxy|Block)(Sites|Ip|Rules)$|^GlobalProxy$/.test(k)))throw Error('Ожидается профиль маршрутизации Happ, INCY, Prizrak-Box или Route Studio.')
 function dns(prefix,fallback){
  const ip=src[prefix+'DNSIP']||src[prefix+'Dns']||fallback
  const type=src[prefix+'DNSType']||'DoU'
  const url=src[prefix+'DNSDomain']||''
  return [type,ip,url].join(' ').trim()
 }
 const profile={
  name:src.Name||'Импортированный профиль',proxy:flag(src.GlobalProxy,true),fake:flag(src.FakeDNS,false),chunk:flag(src.UseChunkFiles,true),
  remote:dns('Remote','8.8.8.8'),local:dns('Domestic','77.88.8.8'),
  hosts:Object.entries(src.DnsHosts||{}).map(([domain,ip])=>domain+' = '+ip),
  strategy:src.DomainStrategy||'AsIs',order:src.RouteOrder||'block-proxy-direct'
 }
 const known=new Set(['Name','GlobalProxy','FakeDNS','UseChunkFiles','DnsHosts','DomainStrategy','RouteOrder','Geoipurl','Geositeurl','LastUpdated','RuleSetUrls'])
 for(const prefix of ['Remote','Domestic'])for(const suffix of ['DNSIP','Dns','DNSType','DNSDomain'])known.add(prefix+suffix)
 for(const [key,prefix] of Object.entries(groups)){
  const g={sites:[],ips:[],cats:[],extra:[],exe:[],apps:[]}
  profile[key==='proxy'?'proxyRules':key]=g
  for(const [field,dest] of [['Sites','sites'],['Ip','ips'],['Rules','extra']]){
   const prop=prefix+field
   known.add(prop)
   for(const v of strings(src[prop]??[],prop)){
    const ref=/^(geosite|geoip):(tachyon|roscomvpn|runetfreedom|loyalsoldier)-(geosite|geoip)-(.+)$/i.exec(v)
    if(ref&&ref[1]===ref[3]&&dest!=='extra')g.cats.push([ref[2],ref[3],ref[4]].join(':').toLowerCase())
    else if(dest==='extra'&&/^PROCESS-NAME,[^,]+\.exe$/i.test(v))g.exe.push(v.slice(13))
    else if(dest==='extra'&&/^PROCESS-NAME,[\w]+(?:\.[\w]+)+$/.test(v))g.apps.push(v.slice(13))
    else g[dest].push(v)
   }
  }
 }
 for(const field of ['Geoipurl','Geositeurl']){
  if(src[field]&&!src[field].startsWith(base+'out/'))profile[field]=src[field]
 }
 if(src.RuleSetUrls)profile.RuleSetUrls=src.RuleSetUrls
 const unknown=Object.keys(src).filter(key=>!known.has(key))
 if(unknown.length)notes.push('При импорте будут пропущены поля «'+unknown.join('», «')+'».')
 return profile
}
export function parseProfile(text,id){
 const src=decode(text),notes=[]
 if(!src||typeof src!=='object'||Array.isArray(src))throw Error('Ожидается JSON-объект')
 const p=src.direct&&src.proxyRules&&src.block?src:src.routing||src.rules?routing(src,notes):adapt(src,notes)
 p.id=id
 delete p.updated
 for(const key of ['proxy','fake','chunk'])if(typeof p[key]!=='boolean')throw Error('Проверьте переключатель '+key)
 for(const key of ['name','strategy','remote','local'])if(typeof p[key]!=='string')throw Error('Проверьте поле '+key)
 strings(p.hosts,'hosts')
 for(const k of Object.keys(groups)){
  const g=group(p,k)
  for(const field of ['sites','ips','cats'])strings(g[field],field)
  for(const [field,items] of Object.entries(g))strings(items,field)
 }
 if(p.RuleSetUrls&&(typeof p.RuleSetUrls!=='object'||Array.isArray(p.RuleSetUrls)))throw Error('RuleSetUrls должен быть объектом')
 if(p.RuleSetUrls)notes.push('Провайдеры RuleSetUrls доступны в редакторе JSON и экспорте Prizrak-Box.')
 if(p.Geoipurl||p.Geositeurl)notes.push('Сохранены адреса внешних DAT. Их категории отображаются в списках доменов и IP.')
 const issues=conflicts(p)
 if(issues.length)notes.push('Есть конфликты · '+issues.join(', '))
 try{validate(p)}catch(e){if(!issues.length)throw e}
 return {profile:p,notes}
}
