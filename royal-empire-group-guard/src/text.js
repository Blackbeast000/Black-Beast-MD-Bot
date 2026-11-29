export const COMMANDS = [
  "kick","add","promote","demote","promoteall","demoteall","demotealladmins","kickall",
  "findfriends","ban","unban","listban","warn","unwarn","listwarn","resetwarns","autolink",
  "mtag","tagall","hidetag","tagadmins","announce","open","close","opentime","closetime",
  "setgcname","setgcdesc","setgcpp","delgcpp","getlink","revoke","acceptall","rejectall",
  "gcinfo","mention","grouptag","groupid","listmembers","admins","pin","unpin","poll",
  "creategc","left","find","listactive",
  "mute-gc","unmute-gc","announcement","report","event","eventinfo","online","contact",
  "antilink","antifwd","antibot","antigroupmention","antispam","antitag","antibadword",
  "antibadwords","antipromote","antidemote","flood","antidelete","antigroupstatus","antiaudio",
  "menu","help","command","rules","setrules"
];

const GROUP = [
  ".kick",".add",".promote",".demote",".promoteall",".demoteall",".demotealladmins",".kickall",
  ".findfriends",".ban",".unban",".listban",".warn",".unwarn",".listwarn",".resetwarns",
  ".autolink",".mtag",".tagall",".hidetag",".tagadmins",".announce",".open",".close",
  ".opentime",".closetime",".setgcname",".setgcdesc",".setgcpp",".delgcpp",".getlink",".revoke",
  ".acceptall",".rejectall",".gcinfo",".mention",".grouptag",".groupid",".listmembers",".admins",
  ".pin",".unpin",".poll",".creategc",".left",".find",".listactive"
];
const MANAGEMENT = [".mute-gc",".unmute-gc",".announcement",".report",".event",".eventinfo",".online",".contact"];
const PROTECTION = [".antilink",".antifwd",".antibot",".antigroupmention",".antispam",".antitag",
  ".antibadword",".antibadwords",".antipromote",".antidemote",".flood",".antidelete",".antigroupstatus",".antiaudio"];

export function menuText(prefix, aliases = {}) {
  const list = (items) => {
    const names = items.map(c => {
      const bare = c.slice(1);
      const active = aliases[bare] ? prefix + aliases[bare] : prefix + bare;
      return "› " + active;
    });
    const rows = [];
    for (let i=0;i<names.length;i+=2) rows.push(names.slice(i,i+2).join("  "));
    return rows.join("\\n");
  };
  return [
    "╭── 𝚁𝙾𝚈𝙰𝙻 𝙴𝙼𝙿𝙸𝚁𝙴 🛡️ ──╮",
    "│ ⌁ 𝙶𝚁𝙾𝚄𝙿",
    list(GROUP),
    "│ ⌁ 𝙼𝙰𝙽𝙰𝙶𝙴",
    list(MANAGEMENT),
    "│ ⌁ 𝙿𝚁𝙾𝚃𝙴𝙲𝚃",
    list(PROTECTION),
    "│ ⌁ 𝙼𝙸𝚂𝙲",
    "› " + prefix + "menu  › " + prefix + "rules  › " + prefix + "setrules  › " + prefix + "command",
    "╰── 𝚂𝙴𝙲𝚄𝚁𝙸𝚃𝚈 𝙼𝙾𝙳𝙴 ──╯"
  ].join("\n");
}

export const short = {
  active: "🛡️ 𝙰𝙲𝚃𝙸𝚅𝙴",
  off: "⚪ 𝙾𝙵𝙵",
  deleted: "🗑️ 𝙳𝙴𝙻𝙴𝚃𝙴𝙳",
  removed: "⛔ 𝚁𝙴𝙼𝙾𝚅𝙴𝙳 • 𝙶𝙾𝙾𝙳𝙱𝚈𝙴 👋",
  error: "⚠️ 𝙵𝙰𝙸𝙻𝙴𝙳",
  admin: "🔒 𝙰𝙳𝙼𝙸𝙽 𝙾𝙽𝙻𝚈",
  botAdmin: "⚠️ 𝙱𝙾𝚃 𝙽𝙴𝙴𝙳𝚂 𝙰𝙳𝙼𝙸𝙽",
  saved: "✅ 𝚂𝙰𝚅𝙴𝙳",
  notFound: "❔ 𝙽𝙾𝚃 𝙵𝙾𝚄𝙽𝙳"
};
