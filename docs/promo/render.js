// يصيّر الفيديو التعريفي: node docs/promo/render.js out.mp4 [--ar 16x9|9x16|1x1|4x5] [--timing timing.json] [--fps 30] [--stills dir t1,t2,…] [--poster p.jpg]
// يكتب out.mp4 صامتًا (16x9: 1920×1080، 9x16: 1080×1920، 1x1: 1080×1080، 4x5: 1080×1350) و out.mp4.cues.json (المدة ومواضع المؤثرات والمشاهد) ليمزجها tools/promo-video.py.
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
let chromium; try { ({ chromium } = require("playwright")); } catch (e) { ({ chromium } = require(path.join(process.cwd(), "node_modules", "playwright"))); }
const ROOT = path.resolve(__dirname, "../.."), argv = process.argv.slice(2), flag = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const out = argv[0], FPS = +flag("--fps", 30), ASP = flag("--ar", "16x9"),
  SZ = { "16x9": [1920, 1080, 1], "9x16": [1215, 2160, 1080 / 1215], "1x1": [1440, 1440, .75], "4x5": [1440, 1800, .75] }[ASP], PORT = 8790 + Math.floor(Math.random() * 100);
const script = JSON.parse(fs.readFileSync(path.join(__dirname, "script.json"), "utf8"));
const tf = flag("--timing"), timing = tf && fs.existsSync(tf) ? JSON.parse(fs.readFileSync(tf, "utf8")) : null;
(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(PORT)], { cwd: ROOT, stdio: "ignore" });
  await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch();
  try {
    if (!SZ) throw new Error("مقاس غير معروف: " + ASP);
    const p = await b.newPage({ viewport: { width: SZ[0], height: SZ[1] }, deviceScaleFactor: SZ[2] });
    await p.goto(`http://localhost:${PORT}/docs/promo/promo.html?render&ar=${ASP}`, { waitUntil: "networkidle" });
    const meta = await p.evaluate(([s, t]) => PROMO.build(s, t), [script, timing]);
    await p.evaluate(async () => { await document.fonts.ready; for (const f of ["800 80px 'D Cairo'", "400 80px 'D Quran'", "400 40px 'D Readex'"]) await document.fonts.load(f, "بسم الله abc");
      await Promise.all([...document.images].map(i => i.decode().catch(() => { }))); });
    fs.writeFileSync(out + ".cues.json", JSON.stringify(Object.assign({ fps: FPS }, meta), null, 1));
    const stills = flag("--stills");
    if (stills) { const ts = argv[argv.indexOf("--stills") + 2].split(",").map(Number);
      for (const t of ts) { await p.evaluate(t => PROMO.seek(t), t); await p.screenshot({ path: path.join(stills, `still-${ASP}-${t.toFixed(1)}.jpg`), type: "jpeg", quality: 85 }); } return; }
    const n = Math.ceil(meta.total * FPS);
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
    const done = new Promise((ok, no) => ff.on("close", c => c ? no(new Error("ffmpeg " + c)) : ok()));
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      await p.evaluate(t => PROMO.seek(t), i / FPS);
      const buf = await p.screenshot({ type: "jpeg", quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once("drain", r));
      if (i % (FPS * 10) === 0) process.stderr.write(`  إطار ${i}/${n} (${((Date.now() - t0) / 1000).toFixed(0)}ث)\n`);
    }
    ff.stdin.end(); await done;
    const pt = flag("--poster"); if (pt) { await p.evaluate(t => PROMO.seek(t), 3.6); await p.screenshot({ path: pt, type: "jpeg", quality: 90 }); }
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
