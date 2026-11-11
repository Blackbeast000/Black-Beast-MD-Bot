import { registerCommand } from "../../lib/command.js";
import { reply } from "../../lib/message.js";
import { config } from "../../config.js";
import { settings, saveSettings } from "../../lib/database.js";

const categories = [
["𝐌𝐄𝐃𝐈𝐀", ".sticker .stickervid .toimage .tovideo .toaudio .tovoice .tourl .togif .todoc .toview .toviewonce .vv .vv2 .take .mediatag .removebg .imgtext .ocr .wm .sub .subtitle .mtovideo .couplepp .steal .del .delete .forward .volaudio .volvideo"],
["𝐒𝐓𝐈𝐂𝐊𝐄𝐑 𝐓𝐎𝐎𝐋𝐒", ".stickerinfo .txtsticker .tgsticker .album"],
["𝐎𝐖𝐍𝐄𝐑", ".owner .ping .runtime .profile .support .feedback .alive .setalive .setsudo .delsudo .listsudo .block .unblock .listblocked .setpp .delpp .setppname .setbio .getpp .getname .pinchat .unpinchat .join .joinch .leave .broadcast .broadcast2 .save .sendgclink .reactch .idch .checkidch .autotyping .autorecording .autoread .autoviewstatus .alwaysonline .autoreact .anticall .listgc .totalcmd .totalmembers .membercount .mblock .mbsearch"],
["𝐒𝐄𝐓𝐓𝐈𝐍𝐆𝐒", ".setprefix .public .private .setname .setowner .setmenuimage .setwelcome .setgoodbye .modstatus .modsettings"],
["𝐒𝐓𝐀𝐓𝐔𝐒", ".togcstatus .totgstatus2 .poststatus .mstatus .groupstatus"],
["𝐆𝐑𝐎𝐔𝐏", ".kick .add .promote .demote .promoteall .demoteall .demotealladmins .kickall .findfriends .ban .unban .listban .warn .unwarn .listwarn .resetwarns .autolink .mtag .tagall .hidetag .tagadmins .announce .open .close .opentime .closetime .setgcname .setgcdesc .setgcpp .delgcpp .getlink .revoke .acceptall .rejectall .gcinfo .mention .grouptag .groupid .listmembers .admins .pin .unpin .poll .creategc .left .find .listactive"],
["𝐆𝐑𝐎𝐔𝐏 𝐌𝐀𝐍𝐀𝐆𝐄𝐌𝐄𝐍𝐓", ".mute-gc .unmute-gc .announcement .report .event .eventinfo .online .contact"],
["𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍", ".antilink .antifwd .antibot .antigroupmention .antispam .antitag .antibadword .antibadwords .antipromote .antidemote .flood .antidelete .antigroupstatus"],
["𝐈𝐍𝐓𝐄𝐑𝐀𝐂𝐓𝐈𝐕𝐄", ".button .list .edit .keep .fwdviewonce .reactto .pollresults"],
["𝐈𝐌𝐀𝐆𝐄 𝐏𝐑𝐎𝐂𝐄𝐒𝐒𝐈𝐍𝐆", ".mich-meme .quoteimg .crop .resize .filter .wanted .wasted .jail .invert .rainbow .hd .enhance .carbon .brat"],
["𝐔𝐓𝐈𝐋𝐈𝐓𝐘", ".say .translate .tr .style .fancy .readmore .calc .timezone .botinfo .sessioninfo .status .calculator .morse .morsecode .ssweb .screenshot .imgur .get .checkweb .urlinfo .linkinfo .passcheck .passwordcheck .getdevice .archive .unarchive .setcmd .delcmd .listcmd .tts .speak .whois .app .dl .flip .reset .top .scores .pay .bet .rch .img .describe .qrcode .readqr .shorturl .pdftotext .advice .colorinfo .genderpredict .zipcode .aidetect .forecast"],
["𝐒𝐄𝐀𝐑𝐂𝐇", ".google .gsearch .wiki .wikipedia .npmsearch .npmstalk .pinterest .pixabay .gimage .dictionary .define .moviesearch .movieinfo .imdb .moviedb .recipe .weather .wth .wx .ipinfo .track-ip .myip .bible .quran .element .shazam .horoscope .tiktokstalk .igstalk .ytstalk .fbstalk .twstalk .wastalk .inspiration .nasaphoto .apod .news .randomfact .rfact .mfact .numberfact .asteroid .waifu .ero .artwork .musicinfo .michsearch .wallpaper"],
["𝐅𝐔𝐍 & 𝐒𝐎𝐂𝐈𝐀𝐋", ".truth .dare .wyr .wouldyou .ship .riddle .pickupline .rizz .insult .simi .catfact .catpic .dogpic .emojimix .emix .meme .joke .jokeplus .dadjoke .chucknorris .breakingbad .fact .quote .numbergame .8ball .fortune .tarot .battle"],
["𝐄𝐂𝐎𝐍𝐎𝐌𝐘", ".economy .bal .balance .wallet .daily .work .deposit .withdraw .give .rob .gamble .lb .leaderboard .shop .buy .inv .inventory .crime .hunt .fish .mine .level .ecoinfo .bail"],
["𝐀𝐍𝐈𝐌𝐄 & 𝐆𝐈𝐅", ".animenews .animewlp .animewallpaper .animechar .animerec .animesearch .animequote .digimon .hug .kiss .kill .slap .pat .lick .bite .yeet .bully .bonk .wink .poke .nom .smile .wave .blush .dance .cry .happy .laugh .angry .cuddle .highfive .shoot .sleep .awoo .smug .glomp .cringe .handhold .shinobu .fox .koala .bird .panda .dog .cat"],
["𝐄𝐏𝐇𝐎𝐓𝐎 𝐄𝐅𝐅𝐄𝐂𝐓𝐒", ".ephotolist .ephotostyles .glitchtext .cyberpunk .neonmetal .gaminglogo .graffiti .sandwriting .galaxy .rainbow .matrix .watercolor .neonlight .glitch2 .chalkboard .3dstone .3dgold .goldflag .smoke .ice .underwater .vaporwave .color .currency"],
["𝐀𝐈", ".ask .ai .gpt .codeai .codegen .imagine .imagine-ai .imagine2 .sdimage .aiimage .aiimage2 .aigenimage .flux .fluxxmd .pollinations .genimage .nanobananapro .gen .generate .gemini-vision .chatbot .summarize .summary .tldr .rewrite .explain"],
["𝐀𝐔𝐃𝐈𝐎 𝐄𝐅𝐅𝐄𝐂𝐓𝐒", ".bass .blown .deep .robot .tiny .chipmunk .slowed .reverb .nightcore .earrape .echo .underwater .telephone .reverse .vaporwave"],
["𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃", ".play .song .sing .music .sonu .scdlsearch .gitclone .pinterestdl .ytmp3 .ytmp4 .ytaudio .ytvideo .ytsearch .tiktok .tt .tiktokmp3 .tiktokimg .ttsearch .ig .igdl .fbdl .scdl .soundcloud .tw .dlall .downloadall .apk .apkdl .apkdownload .mediafire .mfdl .pintdl .gdrive .spotifysearch .spsearch .spotifydl .lyrics .lyric .lyric2 .film .movie .movie2 .movie2detail .moviebox .moviedetail .movie-dl .cinesubz .video .moviedl .seriesdl .michsearch .trending"],
["𝐒𝐏𝐎𝐑𝐓𝐒", ".livescore .scores .fixtures .schedule .sportnews .standings .table .team .player .league .h2h .sporttrivia .sportanswer .transfers .transfernews .sportstats .f1 .nhl"],
["𝐅𝐔𝐍 𝐅𝐀𝐂𝐓𝐒 & 𝐈𝐍𝐅𝐎", ".cocktail .makeup .disney .remotejobs .chucknorris .asteroid .artwork .nasaphoto"],
["𝐆𝐀𝐌𝐄𝐒", ".games .gamelist .tictactoe .ttt .tttmove .numguess .numbergame .guess .rps .trivia .answer .scramble .unscramble .hangman .hmguess .mathquiz .mathans .dice .coinflip .wouldyou .wyr .wordchain .wcg .emojiquiz .eqanswer .sporttrivia .sportanswer .endgame .tetris .2048 .flappy .xo .simon .snake .breakout .pong .whack .invaders .memory .minesweeper .hangmangame .connect4 .reaction .bubblepop .wordle .wordsearch .rpsgame .checkers .stacktower .sudoku .fruitslicer .archery .airhockey .chess .ludo"]
];

