import assert from 'node:assert/strict'
import fs from 'node:fs'
globalThis.localStorage={getItem:()=>null,setItem(){}}
globalThis.window=new EventTarget()
globalThis.document={querySelector:()=>null,querySelectorAll:()=>[]}
const {detect,formats,keyMixer,dpad,extraKeys,putState,usedBytes}=await import('../js/games/retro-vault.js')
for(const [ext,core] of Object.entries({
 nes:'fceumm',fds:'fceumm',sfc:'snes9x',smc:'snes9x',gb:'mgba',gbc:'mgba',gba:'mgba',md:'genesis_plus_gx',gen:'genesis_plus_gx',bin:'genesis_plus_gx'
})){
 assert(formats.split(',').includes('.'+ext))
 assert.equal(detect('name.other.'+ext.toUpperCase()).core,core)
}
assert.throws(()=>detect('x.nes.zip'))
assert.throws(()=>detect('bad.exe'))
assert.deepEqual(extraKeys('NES'),[])
assert.deepEqual(extraKeys('GBA'),['l','r'])
assert.deepEqual(extraKeys('SNES'),['x','y','l','r'])
assert.deepEqual(dpad(.01,.05),[])
assert.deepEqual(dpad(.7,-.6),['right','up'])
const events=[]
const keys=keyMixer((name,down)=>events.push(name+(down?'+':'-')))
keys.set(1,dpad(-1,0));keys.set(2,['a']);keys.set(1,dpad(1,0))
keys.set('controller',['a']);keys.set(2,[]);keys.set(1,[])
assert.deepEqual(events,['left+','a+','left-','right+','right-'])
keys.toggle('a');keys.tick();keys.tick();keys.clear()
assert.deepEqual(events.slice(-3),['a-','a+','a-'])
assert.throws(()=>putState('test',4,new Blob(['test'])))
assert.throws(()=>putState('test',1,new Blob()))
const source=fs.readFileSync('retro.html','utf8')
assert(source.includes("import('https://esm.run/nostalgist')"))
assert(source.includes('fileContent:blob'))
for(const name of fs.readdirSync('.',{recursive:true})){
 assert(!/\.(nes|fds|sfc|smc|gb|gbc|gba|gen|bin|rom|srm)$/i.test(name),name)
}
console.log('Retro checks passed: 10 formats, multi-input sliding, D-pad diagonals, turbo, slot limits and no ROM or BIOS files.')
