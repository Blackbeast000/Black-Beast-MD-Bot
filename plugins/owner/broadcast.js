import {
  existsSync,
  readFileSync,
  writeFileSync
} from "fs";

import {
  join
} from "path";

import {
  registerCommand
} from "../../lib/command.js";

import {
  reply
} from "../../lib/message.js";

import {
  config
} from "../../config.js";


const LIST_FILE =
  join(
    config.DATA_PATH,
    "broadcast-list.json"
  );


function loadList() {

  if (
    !existsSync(
      LIST_FILE
    )
  ) {

    return [];
  }


  try {

    const data =
      JSON.parse(
        readFileSync(
          LIST_FILE,
          "utf8"
        )
      );


    return Array.isArray(data)
      ? data
      : [];

  } catch {

    return [];
  }
}


function saveList(
  list
) {

  writeFileSync(

    LIST_FILE,

    JSON.stringify(
      list,
      null,
      2
    )

  );
}


function normalizeNumber(
  value = ""
) {

  return value
    .replace(
      /[^0-9]/g,
      ""
    );
}


function sleep(ms) {

  return new Promise(
    resolve =>
      setTimeout(
        resolve,
        ms
      )
  );
}


/* ADD NUMBER */

registerCommand(
  {
    name: "addbroadcast",
    category: "owner",
    ownerOnly: true,
    description: "Add an approved broadcast recipient"
  },

  async ({
    sock,
    message,
    args
  }) => {

    const number =
      normalizeNumber(
        args[0] || ""
      );


    if (
      number.length < 7
    ) {

      return reply(
        sock,
        message,
        "Usage: .addbroadcast 23480XXXXXXXX"
      );
    }


    const list =
      loadList();


    if (
      list.includes(number)
    ) {

      return reply(
        sock,
        message,
        "ℹ️ That number is already on the broadcast list."
      );
    }


    list.push(number);

    saveList(list);


    await reply(
      sock,
      message,

      `✅ Added +${number}\n\n📢 Broadcast list: ${list.length}`
    );
  }
);


/* REMOVE NUMBER */

registerCommand(
  {
    name: "removebroadcast",
    aliases: [
      "delbroadcast"
    ],
    category: "owner",
    ownerOnly: true,
    description: "Remove a broadcast recipient"
  },

  async ({
    sock,
    message,
    args
  }) => {

    const number =
      normalizeNumber(
        args[0] || ""
      );


    if (!number) {

      return reply(
        sock,
        message,
        "Usage: .removebroadcast 23480XXXXXXXX"
      );
    }


    let list =
      loadList();


    if (
      !list.includes(number)
    ) {

      return reply(
        sock,
        message,
        "❌ That number is not on the broadcast list."
      );
    }


    list =
      list.filter(
        item =>
          item !== number
      );


    saveList(list);


    await reply(
      sock,
      message,

      `✅ Removed +${number}\n\n📢 Broadcast list: ${list.length}`
    );
  }
);


/* SHOW LIST */

registerCommand(
  {
    name: "broadcastlist",
    aliases: [
      "bclist"
    ],
    category: "owner",
    ownerOnly: true,
    description: "Show approved broadcast recipients"
  },

  async ({
    sock,
    message
  }) => {

    const list =
      loadList();


    if (
      !list.length
    ) {

      return reply(
        sock,
        message,
        "📭 Broadcast list is empty."
      );
    }


    const text =
      list
        .map(
          (
            number,
            index
          ) =>
            `${index + 1}. +${number}`
        )
        .join("\n");


    await reply(
      sock,
      message,

`📢 *BROADCAST LIST*

${text}

Total: ${list.length}`
    );
  }
);


/* CLEAR LIST */

registerCommand(
  {
    name: "clearbroadcast",
    category: "owner",
    ownerOnly: true,
    description: "Clear approved broadcast list"
  },

  async ({
    sock,
    message,
    args
  }) => {

    if (
      (
        args[0] ||
        ""
      ).toLowerCase() !==
      "confirm"
    ) {

      return reply(
        sock,
        message,

`⚠️ This removes everyone from the broadcast list.

Use:
.clearbroadcast confirm`
      );
    }


    saveList([]);


    await reply(
      sock,
      message,
      "✅ Broadcast list cleared."
    );
  }
);


/* SEND BROADCAST */

registerCommand(
  {
    name: "broadcast",
    aliases: [
      "bc"
    ],
    category: "owner",
    ownerOnly: true,
    description: "Send to approved broadcast recipients"
  },

  async ({
    sock,
    message,
    args
  }) => {

    const text =
      args.join(" ").trim();


    if (!text) {

      return reply(
        sock,
        message,

`Usage:

.broadcast Your message here`
      );
    }


    const list =
      loadList();


    if (
      !list.length
    ) {

      return reply(
        sock,
        message,

`❌ Broadcast list is empty.

Add recipients first:

.addbroadcast 23480XXXXXXXX`
      );
    }


    await reply(
      sock,
      message,

      `📢 Starting broadcast to ${list.length} approved recipient(s)...`
    );


    let sent = 0;
    let failed = 0;


    for (
      const number
      of list
    ) {

      const jid =
        `${number}@s.whatsapp.net`;


      try {

        const check =
          await sock.onWhatsApp(
            number
          );


        if (
          !check?.[0]?.exists
        ) {

          failed++;

          continue;
        }


        await sock.sendMessage(
          check[0].jid ||
          jid,

          {
            text
          }
        );


        sent++;


      } catch (error) {

        console.log(
          `Broadcast failed for ${number}:`,
          error?.message ||
          error
        );


        failed++;
      }


      /*
        Delay between recipients.
        Don't remove this.
      */

      await sleep(
        4000 +
        Math.floor(
          Math.random() *
          3000
        )
      );

    }


    await reply(
      sock,
      message,

`✅ *BROADCAST COMPLETE*

Sent: ${sent}
Failed: ${failed}
Total: ${list.length}`
    );
  }
);
