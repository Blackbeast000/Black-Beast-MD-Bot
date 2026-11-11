import { registerCommand } from "../../lib/command.js";
import { reply } from "../../lib/message.js";
import { config } from "../../config.js";
import { settings } from "../../lib/database.js";

function formatRuntime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${hours}h ${minutes}m ${secs}s`;
}

const sections = [
  ["𝐆𝐄𝐍𝐄𝐑𝐀𝐋", ["alive", "menu", "help", "ping", "runtime", "owner", "repo"]],
  ["𝐆𝐑𝐎𝐔𝐏", ["kick", "add", "promote", "demote", "tagall", "hidetag", "groupinfo", "welcome", "goodbye"]],
  ["𝐌𝐄𝐃𝐈𝐀", ["sticker", "toimage", "take", "url", "img", "play", "video"]],
  ["𝐎𝐖𝐍𝐄𝐑", ["setprefix", "setname", "setbio", "autolike", "autoreact", "block", "unblock", "restart"]]
];

registerCommand(
  {
    name: "menu",
    aliases: ["help"],
    category: "general",
    description: "Show the Prince command menu"
  },
  async ({ sock, message }) => {
    const prefix = settings.prefix || config.PREFIX;
    const mode = String(settings.mode || config.MODE).toUpperCase();
    const lines = [
      `╭━━━〔 ♛ 𝐏𝐑𝐈𝐍𝐂𝐄 𝐌𝐄𝐍𝐔 ♛ 〕━━━╮`,
      `┃`,
      `┃  ♛ 𝐏𝐑𝐄𝐅𝐈𝐗 : ${prefix}`,
      `┃  ♛ 𝐎𝐖𝐍𝐄𝐑 : 𝐏𝐑𝐈𝐍𝐂𝐄`,
      `┃  ♛ 𝐌𝐎𝐃𝐄 : ${mode}`,
      `┃  ♛ 𝐒𝐓𝐀𝐓𝐔𝐒 : 𝐀𝐂𝐓𝐈𝐕𝐄`,
      `┃`,
      `╰━━━━━━━━━━━━━━━━━━━━━━╯`
    ];

    for (const [title, commands] of sections) {
      lines.push("", `╭━━━〔 ♛ ${title} 〕━━━╮`);
      for (const command of commands) {
        lines.push(`┃ ♛ ${prefix}${command}`);
      }
      lines.push("╰━━━━━━━━━━━━━━━━━━━━━━╯");
    }

    lines.push(
      "",
      "╭━━━━━━━━━━━━━━━━━━━━━━╮",
      "┃   ♛ 𝐏𝐎𝐖𝐄𝐑𝐄𝐃 𝐁𝐘 𝐏𝐑𝐈𝐍𝐂𝐄 🥀",
      "╰━━━━━━━━━━━━━━━━━━━━━━╯"
    );

    await reply(sock, message, lines.join("\n"));
  }
);
