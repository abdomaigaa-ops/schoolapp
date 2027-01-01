import { describe, expect, it } from "vitest";
import { ajouterBorne, enregistrerHorodatage, purgerHorodatages } from "@/lib/memoire-bornee";

describe("structures en mémoire bornées", () => {
  it("ajouterBorne garde au plus N clés et retire les plus anciennes", () => {
    const s = new Set<string>();
    for (let i = 0; i < 10; i++) ajouterBorne(s, `k${i}`, 3);
    expect(s.size).toBe(3);
    expect([...s]).toEqual(["k7", "k8", "k9"]);
  });

  it("ajouterBorne traite une clé déjà présente comme une réutilisation (pas de doublon)", () => {
    const s = new Set<string>();
    ajouterBorne(s, "a", 3);
    ajouterBorne(s, "b", 3);
    ajouterBorne(s, "a", 3);
    expect(s.size).toBe(2);
    expect([...s]).toEqual(["b", "a"]);
  });

  it("enregistrerHorodatage purge les clés expirées quand le plafond est atteint", () => {
    const t = new Map<string, number[]>();
    const H = 3_600_000;
    enregistrerHorodatage(t, "ancien1", [0], 2 * H, H, 2);
    enregistrerHorodatage(t, "ancien2", [0], 2 * H, H, 2);
    enregistrerHorodatage(t, "recent", [2 * H - 1], 2 * H, H, 2);
    expect(t.has("ancien1")).toBe(false);
    expect(t.has("ancien2")).toBe(false);
    expect(t.has("recent")).toBe(true);
  });

  it("enregistrerHorodatage évince les plus anciennes clés encore actives au-delà du plafond", () => {
    const t = new Map<string, number[]>();
    const now = 1000;
    enregistrerHorodatage(t, "a", [now], now, 10_000, 2);
    enregistrerHorodatage(t, "b", [now], now, 10_000, 2);
    enregistrerHorodatage(t, "c", [now], now, 10_000, 2);
    expect(t.size).toBe(2);
    expect(t.has("a")).toBe(false);
    expect(t.has("c")).toBe(true);
  });

  it("enregistrerHorodatage filtre les dates sorties de la fenêtre", () => {
    const t = new Map<string, number[]>();
    const now = 100_000;
    const recents = enregistrerHorodatage(t, "x", [now - 200_000, now - 1_000], now, 50_000);
    expect(recents).toEqual([now - 1_000]);
  });

  it("purgerHorodatages ne touche pas une clé qui a au moins une date récente", () => {
    const t = new Map<string, number[]>([["a", [0, 9999]], ["b", [0]]]);
    purgerHorodatages(t, 10_000, 5_000);
    expect(t.has("a")).toBe(true);
    expect(t.has("b")).toBe(false);
  });
});
