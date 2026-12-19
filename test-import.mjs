import {parseProfile} from './web/import.mjs'
import {exportProfile} from './web/core.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const parse=s=>parseProfile(s,'sample')
const text=`proxies:
 - {name: Test, password: secret}
rule-providers:
  ads: {type: http, behavior: domain, format: mrs, url: https://example.org/ads.mrs}
dns:
  nameserver: [https://8.8.8.8/dns-query]
rules:
 - RULE-SET,ads,REJECT
 - DOMAIN,one.org,DIRECT
 - DOMAIN-SUFFIX,two.org,Test
 - PROCESS-NAME,game.exe,Test
 - IP-CIDR,10.0.0.0/8,DIRECT,no-resolve
 - MATCH,DIRECT`
const a=parse(text).profile
assert.equal(a.proxy,false)
assert.equal(a.direct.sites[0],'full:one.org')
assert.equal(a.proxyRules.exe[0],'game.exe')
assert.equal(a.block.sets.length,1)
assert.ok(!JSON.stringify(a).includes('secret'))
assert.equal(parse(exportProfile(a,'SSClash')).profile.block.sets.length,1)
const b=parse(JSON.stringify({outbounds:[{tag:'local',protocol:'freedom'},{tag:'deny',protocol:'blackhole'},{tag:'vpn',protocol:'vless',settings:{password:'secret'}}],routing:{domainStrategy:'IPIfNonMatch',rules:[
 {ip:['geoip:private'],outboundTag:'local'},
 {domain:['geosite:youtube','foo'],outboundTag:'vpn'},
 {domain:['domain:ads.example'],outboundTag:'deny'},
 {inboundTag:['test'],domain:['skip.me'],outboundTag:'local'},
 {network:'tcp,udp',outboundTag:'vpn'}
]}}))
assert.deepEqual(b.profile.proxyRules.sites,['geosite:youtube','keyword:foo'])
assert.equal(b.profile.block.sites.length,1)
assert.equal(b.profile.direct.ips[0],'geoip:private')
assert.ok(b.profile.proxy&&b.notes.join('').includes('№ 4'))
assert.ok(!/secret|skip.me/.test(JSON.stringify(b)))
const empty=()=>({cats:[],sites:[],ips:[]})
const sample={id:'sample',name:'Test',remote:'DoU 8.8.8.8',local:'DoU 77.88.8.8',strategy:'AsIs',order:'block-proxy-direct',hosts:[],proxy:true,fake:false,chunk:true,block:empty(),direct:empty(),proxyRules:{...empty(),cats:['tachyon:geosite:youtube']}}
for(const raw of [JSON.stringify(sample),...['SSClash','Happ','INCY','Prizrak-Windows'].map(k=>exportProfile(sample,k))]){
 assert.equal(parse(raw).profile.proxyRules.cats[0],'tachyon:geosite:youtube')
}
assert.throws(()=>parse('rules: ['))
assert.throws(()=>parse('{"routing":{"rules":[]}}'))
console.log('OK')
