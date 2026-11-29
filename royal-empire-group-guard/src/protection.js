import { getGroup, addWarn, warnCount, isBanned, save } from "./store.js";

const burst = new Map();
const repeat = new Map();
const lastNotice = new Map();

function unwrap(m) {
  let x = m || {};
  for (let i=0;i<5;i++) {
    if (x.ephemeralMessage?.message) x=x.ephemeralMessage.message;
    else if (x.viewOnceMessage?.message) x=x.viewOnceMessage.message;
    else if (x.viewOnceMessageV2?.message) x=x.viewOnceMessageV2.message;
    else if (x.documentWithCaptionMessage?.message) x=x.documentWithCaptionMessage.message;
    else break;
  }
  return x;
}
export function textOf(message) {
  const m=unwrap(message?.message);
  return m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption ||
    m.videoMessage?.caption || m.documentMessage?.caption || m.buttonsResponseMessage?.selectedDisplayText ||
    m.listResponseMessage?.title || m.templateButtonReplyMessage?.selectedDisplayText || "";
}
function forwarded(m) {
  const obj=unwrap(m?.message);
  return Object.values(obj).some(v=>v?.contextInfo?.isForwarded || v?.contextInfo?.forwardingScore > 0);
}
function hasAudio(m) {
  const obj=unwrap(m?.message);
  return Boolean(obj.audioMessage || obj.ptvMessage?.audioMessage);
}
function hasGroupStatus(m) {
  const obj=unwrap(m?.message);
  return Boolean(obj.groupStatusMessage || obj.groupStatusMessageV2 || obj.statusMentionMessage);
}
const linkPattern=/(https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/|t\.me\/|telegram\.me\/|bit\.ly\/|tinyurl\.com\/|\b[a-z0-9][a-z0-9-]*\.(com|net|org|io|co|me|info|biz|xyz|app|dev|ng|uk|site|online|store|link|live|tech|ai|gg|tv|edu|gov)\b)/i;
function numberId(jid) { return String(jid||"").split("@")[0].split(":")[0].replace(/\D/g,""); }
function isAdmin(meta, sender, owners) {
  const ids=[numberId(sender)];
  if (owners.some(n=>ids.includes(numberId(n)))) return true;
  return (meta?.participants||[]).some(p=>p.admin && [p.id,p.jid,p.phoneNumber,p.lid].filter(Boolean).some(x=>numberId(x)===ids[0]));
}
function classify(sock, msg, meta, group, owners) {
  const txt=textOf(msg), lower=txt.toLowerCase(), sender=msg.key?.participant || "";
  const raw=unwrap(msg.message);
  const mentions=Object.values(raw).flatMap(v=>v?.contextInfo?.mentionedJid||[]);
  if (group.enabled.antilink && linkPattern.test(txt)) return "link";
  if (group.enabled.antifwd && forwarded(msg)) return "forward";
  if (group.enabled.antiaudio && hasAudio(msg)) return "audio";
  if (group.enabled.antigroupstatus && hasGroupStatus(msg)) return "group status";
  if (group.enabled.antibot && /\b(bot|autobot|spambot)\b/i.test(msg.pushName||"")) return "bot-like name";
  if (group.enabled.antibadword && (group.badWords||[]).some(w=>w && lower.includes(w.toLowerCase()))) return "bad word";
  if (group.enabled.antigroupmention && (/@all\b|@everyone\b/i.test(txt) || mentions.length >= 8)) return "group mention";
  if (group.enabled.antitag && mentions.length >= 6) return "excessive tags";
  const key=msg.key?.remoteJid+"|"+sender, now=Date.now();
  const arr=burst.get(key)||[]; arr.push(now);
  while(arr.length && now-arr[0]>8000) arr.shift();
  burst.set(key,arr);
  const normalized=lower.replace(/\s+/g," ").trim();
  if (normalized) {
    const r=repeat.get(key)||{text:"",times:0,at:now};
    if (r.text===normalized && now-r.at<20000) r.times++; else {r.text=normalized;r.times=1;}
    r.at=now; repeat.set(key,r);
    if (group.enabled.antispam && r.times>=4) return "spam";
  }
  if (group.enabled.flood && arr.length>=9) return "flood";
  if (group.enabled.antispam && arr.length>=6) return "spam";
  return "";
}
async function deleteMessage(sock, jid, key) {
  try { await sock.sendMessage(jid,{delete:key}); return true; } catch { return false; }
}
async function kick(sock, jid, sender) {
  try {
    const result=await sock.groupParticipantsUpdate(jid,[sender],"remove");
    return Array.isArray(result) && result.some(x=>x.status===200 || x.status==="200");
  } catch { return false; }
}
export async function handleProtection(sock, msg, meta, owners) {
  const jid=msg.key?.remoteJid, sender=msg.key?.participant;
  if (!jid?.endsWith("@g.us") || !sender || msg.key?.fromMe) return false;
  const group=getGroup(jid);
  if (isAdmin(meta,sender,owners)) return false;
  if (isBanned(jid,sender)) {
    const removed=await kick(sock,jid,sender);
    if (removed) await sock.sendMessage(jid,{text:"⛔ 𝙱𝙰𝙽𝙽𝙴𝙳 • 𝚁𝙴𝙼𝙾𝚅𝙴𝙳"});
    return true;
  }
  const reason=classify(sock,msg,meta,group,owners);
  if (!reason) return false;
  const key=jid+"|"+sender;
  const now=Date.now();
  if (reason==="spam" || reason==="flood") {
    if (now-(lastNotice.get(key)||0)<10000) {
      await deleteMessage(sock,jid,msg.key);
      return true;
    }
    lastNotice.set(key,now);
  }
  const deleted=await deleteMessage(sock,jid,msg.key);
  const botAdmin=(meta?.participants||[]).some(p=>p.admin && [p.id,p.jid,p.phoneNumber,p.lid].filter(Boolean).some(x=>numberId(x)===numberId(sock.user?.id)||numberId(x)===numberId(sock.user?.lid)));
  if (!botAdmin) {
    const noticeKey=jid+"|noadmin";
    if (now-(lastNotice.get(noticeKey)||0)>60000) {
      lastNotice.set(noticeKey,now);
      await sock.sendMessage(jid,{text:"⚠️ 𝙱𝙾𝚃 𝙽𝙴𝙴𝙳𝚂 𝙰𝙳𝙼𝙸𝙽"});
    }
    return true;
  }
  const current=warnCount(jid,sender);
  if (current>=3) {
    const removed=await kick(sock,jid,sender);
    await sock.sendMessage(jid,{text:removed ? "⛔ 𝚁𝙴𝙼𝙾𝚅𝙴𝙳 • 𝙶𝙾𝙾𝙳𝙱𝚈𝙴 👋" : "⚠️ 𝙺𝙸𝙲𝙺 𝙵𝙰𝙸𝙻𝙴𝙳"});
  } else {
    const n=addWarn(jid,sender);
    await sock.sendMessage(jid,{text:"⚠️ 𝚆𝙰𝚁𝙽 " + n + "/𝟹" + (deleted ? " • 🗑️ 𝙳𝙴𝙻𝙴𝚃𝙴𝙳" : "")});
  }
  return true;
}

