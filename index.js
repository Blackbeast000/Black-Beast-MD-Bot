import {
  DisconnectReason
} from "@whiskeysockets/baileys";

import {
  config
} from "./config.js";

import {
  createClient
} from "./lib/client.js";

import {
  findCommand,
  loadPlugins
} from "./lib/command.js";

import {
  getSender,
  getText,
  isGroup,
  isOwner,
  normalizeNumber,
  reply
} from "./lib/message.js";

import {
  settings
} from "./lib/database.js";

import {
  handleStatus
} from "./lib/status.js";


let reconnecting = false;


/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   GROUP PERMISSIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

async function getGroupPermissions(
  sock,
  message
) {

  const jid =
    message.key.remoteJid;


  const result = {

    isGroup:
      isGroup(jid),

    senderAdmin:
      false,

    botAdmin:
      false,

    metadata:
      null

  };


  if (!result.isGroup) {

    return result;
  }


  try {

    const metadata =
      await sock.groupMetadata(
        jid
      );


    result.metadata =
      metadata;


    const sender =
      normalizeNumber(
        getSender(message)
      );


    const bot =
      normalizeNumber(
        sock.user?.id || ""
      );


    for (
      const participant
      of metadata.participants
    ) {

      const number =
        normalizeNumber(
          participant.id
        );


      const admin =
        participant.admin ===
          "admin" ||

        participant.admin ===
          "superadmin";


      if (
        number === sender
      ) {

        result.senderAdmin =
          admin;
      }


      if (
        number === bot
      ) {

        result.botAdmin =
          admin;
      }

    }


  } catch (error) {

    console.log(
      "⚠️ Group metadata error:",
      error?.message ||
      error
    );

  }


  return result;
}


/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   COMMAND PROCESSOR
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

async function handleCommand(
  sock,
  message
) {

  const jid =
    message.key.remoteJid;


  if (!jid) {
    return;
  }


  if (
    jid ===
    "status@broadcast"
  ) {

    return;
  }


  const text =
    getText(
      message.message
    ).trim();


  if (
    !text.startsWith(
      config.PREFIX
    )
  ) {

    return;
  }


  const body =
    text
      .slice(
        config.PREFIX.length
      )
      .trim();


  if (!body) {
    return;
  }


  const pieces =
    body.split(/\s+/);


  const commandName =
    (
      pieces.shift() || ""
    ).toLowerCase();


  const args =
    pieces;


  const command =
    findCommand(
      commandName
    );


  if (!command) {

    return;
  }


  const owner =
    isOwner(message);


  /* PRIVATE MODE */

  if (
    settings.mode ===
      "private" &&
    !owner
  ) {

    return;
  }


  /* OWNER COMMAND */

  if (
    command.ownerOnly &&
    !owner
  ) {

    await reply(
      sock,
      message,
      "❌ This command is for the bot owner only."
    );

    return;
  }


  /* GROUP COMMAND */

  if (
    command.groupOnly &&
    !isGroup(jid)
  ) {

    await reply(
      sock,
      message,
      "❌ This command can only be used in groups."
    );

    return;
  }


  let permissions = {

    isGroup:
      isGroup(jid),

    senderAdmin:
      false,

    botAdmin:
      false,

    metadata:
      null
  };


  if (
    command.adminOnly ||
    command.botAdminOnly
  ) {

    if (
      !isGroup(jid)
    ) {

      await reply(
        sock,
        message,
        "❌ This command requires a WhatsApp group."
      );

      return;
    }


    permissions =
      await getGroupPermissions(
        sock,
        message
      );


    if (
      command.adminOnly &&
      !permissions.senderAdmin &&
      !owner
    ) {

      await reply(
        sock,
        message,
        "❌ Group admins only."
      );

      return;
    }


    if (
      command.botAdminOnly &&
      !permissions.botAdmin
    ) {

      await reply(
        sock,
        message,
        "❌ Make Black Beast an admin first."
      );

      return;
    }

  }


  console.log(
    `⚡ Command: ${command.name}`
  );


  try {

    await command.handler({

      sock,

      message,

      args,

      text,

      command,

      isOwner:
        owner,

      isGroup:
        permissions.isGroup,

      senderAdmin:
        permissions.senderAdmin,

      botAdmin:
        permissions.botAdmin,

      groupMetadata:
        permissions.metadata,

      config,

      settings

    });


  } catch (error) {

    console.log(
      `❌ Command error [${command.name}]:`,
      error
    );


    await reply(
      sock,
      message,

      "⚠️ Something went wrong while running that command."
    ).catch(
      () => {}
    );

  }

}


/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   WHATSAPP START
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

