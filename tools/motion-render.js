// مُصيِّر قوالب الموشن الحديثة: يحمّل motionkit.js نفسه الذي تستعمله معاينة الاستوديو، ويلتقط الإطارات بالزمن (seek) ويضخها إلى ffmpeg.
// الاستعمال:
//   node tools/motion-render.js spec.json out.mp4 [--fps 30] [--poster p.jpg] [--still t]   ← فيديو صامت + out.mp4.cues.json (الزمن الكلي ومواضع المؤثرات والمشاهد)
//   node tools/motion-render.js --parse script.txt                                          ← المشاهد JSON من نص الترميز
//   node tools/motion-render.js --check spec.json                                           ← أخطاء وتنبيهات قبل التصيير
// الخطوط تُضمَّن من assets/fonts بيانات (data:) فلا يتوقف التصيير على الشبكة.
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const ROOT = path.join(__dirname, ".."), MOTION = require(path.join(ROOT, "motionkit.js"));
const argv = process.argv.slice(2), flag = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
if (argv[0] === "--parse") { process.stdout.write(JSON.stringify(MOTION.parse(fs.readFileSync(argv[1], "utf8")), null, 1)); process.exit(0); }
if (argv[0] === "--check") { const S = JSON.parse(fs.readFileSync(argv[1], "utf8")), sc = S.scenes || MOTION.parse(S.script || ""); const r = MOTION.check(sc); process.stdout.write(JSON.stringify(r, null, 1)); process.exit(r.err.length ? 1 : 0); }
let chromium; try { ({ chromium } = require("playwright")); } catch (e) { ({ chromium } = require(path.join(process.cwd(), "node_modules", "playwright"))); }
const spec = JSON.parse(fs.readFileSync(argv[0], "utf8")), out = argv[1], FPS = +flag("--fps", spec.fps || 30);
if (!spec.scenes) spec.scenes = MOTION.parse(spec.script || "");
const [W, H] = MOTION.SIZES[spec.aspect] || MOTION.SIZES["9:16"];
// صور الأغلفة من المستودع (assets/covers/…) تُضمَّن بيانات (data:) كالخطوط، فلا يتوقف التصيير على الشبكة
spec.scenes.forEach(s => { if (typeof s.value === "string" && /^assets\//.test(s.value)) { const f = path.join(ROOT, s.value.split("?")[0]), x = path.extname(f).slice(1).toLowerCase();
  if (f.startsWith(path.join(ROOT, "assets")) && fs.existsSync(f)) s.value = "data:image/" + (x === "jpg" ? "jpeg" : x) + ";base64," + fs.readFileSync(f).toString("base64"); else s.value = ""; } });
const font = f => "data:font/woff2;base64," + fs.readFileSync(path.join(ROOT, "assets", "fonts", f)).toString("base64");
const html = `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>html,body{margin:0;background:#000;width:${W}px;height:${H}px;overflow:hidden}</style></head><body><div id="stage"></div>
<script>${fs.readFileSync(path.join(ROOT, "icons.js"), "utf8")}</script><script>${fs.readFileSync(path.join(ROOT, "motionkit.js"), "utf8")}</script></body></html>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H } });
  await p.setContent(html);
  const fonts = {}; for (const [, f] of MOTION.FONTFILES) fonts[f] = font(f);
  const meta = await p.evaluate(([spec, fonts]) => { window.__m = MOTION.mount(document.getElementById("stage"), spec, { fontUrl: f => fonts[f] }); const m = window.__m; return { total: m.total, cues: m.cues, scenes: m.scenes }; }, [spec, fonts]);
  await p.evaluate(async () => { await document.fonts.ready; const fams = ["MK Cairo", "MK Readex", "MK Naskh", "MK Amiri", "MK Ruqaa"]; for (const f of fams) { try { await document.fonts.load("700 40px '" + f + "'", "بسم الله abc"); } catch (e) { } } });
  fs.writeFileSync(out + ".cues.json", JSON.stringify(Object.assign({ fps: FPS, W, H }, meta), null, 1));
  if (flag("--still")) { await p.evaluate(t => window.__m.seek(t), +flag("--still")); await p.screenshot({ path: out, type: /\.png$/.test(out) ? "png" : "jpeg", quality: /\.png$/.test(out) ? undefined : 92 }); await b.close(); return; }
  const n = Math.ceil(meta.total * FPS);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((ok, no) => ff.on("close", c => c ? no(new Error("ffmpeg " + c)) : ok()));
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await p.evaluate(t => window.__m.seek(t), i / FPS);
    const buf = await p.screenshot({ type: "jpeg", quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once("drain", r));
    if (i % (FPS * 5) === 0) process.stderr.write(`  إطار ${i}/${n} (${((Date.now() - t0) / 1000).toFixed(0)}ث)\n`);
  }
  ff.stdin.end(); await done;
  const pt = flag("--poster"); if (pt) { const sc = meta.scenes[0]; await p.evaluate(t => window.__m.seek(t), sc ? Math.min(sc.t0 + sc.dur - .2, sc.t0 + 2.2) : 1); await p.screenshot({ path: pt, type: "jpeg", quality: 90 }); }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
