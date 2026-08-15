require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const {
  Client,
  EmbedBuilder,
  GatewayIntentBits,
} = require("discord.js");
const commands = require("./commands");

const CONFIG_PATH = path.join(__dirname, "config.json");
const COLOR = "#00FFFF";
const inviteCache = new Map();

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    return { inviteStats: {}, memberInvites: {} };
  }

  const saved = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
  return {
    inviteStats: saved.inviteStats || {},
    memberInvites: saved.memberInvites || {},
  };
}

let config = loadConfig();

function saveConfig() {
  fs.writeFileSync(CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`);
}

function statsFor(guildId, userId) {
  config.inviteStats[guildId] ||= {};
  config.inviteStats[guildId][userId] ||= { joins: 0, leaves: 0, fake: 0 };
  return config.inviteStats[guildId][userId];
}

function memberKey(guildId, memberId) {
  return `${guildId}:${memberId}`;
}

async function refreshInviteCache(guild) {
  const invites = await guild.invites.fetch().catch((error) => {
    console.error("Nie udało się pobrać zaproszeń:", error.message);
    return null;
  });

  if (invites) {
    inviteCache.set(guild.id, new Map(invites.map((invite) => [invite.code, invite.uses || 0])));
  }
}

async function findUsedInvite(guild) {
  const previous = inviteCache.get(guild.id) || new Map();
  const invites = await guild.invites.fetch().catch((error) => {
    console.error("Nie udało się sprawdzić użytego zaproszenia:", error.message);
    return null;
  });

  if (!invites) return null;

  const used = invites.find((invite) => (invite.uses || 0) > (previous.get(invite.code) || 0));
  inviteCache.set(guild.id, new Map(invites.map((invite) => [invite.code, invite.uses || 0])));
  return used || null;
}

function isLikelyFakeAccount(user) {
  return Date.now() - user.createdTimestamp < 7 * 24 * 60 * 60 * 1000;
}

function invitesEmbed(guild, user, stats) {
  const active = Math.max(0, stats.joins - stats.leaves - stats.fake);
  return new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name: user.username, iconURL: user.displayAvatarURL({ size: 128 }) })
    .setThumbnail(user.displayAvatarURL({ size: 256 }))
    .setDescription([
      `**${user}**`,
      "",
      `✅ **${stats.joins}** osób dołączyło`,
      `❌ **${stats.leaves}** osób opuściło serwer`,
      `💩 **${stats.fake}** fałszywych kont`,
      "",
      `Masz obecnie **${active}** aktywnych zaproszeń! 👏`,
    ].join("\n"))
    .setFooter({ text: guild.name, iconURL: guild.iconURL() || undefined })
    .setTimestamp();
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildInvites],
});

client.once("clientReady", async () => {
  console.log(`Zalogowano jako ${client.user.tag}`);
  const guild = process.env.GUILD_ID
    ? await client.guilds.fetch(process.env.GUILD_ID).catch(() => null)
    : null;

  if (!guild) {
    console.warn("Nie znaleziono serwera. Sprawdź GUILD_ID w pliku .env.");
    return;
  }

  const command = commands[0];
  const existing = (await guild.commands.fetch()).find((item) => item.name === command.name);
  if (existing) {
    await existing.edit(command.toJSON());
  } else {
    await guild.commands.create(command.toJSON());
  }
  await refreshInviteCache(guild);
  console.log("Komenda /invites została dodana lub zaktualizowana.");
});

client.on("inviteCreate", (invite) => refreshInviteCache(invite.guild));
client.on("inviteDelete", (invite) => refreshInviteCache(invite.guild));

client.on("guildMemberAdd", async (member) => {
  const usedInvite = await findUsedInvite(member.guild);
  const inviterId = usedInvite?.inviter?.id;

  if (!inviterId || inviterId === member.id) return;

  const stats = statsFor(member.guild.id, inviterId);
  stats.joins += 1;
  if (isLikelyFakeAccount(member.user)) stats.fake += 1;
  config.memberInvites[memberKey(member.guild.id, member.id)] = inviterId;
  saveConfig();
});

client.on("guildMemberRemove", async (member) => {
  const key = memberKey(member.guild.id, member.id);
  const inviterId = config.memberInvites[key];

  if (inviterId) {
    statsFor(member.guild.id, inviterId).leaves += 1;
    delete config.memberInvites[key];
    saveConfig();
  }

  await refreshInviteCache(member.guild);
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== "invites") return;

  const user = interaction.options.getUser("osoba") || interaction.user;
  const stats = statsFor(interaction.guild.id, user.id);
  return interaction.reply({ embeds: [invitesEmbed(interaction.guild, user, stats)] });
});

if (!process.env.TOKEN) {
  console.error("Brakuje TOKEN w pliku .env.");
  process.exit(1);
}

client.login(process.env.TOKEN);
