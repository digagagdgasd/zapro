require("dotenv").config();

const { REST, Routes } = require("discord.js");
const commands = require("./commands");

const { TOKEN: token, CLIENT_ID: clientId, GUILD_ID: guildId } = process.env;
if (!token || !clientId || !guildId) {
  console.error("Uzupełnij TOKEN, CLIENT_ID i GUILD_ID w pliku .env.");
  process.exit(1);
}

const rest = new REST({ version: "10" }).setToken(token);

(async () => {
  try {
    const command = commands[0];
    const existing = await rest.get(Routes.applicationGuildCommands(clientId, guildId));
    const current = existing.find((item) => item.name === command.name);
    const route = current
      ? Routes.applicationGuildCommand(clientId, guildId, current.id)
      : Routes.applicationGuildCommands(clientId, guildId);
    const method = current ? "patch" : "post";

    await rest[method](route, { body: command.toJSON() });
    console.log("Komenda /invites została dodana lub zaktualizowana.");
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
})();
