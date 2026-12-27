const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const backend = path.resolve(__dirname,'../backend')
const win = process.platform === 'win32'
const python = path.join(backend,'.venv',win?'Scripts/python.exe':'bin/python')
function run(command,args) {
  const result = spawnSync(command,args,{cwd:backend,stdio:'inherit'})
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status || 1)
}
if (!fs.existsSync(python)) run(win?'py':'python3.12',[...(win?['-3.12']:[]),'-m','venv','.venv'])
const deps = fs.readFileSync(path.join(backend,'requirements.txt'),'utf8')
const stamp = path.join(backend,'.venv','.installed')
if (!fs.existsSync(stamp) || fs.readFileSync(stamp,'utf8') !== deps) {
  run(python,['-m','pip','install','-r','requirements.txt'])
  fs.writeFileSync(stamp,deps)
}
if (process.argv[2]==='dev') run(python,['app.py'])
if (process.argv[2]==='test') run(python,['-m','unittest','discover','-s','tests'])
if (process.argv[2]==='build') {
  for(const file of fs.readdirSync('src',{recursive:true})) {
    if(file.endsWith('.js')) run(process.execPath,['--check',path.resolve('src',file)])
  }
  run(python,['-c','from app import ROOT, ASSETS; assert all((ROOT/p).is_file() for p in ASSETS.values())'])
}
