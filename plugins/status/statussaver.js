import { downloadContentFromMessage } from "@whiskeysockets/baileys";
import { registerCommand } from "../../lib/command.js";
import { getText, reply, unwrapMessage, isOwner } from "../../lib/message.js";

async function downloadMedia(message, type) {
  const stream = await downloadContentFromMessage(message, type);

  const chunks = [];

  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

function getQuotedStatus(message) {
  const msg = unwrapMessage(message.message);

  const context =
    msg?.extendedTextMessage?.contextInfo ||
    msg?.imageMessage?.contextInfo ||
    msg?.videoMessage?.contextInfo;

  if (!context?.quotedMessage) return null;

  const quoted = unwrapMessage(context.quotedMessage);

  // Make sure the quoted message is actually a status
  if (context.remoteJid !== "status@broadcast") {
    return null;
  }

  return quoted;
}

registerCommand(
  {
    name: "statussaver",
    aliases: ["savestatus", "statussave"],
    category: "status",
    description: "Save a replied status",
    ownerOnly: true
  },

  async ({ sock, message }) => {
    if (!isOwner(message)) {
      return reply(sock, message, "❌ Owner only.");
    }

    const quoted = getQuotedStatus(message);

    if (!quoted) {
      return reply(
        sock,
        message,
        "❌ Reply directly to a WhatsApp Status with .statussaver"
      );
    }

    // Get owner number from Railway environment variables
    const ownerNumber = process.env.OWNER_NUMBER;

    if (!ownerNumber) {
      console.error("❌ OWNER_NUMBER is not set in Railway.");

      return reply(
        sock,
        message,
        "❌ Owner number is not configured."
      );
    }

    // Clean the number and create WhatsApp JID
    const cleanOwnerNumber = ownerNumber.replace(/\D/g, "");
    const ownerJid = `${cleanOwnerNumber}@s.whatsapp.net`;

    try {
      // PHOTO
      if (quoted.imageMessage) {
        const buffer = await downloadMedia(
          quoted.imageMessage,
          "image"
        );

        await sock.sendMessage(ownerJid, {
          image: buffer,
          caption:
            "✅ *STATUS SAVED*\n\n📷 Image status saved successfully."
        });

        return reply(
          sock,
          message,
          "✅ Status saved and sent to the owner."
        );
      }

      // VIDEO
      if (quoted.videoMessage) {
        const buffer = await downloadMedia(
          quoted.videoMessage,
          "video"
        );

        await sock.sendMessage(ownerJid, {
          video: buffer,
          caption:
            "✅ *STATUS SAVED*\n\n🎥 Video status saved successfully."
        });

        return reply(
          sock,
          message,
          "✅ Status saved and sent to the owner."
        );
      }

      return reply(
        sock,
        message,
        "❌ This status type isn't supported yet.\n\nSupported: 📷 Image and 🎥 Video"
      );

    } catch (error) {
      console.error("STATUS SAVER ERROR:", error);

      return reply(
        sock,
        message,
        "❌ I couldn't save this status.\nThe status may have expired or its media may no longer be available."
      );
    }
  }
);
