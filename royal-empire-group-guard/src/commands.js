import { downloadContentFromMessage } from "@whiskeysockets/baileys";
import { getGroup, save, ban, unban, isBanned, warnCount, setWarn, resetWarns, setAlias } from "./store.js";
import { COMMANDS, menuText, short } from "./text.js";

const jidFromNumber = (n) => {
  const s = String(n || "").replace(/\D/g, "");
  return s ? s + "@s.whatsapp.net" : "";
};
const userFromMessage = (msg) => msg?.key?.participant || msg?.key?.remoteJid || "";
const mentionsFromMessage = (msg) => Object.values(msg?.message || {}).flatMap(v => v?.contextInfo?.mentionedJid || []);
const getTarget = (msg, args) => mentionsFromMessage(msg)[0] || jidFromNumber(args[0]);
const getTargets = (msg, args) => {
  const m = mentionsFromMessage(msg);
  if (m.length) return m;
  return args.map(jidFromNumber).filter(Boolean);
};
const mentionText = (jids) => jids.map(j => "@" + j.split("@")[0]).join(" ");
const adminIds = (meta) => (meta?.participants || []).filter(p => p.admin).map(p => p.id || p.jid || p.phoneNumber).filter(Boolean);
const memberIds = (meta) => (meta?.participants || []).map(p => p.id || p.jid || p.phoneNumber).filter(Boolean);
const isBotId = (sock, jid) => [sock.user?.id, sock.user?.lid].filter(Boolean).some(x => String(x).split("@")[0].split(":")[0] === String(jid).split("@")[0].split(":")[0]);
async function imageBufferFromMsg(message) {
  const content = message?.message || {};
  let image = content.imageMessage || content.viewOnceMessage?.message?.imageMessage ||
    content.viewOnceMessageV2?.message?.imageMessage || content.ephemeralMessage?.message?.imageMessage;
  if (!image) {
    let quoted = Object.values(content).find(v => v?.contextInfo?.quotedMessage)?.contextInfo?.quotedMessage || {};
    for (let i=0;i<4;i++) {
      if (quoted.ephemeralMessage?.message) quoted=quoted.ephemeralMessage.message;
      else if (quoted.viewOnceMessage?.message) quoted=quoted.viewOnceMessage.message;
      else if (quoted.viewOnceMessageV2?.message) quoted=quoted.viewOnceMessageV2.message;
      else break;
    }
    image = quoted.imageMessage || quoted.viewOnceMessage?.message?.imageMessage || quoted.viewOnceMessageV2?.message?.imageMessage;
  }
  if (!image) return null;
  const stream = await downloadContentFromMessage(image, "image");
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}
const reply = (sock, jid, msg, text, mentions = []) => sock.sendMessage(jid, { text, mentions }, { quoted: msg });

