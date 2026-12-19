import {intro,describe,explain} from './router-help.mjs'
import {read,write,part,split,targets,issues,publicYaml} from './router-core.mjs'
import {load,JSON_SCHEMA} from './js-yaml.mjs'
import {viewer,projects,base,slug} from './core.mjs'
export function router({$,node,button,dialog,close,select,copy,json,github,api,login,track}){
 const root=node('main'),left=node('aside'),center=node('section'),right=node('aside')
 const clients=document.querySelector('main')
 root.className='router'
 root.append(left,center,right)
 clients.after(root)
 root.hidden=true
 const key='route-studio-router-v1'
 let config,page='rules',template,undo=[],moving
 const btn=(t,f,cl)=>button(t,f,cl)
 const input=(v='')=>{const el=node('input');el.value=v;return el}
 const label=(title,el)=>{const l=node('label',title);l.append(el);return l}
 const actions=(...a)=>$('actions').append(btn('Отмена',close),...a)
 const fields={'':'Основное',dns:'DNS',profile:'Состояние',sniffer:'Распознавание доменов','proxy-providers':'Подписки','proxy-groups':'Группы','rule-providers':'Источники правил',rules:'Маршрутизация'}
 const store=(next,reset=false)=>{
  const raw=write(next)
  const checked=read(raw)
  issues(checked)
  if(reset)localStorage.removeItem(key)
  else localStorage.setItem(key,raw)
  if(config){undo.push(config);if(undo.length>15)undo.shift()}
  config=checked
  draw();close()
 }
 async function open(){
  if(!config){
   const res=await fetch('router-template.yaml')
   if(!res.ok)throw Error('Шаблон недоступен')
   template=await res.text()
   config=read(localStorage.getItem(key)||template)
  }
  clients.hidden=true;root.hidden=false;draw()
 }
 $('router').onclick=async text=>{try{await open();if(typeof text==='string'&&text.trim())rawEdit(text,'Импорт SSClash')}catch(e){alert(e.message)}}
 function rawEdit(raw,title='Редактор YAML'){
  const area=dialog(title),ta=node('textarea'),file=input()
  file.type='file';file.accept='.yaml,.yml,.txt'
  ta.value=raw;ta.style.height='48vh';ta.spellcheck=false
  file.onchange=async()=>{if(file.files[0])ta.value=await file.files[0].text()}
  area.append(node('small','Полная замена локального черновика. Комментарии и оформление YAML будут пересозданы.'),file,ta)
  actions(btn('Открыть в конструкторе',()=>store(read(ta.value)),'primary'))
 }
 function download(){
  const url=URL.createObjectURL(new Blob([write(config)],{type:'application/yaml'}))
  const a=node('a');a.href=url;a.download='config.yaml';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
 }
 function update(f){const c=structuredClone(config);f(c);store(c)}
 function move(i,j){
  if(j<0||j>=config.rules.length||i===j)return
  update(c=>c.rules.splice(j,0,...c.rules.splice(i,1)))
 }
 const dest=v=>select(Object.fromEntries([...new Set([...targets(config),v])].map(k=>[k,k])),v)
 function rule(i){
  const area=dialog(i==null?'Новое правило':'Правило № '+(i+1))
  const r=split(config.rules[i]||'DOMAIN-SUFFIX,example.org,DIRECT')
  const expr=input(r.expr),to=dest(r.target),flags=input(r.flags.join(','))
  const help=node('p')
  const refresh=()=>help.textContent=explain({expr:expr.value,target:to.value,flags:flags.value.split(',')}).filter(Boolean).join(' · ')
  expr.oninput=to.onchange=flags.oninput=refresh;refresh()
  area.append(help,node('small','Например, DOMAIN-SUFFIX,example.org охватывает сайт и поддомены. RULE-SET выбирает список из раздела «Источники правил».'),label('Условие Mihomo',expr),label('Направление',to),label('Параметры после направления',flags))
  if(i!=null)actions(btn('Удалить',()=>update(c=>c.rules.splice(i,1)),'blockTitle'))
  else actions()
  $('actions').append(btn('Сохранить',()=>{
   if(!expr.value.trim())throw Error('Укажите условие')
   const line=[expr.value.trim(),to.value,flags.value.trim()].filter(Boolean).join(',')
   update(c=>{if(i!=null)c.rules[i]=line;else insert(c,line)})
  },'primary'))
 }
 function insert(c,line){
  const i=c.rules.findIndex(v=>/^MATCH,/.test(v))
  c.rules.splice(i<0?c.rules.length:i,0,line)
 }
 function catalog(){
  const area=dialog('Добавить категорию MRS'),src=select(projects,'tachyon'),kind=select({geosite:'GeoSite',geoip:'GeoIP'},'geosite'),to=dest('DIRECT'),q=input(),list=node('div','','list')
  q.placeholder='Поиск категории'
  area.append(src,kind,label('Направление',to),q,list)
  let items=[],stamp=0
  function show(){
   list.replaceChildren()
   for(const [id,url] of items.filter(([id])=>id.toLowerCase().includes(q.value.toLowerCase())).slice(0,100)){
    list.append(btn(id+' · .mrs',()=>update(c=>{
     const name=[src.value,kind.value,id].join('-')
     if(!/^[a-z0-9_@.!-]+$/i.test(name))throw Error('Проверьте имя категории')
     c['rule-providers']??={}
     if(Object.hasOwn(c['rule-providers'],name))throw Error('Этот источник уже добавлен')
     c['rule-providers'][name]={type:'http',behavior:kind.value==='geosite'?'domain':'ipcidr',format:'mrs',url,interval:21600,path:'./ruleset/'+name+'.mrs'}
     insert(c,'RULE-SET,'+name+','+to.value)
    })))
   }
   if(!list.children.length)list.textContent='Нет подходящих MRS'
  }
  async function refresh(){
   const n=++stamp,root=viewer+(src.value==='tachyon'?'':src.value+'/')
   items=[];list.textContent='Загрузка…'
   try{
    const data=await json(root+(src.value==='tachyon'?'build.json':'catalog.json'))
    if(stamp!==n)return
    const a=data.categories[kind.value]
    items=(Array.isArray(a)?a.map(v=>[v.id,v]):Object.entries(a)).flatMap(([id,v])=>{
     const path=v.sources?.mrs||v.files?.mrs
     return path&&new URL(path,root).protocol==='https:'?[[id,new URL(path,root).href]]:[]
    })
    show()
   }catch(e){if(n===stamp)list.textContent=e.message}
  }
  src.onchange=kind.onchange=refresh;q.oninput=show;refresh()
 }
 function edit(title,obj,apply,remove){
  const area=dialog(title),ta=node('textarea')
  ta.value=part(obj);ta.style.height='40vh';ta.spellcheck=false
  area.append(node('small','Параметры YAML · изменения применяются только к этому разделу'),ta)
  actions()
  if(remove)$('actions').append(btn('Удалить',()=>{if(confirm('Удалить «'+title+'»?'))update(remove)},'blockTitle'))
  $('actions').append(btn('Применить',()=>{const v=load(ta.value,{schema:JSON_SCHEMA});if(!v||typeof v!=='object')throw Error('Проверьте YAML');update(c=>apply(c,v))},'primary'))
 }
 function publish(){
  if(!login(publish))return
  const raw=publicYaml(config),area=dialog('Публикация SSClash'),id=input('openwrt'),info=node('small'),url=node('small')
  const path=()=>base+'routers/'+id.value+'/config.yaml'
  id.oninput=()=>url.textContent=path();id.oninput()
  area.append(label('ID роутера',id),url,node('p','Подписки очищены. Правила, адреса серверов в правилах и URL списков станут публичными. Проверьте содержимое.'),node('pre',raw),info)
  const go=btn('Опубликовать',async()=>{
   if(!slug.test(id.value))throw Error('Нужен ID латиницей в нижнем регистре')
   const file='web/routers/'+id.value+'/config.yaml',endpoint=api+'/contents/'+file
   go.disabled=id.disabled=true
   try{
    const current=await github(endpoint)
    if(!confirm((current?'Перезаписать':'Создать')+' публичный файл '+file+'?'))return
    const content=btoa(Array.from(new TextEncoder().encode(raw),b=>String.fromCharCode(b)).join(''))
    const saved=await github(endpoint,{method:'PUT',body:JSON.stringify({branch:'main',message:'Publish router '+id.value,sha:current?.sha,content})})
    info.textContent='Записано в GitHub. URL обновится после сборки Pages.'
    const a=node('a','Проверить сборку');a.href='https://github.com/grimepro140-byte/route-studio/actions?query=branch%3Amain';a.target='_blank'
    $('actions').replaceChildren(btn('Закрыть',close),a,copy('Копировать URL',path()))
   }finally{go.disabled=id.disabled=false}
  },'primary')
  actions(go)
 }
 function draw(){
  const scroll=center.scrollTop
  $('state').textContent='SSClash · локальный черновик'
  left.replaceChildren(btn('← Профили клиентов',()=>{root.hidden=true;clients.hidden=false;track()}),node('h3','SSClash · OpenWrt'))
  for(const [k,v] of Object.entries(fields)){
   const count=k==='rules'||k.includes('proxy-')||k==='rule-providers'?Object.keys(config[k]||{}).length:''
   left.append(btn(v+'  '+count,()=>{page=k;draw();center.scrollTop=0},page===k?'active':''))
  }
  const header=node('div','','head')
  header.append(node('h1',fields[page]))
  center.replaceChildren(header)
  if(intro[page])center.append(node('p',intro[page]+(page==='sniffer'?' В Mihomo этот раздел называется Sniffer.':'')))
  const data=config[page]
  if(page==='rules'){
   header.append(btn('＋ Правило',()=>rule()),btn('＋ Список MRS',catalog,'primary'))
   center.append(node('p','Роутер проверяет правила сверху вниз. Если сайт попал в два списка, сработает первое подходящее правило. Перемещайте строки стрелками или мышью.'))
   config.rules.forEach((v,i)=>{
    const line=node('div','','route-line'),r=split(v),[name,action,note]=explain(r),b=btn(name,()=>rule(i))
    b.append(node('small','→ '+action,r.target.startsWith('REJECT')?'blockTitle':'direct'))
    if(note)b.append(node('small',note))
    b.append(node('code',v))


    line.append(node('small',i+1),b,btn('↑',()=>move(i,i-1)),btn('↓',()=>move(i,i+1)))
    line.draggable=true;line.ondragstart=()=>moving=i;line.ondragend=()=>moving=null
    line.ondragover=e=>e.preventDefault()
    line.ondrop=e=>{e.preventDefault();if(moving!=null)move(moving,i)}
    line.children[2].ariaLabel='Поднять правило '+(i+1)
    line.children[3].ariaLabel='Опустить правило '+(i+1)
    center.append(line)
   })
  }else if(page==='proxy-groups'){
   const advanced=i=>edit(data[i]?.name||'Новая группа',data[i]||{name:'Новая группа',type:'select',proxies:['DIRECT']},(c,v)=>{
    const old=data[i]?.name
    if(old&&old!==v.name)throw Error('Для переименования группы и всех ссылок используйте полный редактор YAML')
    c[page][i]=v
   },i<data.length?c=>c[page].splice(i,1):null)
   function group(i){
    const g=data[i]||{name:'',type:'select',proxies:['DIRECT']}
    const area=dialog(g.name||'Новая группа')
    const name=input(g.name),type=select(Object.fromEntries([...new Set([g.type,'select','url-test','fallback','load-balance'])].map(t=>[t,t])),g.type)
    name.disabled=!!data[i]
    const nodes=node('textarea'),filter=input(g.filter),exclude=input(g['exclude-filter']),all=input(),test=input(g.url),interval=input(g.interval)
    nodes.value=(g.proxies||[]).join('\n');nodes.style.height='90px'
    all.type='checkbox';all.checked=!!g['include-all']
    area.append(label('Название',name),label('Тип',type),label('Узлы и группы по порядку · по одному в строке',nodes),label('Включить все узлы ',all),label('Фильтр',filter),label('Исключить',exclude),label('Адрес проверки',test),label('Интервал в секундах',interval))
    actions(btn('YAML группы',()=>advanced(i)),btn('Применить',()=>{
     const v={...g,name:name.value.trim(),type:type.value}
     if(!v.name||v.name.includes(',')||data.some((x,j)=>j!==i&&x.name===v.name))throw Error('Проверьте название группы')
     if(interval.value&&(!Number.isInteger(+interval.value)||+interval.value<1))throw Error('Проверьте интервал')
     for(const [key,f] of [['filter',filter],['exclude-filter',exclude],['url',test],['interval',interval]]){
      if(f.value)v[key]=key==='interval'?Number(f.value):f.value
      else if(g[key])delete v[key]
     }
     if(all.checked!==!!g['include-all'])v['include-all']=all.checked
     const lines=nodes.value.split('\n').map(x=>x.trim()).filter(Boolean)
     if(lines.length||g.proxies)v.proxies=lines
     update(c=>c[page][i]=v)
    },'primary'))
   }
   header.append(btn('＋ Группа',()=>group(data.length)))
   data.forEach((g,i)=>{
    const b=btn(g.name+' · '+g.type,()=>group(i),'router-card')
    b.append(node('small',[...g.proxies||[],g['include-all']?'Все узлы':'',g.filter,g['exclude-filter']?'Кроме '+g['exclude-filter']:''].filter(Boolean).join(' · ')))
    center.append(b)
   })
  }else{
   const obj=page?data||{}:Object.fromEntries(Object.entries(config).filter(([k])=>!Object.hasOwn(fields,k)))
   header.append(btn('Редактировать раздел',()=>edit(fields[page],obj,(c,v)=>{
    if(page)c[page]=v
    else{for(const k of Object.keys(obj))delete c[k];for(const k of Object.keys(v))if(Object.hasOwn(fields,k))throw Error('Используйте раздел '+k);Object.assign(c,v)}
   })))
   if(page==='rule-providers')center.append(btn('＋ Категория MRS',catalog))
   if(page==='proxy-providers'){
    center.append(node('p','URL хранится в браузере и попадёт в скачанный файл. При публикации на GitHub URL подписки и заголовки удаляются.'))
    for(const [id,d] of Object.entries(obj))if(d.type==='http'){
     const url=input(d.url);url.type='password';url.autocomplete='off'
     center.append(label(id+' · URL подписки',url),btn('Сохранить локально',()=>{
      if(url.value&&!/^https?:\/\//.test(url.value))throw Error('Проверьте URL')
      update(c=>c[page][id].url=url.value)
     }))
    }
   }
   for(const [k,v] of Object.entries(obj)){
    const [title,hint,value]=describe(page,k,v)
    const b=btn(title,()=>{
     const apply=(c,x)=>{if(!Object.hasOwn(x,k))throw Error('Сохраните имя параметра');(page?c[page]:c)[k]=x[k]}
     if(typeof v==='boolean'){
      const area=dialog(title),check=input()
      check.type='checkbox';check.checked=v
      area.append(node('p',hint),label('Включить ',check),node('code',k))
      actions(btn('Применить',()=>update(c=>apply(c,{[k]:check.checked})),'primary'))
     }else{
      edit(title,{[k]:v},apply)
      $('content').prepend(node('p',hint))
     }
    },'router-card')
    if(value)b.append(node('small',value,'setting-value'))
    b.append(node('small',hint),node('code',k))
    center.append(b)
   }
  }
  center.scrollTop=scroll
  right.replaceChildren(node('h3','Конфигурация'),btn('Импорт YAML',()=>rawEdit('','Импорт SSClash')),btn('Редактор YAML',()=>rawEdit(write(config))),btn('Скачать config.yaml',download,'primary'),btn('Опубликовать на GitHub',publish))
  if(undo.length)right.append(btn('Отменить изменение',()=>{const prev=undo.pop();store(prev);undo.pop()}))
  right.append(btn('Вернуть шаблон',()=>{if(confirm('Сбросить локальные настройки роутера?'))store(read(template),true)}),node('h3','Проверка структуры'))
  const notes=issues(config)
  if(config.rules.some(v=>/^IP-CIDR,192\.0\.2\.[345]\/32,/.test(v)))notes.push('Замените примеры 192.0.2.3–5 своими IP или импортируйте исходный YAML.')
  for(const msg of notes)right.append(node('p',msg,'blockTitle'))
  if(!notes.length)right.append(node('p','Ошибок структуры не найдено','direct'))
  right.append(node('small','Черновик хранится в браузере. Перед запуском проверьте config.yaml в Mihomo на роутере.'))
 }
}
