import { requireTeacher } from "@/lib/teacher-session";
import {
  getTeacherNotificationTotals,
  getTeacherNotificationTypes,
  listTeacherNotifications,
} from "@/features/encadrement/server/notifications";
import { TeacherNotificationsView } from "@/features/encadrement/components/teacher-notifications-view";
import { TeacherAppShell } from "../teacher-app-shell";

export const metadata = { title: "Espace enseignant · Notifications" };

export const dynamic = "force-dynamic";

export default async function TeacherNotificationsPage() {
  const teacher = await requireTeacher();
  const [items, totals, types] = await Promise.all([
    listTeacherNotifications(teacher.id, 100),
    getTeacherNotificationTotals(teacher.id),
    getTeacherNotificationTypes(teacher.id),
  ]);
  return (
    <TeacherAppShell teacher={teacher} shellClassName="support-shell">
      <TeacherNotificationsView
        initial={items}
        initialTotal={totals.total}
        initialUnreadTotal={totals.unread}
        typesDisponibles={types}
      />
    </TeacherAppShell>
  );
}
