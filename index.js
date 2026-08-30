import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState
} from "@whiskeysockets/baileys";

import pino from "pino";

import {
  existsSync,
  readFileSync,
  writeFileSync
} from "fs";

import {
  dirname,
  join
} from "path";


const SESSION_PATH =
  process.env.SESSION_PATH || "./session";

const PHONE_NUMBER =
  (process.env.PHONE_NUMBER || "")
    .replace(/[^0-9]/g, "");

const OWNER_NUMBER =
  (
    process.env.OWNER_NUMBER ||
    PHONE_NUMBER
  ).replace(/[^0-9]/g, "");

const PREFIX =
  process.env.PREFIX || ".";


const DATA_PATH =
  dirname(SESSION_PATH);

const SETTINGS_FILE =
  join(DATA_PATH, "settings.json");


const DEFAULT_SETTINGS = {
  autoViewStatus: true,
  autoReactStatus: true,
  statusEmoji: "random"
};


const STATUS_EMOJIS = [
  "❤️",
  "🔥",
  "😍",
  "😂",
  "🥰",
  "👏"
];


let settings =
  loadSettings();

let reconnecting = false;


function loadSettings() {

  try {

    if (
      existsSync(SETTINGS_FILE)
    ) {

      const saved =
        JSON.parse(
          readFileSync(
            SETTINGS_FILE,
            "utf8"
          )
        );

      return {
        ...DEFAULT_SETTINGS,
        ...saved
      };
    }

  } catch (error) {

    console.log(
      "⚠️ Could not load settings:",
      error?.message
    );

  }

  return {
    ...DEFAULT_SETTINGS
  };

}


function saveSettings() {

  try {

    writeFileSync(
      SETTINGS_FILE,
      JSON.stringify(
        settings,
        null,
        2
      )
    );

  } catch (error) {

    console.log(
      "⚠️ Could not save settings:",
      error?.message
    );

  }

}


function randomEmoji() {

  const index =
    Math.floor(
      Math.random() *
      STATUS_EMOJIS.length
    );

  return STATUS_EMOJIS[index];
}


function getStatusEmoji() {

  if (
    settings.statusEmoji ===
    "random"
  ) {

    return randomEmoji();
  }

  return settings.statusEmoji;
}


function getMessageText(message) {

  if (!message) {
    return "";
  }

  return (
    message.conversation ||

    message.extendedTextMessage
      ?.text ||

    message.imageMessage
      ?.caption ||

    message.videoMessage
      ?.caption ||

    ""
  );
}


function normalizeNumber(jid = "") {

  return jid
    .split("@")[0]
    .split(":")[0]
    .replace(/[^0-9]/g, "");
}


function isOwner(message) {

  if (message.key.fromMe) {
    return true;
  }

  const participant =
    message.key.participant ||
    message.key.remoteJid ||
    "";

  return (
    normalizeNumber(participant) ===
    OWNER_NUMBER
  );

}


function sleep(ms) {

  return new Promise(
    resolve =>
      setTimeout(resolve, ms)
  );

}


async function sendText(
  sock,
  jid,
  text,
  quoted
) {

  await sock.sendMessage(
    jid,
    {
      text
    },
    {
      quoted
    }
  );

}


