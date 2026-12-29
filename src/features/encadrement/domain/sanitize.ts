/**
 * Assainissement du HTML des messages (courrier institutionnel).
 * Fonctions pures, utilisables côté serveur (à l'enregistrement) et côté
 * client (à l'affichage) : liste blanche de balises, aucun script, style
 * arbitraire, gestionnaire d'événement ni URL dangereuse.
 */

const BALISES_AUTORISEES = new Set([
  "p",
  "br",
  "div",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "blockquote",
  "a",
  "span",
  "img",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "td",
  "th",
  "pre",
  "code",
  "sub",
  "sup",
]);

/** Balises dont le contenu est ignoré (pas seulement la balise). */
const BALISES_A_CONTENU_INTERDIT = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "template",
  "noscript",
  "textarea",
  "title",
  "head",
  "form",
  "select",
]);

const BALISES_VIDES = new Set(["br", "img", "hr"]);

const IMG_SRC_RE = /^\/api\/v1\/fichiers\/[A-Za-z0-9_-]+\/contenu(\?inline=1)?$/;

/** Couleur CSS sûre : hexadécimal, rgb()/rgba() ou nom simple. */
function couleurPropre(v: string): string | null {
  const t = v.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(t) || /^#[0-9a-f]{6}$/.test(t)) return t;
  const m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(0|1|0?\.\d{1,3}))?\s*\)$/.exec(t);
  if (m) {
    const n = (x: string) => Math.min(255, Number(x));
    if (m[4] !== undefined && m[4] !== "") return `rgba(${n(m[1])}, ${n(m[2])}, ${n(m[3])}, ${Number(m[4])})`;
    return `rgb(${n(m[1])}, ${n(m[2])}, ${n(m[3])})`;
  }
  if (/^[a-z]{3,20}$/.test(t)) return t;
  return null;
}

/** Taille de police bornée pour rester lisible dans le message. */
function taillePropre(v: string): string | null {
  const m = /^(\d{1,3}(?:\.\d{1,2})?)(px|pt|em|rem|%)$/.exec(v.trim().toLowerCase());
  if (!m) return null;
  const n = Number(m[1]);
  const u = m[2];
  const bornes: Record<string, [number, number]> = {
    px: [9, 32],
    pt: [7, 24],
    em: [0.7, 2],
    rem: [0.7, 2],
    "%": [70, 200],
  };
  const [min, max] = bornes[u];
  const borne = Math.min(max, Math.max(min, n));
  return `${borne}${u}`;
}

/**
 * Filtre un attribut style : ne garde que des propriétés de mise en forme
 * sûres (couleurs, gras, italique, alignement, taille…). Aucune URL ni
 * positionnement arbitraire.
 */
