const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

async function ensureRole(guild, name, color, reason) {
  const existing = guild.roles.cache.find((r) => r.name === name);
  if (existing) return { role: existing, created: false };
  const role = await guild.roles.create({ name, color, reason, mentionable: true });
  return { role, created: true };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription("Crée les rôles du labo (« À vérifier » et « Membre ») et affiche les IDs à mettre dans le .env")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const guild = interaction.guild;

    const aVerifier = await ensureRole(guild, 'À vérifier', 0x99aab5, 'Setup LFI Lab — rôle temporaire des nouveaux membres');
    const membre = await ensureRole(guild, 'Membre', 0xe02b2b, 'Setup LFI Lab — rôle des membres validés');

    const botMember = guild.members.me;
    const botHighest = botMember.roles.highest;
    if (botHighest.position > 1) {
      await membre.role.setPosition(botHighest.position - 1);
      await aVerifier.role.setPosition(botHighest.position - 2);
    }

    const lines = [
      `**À vérifier** — ${aVerifier.created ? 'créé' : 'déjà présent'} — ID : \`${aVerifier.role.id}\``,
      `**Membre** — ${membre.created ? 'créé' : 'déjà présent'} — ID : \`${membre.role.id}\``,
      '',
      'Copie ces valeurs dans le `.env` :',
      `\`ROLE_A_VERIFIER_ID=${aVerifier.role.id}\``,
      `\`ROLE_MEMBRE_ID=${membre.role.id}\``,
      '',
      `⚠️ Rôles placés sous le rôle du bot (${botHighest}) dans la hiérarchie : le bot peut maintenant les attribuer.`,
    ];
    await interaction.editReply(lines.join('\n'));
  },
};
