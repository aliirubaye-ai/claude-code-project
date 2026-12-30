// usage:
//   node render.js stills 2.0 8.5 ...      -> stills/t_<time>.jpg
//   node render.js video <workerIdx> <nWorkers>  -> out/part_<i>.mp4
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { spawn } = require('child_process');

const ROOT = __dirname;
const W = +(process.env.W || 1920), H = +(process.env.H || 1080);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0].split('#')[0]));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rsp);
    }).listen(0, () => res(srv));
  });
}

async function open(srv) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:${srv.address().port}/index.html`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 180000 });
  return { browser, page };
}

(async () => {
  const mode = process.argv[2];
  const srv = await serve();
  const { browser, page } = await open(srv);
  if (mode === 'stills') {
    fs.mkdirSync(path.join(ROOT, 'stills'), { recursive: true });
    for (const ts of process.argv.slice(3)) {
      const t0 = Date.now();
      await page.evaluate(f => window.renderFrame(f), Math.round(parseFloat(ts) * 30));
      await page.screenshot({ path: path.join(ROOT, 'stills', `t_${ts}.jpg`), type: 'jpeg', quality: 88 });
      console.log('still', ts, Date.now() - t0, 'ms');
    }
  } else {
    const idx = +process.argv[3], n = +process.argv[4];
    const total = await page.evaluate(() => window.TOTAL_FRAMES);
    const per = Math.ceil(total / n), f0 = idx * per, f1 = Math.min(total, f0 + per);
    fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', '30', path.join(ROOT, 'out', `part_${idx}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let f = f0; f < f1; f++) {
      await page.evaluate(fr => window.renderFrame(fr), f);
      const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if ((f - f0) % 30 === 0) console.log(`[w${idx}] frame ${f}/${f1} ${((Date.now() - t0) / (f - f0 + 1)).toFixed(0)} ms/f`);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
    console.log(`[w${idx}] done`);
  }
  await browser.close(); srv.close();
})();