function stylePropre(style: string): string {
  const sortie: string[] = [];
  for (const brut of style.split(";")) {
    const idx = brut.indexOf(":");
    if (idx === -1) continue;
    const prop = brut.slice(0, idx).trim().toLowerCase();
    const val = brut.slice(idx + 1).trim();
    if (!val) continue;
    let propre: string | null = null;
    if (prop === "color" || prop === "background-color") {
      const c = couleurPropre(val);
      if (c) propre = `${prop}:${c}`;
    } else if (prop === "font-weight") {
      const v = val.toLowerCase();
      if (/^(bold|bolder|normal|[1-9]00)$/.test(v)) propre = `font-weight:${v}`;
    } else if (prop === "font-style") {
      const v = val.toLowerCase();
      if (/^(italic|oblique|normal)$/.test(v)) propre = `font-style:${v}`;
    } else if (prop === "text-decoration" || prop === "text-decoration-line") {
      const parts = val.toLowerCase().split(/\s+/).filter((p) => /^(underline|line-through|none)$/.test(p));
      if (parts.length) propre = `text-decoration:${parts.join(" ")}`;
    } else if (prop === "text-align") {
      const v = val.toLowerCase();
      if (/^(left|center|right|justify)$/.test(v)) propre = `text-align:${v}`;
    } else if (prop === "font-size") {
      const t = taillePropre(val);
      if (t) propre = `font-size:${t}`;
    } else if (prop === "font-family") {
      if (/^[a-zA-Z0-9 ,'"_-]{1,80}$/.test(val)) propre = `font-family:${val}`;
    } else if (prop === "vertical-align") {
      const v = val.toLowerCase();
      if (/^(top|middle|bottom|baseline)$/.test(v)) propre = `vertical-align:${v}`;
    }
    if (propre && !sortie.includes(propre)) sortie.push(propre);
  }
  const res = sortie.join(";");
  return res.length > 300 ? res.slice(0, 300).replace(/;$/, "") : res;
}

function echapperAttribut(v: string): string {
  return v
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function extraireAttribut(attrs: string, nom: string): string | null {
  const re = new RegExp(`(?:^|\\s)${nom}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i");
  const m = re.exec(attrs);
  if (!m) return null;
  return m[1] ?? m[2] ?? m[3] ?? "";
}

function decoderEntites(v: string): string {
  return v
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function hrefSur(href: string): string | null {
  const v = decoderEntites(href).trim();
  if (!v || /[\u0000-\u001f\s]/.test(v)) return null;
  if (/^(https?:\/\/|mailto:)/i.test(v)) return v;
  return null;
}

/** Transforme les URL nues d'un texte en liens cliquables. */
function linkifierTexte(texte: string): string {
  return texte.replace(
    /(https?:\/\/[^\s<>&"']+|mailto:[^\s<>&"']+)/gi,
    (url) => `<a href="${echapperAttribut(url)}" target="_blank" rel="noopener noreferrer">${echapperHtml(url)}</a>`,
  );
}

/** Assainit un fragment HTML selon la liste blanche du courrier. */
export function sanitizeHtml(input: string): string {
  if (!input) return "";
  let html = String(input).replace(/\u0000/g, "");
  if (html.length > 200_000) html = html.slice(0, 200_000);

  let out = "";
  const pile: string[] = [];
  let ignorer: string | null = null;
  let profondeurIgnore = 0;

  const re = /<!--[\s\S]*?-->|<\/?[a-zA-Z][^>]*>|<|[^<]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const token = m[0];
    if (token === "<") {
      if (!ignorer) out += "&lt;";
      continue;
    }
    if (!token.startsWith("<")) {
      if (!ignorer) out += pile.includes("a") ? token : linkifierTexte(token);
      continue;
    }
    if (token.startsWith("<!--")) continue;

    const fermante = token.startsWith("</");
    const interieur = token.slice(fermante ? 2 : 1, token.endsWith("/>") ? -2 : -1);
    const espace = interieur.search(/\s/);
    const nom = (espace === -1 ? interieur : interieur.slice(0, espace)).toLowerCase();
    const attrs = espace === -1 ? "" : interieur.slice(espace + 1);
    if (!/^[a-z][a-z0-9]*$/.test(nom)) continue;

    if (ignorer) {
      if (nom === ignorer) {
        if (fermante) profondeurIgnore -= 1;
        else if (!token.endsWith("/>")) profondeurIgnore += 1;
        if (profondeurIgnore <= 0) ignorer = null;
      }
      continue;
    }

    if (fermante) {
      const idx = pile.lastIndexOf(nom);
      if (idx === -1) continue;
      while (pile.length > idx) {
        const t = pile.pop();
        if (t) out += `</${t}>`;
      }
      continue;
    }

    if (BALISES_A_CONTENU_INTERDIT.has(nom)) {
      if (!token.endsWith("/>") && !BALISES_VIDES.has(nom)) {
        ignorer = nom;
        profondeurIgnore = 1;
      }
      continue;
    }
    if (!BALISES_AUTORISEES.has(nom)) continue;

    const autoFermante = token.endsWith("/>");
    if (nom === "br") {
      out += "<br>";
      continue;
    }
    if (nom === "hr") {
      out += "<hr>";
      continue;
    }
    if (nom === "img") {
      const src = extraireAttribut(attrs, "src");
      const alt = extraireAttribut(attrs, "alt") ?? "";
      if (src && IMG_SRC_RE.test(src.trim())) {
        out += `<img src="${echapperAttribut(src.trim())}" alt="${echapperAttribut(alt.slice(0, 200))}">`;
      }
      continue;
    }

    let attributs = "";
    if (nom === "a") {
      const href = extraireAttribut(attrs, "href");
      const sur = href ? hrefSur(href) : null;
      if (sur) {
        attributs += ` href="${echapperAttribut(sur)}" target="_blank" rel="noopener noreferrer"`;
      }
    }
    if (nom === "td" || nom === "th") {
      for (const span of ["colspan", "rowspan"]) {
        const v = extraireAttribut(attrs, span);
        if (v && /^\d{1,2}$/.test(v.trim())) {
          const n = Math.min(20, Math.max(1, Number(v.trim())));
          attributs += ` ${span}="${n}"`;
        }
      }
    }
    const styleBrut = extraireAttribut(attrs, "style");
    const style = styleBrut ? stylePropre(styleBrut) : "";
    if (style) attributs += ` style="${echapperAttribut(style)}"`;

    if (BALISES_VIDES.has(nom)) continue;
    out += `<${nom}${attributs}>`;
    if (autoFermante) {
      out += `</${nom}>`;
    } else {
      pile.push(nom);
    }
  }

  while (pile.length > 0) {
    const t = pile.pop();
    if (t) out += `</${t}>`;
  }
  return out;
}

/** Retire les images du corps qui sont déjà présentées comme pièces jointes. */
export function retirerImagesJointes(html: string, ids: string[]): string {
  if (!html || ids.length === 0) return html;
  const ensemble = new Set(ids);
  return html.replace(/<img\b[^>]*>/gi, (balise) => {
    const m = /src="\/api\/v1\/fichiers\/([^"\/?]+)\/contenu/i.exec(balise);
    return m && ensemble.has(decodeURIComponent(m[1])) ? "" : balise;
  });
}

/** Texte brut d'un HTML : pour l'aperçu, la recherche et la longueur. */
export function htmlVersTexte(html: string): string {
  if (!html) return "";
  const avecEspaces = html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|tr|td|th|h[1-6]|blockquote|pre)>/gi, " ")
    .replace(/<[^>]*>/g, "");
  return decoderEntites(avecEspaces).replace(/\s+/g, " ").trim();
}

/** Échappe un texte pour l'insérer dans du HTML. */
export function echapperHtml(texte: string): string {
  return String(texte ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Convertit un texte simple (messages anciens) en paragraphes HTML. */
export function texteVersHtml(texte: string): string {
  const t = String(texte ?? "").replace(/\r\n/g, "\n");
  if (!t.trim()) return "";
  const blocs = t.split(/\n{2,}/);
  return blocs
    .map((b) => `<p>${echapperHtml(b).replace(/\n/g, "<br>")}</p>`)
    .join("");
}
