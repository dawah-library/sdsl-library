// The source inventory is policy, not a recoverable cache. Change the required IDs only with an approved source removal.
const fs = require('node:fs');
const required = require('./source-config-required.json');
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isFb = s => s.type === 'facebook';
function validateSourceConfig(conf) {
  if (!isObject(conf) || !Array.isArray(conf.sources) || conf.sources.length === 0) throw new Error('source inventory is empty or invalid');
  const byId = new Map();
  for (const s of conf.sources) {
    if (!isObject(s) || typeof s.id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(s.id) || byId.has(s.id)) throw new Error('source inventory has an invalid or duplicate ID');
    byId.set(s.id, s);
  }
  for (const type of ['web', 'facebook']) {
    const missing = required[type].filter(id => !byId.has(id) || isFb(byId.get(id)) !== (type === 'facebook'));
    if (missing.length) throw new Error(`source inventory missing ${type} IDs: ${missing.join(', ')}`);
  }
  return conf;
}
function loadSourceConfig(file) {
  let conf;
  try { conf = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { throw new Error('cannot read or parse source inventory', { cause: error }); }
  return validateSourceConfig(conf);
}
function readFbImportState(file) {
  let store;
  try { store = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return { v: 1, states: Object.create(null) }; throw new Error('cannot read or parse Facebook import state', { cause: error }); }
  if (!isObject(store) || store.v !== 1 || !isObject(store.states) || Object.values(store.states).some(s => !isObject(s))) throw new Error('invalid Facebook import state');
  return { v: 1, states: Object.assign(Object.create(null), store.states) };
}
function mergeFbState(current, recorded) {
  if (!isObject(recorded)) return current;
  if (!isObject(current)) return recorded;
  const [older, newer] = (current.lastRun || '') > (recorded.lastRun || '') ? [recorded, current] : [current, recorded];
  return { ...older, ...newer, seen: [...new Set([...(older.seen || []), ...(newer.seen || [])])].slice(-5000) };
}
function saveJson(file, data, indent) {
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, indent));
  fs.renameSync(tmp, file);
}
module.exports = { validateSourceConfig, loadSourceConfig, readFbImportState, mergeFbState, saveJson };
