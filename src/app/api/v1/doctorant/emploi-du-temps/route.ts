import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/session";
import { getMoi, getSeancesMoi, getMaThese } from "@/features/doctorant/server/moi";
import { peut } from "@/features/doctorant/domain/capacites";
import { addDays, isoWeekKey, mondayOfIsoWeek, toIsoDate, type SemaineResponse, type SeanceResponse } from "@/lib/horaires-grid";
import { getGrilleForWeek } from "@/lib/horaires-grille-server";
import { studentScope } from "@/lib/horaires-scope";

export const dynamic = "force-dynamic";

const JOUR_TO_DAY: Record<string, number> = {
  lundi: 1,
  mardi: 2,
  mercredi: 3,
  jeudi: 4,
  vendredi: 5,
  samedi: 6,
  dimanche: 7,
};

export async function GET(request: Request) {
  const student = await getCurrentStudent();
  if (!student) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }
  // Vérifier que c'est un doctorant.
  if (!/^doctorat/i.test(student.level.trim())) {
    return NextResponse.json({ error: "Accès réservé aux doctorants." }, { status: 403 });
  }

  const semaine = new URL(request.url).searchParams.get("semaine");
  if (!semaine) {
    return NextResponse.json({ error: "Paramètre semaine manquant (format attendu : AAAA-Www)." }, { status: 400 });
  }
  const monday = mondayOfIsoWeek(semaine);
  if (!monday) {
    return NextResponse.json({ error: "Paramètre semaine invalide (format attendu : AAAA-Www)." }, { status: 400 });
  }

  const du = toIsoDate(monday);
  const au = toIsoDate(addDays(monday, 6));

  const moi = await getMoi(student);
  // Pas d'affectation active : pas d'emploi du temps.
  if (!peut(moi.capacites, "seances.voir")) {
    return NextResponse.json({ error: "Aucune affectation active." }, { status: 403 });
  }
  const seances = await getSeancesMoi(student);
  const these = await getMaThese(student);
  const reunions = (these?.reunions ?? []).filter((r) => r.statut === "confirmee");

  const grille = await getGrilleForWeek(await studentScope(student), monday);
  const creneaux = (grille?.elements ?? []).filter((e) => e.type === "creneau");
  const creneauByKey = new Map(creneaux.map((c) => [`${c.debut}-${c.fin}`, c]));

  const toutes: SeanceResponse[] = [];

  // Séances récurrentes (affectations + surveillances).
  for (const s of seances) {
    const dayNum = JOUR_TO_DAY[s.jour.toLowerCase()] ?? null;
    if (dayNum === null) continue;
    const date = toIsoDate(addDays(monday, dayNum - 1));
    if (date < du || date > au) continue;
    const key = `${s.debut}-${s.fin}`;
    const creneau = creneauByKey.get(key);
    const type = s.role === "charge_tp" ? "TP" : s.role === "charge_td" ? "TD" : s.role === "surveillant" ? "SURVEILLANCE" : "SEANCE";
    const seance: SeanceResponse = {
      id: s.id,
      date,
      creneau_id: creneau?.id ?? key,
      matiere_code: s.ue,
      matiere_nom: s.ueTitre,
      type,
      groupe: s.groupe ?? null,
      salle: s.salle,
      statut: "normale",
      lien: `/doctorant/emploi-du-temps/${s.id}`,
    };
    if (!creneau) seance.horaire = { debut: s.debut, fin: s.fin };
    toutes.push(seance);
  }

  // Réunions de thèse confirmées.
  for (const r of reunions) {
    // r.date est ISO (AAAA-MM-JJ). Vérifier qu'elle est dans la semaine.
    if (r.date < du || r.date > au) continue;
    const creneau = creneaux.find((c) => c.debut === r.debut && c.fin === r.fin);
    const seance: SeanceResponse = {
      id: `reunion:${r.id}`,
      date: r.date,
      creneau_id: creneau?.id ?? `${r.debut}-${r.fin}`,
      matiere_code: "ENCADREMENT",
      matiere_nom: r.ordre_du_jour || "Réunion de thèse",
      type: "reunion_encadrement",
      groupe: null,
      salle: r.lieu,
      statut: "normale",
      lien: `/doctorant/ma-these`,
    };
    if (!creneau) seance.horaire = { debut: r.debut, fin: r.fin };
    toutes.push(seance);
  }

  const ordre = new Map((grille?.elements ?? []).map((e) => [e.id, e.ordre ?? 999]));
  toutes.sort((a, b) => a.date.localeCompare(b.date) || (ordre.get(a.creneau_id) ?? 999) - (ordre.get(b.creneau_id) ?? 999) || a.matiere_code.localeCompare(b.matiere_code));

  const body: SemaineResponse = {
    semaine: isoWeekKey(monday),
    du,
    au,
    grille_version: grille?.version ?? "",
    seances: toutes,
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
