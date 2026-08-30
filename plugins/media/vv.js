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


function unwrapQuotedMessage(
  message
) {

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
      message
        .viewOnceMessageV2Extension
        .message
    );
  }


  return message;
}


function buildQuotedMessage(
  message
) {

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


  if (
    context.participant
  ) {

    key.participant =
      context.participant;
  }


  return {

    key,

    message:
      quotedMessage

  };
}


function detectMedia(
  message
) {

  if (
    message.imageMessage
  ) {

    return {

      type: "image",

      content:
        message.imageMessage

    };
  }


  if (
    message.videoMessage
  ) {

    return {

      type: "video",

      content:
        message.videoMessage

    };
  }


  if (
    message.audioMessage
  ) {

    return {

      type: "audio",

      content:
        message.audioMessage

    };
  }


  if (
    message.stickerMessage
  ) {

    return {

      type: "sticker",

      content:
        message.stickerMessage

    };
  }


  if (
    message.documentMessage
  ) {

    return {

      type: "document",

      content:
        message.documentMessage

    };
  }


  return null;
}


registerCommand(
  {
    name: "vv",

    aliases: [
      "viewonce",
      "saveonce"
    ],

    category: "media",

    description:
      "Re-send quoted media available to the bot"
  },

  async ({
    sock,
    message
  }) => {

    const quoted =
      buildQuotedMessage(
        message
      );


    if (!quoted) {

      return reply(
        sock,
        message,

`❌ Reply to a media message with:

.vv`
      );
    }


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
        "❌ VV download error:",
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


    const jid =
      message.key.remoteJid;


    try {

      if (
        media.type === "image"
      ) {

        await sock.sendMessage(
          jid,
          {
            image:
              buffer,

            caption:
              media.content.caption ||
              ""
          },
          {
            quoted:
              message
          }
        );

        return;
      }


      if (
        media.type === "video"
      ) {

        await sock.sendMessage(
          jid,
          {
            video:
              buffer,

            caption:
              media.content.caption ||
              ""
          },
          {
            quoted:
              message
          }
        );

        return;
      }


      if (
        media.type === "audio"
      ) {

        await sock.sendMessage(
          jid,
          {
            audio:
              buffer,

            mimetype:
              media.content.mimetype ||
              "audio/mpeg",

            ptt:
              Boolean(
                media.content.ptt
              )
          },
          {
            quoted:
              message
          }
        );

        return;
      }


      if (
        media.type === "sticker"
      ) {

        await sock.sendMessage(
          jid,
          {
            sticker:
              buffer
          },
          {
            quoted:
              message
          }
        );

        return;
      }


      if (
        media.type === "document"
      ) {

        await sock.sendMessage(
          jid,
          {
            document:
              buffer,

            mimetype:
              media.content.mimetype ||
              "application/octet-stream",

            fileName:
              media.content.fileName ||
              "Black-Beast-file"
          },
          {
            quoted:
              message
          }
        );

      }


    } catch (error) {

      console.log(
        "❌ VV send error:",
        error
      );


      await reply(
        sock,
        message,
        "❌ Media was downloaded but could not be re-sent."
      );

    }

  }
);
