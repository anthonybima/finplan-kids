// Writes host header files from security.config.cjs into the web build folder (run by `npm run build:web`).
// Netlify / Cloudflare Pages: _headers. Other hosts: copy the same headers (see security.config.cjs).
const fs = require('fs');
const path = require('path');
const { headers } = require('./security.config.cjs');
const out = process.argv[2] || 'dist-web';
const lines = Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`).join('\n');
fs.writeFileSync(path.join(out, '_headers'), `/*\n${lines}\n\n/sw.js\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n`);
fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log('Security headers written: _headers, robots.txt');
