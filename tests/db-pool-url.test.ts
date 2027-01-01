import { describe, expect, it } from "vitest";
import { urlAvecOptionsPool } from "@/lib/db-pool";

describe("urlAvecOptionsPool", () => {
  it("ajoute les options de pool par défaut sans toucher aux autres paramètres", () => {
    const url = urlAvecOptionsPool(
      "postgresql://u:p@localhost:5432/schoolapp?schema=public",
      { connection_limit: "10", pool_timeout: "10", connect_timeout: "10" },
    );
    const u = new URL(url as string);
    expect(u.searchParams.get("schema")).toBe("public");
    expect(u.searchParams.get("connection_limit")).toBe("10");
    expect(u.searchParams.get("pool_timeout")).toBe("10");
    expect(u.searchParams.get("connect_timeout")).toBe("10");
  });

  it("respecte une valeur déjà présente dans l'URL", () => {
    const url = urlAvecOptionsPool(
      "postgresql://u:p@localhost:5432/schoolapp?connection_limit=3",
      { connection_limit: "10", pool_timeout: "10" },
    );
    const u = new URL(url as string);
    expect(u.searchParams.get("connection_limit")).toBe("3");
    expect(u.searchParams.get("pool_timeout")).toBe("10");
  });

  it("renvoie l'entrée telle quelle si absente ou illisible", () => {
    expect(urlAvecOptionsPool(undefined, { connection_limit: "10" })).toBeUndefined();
    expect(urlAvecOptionsPool("pas une url", { connection_limit: "10" })).toBe("pas une url");
  });
});
