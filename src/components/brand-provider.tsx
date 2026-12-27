"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_BRAND, type Brand } from "@/lib/brand-base";
import { calendrierDepuisMarque, setCalendrierActif } from "@/lib/calendrier";

const BrandContext = createContext<Brand>(DEFAULT_BRAND);

/** Fournit la configuration de la marque aux composants client. */
export function BrandProvider({ brand, children }: { brand: Brand; children: ReactNode }) {
  // Le calendrier pédagogique vient de la configuration en base (marque).
  setCalendrierActif(calendrierDepuisMarque(brand));
  return <BrandContext.Provider value={brand}>{children}</BrandContext.Provider>;
}

/** Configuration de la marque côté client (nom, école, logo, contacts…). */
export function useBrand(): Brand {
  return useContext(BrandContext);
}
