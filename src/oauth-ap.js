// Liaison OAuth2 avec Action Populaire — bouton « Lier mon compte AP » sur les fiches
// et synchronisation des RSVP Discord vers AP (scope edit_rsvp).
//
// Inactif tant que AP_CLIENT_ID / AP_CLIENT_SECRET / AP_REDIRECT_URI ne sont pas
// renseignés dans le .env (valeurs obtenues auprès du pôle outils numériques LFI,
// qui enregistre l'application OAuth côté AP — voir docs/salle-des-machines.md).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');

const FICHIER_COMPTES = path.join('data', 'ap-comptes.json');

const BASE = () => (process.env.AP_OAUTH_BASE || 'https://actionpopulaire.fr').replace(/\/+$/, '');
const SCOPES = () => process.env.AP_SCOPES || 'edit_rsvp';
const REDIRECT_URI = () => process.env.AP_REDIRECT_URI || '';
const PORT = Number(process.env.AP_CALLBACK_PORT || 8787);
const HOST = process.env.AP_CALLBACK_HOST || '0.0.0.0';
const CHEMIN = process.env.AP_CALLBACK_PATH || '/callback/ap';

function actif() {
  return Boolean(process.env.AP_CLIENT_ID && process.env.AP_CLIENT_SECRET && REDIRECT_URI());
}

// state anti-CSRF : valable 10 min, à usage unique.
const etats = new Map(); // state -> { userId, expire }

function urlAutorisation(userId) {
  const maintenant = Date.now();
  for (const [cle, v] of etats) if (v.expire < maintenant) etats.delete(cle); // purge des expirés
  const state = crypto.randomUUID();
  etats.set(state, { userId, expire: Date.now() + 10 * 60 * 1000 });
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.AP_CLIENT_ID,
    redirect_uri: REDIRECT_URI(),
    scope: SCOPES(),
    state,
  });
  return `${BASE()}/o/authorize/?${params.toString()}`;
}

function chargerComptes() {
  try {
    return JSON.parse(fs.readFileSync(FICHIER_COMPTES, 'utf8'));
  } catch {
    return {}; // amorce silencieuse
  }
}

function sauvegarderComptes(comptes) {
  try {
    fs.mkdirSync('data', { recursive: true });
    fs.writeFileSync(FICHIER_COMPTES, JSON.stringify(comptes, null, 2));
    fs.chmodSync(FICHIER_COMPTES, 0o600);
  } catch (error) {
    console.error('Sauvegarde des comptes AP échouée :', error.message);
  }
}

function compteLie(userId) {
  return chargerComptes()[userId] || null;
}

async function ecrireJeton(body) {
  const reponse = await fetch(`${BASE()}/o/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams(body).toString(),
  });
  const json = await reponse.json().catch(() => ({}));
  if (!reponse.ok) throw new Error(`token endpoint HTTP ${reponse.status} ${JSON.stringify(json).slice(0, 200)}`);
  return json;
}

async function rafraichir(compte) {
  const json = await ecrireJeton({
    grant_type: 'refresh_token',
    refresh_token: compte.refreshToken,
    client_id: process.env.AP_CLIENT_ID,
    client_secret: process.env.AP_CLIENT_SECRET,
  });
  return {
    ...compte,
    accessToken: json.access_token,
    refreshToken: json.refresh_token || compte.refreshToken,
    expiresAt: Date.now() + (json.expires_in || 3600) * 1000,
    scope: json.scope || compte.scope,
  };
}

// Renvoie un access token valide (rafraîchit si besoin), ou null si non lié/révoqué.
async function obtenirToken(userId) {
  const comptes = chargerComptes();
  let compte = comptes[userId];
  if (!compte) return null;
  try {
    if (compte.expiresAt && compte.expiresAt < Date.now() + 60 * 1000) {
      compte = await rafraichir(compte);
      comptes[userId] = compte;
      sauvegarderComptes(comptes);
    }
    return compte.accessToken;
  } catch (error) {
    console.error(`Refresh token AP échoué pour ${userId} :`, error.message);
    return null;
  }
}

async function devoiler(userId) {
  const comptes = chargerComptes();
  const compte = comptes[userId];
  if (!compte) return false;
  try {
    await fetch(`${BASE()}/o/revoke/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        token: compte.accessToken,
        client_id: process.env.AP_CLIENT_ID,
        client_secret: process.env.AP_CLIENT_SECRET,
      }).toString(),
    });
  } catch {}
  delete comptes[userId];
  sauvegarderComptes(comptes);
  return true;
}

