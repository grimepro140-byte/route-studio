import {describe} from './router-help.mjs'
const options={
 mode:{rule:'По правилам',global:'Через одну группу GLOBAL',direct:'Все соединения напрямую'},
 'log-level':{silent:'Не вести журнал',error:'Только ошибки',warning:'Ошибки и предупреждения',info:'Обычные события',debug:'Подробная диагностика'},
 'enhanced-mode':{'redir-host':'Реальные IP · Redir-Host','fake-ip':'Виртуальные IP · Fake-IP'},
 'fake-ip-filter-mode':{blacklist:'Исключить перечисленные домены',whitelist:'Только перечисленные домены',rule:'По правилам'}
}
const extras={
 'fake-ip-filter':['Исключения Fake-IP','В стандартном режиме эти домены получают реальные адреса.'],
 'fake-ip-range':['Диапазон Fake-IP','Подсеть для виртуальных адресов. Убедитесь, что она не пересекается с домашней сетью.'],
 'fake-ip-filter-mode':['Обработка списка Fake-IP','Определяет, для каких сайтов выдавать виртуальные IP.'],
 fallback:['Резервные DNS','Дополнительные серверы. Выбор ответа зависит от фильтра fallback-filter.'],
 'respect-rules':['Маршрутизация DNS','Учитывать правила маршрутизации для DNS. Настройте DNS серверов прокси.']
}
const defaults={
 '':{mode:'rule','tproxy-port':7894,ipv6:false,'log-level':'info','allow-lan':false,'unified-delay':true,'tcp-concurrent':true,'external-controller':'127.0.0.1:9090','routing-mark':2},
 dns:{enable:true,listen:'127.0.0.1:7874',ipv6:false,'enhanced-mode':'redir-host','default-nameserver':[],nameserver:[],'nameserver-policy':{},'proxy-server-nameserver':[],'direct-nameserver':[],'direct-nameserver-follow-policy':true,'fake-ip-range':'198.18.0.1/16','fake-ip-filter':[],fallback:[],'respect-rules':false},
 sniffer:{enable:true,sniff:{HTTP:{ports:[80]},TLS:{ports:[443]},QUIC:{ports:[443]}},'skip-domain':[],'force-domain':[],'override-destination':false,'parse-pure-ip':true,'force-dns-mapping':true}
}
const servers={'Яндекс':'https://77.88.8.8/dns-query',Google:'https://8.8.8.8/dns-query',Cloudflare:'https://1.1.1.1/dns-query',Quad9:'https://9.9.9.9/dns-query'}
const protocols={HTTP:['Обычные сайты','80, 8080-8880'],TLS:['Защищённые соединения HTTPS','443, 8443'],QUIC:['HTTP/3 поверх UDP','443, 8443']}
export function text(page,k,v){
 if(!Object.hasOwn(extras,k))return describe(page,k,v)
 return [...extras[k],Array.isArray(v)?v.join(' · '):typeof v==='boolean'?(v?'Включено':'Выключено'):String(v)]
}
export function display(k,v){return options[k]?.[v]||null}
export function settings({config,page,obj,fields,ui,node,btn,input,select,dialog,actions,update},only){
 const {field,bar,check,hint}=ui
 const area=dialog(only?text(page,only,obj[only])[0]:fields[page]+' · настройки')
 const queue=new Map(),add=node('div')

 const block=()=>node('div','','setting-box')
 function number(el,min,max){
  const n=Number(el.value)
  if(!el.value.trim()||!Number.isInteger(n)||n<min||n>max)throw Error('Введите целое число от '+min+' до '+max)
  return n
 }
 function rows(parent,values,make,caption){
  const list=node('div'),items=[]
  function append(v){
   const row=block(),get=make(row,v),entry={get}
   const del=btn('Убрать',()=>{items.splice(items.indexOf(entry),1);row.remove()},'remove-row')
   row.append(del);items.push(entry);list.append(row)
  }
  values.forEach(append)
  parent.append(list,btn('＋ '+caption,()=>append(undefined),'add-row'))
  return ()=>items.map(x=>x.get())
 }
 function dnsList(box,values,key){
  const allow=key!=='default-nameserver'
  const groups=['DIRECT',...config['proxy-groups'].map(g=>g.name)]
  const get=rows(box,values,(row,v='')=>{
   const tail=v.slice(v.indexOf('#')+1)
   const linked=allow&&v.includes('#')&&groups.includes(tail)
   const addr=input(linked?v.slice(0,v.indexOf('#')):v)
   addr.placeholder='IP или https://…/dns-query'
   const preset=select({'':'Свой адрес',...Object.fromEntries(Object.entries(servers).map(([n,url])=>[url,n+' · DoH']))},Object.values(servers).includes(addr.value)?addr.value:'')
   const via=select(Object.fromEntries([['','По умолчанию'],...groups.map(g=>[g,g==='DIRECT'?'Напрямую':g])]),linked?tail:'')
   preset.onchange=()=>{if(preset.value)addr.value=preset.value;else addr.focus()}
   addr.oninput=()=>preset.value=Object.values(servers).includes(addr.value)?addr.value:''
   const provider=field('DNS-сервис',preset)
   row.append(allow?bar(provider,field('Через что подключаться',via)):provider,field('Адрес сервера',addr))
   return ()=>{
    const a=addr.value.trim()
    if(!a||via.value&&a.includes('#'))throw Error('Укажите адрес DNS и только один маршрут')
    return a+(via.value?'#'+via.value:'')
   }
  },'DNS-сервер')
  return ()=>{const a=get();if(key==='nameserver'&&!a.length)throw Error('Добавьте основной DNS-сервер');return a}
 }
 function policy(box,v){
  const get=rows(box,Object.entries(v),(row,[key='',value=[]]=[])=>{
   const mode=key.startsWith('rule-set:')?'list':key.startsWith('+.')||!key?'suffix':'exact'
   const kind=select({suffix:'Домен и поддомены',exact:'Имя или шаблон',list:'Список правил'},mode)
   const domain=input(mode==='suffix'?key.slice(2):key);domain.placeholder='example.org'
   const id=key.slice(9)
   const ids=Object.keys(config['rule-providers']||{}).filter(x=>config['rule-providers'][x].behavior!=='ipcidr')
   if(mode==='list'&&!ids.includes(id))ids.push(id)
   const source=select(Object.fromEntries([['','Выберите список'],...ids.map(x=>[x,x])]),mode==='list'?id:'')
   const slot=node('div')
   kind.onchange=()=>slot.replaceChildren(kind.value==='list'?source:domain)
   kind.onchange()
   row.append(bar(field('Условие',kind),field('Для каких сайтов',slot)))
   const dns=dnsList(row,Array.isArray(value)?value:[value],'policy')
   return ()=>{
    const k=kind.value==='list'?source.value:domain.value.trim()
    const a=dns()
    if(!k||!a.length)throw Error('Для исключения нужны домен или список и хотя бы один DNS')
    return [(kind.value==='list'?'rule-set:':kind.value==='suffix'?'+.':'')+k,typeof value==='string'&&a.length===1?a[0]:a]
   }
  },'Исключение DNS')
  return ()=>{const pairs=get(),map=Object.fromEntries(pairs);if(Object.keys(map).length!==pairs.length)throw Error('Одинаковые условия DNS. Объедините серверы в одном исключении.');return map}
 }
 function sniff(box,v){
  const getters=[]
  for(const [proto,[title,sample]] of Object.entries(protocols)){
   const orig=v[proto],sub=block(),toggle=check(proto+' · '+title,!!orig)
   const ports=input(orig?.ports?.join(', ')??(orig?'':sample))
   ports.placeholder=sample
   const behavior=select({'':'Как в общих настройках',true:'Заменять адрес',false:'Сохранить исходный адрес'},String(orig?.['override-destination']??''))
   const inner=node('div')
   inner.append(field('Порты и диапазоны',ports,'Например, '+sample),field('Адрес назначения',behavior,'Можно подключаться по распознанному имени или оставить исходный адрес.'))
   toggle.el.onchange=()=>inner.hidden=!toggle.el.checked
   toggle.el.onchange();sub.append(toggle.label,inner);box.append(sub)
   getters.push(out=>{
    if(!toggle.el.checked){delete out[proto];return}
    const d={...orig}
    if(ports.value!==(orig?.ports?.join(', ')??'')){
     d.ports=ports.value.split(',').map(s=>{
      const t=s.trim(),[a,b=a]=t.split('-').map(Number)
      if(!/^\d+(-\d+)?$/.test(t)||a<1||b<a||b>65535)throw Error(proto+' · проверьте порты (1–65535)')
      return t.includes('-')?t:a
     })
    }
    if(behavior.value)d['override-destination']=behavior.value==='true'
    else delete d['override-destination']
    out[proto]=d
   })
  }
  return ()=>{const out={...v};getters.forEach(fn=>fn(out));if(!Object.keys(out).length)throw Error('Оставьте протокол или выключите распознавание целиком');return out}
 }
 function editor(box,k,v){
  if(typeof v==='boolean'){
   const t=check('Включить',v)
   t.el.onchange=()=>t.label.lastChild.textContent=t.el.checked?' Включено':' Выключено'
   t.el.onchange();box.append(t.label);return ()=>t.el.checked
  }
  if(options[k]){
   const sel=select({...options[k],...(!Object.hasOwn(options[k],v)?{[v]:v}:{})},v)
   box.append(sel)
   if(k==='mode'){
    const info=hint('')
    sel.onchange=()=>info.textContent=({rule:'Сохраняется порядок правил из раздела «Маршрутизация».',global:'Весь трафик идёт через выбранный выход GLOBAL. Отдельные правила не применяются.',direct:'Весь трафик пойдёт напрямую. Маршрутизация и блокировки из правил не применяются.'})[sel.value]||''
    sel.onchange();box.append(info)
   }
   if(k==='enhanced-mode'){
    const info=hint('')
    sel.onchange=()=>info.textContent=sel.value==='fake-ip'?'Если локальные сервисы перестанут открываться, добавьте их в исключения Fake-IP.':'Устройство получает реальный IP по результату DNS-запроса.'
    sel.onchange();box.append(info)
   }
   return ()=>sel.value
  }
  if(k==='sniff')return sniff(box,v)
  if(k==='nameserver-policy')return policy(box,v)
  if(page==='dns'&&Array.isArray(v)&&(/nameserver$/.test(k)||k==='fallback'))return dnsList(box,v,k)
  if(k==='listen'||k==='external-controller'){
   if(!v.includes(':')||!/^.*:\d+$/.test(v)){const x=input(v);box.append(x);return ()=>x.value}
   const i=v.lastIndexOf(':'),host=input(v.slice(0,i)),port=input(v.slice(i+1))
   port.type='number'
   const chips=node('div','','chips')
   chips.append(btn('Только роутер',()=>host.value='127.0.0.1'),btn('Все интерфейсы',()=>host.value='0.0.0.0'))
   box.append(bar(field('IP для доступа',host),field('Порт',port)),chips,hint('Для доступа только с роутера выберите 127.0.0.1. На всех интерфейсах ограничьте доступ извне.'))
   return ()=>{return host.value.trim()+':'+number(port,1,65535)}
  }
  if(Array.isArray(v)&&v.every(x=>typeof x==='string')){
   box.append(hint('Введите имя сайта или выберите охват всех его поддоменов.'))
   return rows(box,v,(row,x='')=>{
    const suffix=x.startsWith('+.'),name=input(suffix?x.slice(2):x)
    const type=select({suffix:'С поддоменами',exact:'Точное имя или шаблон'},suffix||!x?'suffix':'exact')
    name.placeholder='example.org'
    row.append(bar(type,name))
    return ()=>{if(!name.value.trim())throw Error('Введите домен или уберите пустую строку');return (type.value==='suffix'?'+.':'')+name.value.trim()}
   },'Домен')
  }
  if(typeof v==='number'){
   const n=input(v);n.type='number';box.append(n)
   return ()=>k.endsWith('port')?number(n,1,65535):number(n,0,4294967295)
  }
  if(typeof v==='string'){
   const x=input(v);if(k==='secret')x.type='password';box.append(x);return ()=>x.value
  }
  box.append(hint('Сложный параметр импортированного профиля сохранится без изменений. Для правки доступен общий редактор YAML.'))
  return ()=>v
 }
 function addSetting(k,v,missing=false){
  const [title,desc]=text(page,k,v)
  const box=node('div','','setting-panel')
  box.dataset.key=k
  box.append(node('strong',title),hint(desc))
  const get=editor(box,k,v)
  queue.set(k,get)
  if(missing)box.append(btn('Не добавлять',()=>{queue.delete(k);box.remove();choices()},'remove-row'))
  if(only)area.append(box)
  else area.insertBefore(box,add)
  return box
 }
 function choices(){
  const keys=Object.keys(defaults[page]).filter(k=>!queue.has(k))
  add.replaceChildren()
  if(keys.length){
   const pick=select(Object.fromEntries([['','＋ Добавить настройку'],...keys.map(k=>[k,text(page,k,defaults[page][k])[0]])]),'')
   pick.onchange=()=>{if(pick.value){const b=addSetting(pick.value,defaults[page][pick.value],true);choices();b.scrollIntoView({block:'center'})}}
   add.append(pick)
  }
 }
 if(only)addSetting(only,obj[only])
 else{
  area.append(add)
  for(const [k,v] of Object.entries(obj))addSetting(k,v)
  choices()
 }
 actions(btn('Применить',()=>update(c=>{
  const out=page?(c[page]??={}):c
  for(const [k,get] of queue)out[k]=get()
 }),'primary'))
}
