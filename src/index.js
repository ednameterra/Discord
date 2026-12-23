require('dotenv').config();



const { Client, GatewayIntentBits, Collection, Events, MessageFlags } = require('discord.js');

const fs = require('node:fs');

const path = require('node:path');



function battementDeCoeur(client) {

  const ecrire = () => {

    try {

      fs.mkdirSync(path.join('data'), { recursive: true });

      fs.writeFileSync(path.join('data', 'battement.txt'), String(Date.now()));

    } catch {}

  };

  ecrire();

  setInterval(ecrire, 5 * 60 * 1000);

}

const config = require('./config');

const { installerObservateurLogs } = require('./observateur-logs');

const { installerModeration } = require('./moderation');

const { installerSecurite } = require('./securite');

const { installerReglesVisio } = require('./regles-visio');

const { installerRelaisRss } = require('./relais-rss');

const { installerRelaisYoutube } = require('./relais-youtube');

const { installerRelaisAp } = require('./relais-ap');

const { installerRappelsAp } = require('./rappels-ap');

const { installerRappelsFormations } = require('./rappels-formations');

const { installerCalendrier } = require('./calendrier');

const { gererBouton } = require('./rsvp');



const { demarrerServeurCallback, gererBoutonLier, gererBoutonDelier } = require('./oauth-ap');

const { installerBrief } = require('./brief');

const { installerRelaisCampagne } = require('./relais-campagne');
const { installerPlanning } = require('./planning');



const client = new Client({

  intents: [

    GatewayIntentBits.Guilds,

    GatewayIntentBits.GuildMembers,

    GatewayIntentBits.GuildMessages,

    GatewayIntentBits.MessageContent,

    GatewayIntentBits.GuildVoiceStates, // suivi des connexions aux salons vocaux (règles de visio)

  ],

});



client.commands = new Collection();



const commandsPath = path.join(__dirname, 'commands');

for (const file of fs.readdirSync(commandsPath).filter((f) => f.endsWith('.js'))) {

  const command = require(path.join(commandsPath, file));

  client.commands.set(command.data.name, command);

}



client.once(Events.ClientReady, (c) => {

  console.log(`Connecté en tant que ${c.user.tag}`);

  installerObservateurLogs(client);

  installerModeration(client);
  installerSecurite(client);

  installerReglesVisio(client);

  installerRelaisRss(client);

  installerRelaisYoutube(client);

  installerRelaisAp(client);

  installerRappelsAp(client);

  installerRappelsFormations(client);

  installerCalendrier(client);

  installerBrief(client);

  installerRelaisCampagne(client);

  installerPlanning(client);

  demarrerServeurCallback();

  battementDeCoeur(client);

});



client.on(Events.GuildMemberAdd, async (member) => {

  try {

    await member.roles.add(config.roles.aVerifier);

    const channel = member.guild.channels.cache.get(config.channels.bienvenue);

    if (channel && channel.isTextBased()) {

      await channel.send(config.welcome.message.replace('{user}', `<@${member.id}>`));

    }

  } catch (error) {

    console.error(`Accueil de ${member.user.tag} échoué :`, error);

  }

});



client.on(Events.InteractionCreate, async (interaction) => {

  if (interaction.isButton() && interaction.customId === 'lier-ap') {

    try {

      await gererBoutonLier(interaction);

    } catch (error) {

      console.error('Liaison AP échouée :', error);

    }

    return;

  }



  if (interaction.isButton() && interaction.customId === 'delier-ap') {

    try {

      await gererBoutonDelier(interaction);

    } catch (error) {

      console.error('Déliaison AP échouée :', error);

    }

    return;

  }



  if (interaction.isButton() && interaction.customId.startsWith('rsvp;')) {

    try {

      await gererBouton(interaction);

    } catch (error) {

      console.error('RSVP échoué :', error);

    }

    return;

  }



  if (interaction.isStringSelectMenu() && interaction.customId === 'programme') {

    try {

      const { PARTIES, liensChapitres } = require('./programme');

      const partie = PARTIES.find((p) => p.cle === interaction.values[0]);

      if (!partie) return;

      const chapitres = liensChapitres(partie);

      await interaction.reply({

        content: `📖 **${partie.titre}**\n${partie.url}${chapitres ? `\n\n${chapitres}` : ''}`,

        flags: MessageFlags.Ephemeral,

      });

    } catch (error) {

      console.error('Menu programme échoué :', error);

    }

    return;

  }



  if (!interaction.isChatInputCommand()) return;



  const command = client.commands.get(interaction.commandName);

  if (!command) return;



  try {

    await command.execute(interaction);

  } catch (error) {

    console.error(error);

    const reply = { content: "Erreur lors de l'exécution de la commande.", ephemeral: true };

    if (interaction.replied || interaction.deferred) {

      await interaction.followUp(reply);

    } else {

      await interaction.reply(reply);

    }

  }

});



client.login(process.env.DISCORD_TOKEN);

