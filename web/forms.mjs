import {split,targets} from './router-core.mjs'
import {describe,explain} from './router-help.mjs'
export const modes={select:'Ручной выбор','url-test':'Минимальная задержка',fallback:'Резервный сервер','load-balance':'Распределение нагрузки'}
const tips={select:'Вы сами выбираете узел в панели роутера. Удобно для смены страны.', 'url-test':'Роутер периодически измеряет задержку и выбирает быстрый доступный узел.',fallback:'Используется первый доступный сервер. Расположите резервные ниже основного.', 'load-balance':'Новые соединения распределяются между доступными узлами. Внешний IP может меняться.'}
const routes={DIRECT:'Напрямую',REJECT:'Заблокировать','REJECT-DROP':'Отбросить без ответа',PASS:'Продолжить проверку'}
const routeName=k=>Object.hasOwn(routes,k)?routes[k]+' · '+k:k
const opts=a=>Object.fromEntries(a.map(k=>[k,routeName(k)]))
const types={
 'RULE-SET':['Готовая категория','Выберите список из раздела «Источники правил».'],
 'DOMAIN-SUFFIX':['Домен с поддоменами','Действует на сайт и все его поддомены.','example.org'],
 DOMAIN:['Точный домен','Только указанное имя, без других поддоменов.','mail.example.org'],
 'DOMAIN-KEYWORD':['Слово в домене','Совпадение в любой части имени сайта.','youtube'],
 'IP-CIDR':['Адрес или сеть IPv4','Для одного адреса автоматически добавим /32.','192.168.1.0/24'],
 'IP-CIDR6':['Адрес или сеть IPv6','Для одного адреса автоматически добавим /128.','2001:db8::/32'],
 GEOIP:['Страна по IP','Используется база GeoIP на роутере.','RU'],
 GEOSITE:['Категория GeoSite','Укажите категорию из базы роутера. Для списков MRS выберите «Готовая категория».','youtube'],
 'DST-PORT':['Порт назначения','Номер порта службы или диапазон.','443'],
 NETWORK:['Протокол','Применять только к TCP или UDP.'],
 MATCH:['Весь оставшийся трафик','Последнее правило. Следующие строки не сработают.'],
 raw:['Своё условие Mihomo','Для сложных условий. Направление задайте отдельно.','DOMAIN-REGEX,^test']
}
function valid(name,old,existing){
 if(!name||/[,\r\n#]/.test(name)||['__proto__','constructor','prototype'].includes(name)||name!==old&&existing.includes(name))throw Error('Введите уникальное имя без запятых и #')
}
export function providerChange(c,page,old,name,v){
 const db=c[page]??={}
 if(name)valid(name,old,Object.keys(db))
 if(old&&old!==name){
  if(page==='proxy-providers'){
   for(const g of c['proxy-groups'])if(g.use?.includes(old)){
    if(!name)throw Error('Сначала отключите подписку в группе «'+g.name+'».')
    g.use=g.use.map(x=>x===old?name:x)
   }
  }else{
   const move=line=>{
    const a=line.split(',')
    if(a[0].trim()==='RULE-SET'&&a[1]?.trim()===old){if(!name)return [];a[1]=name;return [a.join(',')]}
    if(line.includes('RULE-SET,'+old+')')||line.includes('RULE-SET,'+old+','))throw Error('Сначала измените составное условие '+line)
    return [line]
   }
   c.rules=c.rules.flatMap(move)
   for(const lines of Object.values(c['sub-rules']||{}))lines.splice(0,lines.length,...lines.flatMap(move))
   const policy=c.dns?.['nameserver-policy']
   for(const k of Object.keys(policy||{}))if(k.startsWith('rule-set:')&&k.slice(9).split(',').includes(old)){
    if(!name)throw Error('Список участвует в DNS. Сначала измените исключение '+k)
    const next='rule-set:'+k.slice(9).split(',').map(x=>x===old?name:x).join(',')
    if(Object.hasOwn(policy,next))throw Error('Конфликт имён DNS')
    policy[next]=policy[k];delete policy[k]
   }
  }
  delete db[old]
 }
 if(name)db[name]=v
}
export function forms({config,btn,input,node,dialog,actions,select,update,insert,edit,$}){
 const hint=t=>node('small',t)
 function field(t,el,h){
  const box=node('label','','field');box.append(node('strong',t),el)
  if(h)box.append(hint(h))
  return box
 }
 function check(t,value,h){
  const el=input();el.type='checkbox';el.checked=value
  const label=node('label','','tick');label.append(el,t);if(h)label.append(hint(h))
  return {el,label}
 }
 function bar(...els){const d=node('div','','pair');d.append(...els);return d}
 const dest=v=>select(opts([...new Set([...targets(config),v])]),v)
 function provider(page,id){
  const sub=page==='proxy-providers',d=config[page]?.[id]||{type:'http',interval:sub?3600:21600,format:'mrs',behavior:'domain'}
  const area=dialog((id?'Изменить ':'Добавить ')+(sub?'подписку':'источник правил'))
  const name=input(id),url=input(d.url),interval=input(d.interval),fmt=select({mrs:'MRS · двоичный',text:'Текст · TXT или LST',yaml:'Список YAML'},d.format||'yaml'),behavior=select({domain:'Домены',ipcidr:'IP-сети',classical:'Разные условия'},d.behavior)
  name.placeholder=sub?'Домашний VPN':'Игровые серверы'
  area.append(field('Название',name,sub?'Например, «Домашний VPN». Это имя будет видно при выборе подписок в группах.':'Имя используется в правилах маршрутизации. При переименовании ссылки обновятся.'))
  if(d.type==='http'){
   url.type=sub?'password':'url';url.autocomplete='off';url.placeholder=sub?'https://vpn.example.org/sub/…':'https://example.org/rules.mrs'
   area.append(field(sub?'Ссылка на подписку':'Прямая ссылка на файл',url,sub?'Скопируйте ссылку подписки клиента в 3x-ui. Нужен формат для Clash или Mihomo. URL сохраняется в браузере и скачанном файле. При публикации он удаляется.':'Публичный адрес списка. Роутер загрузит его при обновлении.'))
   if(sub)area.append(btn('Показать или скрыть ссылку',()=>url.type=url.type==='password'?'text':'password'))
   interval.type='number';interval.min=1
   const presets=node('div','','chips')
   for(const [t,n] of [['10 минут',600],['1 час',3600],['6 часов',21600],['Сутки',86400]])presets.append(btn(t,()=>interval.value=n))
   area.append(field('Период обновления в секундах',interval),presets)
  }
  if(!sub)area.append(bar(field('Формат файла',fmt),field('Что в списке',behavior)),hint('MRS хранит либо домены, либо сети. Для смешанных условий используйте YAML или текст.'))
  actions()
  if(id){
   const count=config.rules.filter(x=>split(x).expr==='RULE-SET,'+id).length
   $('actions').append(btn('Удалить',()=>{
    if(confirm('Удалить «'+id+'» из черновика? '+(sub?'Группы с автоматическим включением потеряют эти серверы.':'Связанных правил для удаления — '+count+'.')))update(c=>providerChange(c,page,id,null))
   },'blockTitle'),btn('YAML',()=>edit(id,d,(c,x)=>c[page][id]=x)))
  }
  $('actions').append(btn('Сохранить',()=>update(c=>{
   const v={...d}
   if(sub&&!id){delete v.format;delete v.behavior}
   if(d.type==='http'){
    if(url.value&&!/^https?:\/\/[^\s]+$/.test(url.value)||!sub&&!url.value)throw Error('Проверьте ссылку')
    if(interval.value&&(!Number.isInteger(+interval.value)||+interval.value<1))throw Error('Проверьте интервал')
    v.url=url.value
    if(interval.value)v.interval=+interval.value
    if(!id)v.path='./'+(sub?'proxy_providers':'ruleset')+'/'+crypto.randomUUID()+'.'+(sub?'yaml':fmt.value)
   }
   if(!sub){
    if(fmt.value==='mrs'&&behavior.value==='classical')throw Error('Выберите домены или сети для MRS')
    if(d.format||fmt.value!=='yaml')v.format=fmt.value
    if(behavior.value)v.behavior=behavior.value
   }
   providerChange(c,page,id,name.value.trim(),v)
  }),'primary'))
 }
 function rule(i){
  const area=dialog(i==null?'Новое правило':'Правило № '+(i+1))
  const r=split(config.rules[i]||'DOMAIN-SUFFIX,example.org,DIRECT'),[kind,...rest]=r.expr.split(',')
  const initial=Object.hasOwn(types,kind)&&rest.length<=1?kind:'raw'
  const type=select(Object.fromEntries(Object.entries(types).map(([k,v])=>[k,v[0]])),initial),to=dest(r.target),slot=node('div'),preview=node('div','','notice')
  const nr=check('Без дополнительного DNS-запроса',r.flags.includes('no-resolve'),'Если IP неизвестен, роутер не будет выяснять его специально для этого правила.')
  const src=check('Проверять адрес отправителя',r.flags.includes('src'),'Для списка IP проверяется устройство, с которого пришёл запрос.')
  let val
  const flags=()=>type.value==='raw'?r.flags:r.flags.filter(x=>x==='no-resolve'?nr.el.checked:src.el.checked).concat(nr.el.checked&&!r.flags.includes('no-resolve')?['no-resolve']:[],src.el.checked&&!r.flags.includes('src')?['src']:[])
  function expression(){
   const k=type.value,v=val.value.trim()
   return k==='MATCH'?k:k==='raw'?v:k+','+v+(v&&!v.includes('/')?(k==='IP-CIDR'?'/32':k==='IP-CIDR6'?'/128':''):'')
  }
  function show(){preview.textContent=explain({expr:expression(),target:to.value,flags:flags()}).filter(Boolean).join(' · ')}
  function refresh(){
   const k=type.value,start=k===initial?(k==='raw'?r.expr:rest.join(',')):''
   val=input(start);val.placeholder=types[k][2]||''
   if(k==='RULE-SET'){
    const entries=Object.keys(config['rule-providers']||{}).map(x=>[x,describe('rule-providers',x,config['rule-providers'][x])[0]+' · '+x])
    val=select(Object.fromEntries([['','Выберите список'],...entries]),start)
   }
   if(k==='NETWORK')val=select({tcp:'TCP',udp:'UDP'},start||'tcp')
   slot.replaceChildren(hint(types[k][1]))
   if(k!=='MATCH')slot.append(field(k==='RULE-SET'?'Источник правил':types[k][0],val))
   for(const [x,visible] of [[nr,['RULE-SET','IP-CIDR','IP-CIDR6','GEOIP'].includes(k)],[src,k==='RULE-SET']]){
    x.label.hidden=!visible;x.el.checked=visible&&k===initial&&r.flags.includes(x===nr?'no-resolve':'src')
   }
   val.oninput=show;show()
  }
  area.append(field('Что проверять',type),slot,field('Куда отправить трафик',to,'Именованные группы используют серверы из раздела «Группы».'),nr.label,src.label,preview)
  type.onchange=refresh;to.onchange=nr.el.onchange=src.el.onchange=show;refresh()
  actions()
  if(i!=null)$('actions').append(btn('Удалить',()=>{if(confirm('Удалить правило № '+(i+1)+'?'))update(c=>c.rules.splice(i,1))},'blockTitle'))
  $('actions').append(btn('Сохранить',()=>{
   if(type.value!=='MATCH'&&(!val.value.trim()||type.value!=='raw'&&val.value.includes(',')))throw Error('Проверьте условие')
   const line=[expression(),to.value,...flags()].join(',')
   update(c=>{if(i!=null)c.rules[i]=line;else insert(c,line)})
  },'primary'))
 }
 return {provider,rule,dest,field,bar,check,hint,tips}
}
export function categoryHelp(id,kind,project,v){
 if(v.title||v.description)return v.title||v.description
 const aliases={ads:'реклама',games:'игровые сервисы',ai:'сервисы искусственного интеллекта',voip:'интернет-телефония',private:'локальные и частные ресурсы',push:'доставка уведомлений','geoblock-ru':'сервисы с региональными ограничениями для России',social:'социальные сети',video:'видеосервисы',music:'музыкальные сервисы',news:'новости',finance:'финансовые сервисы',education:'образовательные ресурсы',entertainment:'развлекательные сервисы',shopping:'интернет-магазины',dev:'инструменты разработчика',anthropic:'Anthropic и Claude',openai:'OpenAI и ChatGPT',jetbrains:'инструменты разработчика JetBrains',netflix:'видеосервис Netflix',discord:'чаты и голосовая связь Discord',spotify:'музыкальный сервис Spotify',cloudflare:'инфраструктура Cloudflare',tiktok:'видеосервис TikTok',vercel:'платформа размещения сайтов Vercel'}
 const key=id.toLowerCase().replace(/^category-/,'').replace(/-!?cn$/,'')
 const known=describe('rule-providers',id,{})[0]
 let name=Object.hasOwn(aliases,key)?aliases[key]:known.startsWith('Список ')?id.replaceAll('-',' ').replaceAll('_',' '):known
 if(kind==='geoip'&&/^[a-z]{2}$/i.test(id))try{name=new Intl.DisplayNames(['ru'],{type:'region'}).of(id.toUpperCase())}catch{}
 if(Object.hasOwn(aliases,key)&&key!==id)name+=id.endsWith('-!cn')?' вне Китая':id.endsWith('-cn')?' в Китае':''
 return (kind==='geosite'?'Список доменов':'Список IP-сетей')+' · '+name+' · '+project
}
