/**
 * Jeu de démonstration UNIVERSITE_LMD (UAM/FAST) — SÉPARÉ du jeu école.
 * Ne jamais l'insérer dans la base école : ce script ne tourne que si
 * PROFIL_ETABLISSEMENT=UNIVERSITE_LMD (voir seed.mjs). Il purge ses propres
 * lignes (profilDonnees=UNIVERSITE_LMD) puis crée son étudiant et ses modules.
 * Étudiant : Licence 2 MPI, semestre 3. Modules UE avec ECUE, un DEF explicite
 * et une ligne en attente NORMAL (jamais DEF déduit).
 */
import { randomBytes, scryptSync } from "node:crypto";
function hashPassword(p){const salt=randomBytes(16).toString("hex");return `${salt}:${scryptSync(p,salt,64).toString("hex")}`;}
export async function seedUAM(db){
  const YEAR="2026/2027";
  const pub=new Date("2026-12-05T10:00:00Z");
  // Purge ciblée précédente UAM uniquement.
  const old=await db.student.findMany({where:{profilDonnees:"UNIVERSITE_LMD"},select:{id:true}});
  const ids=old.map(x=>x.id);
  if(ids.length){
    await db.grade.deleteMany({where:{studentId:{in:ids}}});
    await db.notification.deleteMany({where:{studentId:{in:ids}}});
    await db.documentRequest.deleteMany({where:{studentId:{in:ids}}});
    await db.convocation.deleteMany({where:{studentId:{in:ids}}});
    await db.sanction.deleteMany({where:{studentId:{in:ids}}});
    await db.absence.deleteMany({where:{studentId:{in:ids}}});
    await db.compteurAbsence.deleteMany({where:{studentId:{in:ids}}});
    await db.student.deleteMany({where:{id:{in:ids}}});
  }
  await db.grade.deleteMany({where:{course:{code:{startsWith:"MAT3"}}}}).catch(()=>{});
  // Cours de démo déjà présents : on les purge avant recréation (idempotent).
  const codesDemo=["MAT3011","MAT3012","MAT3013","CHM3011","PHY3011","INF302","ANG301","STA3011"];
  await db.grade.deleteMany({where:{course:{code:{in:codesDemo}}}}).catch(()=>{});
  await db.course.deleteMany({where:{code:{in:codesDemo}}}).catch(()=>{});
  // Comptes enseignants fictifs dédiés aux tests navigateur de l'espace enseignant.
  // Ils sont purgés/recréés uniquement dans le jeu UNIVERSITE_LMD de démonstration.
  const oldTeachers=await db.teacher.findMany({where:{profileDonnees:"UNIVERSITE_LMD"},select:{id:true}});
  const oldTeacherIds=oldTeachers.map(x=>x.id);
  if(oldTeacherIds.length){
    await db.teacherSession.deleteMany({where:{teacherId:{in:oldTeacherIds}}});
    await db.teacher.deleteMany({where:{id:{in:oldTeacherIds}}});
  }
  await db.teacher.createMany({data:[
    {teacherNumber:"ENS240001",firstName:"Moussa",lastName:"Garba",email:"moussa.garba@uam.test",passwordHash:hashPassword("TeacherDemo2026!"),roleCode:"ENSEIGNANT",gradeCode:"PROFESSEUR_TITULAIRE",accountStatus:"ACTIF",profileDonnees:"UNIVERSITE_LMD"},
    {teacherNumber:"ENS240002",firstName:"Aïssata",lastName:"Mahamadou",email:"aissata.mahamadou@uam.test",passwordHash:hashPassword("TeacherDemo2026!"),roleCode:"ENSEIGNANT",gradeCode:null,accountStatus:"ACTIF",profileDonnees:"UNIVERSITE_LMD"}
  ]});
  const teacher1=await db.teacher.findUnique({where:{teacherNumber:"ENS240001"}});
  const teacher2=await db.teacher.findUnique({where:{teacherNumber:"ENS240002"}});
  // Groupe MPI-2 : huit etudiants de demonstration (__NOUVEAU__) — noms composes
  // sur deux ou trois mots (retour a la ligne dans Nom/Prenom), prenoms longs
  // composes, pour eprouver les tableaux enseignants. 2403101 : le nom est
  // « Hamid Garba », le prenom « Aminata ».
  const groupeMPI2=[
    {studentNumber:"ETU2400001",firstName:"Aminata",lastName:"Hamid Garba"},
    {studentNumber:"ETU2400002",firstName:"Mariamou",lastName:"Bâchir Souleymane"},
    {studentNumber:"ETU2400003",firstName:"Abdou Razack",lastName:"Maïga"},
    {studentNumber:"ETU2400004",firstName:"Fatimata Zahra",lastName:"Alzouma Garba"},
    {studentNumber:"ETU2400005",firstName:"Issoufou",lastName:"Hamidou Garba Souleymane"},
    {studentNumber:"ETU2400006",firstName:"Aminatou Ramatou",lastName:"Diop"},
    {studentNumber:"ETU2400007",firstName:"Segga",lastName:"Ousseini Abdoulaye"},
    {studentNumber:"ETU2400008",firstName:"Rahila",lastName:"Garba Chatta"},
  ];
  let stu=null;
  for(const demo of groupeMPI2){
    const cree=await db.student.create({data:{
      studentNumber:demo.studentNumber, firstName:demo.firstName, lastName:demo.lastName,
      email:demo.studentNumber==="ETU2400001"?"aminata.diop@uam.edu.ne":`${demo.studentNumber.toLowerCase()}@uam.test`, passwordHash:hashPassword("SchoolApp2026"),
      program:"FAST — Licence 2 MPI", level:"Licence 2", group:"Groupe MPI-2",
      enrollmentStatus:"INSCRIT", startYear:"2024", profilDonnees:"UNIVERSITE_LMD",
    }});
    if(!stu) stu=cree;
  }
  const stu2=await db.student.create({data:{
    studentNumber:"ETU2400009", firstName:"Ibrahim", lastName:"Issoufou",
    email:"ibrahim.issoufou@uam.test", passwordHash:hashPassword("SchoolApp2026"),
    program:"FAST — Licence 2 MPI", level:"Licence 2", group:"Groupe MPI-2B",
    enrollmentStatus:"INSCRIT", startYear:"2024", profilDonnees:"UNIVERSITE_LMD",
  }});
  const C=(code,title,credits,desc)=>db.course.create({data:{code,title,teacher:"Équipe pédagogique",credits,semester:"S3",year:YEAR,description:desc||title}});
  const mat1=await C("MAT3011","Suites et séries",3,"Limites, séries numériques.");
  const mat2=await C("MAT3012","Intégrales généralisées",3,"Intégrales multiples.");
  const mat3=await C("MAT3013","Séries de fonctions",3,"Convergence uniforme.");
  const chm=await C("CHM3011","Chimie organique",5,"Liaisons et mécanismes.");
  const phy=await C("PHY3011","Mécanique du point",6,"Cinématique et dynamique.");
  const inf=await C("INF302","Algorithmique et programmation",6,"Algorithmique, structures de données.");
  const geo=await C("ANG301","Anglais scientifique",3,"Lecture et rédaction scientifique.");
  const att=await C("STA3011","Statistiques descriptives",1,"En attente de publication (NORMAL).");
  // Affectations de démonstration : deux enseignants, deux groupes distincts.
  // Le groupe reprend temporairement Student.group ; le référentiel central
  // fournira un identifiant de groupe canonique et une granularité définitive.
  await db.teachingAssignment.createMany({data:[
    {teacherId:teacher1.id,courseId:mat1.id,groupCode:"Groupe MPI-2",modality:"TD",responsibility:"ENSEIGNANT_TD",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
    {teacherId:teacher1.id,courseId:mat2.id,groupCode:"Groupe MPI-2",modality:"CM",responsibility:"ENSEIGNANT_CM",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
    {teacherId:teacher2.id,courseId:mat3.id,groupCode:"Groupe MPI-2B",modality:"TP",responsibility:"ENSEIGNANT_TP",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
    {teacherId:teacher2.id,courseId:phy.id,groupCode:"Groupe MPI-2B",modality:"TD",responsibility:"ENSEIGNANT_TD",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
  ]});
  await db.grade.createMany({data:[
    {studentId:stu.id,courseId:mat1.id,cc:16,tp:16,value:16,coefficient:2,credits:3,semester:"S3",year:YEAR,publishedAt:pub},
    {studentId:stu.id,courseId:mat2.id,cc:12,tp:12,value:12,coefficient:1,credits:3,semester:"S3",year:YEAR,publishedAt:pub},
    {studentId:stu.id,courseId:mat3.id,cc:8,tp:8,value:8,coefficient:1,credits:3,semester:"S3",year:YEAR,publishedAt:pub},
    {studentId:stu.id,courseId:chm.id,cc:null,tp:null,value:null,coefficient:1,credits:5,semester:"S3",year:YEAR,publishedAt:pub,statutDefaillance:"DEFAILLANT",motifDefaillance:"Absence à l'examen",sourceDefaillance:"EXAMEN_ABSENT"},
    {studentId:stu.id,courseId:phy.id,cc:11,tp:12,value:10.5,coefficient:3,credits:6,semester:"S3",year:YEAR,publishedAt:pub},
    {studentId:stu.id,courseId:inf.id,cc:14,tp:15,value:16,coefficient:3,credits:6,semester:"S3",year:YEAR,publishedAt:pub},
    {studentId:stu.id,courseId:geo.id,cc:13,tp:null,value:14,coefficient:1,credits:3,semester:"S3",year:YEAR,publishedAt:pub},
    {studentId:stu.id,courseId:att.id,cc:null,tp:null,value:null,coefficient:1,credits:3,semester:"S3",year:YEAR,publishedAt:pub,statutDefaillance:"NORMAL"},
  ]});
  await db.documentRequest.create({data:{reference:"DOC-UAM-201",studentId:stu.id,type:"RELEVE_NOTES",period:`${YEAR} • Semestre 3`,academicYear:YEAR,scope:"SEMESTRE",semesterCode:"S3",status:"DISPONIBLE",serialNumber:"SA-2026-UAM-201",createdAt:new Date("2026-12-10T09:00:00Z"),processedAt:new Date("2026-12-10T09:05:00Z"),deliveredAt:new Date("2026-12-10T09:05:00Z")}});
  await db.documentRequest.create({data:{reference:"DOC-UAM-202",studentId:stu.id,type:"ATTESTATION_INSCRIPTION",period:YEAR,academicYear:YEAR,status:"DISPONIBLE",serialNumber:"SA-2026-UAM-202",createdAt:new Date("2026-11-28T09:00:00Z"),processedAt:new Date("2026-11-28T09:05:00Z"),deliveredAt:new Date("2026-11-28T09:05:00Z")}});
  // Convocations & sanctions LMD d'exemple (étape 4) : références SAN-xxx /
  // CONV-xxx « officielles » de la scolarité (jamais autoFromAbsences: en LMD
  // la convocation ne part pas automatiquement au seuil d'absences).
  await db.sanction.create({data:{studentId:stu.id,date:new Date("2026-12-11T10:00:00Z"),motif:"Absences non justifiées — TP Séries de fonctions (MAT3013)",reference:"SAN-001",decision:"Note 0/20 à la séance de TP",status:"Active",detailedMotif:"Absence non justifiée en TP (tolérance 0). Conséquence appliquée par la politique d'absences LMD.",startDate:new Date("2026-12-11T00:00:00Z"),appealDelay:"Recours auprès de la scolarité sous 15 jours"}});
  await db.convocation.create({data:{studentId:stu.id,date:new Date("2026-12-18T10:00:00Z"),location:"Scolarité, FAST",object:"Convocation de la scolarité — justification",reference:"CONV-123",status:"Programmée",origin:"Décision de la scolarité",convenedBy:"Scolarité",notifiedAt:new Date("2026-12-13T09:00:00Z"),deadline:new Date("2026-12-16T10:00:00Z"),autoFromAbsences:false}});
  // Absences LMD de démonstration (compteurs précalculés étape 1) :
  // MAT3011/TD 1 sur tolérance 3 (JAUNE) ; MAT3012/TD 3 sur tolérance 3
  // (ORANGE, dernière tolérée) ; MAT3013/TP 1 sur tolérance 0 (ROUGE, note 0
  // séance) ; CHM3011/CC 1 en attente, délai 48 h dépassé (ROUGE présentation,
  // délai dépassé). CM volontairement absent : non suivi, jamais affiché.
  const absencesDemo=[
    [mat1,"MAT3011","TD","NON_JUSTIFIEE","2026-12-12T08:00:00Z"],
    [mat2,"MAT3012","TD","NON_JUSTIFIEE","2026-12-08T08:00:00Z"],
    [mat2,"MAT3012","TD","NON_JUSTIFIEE","2026-12-10T08:00:00Z"],
    [mat2,"MAT3012","TD","NON_JUSTIFIEE","2026-12-13T08:00:00Z"],
    [mat3,"MAT3013","TP","NON_JUSTIFIEE","2026-12-11T08:00:00Z"],
    [chm,"CHM3011","CC","EN_ATTENTE","2026-12-01T08:00:00Z"],
  ];
  for(const [course,ecueCode,modalite,statutLmd,enregistreeLe] of absencesDemo){
    await db.absence.create({data:{studentId:stu.id,courseCode:course.code,ecueCode,modalite,statutLmd,enregistreeLe:new Date(enregistreeLe),date:new Date(enregistreeLe),start:"08:00",end:"10:00",kind:modalite,justified:statutLmd==="JUSTIFIEE",pending:statutLmd==="EN_ATTENTE"}});
  }
  const compteursDemo=[
    {ecueCode:"MAT3011",codeModule:"MAT301",modalite:"TD",tolerance:3,nonJustifiees:1,comptees:1,enAttente:0,justifiees:0,refusees:0,consequence:null,defaillant:false,bloqueValidationMatiere:false,bloqueModule:false,bloqueCompensation:false,echeanceJustif:new Date("2026-12-15T08:00:00Z"),delaiDepasse:false,niveau:"JAUNE"},
    {ecueCode:"MAT3012",codeModule:"MAT301",modalite:"TD",tolerance:3,nonJustifiees:3,comptees:3,enAttente:0,justifiees:0,refusees:0,consequence:null,defaillant:false,bloqueValidationMatiere:false,bloqueModule:false,bloqueCompensation:false,echeanceJustif:new Date("2026-12-11T08:00:00Z"),delaiDepasse:true,niveau:"ORANGE"},
    {ecueCode:"MAT3013",codeModule:"MAT301",modalite:"TP",tolerance:0,nonJustifiees:1,comptees:1,enAttente:0,justifiees:0,refusees:0,consequence:"NOTE_ZERO_SEANCE",defaillant:false,bloqueValidationMatiere:false,bloqueModule:false,bloqueCompensation:false,echeanceJustif:new Date("2026-12-14T08:00:00Z"),delaiDepasse:true,niveau:"ROUGE"},
    {ecueCode:"CHM3011",codeModule:"CHM301",modalite:"CC",tolerance:0,nonJustifiees:0,comptees:0,enAttente:1,justifiees:0,refusees:0,consequence:null,defaillant:false,bloqueValidationMatiere:false,bloqueModule:false,bloqueCompensation:false,echeanceJustif:new Date("2026-12-03T08:00:00Z"),delaiDepasse:true,niveau:"ROUGE"},
  ];
  for(const c of compteursDemo) await db.compteurAbsence.create({data:{studentId:stu.id,...c}});
  console.log("Seed UAM OK:", stu.studentNumber);
  return stu;
}
