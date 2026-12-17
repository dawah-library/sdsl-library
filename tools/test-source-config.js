const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile, spawnSync } = require('node:child_process');
const { promisify } = require('node:util');
const http = require('node:http');
const required = require('./source-config-required.json');
const { validateSourceConfig, mergeFbState } = require('./source-config.js');
const makeRows = () => [...required.web.map(id => ({id, type: 'html', on: false})), ...required.facebook.map(id => ({id, type: 'facebook', on: false}))];
function fixture(t, content) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'source-config-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'tools')); fs.mkdirSync(path.join(dir, 'data'));
  for (const f of ['source-config.js','source-config-required.json','source-import.js','fb-harvest.js','fb-author.js','page-date.js']) fs.copyFileSync(path.join(__dirname,f),path.join(dir,'tools',f));
  const d = f => path.join(dir, 'data', f);
  if (content !== null) fs.writeFileSync(d('sources.json'), content);
  const snap = () => Object.fromEntries(fs.readdirSync(path.join(dir,'data')).map(f=>[f,fs.readFileSync(d(f),'utf8')]));
  const env = { PATH: process.env.PATH, FB_TOKENS: '', FB_PAGE_TOKEN: '', GITHUB_EVENT_NAME: 'workflow_dispatch' };
  const run = (f, ...args) => spawnSync(process.execPath, [path.join(dir,'tools',f), ...args], {cwd:dir, env, encoding:'utf8', timeout:7000});
  const arun = (f, ...args) => promisify(execFile)(process.execPath, [path.join(dir,'tools',f), ...args], {cwd:dir, env, encoding:'utf8', timeout:7000});
  return {d, snap, run, arun};
}
for (const [label, value, error] of [
  ['unreadable/missing', null, /cannot read or parse/], ['corrupt', '{bad', /cannot read or parse/],
  ['empty', '{"sources":[]}', /empty or invalid/],
  ['missing web', JSON.stringify({sources:makeRows().slice(1)}), /missing web IDs/],
  ['missing Facebook', JSON.stringify({sources:makeRows().slice(0,-1)}), /missing facebook IDs/],
]) test(`both jobs fail without writing for ${label} inventory`, t => {
  const f = fixture(t,value), before=f.snap();
  for (const args of [['source-import.js','fb'],['source-import.js','web'],['fb-harvest.js']]) {
    const r = f.run(...args); assert.equal(r.status,1,r.stderr); assert.match(r.stderr,error); assert.deepEqual(f.snap(),before);
  }
});
test('duplicate and reclassified IDs fail', () => {
  const rows = makeRows();
  assert.throws(() => validateSourceConfig({sources:[...rows,rows[0]]}), /duplicate/);
  assert.throws(() => validateSourceConfig({sources:[{...rows[0],type:'facebook'},...rows.slice(1)]}), /missing web IDs/);
});
test('Facebook persists runtime separately and leaves source settings and web projection byte-identical', t => {
  const rows = makeRows(), row = rows.find(x => x.type === 'facebook'); Object.assign(row,{on:true,fb:'test',state:{seen:['prior'],lastRun:'2026-12-01T00:00:00Z'}});
  const input = JSON.stringify({sources:rows},null,1), f = fixture(t,input);
  fs.writeFileSync(f.d('ithra-sources.json'),'sentinel'); fs.writeFileSync(f.d('fb-inbox.json'),'{"items":[]}');
  const r=f.run('source-import.js','fb'); assert.equal(r.status,0,r.stderr);
  const state=JSON.parse(fs.readFileSync(f.d('fb-import-state.json'),'utf8'));
  assert.deepEqual(state.states[row.id].seen,['prior']); assert.ok(state.states[row.id].lastRun > row.state.lastRun);
  assert.equal(fs.readFileSync(f.d('sources.json'),'utf8'),input); assert.equal(fs.readFileSync(f.d('ithra-sources.json'),'utf8'),'sentinel');
  const results=JSON.parse(r.stdout.trim().split('\n').at(-1)); assert.equal(results.length,49); assert.ok(results.every(x=>required.facebook.includes(x.id)));
});
test('web mode does not schedule Facebook sources or touch Facebook state', t => {
  const f=fixture(t, JSON.stringify({sources:makeRows()})); fs.writeFileSync(f.d('fb-import-state.json'),'preserve verbatim');
  const r=f.run('source-import.js','web'); assert.equal(r.status,0,r.stderr);
  const results=JSON.parse(r.stdout.trim().split('\n').at(-1)); assert.equal(results.length,32); assert.ok(results.every(x=>required.web.includes(x.id)));
  assert.equal(fs.readFileSync(f.d('fb-import-state.json'),'utf8'),'preserve verbatim');
});
test('migrated Facebook state preserves known IDs and prefers fresher observations', () => {
  assert.deepEqual(mergeFbState({seen:['a','b'],lastRun:'2026-12-16',links:5},{seen:['b','c'],lastRun:'2026-12-17',links:3}),{seen:['a','b','c'],lastRun:'2026-12-17',links:3});
});
test('web mode reaches a restored enabled web source and captures the result with ordinary permission rules', async t => {
  let calls = 0;
  const server = http.createServer((req, res) => {
    calls++;
    if (!req.url.startsWith('/wp-json/wp/v2/posts?')) { res.writeHead(404); res.end(); return; }
    const origin = `http://127.0.0.1:${server.address().port}`;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify([{id:730, date:'2026-12-17', link:origin+'/review/730', title:{rendered:'عنوان تجربة معزولة'}, content:{rendered:'<p>'+'محتوى اختبار محلي لا يمثل مادة منشورة. '.repeat(30)+'</p>'}}]));
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => server.close());
  const rows=makeRows(), row=rows[0]; Object.assign(row,{on:true,base:`http://127.0.0.1:${server.address().port}`,perm:'link',minChars:20});
  const f=fixture(t, JSON.stringify({sources:rows}));
  const r=await f.arun('source-import.js','web'); const results=JSON.parse(r.stdout.trim().split('\n').at(-1));
  assert.equal(calls,1); assert.deepEqual(results.find(x=>x.id===row.id),{id:row.id,added:1,skipped:0,errs:0});
  assert.equal(JSON.parse(fs.readFileSync(f.d('import-review.json'),'utf8')).items[0].text,'');
});
