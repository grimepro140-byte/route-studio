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
