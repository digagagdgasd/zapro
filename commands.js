const { SlashCommandBuilder } = require("discord.js");

module.exports = [
  new SlashCommandBuilder()
    .setName("invites")
    .setDescription("Pokazuje statystyki zaproszeń użytkownika")
    .addUserOption((option) =>
      option
        .setName("osoba")
        .setDescription("Czyje zaproszenia pokazać (domyślnie Twoje)")
        .setRequired(false)
    ),
];