export async function executeCommand(ctx) {
  const { sock, jid, message, command, args, meta, sender, botAdmin, ownerNumbers, prefix } = ctx;
  const group = getGroup(jid);
  const admins = adminIds(meta);
  const members = memberIds(meta);
  const targets = getTargets(message, args);
  const target = getTarget(message, args);
  const textArgs = args.join(" ");
  const isOwner = ownerNumbers.includes(sender.split("@")[0].split(":")[0]);
  const self = sock.user?.id || sock.user?.lid || "";
  const adminsNorm = admins.map(x => String(x).split("@")[0].split(":")[0].replace(/\D/g,""));
  const senderNorm = String(sender).split("@")[0].split(":")[0].replace(/\D/g,"");
  const ownerJids = ownerNumbers.map(jidFromNumber);
  const ownerParticipantIds = (meta.participants||[]).filter(p => [p.id,p.jid,p.phoneNumber,p.lid].filter(Boolean).some(x => ownerNumbers.includes(String(x).split("@")[0].split(":")[0].replace(/\D/g,"")))).flatMap(p => [p.id,p.jid,p.phoneNumber,p.lid].filter(Boolean));
  const protectedIds = [...ownerJids, self, sock.user?.lid, ...ownerParticipantIds].filter(Boolean);
  const isProtected = (x) => protectedIds.includes(x) || protectedIds.some(p => String(p).split("@")[0].split(":")[0].replace(/\D/g,"") === String(x).split("@")[0].split(":")[0].replace(/\D/g,""));
  const safeTargets = targets.filter(t => !isProtected(t) && !adminsNorm.includes(String(t).split("@")[0].split(":")[0].replace(/\D/g,"")));
  const send = (t, mentions = []) => reply(sock, jid, message, t, mentions);
  const requireTarget = () => target || "";
  const announce = async (t, mentions = []) => sock.sendMessage(jid, { text: t, mentions });
  const remove = async (list) => {
    if (!botAdmin) return send(short.botAdmin);
    const clean = (list || []).filter(x => !isProtected(x) && !adminsNorm.includes(String(x).split("@")[0].split(":")[0].replace(/\D/g,"")));
    if (!clean.length) return send("⚠️ 𝙽𝙾 𝚂𝙰𝙵𝙴 𝚃𝙰𝚁𝙶𝙴𝚃");
    const res = await sock.groupParticipantsUpdate(jid, clean, "remove");
    const ok = (res || []).filter(x => x.status === "200" || x.status === 200);
    return send(ok.length ? short.removed : short.error);
  };
  const toggle = (key) => {
    group.enabled[key] = !group.enabled[key];
    save();
    return send((group.enabled[key] ? "🛡️ 𝙾𝙽 " : "⚪ 𝙾𝙵𝙵 ") + key.toUpperCase());
  };
  const setSchedule = (key) => {
    const time = args[0] || "";
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return send("⌚ 𝙵𝙾𝚁𝙼𝙰𝚃 • HH:MM");
    group[key] = time;
    save();
    return send("⌚ 𝚂𝙲𝙷𝙴𝙳𝚄𝙻𝙴 𝚂𝙰𝚅𝙴𝙳");
  };

  switch (command) {
    case "menu":
    case "help": return send(menuText(prefix, group.aliases));
    case "rules": return send(group.rules || "📜 𝚁𝚄𝙻𝙴𝚂 𝙽𝙾𝚃 𝚂𝙴𝚃");
    case "setrules": group.rules = textArgs; save(); return send(short.saved);
    case "command": {
      const [oldName, newName] = args;
      if (!oldName || !newName) return send("⌨️ .command old new");
      const requestedOld = oldName.replace(/^\./, "").toLowerCase();
      const canonical = COMMANDS.includes(requestedOld) ? requestedOld : Object.keys(group.aliases).find(k => group.aliases[k] === requestedOld);
      if (!canonical) return send(short.notFound);
      const alias = newName.replace(/^\./, "").toLowerCase();
      if (!/^[a-z0-9_-]{2,24}$/.test(alias) || (COMMANDS.includes(alias) && alias !== canonical) || Object.values(group.aliases).some(x => x === alias && group.aliases[canonical] !== alias)) return send("⚠️ 𝙽𝙰𝙼𝙴 𝙸𝙽 𝚄𝚂𝙴");
      if (alias === canonical) { setAlias(jid, canonical, null); return send("⌨️ 𝙽𝙰𝙼𝙴 𝚁𝙴𝚂𝚃𝙾𝚁𝙴𝙳 • ." + canonical); }
      setAlias(jid, canonical, alias);
      return send("⌨️ ." + (group.aliases[canonical] || canonical) + " → ." + alias);
    }
    case "kick": return remove(targets);
    case "add": {
      if (!botAdmin) return send(short.botAdmin);
      if (!targets.length) return send("⌨️ .add number");
      const good = targets.filter(t => !isBanned(jid, t));
      if (!good.length) return send("⛔ 𝙱𝙰𝙽𝙽𝙴𝙳");
      try { await sock.groupParticipantsUpdate(jid, good, "add"); return send("➕ 𝙰𝙳𝙳 𝚂𝙴𝙽𝚃"); } catch { return send(short.error); }
    }
    case "promote": {
      if (!botAdmin) return send(short.botAdmin);
      if (!targets.length) return send("⌨️ .promote @member");
      try { await sock.groupParticipantsUpdate(jid, targets, "promote"); return send("⬆️ 𝙿𝚁𝙾𝙼𝙾𝚃𝙴𝙳"); } catch { return send(short.error); }
    }
    case "demote": {
      if (!botAdmin) return send(short.botAdmin);
      if (!targets.length) return send("⌨️ .demote @admin");
      const demoteTargets = targets.filter(x => adminsNorm.includes(String(x).split("@")[0].split(":")[0].replace(/\D/g,"")) && !isProtected(x) && String(x).split("@")[0].split(":")[0].replace(/\D/g,"") !== senderNorm); if (!demoteTargets.length) return send("⚠️ 𝙽𝙾 𝚂𝙰𝙵𝙴 𝙰𝙳𝙼𝙸𝙽"); try { await sock.groupParticipantsUpdate(jid, demoteTargets, "demote"); return send("⬇️ 𝙳𝙴𝙼𝙾𝚃𝙴𝙳"); } catch { return send(short.error); }
    }
    case "promoteall": {
      if (!botAdmin) return send(short.botAdmin);
      const list = members.filter(x => !adminsNorm.includes(String(x).split("@")[0].split(":")[0].replace(/\D/g,"")) && !isProtected(x));
      if (!list.length) return send("👑 𝙽𝙾 𝙼𝙴𝙼𝙱𝙴𝚁𝚂");
      try { await sock.groupParticipantsUpdate(jid, list, "promote"); return send("⬆️ 𝙰𝙻𝙻 𝙿𝚁𝙾𝙼𝙾𝚃𝙴𝙳"); } catch { return send(short.error); }
    }
    case "demoteall":
    case "demotealladmins": {
      if (!botAdmin) return send(short.botAdmin);
      const list = admins.filter(x => !isProtected(x) && String(x).split("@")[0].split(":")[0].replace(/\D/g,"") !== senderNorm);
      if (!list.length) return send("👑 𝙽𝙾 𝚂𝙰𝙵𝙴 𝙰𝙳𝙼𝙸𝙽𝚂");
      try { await sock.groupParticipantsUpdate(jid, list, "demote"); return send("⬇️ 𝙰𝙳𝙼𝙸𝙽𝚂 𝙳𝙴𝙼𝙾𝚃𝙴𝙳"); } catch { return send(short.error); }
    }
    case "kickall": return remove(members.filter(x => !adminsNorm.includes(String(x).split("@")[0].split(":")[0].replace(/\D/g,"")) && !isProtected(x)));
    case "findfriends":
    case "find": {
      const q = textArgs.toLowerCase();
      if (!q) return send("⌨️ 𝚂𝙴𝙰𝚁𝙲𝙷 𝙽𝙰𝙼𝙴/𝙽𝚄𝙼𝙱𝙴𝚁");
      const found = (meta.participants || []).filter(p => {
        const jid0 = p.id || p.jid || p.phoneNumber || "";
        const name = (p.name || p.notify || p.verifiedName || "").toLowerCase();
        return name.includes(q) || jid0.split("@")[0].includes(q.replace(/\D/g, ""));
      }).slice(0, 25);
      if (!found.length) return send(short.notFound);
      return send("🔎 𝙵𝙾𝚄𝙽𝙳\n" + found.map(p => (p.name || p.notify || p.id || p.jid || "").toString()).join("\n"));
    }
    case "ban": {
      if (!target) return send("⌨️ .ban @member");
      if (adminsNorm.includes(String(target).split("@")[0].split(":")[0].replace(/\D/g,"")) || isProtected(target)) return send("🔒 𝙰𝙳𝙼𝙸𝙽 𝙿𝚁𝙾𝚃𝙴𝙲𝚃𝙴𝙳");
      ban(jid, target);
      if (!botAdmin) return send("⛔ 𝙱𝙰𝙽 𝚂𝙰𝚅𝙴𝙳 • 𝙱𝙾𝚃 𝙽𝙴𝙴𝙳𝚂 𝙰𝙳𝙼𝙸𝙽");
      try { const result=await sock.groupParticipantsUpdate(jid, [target], "remove"); const ok=(result||[]).some(x=>x.status===200||x.status==="200"); return send(ok ? "⛔ 𝙱𝙰𝙽𝙽𝙴𝙳 • 𝚁𝙴𝙼𝙾𝚅𝙴𝙳" : "⚠️ 𝙱𝙰𝙽 𝚂𝙰𝚅𝙴𝙳 • 𝙺𝙸𝙲𝙺 𝙵𝙰𝙸𝙻𝙴𝙳"); } catch { return send("⚠️ 𝙱𝙰𝙽 𝚂𝙰𝚅𝙴𝙳 • 𝙺𝙸𝙲𝙺 𝙵𝙰𝙸𝙻𝙴𝙳"); }
    }
    case "unban": if (!target) return send("⌨️ .unban @member"); unban(jid, target); return send("✅ 𝚄𝙽𝙱𝙰𝙽𝙽𝙴𝙳");
    case "listban": return send("⛔ 𝙱𝙰𝙽𝙻𝙸𝚂𝚃\n" + (group.bans.length ? group.bans.map(x => "• " + x.split("@")[0]).join("\n") : "𝙴𝙼𝙿𝚃𝚈"));
    case "warn": {
      if (!target) return send("⌨️ .warn @member");
      const n = warnCount(jid, target) + 1;
      setWarn(jid, target, Math.min(n, 3));
      return send("⚠️ 𝚆𝙰𝚁𝙽 " + Math.min(n, 3) + "/𝟹");
    }
    case "unwarn": if (!target) return send("⌨️ .unwarn @member"); setWarn(jid, target, warnCount(jid, target) - 1); return send("⚠️ 𝚆𝙰𝚁𝙽 𝚁𝙴𝙳𝚄𝙲𝙴𝙳");
    case "listwarn": {
      const entries = Object.entries(group.warnings || {}).filter(([, n]) => n > 0);
      return send("⚠️ 𝚆𝙰𝚁𝙽𝙸𝙽𝙶𝚂\n" + (entries.length ? entries.map(([u, n]) => u.split("@")[0] + " • " + n + "/3").join("\n") : "𝙽𝙾 𝚆𝙰𝚁𝙽𝙸𝙽𝙶𝚂"));
    }
    case "resetwarns": resetWarns(jid, target); return send("♻️ 𝚁𝙴𝚂𝙴𝚃");
    case "autolink": return toggle("antilink");
    case "antilink": case "antifwd": case "antibot": case "antigroupmention": case "antispam": case "antitag":
    case "antibadword": case "antipromote": case "antidemote": case "flood": case "antidelete":
    case "antigroupstatus": case "antiaudio": return toggle(command);
    case "antibadwords": {
      const mode = (args[0] || "list").toLowerCase(), word = args.slice(1).join(" ").toLowerCase().trim();
      if (mode === "list") return send("🤬 𝙱𝙰𝙳𝚆𝙾𝚁𝙳𝚂\n" + (group.badWords.length ? group.badWords.join(", ") : "𝙴𝙼𝙿𝚃𝚈"));
      if (!word) return send("⌨️ .antibadwords add word");
      if (mode === "add") { for (const w of word.split(",").map(x=>x.trim()).filter(Boolean)) if (!group.badWords.includes(w)) group.badWords.push(w); }
      else if (mode === "remove" || mode === "del") { const removeSet = new Set(word.split(",").map(x=>x.trim())); group.badWords = group.badWords.filter(x => !removeSet.has(x)); }
      else return send("⌨️ add/remove/list");
      save(); return send(short.saved);
    }
    case "mtag": {
      const q = args.shift()?.toLowerCase() || "";
      const text = args.join(" ") || " ";
      if (!q) return send("⌨️ .mtag name message");
      const list = (meta.participants || []).filter(p => (p.name || p.notify || "").toLowerCase().includes(q)).map(p => p.id || p.jid).filter(Boolean);
      if (!list.length) return send(short.notFound);
      return announce(text + "\n" + mentionText(list), list);
    }
    case "mention": {
      if (!targets.length) return send("⌨️ .mention @member message");
      return announce(textArgs || "👀", targets);
    }
    case "tagall":
    case "grouptag": {
      const text = textArgs || "📢 𝙶𝚁𝙾𝚄𝙿 𝙼𝙴𝙽𝚃𝙸𝙾𝙽";
      return announce(text + "\n" + mentionText(members), members);
    }
    case "hidetag": return announce(textArgs || " ", members);
    case "tagadmins": return announce(textArgs || "📢 𝙰𝙳𝙼𝙸𝙽𝚂", admins);
    case "announce": case "announcement": {
      group.announcement = textArgs; save();
      if (!textArgs) return send("⌨️ .announcement message");
      return announce("📢 𝙰𝙽𝙽𝙾𝚄𝙽𝙲𝙴\n" + textArgs);
    }
    case "open": if (!botAdmin) return send(short.botAdmin); try { await sock.groupSettingUpdate(jid, "not_announcement"); return send("🔓 𝙶𝚁𝙾𝚄𝙿 𝙾𝙿𝙴𝙽"); } catch { return send(short.error); }
    case "close": if (!botAdmin) return send(short.botAdmin); try { await sock.groupSettingUpdate(jid, "announcement"); return send("🔒 𝙶𝚁𝙾𝚄𝙿 𝙲𝙻𝙾𝚂𝙴𝙳"); } catch { return send(short.error); }
    case "opentime": return setSchedule("openTime");
    case "closetime": return setSchedule("closeTime");
    case "setgcname": if (!textArgs) return send("⌨️ .setgcname name"); try { await sock.groupUpdateSubject(jid, textArgs); return send(short.saved); } catch { return send(short.error); }
    case "setgcdesc": if (!textArgs) return send("⌨️ .setgcdesc text"); try { await sock.groupUpdateDescription(jid, textArgs); return send(short.saved); } catch { return send(short.error); }
    case "setgcpp": {
      if (!botAdmin) return send(short.botAdmin);
      try { const buf = await imageBufferFromMsg(message); if (!buf) return send("🖼️ 𝚁𝙴𝙿𝙻𝚈 𝚃𝙾 𝙰𝙽 𝙸𝙼𝙰𝙶𝙴"); await sock.updateProfilePicture(jid, buf); return send(short.saved); } catch { return send(short.error); }
    }
    case "delgcpp": if (!botAdmin) return send(short.botAdmin); try { if (!sock.removeProfilePicture) return send(short.error); await sock.removeProfilePicture(jid); return send(short.saved); } catch { return send(short.error); }
    case "getlink": try { const code = await sock.groupInviteCode(jid); return send("🔗 https://chat.whatsapp.com/" + code); } catch { return send(short.error); }
    case "revoke": if (!botAdmin) return send(short.botAdmin); try { await sock.groupRevokeInvite(jid); return send("🔗 𝙻𝙸𝙽𝙺 𝚁𝙴𝚅𝙾𝙺𝙴𝙳"); } catch { return send(short.error); }
    case "acceptall": case "rejectall": {
      if (!botAdmin) return send(short.botAdmin);
      const action = command === "acceptall" ? "approve" : "reject";
      try {
        const requests = await sock.groupRequestParticipantsList(jid);
        const ids = (requests || []).map(x => x.jid || x.id).filter(Boolean);
        if (!ids.length) return send("📨 𝙽𝙾 𝚁𝙴𝚀𝚄𝙴𝚂");
        for (const batch of chunk(ids, 10)) await sock.groupRequestParticipantsUpdate(jid, batch, action);
        return send("📨 𝚁𝙴𝚀𝚄𝙴𝚂 " + action.toUpperCase());
      } catch { return send(short.error); }
    }
    case "gcinfo": {
      return send("ℹ️ 𝙶𝚁𝙾𝚄𝙿\n" + (meta.subject || "Group") + "\n👥 " + members.length + "\n👑 " + admins.length + "\n🆔 " + jid);
    }
    case "groupid": return send("🆔 " + jid);
    case "listmembers": return send("👥 𝙼𝙴𝙼𝙱𝙴𝚁𝚂 (" + members.length + ")\n" + members.slice(0, 100).map(x => "• " + x.split("@")[0]).join("\n"));
    case "admins": return send("👑 𝙰𝙳𝙼𝙸𝙽𝚂\n" + admins.map(x => "• " + x.split("@")[0]).join("\n"));
    case "pin": case "unpin": {
      const context=Object.values(message?.message||{}).find(v=>v?.contextInfo)?.contextInfo;
      const key=context?.stanzaId ? {remoteJid:jid,id:context.stanzaId,participant:context.participant,fromMe:context.participant===sock.user?.id} : null;
      if(!key) return send("↩️ 𝚁𝙴𝙿𝙻𝚈 𝚃𝙾 𝙼𝙴𝚂𝚂𝙰𝙶𝙴");
      try { await sock.sendMessage(jid, { pin: { key, type: command === "pin" ? 1 : 2, time: command === "pin" ? 86400 : 0 } }); return send("📌 𝙿𝙸𝙽 𝚁𝙴𝚀𝚄𝙴𝚂𝚃 𝚂𝙴𝙽𝚃"); } catch { return send(short.error); }
    }
    case "poll": {
      const parts = textArgs.split("|").map(x => x.trim()).filter(Boolean);
      if (parts.length < 3) return send("⌨️ .poll Question | option | option");
      try { await sock.sendMessage(jid, { poll: { name: parts[0], values: parts.slice(1).slice(0, 12), selectableCount: 1 } }); return send("📊 𝙿𝙾𝙻𝙻 𝚂𝙴𝙽𝚃"); } catch { return send(short.error); }
    }
    case "creategc": {
      if (!textArgs || !targets.length) return send("⌨️ .creategc group name @members");
      const title = args.filter(x => !x.startsWith("@")).join(" ").slice(0, 100) || "Royal Empire Group";
      try { const result = await sock.groupCreate(title, targets); return send("👥 𝙶𝚁𝙾𝚄𝙿 𝙲𝚁𝙴𝙰𝚃𝙴𝙳\n" + (result?.id || "")); } catch { return send(short.error); }
    }
    case "left": try { await sock.groupLeave(jid); return send("👋 𝙻𝙴𝙰𝚅𝙸𝙽𝙶"); } catch { return send(short.error); }
    case "listactive": {
      const active = Object.entries(group.active || {}).sort((a,b) => b[1].at - a[1].at).slice(0, 30);
      return send("🟢 𝙰𝙲𝚃𝙸𝚅𝙴\n" + (active.length ? active.map(([u,i]) => u.split("@")[0] + " • " + new Date(i.at).toLocaleString()).join("\n") : "𝙽𝙾 𝙳𝙰𝚃𝙰"));
    }
    case "mute-gc": if (!botAdmin) return send(short.botAdmin); try { await sock.groupSettingUpdate(jid, "announcement"); return send("🔇 𝙶𝚁𝙾𝚄𝙿 𝙼𝚄𝚃𝙴𝙳"); } catch { return send(short.error); }
    case "unmute-gc": if (!botAdmin) return send(short.botAdmin); try { await sock.groupSettingUpdate(jid, "not_announcement"); return send("🔊 𝙶𝚁𝙾𝚄𝙿 𝚄𝙽𝙼𝚄𝚃𝙴𝙳"); } catch { return send(short.error); }
    case "report": {
      if (!textArgs.trim()) return send("⌨️ .report message");
      if (!group.reports) group.reports = [];
      group.reports.push({ by: sender, text: textArgs, at: Date.now() }); group.reports = group.reports.slice(-50); save();
      const adminTags = mentionText(admins);
      return announce("🚩 𝚁𝙴𝙿𝙾𝚁𝚃\n@" + sender.split("@")[0] + "\n" + textArgs + "\n👑 " + adminTags, [sender, ...admins]);
    }
    case "event": { const parts=textArgs.split("|").map(x=>x.trim()); group.event=parts[0]||""; group.eventDate=parts[1]||""; save(); return send("📅 𝙴𝚅𝙴𝙽𝚃 𝚂𝙰𝚅𝙴𝙳"); }
    case "eventinfo": return send("📅 𝙴𝚅𝙴𝙽𝚃\n" + (group.event || "𝙽𝙾 𝙴𝚅𝙴𝙽𝚃 𝚂𝙴𝚃") + (group.eventDate ? "\n🗓️ " + group.eventDate : ""));
    case "online": return send("🟢 𝙾𝙽𝙻𝙸𝙽𝙴\n⏱️ " + Math.floor(process.uptime()/60) + "m");
    case "contact": return send("📞 𝙶𝚁𝙾𝚄𝙿 𝙶𝚄𝙰𝚁𝙳\n" + (ownerNumbers.length ? ownerNumbers.join("\n") : "𝙾𝚆𝙽𝙴𝚁 𝙽𝚄𝙼𝙱𝙴𝚁 𝙽𝙾𝚃 𝚂𝙴𝚃"));
    default: return send(short.notFound);
  }
}
function chunk(arr, size) { const out=[]; for(let i=0;i<arr.length;i+=size) out.push(arr.slice(i,i+size)); return out; }
