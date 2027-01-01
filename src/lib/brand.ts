import { cached } from "./cache";
import { lireConfigurationLocale } from "./configuration-locale";
import { DEFAULT_BRAND, validateBrand, type Brand } from "./brand-base";
import { calendrierDepuisMarque, setCalendrierActif } from "./calendrier";
import { chargerFuseauGrille } from "./fuseau-serveur";

/**
 * Configuration de la marque côté serveur. La partie client-safe (types,
 * valeurs par défaut, validation) vit dans `brand-base.ts`, pour que les
 * composants client n'importent jamais la base ni le central.
 *
 * Source : configuration locale en base (alimentée par la synchronisation
 * centrale), sinon BRAND_CONFIG_JSON, puis PROFIL_ETABLISSEMENT, puis
 * valeurs par défaut. Aucun appel réseau direct vers le central.
 */
export * from "./brand-base";

async function loadBrand(): Promise<Brand> {
  // Configuration reçue du central et stockée en base par la synchronisation.
  const docBase = await lireConfigurationLocale();
  if (docBase) return validateBrand(docBase);
  // Repli local : BRAND_CONFIG_JSON, puis PROFIL_ETABLISSEMENT, puis défauts.
  const rawJson = process.env.BRAND_CONFIG_JSON;
  if (rawJson) {
    try {
      return validateBrand(JSON.parse(rawJson));
    } catch {
      return DEFAULT_BRAND;
    }
  }
  if (process.env.PROFIL_ETABLISSEMENT) {
    return validateBrand({ profilEtablissement: process.env.PROFIL_ETABLISSEMENT });
  }
  return DEFAULT_BRAND;
}

/**
 * Ordre de priorité du profil : configuration de marque JSON
 * (`profilEtablissement` de BRAND_CONFIG_JSON) > configuration en base >
 * variable PROFIL_ETABLISSEMENT > défaut ECOLE_INGENIEUR. Sans variable,
 * la production reste donc sur le profil école.
 *
 * Mise en cache serveur (3 minutes). Le calendrier pédagogique de la marque
 * devient le calendrier actif du rendu.
 */
export async function getBrand(): Promise<Brand> {
  const brand = await cached("brand", 3 * 60_000, loadBrand);
  setCalendrierActif(calendrierDepuisMarque(brand));
  // Fuseau horaire fourni par la configuration centrale (grille reçue).
  await chargerFuseauGrille();
  return brand;
}
