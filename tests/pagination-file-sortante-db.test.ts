import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { listerAReenvoyer, listerPageSortante } from "@/features/synchronisation/server/sync-service";

vi.mock("server-only", () => ({}));

const CLE = "cle-test-page-sortante";
const PREFIX = "test-page-sortante-";

async function vider() {
  await db.syncFileSortante.deleteMany();
}

async function creer(n: number) {
  for (let i = 0; i < n; i++) {
    await db.syncFileSortante.create({
      data: {
        cle: `${PREFIX}${String(i).padStart(3, "0")}`,
        entite: "annonce",
        operation: "creer",
        donnees: { i },
        creeLe: new Date(Date.UTC(2027, 0, 1, 10, 0, i)),
      },
    });
  }
}

beforeEach(async () => {
  process.env.CENTRAL_API_KEY = CLE;
  await vider();
});

afterAll(async () => {
  await vider();
});

describe("file sortante — pagination par curseur (base réelle)", () => {
  it("parcourt toute la file sans doublon ni oubli", async () => {
    await creer(5);
    const vus: string[] = [];
    let apres: string | null = null;
    let pages = 0;
    do {
      const page = await listerPageSortante({ limite: 2, apres });
      vus.push(...page.elements.map((e) => e.cle));
      apres = page.prochain;
      pages++;
    } while (apres && pages < 10);
    expect(pages).toBe(3);
    expect(vus).toEqual(Array.from({ length: 5 }, (_, i) => `${PREFIX}${String(i).padStart(3, "0")}`));
  });

  it("exclut les éléments acquittés et renvoie prochain = null quand la page est complète", async () => {
    await creer(3);
    await db.syncFileSortante.update({ where: { cle: `${PREFIX}001` }, data: { statut: "acquitte" } });
    const page = await listerPageSortante({ limite: 2 });
    expect(page.elements.map((e) => e.cle)).toEqual([`${PREFIX}000`, `${PREFIX}002`]);
    expect(page.prochain).toBeNull();
  });

  it("listerAReenvoyer respecte la limite demandée", async () => {
    await creer(4);
    expect((await listerAReenvoyer({ limite: 2 })).length).toBe(2);
    expect((await listerAReenvoyer()).length).toBe(4);
  });

  it("route GET : borne la limite et refuse les paramètres invalides", async () => {
    await creer(3);
    const { GET } = await import("@/app/api/v1/central/sortant/route");
    const auth = { headers: { authorization: `Bearer ${CLE}` } };

    const ok = await GET(new Request("http://localhost/api/v1/central/sortant?limite=2", auth));
    expect(ok.status).toBe(200);
    const corps = await ok.json();
    expect(corps.elements.length).toBe(2);
    expect(typeof corps.prochain).toBe("string");

    const suite = await GET(
      new Request(`http://localhost/api/v1/central/sortant?limite=2&apres=${corps.prochain}`, auth),
    );
    expect(suite.status).toBe(200);
    const corps2 = await suite.json();
    expect(corps2.elements.length).toBe(1);
    expect(corps2.prochain).toBeNull();

    for (const q of ["limite=0", "limite=1001", "limite=abc"]) {
      const r = await GET(new Request(`http://localhost/api/v1/central/sortant?${q}`, auth));
      expect(r.status, q).toBe(400);
    }
    const inconnu = await GET(new Request("http://localhost/api/v1/central/sortant?apres=nexiste-pas", auth));
    expect(inconnu.status).toBe(400);
  });
});
