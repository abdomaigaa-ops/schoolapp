import { beforeEach, describe, expect, it, vi } from "vitest";

const { announcementFindUnique, studentFindMany, studentUpdateMany, createManyAndReturn } = vi.hoisted(() => ({
  announcementFindUnique: vi.fn(),
  studentFindMany: vi.fn(),
  studentUpdateMany: vi.fn(),
  createManyAndReturn: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/ensure-announcement-schema", () => ({ ensureAnnouncementSchema: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    announcement: { findUnique: announcementFindUnique },
    student: { findMany: studentFindMany, updateMany: studentUpdateMany },
    notification: { createManyAndReturn },
  },
}));

import { notifyUrgentAnnouncement } from "@/lib/announcements";

describe("notifyUrgentAnnouncement à 20 000 étudiants", () => {
  beforeEach(() => {
    announcementFindUnique.mockReset();
    studentFindMany.mockReset();
    studentUpdateMany.mockReset();
    createManyAndReturn.mockReset();
  });

  it("écrit les notifications par lots et n'incrémente que les compteurs réellement créés", async () => {
    announcementFindUnique.mockResolvedValue({
      title: "Reprise des cours",
      program: null,
      level: null,
      group: null,
      category: "URGENT",
      annule: false,
    });
    const ids = Array.from({ length: 2_500 }, (_, i) => `s${i}`);
    studentFindMany.mockResolvedValue(ids.map((id) => ({ id })));
    createManyAndReturn.mockImplementation(async (args: { data: { studentId: string }[] }) => {
      // Lot 2 : un doublon ignoré par skipDuplicates.
      if (args.data.length === 500) return args.data.slice(1).map((d) => ({ studentId: d.studentId }));
      return args.data.map((d) => ({ studentId: d.studentId }));
    });
    studentUpdateMany.mockResolvedValue({ count: 1 });

    await notifyUrgentAnnouncement("ann-1");

    expect(createManyAndReturn).toHaveBeenCalledTimes(3);
    expect(createManyAndReturn.mock.calls.map((c) => c[0].data.length)).toEqual([1000, 1000, 500]);
    expect(studentUpdateMany).toHaveBeenCalledTimes(3);
    expect(studentUpdateMany.mock.calls.map((c) => c[0].where.id.in.length)).toEqual([1000, 1000, 499]);
    const premier = createManyAndReturn.mock.calls[0][0];
    expect(premier.skipDuplicates).toBe(true);
    expect(premier.data[0]).toMatchObject({
      studentId: "s0",
      type: "ANNONCE_URGENTE",
      link: "/annonces",
      important: true,
      dedupeKey: "annonce-urgente:ann-1:s0",
    });
    expect(studentFindMany.mock.calls[0][0].select).toEqual({ id: true });
  });

  it("ne fait rien si aucun étudiant n'est ciblé", async () => {
    announcementFindUnique.mockResolvedValue({ title: "x", program: null, level: null, group: null, category: "URGENT", annule: false });
    studentFindMany.mockResolvedValue([]);
    await notifyUrgentAnnouncement("ann-1");
    expect(createManyAndReturn).not.toHaveBeenCalled();
    expect(studentUpdateMany).not.toHaveBeenCalled();
  });
});
