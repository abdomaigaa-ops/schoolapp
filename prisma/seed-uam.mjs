/**
 * Jeu de démonstration UNIVERSITE_LMD (UAM/FAST) — SÉPARÉ du jeu école.
 * Ne jamais l'insérer dans la base école : ce script ne tourne que si
 * PROFIL_ETABLISSEMENT=UNIVERSITE_LMD (voir seed.mjs). Il purge ses propres
 * lignes (profilDonnees=UNIVERSITE_LMD) puis crée son étudiant et ses modules.
 * Étudiant : Licence 2 MPI, semestre 3. Modules UE avec ECUE, un DEF explicite
 * et une ligne en attente NORMAL (jamais DEF déduit).
 */
import { randomBytes, scryptSync } from "node:crypto";
import { seedUAMComptes } from "./seed-uam-comptes.mjs";
export async function seedUAM(db){
  if(process.env.NODE_ENV==="production") throw new Error("Seed de démonstration interdit en production (NODE_ENV=production).");
  const { YEAR, pub, stu, teacher1, teacher2, teacher3, etuFatouma, etuHassane, etuRabiou } = await seedUAMComptes(db);
  const C=(code,title,credits,desc)=>db.course.create({data:{code,title,teacher:"Équipe pédagogique",credits,semester:"S3",year:YEAR,description:desc||title}});
  const mat1=await C("MAT3011","Suites et séries",3,"Limites, séries numériques.");
  const mat2=await C("MAT3012","Intégrales généralisées",3,"Intégrales multiples.");
  const mat3=await C("MAT3013","Séries de fonctions",3,"Convergence uniforme.");
  // Matière partagée pour l'exemple « Support de cours » : trois enseignants
  // (CM, TD, TP) sur une seule racine, groupe MPI-2 (étudiants inscrits).
  const mat4=await C("MAT3014","Algèbre linéaire",3,"Espaces vectoriels, applications linéaires et matrices.");
  const chm=await C("CHM3011","Chimie organique",5,"Liaisons et mécanismes.");
  const phy=await C("PHY3011","Mécanique du point",6,"Cinématique et dynamique.");
  const inf=await C("INF302","Algorithmique et programmation",6,"Algorithmique, structures de données.");
  const geo=await C("ANG301","Anglais scientifique",3,"Lecture et rédaction scientifique.");
  const att=await C("STA3011","Statistiques descriptives",3,"En attente de publication (NORMAL).");
  // Séances de démonstration de l'espace enseignant (emploi du temps).
  const edtMat=await C("MAT-301-1","Algèbre linéaire",3,"Espaces vectoriels, applications linéaires et matrices.");
  const edtInf=await C("INF-303-1","Algorithmique",3,"Structures de données et complexité.");
  const edtPhy=await C("PHY-302-1","Mécanique quantique",3,"Fondements et applications.");
  // Année antérieure (2025/2026) : historique de démonstration (semestres S1 et S2).
  const Cpast=(code,title,credits,semester,desc)=>db.course.create({data:{code,title,teacher:"Équipe pédagogique",credits,semester,year:"2025/2026",description:desc||title}});
  const p1=await Cpast("MAT1011","Analyse élémentaire",4,"S1","Limites, continuité, dérivabilité.");
  const p2=await Cpast("MAT1012","Algèbre élémentaire",3,"S1","Matrices et systèmes linéaires.");
  const p3=await Cpast("MAT2011","Probabilités",4,"S2","Variables aléatoires et lois usuelles.");
  const p4=await Cpast("MAT2012","Mathématiques discrètes",3,"S2","Graphes et combinatoire.");
  // Affectations de démonstration : deux enseignants, deux groupes distincts.
  // Le groupe reprend temporairement Student.group ; le référentiel central
  // fournira un identifiant de groupe canonique et une granularité définitive.
  await db.teachingAssignment.createMany({data:[
    {teacherId:teacher1.id,courseId:mat1.id,groupCode:"Groupe MPI-2",modality:"TD",responsibility:"ENSEIGNANT_TD",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
    {teacherId:teacher1.id,courseId:mat2.id,groupCode:"Groupe MPI-2",modality:"CM",responsibility:"ENSEIGNANT_CM",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
    {teacherId:teacher2.id,courseId:mat3.id,groupCode:"Groupe MPI-2B",modality:"TP",responsibility:"ENSEIGNANT_TP",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
    {teacherId:teacher2.id,courseId:phy.id,groupCode:"Groupe MPI-2B",modality:"TD",responsibility:"ENSEIGNANT_TD",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
    {teacherId:teacher1.id,courseId:mat4.id,groupCode:"Groupe MPI-2",modality:"CM",responsibility:"ENSEIGNANT_CM",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
    {teacherId:teacher2.id,courseId:mat4.id,groupCode:"Groupe MPI-2",modality:"TD",responsibility:"ENSEIGNANT_TD",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
    {teacherId:teacher3.id,courseId:mat4.id,groupCode:"Groupe MPI-2",modality:"TP",responsibility:"ENSEIGNANT_TP",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
{teacherId:teacher1.id,courseId:edtMat.id,groupCode:"Groupe MPI-2",modality:"CM",responsibility:"ENSEIGNANT_CM",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
{teacherId:teacher1.id,courseId:edtInf.id,groupCode:"Groupe MPI-2",modality:"CM",responsibility:"ENSEIGNANT_CM",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
{teacherId:teacher1.id,courseId:edtPhy.id,groupCode:"Groupe MPI-2",modality:"CM",responsibility:"ENSEIGNANT_CM",academicYear:YEAR,semester:"S3",permissionCodes:'["ASSIGNMENT_READ","STUDENT_LIST_READ"]',evaluationScopes:'[]'},
  ]});
  // Grille horaire centralisée (données de test uniquement) : créneaux et
  // pauses résolus par portée établissement/faculté/département/période.
  await db.horaireGrille.create({data:{
    idCentral:"grille-uam-fast-2026",
    version:"2026-12-01T08:00:00Z", fuseau:"Africa/Niamey",
    etablissement:"UAM", faculte:"FAST", departement:null, periode:null,
    valideDu:"2026-09-28", valideAu:"2027-02-06", jours:"[1,2,3,4,5,6]",
    creneaux:JSON.stringify([
      {idCentral:"cr1",libelle:"Créneau 1",debut:"08:00",fin:"10:00",ordre:1},
      {idCentral:"cr2",libelle:"Créneau 2",debut:"10:30",fin:"12:30",ordre:3},
      {idCentral:"cr3",libelle:"Créneau 3",debut:"14:00",fin:"16:00",ordre:5},
      {idCentral:"cr4",libelle:"Créneau 4",debut:"16:30",fin:"18:30",ordre:7},
    ]),
    pauses:JSON.stringify([
      {idCentral:"pa1",libelle:"Pause du matin",debut:"10:00",fin:"10:30",ordre:2},
      {idCentral:"pa2",libelle:"Pause méridienne",debut:"12:30",fin:"14:00",ordre:4},
      {idCentral:"pa3",libelle:"Pause de l'après-midi",debut:"16:00",fin:"16:30",ordre:6},
    ]),
    elements:JSON.stringify([
      {id:"cr1",type:"creneau",ordre:1,libelle:"Créneau 1",debut:"08:00",fin:"10:00"},
      {id:"pa1",type:"pause",ordre:2,libelle:"Pause du matin",debut:"10:00",fin:"10:30"},
      {id:"cr2",type:"creneau",ordre:3,libelle:"Créneau 2",debut:"10:30",fin:"12:30"},
      {id:"pa2",type:"pause",ordre:4,libelle:"Pause méridienne",debut:"12:30",fin:"14:00"},
      {id:"cr3",type:"creneau",ordre:5,libelle:"Créneau 3",debut:"14:00",fin:"16:00"},
      {id:"pa3",type:"pause",ordre:6,libelle:"Pause de l'après-midi",debut:"16:00",fin:"16:30"},
      {id:"cr4",type:"creneau",ordre:7,libelle:"Créneau 4",debut:"16:30",fin:"18:30"},
    ]),
  }});
  // Emploi du temps enseignant : semaine 11 du semestre (semaine 51, 14–20 déc. 2026).
  // Ces séances appartiennent au seul enseignant Moussa Garba (teacherId).
  // Chaque séance référence un créneau par son identifiant (creneauId), jamais par une heure.
  const edtSlots=await Promise.all([
    db.scheduleSlot.create({data:{courseId:edtMat.id,teacherId:teacher1.id,week:11,day:1,start:"08:00",end:"10:00",creneauId:"cr1",kind:"CM",room:"Amphi A",publicLabel:"Tous les étudiants",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR}}),
    // Mardi 15 : changement de salle décidé par l'administration (créneau 2).
    db.scheduleSlot.create({data:{courseId:edtPhy.id,teacherId:teacher1.id,week:11,day:2,start:"10:30",end:"12:30",creneauId:"cr2",kind:"TD",room:"Amphi B",publicLabel:"Groupe B",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR,modified:true,oldRoom:"Salle 12",changeOrigin:"ADMINISTRATION"}}),
    db.scheduleSlot.create({data:{courseId:edtInf.id,teacherId:teacher1.id,week:11,day:3,start:"14:00",end:"16:00",creneauId:"cr3",kind:"TP",room:"Labo info 2",publicLabel:"Groupe 1",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR}}),
    db.scheduleSlot.create({data:{courseId:edtMat.id,teacherId:teacher1.id,week:11,day:4,start:"08:00",end:"10:00",creneauId:"cr1",kind:"CM",room:"Amphi A",publicLabel:"Tous les étudiants",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR}}),
    db.scheduleSlot.create({data:{courseId:edtInf.id,teacherId:teacher1.id,week:11,day:4,start:"14:00",end:"16:00",creneauId:"cr3",kind:"TP",room:"Labo info 2",publicLabel:"Groupe 1",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR}}),
    // Vendredi 18 : séance annulée à la demande de l'enseignant, à rattraper (créneau 2).
    db.scheduleSlot.create({data:{courseId:edtPhy.id,teacherId:teacher1.id,week:11,day:5,start:"10:30",end:"12:30",creneauId:"cr2",kind:"TD",room:"Salle 12",publicLabel:"Groupe A",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR,cancelled:true,changeOrigin:"ENSEIGNANT",makeupInfo:"Séance à rattraper"}}),
  ]);
  // Demande de changement validée correspondant à l'annulation du vendredi 18.
  await db.scheduleChangeRequest.create({data:{reference:"CHG-2026-DEMO18",slotId:edtSlots[5].id,teacherId:teacher1.id,type:"ANNULATION",motif:"Enseignant en déplacement : séance annulée, à rattraper.",status:"VALIDEE",makeupInfo:"Séance à rattraper",validatedAt:new Date("2026-12-16T09:00:00Z")}});
  // Appel de la séance du jeudi 17 décembre 08:00 déjà renseigné (6 présents, 2 absents).
  const appelEmployees=["ETU2400001","ETU2400002","ETU2400003","ETU2400004","ETU2400005","ETU2400006","ETU2400007","ETU2400008"];
  const etuParMatricule=new Map((await db.student.findMany({where:{profilDonnees:"UNIVERSITE_LMD",group:"Groupe MPI-2"},select:{id:true,studentNumber:true}})).map(s=>[s.studentNumber,s.id]));
  const absentsDemo=new Set(["ETU2400003","ETU2400007"]);
  await db.sessionAttendance.createMany({data:appelEmployees.filter(m=>etuParMatricule.has(m)).map(m=>({slotId:edtSlots[3].id,studentId:etuParMatricule.get(m),status:absentsDemo.has(m)?"ABSENT":"PRESENT",recordedById:teacher1.id}))});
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
  // Emploi du temps de démonstration : semaine 11 (14–19 déc. 2026), groupe MPI-2.
  await db.scheduleSlot.createMany({data:[
    {courseId:mat1.id,week:11,day:1,start:"16:30",end:"18:30",creneauId:"cr4",kind:"CM",room:"Amphi 1",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:mat1.id,week:11,day:1,start:"10:30",end:"12:30",creneauId:"cr2",kind:"TD",room:"B 204",teacher:"Mme Aïssata Mahamadou",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:chm.id,week:11,day:2,start:"08:00",end:"10:00",creneauId:"cr1",kind:"CM",room:"Amphi 1",teacher:"M. Oumarou Seyni",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:mat2.id,week:11,day:3,start:"08:00",end:"10:00",creneauId:"cr1",kind:"TD",room:"B 204",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:inf.id,week:11,day:3,start:"10:30",end:"12:30",creneauId:"cr2",kind:"TP",room:"Salle info 2",teacher:"Mme Aïssata Mahamadou",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:phy.id,week:11,day:4,start:"16:30",end:"18:30",creneauId:"cr4",kind:"CM",room:"Amphi 2",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:mat4.id,week:11,day:4,start:"10:30",end:"12:30",creneauId:"cr2",kind:"TD",room:"A 203",teacher:"Mme Aïssata Mahamadou",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:geo.id,week:11,day:5,start:"08:00",end:"10:00",creneauId:"cr1",kind:"CM",room:"A 110",teacher:"M. Oumarou Seyni",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:mat3.id,week:11,day:5,start:"14:00",end:"16:00",creneauId:"cr3",kind:"TP",room:"Salle info 1",teacher:"Mme Aïssata Mahamadou",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:mat1.id,week:10,day:1,start:"08:00",end:"10:00",creneauId:"cr1",kind:"CM",room:"Amphi 1",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:mat2.id,week:10,day:3,start:"08:00",end:"10:00",creneauId:"cr1",kind:"TD",room:"B 204",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:phy.id,week:12,day:4,start:"08:00",end:"10:00",creneauId:"cr1",kind:"CM",room:"Amphi 2",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR},
  ]});
  // Historique 2025/2026 : notes publiées des deux semestres (S1 validé, S2 non validé).
  const pubOld=new Date("2026-07-10T10:00:00Z");
  await db.grade.createMany({data:[
    {studentId:stu.id,courseId:p1.id,cc:15,tp:null,value:14,coefficient:2,credits:4,semester:"S1",year:"2025/2026",publishedAt:pubOld},
    {studentId:stu.id,courseId:p2.id,cc:12,tp:null,value:11,coefficient:1,credits:3,semester:"S1",year:"2025/2026",publishedAt:pubOld},
    {studentId:stu.id,courseId:p3.id,cc:9,tp:null,value:9,coefficient:2,credits:4,semester:"S2",year:"2025/2026",publishedAt:pubOld},
    {studentId:stu.id,courseId:p4.id,cc:8,tp:null,value:8,coefficient:1,credits:3,semester:"S2",year:"2025/2026",publishedAt:pubOld},
  ]});
  // Annonces de démonstration ciblées sur le programme de l'étudiant.
  const annoncesUAM=[
    {title:"Fermeture du secrétariat pour les fêtes",body:"Le secrétariat de la FAST sera fermé du 20 décembre 2026 au 5 janvier 2027. Les demandes en ligne restent ouvertes.\n\nPour toute urgence, écrivez à la scolarité.",category:"URGENT",attachmentName:"Avis_fermeture_secretariat.pdf",attachmentSize:120,actionLabel:"Voir mes demandes",actionUrl:"/documents",publishedAt:new Date("2026-12-17T08:00:00Z")},
    {title:"Calendrier des examens du semestre 3",body:"Les examens du semestre 3 se dérouleront du 12 au 17 janvier 2027. Le planning détaillé par salle sera publié la semaine prochaine.",category:"EXAMENS",publishedAt:new Date("2026-12-15T08:00:00Z")},
    {title:"Publication des notes du semestre 3",body:"Les notes sont publiées au fur et à mesure par les enseignants. Vérifiez votre espace chaque semaine.",category:"INFORMATION",publishedAt:new Date("2026-12-10T08:00:00Z")},
    {title:"Séance de rattrapage — Séries de fonctions",body:"Une séance de rattrapage du TP Séries de fonctions (MAT3013) aura lieu le mercredi 23 décembre à 10h00 en salle info 1.",category:"EXAMENS",publishedAt:new Date("2026-12-08T08:00:00Z")},
    {title:"Journée portes ouvertes de la FAST",body:"La faculté organise sa journée portes ouvertes le samedi 9 janvier 2027. Les étudiants sont invités à participer.",category:"INFORMATION",publishedAt:new Date("2026-12-01T08:00:00Z")},
  ].map(a=>({...a,program:"FAST — Licence 2 MPI"}));
  await db.announcement.createMany({data:annoncesUAM});
  // Choix de parcours : campagne ACTIVE (ouverte) pour la Licence 2.
  await db.campagne.create({data:{ouvertureLe:new Date("2026-12-08T08:00:00Z"),clotureLe:new Date("2026-12-31T23:59:00Z"),niveauxConcernes:"Licence 2",filieres:{create:[
    {nom:"Mathématiques et Applications",position:1},
    {nom:"Informatique",position:2},
    {nom:"Physique-Chimie",position:3},
    {nom:"Génie Civil",position:4},
    {nom:"Sciences de la Vie et de la Terre",position:5},
  ]}}});
  // Notifications de démonstration (cloche) : 5 non lues sur 10.
  await db.notification.createMany({data:[
    {studentId:stu.id,type:"NOTE",title:"Notes transmises à l'administration — Suites et séries",body:"M. Moussa Garba a transmis les notes de MAT3011 (Suites et séries) à l'administration. Elles seront publiées après contrôle de la scolarité.",link:"/notes?s=S3",targetSemester:"S3",important:false,dedupeKey:"uam-demo:note:mat3011",createdAt:new Date("2026-12-17T09:30:00Z")},
    {studentId:stu.id,type:"NOTE",title:"Notes transmises à l'administration — Algèbre linéaire",body:"Mme Aïssata Mahamadou a transmis les notes de MAT3014 (Algèbre linéaire) à l'administration. Elles seront publiées après contrôle de la scolarité.",link:"/notes?s=S3",targetSemester:"S3",important:false,dedupeKey:"uam-demo:note:mat3014",createdAt:new Date("2026-12-16T15:10:00Z")},
    {studentId:stu.id,type:"ANNONCE_URGENTE",title:"Annonce urgente : fermeture du secrétariat",body:"Le secrétariat de la FAST sera fermé du 20 décembre 2026 au 5 janvier 2027.",link:"/annonces",important:true,dedupeKey:"uam-demo:annonce:fermeture",createdAt:new Date("2026-12-17T08:05:00Z")},
    {studentId:stu.id,type:"CONVOCATION",title:"Convocation de la scolarité — justification",body:"18/12/2026 à 10:00 — Scolarité, FAST. Référence CONV-123.",link:"/sanctions",important:true,dedupeKey:"uam-demo:convocation:conv-123",createdAt:new Date("2026-12-13T09:05:00Z")},
    {studentId:stu.id,type:"CHOIX_FILIERE",title:"Choix de parcours : campagne ouverte",body:"Classez vos filières pour l'année prochaine jusqu'au 31 décembre 2026.",link:"/choix-filiere",important:false,dedupeKey:"uam-demo:choix:ouverture",createdAt:new Date("2026-12-08T08:05:00Z")},
    {studentId:stu.id,type:"DOCUMENT",title:"Relevé de notes disponible",body:"Votre relevé de notes du semestre 3 est prêt à télécharger depuis Documents.",link:"/documents",readAt:new Date("2026-12-10T10:00:00Z"),dedupeKey:"uam-demo:document:releve",createdAt:new Date("2026-12-10T09:06:00Z")},
    {studentId:stu.id,type:"SANCTION",title:"Sanction active — TP Séries de fonctions",body:"Absence non justifiée en TP (MAT3013) : note 0/20 à la séance. Consultez la décision et le délai de recours.",link:"/sanctions",readAt:new Date("2026-12-12T08:00:00Z"),dedupeKey:"uam-demo:sanction:san-001",createdAt:new Date("2026-12-11T10:05:00Z")},
    {studentId:stu.id,type:"ABSENCE",title:"Absence enregistrée — TD Intégrales généralisées",body:"Une absence non justifiée a été enregistrée le 13/12/2026. Déposez un justificatif si besoin.",link:"/absences",readAt:new Date("2026-12-14T08:00:00Z"),dedupeKey:"uam-demo:absence:mat3012",createdAt:new Date("2026-12-13T09:00:00Z")},
    {studentId:stu.id,type:"EMPLOI_DU_TEMPS",title:"Emploi du temps de la semaine 12 disponible",body:"Consultez les séances de la semaine du 14 au 19 décembre 2026.",link:"/emploi-du-temps",targetWeek:"12",readAt:new Date("2026-12-14T07:00:00Z"),dedupeKey:"uam-demo:edt:semaine-12",createdAt:new Date("2026-12-13T18:00:00Z")},
    {studentId:stu.id,type:"GENERAL",title:"Bienvenue sur U-Connect",body:"Retrouvez vos notes, absences, documents et annonces depuis le menu.",link:"/tableau-de-bord",readAt:new Date("2026-09-01T08:10:00Z"),dedupeKey:"uam-demo:bienvenue",createdAt:new Date("2026-09-01T08:00:00Z")},
  ]});
  await db.student.update({where:{id:stu.id},data:{unreadNotifs:5}});
  const compteursDemo=[
    {ecueCode:"MAT3011",codeModule:"MAT301",modalite:"TD",tolerance:3,nonJustifiees:1,comptees:1,enAttente:0,justifiees:0,refusees:0,consequence:null,defaillant:false,bloqueValidationMatiere:false,bloqueModule:false,bloqueCompensation:false,echeanceJustif:new Date("2026-12-15T08:00:00Z"),delaiDepasse:false,niveau:"JAUNE"},
    {ecueCode:"MAT3012",codeModule:"MAT301",modalite:"TD",tolerance:3,nonJustifiees:3,comptees:3,enAttente:0,justifiees:0,refusees:0,consequence:null,defaillant:false,bloqueValidationMatiere:false,bloqueModule:false,bloqueCompensation:false,echeanceJustif:new Date("2026-12-11T08:00:00Z"),delaiDepasse:true,niveau:"ORANGE"},
    {ecueCode:"MAT3013",codeModule:"MAT301",modalite:"TP",tolerance:0,nonJustifiees:1,comptees:1,enAttente:0,justifiees:0,refusees:0,consequence:"NOTE_ZERO_SEANCE",defaillant:false,bloqueValidationMatiere:false,bloqueModule:false,bloqueCompensation:false,echeanceJustif:new Date("2026-12-14T08:00:00Z"),delaiDepasse:true,niveau:"ROUGE"},
    {ecueCode:"CHM3011",codeModule:"CHM301",modalite:"CC",tolerance:0,nonJustifiees:0,comptees:0,enAttente:1,justifiees:0,refusees:0,consequence:null,defaillant:false,bloqueValidationMatiere:false,bloqueModule:false,bloqueCompensation:false,echeanceJustif:new Date("2026-12-03T08:00:00Z"),delaiDepasse:true,niveau:"ROUGE"},
  ];
  for(const c of compteursDemo) await db.compteurAbsence.create({data:{studentId:stu.id,...c}});
  // Système central local (Espace doctorant) : affectations, surveillances, évaluations TP.
  await db.affectationCentrale.createMany({data:[
    {id:"aff_203",studentId:etuFatouma.id,ue:"INF-303-1",ueTitre:"Programmation et structures de données",type:"TP",groupes:JSON.stringify(["1"]),responsableId:"ens_17",responsableNom:"Pr Issoufou Amadou",du:"2026-09-14",au:"2027-01-30",statut:"active"},
{id:"aff_204",studentId:etuHassane.id,ue:"INF-303-1",ueTitre:"Programmation et structures de données",type:"TP",groupes:JSON.stringify(["1"]),responsableId:"ens_17",responsableNom:"Pr Issoufou Amadou",du:"2026-09-14",au:"2027-01-30",statut:"active"},
    {id:"aff_205",studentId:etuRabiou.id,ue:"MAT-301-1",ueTitre:"Analyse réelle",type:"TD",groupes:JSON.stringify(["A"]),responsableId:"ens_18",responsableNom:"Pr Hamidou Souley",du:"2026-09-14",au:"2027-01-30",statut:"active"},
  ]});
  await db.surveillanceCentrale.createMany({data:[
    {id:"surv_30",studentId:etuFatouma.id,intitule:"Examen semestriel — Programmation",ue:"INF-303-1",ueTitre:"Programmation et structures de données",date:"2027-01-10",debut:"08:00",fin:"10:00",salle:"Salle A201",effectif:120,surveillants:JSON.stringify(["Pr Issoufou Amadou","Fatouma Boubacar"]),consignes:"Vérifiez l'identité de chaque candidat avant la distribution des sujets."},
{id:"surv_31",studentId:etuHassane.id,intitule:"Examen semestriel — Programmation",ue:"INF-303-1",ueTitre:"Programmation et structures de données",date:"2027-01-12",debut:"08:00",fin:"10:00",salle:"Salle A201",effectif:120,surveillants:JSON.stringify(["Pr Issoufou Amadou","Hassane Idrissa"]),consignes:"Vérifiez l'identité de chaque candidat avant la distribution des sujets. Signalez tout incident depuis la feuille de présence."},
    {id:"surv_32",studentId:etuRabiou.id,intitule:"Contrôle continu — Analyse réelle",ue:"MAT-301-1",ueTitre:"Analyse réelle",date:"2027-01-08",debut:"14:00",fin:"16:00",salle:"Amphi B1",effectif:210,surveillants:JSON.stringify(["Pr Hamidou Souley","Rabiou Mamane"]),consignes:"Surveillance en binôme. Relevez les retards et les sorties sur la feuille de présence."},
    {id:"surv_33",studentId:"",teacherId:teacher1.id,intitule:"Examen final — Algèbre linéaire",ue:"MAT-301-1",ueTitre:"Algèbre linéaire",date:"2027-01-15",debut:"08:00",fin:"10:00",salle:"Amphi A",effectif:150,surveillants:JSON.stringify(["Moussa Garba","Halima Ousmane"]),consignes:"Surveillance enseignant. Relevez les présences et signalez tout incident avec une pièce jointe si besoin."},
  ]});
  const etudiantsTp1=[{id:"e1",matricule:"ETU2600101",nom:"Awa Diallo"},{id:"e2",matricule:"ETU2600102",nom:"Moussa Ali"},{id:"e3",matricule:"ETU2600103",nom:"Fati Oumarou"}];
  await db.evaluationCentrale.createMany({data:[
    {id:"eval_tp_1",responsableId:teacher1.id,ue:"INF-303-1",ueTitre:"Programmation et structures de données",type:"TP",groupe:"1",intitule:"TP 1 — Structures de données",etudiants:JSON.stringify(etudiantsTp1),statut:"a_saisir"},
    {id:"eval_tp_2",responsableId:teacher1.id,ue:"INF-303-1",ueTitre:"Programmation et structures de données",type:"TP",groupe:"1",intitule:"TP 2 — Algorithmes de tri",etudiants:JSON.stringify(etudiantsTp1),statut:"a_saisir"},
    {id:"eval_ev_1",responsableId:teacher1.id,ue:"MAT-301-1",ueTitre:"Algèbre linéaire",type:"EVAL",groupe:"Groupe MPI-2",intitule:"Examen final",etudiants:JSON.stringify(etudiantsTp1),statut:"a_saisir"},
  ]});
  // Période de surveillance activée par le central (démo) : les surveillances
  // hors période ne sont ni affichées ni proposées dans les menus.
  await db.periodeSurveillance.deleteMany();
  await db.periodeSurveillance.create({data:{id:"per-surv-demo",libelle:"Période d'examens S3",du:"2026-12-01",au:"2027-02-28",active:true}});
  console.log("Seed UAM OK:", stu.studentNumber);
  return stu;
}