async function startBlackBeast() {

  console.log("");
  console.log(
    "━━━━━━━━━━━━━━━━━━━━━━━━━━"
  );
  console.log(
    `🪼 ${config.BOT_NAME}`
  );
  console.log(
    `⚡ Version ${config.VERSION}`
  );
  console.log(
    "━━━━━━━━━━━━━━━━━━━━━━━━━━"
  );
  console.log("");


  const {
    sock,
    state
  } =
    await createClient();


  /* PAIR ONLY WHEN REQUIRED */

  if (
    !state.creds.registered
  ) {

    if (
      !config.PHONE_NUMBER
    ) {

      console.log(
        "❌ PHONE_NUMBER is missing."
      );


    } else {

      setTimeout(
        async () => {

          try {

            const code =
              await sock
                .requestPairingCode(
                  config.PHONE_NUMBER
                );


            console.log("");
            console.log(
              "🔐 WHATSAPP PAIRING CODE"
            );
            console.log(code);
            console.log("");


          } catch (error) {

            console.log(
              "❌ Pairing error:",
              error?.message ||
              error
            );

          }

        },
        4000
      );

    }

  }


  /* ━━━━━━━━━━━━━━━━━━━━━━━━━
     MESSAGE EVENTS
  ━━━━━━━━━━━━━━━━━━━━━━━━━ */

  sock.ev.on(
    "messages.upsert",

    async ({
      messages,
      type
    }) => {

      if (
        type !== "notify"
      ) {

        return;
      }


      for (
        const message
        of messages
      ) {

        try {

          if (
            !message?.message
          ) {

            continue;
          }


          /* STATUS */

          if (
            message.key
              .remoteJid ===
            "status@broadcast"
          ) {

            await handleStatus(
              sock,
              message
            );

            continue;
          }


          /* NORMAL COMMAND */

          await handleCommand(
            sock,
            message
          );


        } catch (error) {

          console.log(
            "⚠️ Message processor error:",
            error?.message ||
            error
          );

        }

      }

    }
  );


  /* ━━━━━━━━━━━━━━━━━━━━━━━━━
     CONNECTION EVENTS
  ━━━━━━━━━━━━━━━━━━━━━━━━━ */

  sock.ev.on(
    "connection.update",

    async update => {

      const {

        connection,

        lastDisconnect

      } = update;


      if (
        connection ===
        "connecting"
      ) {

        console.log(
          "🔄 Connecting to WhatsApp..."
        );

      }


      if (
        connection ===
        "open"
      ) {

        reconnecting =
          false;


        console.log("");
        console.log(
          "✅ BLACK BEAST MD CONNECTED"
        );

        console.log(
          `🌐 Mode: ${settings.mode}`
        );

        console.log(
          `👁️ Status View: ${
            settings.autoViewStatus
              ? "ON"
              : "OFF"
          }`
        );

        console.log(
          `💖 Status React: ${
            settings.autoReactStatus
              ? "ON"
              : "OFF"
          }`
        );

        console.log(
          `🎭 Emoji: ${
            settings.statusEmoji
          }`
        );

        console.log("");

      }


      if (
        connection ===
        "close"
      ) {

        const statusCode =
          lastDisconnect
            ?.error
            ?.output
            ?.statusCode;


        console.log(
          `⚠️ Connection closed: ${
            statusCode ||
            "unknown"
          }`
        );


        if (
          statusCode ===
          DisconnectReason.loggedOut
        ) {

          console.log(
            "❌ WhatsApp session has been logged out."
          );

          console.log(
            "Pair the bot again."
          );

          return;
        }


        if (!reconnecting) {

          reconnecting =
            true;


          console.log(
            "🔄 Reconnecting in 5 seconds..."
          );


          setTimeout(
            async () => {

              reconnecting =
                false;


              try {

                await startBlackBeast();

              } catch (error) {

                console.log(
                  "❌ Reconnect error:",
                  error
                );

              }

            },
            5000
          );

        }

      }

    }
  );

}


/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   PROCESS PROTECTION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

process.on(
  "uncaughtException",

  error => {

    console.log(
      "❌ Uncaught Exception:",
      error
    );

  }
);


process.on(
  "unhandledRejection",

  error => {

    console.log(
      "❌ Unhandled Rejection:",
      error
    );

  }
);


/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   BOOT BLACK BEAST
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

async function boot() {

  console.log(
    "🧩 Loading Black Beast plugins..."
  );


  await loadPlugins();


  await startBlackBeast();

}


boot()
  .catch(
    error => {

      console.error(
        "❌ BLACK BEAST STARTUP FAILED:",
        error
      );

      process.exit(1);
    }
  );