// Sync RSVP Discord -> AP. reponse : 'oui' | 'non' ('peutetre' ignoré côté AP).
// Endpoint exact à confirmer avec le pôle lors de l'enregistrement de l'app ;
// surchargeable via AP_RSVP_ENDPOINT ({id} = id événement) et AP_RSVP_BODY ({reponse}).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function appelerRsvp(userId, evenementId, reponse) {
  // validation d'entrée : l'id doit être un UUID AP et la réponse whitelistée
  if (!UUID.test(evenementId) || (reponse !== 'oui' && reponse !== 'non')) {
    console.error(`RSVP AP : entrée invalide (id=${String(evenementId).slice(0, 40)}, reponse=${reponse})`);
    return { ok: false, statut: 'entrée invalide' };
  }
  const token = await obtenirToken(userId);
  if (!token) return { ok: false, statut: 'non-lié' };

  const endpoint = (process.env.AP_RSVP_ENDPOINT || `${BASE()}/api/evenements/{id}/rsvp/`)
    .replace('{id}', evenementId);
  const method = reponse === 'non' ? 'DELETE' : 'POST';
  const body = process.env.AP_RSVP_BODY
    ? process.env.AP_RSVP_BODY.replaceAll('{reponse}', reponse)
    : JSON.stringify({ reponse });
  const enTetes = (t) => ({
    Authorization: `Bearer ${t}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  });

  let reponseHttp = await fetch(endpoint, {
    method,
    headers: enTetes(token),
    ...(method === 'POST' ? { body } : {}),
  }).catch((e) => ({ ok: false, status: 0, erreur: e.message }));

  if (reponseHttp.status === 401) {
    // token expiré/révoqué : un refresh puis on rejoue une fois
    const comptes = chargerComptes();
    const compte = comptes[userId];
    if (!compte) return { ok: false, statut: 401 };
    try {
      const maj = await rafraichir(compte);
      comptes[userId] = maj;
      sauvegarderComptes(comptes);
      reponseHttp = await fetch(endpoint, {
        method,
        headers: enTetes(maj.accessToken),
        ...(method === 'POST' ? { body } : {}),
      }).catch((e) => ({ ok: false, status: 0, erreur: e.message }));
    } catch (error) {
      return { ok: false, statut: 401, erreur: error.message };
    }
  }
  const ok = reponseHttp.ok || reponseHttp.status === 204;
  if (!ok) console.error(`RSVP AP ${evenementId.slice(0, 8)}… ${reponse} -> HTTP ${reponseHttp.status}`);
  return { ok, statut: reponseHttp.status };
}

function echapperHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function pageHtml(titre, texte, ok) {
  return `<!doctype html><meta charset="utf-8"><title>${echapperHtml(titre)}</title>
<body style="font-family:sans-serif;max-width:32em;margin:4em auto;text-align:center">
<h1>${ok ? '✅' : '❌'} ${echapperHtml(titre)}</h1><p>${echapperHtml(texte)}</p>
<p style="color:#666">Onglet à fermer — retour sur Discord.</p></body>`;
}

// Petit serveur HTTP qui reçoit le redirect d'AP après consentement :
// /callback/ap?code=...&state=... -> échange code -> jetons -> data/ap-comptes.json
function demarrerServeurCallback() {
  if (!actif()) {
    console.log('Liaison AP inactive (AP_CLIENT_ID/AP_CLIENT_SECRET/AP_REDIRECT_URI manquants).');
    return;
  }
  const serveur = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      if (url.pathname !== CHEMIN) {
        res.writeHead(404).end('not found');
        return;
      }
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const erreur = url.searchParams.get('error');
      if (erreur || !code || !state) {
        res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(pageHtml('Échec de la liaison', erreur ? `Autorisation refusée (${erreur}).` : 'Paramètres manquants.', false));
        return;
      }
      const etat = etats.get(state);
      etats.delete(state);
      if (!etat || etat.expire < Date.now()) {
        res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(pageHtml('Échec de la liaison', 'Session expirée — relance le lien depuis Discord.', false));
        return;
      }
      const json = await ecrireJeton({
        grant_type: 'authorization_code',
        code,
        redirect_uri: REDIRECT_URI(),
        client_id: process.env.AP_CLIENT_ID,
        client_secret: process.env.AP_CLIENT_SECRET,
      });
      const comptes = chargerComptes();
      comptes[etat.userId] = {
        accessToken: json.access_token,
        refreshToken: json.refresh_token || null,
        expiresAt: Date.now() + (json.expires_in || 3600) * 1000,
        scope: json.scope || SCOPES(),
        lieLe: Date.now(),
      };
      sauvegarderComptes(comptes);
      console.log(`Compte AP lié pour Discord ${etat.userId} (scope ${json.scope || SCOPES()}).`);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(pageHtml('Compte Action Populaire lié', 'Ton Discord est relié à AP : tes clics « Je viens ✅ » seront aussi enregistrés sur Action Populaire.', true));
    } catch (error) {
      console.error('Callback AP échoué :', error.message);
      res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(pageHtml('Échec de la liaison', error.message, false));
    }
  });
  serveur.listen(PORT, HOST, () => {
    console.log(`Callback OAuth2 AP à l'écoute sur ${HOST}:${PORT}${CHEMIN} (redirect URI : ${REDIRECT_URI()}).`);
  });
}

// Bouton « 🔗 Lier mon compte AP » (customId « lier-ap ») -> URL d'autorisation en éphémère.
async function gererBoutonLier(interaction) {
  if (!actif()) {
    await interaction.reply({
      content: "🔗 La liaison avec Action Populaire n'est pas encore activée (en attente de l'enregistrement de l'app côté pôle outils).",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }
  await interaction.reply({
    content: `🔗 **Lier ton compte Action Populaire**\nClique sur le lien, connecte-toi sur AP et autorise « LFI Lab » (scope : ${SCOPES()}) :\n${urlAutorisation(interaction.user.id)}\n\nEnsuite, tes clics « Je viens ✅ » sur les fiches seront aussi enregistrés sur Action Populaire, en ton nom. Révocable à tout moment (réglages AP ou /compte-ap).`,
    flags: MessageFlags.Ephemeral,
  });
}

async function gererBoutonDelier(interaction) {
  const ok = await devoiler(interaction.user.id);
  await interaction.reply({
    content: ok
      ? '🔓 Compte Action Populaire délié (autorisation révoquée côté AP).'
      : "Aucun compte AP n'était lié.",
    flags: MessageFlags.Ephemeral,
  });
}

function rangeeBoutonLier() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('lier-ap').setLabel('🔗 Lier mon compte AP').setStyle(ButtonStyle.Primary),
  );
}

module.exports = {
  actif,
  urlAutorisation,
  compteLie,
  appelerRsvp,
  devoiler,
  demarrerServeurCallback,
  gererBoutonLier,
  gererBoutonDelier,
  rangeeBoutonLier,
};
