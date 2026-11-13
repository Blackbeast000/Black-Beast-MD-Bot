import {
  config
} from "../config.js";

import { settings } from "./database.js";


export function unwrapMessage(
  message
) {

  if (!message) {
    return {};
  }


  if (
    message.ephemeralMessage
      ?.message
  ) {

    return unwrapMessage(
      message
        .ephemeralMessage
        .message
    );
  }


  if (
    message
      .viewOnceMessage
      ?.message
  ) {

    return unwrapMessage(
      message
        .viewOnceMessage
        .message
    );
  }


  if (
    message
      .viewOnceMessageV2
      ?.message
  ) {

    return unwrapMessage(
      message
        .viewOnceMessageV2
        .message
    );
  }


  return message;
}


export function getText(
  message
) {

  const msg =
    unwrapMessage(
      message
    );


  return (

    msg.conversation ||

    msg.extendedTextMessage
      ?.text ||

    msg.imageMessage
      ?.caption ||

    msg.videoMessage
      ?.caption ||

    msg.documentMessage
      ?.caption ||

    msg.buttonsResponseMessage
      ?.selectedButtonId ||

    msg.listResponseMessage
      ?.singleSelectReply
      ?.selectedRowId ||

    ""
  );
}


export function normalizeNumber(
  jid = ""
) {

  return jid
    .split("@")[0]
    .split(":")[0]
    .replace(
      /[^0-9]/g,
      ""
    );
}


export function getSender(
  message
) {

  return (

    message.key
      ?.participant ||

    message.key
      ?.remoteJid ||

    ""
  );
}


export function isOwner(
  message
) {

  if (
    message.key?.fromMe
  ) {

    return true;
  }


  const number = normalizeNumber(getSender(message));
  return number === (settings.ownerNumber || config.OWNER_NUMBER) ||
    (settings.sudo || []).includes(number);
}


export function isGroup(
  jid = ""
) {

  return jid.endsWith(
    "@g.us"
  );
}


export function formatPrinceText(value) {
  const body = String(value ?? "").trim();
  const header = "╭━━〔 ♛ 𝐏𝐑𝐈𝐍𝐂𝐄 〕━━╮";
  const signature = "      🥀 𓉳 𝐏𝐫𝐢𝐧𝐜𝐞 🥀";
  const footer = "╰━━━━━━━━━━━━━━╯";

  // Keep replies that already use the complete Prince frame unchanged.
  if (body.startsWith(header) && body.endsWith(footer)) {
    return body;
  }

  // Remove the older footer so replies receive one consistent frame.
  const clean = body.replace(
    /\n\n╭━━〔 ♛ 𝐏𝐑𝐈𝐍𝐂𝐄 〕━━╮\n┃ 🥀 𓉳 𝐏𝐫𝐢𝐧𝐜𝐞 🥀\n╰━━━━━━━━━━━━━━╯\s*$/,
    ""
  ).trim();

  return `${header}
${clean}

${signature}
${footer}`;
}


export async function reply(sock, message, text) {
  return await sock.sendMessage(
    message.key.remoteJid,
    { text: formatPrinceText(text) },
    { quoted: message }
  );
}
