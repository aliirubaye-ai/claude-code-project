// node render.js shot <id...>            -> $OUT/<id>.jpg (static stills, t=1)
// node render.js times <G...>            -> $OUT/g_<G>.jpg (frames at global times)
// node render.js video <worker> <n> [f0 f1] -> out/part_<worker>.mp4  (frames [f0,f1) split across n workers)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const ROOT = __dirname;
const W = +(process.env.W || 720), H = +(process.env.H || 1280);
const OUT = process.env.OUT || 'stills';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png' };
function serve() { return new Promise(res => { const srv = http.createServer((req, rsp) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
  rsp.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp);
}).listen(0, () => res(srv)); }); }
(async () => {
  const mode = process.argv[2];
  const srv = await serve();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(0);
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver')) console.log('[page]', m.text()); });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:${srv.address().port}/index.html?s=${process.env.SAMPLES || 4}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
  const outDir = path.join(ROOT, OUT); fs.mkdirSync(outDir, { recursive: true });
  if (mode === 'shot' || mode === 'times') {
    for (const id of process.argv.slice(3)) {
      const t0 = Date.now();
      if (mode === 'shot') await page.evaluate(i => window.renderShot(i), id); else await page.evaluate(g => window.renderTime(g), parseFloat(id));
      if (process.env.EV) fs.writeFileSync('events.json', JSON.stringify(await page.evaluate(() => window.EVENTS)));
      await page.screenshot({ path: path.join(outDir, `${mode === 'shot' ? '' : 'g_'}${id}.jpg`), type: 'jpeg', quality: 90 });
      console.log(mode, id, Date.now() - t0, 'ms');
    }
  } else if (mode === 'video') {
    const idx = +process.argv[3], n = +process.argv[4];
    const total = await page.evaluate(() => window.TOTAL_FRAMES), fps = await page.evaluate(() => window.FPS);
    const A = +(process.argv[5] ?? 0), B = +(process.argv[6] ?? total);
    const per = Math.ceil((B - A) / n), f0 = A + idx * per, f1 = Math.min(B, f0 + per);
    const OD = process.env.OUTDIR || 'out'; fs.mkdirSync(path.join(ROOT, OD), { recursive: true });
    const file = path.join(ROOT, OD, `part_${String(f0).padStart(5, '0')}.mp4`);
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', String(fps), file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let f = f0; f < f1; f++) {
      await page.evaluate(fr => window.renderFrame(fr), f);
      const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if ((f - f0) % 24 === 0) console.log(`[w${idx}] frame ${f} (${f0}-${f1}) ${((Date.now() - t0) / (f - f0 + 1)).toFixed(0)} ms/f`);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
    console.log(`[w${idx}] done ${file}`);
  }
  await browser.close(); srv.close();
})();