const shortSections = [
["𝐆𝐄𝐍𝐄𝐑𝐀𝐋", ".alive .menu .menu2 .ping .runtime .owner .repo"],
["𝐆𝐑𝐎𝐔𝐏", ".kick .add .promote .demote .tagall .hidetag .groupinfo"],
["𝐌𝐄𝐃𝐈𝐀", ".sticker .toimage .toaudio .tourl .take .img"],
["𝐎𝐖𝐍𝐄𝐑", ".setprefix .setname .setbio .autoreact .block .unblock .restart"],
["𝐀𝐈 & 𝐒𝐄𝐀𝐑𝐂𝐇", ".ai .ask .imagine .google .wiki .weather .news"],
["𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃", ".play .song .video .tiktok .ig .ytmp3 .ytmp4"],
["𝐆𝐀𝐌𝐄𝐒", ".games .ttt .rps .trivia .wordle .chess"]
];

function runtime() {
  const seconds = Math.floor(process.uptime());
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return days ? `${days}d ${hours}h ${minutes}m` : `${hours}h ${minutes}m ${seconds % 60}s`;
}

function buildMenu(prefix, mode, short = false) {
  const owner = config.OWNER_NUMBER || "𝐏𝐑𝐈𝐍𝐂𝐄";
  const bot = config.PHONE_NUMBER || config.OWNER_NUMBER || "Not linked";
  const lines = [
    `╭✰ 𓉳 𝐏𝐫𝐢𝐧𝐜𝐞 🥀`,
    `┃ 📱 𝐕𝐞𝐫𝐬𝐢𝐨𝐧: ${config.VERSION}`,
    `┃ 👑 𝐎𝐰𝐧𝐞𝐫: ${owner}`,
    `┃ 👤 𝐔𝐬𝐞𝐫: 𝐏𝐫𝐢𝐧𝐜𝐞 𝐄𝐝𝐢𝐭`,
    `┃ 🤖 𝐁𝐨𝐭: ${bot}`,
    `┃ ⏰ 𝐑𝐮𝐧𝐭𝐢𝐦𝐞: ${runtime()}`,
    `┃ 🔧 𝐌𝐨𝐝𝐞: ${String(mode).toUpperCase()}`,
    `┃ 📝 𝐏𝐫𝐞𝐟𝐢𝐱: ${prefix}`,
    `┃ 👥 𝐒𝐭𝐚𝐭𝐮𝐬: Private Chat`,
    `┃ 🖥️ 𝐇𝐨𝐬𝐭: ${process.env.HOST_NAME || "Pterodactyl"}`,
    `┃ 💻 𝐏𝐥𝐚𝐭𝐟𝐨𝐫𝐦: ${process.platform}`,
    `┃ 🏷️ ᴘʀᴏᴅᴜᴄᴛ ᴏꜰ ᴍɪᴄʜɪᴋᴏ ɪɴᴄ`,
    `╰✰`,
    `▶ᴛʏᴘᴇ ${prefix}menu2 ғᴏʀ sʜᴏʀᴛᴇʀ ᴍᴇɴᴜ ʟɪsᴛ`,
    ` `,
    `【 𝐂𝐎𝐌𝐌𝐀𝐍𝐃𝐒 】`
  ];
  for (const [title, commands] of (short ? shortSections : categories)) {
    lines.push("", `╭✰ ⟬ ${title} ⟭`);
    for (const command of commands.split(" ")) lines.push(`│ ${prefix}${command.slice(1)}`);
    lines.push("╰✰");
  }
  lines.push("", "╭━━━━━━━━━━━━━━━━━━━━━━╮", "┃   ♛ 𝐏𝐎𝐖𝐄𝐑𝐄𝐃 𝐁𝐘 𝐏𝐫𝐢𝐧𝐜𝐞 𝐄𝐝𝐢𝐭 🫅", "╰━━━━━━━━━━━━━━━━━━━━━━╯");
  return lines.join("\n");
}

