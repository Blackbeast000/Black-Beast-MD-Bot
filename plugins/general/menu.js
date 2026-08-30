import {
  registerCommand,
  getCommands
} from "../../lib/command.js";

import {
  reply
} from "../../lib/message.js";

import {
  config
} from "../../config.js";


registerCommand(
  {
    name: "menu",
    aliases: ["help"],
    category: "general",
    description: "Show all commands"
  },

  async ({
    sock,
    message
  }) => {

    const commands =
      getCommands();


    const categories = {};


    for (
      const command of commands
    ) {

      const category =
        command.category ||
        "general";


      if (!categories[category]) {

        categories[category] = [];
      }


      categories[category]
        .push(command.name);
    }


    let text =
`╭━━〔 🪼 *${config.BOT_NAME}* 〕━━╮

⚡ Version: ${config.VERSION}
🔑 Prefix: ${config.PREFIX}
`;


    for (
      const [
        category,
        names
      ] of Object.entries(
        categories
      )
    ) {

      text +=
`\n━━━ ${category.toUpperCase()} ━━━\n`;


      for (
        const name of names.sort()
      ) {

        text +=
          `${config.PREFIX}${name}\n`;
      }

    }


    text +=
`\n╰━━━━━━━━━━━━━━━━╯`;


    await reply(
      sock,
      message,
      text
    );
  }
);