export async function applySchedule(sock, jid, group, meta) {
  if (!meta || !(meta.participants||[]).some(p=>p.admin && [p.id,p.jid,p.phoneNumber,p.lid].filter(Boolean).some(x=>numberId(x)===numberId(sock.user?.id)||numberId(x)===numberId(sock.user?.lid)))) return;
  const now=new Date();
  const hm=now.getHours().toString().padStart(2,"0")+":"+now.getMinutes().toString().padStart(2,"0");
  if (group.openTime && group.openTime===hm) await sock.groupSettingUpdate(jid,"not_announcement").catch(()=>{});
  if (group.closeTime && group.closeTime===hm) await sock.groupSettingUpdate(jid,"announcement").catch(()=>{});
}

export function logGroupAction(sock, jid, action, participants) {
  const group = getGroup(jid);
  if ((action==="promote" && group.enabled.antipromote) || (action==="demote" && group.enabled.antidemote)) {
    // WhatsApp participant-update events do not reliably identify the actor, so never punish the affected member blindly.
    sock.sendMessage(jid,{text:"⚠️ 𝙰𝙳𝙼𝙸𝙽 𝙲𝙷𝙰𝙽𝙶𝙴 𝙳𝙴𝚃𝙴𝙲𝚃𝙴𝙳"}).catch(()=>{});
  }
  if (action==="add" && group.bans?.length) {
    const banned=participants.filter(x=>group.bans.includes(x));
    if (banned.length) sock.groupParticipantsUpdate(jid,banned,"remove").catch(()=>{});
  }
}
