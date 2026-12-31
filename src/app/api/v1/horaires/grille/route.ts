import { NextResponse } from "next/server";
import { getCurrentTeacher } from "@/lib/teacher-session";
import { getCurrentStudent } from "@/lib/session";
import {
  isValidIsoDate,
  resolveGrilleRow,
  toGrilleResponse,
} from "@/lib/horaires-grille-server";
import { addDays, parseIsoDate, toIsoDate } from "@/lib/horaires-grid";
import { studentScope, type HoraireScope } from "@/lib/horaires-scope";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const teacher = await getCurrentTeacher();
  let scope: HoraireScope | null = null;

  if (teacher) {
    scope = {
      etablissement: teacher.etablissement,
      faculte: teacher.faculte,
      departement: teacher.departement,
      periode: teacher.periode,
    };
  } else {
    const student = await getCurrentStudent();
    if (!student) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }
    scope = await studentScope(student);
  }

  const date = new URL(request.url).searchParams.get("date");
  if (!isValidIsoDate(date)) {
    return NextResponse.json({ error: "Paramètre date invalide (format attendu : AAAA-MM-JJ)." }, { status: 400 });
  }

  const row = await resolveGrilleRow(scope, date);
  if (!row) {
    return NextResponse.json({ error: "Grille horaire non configurée pour cette date." }, { status: 404 });
  }

  // Si la grille change au milieu de la semaine de la date demandée,
  // signale la date de changement (ligne d'information discrète).
  let changementAu: string | null = null;
  const dateObj = parseIsoDate(date);
  const day = dateObj.getDay() === 0 ? 7 : dateObj.getDay();
  const sunday = addDays(dateObj, 7 - day);
  for (let cursor = addDays(dateObj, 1); cursor.getTime() <= sunday.getTime(); cursor = addDays(cursor, 1)) {
    const next = await resolveGrilleRow(scope, toIsoDate(cursor));
    if (next && next.version !== row.version) {
      changementAu = toIsoDate(cursor);
      break;
    }
  }

  const body = toGrilleResponse(row, changementAu);
  const etag = `"${row.version}"`;
  const headers = {
    ETag: etag,
    "Cache-Control": "private, max-age=300",
  };

  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers });
  }

  return NextResponse.json(body, { headers });
}
