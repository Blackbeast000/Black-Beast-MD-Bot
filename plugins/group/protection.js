import { registerCommand, getCommands } from "../../lib/command.js";
import { reply, getText, normalizeNumber, unwrapMessage } from "../../lib/message.js";
import { settings, saveSettings } from "../../lib/database.js";

const present = n => getCommands().some(c => c.name === n);
const register = (name, aliases, desc) => {
  if (!present(name)) registerCommand({name,aliases,category:"protection",description:desc,groupOnly:true,adminOnly:true}, async c => {
    const v=String(c.args[0]||"").toLowerCase();
    if(!["on","off"].includes(v)) throw new Error("Usage: ."+name+" on/off");
    settings.groupProtection ||= {};
    settings.groupProtection[c.message.key.remoteJid] ||= {};
    settings.groupProtection[c.message.key.remoteJid][name]=v==="on";
    saveSettings(settings);
    return reply(c.sock,c.message,"🛡️ "+name+" is now "+v.toUpperCase()+" for this group.");
  });
};
register("antilink",[],"Remove unsolicited links from non-admins");
register("antifwd",[],"Remove forwarded messages");
register("antibot",[],"Remove messages from detected bot accounts");
register("antigroupmention",[],"Block mass group mentions");
register("antispam",[],"Block repeated spam messages");
register("antitag",[],"Block mass member tagging");
register("antibadword",["antibadwords"],"Block words from the configured bad-word list");
register("antipromote",[],"Notify when a member is promoted");
register("antidemote",[],"Notify when a member is demoted");
register("flood",[],"Block rapid message flooding");
register("antidelete",[],"Enable delete-event logging when supported");
register("antigroupstatus",[],"Block group invite/status links");

