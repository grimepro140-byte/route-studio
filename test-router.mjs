import {read,write,publicYaml,issues,split} from './web/router-core.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const c=read(fs.readFileSync('web/router-template.yaml','utf8'))
assert.equal(c.rules.length,44)
assert.equal(c['proxy-groups'].length,7)
assert.equal(Object.keys(c['rule-providers']).length,35)
assert.deepEqual(read(write(c)),c)
assert.equal(issues(c).length,1)
for(const line of c.rules){
 const {expr,target,flags}=split(line)
 assert.equal([expr,target,...flags].join(','),line)
}
c['proxy-providers'].Adman.url='https://example.org/private-test'
c['proxy-providers'].Adman.header={Authorization:['private-test']}
assert.ok(!publicYaml(c).includes('private-test'))
assert.deepEqual(read(publicYaml(c)).rules,c.rules.filter((_,i)=>![3,4,5].includes(i)))
assert.deepEqual(read(publicYaml(c))['proxy-groups'],c['proxy-groups'])
import {providerChange,categoryHelp} from './web/forms.mjs'
const db='rule-providers'
const x=structuredClone(c)
providerChange(x,db,'private-ips','local',x[db]['private-ips'])
assert.equal(x.rules[2],'RULE-SET,local,DIRECT,no-resolve')
assert.throws(()=>providerChange(structuredClone(x),db,'local','youtube',x[db].local))
assert.throws(()=>providerChange(structuredClone(x),db,'category-ip-geo-detect',null))
providerChange(x,db,'local',null)
assert.equal(x.rules.length,43)
assert.ok(categoryHelp('category-games-!cn','geosite','Test',{}).includes('игровые'))
import {errors,validateRouter,ipRules} from './web/router-core.mjs'
import {ipValid,diff,testSource} from './web/audit.mjs'
for(const [ip,ok] of [['1.2.3.4/32',true],['999.0.0.0/99',false],['10.0.1.1/-1',false],['::/0',true],['2001:db8::1/128',true],['::1/129',false],['1::2::3',false]])assert.equal(ipValid(ip,ip.includes(':')),ok)
for(const fn of [
 x=>x.rules.push('IP-CIDR,999.0.0.0/99,DIRECT'),
 x=>x.rules[3]='IP-CIDR6,2001:db8::/129,DIRECT',
 x=>x.rules[4]='DST-PORT,99999,PROXY',
 x=>x.rules[4]='DST-PORT,443-80,PROXY',
 x=>x['proxy-groups'].splice(1,1),
 x=>x['proxy-groups'][0].proxies=['PROXY'],
 x=>delete x['proxy-providers'].Adman,
 x=>delete x['rule-providers']['private-ips'],
 x=>x.dns.listen='127.0.0.1:77777',
 x=>x.sniffer.sniff.HTTP.ports=[0]
]){
 const bad=structuredClone(c);fn(bad)
 assert.ok(errors(bad).length);assert.throws(()=>validateRouter(bad));assert.throws(()=>publicYaml(bad))
}
assert.deepEqual(ipRules(c),[3,4,5])
const d=structuredClone(c)
d['proxy-providers'].Adman.header['User-Agent']=['Example']
const shared=read(publicYaml(d,{include:[4],headers:['User-Agent','Authorization']}))
assert.deepEqual(shared['proxy-providers'].Adman.header,{'User-Agent':['Example']})
assert.equal(shared.rules.length,42)
assert.equal(shared.rules[3],c.rules[4])
assert.ok(!diff(c,d).join('').includes('Example'))
assert.equal(await testSource({type:'file'}),'Локальный источник')
console.log('Router checks passed')
import {preferMRS} from './web/prefer-mrs.mjs'
const original=read(fs.readFileSync('web/router-template.yaml','utf8'))
for(const d of Object.values(original['rule-providers'])){
 if(!d.url.startsWith('https://grimepro140-byte.github.io/tachyon-dat/'))continue
 const m=/\/(geosite|geoip)\/([^/]+)\.mrs$/.exec(d.url)
 if(!m)continue
 d.url='https://raw.githubusercontent.com/Dushnilin/tachyon-lists/main/release/'+(m[1]==='geoip'?'subnets/':'domains/')+m[2]+'.lst'
 d.format='text';d.path=d.path.replace(/\.mrs$/,'.txt')
}
const was=structuredClone(original)
assert.equal(preferMRS(original),10)
assert.equal(preferMRS(original),0)
for(const key of Object.keys(was))if(key!=='rule-providers')assert.deepEqual(original[key],was[key])
for(const [id,d] of Object.entries(was['rule-providers'])){
 const after=original['rule-providers'][id]
 if(d.url.includes('tachyon-lists'))assert.deepEqual(Object.keys(after).filter(k=>!['url','format','path'].includes(k)).map(k=>[k,after[k]]),Object.keys(d).filter(k=>!['url','format','path'].includes(k)).map(k=>[k,d[k]]))
 else assert.deepEqual(after,d)
}
