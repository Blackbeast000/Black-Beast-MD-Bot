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
   BASIC HELPERS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

function sleep(ms) {

  return new Promise(
    resolve =>
      setTimeout(resolve, ms)
  );
}


/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   REACT TO EVERY NORMAL MESSAGE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

async function reactToMessage(
  sock,
  message
) {

  const jid =
    message.key?.remoteJid;


  if (!jid) {

    return;
  }


  if (
    jid === "status@broadcast"
  ) {

    return;
  }


  /*
    Don't react to reaction events,
    protocol events, etc.
    This prevents reaction loops.
  */

  const msg =
    message.message || {};


  if (
    msg.reactionMessage ||
    msg.protocolMessage ||
    msg.senderKeyDistributionMessage
  ) {

    return;
  }


  /*
    LOADING REACTION
  */

  await sock.sendMessage(
    jid,
    {
      react: {
        text: "⏳",
        key: message.key
      }
    }
  ).catch(
    () => {}
  );


  await sleep(1200);


  /*
    FINISHED REACTION
  */

  await sock.sendMessage(
    jid,
    {
      react: {
        text: "❤️",
        key: message.key
      }
    }
  ).catch(
    () => {}
  );
}


/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   BACKGROUND FEATURES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

async function backgroundFeatures(
  sock,
  message
) {

  const jid =
    message.key?.remoteJid;


  if (!jid) {

    return;
  }


  if (
    jid === "status@broadcast"
  ) {

    return;
  }


  /*
    Auto-read messages from others.
  */

  if (
    settings.autoRead &&
    !message.key.fromMe
  ) {

    await sock.readMessages(
      [message.key]
    ).catch(
      () => {}
    );
  }


  /*
    Auto recording presence
  */

  if (
    settings.autoRecording &&
    !message.key.fromMe
  ) {

    await sock.sendPresenceUpdate(
      "recording",
      jid
    ).catch(
      () => {}
    );


    setTimeout(
      () => {

        sock.sendPresenceUpdate(
          "paused",
          jid
        ).catch(
          () => {}
        );

      },
      1500
    );


  } else if (
    settings.autoTyping &&
    !message.key.fromMe
  ) {

    /*
      Auto typing presence
    */

    await sock.sendPresenceUpdate(
      "composing",
      jid
    ).catch(
      () => {}
    );


    setTimeout(
      () => {

        sock.sendPresenceUpdate(
          "paused",
          jid
        ).catch(
          () => {}
        );

      },
      1500
    );

  }

}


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
   COMMAND HANDLER
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

async function handleCommand(
  sock,
  message
) {

  const jid =
    message.key.remoteJid;


  if (
    !jid ||
    jid === "status@broadcast"
  ) {

    return;
  }


  const text =
    getText(
      message.message
    ).trim();


  const prefix =
    settings.prefix ||
    config.PREFIX;


  if (
    !text.startsWith(
      prefix
    )
  ) {

    return;
  }


  const body =
    text
      .slice(
        prefix.length
      )
      .trim();


  if (!body) {

    return;
  }


  const pieces =
    body.split(/\s+/);


  const commandName =
    (
      pieces.shift() ||
      ""
    ).toLowerCase();


  const args =
    pieces;


  const command =
    findCommand(
      commandName
    );


  /*
    Unknown dot command.

    It still gets the normal
    ⏳ → ❤️ reaction,
    but nothing else happens.
  */

  if (!command) {

    return;
  }


  const owner =
    isOwner(message);


  /*
    PRIVATE MODE
  */

  if (
    settings.mode === "private" &&
    !owner
  ) {

    return;
  }


  /*
    OWNER ONLY
  */

  if (
    command.ownerOnly &&
    !owner
  ) {

    return reply(
      sock,
      message,
      "❌ This command is for the bot owner only."
    );
  }


  /*
    GROUP ONLY
  */

  if (
    command.groupOnly &&
    !isGroup(jid)
  ) {

    return reply(
      sock,
      message,
      "❌ This command can only be used in groups."
    );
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
    command.botAdminOnly ||
    command.groupOnly
  ) {

    permissions =
      await getGroupPermissions(
        sock,
        message
      );
  }


  /*
    ADMIN ONLY
  */

  if (
    command.adminOnly &&
    !permissions.senderAdmin &&
    !owner
  ) {

    return reply(
      sock,
      message,
      "❌ Group admins only."
    );
  }


  /*
    BOT MUST BE ADMIN
  */

  if (
    command.botAdminOnly &&
    !permissions.botAdmin
  ) {

    return reply(
      sock,
      message,
      "❌ Make Black Beast an admin first."
    );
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

      `⚠️ Command failed:\n${
        error?.message ||
        "Unknown error"
      }`
    ).catch(
      () => {}
    );

  }

}


/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   START BLACK BEAST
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


  /*
    PAIRING
  */

  if (
    !state.creds.registered &&
    config.PHONE_NUMBER
  ) {

    setTimeout(
      async () => {

        try {

          const code =
            await sock.requestPairingCode(
              config.PHONE_NUMBER
            );


          console.log("");
          console.log(
            "🔐 PAIRING CODE:"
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


  /* ━━━━━━━━━━━━━━━━━━━━━━━━━
     MESSAGE EVENTS
  ━━━━━━━━━━━━━━━━━━━━━━━━━ */

  sock.ev.on(
    "messages.upsert",

    async event => {

      if (
        event.requestId
      ) {

        return;
      }


      if (
        event.type !== "notify"
      ) {

        return;
      }


      for (
        const message
        of event.messages
      ) {

        try {

          /*
            Skip empty events
          */

          if (
            !message?.message
          ) {

            continue;
          }


          /*
            STATUS
          */

          if (
            message.key.remoteJid ===
            "status@broadcast"
          ) {

            await handleStatus(
              sock,
              message
            );

            continue;
          }


          /*
            REACT TO EVERY NORMAL MESSAGE

            This includes messages
            you send yourself.
          */

          await reactToMessage(
            sock,
            message
          );


          /*
            AUTO READ / TYPING ETC.
          */

          await backgroundFeatures(
            sock,
            message
          );


          /*
            COMMANDS
          */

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

    async ({
      connection,
      lastDisconnect
    }) => {

      if (
        connection ===
        "connecting"
      ) {

        console.log(
          "🔄 Connecting..."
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
          `🔑 Prefix: ${
            settings.prefix ||
            config.PREFIX
          }`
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
        console.log("");

      }


      if (
        connection === "close"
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
            "❌ Session logged out."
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
      "❌ Uncaught:",
      error
    );

  }
);


process.on(
  "unhandledRejection",

  error => {

    console.log(
      "❌ Rejection:",
      error
    );

  }
);


/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   BOOT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

async function boot() {

  config.PREFIX =
    settings.prefix ||
    config.PREFIX;


  config.BOT_NAME =
    settings.botName ||
    config.BOT_NAME;


  console.log(
    "🧩 Loading Black Beast plugins..."
  );


  await loadPlugins();


  await startBlackBeast();

}


boot().catch(
  error => {

    console.error(
      "❌ BLACK BEAST STARTUP FAILED:",
      error
    );

    process.exit(1);
  }
);
