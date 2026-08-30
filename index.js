import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState
} from "@whiskeysockets/baileys";

import pino from "pino";

const SESSION_PATH =
  process.env.SESSION_PATH || "./session";

const PHONE_NUMBER =
  (process.env.PHONE_NUMBER || "")
    .replace(/[^0-9]/g, "");

let reconnecting = false;


async function startBlackBeast() {

  console.log("");
  console.log("🪼 BLACK BEAST MD");
  console.log("Starting WhatsApp connection...");
  console.log("");

  const {
    state,
    saveCreds
  } = await useMultiFileAuthState(
    SESSION_PATH
  );


  const {
    version
  } = await fetchLatestBaileysVersion();


  const sock = makeWASocket({

    version,

    auth: state,

    logger: pino({
      level: "silent"
    }),

    browser: Browsers.ubuntu(
      "Chrome"
    ),

    markOnlineOnConnect: false,

    syncFullHistory: false
  });


  sock.ev.on(
    "creds.update",
    saveCreds
  );


  if (
    !state.creds.registered
  ) {

    if (!PHONE_NUMBER) {

      console.log(
        "❌ PHONE_NUMBER has not been set."
      );

      console.log(
        "Add PHONE_NUMBER in Railway variables."
      );

    } else {

      setTimeout(
        async () => {

          try {

            const code =
              await sock.requestPairingCode(
                PHONE_NUMBER
              );

            console.log("");
            console.log(
              "━━━━━━━━━━━━━━━━━━━━"
            );

            console.log(
              "🔐 WHATSAPP PAIRING CODE"
            );

            console.log("");
            console.log(code);
            console.log("");

            console.log(
              "WhatsApp → Linked devices"
            );

            console.log(
              "→ Link a device"
            );

            console.log(
              "→ Link with phone number"
            );

            console.log(
              "━━━━━━━━━━━━━━━━━━━━"
            );

          } catch (error) {

            console.error(
              "❌ Pairing code error:",
              error?.message || error
            );

          }

        },
        4000
      );

    }

  }


  sock.ev.on(
    "connection.update",
    async (update) => {

      const {
        connection,
        lastDisconnect
      } = update;


      if (
        connection === "connecting"
      ) {

        console.log(
          "🔄 Connecting to WhatsApp..."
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
          "🪼 WhatsApp bot is online."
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
          "⚠️ WhatsApp connection closed."
        );


        if (
          statusCode ===
          DisconnectReason.loggedOut
        ) {

          console.log(
            "❌ WhatsApp session logged out."
          );

          console.log(
            "Delete the session and pair again."
          );

          return;

        }


        if (!reconnecting) {

          reconnecting = true;

          console.log(
            "🔄 Reconnecting..."
          );


          setTimeout(
            () => {

              reconnecting = false;

              startBlackBeast()
                .catch(console.error);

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

    console.error(
      "Uncaught error:",
      error
    );

  }
);


process.on(
  "unhandledRejection",
  error => {

    console.error(
      "Unhandled error:",
      error
    );

  }
);


startBlackBeast()
  .catch(console.error);import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState
} from "@whiskeysockets/baileys";

import pino from "pino";

const SESSION_PATH =
  process.env.SESSION_PATH || "./session";

const PHONE_NUMBER =
  (process.env.PHONE_NUMBER || "")
    .replace(/[^0-9]/g, "");

let reconnecting = false;


async function startBlackBeast() {

  console.log("");
  console.log("🪼 BLACK BEAST MD");
  console.log("Starting WhatsApp connection...");
  console.log("");

  const {
    state,
    saveCreds
  } = await useMultiFileAuthState(
    SESSION_PATH
  );


  const {
    version
  } = await fetchLatestBaileysVersion();


  const sock = makeWASocket({

    version,

    auth: state,

    logger: pino({
      level: "silent"
    }),

    browser: Browsers.ubuntu(
      "Chrome"
    ),

    markOnlineOnConnect: false,

    syncFullHistory: false
  });


  sock.ev.on(
    "creds.update",
    saveCreds
  );


  if (
    !state.creds.registered
  ) {

    if (!PHONE_NUMBER) {

      console.log(
        "❌ PHONE_NUMBER has not been set."
      );

      console.log(
        "Add PHONE_NUMBER in Railway variables."
      );

    } else {

      setTimeout(
        async () => {

          try {

            const code =
              await sock.requestPairingCode(
                PHONE_NUMBER
              );

            console.log("");
            console.log(
              "━━━━━━━━━━━━━━━━━━━━"
            );

            console.log(
              "🔐 WHATSAPP PAIRING CODE"
            );

            console.log("");
            console.log(code);
            console.log("");

            console.log(
              "WhatsApp → Linked devices"
            );

            console.log(
              "→ Link a device"
            );

            console.log(
              "→ Link with phone number"
            );

            console.log(
              "━━━━━━━━━━━━━━━━━━━━"
            );

          } catch (error) {

            console.error(
              "❌ Pairing code error:",
              error?.message || error
            );

          }

        },
        4000
      );

    }

  }


  sock.ev.on(
    "connection.update",
    async (update) => {

      const {
        connection,
        lastDisconnect
      } = update;


      if (
        connection === "connecting"
      ) {

        console.log(
          "🔄 Connecting to WhatsApp..."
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
          "🪼 WhatsApp bot is online."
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
          "⚠️ WhatsApp connection closed."
        );


        if (
          statusCode ===
          DisconnectReason.loggedOut
        ) {

          console.log(
            "❌ WhatsApp session logged out."
          );

          console.log(
            "Delete the session and pair again."
          );

          return;

        }


        if (!reconnecting) {

          reconnecting = true;

          console.log(
            "🔄 Reconnecting..."
          );


          setTimeout(
            () => {

              reconnecting = false;

              startBlackBeast()
                .catch(console.error);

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

    console.error(
      "Uncaught error:",
      error
    );

  }
);


process.on(
  "unhandledRejection",
  error => {

    console.error(
      "Unhandled error:",
      error
    );

  }
);


startBlackBeast()
  .catch(console.error);