async function sendMenu(sock, message, caption) {
  const jid = message.key.remoteJid;
  const imageUrl = settings.menuImage || process.env.MENU_IMAGE_URL;
  if (imageUrl) {
    try {
      return await sock.sendMessage(jid, { image: { url: imageUrl }, caption }, { quoted: message });
    } catch (error) {
      console.warn("[menu] Image could not be sent; sending text menu:", error.message);
    }
  }
  return reply(sock, message, caption);
}

registerCommand({ name: "menu", aliases: ["help"], category: "general", description: "Show the full Prince menu" },
  async ({ sock, message }) => sendMenu(sock, message, buildMenu(settings.prefix || config.PREFIX, settings.mode || config.MODE)));

registerCommand({ name: "menu2", category: "general", description: "Show a shorter Prince menu" },
  async ({ sock, message }) => sendMenu(sock, message, buildMenu(settings.prefix || config.PREFIX, settings.mode || config.MODE, true)));

registerCommand({ name: "setmenuimage", category: "owner", ownerOnly: true, description: "Set the image displayed with the menu" },
  async ({ sock, message, args }) => {
    const url = args[0];
    if (!url || !/^https?:\/\//i.test(url)) return reply(sock, message, "Usage: .setmenuimage https://your-image-url");
    settings.menuImage = url;
    saveSettings(settings);
    return reply(sock, message, "♛ Prince menu image updated successfully.");
  });
