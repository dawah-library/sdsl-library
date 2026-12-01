// مؤقت مراقبة dawahlibrary.org على Cloudflare Workers (مجاني): كل ٥ دقائق يفحص النطاق وwww والقشرة وعامل الخدمة والفهرس،
// بثلاث محاولات متباعدة، فإن سقط شيء (أو عاد بعد سقوط) شغّل uptime.yml الذي يرسل التنبيه ويمنع التكرار.
// GET على عنوان الـWorker يفحص حيًّا ويعيد JSON (للتحقق بالعين). لا يخزن شيئًا ولا يطبع أسرارًا.
const HOSTS = ["dawahlibrary.org", "www.dawahlibrary.org"];
const CHECKS = [["/", 'id="app"'], ["/sw.js", "sdsl-v"], ["/app.js", "use strict"], ["/data/catalog-v.json", '"v"']];
const REPO = "dawah-library/sdsl-library";
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function one(host, path, needle) {
  let code = 0;
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(`https://${host}${path}?up=${Math.random().toString(36).slice(2)}`, { cf: { cacheTtl: 0 }, headers: { "user-agent": "dawah-uptime-worker/1.0" }, signal: AbortSignal.timeout(15000) });
      code = r.status;
      if (r.status === 200 && (!needle || (await r.text()).includes(needle))) return { ok: true, code };
    } catch (e) { code = 0; }
    if (t < 2) await sleep(15000);
  }
  return { ok: false, code };
}

async function probe() {
  const jobs = [];
  for (const h of HOSTS) for (const [p, n] of CHECKS) jobs.push(one(h, p, n).then(r => ({ url: h + p, ...r })));
  const res = await Promise.all(jobs);
  return { at: new Date().toISOString(), down: res.some(x => !x.ok), bad: res.filter(x => !x.ok).map(x => `${x.url}(${x.code})`), results: res };
}

async function gh(env, path, init) {
  return fetch("https://api.github.com/repos/" + REPO + path, { ...init, headers: { authorization: "Bearer " + env.GH_TOKEN, accept: "application/vnd.github+json", "user-agent": "dawah-uptime-worker", "x-github-api-version": "2022-11-28" } });
}

async function run(env) {
  const p = await probe();
  if (!env.GH_TOKEN) return { ...p, dispatched: "no-token" };
  const r = await gh(env, "/actions/workflows/uptime.yml/runs?per_page=1");
  const last = r.ok ? ((await r.json()).workflow_runs || [])[0] : null;
  const busy = last && last.status !== "completed";
  const wasFailing = last && last.status === "completed" && last.conclusion === "failure";
  let dispatched = "none";
  if ((p.down || wasFailing) && !busy) {
    const d = await gh(env, "/actions/workflows/uptime.yml/dispatches", { method: "POST", body: JSON.stringify({ ref: "main" }) });
    dispatched = d.status === 204 ? "ok" : "http-" + d.status;
  } else if (busy) dispatched = "busy";
  return { ...p, dispatched };
}

export default {
  async scheduled(ev, env, ctx) { ctx.waitUntil(run(env).then(x => console.log(JSON.stringify({ at: x.at, down: x.down, bad: x.bad, dispatched: x.dispatched })))); },
  async fetch(req, env) { const p = await probe(); let gh_access = "no-token"; if (env.GH_TOKEN) { const r = await gh(env, "/actions/workflows/uptime.yml/runs?per_page=1"); gh_access = r.ok ? "ok" : "http-" + r.status; } return new Response(JSON.stringify({ worker: "dawah-uptime", cron: "*/5", gh_access, ...p }, null, 1), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } }); },
};
