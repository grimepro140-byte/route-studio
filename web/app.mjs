import {base,viewer,projects,groups,group,targets,orderKeys,slug,conflicts,warnings,exportProfile,outputName,validate} from './core.mjs'
const $=id=>document.getElementById(id)
const repo='https://github.com/grimepro140-byte/route-studio'
const api='https://api.github.com/repos/grimepro140-byte/route-studio'
const node=(tag,text='',cls='')=>{
 const n=document.createElement(tag)
 n.textContent=text
 n.className=cls
 return n
}
function button(text,fn,cls=''){
 const b=node('button',text,cls)
 b.type='button'
 b.onclick=async()=>{try{await fn()}catch(e){alert(e.message)}}
 return b
}
function link(text,url){
 const a=node('a',text)
 a.href=url
 a.target='_blank'
 a.rel='noopener noreferrer'
 return a
}
function select(values,value){
 const n=node('select')
 for(const [id,title] of Object.entries(values))n.add(new Option(title,id))
 n.value=value
 return n
}
function dialog(title){
 $('heading').textContent=title
 $('content').replaceChildren()
 $('actions').replaceChildren()
 if(!$('modal').open)$('modal').showModal()
 return $('content')
}
const close=()=>$('modal').close()
$('close').onclick=close
const saveAction=fn=>$('actions').append(button('Отмена',close),button('Готово',()=>{fn();save();close()},'primary'))
async function json(url){
 const r=await fetch(url,{cache:'no-cache'})
 if(!r.ok)throw Error('Ошибка загрузки HTTP '+r.status)
 return r.json()
}
const storage='route-studio-v1'
let published=[],drafts={},p,revision=0
const all=()=>({...Object.fromEntries(published.map(x=>[x.id,x])),...drafts})
function save(){
 drafts[p.id]=p
 localStorage.setItem(storage,JSON.stringify(drafts))
 render()
}
function choose(id){
 p=structuredClone(all()[id])
 location.hash=id
 render()
}
function edit(title,object,key,hint='',options){
 const area=dialog(title)
 const many=Array.isArray(object[key])
 const input=options?select(options,object[key]):node(many?'textarea':'input')
 input.value=many?object[key].join('\n'):object[key]
 area.append(node('small',hint),input)
 input.focus()
 saveAction(()=>{object[key]=many?[...new Set(input.value.split('\n').map(x=>x.trim()).filter(Boolean))]:input.value.trim()})
}
function row(title,value,fn){
 const b=button(title,fn,'row')
 b.append(node('span',value))
 return b
}
function toggle(title,key){
 const n=node('label',title,'row'), box=node('input')
 box.type='checkbox'
 box.checked=p[key]
 box.onchange=()=>{p[key]=box.checked;save()}
 n.append(box)
 return n
}
function section(title,cls=''){
 const b=node('div','','block')
 $('settings').append(node('h3',title,cls),b)
 return b
}
function dns(key,title){
 const area=dialog(title)
 const [type,address,url]=p[key].split(/\s+/)
 const types=select({DoH:'DoH',DoU:'DoU · UDP',DoT:'DoT',TCP:'TCP'},type)
 const ip=node('input'),endpoint=node('input')
 ip.value=address
 endpoint.value=url||''
 endpoint.placeholder='https://…/dns-query'
 area.append('Протокол',types,'Адрес сервера',ip,'Адрес DoH',endpoint)
 saveAction(()=>{p[key]=[types.value,ip.value.trim(),types.value==='DoH'?endpoint.value.trim():''].join(' ').trim()})
}
function categories(g,label){
 const area=dialog(label+' · Категории DAT')
 const source=select(projects,'tachyon'), kind=select({geosite:'GeoSite',geoip:'GeoIP'},'geosite')
 const search=node('input'),list=node('div','','list'),bar=node('div','','flex')
 search.placeholder='Название или описание'
 bar.append(source,kind)
 const selected=new Set(g.cats)
 const count=node('small')
 const summary=()=>{count.textContent='Выбрано · '+selected.size;count.replaceChildren(count.textContent,...[...selected].map(ref=>button(ref+' ×',()=>{selected.delete(ref);summary();draw()})))}
 area.append(bar,search,count,list)
 let items=[],stamp=0
 function draw(){
  list.replaceChildren()
  for(const [id,info] of items){
   if(!(id+' '+(info.title||'')).toLowerCase().includes(search.value.toLowerCase()))continue
   const ref=[source.value,kind.value,id].join(':')
   const line=node('label'),check=node('input')
   check.type='checkbox'
   check.checked=selected.has(ref)
   check.onchange=()=>{if(check.checked)selected.add(ref);else selected.delete(ref);summary()}
   const hash=source.value==='tachyon'?kind.value+':'+id:ref
   line.append(link('Состав',viewer+'#'+hash),check,' '+id.toUpperCase()+' · '+info.count)
   if(info.title)line.append(node('small',info.title+' '+(info.action||'').toUpperCase()))
   list.append(line)
  }
 }
 async function load(){
  const current=++stamp,src=source.value
  items=[]
  list.textContent='Загрузка…'
  try{
   const data=await json(viewer+(src==='tachyon'?'build.json':src+'/catalog.json'))
   if(current!==stamp)return
   const cats=data.categories[kind.value]
   items=Array.isArray(cats)?cats.map(x=>[x.id,x]):Object.entries(cats)
   draw()
  }catch(e){if(current===stamp)list.textContent=e.message}
 }
 source.onchange=kind.onchange=load
 search.oninput=draw
 summary()
 load()
 saveAction(()=>{g.cats=[...selected]})
}
function render(){
 revision++
 $('result').textContent=''
 $('profiles').replaceChildren(...Object.values(all()).map(x=>button(x.name,()=>choose(x.id),x.id===p.id?'active':'')))
 $('state').textContent=drafts[p.id]?'Черновик в этом браузере':'Опубликованный профиль'
 $('name').textContent=p.name
 $('settings').replaceChildren()
 section('Основное').append(row('Название',p.name,()=>edit('Название',p,'name')),toggle('Глобальный прокси', 'proxy'))
 section('DNS').append(row('Удалённый DNS',p.remote.split(' ').slice(0,2).join(' · '),()=>dns('remote','Удалённый DNS')),row('Локальный DNS',p.local.split(' ').slice(0,2).join(' · '),()=>dns('local','Локальный DNS')),toggle('FakeDNS','fake'),row('DNS Hosts',p.hosts.length,()=>edit('DNS Hosts',p,'hosts','По строке на запись · домен = адрес')))
 for(const k of p.order.split('-')){
  const g=group(p,k),label=groups[k],b=section({direct:'Direct · Напрямую',block:'Block · Блокировать',proxy:'Proxy · Через прокси'}[k],k==='block'?'blockTitle':k)
  b.append(row('Категории DAT',g.cats.length,()=>categories(g,label)))
  const fields=[['sites','Домены','domain:example.org, full:example.org, keyword:example'],['ips','IP и подсети','1.1.1.1 или 10.0.0.0/8'],['exe','Windows · EXE','discord.exe'],['apps','Android · Пакеты','com.discord']]
  if($('expert').checked)fields.push(['extra','Правила Mihomo','Без цели · DST-PORT,443 или NETWORK,UDP'],['sets','Внешние Rule-set','имя URL domain|ipcidr|classical mrs|yaml|text часы DIRECT|PROXY. Пример · games https://example.org/games.mrs domain mrs 24 DIRECT'])
  for(const [key,title,hint] of fields)b.append(row(title,g[key]?.length||0,()=>{g[key]??=[];edit(label+' · '+title,g,key,'По одному в строке. '+hint)}))
 }
 const orders=Object.fromEntries(orderKeys.map(x=>[x,x.split('-').map(k=>groups[k]).join(' → ')]))
 section('Стратегия').append(row('Порядок правил',orders[p.order],()=>edit('Порядок правил',p,'order','',orders)),row('Стратегия доменов',p.strategy,()=>edit('Стратегия доменов',p,'strategy','',{AsIs:'AsIs',IPIfNonMatch:'IPIfNonMatch',IPOnDemand:'IPOnDemand'})),toggle('Использовать чанк-файлы','chunk'))
 $('errors').textContent=conflicts(p).join(' · ')
 $('clients').replaceChildren(...targets.map(target=>{
  const b=button(target,()=>preview(target))
  const notes=warnings(p,target)
  b.append(node('small',notes.join(' · ')||'Просмотр и ссылки',notes.length?'blockTitle':'direct'))
  return b
 }))
}
$('expert').onchange=render
function create(copy){
 const area=dialog(copy?'Копия профиля':'Новый профиль')
 const id=node('input'),name=node('input')
 id.placeholder='home-pc'
 name.placeholder='Игровой компьютер'
 area.append('Название',name,'ID в постоянных ссылках',id)
 saveAction(()=>{
  if(!slug.test(id.value)||Object.hasOwn(all(),id.value)||!name.value.trim())throw Error('Введите имя и уникальный ID латиницей в нижнем регистре')
  const next=structuredClone(p)
  if(!copy){
   for(const k of Object.keys(groups))next[k==='proxy'?'proxyRules':k]={sites:[],ips:[],cats:[]}
   next.hosts=[]
   next.proxy=true
   next.fake=false
   next.chunk=true
   next.order='block-proxy-direct'
   next.strategy='IPIfNonMatch'
   next.remote='DoH 8.8.8.8 https://8.8.8.8/dns-query'
   next.local='DoH 77.88.8.8 https://77.88.8.8/dns-query'
  }
  p={...next,id:id.value,name:name.value.trim()}
  location.hash=p.id
 })
}
$('new').onclick=()=>create(false)
$('duplicate').onclick=()=>create(true)
function copy(label,value){
 const b=button(label,async()=>{await navigator.clipboard.writeText(value);b.textContent='Скопировано'})
 return b
}
function preview(target){
 const output=exportProfile({...p,updated:Math.floor(Date.now()/1000)},target)
 const area=dialog(target)
 const url=base+'out/'+p.id+'/'+outputName(target)
 area.append(node('small',warnings(p,target).join(' · ')))
 if(published.some(x=>x.id===p.id)){
  area.append(node('h3','Последняя публикация'),link('Открыть файл',url),copy('Копировать URL',url))
  if(target==='Happ')area.append(node('small','3x-ui · вставьте этот HTTPS URL в «Правила маршрутизации» для Happ.'))
 }
 area.append(node('h3','Предпросмотр текущих настроек'),node('pre',output))
 if(drafts[p.id])area.append(node('small','Новые категории появятся в DAT после публикации.'))
 const a=link('Скачать',URL.createObjectURL(new Blob([output],{type:'text/plain'})))
 a.download=outputName(target)
 $('modal').addEventListener('close',()=>URL.revokeObjectURL(a.href),{once:true})
 $('actions').append(a,copy('Копировать',output))
 if(target!=='SSClash')$('actions').append(button('QR-код',()=>{
  try{
   const qr=qrcode(0,'L')
   qr.addData(output)
   qr.make()
   const img=node('img')
   img.src=qr.createDataURL(5,20)
   img.style.maxWidth='100%'
   area.replaceChildren(img)
  }catch{alert('Профиль слишком большой для QR-кода. Скопируйте ссылку импорта.')}
 }))
}
function clean(x){
 const obj=structuredClone(x)
 delete obj.updated
 return JSON.stringify(obj,null,2)
}
$('publish').onclick=async()=>{
 try{
  validate(p)
  const area=dialog('Публикация · '+p.id)
  const text=clean(p)
  const exists=published.some(x=>x.id===p.id)
  const path=exists?'edit/main/profiles/'+p.id+'.json':'new/main/profiles?filename='+p.id+'.json'
  area.append(node('p','Профиль будет общедоступным. Проверьте содержимое перед публикацией. Не добавляйте ключи и личные подписки.'),node('pre',text),node('p','Скопируйте JSON, откройте GitHub, замените содержимое файла и нажмите Commit changes. После сборки обновите страницу.'),copy('Скопировать JSON',text),link('Открыть редактор GitHub',repo+'/'+path),link('Ход сборки',repo+'/actions'))
 }catch(e){alert(e.message)}
}
$('history').onclick=async()=>{
 const area=dialog('История профиля')
 const path='profiles/'+p.id+'.json'
 area.append(link('Версии на GitHub',repo+'/commits/main/'+path))
 try{
  const commits=await json(api+'/commits?path='+path+'&per_page=20')
  if(!commits.length)area.append(node('p','Профиль ещё не опубликован'))
  for(const item of commits)area.append(row(new Date(item.commit.committer.date).toLocaleString('ru-RU'),item.sha.slice(0,7),async()=>{
   const old=await json('https://raw.githubusercontent.com/grimepro140-byte/route-studio/'+item.sha+'/'+path)
   const lines=x=>Object.entries(x).flatMap(([k,v])=>typeof v==='object'?Object.entries(v).flatMap(([n,values])=>[].concat(values).map(a=>k+'.'+n+' '+a)):[k+' '+v])
   const before=lines(old),now=lines(JSON.parse(clean(p)))
   const diff=[...before.filter(x=>!now.includes(x)).map(x=>'− '+x),...now.filter(x=>!before.includes(x)).map(x=>'+ '+x)]
   dialog('От выбранной версии к текущей').append(node('pre',diff.join('\n')||'Изменений нет'))
   saveAction(()=>{p=old})
   $('actions').lastChild.textContent='Восстановить в черновик'
  }))
 }catch(e){area.append(node('small',e.message+' · история доступна по ссылке выше'))}
}
$('sim').onsubmit=e=>{
 e.preventDefault()
 const worker=new Worker('worker.js')
 const version=revision
 $('result').textContent='Проверяю правила…'
 worker.onmessage=({data})=>{if(version===revision)$('result').textContent=data;worker.terminate()}
 worker.onerror=()=>{$('result').textContent='Ошибка проверки';worker.terminate()}
 worker.postMessage({p,query:$('query').value.trim().toLowerCase()})
}
async function start(){
 published=await json('profiles.json')
 drafts=JSON.parse(localStorage.getItem(storage)||'{}')
 for(const profile of published)if(drafts[profile.id]&&clean(profile)===clean(drafts[profile.id]))delete drafts[profile.id]
 localStorage.setItem(storage,JSON.stringify(drafts))
 const id=location.hash.slice(1)
 choose(Object.hasOwn(all(),id)?id:published[0].id)
}
start().catch(e=>$('state').textContent=e.message)
