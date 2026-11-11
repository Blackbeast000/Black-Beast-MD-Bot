import { registerCommand } from "../lib/command.js";
import { downloadMediaMessage } from "@whiskeysockets/baileys";
import sharp from "sharp";

function unwrap(m={}) {
  for (let i=0;i<5;i++) {
    const next=m.ephemeralMessage?.message||m.viewOnceMessage?.message||m.viewOnceMessageV2?.message;
    if(!next) break; m=next;
  }
  return m;
}
function quoted(message) {
  const m=unwrap(message.message||{});
  const c=m.extendedTextMessage?.contextInfo||m.imageMessage?.contextInfo||m.videoMessage?.contextInfo||m.stickerMessage?.contextInfo;
  if(!c?.quotedMessage) return null;
  return {key:{remoteJid:message.key.remoteJid,participant:c.participant,fromMe:false,id:c.stanzaId},message:c.quotedMessage};
}
async function getMedia(message) {
  const q=quoted(message);
  const target=message.message?.imageMessage||message.message?.stickerMessage ? message : q;
  if(!target) throw new Error("Attach or reply to an image or sticker.");
  const m=unwrap(target.message||{});
  const node=m.imageMessage||m.stickerMessage;
  if(!node) throw new Error("That message is not an image or sticker.");
  const buffer=await downloadMediaMessage(target,"buffer",{}, {logger:{info(){},error(){},warn(){},debug(){},trace(){},child(){return this;}},reuploadRequest:async()=>{throw new Error("Media expired. Send it again.");}});
  return {buffer,node,isSticker:!!m.stickerMessage};
}
function reg(name,description,handler) {
  registerCommand({name,category:"sticker tools",description},handler);
}
reg("stickerinfo","Show sticker metadata",async({sock,message})=>{
  const {node,isSticker}=await getMedia(message);
  if(!isSticker) throw new Error("Reply to a sticker and use .stickerinfo.");
  const text=[
    "♛ 𝐒𝐓𝐈𝐂𝐊𝐄𝐑 𝐈𝐍𝐅𝐎",
    "Pack: "+(node.packname||"Not available"),
    "Author: "+(node.author||"Not available"),
    "Animated: "+(node.isAnimated?"Yes":"Unknown"),
    "MIME: "+(node.mimetype||"image/webp"),
    "File length: "+(node.fileLength||"Unknown")
  ].join("\n");
  return sock.sendMessage(message.key.remoteJid,{text},{quoted:message});
});
reg("txtsticker","Create a sticker with text over an image",async({sock,message,text})=>{
  const label=String(text||"").trim();
  if(!label) throw new Error("Usage: reply to an image with .txtsticker Your text");
  const {buffer}=await getMedia(message);
  const meta=await sharp(buffer).metadata();
  const w=Math.min(meta.width||512,512),h=Math.min(meta.height||512,512);
  const safe=label.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").slice(0,100);
  const font=Math.max(20,Math.min(42,Math.floor(w/12)));
  const svg='<svg width="'+w+'" height="'+h+'"><rect x="0" y="'+Math.max(0,h- Math.floor(h*.25))+'" width="'+w+'" height="'+Math.floor(h*.25)+'" fill="#000" opacity=".48"/><text x="50%" y="'+(h- Math.floor(h*.09))+'" text-anchor="middle" font-family="Arial" font-size="'+font+'" font-weight="bold" fill="white">'+safe+'</text></svg>';
  const out=await sharp(buffer).rotate().resize(512,512,{fit:"inside",withoutEnlargement:true}).composite([{input:Buffer.from(svg)}]).webp({quality:82}).toBuffer();
  return sock.sendMessage(message.key.remoteJid,{sticker:out},{quoted:message});
});
reg("tgsticker","Import a Telegram sticker pack",async({sock,message,text})=>{
  const link=String(text||"").trim();
  const match=link.match(/(?:https?:\/\/)?t\.me\/addstickers\/([A-Za-z0-9_]+)/i);
  if(!match) throw new Error("Usage: .tgsticker https://t.me/addstickers/PackName");
  if(!process.env.TELEGRAM_BOT_TOKEN) throw new Error("Set TELEGRAM_BOT_TOKEN in Railway Variables. Telegram pack import requires a Telegram bot token.");
  throw new Error("Telegram pack import is registered, but the Telegram file-to-WhatsApp conversion service is not connected yet.");
});
reg("album","Send an image as a neatly formatted image post",async({sock,message,text})=>{
  const {buffer}=await getMedia(message);
  const caption=String(text||"").trim();
  const image=await sharp(buffer).jpeg({quality:92}).toBuffer();
  return sock.sendMessage(message.key.remoteJid,{image,caption:caption||"𓉳 𝐏𝐫𝐢𝐧𝐜𝐞 🥀"},{quoted:message});
});
