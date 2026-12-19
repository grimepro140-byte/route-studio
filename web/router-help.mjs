export const intro={
 sniffer:'Если роутер видит только IP, Mihomo может узнать домен из начала соединения и применить правила для сайтов. Содержимое HTTPS при этом не расшифровывается.',
 dns:'DNS переводит имена сайтов в IP-адреса. Здесь выбираются серверы для обычных запросов, прямых соединений и прокси.',
 profile:'Что роутер запомнит после перезапуска Mihomo.',
 '':'Как роутер принимает и обрабатывает трафик. Перед сменой портов проверьте настройки OpenWrt.',
 'proxy-groups':'Группа определяет, какой сервер или маршрут использовать. Нажмите на группу, чтобы увидеть её состав и способ выбора.',
 'rule-providers':'Это списки доменов и сетей. Чтобы применить список, укажите его в маршрутизации и выберите направление.',
 'proxy-providers':'Подписка даёт роутеру список доступных серверов. Фильтры групп выбирают из них подходящие.'
}
const hints={
 enable:['Распознавание доменов','Помогает применить правила по имени сайта, даже когда соединение началось с IP-адреса.'],
 sniff:['Протоколы и порты','HTTP сообщает имя сайта в заголовке Host. Для TLS и QUIC используется имя сервера из начала соединения, если оно доступно.'],
 'skip-domain':['Исключения','Для этих имён распознавание пропускается. Запись с +. охватывает сам домен и его поддомены.'],
 'force-domain':['Принудительное распознавание','Проверять имя даже для уже известного домена.'],
 'override-destination':['Замена адреса назначения','Подключаться по распознанному имени вместо исходного адреса.'],
 'parse-pure-ip':['Соединения по IP','Пытаться определить домен, когда известен только IP.'],
 'force-dns-mapping':['Повторное определение домена','Проверять имя, даже если его уже определил DNS.'],
 'store-selected':['Запоминать выбор сервера','Восстанавливать выбранные узлы групп после перезапуска.'],
 'store-fake-ip':['Запоминать виртуальные адреса','Сохранять соответствия Fake-IP и доменов.'],
 mode:['Режим работы','В режиме rule трафик распределяется по правилам маршрутизации.'],
 'tproxy-port':['Порт прозрачного прокси','Сюда OpenWrt перенаправляет перехваченные соединения.'],
 ipv6:['Поддержка IPv6','Разрешает использование адресов IPv6.'],
 'log-level':['Подробность журнала','info показывает обычные события, debug добавляет детали для диагностики.'],
 'allow-lan':['Доступ из локальной сети','Разрешает другим устройствам подключаться к портам прокси.'],
 'unified-delay':['Сравнение задержки','Использовать единый способ измерения задержки узлов.'],
 'tcp-concurrent':['Параллельное подключение','Пробовать несколько IP сайта одновременно и использовать первое успешное TCP-соединение.'],
 'external-controller':['Адрес управления','Через этот адрес панель управляет Mihomo. 127.0.0.1 доступен только на самом роутере.'],
 'routing-mark':['Метка трафика','Помогает OpenWrt отличать исходящие соединения Mihomo от остального трафика.'],
 listen:['Адрес и порт DNS','Здесь роутер принимает DNS-запросы.'],
 'enhanced-mode':['Способ ответа DNS','redir-host возвращает реальные IP, fake-ip выдаёт виртуальные адреса.'],
 'default-nameserver':['Начальные DNS-серверы','Определяют IP самих DNS-серверов, указанных по имени.'],
 'nameserver-policy':['Исключения для DNS','Для отдельных доменов и списков можно выбрать свой DNS-сервер.'],
 'proxy-server-nameserver':['DNS для серверов прокси','Определяет IP узлов из подписки.'],
 'direct-nameserver':['DNS для прямого доступа','Используется для соединений без прокси.'],
 'direct-nameserver-follow-policy':['Учитывать исключения','Применять правила выбора DNS для прямого доступа.'],
 nameserver:['Основные DNS-серверы','Используются для обычных запросов. Суффикс #PROXY направляет запрос через группу PROXY.']
}
const lists={'private-domains':'Локальные домены','private-ips':'Частные IP-сети','category-ip-geo-detect':'Сервисы проверки IP и региона','win-spy':'Телеметрия Windows',block_win_spy:'Телеметрия Windows',block_ads_hagezi_ultimate:'Реклама и трекеры HaGeZi Ultimate',block_android_ads_block:'Реклама в Android',block_xiaomi_smarttv_ads:'Реклама на телевизорах Xiaomi',block_gambling_block:'Азартные игры',block_phishing_malware_block:'Фишинг и вредоносные сайты',block_telemetry_mobile_block:'Мобильная телеметрия',block_et_spamhaus_block:'Опасные сети Spamhaus',block_hagezi_tif_ip_block:'Опасные IP HaGeZi',block_botnet_attackers_ip_block:'Ботнеты и атакующие IP','torrent-domains':'Торрент-сайты','google-play':'Google Play','twitch-ads':'Реклама Twitch',youtube:'YouTube',telegram:'Telegram',github:'GitHub','roblox-domain':'Домены Roblox','roblox-ip':'IP-адреса Roblox',epicgames:'Epic Games',origin:'Origin',riot:'Riot Games',escapefromtarkov:'Escape from Tarkov',steam:'Steam',faceit:'FACEIT',twitch:'Twitch',microsoft:'Microsoft',apple:'Apple',pinterest:'Pinterest','category-ru':'Российские сайты',whitelist:'Белый список','direct-ips':'IP для прямого доступа'}
const get=(o,k)=>Object.hasOwn(o,k)?o[k]:null
export function describe(page,k,v){
 if(page.endsWith('providers')){
  const name=page==='proxy-providers'?'Подписка '+k:get(lists,k)||'Список '+k
  return [name,[v.format?.toUpperCase(),get({domain:'домены',ipcidr:'IP-сети',classical:'правила Mihomo'},v.behavior),v.interval?'Обновление каждые '+(v.interval%3600?v.interval/60+' мин':v.interval/3600+' ч'):''].filter(Boolean).join(' · ')]
 }
 const [name,hint]=page==='dns'&&k==='enable'?['DNS роутера','Обрабатывать DNS-запросы средствами Mihomo.']:get(hints,k)||[k,'Дополнительный параметр Mihomo.']
 let value=typeof v==='boolean'?(v?'Включено':'Выключено'):typeof v==='object'?Object.keys(v||{}).join(' · '):String(v)
 if(Array.isArray(v))value=v.join(' · ')
 if(k==='sniff')value=Object.entries(v||{}).map(([proto,d])=>proto+' · '+(d?.ports||[]).toString().replaceAll(',',', ')+(d?.['override-destination']?' · заменять адрес назначения':'')).join('\n')
 return [name,hint,value]
}
export function explain({expr,target,flags}){
 const [kind,v]=expr.split(',')
 const name=get({'RULE-SET':get(lists,v)||'Список '+v,'IP-CIDR6':v==='::/0'?'Все IPv6-адреса':'Сеть IPv6 '+v,'IP-CIDR':v?.endsWith('/32')?'IP-адрес '+v.slice(0,-3):'Сеть '+v,'DOMAIN-SUFFIX':'Домен и поддомены · '+(v==='xn--p1ai'?'.рф':v),'DOMAIN':'Точный домен · '+v,'DOMAIN-KEYWORD':'В имени сайта есть «'+v+'»','GEOIP':v==='RU'?'IP-адреса России':'Сети GeoIP · '+v,GEOSITE:'Домены GeoSite · '+v,MATCH:'Остальной трафик','DST-PORT':'Порт назначения '+v,'PROCESS-NAME':'Приложение '+v},kind)||'Условие Mihomo'
 const action=get({DIRECT:'Напрямую, без прокси',REJECT:'Заблокировать','REJECT-DROP':'Отбросить без ответа',PASS:'Продолжить проверку'},target)||'Через группу «'+target+'»'
 return [name,action,flags.includes('no-resolve')?'Не запрашивать IP домена специально для этой проверки.':'']
}
