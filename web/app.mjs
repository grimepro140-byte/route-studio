import {parseProfile} from './import.mjs?v=routing2'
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
const initial=JSON.parse(localStorage.getItem(storage+'-base')||'{}')
let published=[],drafts={},p,revision=0
const all=()=>({...Object.fromEntries(published.map(x=>[x.id,x])),...drafts})
function save(){
 if(!Object.hasOwn(initial,p.id)){
  const previous=published.find(x=>x.id===p.id)
  initial[p.id]=previous?clean(previous):null
  localStorage.setItem(storage+'-base',JSON.stringify(initial))
 }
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
 $('remove').textContent=drafts[p.id]?(published.some(x=>x.id===p.id)?'Удалить черновик':'Удалить профиль'):'Удалить с GitHub'
 $('remove').disabled=!drafts[p.id]&&published.length<=1
 $('remove').title=$('remove').disabled?'Сначала опубликуйте другой профиль, чтобы сайт мог открыться после удаления':''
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
  const b=button(target==='SSClash'?'SSClash · фрагмент правил':target,()=>preview(target))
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
   delete next.RuleSetUrls
   delete next.Geoipurl
   delete next.Geositeurl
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
import {router} from './router.mjs?v=settings7'
router({$,node,button,dialog,close,select,copy,json,github,api,login:fn=>{if(token)return true;authenticate(fn);return false},track:render})
function preview(target){
 const output=exportProfile({...p,updated:Math.floor(Date.now()/1000)},target)
 const area=dialog(target)
 if(target==='SSClash')area.append(button('Полный config.yaml · открыть конструктор роутера',()=>{close();$('router').click()},'primary'),node('small','Ниже только правила клиентского профиля. Файлы .txt содержат списки для Mihomo. Конструктор роутера хранит отдельный YAML.'))
 const url=base+'out/'+p.id+'/'+outputName(target)
 area.append(node('small',warnings(p,target).join(' · ')))
 if(target.startsWith('Prizrak'))area.append(node('small',target.endsWith('Windows')?'Windows · в правила приложений попадут имена процессов, например discord.exe. Пакеты Android исключены.':'Android · в правила приложений попадут имена пакетов, например com.discord. Windows EXE исключены.'))
 if(target==='INCY'){
  area.append(node('h3','3x-ui · INCY'),node('p','В настройках подписки откройте INCY и включите маршрутизацию. Вставьте URL JSON в «Правила маршрутизации», сохраните настройки и обновите подписку в INCY.'))
  if(published.some(x=>x.id===p.id))area.append(copy('Копировать URL JSON для 3x-ui',base+'out/'+p.id+'/incy.json'))
  else area.append(node('small','Постоянный URL JSON появится после публикации.'))
  area.append(node('small','Если в панели есть только раздел Happ, импортируйте диплинк вручную в INCY.'))
 }
 if(published.some(x=>x.id===p.id)){
  area.append(node('h3',target==='INCY'?'Диплинк для ручного импорта':'Последняя публикация'),link('Открыть файл',url),copy('Копировать URL',url))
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
let token='',login='',busy=false
const loginButton=$('login')
const progress=$('progress')
function signOut(){
 token=''
 login=''
 loginButton.textContent='Войти в GitHub'
}
async function github(url,options={},key=token){
 const response=await fetch(url,{
  ...options,cache:'no-store',redirect:'error',
  headers:{Authorization:'Bearer '+key,Accept:'application/vnd.github+json','Content-Type':'application/json'}
 })
 if(response.status===401){
  signOut()
  throw Error('GitHub отклонил токен. Проверьте срок действия и войдите снова.')
 }
 if(response.status===404&&options.method===undefined)return null
 if(response.status===403)throw Error('GitHub отказал в доступе. Проверьте права Contents на запись и лимит API.')
 if([409,422].includes(response.status))throw Error('Конфликт версий или отказ GitHub. Проверьте историю профиля перед повторной публикацией.')
 if(!response.ok)throw Error('GitHub · HTTP '+response.status)
 return response.json()
}
function authenticate(after){
 const area=dialog('Вход в GitHub')
 area.append(node('p','Для публикации нужен Fine-grained token с доступом только к route-studio. В разделе Repository permissions выберите Contents → Read and write.'),
 link('Создать токен на GitHub','https://github.com/settings/personal-access-tokens/new?name=Route%20Studio&contents=write&expires_in=30'),
 node('small','Токен хранится в памяти этой вкладки до перезагрузки или выхода. Запросы с токеном отправляются только на api.github.com.'))
 const input=node('input')
 input.type='password'
 input.autocomplete='off'
 input.placeholder='github_pat_…'
 const error=node('small','','blockTitle')
 area.append(input,error)
 const enter=button('Войти',async()=>{
  const key=input.value.trim()
  if(!key.startsWith('github_pat_')){error.textContent='Укажите Fine-grained token';return}
  enter.disabled=true
  try{
   const user=await github('https://api.github.com/user',{},key)
   const repository=await github(api,{},key)
   if(!repository?.permissions?.push)throw Error('У аккаунта нет права записи в route-studio.')
   if(!area.contains(input)||!$('modal').open)return
   token=key
   login=user.login
   loginButton.textContent=login+' · Выйти'
   input.value=''
   close()
   if(after)after()
  }catch(e){error.textContent=e.message}
  finally{enter.disabled=false}
 },'primary')
 $('modal').addEventListener('close',()=>{input.value=''},{once:true})
 $('actions').append(button('Отмена',close),enter)
 input.onkeydown=e=>{if(e.key==='Enter'&&!enter.disabled)enter.click()}
 input.focus()
}
loginButton.onclick=()=>token?signOut():authenticate()
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function track(id,sha,text){
 const runURL=api+'/actions/workflows/pages.yml/runs?head_sha='+sha
 let run
 for(let attempt=0;attempt<90;attempt++){
  await delay(5000)
  const data=await json(runURL)
  run=data.workflow_runs.find(x=>x.head_sha===sha)
  if(!run)continue
  progress.replaceChildren(link('Сборка '+id+' · '+run.status,run.html_url))
  if(run.status!=='completed')continue
  if(run.conclusion!=='success')throw Error('Профиль записан, сборка завершилась со статусом '+run.conclusion+'.')
  const latest=await json('profiles.json?build='+sha)
  if(text===null){
   if(latest.some(x=>x.id===id)||!latest.length)continue
   published=latest
   choose(Object.hasOwn(all(),p.id)?p.id:latest[0].id)
   progress.replaceChildren(link('Удалено · '+id,run.html_url))
   return
  }
  if(!latest.some(x=>x.id===id&&clean(x)===text))continue
  published=latest
  if(drafts[id]&&clean(drafts[id])===text){
   delete initial[id]
   localStorage.setItem(storage+'-base',JSON.stringify(initial))
   delete drafts[id]
   localStorage.setItem(storage,JSON.stringify(drafts))
   if(p.id===id)choose(id)
  }
  progress.replaceChildren(link('Опубликовано · '+id,run.html_url))
  return
 }
 throw Error('Коммит принят. Проверьте публикацию в GitHub Actions.')
}
async function publish(){
 if(busy)return
 try{
  validate(p)
  if(!token){authenticate(publish);return}
  const id=p.id,text=clean(p)
  if(!confirm('Опубликовать «'+p.name+'» в открытом репозитории route-studio? Все правила и ссылки станут общедоступными.'))return
  busy=true
  $('publish').disabled=loginButton.disabled=true
  progress.textContent='Сверяю профиль…'
  const path=api+'/contents/profiles/'+id+'.json'
  const current=await github(path+'?ref=main')
  const original=published.find(x=>x.id===id)
  const remote=current?JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(current.content),x=>x.charCodeAt(0)))):null
  if(remote&&clean(remote)===text){
   if(original&&clean(original)===text){
    delete initial[id]
   localStorage.setItem(storage+'-base',JSON.stringify(initial))
   delete drafts[id]
    localStorage.setItem(storage,JSON.stringify(drafts))
    if(p.id===id)choose(id)
    progress.textContent='Эта версия уже опубликована.'
    return
   }
   throw Error('Эта версия уже записана. Проверьте ход сборки.')
  }
  if((Object.hasOwn(initial,id)&&initial[id]!== (remote?clean(remote):null))||Boolean(remote)!==Boolean(original)||remote&&clean(remote)!==clean(original)){
   throw Error('Профиль изменён на GitHub. Сохраните черновик как копию и сравните с новой версией.')
  }
  const bytes=new TextEncoder().encode(text+'\n')
  const content=btoa(Array.from(bytes,x=>String.fromCharCode(x)).join(''))
  const body={branch:'main',message:'Publish profile '+id,content,sha:current?.sha}
  progress.textContent='Записываю профиль…'
  const saved=await github(path,{method:'PUT',body:JSON.stringify(body)})
  progress.replaceChildren(link('Записано · ожидаю сборку',saved.commit.html_url))
  await track(id,saved.commit.sha,text)
 }catch(e){
  progress.replaceChildren(node('small',e.message,'blockTitle'),link('Открыть GitHub Actions',repo+'/actions'))
 }finally{
  busy=false
  $('publish').disabled=loginButton.disabled=false
 }
}
$('publish').onclick=publish
async function removeProfile(){
 if(busy)return
 const {id,name}=p
 const original=published.find(x=>x.id===id)
 if(Object.hasOwn(drafts,id)){
  if(!confirm('Удалить черновик «'+name+'» из этого браузера? '+(original?'Откроется опубликованная версия.':'Отменить удаление нельзя.')))return
  delete drafts[id]
  delete initial[id]
  localStorage.setItem(storage,JSON.stringify(drafts))
  localStorage.setItem(storage+'-base',JSON.stringify(initial))
  choose(original?id:published[0].id)
  return
 }
 if(!original||published.length<=1)return
 if(!token){authenticate(()=>{if(p.id===id)removeProfile()});return}
 if(!confirm('Удалить опубликованный профиль «'+name+'» ('+id+') из GitHub? После сборки ссылки перестанут работать. История коммитов сохранится.'))return
 try{
  busy=true
  $('publish').disabled=loginButton.disabled=true
  const path=api+'/contents/profiles/'+id+'.json'
  const current=await github(path)
  if(!current||clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(current.content),x=>x.charCodeAt(0)))))!==clean(original))throw Error('Профиль изменился. Обновите страницу.')
  const files=await github(api+'/contents/profiles')
  if(!files.some(f=>f.type==='file'&&f.name.endsWith('.json')&&f.name!==id+'.json'))throw Error('Нельзя удалить последний опубликованный профиль.')
  const saved=await github(path,{method:'DELETE',body:JSON.stringify({branch:'main',message:'Remove profile '+id,sha:current.sha})})
  progress.replaceChildren(link('Удаление · ожидаю сборку',saved.commit.html_url))
  await track(id,saved.commit.sha,null)
 }catch(e){progress.textContent=e.message}
 finally{busy=false;$('publish').disabled=loginButton.disabled=false}
}
$('remove').onclick=removeProfile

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
 for(const id of Object.keys(initial))if(!drafts[id])delete initial[id]
 localStorage.setItem(storage+'-base',JSON.stringify(initial))
 const id=location.hash.slice(1)
 choose(Object.hasOwn(all(),id)?id:published[0].id)
}
start().catch(e=>$('state').textContent=e.message)
function openEditor(editing){
 const area=dialog(editing?'Редактор конфигурации':'Импорт профиля')
 const editor=node('textarea')
 editor.spellcheck=false
 editor.style.height='34vh'
 editor.placeholder='Вставьте YAML, JSON или ссылку happ://, incy://, prizrak-box://'
 editor.value=editing?clean(p):''
 const id=node('input')
 id.value=editing?p.id:'import-'+Date.now().toString(36)
 id.disabled=editing
 const file=node('input')
 file.type='file'
 file.accept='.json,.yaml,.yml,.deeplink,.txt'
 const info=node('small')
 const hint=node('small','SSClash YAML, Xray JSON, Route Studio или роутинг Happ, INCY, Prizrak-Box. Разбор выполняется в браузере.')
 area.append(hint,button('SSClash · открыть YAML со всеми группами',()=>{const text=editor.value;close();return $('router').onclick(text)}),file,editor,'ID профиля',id,info)
 let parsed
 const apply=button('Открыть в конструкторе',()=>{
  if(!parsed)return
  if(editing&&!confirm('Заменить текущий черновик профиля?'))return
  p=parsed
  $('expert').checked=Object.keys(groups).some(k=>group(p,k).extra?.length||group(p,k).sets?.length)
  save()
  location.hash=p.id
  close()
 },'primary')
 function reset(){
  parsed=null
  apply.disabled=true
  info.textContent=''
 }
 reset()
 editor.oninput=id.oninput=reset
 file.onchange=async()=>{
  reset()
  if(file.files[0])editor.value=await file.files[0].text()
 }
 async function parse(){
  reset()
  try{
   if(!slug.test(id.value)||(!editing&&Object.hasOwn(all(),id.value)))throw Error('Требуется уникальный ID латиницей в нижнем регистре')
   if(/^proxy-groups\s*:/m.test(editor.value)){const text=editor.value;close();await $('router').onclick(text);return}
   const {profile,notes}=parseProfile(editor.value,id.value)
   parsed=profile
   const totals=Object.keys(groups).map(k=>groups[k]+' · '+Object.values(group(profile,k)).reduce((sum,list)=>sum+list.length,0))
   info.textContent=[profile.name,...totals,...notes].join('  /  ')
   info.className=notes.length?'blockTitle':'direct'
   apply.disabled=false
  }catch(e){info.textContent=e.message;info.className='blockTitle'}
 }
 $('actions').append(button('Отмена',close),button('Разобрать',parse),apply)
 editor.focus()
}
$('import').onclick=()=>openEditor(false)
$('editor').onclick=()=>openEditor(true)
