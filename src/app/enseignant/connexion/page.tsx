import { redirect } from "next/navigation";

export const metadata = { title: "Connexion enseignant" };

// Ancienne route de connexion enseignant : redirige vers le portail unique.
export default function TeacherLoginPage() {
  redirect("/connexion");
}
