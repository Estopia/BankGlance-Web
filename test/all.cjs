// Every website test, four at a time so they don't slow each other down. A folder name after it saves screenshots there.
const { spawn } = require('child_process'), path = require('path');
const list = [['web'], ['plus'], ['sizes', 'dark,light,narrow'], ['sizes', 'laptop,wide'], ['newer'], ['latest'], ['more'], ['side'], ['password']];
const next = () => { const [f, sizes] = list.shift() || []; if (!f) return; const p = spawn(process.execPath, [path.join(__dirname, f + '.cjs'), ...process.argv.slice(2)], { env: { ...process.env, ...(sizes && { SIZES: sizes }) } }); let said = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (said += d)); p.on('close', (code) => { console.log(`${f}${sizes ? ` (${sizes})` : ''}: ${said.trim()}`); if (code) process.exitCode = 1; next(); }); };
for (let i = 0; i < 4; i++) next();
