import {load,dump,JSON_SCHEMA} from './js-yaml.mjs'
export function read(text){
 const c=load(text,{schema:JSON_SCHEMA})
 if(!Array.isArray(c?.rules)||!Array.isArray(c['proxy-groups'])||!c.rules.every(v=>typeof v==='string'))throw Error('Нужны списки proxy-groups и rules')
 const seen=new Set()
 let count=0
 function check(x){
  if(++count>150000)throw Error('Слишком большой YAML')
  if(x&&typeof x==='object'){
   if(seen.has(x))throw Error('Циклическая ссылка YAML')
   seen.add(x)
   for(const [k,v] of Object.entries(x)){
    if(['__proto__','constructor','prototype'].includes(k))throw Error('Недопустимый ключ')
    check(v)
   }
   seen.delete(x)
  }
 }
 check(c)
 for(const g of c['proxy-groups'])if(!g?.name||!g.type)throw Error('Для каждой группы нужны name и type')
 return c
}
const headings={dns:'DNS',profile:'Состояние',sniffer:'Распознавание трафика','proxy-providers':'Подписки','proxy-groups':'Группы','rule-providers':'Источники правил',rules:'Маршрутизация · первое совпадение'}
export const part=x=>dump(x,{lineWidth:-1,noRefs:true,quotingType:"'"})
export function write(c){
 return '# SSClash · OpenWrt / Mihomo\n'+Object.entries(c).map(([k,v])=>(Object.hasOwn(headings,k)?'\n# '+headings[k]+'\n':'')+part({[k]:v})).join('')
}
export function split(line){
 const a=line.split(',').map(x=>x.trim())
 const flags=[]
 while(['no-resolve','src'].includes(a.at(-1))&&a.length>2)flags.unshift(a.pop())
 const target=a.pop()
 return {expr:a.join(','),target,flags}
}
export const targets=c=>[...new Set(['DIRECT','REJECT','REJECT-DROP','PASS',...c['proxy-groups'].map(g=>g.name),...(c.proxies||[]).map(x=>x.name)])]
export function issues(c){
 const out=[],names=targets(c),groups=new Map(),paths=new Set()
 for(const g of c['proxy-groups']){
  if(groups.has(g.name))out.push('Дубликат группы '+g.name)
  groups.set(g.name,g)
  for(const name of g.proxies||[])if(!names.includes(name))out.push(g.name+' → проверьте узел '+name)
  for(const id of g.use||[])if(!Object.hasOwn(c['proxy-providers']||{},id))out.push('Нет подписки '+id)
 }
 const done=new Set()
 function visit(name,path){
  if(path.includes(name)){out.push('Цикл групп · '+[...path,name].join(' → '));return}
  if(done.has(name))return
  done.add(name)
  for(const n of groups.get(name)?.proxies||[])visit(n,[...path,name])
 }
 for(const name of groups.keys())visit(name,[])
 for(const [id,d] of Object.entries(c['proxy-providers']||{}))if(d.type==='http'&&!d.url)out.push('Добавьте подписку '+id+' на роутере или перед локальным скачиванием.')
 for(const [id,d] of Object.entries(c['rule-providers']||{})){
  if(d.path&&paths.has(d.path))out.push('Повтор пути · '+d.path)
  paths.add(d.path)
  if(d.format==='mrs'&&!['domain','ipcidr'].includes(d.behavior))out.push('Проверьте behavior · '+id)
 }
 c.rules.forEach((v,i)=>{
  const {expr,target}=split(v)
  const [kind,key]=expr.split(',')
  if(!names.includes(target))out.push('№ '+(i+1)+' · проверьте выход '+target)
  if(kind==='RULE-SET'&&!Object.hasOwn(c['rule-providers']||{},key))out.push('№ '+(i+1)+' · нет списка '+key)
  if(kind==='MATCH'&&i!==c.rules.length-1)out.push('После MATCH правила недостижимы')
 })
 return out
}
export function publicYaml(c){
 const x=structuredClone(c)
 for(const d of Object.values(x['proxy-providers']||{})){
  if(d.type!=='http')throw Error('Для публикации оставьте только HTTP-подписки')
  d.url=''
  delete d.header
  delete d.payload
 }
 if(x.proxies?.length)throw Error('Уберите персональные узлы proxies перед публикацией')
 const text=write(x)
 if(/(?:password|token|secret|uuid|authorization|private-key|authentication|api-key|headers?|cookie)\s*['"]?\s*:/im.test(text)||/https?:\/\/[^\s]*[?@]/i.test(text))throw Error('Проверьте секреты, заголовки и параметры URL перед публикацией')
 return text
}