export async function handleGroupProtection(sock,message) {
  const jid=message?.key?.remoteJid;
  if(!jid?.endsWith("@g.us") || message.key.fromMe || !message.message) return false;
  const cfg=settings.groupProtection?.[jid]||{};
  if(!Object.values(cfg).some(Boolean)) return false;
  const meta=await sock.groupMetadata(jid).catch(()=>null);
  if(!meta) return false;
  const sender=message.key.participant||"";
  const ownerNumber="2348039598208";
  const idsOf=value=>[value?.id,value?.jid,value?.phoneNumber,value?.lid].filter(Boolean).map(normalizeNumber).filter(Boolean);
  const senderIds=idsOf({id:sender});
  const botIds=[sock.user?.id,sock.user?.lid,sock.user?.phoneNumber,sock.user?.jid].filter(Boolean).map(normalizeNumber).filter(Boolean);
  const isAdmin=(meta.participants||[]).some(participant=>participant.admin&&idsOf(participant).some(id=>senderIds.includes(id)))||senderIds.includes(ownerNumber);
  const botAdmin=(meta.participants||[]).some(participant=>participant.admin&&idsOf(participant).some(id=>botIds.includes(id)));
  if(isAdmin || !botAdmin) return false;
  const msg=unwrapMessage(message.message);
  const text=getText(message.message);
  const forwarded=Object.values(msg).some(v=>v?.contextInfo?.isForwarded);
  const mentions=Object.values(msg).flatMap(v=>v?.contextInfo?.mentionedJid||[]);
  const url=/(https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/|t\.me\/|telegram\.me\/|bit\.ly\/|tinyurl\.com\/|(?:^|[\s(/[{"'])[a-z0-9][a-z0-9-]{0,62}\.(?:com|net|org|io|co|me|info|biz|xyz|app|dev|ng|uk|site|online|store|link|live|tech|ai|gg|tv|edu|gov)(?:\/[\w\-._~:/?#[\]@!  const url=/(https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/)/i.test(text);'()*+,;=%]*)?(?=$|[\s)\]}>'",!?])/i.test(text);
  const botLike=/@bot|\[bot\]/i.test(String(message.pushName||""));
  const words=(settings.groupBadWords?.[jid]||settings.badWords||[]).map(w=>String(w).toLowerCase()).filter(Boolean);
  const bad=words.some(w=>text.toLowerCase().includes(w));
  const now=Date.now();
  settings.groupFlood ||= {};
  const key=jid+"|"+sender;
  const prev=settings.groupFlood[key]||[];
  const recent=[...prev.filter(t=>now-t<8000),now];
  settings.groupFlood[key]=recent;
  const flood=recent.length>=6;
  const reason=(
    (cfg.antilink&&url) ? "Links are disabled in this group." :
    (cfg.antigroupstatus&&/(chat\.whatsapp\.com\/|wa\.me\/channel\/)/i.test(text)) ? "Group/channel invite links are disabled." :
    (cfg.antifwd&&forwarded) ? "Forwarded messages are disabled." :
    (cfg.antibot&&botLike) ? "Bot accounts are not allowed." :
    (cfg.antigroupmention&&(/@all|@everyone/i.test(text)||mentions.length>=10)) ? "Mass group mentions are disabled." :
    (cfg.antitag&&mentions.length>=5) ? "Mass tagging is disabled." :
    ((cfg.antibadword||cfg.antibadwords)&&bad) ? "That word is not allowed in this group." :
    ((cfg.antispam||cfg.flood)&&flood) ? "Please stop flooding the group." : ""
  );
  if(!reason) return false;
  let removed=false;
  try {
    await sock.sendMessage(jid,{delete:message.key});
    removed=true;
  } catch(error) {
    console.log("Group protection deletion failed:",error?.message||error);
  }
  if(settings.groupWarnings?.[jid]?.[sender]!==undefined) {
    settings.groupWarnings[jid][sender]=(settings.groupWarnings[jid][sender]||0)+1;
  } else {
    settings.groupWarnings ||= {};
    settings.groupWarnings[jid] ||= {};
    settings.groupWarnings[jid][sender]=(settings.groupWarnings[jid][sender]||0)+1;
  }
  saveSettings(settings);
  await sock.sendMessage(jid,{text:"🛡️ Prince Protection\n@"+normalizeNumber(sender)+": "+reason+"\n"+(removed?"🗑️ Message removed.":"⚠️ I couldn't delete that message. Please make me a group admin.")+"\n⚠️ Warning: "+settings.groupWarnings[jid][sender],mentions:[sender]});
  return true;
}

export async function handleGroupAdminEvent(sock,update) {
  const jid=update?.id, action=update?.action;
  if(!jid) return;
  if(action==="add") {
    const banned=settings.groupBans?.[jid]||[];
    const kicked=(update.participants||[]).filter(id=>banned.includes(id));
    if(kicked.length) {
      try {
        await sock.groupParticipantsUpdate(jid,kicked,"remove");
        await sock.sendMessage(jid,{text:"🚫 Banned participant(s) were removed when they rejoined: "+kicked.map(normalizeNumber).join(", ")});
      } catch(error) { console.log("Could not enforce group ban:",error?.message||error); }
    }
    return;
  }
  if(!["promote","demote"].includes(action)) return;
  const key=action==="promote"?"antipromote":"antidemote";
  if(!settings.groupProtection?.[jid]?.[key]) return;
  const meta=await sock.groupMetadata(jid).catch(()=>null);
  const names=(update.participants||[]).map(x=>"@"+normalizeNumber(x)).join(" ");
  await sock.sendMessage(jid,{text:"🛡️ "+(action==="promote"?"Promotion":"Demotion")+" event detected: "+names,mentions:update.participants||[]});
}


export async function runGroupSchedules(sock) {
  const schedules=settings.groupSchedules||{};
  const now=new Date();
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Lagos",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);
  const hm=parts.find(p=>p.type==="hour")?.value+":"+parts.find(p=>p.type==="minute")?.value;
  const day=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Lagos",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
  settings.groupScheduleRuns ||= {};
  for(const [jid,plan] of Object.entries(schedules)) {
    for(const [kind,action] of [["open","not_announcement"],["close","announcement"]]) {
      if(plan?.[kind]!==hm || settings.groupScheduleRuns[jid+"|"+kind]===day) continue;
      try {
        await sock.groupSettingUpdate(jid,action);
        settings.groupScheduleRuns[jid+"|"+kind]=day;
        await sock.sendMessage(jid,{text:"⏰ Prince scheduled action: group "+kind+"ed at "+hm+" (Africa/Lagos)."});
      } catch(error) {
        console.log("Group schedule failed:",jid,kind,error?.message||error);
      }
    }
  }
  saveSettings(settings);
}

export async function handleDeletedMessage(sock, update) {
  const jid=update?.key?.remoteJid;
  if(!jid?.endsWith("@g.us") || !settings.groupProtection?.[jid]?.antidelete) return;
  const protocol=update?.update?.message?.protocolMessage;
  if(!protocol || protocol.type!==0) return;
  const author=protocol.key?.participant || update.key.participant || "unknown";
  await sock.sendMessage(jid,{text:"🗑️ A message was deleted by @"+normalizeNumber(author)+". Prince detected the deletion; the original content may not be recoverable.",mentions:[author]});
}
