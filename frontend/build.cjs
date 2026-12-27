const fs = require('node:fs')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const assets = require('./assets.json')
const out = path.join(__dirname,'dist')
fs.mkdirSync(out,{recursive:true})
for (const [name,src] of Object.entries(assets)) {
  const file = path.join(__dirname,src)
  if (src.startsWith('src/') && src.endsWith('.js'))
    execFileSync(process.execPath,['--check',file])
  fs.mkdirSync(path.dirname(path.join(out,name)),{recursive:true})
  fs.copyFileSync(file,path.join(out,name))
}
