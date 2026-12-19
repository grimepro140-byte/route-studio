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
assert.deepEqual(read(publicYaml(c)).rules,c.rules)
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
