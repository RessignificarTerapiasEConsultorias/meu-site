// uso: node capturar.js W H saida.mp4 [t1,t2,... para quadros parados]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
(async () => {
  const [W, H, saida, stills] = [+process.argv[2], +process.argv[3], process.argv[4], process.argv[5]];
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.join(__dirname, 'video.html') + `?w=${W}&h=${H}`);
  await p.evaluate(() => window.pronto);
  if (stills) {
    for (const t of stills.split(',')) { await p.evaluate(t => render(t), +t); await p.screenshot({ path: `${saida}-${t}.jpg`, type: 'jpeg', quality: 90 }); }
    await b.close(); return;
  }
  const FPS = 30, DUR = 52.5, N = Math.round(FPS * DUR);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS), saida], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < N; i++) {
    await p.evaluate(t => render(t), i / FPS);
    const buf = await p.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 150 === 0) console.log(`quadro ${i}/${N}`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close();
})();
