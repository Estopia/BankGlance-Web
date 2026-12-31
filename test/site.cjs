// Loads the extension and the built website in a throwaway Chrome, with made-up accounts. Run `npm run build` first, with the BankGlance repo in ../../Apps/BankGlance (or its extension folder in BANKGLANCE_EXTENSION).
const { spawn } = require('child_process'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert/strict');
const EXT = process.env.BANKGLANCE_EXTENSION || path.join(__dirname, '../../../Apps/BankGlance/extension'), DIST = path.join(__dirname, '../dist'), SITE = process.env.BANKGLANCE_SITE || 'http://localhost:5187', out = process.argv[2];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bgweb-'));
const headers = Object.fromEntries(fs.readFileSync(DIST + '/_headers', 'utf8').split('\n\n')[0].split('\n').slice(1).filter(Boolean).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

// Starts Chrome and the site, runs `test` with everything it needs, and closes both.
module.exports = async (test) => {
  const srv = http.createServer((q, r) => { const f = path.join(DIST, ((p) => (p === '/' ? 'index.html' : path.extname(p) ? path.normalize(p) : `${path.normalize(p)}.html`))(q.url.split('?')[0])); if (!f.startsWith(DIST) || !fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { ...headers, 'content-type': TYPES[path.extname(f)] || 'text/plain' }).end(fs.readFileSync(f)); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  // The site's real address leads to this test's own server, so a running dev server is left alone.
  // For the live site, its address is looked up directly, as a new one can be missing from this computer's cache.
  const host = new URL(SITE).hostname, live = host === 'localhost' ? '' : `MAP ${host} ${(await require('dns/promises').resolve4(host))[0]}, `;
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', '--no-first-run', '--window-size=1300,900', `--user-data-dir=${tmp}/p`, `--host-resolver-rules=${live}MAP * 127.0.0.1:${srv.address().port}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const stop = () => { chrome.kill(); srv.close(); srv.closeAllConnections(); setTimeout(() => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }), 800); };
  let id = 0, buf = ''; const wait = new Map(), errors = [];
  chrome.stdio[4].on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\0')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w[1](new Error(JSON.stringify(m.error))) : w[0](m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description); else if (m.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true }, m.sessionId); } });
  const send = (method, params = {}, sessionId) => new Promise((a, b) => { wait.set(++id, [a, b]); chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ev = async (s, expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw new Error(`During ${expression.slice(0, 160)}\n` + r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const until = async (s, what, expression) => { for (let i = 0; i < 240; i++) { if (await ev(s, `!!document.body&&(${expression})`)) return; await sleep(25); } throw new Error(`never happened: ${what}\n${await ev(s, "(document.querySelector('main')||document.body).innerText")}`); };
  const open = async (url) => { const { targetId } = await send('Target.createTarget', { url }); const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }); await send('Runtime.enable', {}, sessionId); await send('Page.enable', {}, sessionId); return sessionId; };
  // Chrome hangs on pages taller than about 16,000 pixels, so those are taken with `whole` off.
  const shot = async (s, name, whole = true) => { if (!out) return; let late; const tall = await ev(s, 'document.documentElement.scrollHeight'); // Chrome can't draw a picture taller than this.
    const { data } = await Promise.race([send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: whole && tall <= 16000 }, s), new Promise((_, no) => { late = setTimeout(() => no(new Error('screenshot stuck: ' + name)), 15000); })]); clearTimeout(late); fs.writeFileSync(path.join(out, `web-${name}.png`), Buffer.from(data, 'base64')); };
  try {
    const { id: ext } = await send('Extensions.loadUnpacked', { path: EXT });
    // A new install opens the website. That tab would sit in front of the test's own, so it's closed once it's been seen.
    let first; for (let i = 0; i < 200 && !first; i++) { await sleep(25); first = (await send('Target.getTargets')).targetInfos.find((t) => t.type === 'page' && t.url.endsWith('/app')); }
    assert.ok(first, 'a new install opens the website'); await send('Target.closeTarget', { targetId: first.targetId });
    // Before 0.50 the extension made the changes and had a page of its own. Since then it only keeps things, so this page stands in for a second tab of the website.
    const old = fs.existsSync(path.join(EXT, 'dashboard.html')), dash = await open(`chrome-extension://${ext}/${old ? 'dashboard.html' : 'manifest.json'}`);
    if (!old) await require('./page.cjs')(ev, dash); await until(dash, 'the page that sets things up', `typeof BGOps==='object'`);
    // Made-up accounts and four months of payments.
    await ev(dash, `(async()=>{
      const s={...BGOps.empty(),started:true},o=BGOps.ops,T=BG.today(),M=(k,d)=>BGPlans.shiftMonth(T.slice(0,7),-k)+'-'+d;let n=0;
      const acc=(name,bank,kind,balance)=>{const {id}=o.addAccount(s,{name,bank,kind,balance});return id};
      const cur=acc('FlexOne','Nationwide','everyday',151230),san=acc('123 Current Account','Santander','everyday',5140),reg=acc('Flex Regular Saver','Nationwide','regular',80000),coop=acc('Regular Saver','The Co-operative Bank','regular',46500),nw=acc('Digital Regular Saver','NatWest','regular',0);
      acc('Holiday Pot','Nationwide','savings',480000);acc('Stocks and Shares','Trading 212','investments',184000);acc('Premium Bonds','NS&I','bonds',10000);acc('Current Account','The Co-operative Bank','everyday',0);acc('Adapt','NatWest','everyday',50);const bos=acc('Monthly Saver','Bank of Scotland','regular',200000);acc('REGULAR SAVER','Santander','regular',80000);acc('Junior ISA','NS&I','savings',65000);
      const add=(acc,date,amount,desc)=>{if(date<=T)s.tx.push({id:'t'+n++,acc,date,amount,desc})};
      for(const k of [3,2,1,0]){add(cur,M(k,'01'),120000,'ACME LTD WAGES');add(cur,M(k,'02'),-20000,'FLEX REGULAR SAVER');add(reg,M(k,'02'),20000,'FROM FLEXONE');add(cur,M(k,'03'),k>1?-999:-1199,'SPOTIFY');add(cur,M(k,'01'),-4210-k*300,'TESCO STORES 1234');add(cur,M(k,'02'),k?-1200:-2400,'Direct Debit / Standing order H3G');add(cur,M(k,'02'),-1960,'GREGGS');add(cur,M(k,'05'),-3500,'STANDING ORDER J JONES');add(cur,M(k,'20'),-10000,'J SMITH');add(san,M(k,'20'),10000,'J SMITH');add(san,M(k,'21'),-15000,'J SMITH');add(bos,M(k,'21'),15000,'J SMITH');add(cur,M(k,'28'),130000,'ACME LTD WAGES');add(san,M(k,'01'),-2499,'BOOTS')}
      [[82,31000],[68,45000],[54,28000],[26,52000],[12,36000]].forEach(([k,a],i)=>add(cur,BG.addDays(T,-k),a,'BRIGHT STUDIO INV 00'+i));
      for(const k of [2,1,0])add(coop,M(k,'01'),15000,'STANDING ORDER');add(coop,M(1,'28'),597,'INTER');
      s.settings={payday:28,weekendsEarly:true,buffer:5000,setUp:true};o.addBill(s,{name:'Phone',amount:1500,day:new Date().getDate()});o.setBudget(s,{cat:'Groceries',amount:3000});o.setBudget(s,{cat:'Fun',amount:4000});
      s.pending['Revolut|9999']={key:'Revolut|9999',bank:'Revolut',name:'<img src=x onerror=alert(1)>',last4:'9999',balance:8425,rows:[{date:T,amount:-350,desc:'COFFEE'}],kind:'everyday'};
      o.capture(s,{bank:'Nationwide',page:{txPage:null,tiles:[],orders:[{name:'J Jones <b>x</b>',ref:'',amount:3500,every:'month',next:M(-1,'05'),day:null,from:null,to:null}]}});
      await chrome.storage.local.set({state:s})})()`);
    const state = () => ev(dash, `chrome.storage.local.get('state').then(x=>x.state)`);

    // Every tour counts as seen until the part that tests them.
    const web = await open(SITE + '/app');
    const toured = async (list) => { await ev(web, `localStorage.setItem('toured',${JSON.stringify(JSON.stringify(list))})`); await send('Page.reload', {}, web); await sleep(300); };
    await until(web, 'address', `location.origin==='${new URL(SITE).origin}'`); await toured(Object.keys((await import('../src/guide.js')).GUIDE));
    // Straight to the extension, as any script on the page could. `raw` makes a change the way the website does.
    const wire = (op, args = {}) => ev(web, `new Promise(r=>{const id='x'+Math.random();addEventListener('message',e=>{if(e.data.type==='reply'&&e.data.id===id)r(e.data)});postMessage({from:'bankglance-site',type:'op',id,op:'${op}',args:${JSON.stringify(args)}},location.origin)})`);
    const raw = old ? wire : (op, args = {}) => ev(dash, `ask('${op}',${JSON.stringify(args)})`);
    const text = () => ev(web, 'document.querySelector("main").innerText');
    // A screen's tabs light up its own place in the menu, and themselves along the top.
    const at = (t) => `document.querySelector('nav a[aria-current]')?.hash==='#${t.split('/')[0]}'&&(document.querySelector('.tabs a[aria-current]')?.hash??'#${t}')==='#${t}'`;
    // The menu can change before the page itself is drawn, so this waits until the page has stopped growing.
    const settle = async () => { let size = -1, same = 0; for (let i = 0; i < 40 && same < 5; i++) { const now = await ev(web, `document.querySelector('main')?.innerHTML.length??0`); same = now === size ? same + 1 : 0; size = now; await sleep(40); } };
    const tab = async (t) => { await ev(web, `location.hash='${t}'`); await until(web, t, `${at(t)}`); await settle(); };
    // A page can be a moment behind the menu, so this gives the button time to appear.
    const click = (words, within = 'document') => ev(web, `(async()=>{for(let i=0;i<100;i++){const b=[...(${within}?.querySelectorAll('button')||[])].find(b=>b.textContent.startsWith(${JSON.stringify(words)}));if(b)return void b.click();await new Promise(r=>setTimeout(r,20))}throw Error('no button '+${JSON.stringify(words)})})()`);
    const click2 = async (sel) => { await until(web, sel, `!!document.querySelector(${JSON.stringify(sel)})`); return ev(web, `document.querySelector(${JSON.stringify(sel)}).click()`); }, main = (re) => `${re}.test(document.querySelector('main').innerText)`;
    // Every screen in the menu, and the tabs on them.
    const screens = async () => { const all = []; for (const x of await ev(web, `[...document.querySelectorAll('nav a')].map(a=>a.hash.slice(1))`)) { await ev(web, `location.hash='${x}'`); await until(web, x, `document.querySelector('nav a[aria-current]')?.hash==='#${x}'`); await settle(); 
      // The menu can light up before the page's tabs are drawn, so they're read until they've stopped changing and are this page's own.
      const read = () => ev(web, `[...document.querySelectorAll('.tabs a')].map(a=>a.hash.slice(1))`); let tabs = await read(), same = 0;
      for (let i = 0; i < 100 && same < 4; i++) { await sleep(40); const now = await read(); same = now.join() === tabs.join() && (!now.length || now[0] === x) ? same + 1 : 0; tabs = now; }
      assert.equal(same, 4, `the tabs on ${x} settled`); all.push(x, ...tabs.slice(1)); } return all; };
    await test({ headers, out, ext, dash, web, state, SITE, errors, sleep, send, ev, until, open, shot, toured, raw, wire, old, text, at, tab, click, click2, main, screens });
    assert.deepEqual(errors, []);
    console.log('PASS');
  } catch (e) { console.error('FAIL', e.message, errors, (e.stack || '').split('\n').filter((l) => /test\/\w+\.cjs/.test(l) && !/site\.cjs/.test(l)).join('\n')); process.exitCode = 1; } finally { stop(); }
};
