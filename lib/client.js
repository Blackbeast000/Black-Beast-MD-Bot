import makeWASocket, {
  Browsers,
  fetchLatestBaileysVersion,
  useMultiFileAuthState
} from "@whiskeysockets/baileys";

import pino from "pino";

import {
  config
} from "../config.js";


export async function createClient() {

  const {
    state,
    saveCreds
  } =
    await useMultiFileAuthState(
      config.SESSION_PATH
    );


  const {
    version
  } =
    await fetchLatestBaileysVersion();


  const sock =
    makeWASocket({

      version,

      auth: state,

      logger:
        pino({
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


  return {
    sock,
    state
  };

}
