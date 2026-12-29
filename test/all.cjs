// All seven website tests at the same time. A folder name after it saves screenshots there.
const { spawn } = require('child_process'), path = require('path');
for (const f of ['web', 'more', 'newer', 'latest', 'side', 'plus', 'sizes']) { const p = spawn(process.execPath, [path.join(__dirname, f + '.cjs'), ...process.argv.slice(2)]); let said = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (said += d)); p.on('close', (code) => { console.log(`${f}: ${said.trim()}`); if (code) process.exitCode = 1; }); }
