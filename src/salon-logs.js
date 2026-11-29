// Résolution du salon #logs : par ID (.env LOG_CHANNEL_ID), avec repli sur le nom.
// Utile si le salon est recréé (ex. par /remodelage) sans que le .env soit mis à jour.
function trouverSalonLogs(guild) {
  const parId = guild.channels.cache.get(process.env.LOG_CHANNEL_ID);
  if (parId) return parId;
  return guild.channels.cache.find(
    (c) => c.name === 'logs' && c.isTextBased(),
  ) || null;
}

module.exports = { trouverSalonLogs };
