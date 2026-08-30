import {
  existsSync,
  readFileSync
} from "fs";

import {
  join
} from "path";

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

import {
  settings
} from "../../lib/database.js";


const MENU_IMAGE =
  join(
    process.cwd(),
    "assets",
    "menu.jpg"
  );


function formatRuntime(
  seconds
) {

  const hours =
    Math.floor(
      seconds / 3600
    );

  const minutes =
    Math.floor(
      (seconds % 3600) / 60
    );

  const secs =
    Math.floor(
      seconds % 60
    );

  return `${hours}h ${minutes}m ${secs}s`;
}


registerCommand(
  {
    name: "menu",
    aliases: ["help"],
    category: "general",
    description: "Show Black Beast commands"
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


      if (
        !categories[category]
      ) {

        categories[category] = [];
      }


      categories[category]
        .push(command.name);
    }


    const prefix =
      settings.prefix ||
      config.PREFIX;


    let menu =
`╭━━━〔 🪼 *${config.BOT_NAME}* 〕━━━╮
│
│ 👑 BLACK BEAST MD
│ ⚡ Version: ${config.VERSION}
│ 🌐 Mode: ${settings.mode}
│ 🔑 Prefix: ${prefix}
│ 🧩 Commands: ${commands.length}
│ ⏱️ Runtime: ${formatRuntime(process.uptime())}
│
╰━━━━━━━━━━━━━━━━━━━━╯
`;


    const categoryOrder = [
      "general",
      "status",
      "message",
      "media",
      "sticker",
      "group",
      "owner",
      "contact",
      "download",
      "ai",
      "search",
      "tools",
      "utility",
      "text",
      "fun",
      "system"
    ];


    const used =
      new Set();


    for (
      const category
      of categoryOrder
    ) {

      const names =
        categories[category];


      if (
        !names ||
        !names.length
      ) {

        continue;
      }


      used.add(category);


      menu +=
`\n╭──〔 *${category.toUpperCase()}* 〕\n`;


      for (
        const name
        of names.sort()
      ) {

        menu +=
          `│ ◦ ${prefix}${name}\n`;
      }


      menu +=
        `╰──────────────\n`;
    }


    /*
      Any future category not listed
      above will still appear.
    */

    for (
      const [
        category,
        names
      ]
      of Object.entries(
        categories
      )
    ) {

      if (
        used.has(category)
      ) {

        continue;
      }


      menu +=
`\n╭──〔 *${category.toUpperCase()}* 〕\n`;


      for (
        const name
        of names.sort()
      ) {

        menu +=
          `│ ◦ ${prefix}${name}\n`;
      }


      menu +=
        `╰──────────────\n`;
    }


    menu +=
`\n🪼 *BLACK BEAST MD*
⚡ Fast • Powerful • Always Ready`;


    /*
      MENU WITH IMAGE
    */

    if (
      existsSync(
        MENU_IMAGE
      )
    ) {

      const image =
        readFileSync(
          MENU_IMAGE
        );


      await sock.sendMessage(
        message.key.remoteJid,

        {
          image,

          caption:
            menu
        },

        {
          quoted:
            message
        }
      );


      return;
    }


    /*
      FALLBACK:
      If menu.jpg is missing,
      the menu still works.
    */

    await reply(
      sock,
      message,
      menu
    );
  }
);
