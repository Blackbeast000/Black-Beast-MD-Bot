import {
  registerCommand
} from "../../lib/command.js";

import {
  reply
} from "../../lib/message.js";

import {
  config
} from "../../config.js";


registerCommand(
  {
    name: "owner",
    category: "general",
    description: "Show bot owner"
  },

  async ({
    sock,
    message
  }) => {

    await reply(
      sock,
      message,
      `👑 *BLACK BEAST OWNER*\n\n+${config.OWNER_NUMBER}`
    );
  }
);
