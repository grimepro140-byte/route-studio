import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {exportProfile,targets,outputName,validate,warnings} from './web/core.mjs'
const profiles=[]
for(const file of readdirSync('profiles').filter(x=>x.endsWith('.json'))){
 const p=JSON.parse(readFileSync('profiles/'+file,'utf8'))
 validate(p)
 if(file!==p.id+'.json')throw Error('Profile filename mismatch')
 const dir='web/out/'+p.id+'/'
 mkdirSync(dir,{recursive:true})
 p.updated=Math.floor(Date.now()/1000)
 for(const target of targets){
  const output=exportProfile(p,target)
  writeFileSync(dir+outputName(target),output)
  console.log(p.id,target,warnings(p,target))
 }
 profiles.push(p)
}
writeFileSync('web/profiles.json',JSON.stringify(profiles))
