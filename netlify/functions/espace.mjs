// Espace privé « mandat crypto » : entrée par lien envoyé à une adresse autorisée.
//
//   POST /api/espace/lien     { email, langue, suisse }  -> toujours la même réponse
//   POST /api/espace/entrer   { jeton }                  -> pose le cookie de session
//   POST /api/espace/contenu  { langue }                 -> contenu, si la session vaut encore
//   POST /api/espace/sortir
//
// Ce dépôt est PUBLIC : ni texte du mandat, ni adresse autorisée, ni clé ici. Le hub tient la
// liste des accès, les conditions et les chiffres ; il est relu à chaque ouverture, donc un
// accès retiré est coupé aussitôt.
//
// Variables Netlify : ESPACE_MANDAT_CLE (la même que dans le projet du hub), ESPACE_SECRET
// (signature des liens et des sessions), BREVO_API_KEY (envoi du lien).
import { createHmac, timingSafeEqual } from "node:crypto";

const HUB = "https://tothemoon-cavallino.netlify.app/api/espace-mandat";
const LIEN_MIN = 20, SESSION_H = 12, COOKIE = "ttm_espace";
const LANGUES = ["fr", "en", "de", "it"];

const json = (corps, status = 200, plus = {}) =>
  new Response(JSON.stringify(corps), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...plus } });

const signer = (texte) => createHmac("sha256", process.env.ESPACE_SECRET).update(texte).digest("base64url");
export function creer(usage, email, dureeMs, maintenant = Date.now()) {
  const corps = Buffer.from(JSON.stringify({ u: usage, e: email, x: maintenant + dureeMs })).toString("base64url");
  return corps + "." + signer(corps);
}
/** L'adresse portée par un jeton valable, pour CET usage — null sinon. */
export function lire(usage, jeton, maintenant = Date.now()) {
  const [corps, sig, reste] = String(jeton || "").split(".");
  if (!corps || !sig || reste !== undefined) return null;
  const a = Buffer.from(sig), b = Buffer.from(signer(corps));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(corps, "base64url").toString("utf8"));
    return d.u === usage && d.x > maintenant ? d.e : null;
  } catch { return null; }
}

async function hub(corps) {
  const r = await fetch(HUB, {
    method: "POST", headers: { "content-type": "application/json", "x-espace-cle": process.env.ESPACE_MANDAT_CLE },
    body: JSON.stringify(corps), signal: AbortSignal.timeout(9000),
  });
  if (!r.ok) throw new Error("hub " + r.status);
  return r.json();
}

const MAIL = {
  fr: ["Votre accès à l'espace privé To The Moon", "Bonjour,", `Voici votre lien d'accès. Il est personnel et valable ${LIEN_MIN} minutes.`, "Ouvrir l'espace privé", "Vous n'avez rien demandé ? Ignorez ce message."],
  en: ["Your access to the To The Moon private area", "Hello,", `Here is your access link. It is personal and valid for ${LIEN_MIN} minutes.`, "Open the private area", "Didn't request this? Please ignore this message."],
  de: ["Ihr Zugang zum privaten Bereich von To The Moon", "Guten Tag", `Hier ist Ihr Zugangslink. Er ist persönlich und ${LIEN_MIN} Minuten gültig.`, "Privaten Bereich öffnen", "Sie haben nichts angefordert? Ignorieren Sie diese Nachricht."],
  it: ["Il vostro accesso all'area privata To The Moon", "Buongiorno,", `Ecco il vostro link di accesso. È personale e valido ${LIEN_MIN} minuti.`, "Aprire l'area privata", "Non avete richiesto nulla? Ignorate questo messaggio."],
};
async function envoyerLien(email, langue, origine) {
  if (!(await hub({ email, verifier: true })).autorise) return;
  const [sujet, salut, texte, bouton, fin] = MAIL[langue];
  // Le jeton est dans le fragment (#) : il n'atteint ni les journaux du serveur, ni un robot
  // de messagerie qui préchargerait l'adresse.
  const url = `${origine}/${langue === "fr" ? "" : langue + "/"}mandat/#acces=${creer("lien", email, LIEN_MIN * 60e3)}`;
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json" }, signal: AbortSignal.timeout(9000),
    body: JSON.stringify({
      sender: { name: "To The Moon", email: "info@tothemoonsarl.com" }, to: [{ email }], subject: sujet,
      textContent: `${salut}\n\n${texte}\n\n${url}\n\n${fin}\n\nTo The Moon Sàrl`,
      htmlContent: `<div style="font:16px/1.6 Arial,sans-serif;color:#141a2b;max-width:480px"><p>${salut}</p><p>${texte}</p><p style="margin:28px 0"><a href="${url}" style="background:#141a2b;color:#fff;padding:14px 24px;border-radius:999px;text-decoration:none;font-weight:bold">${bouton}</a></p><p style="color:#5b6275;font-size:14px">${fin}</p><p style="color:#5b6275;font-size:14px">To The Moon Sàrl · Rue du Parc 89, 2300 La Chaux-de-Fonds</p></div>`,
    }),
  });
  if (!r.ok) throw new Error("brevo " + r.status);
}

const cookie = (valeur, age) => `${COOKIE}=${valeur}; Path=/api/espace; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;

export default async (req, context) => {
  if (req.method !== "POST") return json({ erreur: "methode" }, 405);
  if (!process.env.ESPACE_SECRET || !process.env.ESPACE_MANDAT_CLE || !process.env.BREVO_API_KEY) return json({ erreur: "indisponible" }, 503);
  const url = new URL(req.url), geste = url.pathname.split("/").pop();
  let b = {};
  try { b = (await req.json()) || {}; } catch { return json({ erreur: "json" }, 400); }

  if (geste === "sortir") return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });

  if (geste === "lien") {
    const email = String(b.email || "").trim().toLowerCase();
    if (email.length > 200 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email) || b.suisse !== true) return json({ erreur: "saisie" }, 400);
    // La réponse ne dit jamais si l'adresse est connue, et part sans attendre l'envoi : ni le
    // texte ni le délai ne trahissent la liste.
    const envoi = envoyerLien(email, LANGUES.includes(b.langue) ? b.langue : "fr", process.env.URL || url.origin)
      .catch((e) => console.error("espace : lien non envoyé —", e.message));
    if (context?.waitUntil) context.waitUntil(envoi); else await envoi;
    return json({ ok: true });
  }

  if (geste === "entrer") {
    const email = lire("lien", b.jeton);
    if (!email) return json({ erreur: "lien" }, 401);
    return json({ ok: true }, 200, { "set-cookie": cookie(creer("session", email, SESSION_H * 3600e3), SESSION_H * 3600) });
  }

  if (geste === "contenu") {
    const c = (req.headers.get("cookie") || "").split(/;\s*/).find((x) => x.startsWith(COOKIE + "="));
    const email = lire("session", c && c.slice(COOKIE.length + 1));
    if (!email) return json({ erreur: "session" }, 401);
    try {
      const d = await hub({ email, langue: LANGUES.includes(b.langue) ? b.langue : "fr" });
      if (!d.autorise) return json({ erreur: "session" }, 401, { "set-cookie": cookie("", 0) });
      return json({ contenu: d.contenu, fiche: d.fiche });
    } catch (e) { console.error("espace : contenu —", e.message); return json({ erreur: "indisponible" }, 502); }
  }
  return json({ erreur: "inconnu" }, 404);
};

export const config = {
  path: "/api/espace/*",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
