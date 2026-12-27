from pathlib import Path
p = Path("tests/sync-db.test.ts")
s = p.read_text()
old = '''    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    await db.student.delete({ where: { id: "stu-ab2" } });'''
new = '''    const dup = await recevoirEvenement(v2);
    expect(dup.statut).toBe("doublon");
    await db.absence.deleteMany({ where: { studentId: "stu-ab2" } });
    await db.student.delete({ where: { id: "stu-ab2" } });'''
assert old in s
p.write_text(s.replace(old, new))
print("fix1 ok")
