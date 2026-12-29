// Takes every picture used on the landing page and in the Chrome Web Store from the real app, with the made-up money in demo.cjs.
// npm run build && npm run pictures
const site = require('../test/site.cjs'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process'), { make } = require('./demo.cjs');
const WEB = path.join(__dirname, '../public/pictures'), SHOP = path.join(__dirname, '../../../Apps/BankGlance/store'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bgpics-'));
const font = fs.readFileSync(path.join(__dirname, '../node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2')).toString('base64'), logo = fs.readFileSync(path.join(__dirname, '../public/icon.svg')).toString('base64');
site(async ({ ext, dash, web, sleep, send, ev, until, open }) => {
  fs.mkdirSync(WEB, { recursive: true }); fs.mkdirSync(SHOP, { recursive: true });
  // The middle of the day, so the town is in daylight.
  for (const x of [web, dash]) await send('Emulation.setTimezoneOverride', { timezoneId: 'Pacific/Honolulu' }, x);
  await ev(dash, `(${make})()`); await sleep(400);
  const size = (s, width, height, deviceScaleFactor = 2) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false }, s), light = (s) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] }, s);
  const grab = async (s, clip) => Buffer.from((await send('Page.captureScreenshot', { format: 'png', ...(clip && { clip: { ...clip, scale: 1 }, captureBeyondViewport: true }) }, s)).data, 'base64');
  const webp = (name, png) => { const f = path.join(tmp, `${name}.png`); fs.writeFileSync(f, png); execFileSync('cwebp', ['-quiet', '-q', '86', f, '-o', path.join(WEB, `${name}.webp`)]); };
  const go = async (id) => { await ev(web, `location.hash='${id}'`); await until(web, id, `(document.querySelector('.tabs a[aria-current]')?.hash??document.querySelector('nav a[aria-current]')?.hash)==='#${id}'`); await ev(web, 'scrollTo(0,0)'); await sleep(900); };
  // One card, found by its heading. `cut` keeps only its top.
  const box = (find, cut) => ev(web, `(()=>{const e=(${find});if(!e)throw Error('nothing to picture');const r=e.getBoundingClientRect();return{x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:Math.min(r.height,${cut || 9999})}})()`);
  const card = (h) => `[...document.querySelectorAll('.card')].find(c=>c.querySelector('h2')?.innerText.trim().startsWith(${JSON.stringify(h)}))`;
  await light(web); await size(web, 1440, 900);
  await go('home'); webp('home', await grab(web));
  // The store asks for exactly 1280 by 800, filled to the edges.
  let i = 0; for (const id of ['home', 'forecast', 'plan', 'savings', 'fun']) { await size(web, 1280, 800, 1); await go(id); fs.writeFileSync(path.join(SHOP, `screenshot-${++i}-${id}.png`), await grab(web)); }
  await size(web, 1240, 700); await go('home'); const app = (await grab(web)).toString('base64');
  await size(web, 1040, 900); await go('forecast'); webp('forecast', await grab(web, await box(card('Day by day'))));
  await go('plan'); webp('bills', await grab(web, await box(card('What happens when'), 330)));
  await go('savings'); webp('savers', await grab(web, await box(card('When your savers finish'))));
  await size(web, 1300, 900); await go('fun'); webp('town', await grab(web, await box(`[...${card('Money town')}.querySelectorAll('svg')].sort((a,b)=>b.clientHeight-a.clientHeight)[0]`))); webp('boss', await grab(web, await box(card('Boss battle'))));
  const pop = await open(`chrome-extension://${ext}/popup.html`); await send('Emulation.setTimezoneOverride', { timezoneId: 'Pacific/Honolulu' }, pop); await light(pop); await size(pop, 320, 600); await send('Page.reload', {}, pop); await sleep(700);
  webp('popup', await grab(pop, await ev(pop, `({x:0,y:0,width:320,height:Math.min(620,document.body.scrollHeight)})`)));

  // The store's adverts, and the picture shown when someone shares the site.
  const page = await open('about:blank'); const draw = async (w, h, html) => { await size(page, w, h, 1); await ev(page, `document.open();document.write(${JSON.stringify(`<!doctype html><style>@font-face{font-family:H;src:url(data:font/woff2;base64,${font});font-weight:100 900}*{box-sizing:border-box}body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:#14213d;color:#fff;font-family:H}h1{margin:0;font-weight:640;letter-spacing:-.03em;line-height:1.05}</style>${html}`)});document.close()`); await ev(page, `document.fonts.load('640 40px H').then(()=>Promise.all([...document.images].map(i=>i.decode())))`); await sleep(150); return grab(page); };
  const mark = (n) => `<img style="width:${n}px;border-radius:${n * 0.2}px;box-shadow:0 0 0 2px #ffffff2e" src="data:image/svg+xml;base64,${logo}">`;
  fs.writeFileSync(path.join(SHOP, 'promo-small-440x280.png'), await draw(440, 280, `<div style="height:100%;display:grid;align-content:center;gap:20px;padding:0 36px">${mark(68)}<h1 style="font-size:38px">BankGlance</h1></div>`));
  fs.writeFileSync(path.join(SHOP, 'promo-marquee-1400x560.png'), await draw(1400, 560, `<div style="position:absolute;left:72px;top:150px;width:480px;display:grid;gap:28px">${mark(92)}<h1 style="font-size:60px">Your UK bank accounts on one page</h1></div><img style="position:absolute;left:620px;top:70px;width:1000px;border-radius:14px" src="data:image/png;base64,${app}">`));
  fs.writeFileSync(path.join(WEB, 'share.png'), await draw(1200, 630, `<div style="padding:56px 64px;display:flex;gap:24px;align-items:center">${mark(76)}<h1 style="font-size:52px">Your UK bank accounts on one page</h1></div><img style="position:absolute;left:64px;top:200px;width:1072px;border-radius:14px" src="data:image/png;base64,${app}">`));
});
