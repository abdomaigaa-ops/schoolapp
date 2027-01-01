import { requireStudent } from "@/lib/session";
import { getNotificationTotals, getNotificationsPage, getNotificationTypes } from "@/lib/notifications";
import { NotificationsView } from "@/app/(app)/notifications/notifications-view";
import { DoctorantAppShell } from "../doctorant-shell";

export const metadata = { title: "Espace doctorant · Notifications" };

export const dynamic = "force-dynamic";

export default async function DoctorantNotificationsPage() {
  const student = await requireStudent();
  const [page, totals, types] = await Promise.all([
    getNotificationsPage(student.id),
    getNotificationTotals(student.id),
    getNotificationTypes(student.id),
  ]);
  return (
    <DoctorantAppShell student={student}>
      <NotificationsView
        initial={page.items}
        initialNextCursor={page.nextCursor}
        initialTotal={totals.total}
        initialUnreadTotal={totals.unread}
        space="doctorant"
        typesDisponibles={types}
        backHref="/doctorant"
        backParent="Tableau de bord"
      />
    </DoctorantAppShell>
  );
}
