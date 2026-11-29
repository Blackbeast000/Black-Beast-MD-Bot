import fs from "node:fs";
import path from "node:path";
const dataDir = path.resolve(process.env.DATA_DIR || "./data");
const filePath = path.join(dataDir, "settings.json");
const defaults = {
  enabled: {
    antilink: true, antifwd: true, antibot: true, antigroupmention: true,
    antispam: true, antitag: true, antibadword: true, antipromote: true,
    antidemote: true, flood: true, antidelete: true, antigroupstatus: true, antiaudio: true
  },
  warnings: {}, bans: [], badWords: ["fuck","fucking","shit","bitch","bastard","asshole","motherfucker","dick","pussy","cunt","idiot","stupid"], aliases: {}, rules: "", announcement: "",
  event: "", eventDate: "", openTime: "", closeTime: "", active: {}, welcome: false
};
function cloneDefaults() { return JSON.parse(JSON.stringify(defaults)); }
let state = {};
try { fs.mkdirSync(dataDir, { recursive: true }); state = JSON.parse(fs.readFileSync(filePath, "utf8")); }
catch { state = { groups: {} }; }
if (!state.groups || typeof state.groups !== "object") state.groups = {};
export function save() {
  fs.mkdirSync(dataDir, { recursive: true });
  const tmp = filePath + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, filePath);
}
export function listGroupJids() { return Object.keys(state.groups); }
export function getGroup(jid) {
  if (!state.groups[jid]) state.groups[jid] = cloneDefaults();
  const group = state.groups[jid];
  group.enabled = { ...defaults.enabled, ...(group.enabled || {}) };
  for (const key of Object.keys(defaults)) if (!(key in group)) group[key] = cloneDefaults()[key];
  return group;
}
export function warnCount(jid, user) { return Number(getGroup(jid).warnings[user] || 0); }
export function setWarn(jid, user, amount) {
  const g = getGroup(jid); g.warnings[user] = Math.max(0, Number(amount) || 0);
  if (!g.warnings[user]) delete g.warnings[user]; save(); return warnCount(jid, user);
}
export function addWarn(jid, user) { const n = warnCount(jid, user) + 1; setWarn(jid, user, n); return n; }
export function resetWarns(jid, user) { const g = getGroup(jid); if (user) delete g.warnings[user]; else g.warnings = {}; save(); }
export function isBanned(jid, user) { return getGroup(jid).bans.includes(user); }
export function ban(jid, user) { const g = getGroup(jid); if (!g.bans.includes(user)) g.bans.push(user); save(); }
export function unban(jid, user) { const g = getGroup(jid); g.bans = g.bans.filter(x => x !== user); save(); }
export function setAlias(jid, canonical, alias) { const g = getGroup(jid); if (!alias) delete g.aliases[canonical]; else g.aliases[canonical] = alias.toLowerCase().replace(/^\./, ""); save(); }
export function resolveCommand(jid, requested, commands) {
  const aliases = getGroup(jid).aliases || {}; const name = requested.toLowerCase().replace(/^\./, "");
  for (const canonical of commands) { if (canonical === name) return aliases[canonical] ? null : canonical; if (aliases[canonical] === name) return canonical; }
  return null;
}
export function trackActivity(jid, user, text) {
  const g = getGroup(jid); g.active[user] = { at: Date.now(), text: String(text || "").slice(0, 60) };
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  for (const [id, info] of Object.entries(g.active)) if (!info?.at || info.at < cutoff) delete g.active[id];
}
