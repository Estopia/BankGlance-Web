// Draft pictures of any pages: node pictures/look.cjs <folder> page page ...
const site = require('../test/site.cjs'), fs = require('fs'), path = require('path'), { make } = require('./demo.cjs');
site(async ({ dash, web, sleep, send, ev, until }) => {
  for (const x of [web, dash]) await send('Emulation.setTimezoneOverride', { timezoneId: 'Pacific/Honolulu' }, x);
  await ev(dash, `(${make})()`); await sleep(500);
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] }, web);
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: +process.env.H || 900, deviceScaleFactor: 1, mobile: false }, web);
  for (const p of process.argv.slice(3)) { await ev(web, `location.hash='${p}'`); await until(web, p, `!!document.querySelector('nav a[aria-current]')`); await sleep(900);
    const { data } = await send('Page.captureScreenshot', { format: 'png' }, web); fs.writeFileSync(path.join(process.argv[2], `demo-${p.replace('/', '-')}.png`), Buffer.from(data, 'base64')); }
});
