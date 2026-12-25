import {preferMRS} from './prefer-mrs.mjs'
import {diff,testSource} from './audit.mjs'
import {settings,display,text as settingText} from './settings.mjs'
import {forms,modes,categoryHelp} from './forms.mjs'
import {intro,describe,explain} from './router-help.mjs'
import {read,write,part,split,targets,issues,publicYaml,errors,validateRouter,allowedHeaders,ipRules} from './router-core.mjs'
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
 const store=(next,reset=false,undoing=false)=>{
  const raw=write(next)
  const checked=read(raw)
  if(config&&!undoing){
   const before=errors(config),added=errors(checked).filter(t=>!before.includes(t))
   if(added.length)throw Error(added.join('\n'))
   const changes=diff(config,checked)
   if(changes.length&&!confirm('Изменения черновика · '+changes.length+'\n\n'+changes.slice(0,12).join('\n')+(changes.length>12?'\n… ещё '+(changes.length-12):'')+'\n\nПрименить изменения?'))return
  }
  if(reset)localStorage.removeItem(key)
  else localStorage.setItem(key,raw)
  if(config&&!undoing){undo.push(config);if(undo.length>15)undo.shift()}
  config=checked
  draw();close()
 }
 async function open(){
  if(!config){
   const res=await fetch('router-template.yaml')
   if(!res.ok)throw Error('Шаблон недоступен')
   template=await res.text()
   const saved=localStorage.getItem(key)
   config=read(saved||template)
   const original=structuredClone(config)
   const upgraded=preferMRS(config)
   if(upgraded&&saved){
    localStorage.setItem(key+'-before-mrs',saved)
    localStorage.setItem(key,write(config))
    undo.push(original)
   }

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
  validateRouter(config)
  if(issues(config).length&&!confirm('Есть незаполненные подписки. Скачать шаблон для настройки на роутере?'))return
  const url=URL.createObjectURL(new Blob([write(config)],{type:'application/yaml'}))
  const a=node('a');a.href=url;a.download='config.yaml';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
 }
 function update(f){const c=structuredClone(config);f(c);store(c)}
 function move(i,j){
  if(j<0||j>=config.rules.length||i===j)return
  update(c=>c.rules.splice(j,0,...c.rules.splice(i,1)))
 }
 function insert(c,line){
  const i=c.rules.findIndex(v=>/^MATCH,/.test(v))
  c.rules.splice(i<0?c.rules.length:i,0,line)
 }
 function catalog({dest,field,bar,hint}){
  const area=dialog('Добавить категорию MRS'),src=select(projects,'tachyon'),kind=select({geosite:'GeoSite',geoip:'GeoIP'},'geosite'),to=dest('DIRECT'),q=input(),list=node('div','','list')
  q.placeholder='Название или описание, например YouTube'
  const count=hint('')
  list.className='catalog-list'
  area.append(bar(field('Проект',src),field('База',kind)),field('Куда направлять совпадения',to,'Выберите направление до добавления. Правило появится перед MATCH.'),q,count,list)
  let items=[],stamp=0
  function show(){
   list.replaceChildren()
   const found=items.filter(x=>x.text.includes(q.value.trim().toLowerCase()))
   count.textContent='Доступно категорий MRS · '+found.length
   let offset=0
   function more(){
    for(const {id,url,title,v} of found.slice(offset,offset+60)){
     const name=[src.value,kind.value,id].join('-')
     const added=Object.hasOwn(config['rule-providers']||{},name)
     const b=btn('',()=>update(c=>{
      if(!/^[a-z0-9_@.!-]+$/i.test(name))throw Error('Проверьте имя категории')
      c['rule-providers']??={}
      if(Object.hasOwn(c['rule-providers'],name))throw Error('Этот источник уже добавлен')
      c['rule-providers'][name]={type:'http',behavior:kind.value==='geosite'?'domain':'ipcidr',format:'mrs',url,interval:21600,path:'./ruleset/'+name+'.mrs'}
      insert(c,'RULE-SET,'+name+','+to.value)
     }),'catalog-item')
     b.disabled=added
     b.append(node('strong',id),node('span',added?'Добавлено':'＋ '+Number(v.count||0).toLocaleString('ru-RU')),hint(title))
     const row=node('div','','catalog-row'),link=node('a','Состав ↗')
     link.href=viewer+'#'+(src.value==='tachyon'?'':src.value+':')+kind.value+':'+encodeURIComponent(id)
     link.target='_blank';link.rel='noopener noreferrer'
     row.append(b,link);list.append(row)
    }
    offset+=60
    if(offset<found.length){const next=btn('Показать ещё',()=>{next.remove();more()});list.append(next)}
   }
   more();list.scrollTop=0
   if(!found.length)list.textContent='Попробуйте другое название или базу.'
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
     const title=categoryHelp(id,kind.value,projects[src.value],v)
     return path&&new URL(path,root).protocol==='https:'?[{id,v,title,url:new URL(path,root).href,text:(id+' '+title).toLowerCase()}]:[]
    })
    items.sort((a,b)=>a.id.localeCompare(b.id));show()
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
  validateRouter(config)
  if(!login(publish))return
  const area=dialog('Публикация SSClash'),id=input('openwrt'),info=node('small'),url=node('small')
  const path=()=>base+'routers/'+id.value+'/config.yaml'
  id.oninput=()=>url.textContent=path();id.oninput()
  const preview=node('pre'),summary=node('small'),ip=[],headers=[]
  const generate=()=>publicYaml(config,{include:ip.filter(x=>x[1].checked).map(x=>x[0]),headers:headers.filter(x=>x[1].checked).map(x=>x[0])})
  function refresh(){
   try{preview.textContent=generate();summary.textContent='Публичных правил · '+read(preview.textContent).rules.length+' из '+config.rules.length}
   catch(e){summary.textContent=e.message;preview.textContent=''}
  }
  function option(list,k,t){
   const el=input();el.type='checkbox';el.checked=false;el.onchange=refresh
   const l=node('label','','tick');l.append(el,t);area.append(l);list.push([k,el])
  }
  area.append(label('ID роутера',id),url,node('p','URL подписок всегда удаляются. Отметьте только то, что можно раскрыть. Остальные IP-правила ниже будут исключены из публичного файла. Локальная копия останется полной.'))
  for(const i of ipRules(config))option(ip,i,'№ '+(i+1)+' · '+config.rules[i])
  for(const k of new Set(Object.values(config['proxy-providers']||{}).flatMap(d=>Object.keys(d.header||{}))))if(allowedHeaders.includes(k.toLowerCase()))option(headers,k,'Публиковать '+k+' для всех подписок')
  area.append(node('small','Проверьте остальные поля вручную, включая DNS, заголовки, ссылки списков и вложенные правила. Файл останется в истории GitHub.'),summary,preview,info)
  refresh()
  const go=btn('Опубликовать',async()=>{
   if(!slug.test(id.value))throw Error('Нужен ID латиницей в нижнем регистре')
   const raw=generate()
   const file='web/routers/'+id.value+'/config.yaml',endpoint=api+'/contents/'+file
   go.disabled=id.disabled=true
   for(const [,el] of [...ip,...headers])el.disabled=true
   try{
    const current=await github(endpoint)
    if(!area.contains(info)||!$('modal').open)return
    if(current){
     const old=read(new TextDecoder().decode(Uint8Array.from(atob(current.content),x=>x.charCodeAt(0))))
     const changes=diff(old,read(raw))
     if(!changes.length){info.textContent='Публичная версия уже совпадает';return}
     if(!confirm('Сравнение с GitHub · '+changes.length+' изменений\n'+changes.slice(0,15).join('\n')+(changes.length>15?'\n…':'')+'\nПродолжить?'))return
    }
    if(!confirm((current?'Перезаписать':'Создать')+' публичный файл '+file+'?'))return
    const content=btoa(Array.from(new TextEncoder().encode(raw),b=>String.fromCharCode(b)).join(''))
    const saved=await github(endpoint,{method:'PUT',body:JSON.stringify({branch:'main',message:'Publish router '+id.value,sha:current?.sha,content})})
    info.textContent='Записано в GitHub. URL обновится после сборки Pages.'
    const a=node('a','Проверить сборку');a.href='https://github.com/grimepro140-byte/route-studio/actions?query=branch%3Amain';a.target='_blank'
    $('actions').replaceChildren(btn('Закрыть',close),a,copy('Копировать URL',path()))
   }finally{go.disabled=id.disabled=false;for(const [,el] of [...ip,...headers])el.disabled=false}
  },'primary')
  actions(go)
 }
 async function sources(){
  const entries=Object.entries(config['rule-providers']||{})
  const area=dialog('Проверка списков · '+entries.length),status=node('p'),list=node('div','','list')
  area.append(node('small','Запросы к спискам идут из браузера без cookies и заголовков подписок. Проверяются ответ и начало файла. Ограничения CORS могут помешать проверке.'),status,list)
  const pending=entries.map(([key,d])=>{const row=node('small',key+' · в очереди');list.append(row);return {row,key,d}})
  let finished=0,ok=0
  await Promise.all(Array.from({length:4},async()=>{
   while(pending.length&&$('modal').open&&area.contains(list)){
    const {row,key,d}=pending.shift()
    row.textContent=key+' · проверка…'
    let result
    try{result=await testSource(d)}catch{result='Некорректный URL'}
    if(result==='Доступен')ok++
    row.className=result==='Доступен'?'direct':'blockTitle'
    row.textContent=key+' · '+result
    status.textContent='Проверено '+(++finished)+' из '+entries.length+' · доступно '+ok
   }
  }))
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
  const ui=forms({config,btn,input,node,dialog,actions,select,update,insert,edit,$})
  const {provider,rule,field,bar,check,hint,tips}=ui
  const addList=()=>catalog(ui)
  const data=config[page]
  if(page==='rules'){
   header.append(btn('＋ Правило',()=>rule()),btn('＋ Список MRS',addList,'primary'))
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
    const name=input(g.name),type=select(Object.fromEntries([...new Set([g.type,'select','url-test','fallback','load-balance'])].map(t=>[t,modes[t]||t])),g.type)
    name.placeholder='Например, Видео'
    const filter=input(g.filter),exclude=input(g['exclude-filter']),test=input(g.url),interval=input(g.interval)
    const {el:all,label:include}=check('Все узлы подписок',!!g['include-all'],'Добавляет серверы автоматически. Имена можно отфильтровать ниже.')
    const selected=[...g.proxies||[]],chips=node('div','','chips')
    const pick=select(Object.fromEntries([['','＋ Добавить узел или группу'],...targets(config).filter(t=>t!==g.name).map(t=>[t,t])]),'')
    function paint(){
     chips.replaceChildren(...selected.map((x,j)=>btn(x+' ×',()=>{selected.splice(j,1);paint()})))
    }
    pick.onchange=()=>{if(pick.value&&!selected.includes(pick.value))selected.push(pick.value);pick.value='';paint()}
    paint()
    const info=node('div','','notice')
    const describeMode=()=>info.textContent=tips[type.value]||type.value
    type.onchange=describeMode;describeMode()
    filter.placeholder='Россия|Russia';exclude.placeholder='Игры|Тест'
    test.placeholder='https://www.gstatic.com/generate_204';interval.placeholder='300'
    const preset=btn('Подставить проверку Google каждые 5 минут',()=>{test.value=test.placeholder;interval.value=300})
    area.append(bar(field('Название',name),field('Выбор сервера',type)),info,field('Состав группы',pick,'Выбирайте по порядку. Нажмите ×, чтобы убрать элемент.'),chips,include)
    const uses=Object.keys(config['proxy-providers']||{}).map(id=>[id,check(id,g.use?.includes(id))])
    const choices=node('div')
    choices.append(hint('Выберите отдельные подписки для этой группы.'),...uses.map(([,x])=>x.label))
    all.onchange=()=>choices.hidden=all.checked;all.onchange()
    area.append(choices,bar(field('Оставить по имени',filter,'Например, Россия|Russia. Пусто — без фильтра.'),field('Исключить по имени',exclude,'Скрывает совпадающие серверы.')),bar(field('URL проверки',test,'Короткий запрос для оценки доступности.'),field('Интервал, секунд',interval,'300 секунд — 5 минут.')),preset)
    actions(btn('YAML группы',()=>advanced(i)),btn('Применить',()=>{
     const v={...g,name:name.value.trim(),type:type.value}
     if(!v.name||(!data[i]&&targets(config).includes(v.name))||v.name.includes(',')||data.some((x,j)=>j!==i&&x.name===v.name))throw Error('Проверьте название группы')
     if(interval.value&&(!Number.isInteger(+interval.value)||+interval.value<1))throw Error('Проверьте интервал')
     for(const [key,f] of [['filter',filter],['exclude-filter',exclude],['url',test],['interval',interval]]){
      if(f.value)v[key]=key==='interval'?Number(f.value):f.value
      else if(g[key])delete v[key]
     }
     if(all.checked!==!!g['include-all'])v['include-all']=all.checked
     if(selected.length||g.proxies)v.proxies=selected
     if(!all.checked){
      const ids=uses.filter(([,x])=>x.el.checked).map(([id])=>id)
      if(ids.length||g.use)v.use=ids
     }
     update(c=>{
      if(g.name&&v.name!==g.name){
       if(targets(c).includes(v.name)||v.name.includes('#'))throw Error('Имя уже используется или содержит #')
       for(const entry of c[page])if(entry.proxies)entry.proxies=entry.proxies.map(x=>x===g.name?v.name:x)
       c.rules=c.rules.map(line=>{const r=split(line);return r.target===g.name?[r.expr,v.name,...r.flags].join(','):line})
       for(const obj of [...Object.values(c['proxy-providers']||{}),...Object.values(c['rule-providers']||{})])if(obj.proxy===g.name)obj.proxy=v.name
       const replace=x=>typeof x==='string'&&x.endsWith('#'+g.name)?x.slice(0,-g.name.length)+v.name:Array.isArray(x)?x.map(replace):x
       if(c.dns)for(const k of Object.keys(c.dns))c.dns[k]=replace(c.dns[k])
      }
      c[page][i]=v
      if(issues(c).some(x=>x.startsWith('Цикл групп')))throw Error('Группа ссылается сама на себя через другую группу')
     })
    },'primary'))
   }
   header.append(btn('＋ Группа',()=>group(data.length)))
   data.forEach((g,i)=>{
    const b=btn(g.name+' · '+(modes[g.type]||g.type),()=>group(i),'router-card')
    b.append(node('small',[...g.proxies||[],g['include-all']?'Все узлы':'',g.filter,g['exclude-filter']?'Кроме '+g['exclude-filter']:''].filter(Boolean).join(' · ')))
    center.append(b)
   })
  }else{
   const obj=page?data||{}:Object.fromEntries(Object.entries(config).filter(([k])=>!Object.hasOwn(fields,k)))
   const guided=['','dns','sniffer'].includes(page)
   const setup=k=>settings({config,page,obj,fields,ui,node,btn,input,select,dialog,actions,update},k)
   if(guided)header.append(btn('Настроить раздел',()=>setup(),'primary'))
   else header.append(btn('Редактировать раздел',()=>edit(fields[page],obj,(c,v)=>{
    if(page)c[page]=v
    else{for(const k of Object.keys(obj))delete c[k];for(const k of Object.keys(v))if(Object.hasOwn(fields,k))throw Error('Используйте раздел '+k);Object.assign(c,v)}
   })))
   if(page==='rule-providers')center.append(btn('＋ Категория MRS',addList))
   if(page.endsWith('providers')){
    const sub=page==='proxy-providers'
    center.append(btn(sub?'＋ Подписка':'＋ Свой источник',()=>provider(page)))
    if(sub)center.append(node('p','Откройте карточку, чтобы задать своё название и вставить ссылку от провайдера или из 3x-ui.'))
   }
   for(const [k,v] of Object.entries(obj)){
    const [title,hint,value]=guided?settingText(page,k,v):describe(page,k,v)
    const b=btn(title,()=>{
     if(guided)return setup(k)
     if(page.endsWith('providers'))return provider(page,k)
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
    if(guided)b.append(node('span','Настроить ›','manage'))
    if(value)b.append(node('small',display(k,v)||value,'setting-value'))
    if(page.endsWith('providers'))b.append(node('span','Изменить ›','manage'))
    if(page==='proxy-providers')b.append(node('small',v.url?'Ссылка добавлена':'Ссылка не указана · нажмите для настройки','setting-value'))
    b.append(node('small',hint),node('code',k))
    center.append(b)
   }
  }
  center.scrollTop=scroll
  right.replaceChildren(node('h3','Конфигурация'),btn('Импорт YAML',()=>rawEdit('','Импорт SSClash')),btn('Редактор YAML',()=>rawEdit(write(config))),btn('Скачать config.yaml',download,'primary'),btn('Опубликовать на GitHub',publish))
  right.append(btn('Проверить источники',sources))
  if(undo.length)right.append(btn('Отменить изменение',()=>{const prev=undo.pop();store(prev,false,true)}))
  right.append(btn('Вернуть шаблон',()=>{if(confirm('Сбросить локальные настройки роутера?'))store(read(template),true)}),node('h3','Проверка структуры'))
  const notes=issues(config)
  if(config.rules.some(v=>/^IP-CIDR,192\.0\.2\.[345]\/32,/.test(v)))notes.push('Замените примеры 192.0.2.3–5 своими IP или импортируйте исходный YAML.')
  for(const msg of notes)right.append(node('p',msg,'blockTitle'))
  if(errors(config).length)right.querySelectorAll('button').forEach(b=>{if(/^(Скачать|Опубликовать)/.test(b.textContent))b.disabled=true})
  if(errors(config).length)right.append(node('p','Скачивание и публикация заблокированы до исправления ошибок.','blockTitle'))
  if(!notes.length)right.append(node('p','Ошибок структуры не найдено','direct'))
  right.append(node('small','Черновик хранится в браузере. Перед запуском проверьте config.yaml в Mihomo на роутере.'))
 }
}