async function handleStatus(
  sock,
  message
) {

  if (
    message.key.remoteJid !==
    "status@broadcast"
  ) {

    return;
  }


  if (
    message.key.fromMe
  ) {

    return;
  }


  const participant =
    message.key.participant;


  console.log(
    `📸 New status detected from ${
      participant || "unknown"
    }`
  );


  if (
    settings.autoViewStatus
  ) {

    try {

      await sleep(1200);

      await sock.readMessages([
        message.key
      ]);

      console.log(
        "👁️ Status viewed"
      );

    } catch (error) {

      console.log(
        "⚠️ Status view failed:",
        error?.message
      );

    }

  }


  if (
    settings.autoReactStatus &&
    participant
  ) {

    try {

      await sleep(
        1500 +
        Math.floor(
          Math.random() * 2500
        )
      );

      const emoji =
        getStatusEmoji();

      await sock.sendMessage(
        "status@broadcast",
        {
          react: {
            text: emoji,
            key: message.key
          }
        },
        {
          statusJidList: [
            participant
          ]
        }
      );

      console.log(
        `💖 Status reacted: ${emoji}`
      );

    } catch (error) {

      console.log(
        "⚠️ Status reaction failed:",
        error?.message ||
        error
      );

    }

  }

}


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
    getMessageText(
      message.message
    ).trim();


  if (
    !text.startsWith(PREFIX)
  ) {

    return;
  }


  const parts =
    text
      .slice(PREFIX.length)
      .trim()
      .split(/\s+/);


  const command =
    (
      parts.shift() || ""
    ).toLowerCase();


  const args =
    parts;


  console.log(
    `⚡ Command: ${command}`
  );


  switch (command) {


    case "ping": {

      const start =
        Date.now();

      const sent =
        await sock.sendMessage(
          jid,
          {
            text:
              "🏓 Testing Black Beast..."
          },
          {
            quoted: message
          }
        );

      const speed =
        Date.now() - start;

      await sock.sendMessage(
        jid,
        {
          text:
            `🏓 *PONG!*\n\n` +
            `⚡ Speed: ${speed}ms\n` +
            `🪼 Black Beast MD is online.`,
          edit: sent.key
        }
      );

      break;
    }


    case "alive": {

      await sendText(
        sock,
        jid,

        `🪼 *BLACK BEAST MD*\n\n` +
        `✅ Bot is online\n` +
        `⚡ Connection active\n` +
        `👁️ Auto Status View: ${
          settings.autoViewStatus
            ? "ON ✅"
            : "OFF ❌"
        }\n` +
        `💖 Auto Status React: ${
          settings.autoReactStatus
            ? "ON ✅"
            : "OFF ❌"
        }\n` +
        `🎭 Status Emoji: ${
          settings.statusEmoji
        }`,

        message
      );

      break;
    }


    case "menu": {

      const menu =
`╭━━━〔 🪼 *BLACK BEAST MD* 〕━━━╮

⚡ *GENERAL*
${PREFIX}ping
${PREFIX}alive
${PREFIX}menu

👁️ *STATUS*
${PREFIX}autoview on
${PREFIX}autoview off
${PREFIX}autoreact on
${PREFIX}autoreact off
${PREFIX}statusemoji ❤️
${PREFIX}statusemoji random

╰━━━━━━━━━━━━━━━━━━━━╯

🪄 Black Beast Multi-Device Bot`;

      await sendText(
        sock,
        jid,
        menu,
        message
      );

      break;
    }


    case "autoview": {

      if (!isOwner(message)) {

        await sendText(
          sock,
          jid,
          "❌ Owner command.",
          message
        );

        return;
      }


      const value =
        (
          args[0] || ""
        ).toLowerCase();


      if (
        value !== "on" &&
        value !== "off"
      ) {

        await sendText(
          sock,
          jid,

          `Usage:\n` +
          `${PREFIX}autoview on\n` +
          `${PREFIX}autoview off`,

          message
        );

        return;
      }


      settings.autoViewStatus =
        value === "on";

      saveSettings();


      await sendText(
        sock,
        jid,

        `👁️ Auto Status View: *${
          value.toUpperCase()
        }*`,

        message
      );

      break;
    }


    case "autoreact": {

      if (!isOwner(message)) {

        await sendText(
          sock,
          jid,
          "❌ Owner command.",
          message
        );

        return;
      }


      const value =
        (
          args[0] || ""
        ).toLowerCase();


      if (
        value !== "on" &&
        value !== "off"
      ) {

        await sendText(
          sock,
          jid,

          `Usage:\n` +
          `${PREFIX}autoreact on\n` +
          `${PREFIX}autoreact off`,

          message
        );

        return;
      }


      settings.autoReactStatus =
        value === "on";

      saveSettings();


      await sendText(
        sock,
        jid,

        `💖 Auto Status React: *${
          value.toUpperCase()
        }*`,

        message
      );

      break;
    }


    case "statusemoji": {

      if (!isOwner(message)) {

        await sendText(
          sock,
          jid,
          "❌ Owner command.",
          message
        );

        return;
      }


      const value =
        args.join(" ").trim();


      if (!value) {

        await sendText(
          sock,
          jid,

          `Current status emoji: ${
            settings.statusEmoji
          }\n\n` +
          `Example:\n` +
          `${PREFIX}statusemoji ❤️\n` +
          `${PREFIX}statusemoji random`,

          message
        );

        return;
      }


      if (
        value.toLowerCase() ===
        "random"
      ) {

        settings.statusEmoji =
          "random";

      } else {

        settings.statusEmoji =
          value;
      }


      saveSettings();


      await sendText(
        sock,
        jid,

        `🎭 Status reaction changed to: *${
          settings.statusEmoji
        }*`,

        message
      );

      break;
    }


    default:
      break;

  }

}


async function startBlackBeast() {

  console.log("");
  console.log(
    "🪼 BLACK BEAST MD"
  );
  console.log(
    "Starting WhatsApp connection..."
  );
  console.log("");


  const {
    state,
    saveCreds
  } =
    await useMultiFileAuthState(
      SESSION_PATH
    );


  const {
    version
  } =
    await fetchLatestBaileysVersion();


  const sock =
    makeWASocket({

      version,

      auth: state,

      logger: pino({
        level: "silent"
      }),

      browser:
        Browsers.ubuntu(
          "Chrome"
        ),

      markOnlineOnConnect:
        false,

      syncFullHistory:
        false
    });


  sock.ev.on(
    "creds.update",
    saveCreds
  );


  if (
    !state.creds.registered &&
    PHONE_NUMBER
  ) {

    setTimeout(
      async () => {

        try {

          const code =
            await sock.requestPairingCode(
              PHONE_NUMBER
            );

          console.log(
            "🔐 PAIRING CODE:",
            code
          );

        } catch (error) {

          console.log(
            "❌ Pairing error:",
            error?.message
          );

        }

      },
      4000
    );

  }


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
        const message of messages
      ) {

        try {

          if (!message.message) {
            continue;
          }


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


          await handleCommand(
            sock,
            message
          );

        } catch (error) {

          console.log(
            "⚠️ Message error:",
            error?.message ||
            error
          );

        }

      }

    }
  );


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
        connection === "open"
      ) {

        reconnecting = false;

        console.log("");
        console.log(
          "✅ BLACK BEAST MD CONNECTED!"
        );

        console.log(
          `👁️ Auto Status View: ${
            settings.autoViewStatus
              ? "ON"
              : "OFF"
          }`
        );

        console.log(
          `💖 Auto Status React: ${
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

          reconnecting = true;

          console.log(
            "🔄 Reconnecting in 5 seconds..."
          );

          setTimeout(
            () => {

              reconnecting =
                false;

              startBlackBeast()
                .catch(
                  console.error
                );

            },
            5000
          );

        }

      }

    }
  );

}


process.on(
  "uncaughtException",
  error => {

    console.log(
      "Uncaught error:",
      error
    );

  }
);


process.on(
  "unhandledRejection",
  error => {

    console.log(
      "Unhandled error:",
      error
    );

  }
);


startBlackBeast()
  .catch(console.error);
