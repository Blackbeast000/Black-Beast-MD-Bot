import {
  downloadMediaMessage
} from "@whiskeysockets/baileys";

import {
  registerCommand
} from "../../lib/command.js";

import {
  reply,
  unwrapMessage
} from "../../lib/message.js";

import {
  config
} from "../../config.js";


function getContext(message) {

  const msg =
    unwrapMessage(
      message.message
    );

  for (
    const value of Object.values(msg)
  ) {

    if (
      value &&
      typeof value === "object" &&
      value.contextInfo
    ) {

      return value.contextInfo;
    }
  }

  return null;
}


function unwrapQuotedMessage(message) {

  if (!message) {
    return null;
  }

  if (
    message.ephemeralMessage?.message
  ) {

    return unwrapQuotedMessage(
      message.ephemeralMessage.message
    );
  }

  if (
    message.viewOnceMessage?.message
  ) {

    return unwrapQuotedMessage(
      message.viewOnceMessage.message
    );
  }

  if (
    message.viewOnceMessageV2?.message
  ) {

    return unwrapQuotedMessage(
      message.viewOnceMessageV2.message
    );
  }

  if (
    message.viewOnceMessageV2Extension?.message
  ) {

    return unwrapQuotedMessage(
      message.viewOnceMessageV2Extension.message
    );
  }

  return message;
}


function buildQuotedMessage(message) {

  const context =
    getContext(message);

  if (
    !context?.quotedMessage ||
    !context?.stanzaId
  ) {

    return null;
  }

  const quotedMessage =
    unwrapQuotedMessage(
      context.quotedMessage
    );

  if (!quotedMessage) {
    return null;
  }

  const key = {

    remoteJid:
      message.key.remoteJid,

    id:
      context.stanzaId,

    fromMe:
      false
  };

  if (context.participant) {

    key.participant =
      context.participant;
  }

  return {

    key,

    message:
      quotedMessage
  };
}


function detectMedia(message) {

  if (message.imageMessage) {

    return {
      type: "image",
      content: message.imageMessage
    };
  }

  if (message.videoMessage) {

    return {
      type: "video",
      content: message.videoMessage
    };
  }

  if (message.audioMessage) {

    return {
      type: "audio",
      content: message.audioMessage
    };
  }

  if (message.stickerMessage) {

    return {
      type: "sticker",
      content: message.stickerMessage
    };
  }

  if (message.documentMessage) {

    return {
      type: "document",
      content: message.documentMessage
    };
  }

  return null;
}


registerCommand(
  {
    name: "ok",

    category: "media",

    description:
      "Send quoted media directly to the bot owner"
  },


  async ({
    sock,
    message
  }) => {

    /*
     * GET THE MEDIA BEING REPLIED TO
     */

    const quoted =
      buildQuotedMessage(
        message
      );


    if (!quoted) {

      return reply(
        sock,
        message,

`❌ Reply to an image or media message with:

.OK`
      );
    }


    /*
     * DETECT THE TYPE OF MEDIA
     */

    const media =
      detectMedia(
        quoted.message
      );


    if (!media) {

      return reply(
        sock,
        message,

        "❌ The quoted message does not contain accessible media."
      );
    }


    /*
     * DOWNLOAD THE MEDIA
     */

    let buffer;


    try {

      buffer =
        await downloadMediaMessage(

          quoted,

          "buffer",

          {},

          {
            reuploadRequest:
              sock.updateMediaMessage
          }

        );

    } catch (error) {

      console.log(
        "❌ OK download error:",
        error
      );


      return reply(
        sock,
        message,

`❌ I couldn't access that media.

It may no longer be available to this linked WhatsApp session.`
      );
    }


    if (
      !buffer ||
      !buffer.length
    ) {

      return reply(
        sock,
        message,

        "❌ Media download returned empty data."
      );
    }


    /*
     * GET OWNER NUMBER FROM CONFIG
     */

    const ownerNumber =
      String(
        config.OWNER_NUMBER || ""
      )
        .replace(
          /[^0-9]/g,
          ""
        );


    if (!ownerNumber) {

      console.log(
        "❌ OK error: OWNER_NUMBER is not configured."
      );


      return reply(
        sock,
        message,

        "❌ Owner number is not configured."
      );
    }


    /*
     * CREATE OWNER WHATSAPP JID
     *
     * Example:
     *
     * 2348012345678
     *
     * becomes:
     *
     * 2348012345678@s.whatsapp.net
     */

    const ownerJid =
      `${ownerNumber}@s.whatsapp.net`;


    /*
     * SEND MEDIA DIRECTLY TO OWNER
     *
     * IMPORTANT:
     *
     * We use ownerJid here,
     * NOT message.key.remoteJid.
     *
     * Therefore the media goes to YOU,
     * not the group/chat where .OK was used.
     */

    try {

      /*
       * IMAGE
       */

      if (
        media.type === "image"
      ) {

        await sock.sendMessage(
          ownerJid,
          {
            image: buffer,

            caption:
              media.content.caption ||
              ""
          }
        );

        return;
      }


      /*
       * VIDEO
       */

      if (
        media.type === "video"
      ) {

        await sock.sendMessage(
          ownerJid,
          {
            video: buffer,

            caption:
              media.content.caption ||
              ""
          }
        );

        return;
      }


      /*
       * AUDIO
       */

      if (
        media.type === "audio"
      ) {

        await sock.sendMessage(
          ownerJid,
          {
            audio: buffer,

            mimetype:
              media.content.mimetype ||
              "audio/mpeg",

            ptt:
              Boolean(
                media.content.ptt
              )
          }
        );

        return;
      }


      /*
       * STICKER
       */

      if (
        media.type === "sticker"
      ) {

        await sock.sendMessage(
          ownerJid,
          {
            sticker: buffer
          }
        );

        return;
      }


      /*
       * DOCUMENT
       */

      if (
        media.type === "document"
      ) {

        await sock.sendMessage(
          ownerJid,
          {
            document: buffer,

            mimetype:
              media.content.mimetype ||
              "application/octet-stream",

            fileName:
              media.content.fileName ||
              "Black-Beast-file"
          }
        );

        return;
      }


    } catch (error) {

      console.log(
        "❌ OK send error:",
        error
      );


      await reply(
        sock,
        message,

        "❌ Media was downloaded but could not be sent to the owner."
      );
    }

  }
);
