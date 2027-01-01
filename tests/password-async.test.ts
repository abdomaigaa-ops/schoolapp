import { describe, expect, it } from "vitest";
import {
  hashPassword,
  hashPasswordAsync,
  verifyPassword,
  verifyPasswordAsync,
} from "@/lib/password";

describe("mots de passe : variantes asynchrones", () => {
  it("hache puis vérifie en asynchrone", async () => {
    const stored = await hashPasswordAsync("MotDePasse#2026");
    expect(stored).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
    await expect(verifyPasswordAsync("MotDePasse#2026", stored)).resolves.toBe(true);
    await expect(verifyPasswordAsync("MotDePasse#2027", stored)).resolves.toBe(false);
  });

  it("compatibilité croisée : un hachage synchrone se vérifie en asynchrone et inversement", async () => {
    const syncHash = hashPassword("Ancien#Format");
    await expect(verifyPasswordAsync("Ancien#Format", syncHash)).resolves.toBe(true);

    const asyncHash = await hashPasswordAsync("Nouveau#Format");
    expect(verifyPassword("Nouveau#Format", asyncHash)).toBe(true);
    expect(verifyPassword("Autre", asyncHash)).toBe(false);
  });

  it("refuse un hachage mal formé sans lever d'erreur", async () => {
    await expect(verifyPasswordAsync("x", "")).resolves.toBe(false);
    await expect(verifyPasswordAsync("x", "sans-deux-points")).resolves.toBe(false);
    await expect(verifyPasswordAsync("x", "sel:")).resolves.toBe(false);
    await expect(verifyPasswordAsync("x", "sel:pas-hex")).resolves.toBe(false);
  });

  it("ne bloque pas la boucle d'événements : un minuteur à 0 ms se déclenche avant la fin du calcul", async () => {
    const ordre: string[] = [];
    const calcul = hashPasswordAsync("Course#Boucle").then(() => ordre.push("hash"));
    await new Promise<void>((resolve) => setTimeout(() => {
      ordre.push("minuteur");
      resolve();
    }, 0));
    await calcul;
    expect(ordre[0]).toBe("minuteur");
  });
});
