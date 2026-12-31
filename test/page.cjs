// Turns a blank page of the extension into something that can make changes, the way a tab of the website does. Used by the tests here and in the extension's repo.
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../shared');
const FILES = ['text', ...fs.readFileSync(path.join(__dirname, '../src/lib/bg.js'), 'utf8').matchAll(/shared\/(\w+)\.js/g)].map((m) => (typeof m === 'string' ? m : m[1])).filter((f, i, l) => l.indexOf(f) === i);
module.exports = async (ev, page) => {
  for (let i = 0; !(await ev(page, `!!globalThis.chrome?.storage`)); i++) { if (i > 100) throw new Error('no extension page'); await new Promise((r) => setTimeout(r, 25)); }
  await ev(page, FILES.map((f) => fs.readFileSync(path.join(dir, f + '.js'), 'utf8')).join('\n;\n') + ';0');
  await ev(page, `(()=>{
    const call=async(op,args)=>{const r=await chrome.runtime.sendMessage({type:'op',op,args});if(!r?.ok)throw new Error(r?.error||'no answer');return r.result};
    const keeper=globalThis.keeper=BGKeeper.keeper({call}),area=chrome.storage.local,get=area.get.bind(area),set=area.set.bind(area);
    globalThis.call=call;globalThis.stored=get;
    const latest=globalThis.latest=async()=>{for(;;){await keeper.reload();await keeper.idle();if(!keeper.held.inbox.length)return keeper.held}};
    globalThis.op=async(n,a)=>{if(!keeper.held)await keeper.reload().catch(()=>{});return(await keeper.run(n,a)).result};
    globalThis.ask=async(n,a)=>{if(!keeper.held)await keeper.reload().catch(()=>{});return keeper.run(n,a).then((r)=>({ok:true,...r}),(e)=>({ok:false,error:e.message}))};
    chrome.storage.onChanged.addListener((c)=>{if(c.rev||c.inbox)keeper.reload().catch(()=>keeper.forget())});
    // Taking the data away, as if nothing had ever been saved.
    const remove=area.remove.bind(area);area.remove=async(k)=>k==='state'?call('load',{}).then(({rev})=>call('save',{rev,put:{state:null,guide:null}})).then(()=>keeper.reload()):remove(k);
    // Reading and replacing the whole of the saved data, so tests can set things up without going round it.
    area.get=async(k)=>k==='state'?{state:JSON.parse(JSON.stringify((await latest()).state))}:get(k);
    area.set=async(x)=>{const {state,...rest}=x;if(Object.keys(rest).length)await set(rest);if(!state)return;for(let i=0;i<20;i++){const {rev}=await call('load',{}),r=await call('save',{rev,put:{state,guide:BGKeeper.guideOf(state)}});if(!r.conflict)return keeper.reload()}throw new Error('could not save')};
  })();0`);
};
