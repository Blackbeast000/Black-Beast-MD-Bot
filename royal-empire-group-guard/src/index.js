import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import makeWASocket, { DisconnectReason, useMultiFileAuthState, Browsers } from "@whiskeysockets/baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";
import { COMMANDS, menuText } from "./text.js";
import { getGroup, listGroupJids, save, trackActivity, resolveCommand, isBanned } from "./store.js";
import { textOf, handleProtection, applySchedule, logGroupAction } from "./protection.js";
import { executeCommand } from "./commands.js";

const logger=pino({level:process.env.LOG_LEVEL||"warn"});
const prefix=process.env.PREFIX||".";
const owners=(process.env.OWNER_NUMBERS||"").split(",").map(x=>x.replace(/\D/g,"")).filter(Boolean);
const authDir=path.resolve(process.env.AUTH_DIR||"./auth");
fs.mkdirSync(authDir,{recursive:true});
let currentSock=null, reconnecting=false, pairingRequested=false, scheduleLoopStarted=false;
const metaCache=new Map();
const revokeSeen=new Map();
async function notifyRevoke(sock,jid,key){
  const token=jid+"|"+(key?.id||"unknown");
  const now=Date.now();
  if(revokeSeen.has(token)&&now-revokeSeen.get(token)<30000)return;
  revokeSeen.set(token,now);
  if(getGroup(jid).enabled.antidelete)await sock.sendMessage(jid,{text:"🗑️ 𝙼𝙴𝚂𝚂𝙰𝙶𝙴 𝚁𝙴𝙼𝙾𝚅𝙴𝙳"}).catch(()=>{});
  for(const [k,t] of revokeSeen)if(now-t>60000)revokeSeen.delete(k);
}
function norm(x){return String(x||"").split("@")[0].split(":")[0].replace(/\D/g,"");}
async function groupMeta(sock,jid,force=false){
  const cached=metaCache.get(jid);
  if(!force&&cached&&Date.now()-cached.at<30000)return cached.meta;
  const meta=await sock.groupMetadata(jid);
  metaCache.set(jid,{meta,at:Date.now()});
  return meta;
}
function adminCheck(meta,sender){
  const n=norm(sender);
  if(owners.some(x=>norm(x)===n))return true;
  return (meta?.participants||[]).some(p=>p.admin&&[p.id,p.jid,p.phoneNumber,p.lid].filter(Boolean).some(x=>norm(x)===n));
}
function botAdminCheck(meta,sock){
  const ids=[sock.user?.id,sock.user?.lid,sock.user?.phoneNumber].filter(Boolean).map(norm);
  return (meta?.participants||[]).some(p=>p.admin&&[p.id,p.jid,p.phoneNumber,p.lid].filter(Boolean).some(x=>ids.includes(norm(x))));
}
async function handleOne(sock,msg){
  const jid=msg.key?.remoteJid;
  if(!jid?.endsWith("@g.us")||msg.key?.fromMe)return;
  let meta;
  try{meta=await groupMeta(sock,jid);}catch{ return; }
  const sender=msg.key?.participant||"";
  if(!sender)return;
  // Track active members without storing full message contents.
  trackActivity(jid,sender,textOf(msg).slice(0,60));
  if(isBanned(jid,sender)){
    const botAdmin=botAdminCheck(meta,sock);
    if(botAdmin)await sock.groupParticipantsUpdate(jid,[sender],"remove").catch(()=>{});
    return;
  }
  if(await handleProtection(sock,msg,meta,owners))return;
  const text=textOf(msg).trim();
  if(!text.startsWith(prefix))return;
  const body=text.slice(prefix.length).trim();
  const parts=body.split(/\s+/).filter(Boolean);
  const requested=(parts.shift()||"").toLowerCase();
  if(!requested)return;
  const command=resolveCommand(jid,requested,COMMANDS);
  if(!command)return;
  const isPublic=["menu","help","rules","report"].includes(command);
  if(!isPublic&&!adminCheck(meta,sender)){
    await sock.sendMessage(jid,{text:"🔒 𝙰𝙳𝙼𝙸𝙽 𝙾𝙽𝙻𝚈"},{quoted:msg});
    return;
  }
  const botAdmin=botAdminCheck(meta,sock);
  try{
    await executeCommand({sock,jid,message:msg,command,args:parts,meta,sender,botAdmin,ownerNumbers:owners,prefix});
  }catch(error){
    logger.error({err:error,command,jid},"Command error");
    await sock.sendMessage(jid,{text:"⚠️ 𝙲𝙾𝙼𝙼𝙰𝙽𝙳 𝙵𝙰𝙸𝙻𝙴𝙳"},{quoted:msg}).catch(()=>{});
  }
}
async function start(){
  reconnecting=false;
  const {state,saveCreds}=await useMultiFileAuthState(authDir);
  const sock=makeWASocket({
    auth:state, logger, browser:Browsers.macOS("Chrome"), printQRInTerminal:false,
    syncFullHistory:false, markOnlineOnConnect:false
  });
  currentSock=sock;
  sock.ev.on("creds.update",saveCreds);
  sock.ev.on("connection.update",async update=>{
    const {connection,lastDisconnect,qr}=update;
    if(qr&&!state.creds.registered){
      if(process.env.PAIRING_NUMBER&&!pairingRequested){
        pairingRequested=true;
        const number=process.env.PAIRING_NUMBER.replace(/\D/g,"");
        try{const code=await sock.requestPairingCode(number);console.log("\nPAIRING CODE: "+code+"\n");}
        catch(e){console.error("Pairing-code request failed. QR is available.");qrcode.generate(qr,{small:true});}
      }else if(!process.env.PAIRING_NUMBER)qrcode.generate(qr,{small:true});
    }
    if(connection==="open"){
      pairingRequested=false;
      console.log("🛡️ Royal Empire Group Guard connected.");
    }
    if(connection==="close"){
      const reason=lastDisconnect?.error?.output?.statusCode;
      currentSock=null;
      if(reason===DisconnectReason.loggedOut){
        console.error("WhatsApp session logged out. Clear the private auth folder and pair again.");
        return;
      }
      if(!reconnecting){
        reconnecting=true;
        setTimeout(()=>start().catch(e=>logger.error(e,"Reconnect failed")),3500);
      }
    }
  });
  sock.ev.on("messages.upsert",async ({messages,type})=>{
    if(type!=="notify")return;
    for(const msg of messages||[]){
      try{
        // Revocation notices are surfaced only; WhatsApp does not provide a way to restore deleted content.
        const prot=msg.message?.protocolMessage;
        if(prot?.type===0&&msg.key?.remoteJid?.endsWith("@g.us")){
          const group=getGroup(msg.key.remoteJid);
          await notifyRevoke(sock,msg.key.remoteJid,msg.key);
          continue;
        }
        await handleOne(sock,msg);
      }catch(e){logger.error(e,"Message handler failed");}
    }
  });
  sock.ev.on("messages.update",async updates=>{
    for(const u of updates||[]){
      const revoke=u.update?.message?.protocolMessage;
      const jid=u.key?.remoteJid;
      if(revoke?.type===0&&jid?.endsWith("@g.us")){
        const group=getGroup(jid);
        await notifyRevoke(sock,jid,u.key);
      }
    }
  });
  sock.ev.on("group-participants.update",async update=>{
    metaCache.delete(update.id);
    try{
      const meta=await groupMeta(sock,update.id,true);
      logGroupAction(sock,update.id,update.action,update.participants||[]);
      const group=getGroup(update.id);
      if(update.action==="add"&&group.welcome){
        for(const p of update.participants||[])await sock.sendMessage(update.id,{text:"👋 𝚆𝙴𝙻𝙲𝙾𝙼𝙴\n@" + p.split("@")[0],mentions:[p]});
      }
      if(update.action==="add"&&group.bans?.length){
        const banned=(update.participants||[]).filter(p=>group.bans.includes(p));
        if(banned.length&&botAdminCheck(meta,sock))await sock.groupParticipantsUpdate(update.id,banned,"remove").catch(()=>{});
      }
    }catch(e){logger.warn(e,"Group participant event failed");}
  });
  // Schedules are persisted in settings and evaluated every 20 seconds to avoid missing minute edges.
  if(!scheduleLoopStarted){scheduleLoopStarted=true;
    setInterval(async()=>{
      const active=currentSock;
      if(!active)return;
      for(const jid of listGroupJids()){
        try{const meta=await groupMeta(active,jid);await applySchedule(active,jid,getGroup(jid),meta);}
        catch{}
      }
      save();
    },20000);
  }
}
start().catch(err=>{logger.error(err,"Startup failed");process.exitCode=1;});
