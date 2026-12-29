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
  if(process.env.NODE_ENV==="production") throw new Error("Seed de démonstration interdit en production (NODE_ENV=production).");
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
  const codesDemo=["MAT3011","MAT3012","MAT3013","MAT3014","CHM3011","PHY3011","INF302","ANG301","STA3011","MAT1011","MAT1012","MAT2011","MAT2012","MAT-301-1","INF-303-1","PHY-302-1"];
  // Espace doctorant / système central local : purge des tables dédiées.
  await db.auditNote.deleteMany();
  await db.noteEvaluation.deleteMany();
  await db.evaluationCentrale.deleteMany();
  await db.presenceSurveillance.deleteMany();
  await db.incidentSurveillance.deleteMany();
  await db.affectationCentrale.deleteMany();
  await db.surveillanceCentrale.deleteMany();
  // Espace encadrement & messagerie : purge explicite avant étudiants/enseignants.
  await db.message.deleteMany();
  await db.conversation.deleteMany();
  await db.fichierMessage.deleteMany();
  await db.encadrementDocumentCommentaire.deleteMany();
  await db.encadrementDocumentVersion.deleteMany();
  await db.encadrementDocument.deleteMany();
  await db.encadrementDossier.deleteMany();
  await db.reunionEncadrement.deleteMany();
  await db.encadrementJalon.deleteMany();
  await db.encadrementMembre.deleteMany();
  await db.auditEncadrement.deleteMany();
  await db.encadrement.deleteMany();
  await db.teacherNotification.deleteMany();
  await db.supportItem.deleteMany(); // support de cours de démonstration (même arborescence)
  await db.scheduleChangeRequest.deleteMany(); // demandes de changement de démonstration
  await db.sessionAttendance.deleteMany(); // appels de démonstration
  await db.scheduleSlot.deleteMany(); // emploi du temps de démonstration
  await db.horaireGrille.deleteMany(); // grilles horaires centralisées de démonstration
  await db.classementValide.deleteMany();
  await db.filiere.deleteMany();
  await db.campagne.deleteMany();
  await db.announcement.deleteMany({where:{program:"FAST — Licence 2 MPI"}});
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
    {teacherNumber:"ENS240001",firstName:"Moussa",lastName:"Garba",email:"moussa.garba@uam.test",passwordHash:hashPassword(process.env.DEMO_TEACHER_PASSWORD || process.env.DEMO_PASSWORD),roleCode:"ENSEIGNANT",gradeCode:"PROFESSEUR_TITULAIRE",accountStatus:"ACTIF",profileDonnees:"UNIVERSITE_LMD",etablissement:"UAM",faculte:"FAST",departement:"MATH",periode:"2026-S3"},
    {teacherNumber:"ENS240002",firstName:"Aïssata",lastName:"Mahamadou",email:"aissata.mahamadou@uam.test",passwordHash:hashPassword(process.env.DEMO_TEACHER_PASSWORD || process.env.DEMO_PASSWORD),roleCode:"ENSEIGNANT",gradeCode:null,accountStatus:"ACTIF",profileDonnees:"UNIVERSITE_LMD"},
    {teacherNumber:"ENS240003",firstName:"Oumarou",lastName:"Seyni",email:"oumarou.seyni@uam.test",passwordHash:hashPassword(process.env.DEMO_TEACHER_PASSWORD || process.env.DEMO_PASSWORD),roleCode:"ENSEIGNANT",gradeCode:null,accountStatus:"ACTIF",profileDonnees:"UNIVERSITE_LMD"},
    {teacherNumber:"ENS240004",firstName:"Halima",lastName:"Ousmane",email:"halima.ousmane@uam.test",passwordHash:hashPassword(process.env.DEMO_TEACHER_PASSWORD || process.env.DEMO_PASSWORD),roleCode:"ENSEIGNANT",gradeCode:"MAITRE_CONFERENCES",accountStatus:"ACTIF",profileDonnees:"UNIVERSITE_LMD",departement:"MATH"},
    {teacherNumber:"ENS240005",firstName:"Souley",lastName:"Issaka",email:"souley.issaka@uam.test",passwordHash:hashPassword(process.env.DEMO_TEACHER_PASSWORD || process.env.DEMO_PASSWORD),roleCode:"ENSEIGNANT",gradeCode:"MAITRE_ASSISTANT",accountStatus:"ACTIF",profileDonnees:"UNIVERSITE_LMD",departement:"MATH"}
  ]});
  const teacher1=await db.teacher.findUnique({where:{teacherNumber:"ENS240001"}});
  const teacher2=await db.teacher.findUnique({where:{teacherNumber:"ENS240002"}});
  const teacher3=await db.teacher.findUnique({where:{teacherNumber:"ENS240003"}});
  const teacher4=await db.teacher.findUnique({where:{teacherNumber:"ENS240004"}});
  const teacher5=await db.teacher.findUnique({where:{teacherNumber:"ENS240005"}});
  const nomEns=(t)=>`${t.firstName} ${t.lastName}`;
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
      email:demo.studentNumber==="ETU2400001"?"aminata.diop@uam.edu.ne":`${demo.studentNumber.toLowerCase()}@uam.test`, passwordHash:hashPassword(process.env.DEMO_PASSWORD),
      program:"FAST — Licence 2 MPI", level:"Licence 2", group:"Groupe MPI-2",
      enrollmentStatus:"INSCRIT", startYear:"2024", profilDonnees:"UNIVERSITE_LMD",
    }});
    if(!stu) stu=cree;
  }
  const stu2=await db.student.create({data:{
    studentNumber:"ETU2400009", firstName:"Ibrahim", lastName:"Issoufou",
    email:"ibrahim.issoufou@uam.test", passwordHash:hashPassword(process.env.DEMO_PASSWORD),
    program:"FAST — Licence 2 MPI", level:"Licence 2", group:"Groupe MPI-2B",
    enrollmentStatus:"INSCRIT", startYear:"2024", profilDonnees:"UNIVERSITE_LMD",
  }});
  // -------------------------------------------------------------------------
  // Espace encadrement & messagerie de démonstration (enseignant Moussa Garba)
  // -------------------------------------------------------------------------
  const NOW=new Date();
  // Horodatage de démo : jamais dans le futur. Si le seed tourne avant la fin du
  // créneau « du jour » (09:00–09:45), le bloc est replacé juste avant NOW en
  // conservant l'ordre des messages et les libellés « Aujourd'hui ».
  const FIN_BLOC_JOUR=9*60+45;
  const ilYa=(jours,h,m)=>{let d=new Date(NOW.getFullYear(),NOW.getMonth(),NOW.getDate()-jours,h,m,0,0);if(jours===0&&d>NOW){d=new Date(NOW.getTime()-(2+(FIN_BLOC_JOUR-(h*60+m)))*60000);}return d;};
  const jourSuivant=(base,jours)=>{const d=new Date(base.getFullYear(),base.getMonth(),base.getDate()+jours,12,0,0);return d;};
  const isoJour=(d)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  // Co-encadrement : le directeur et les co-encadrants sont des comptes enseignants
  // normaux. Le rôle est porté par la relation (Encadrement.teacherId / EncadrementMembre).
  // Double rôle : Halima Ousmane est directrice de Rabiou et co-encadrante de Fatouma et Hassane.
  const encadresDemo=[
    {studentNumber:"ETU2200031",firstName:"Fatouma",lastName:"Boubacar",niveau:"doctorat",annee:"D2",niveauLong:"Doctorat 2",sujet:"Modélisation des écoulements en milieu poreux",statut:"rapport_a_relire",directeur:teacher1,co:[teacher4,teacher5]},
    {studentNumber:"ETU2200032",firstName:"Ibrahim",lastName:"Moussa",niveau:"master",annee:"M2",niveauLong:"Master 2",sujet:"Méthodes spectrales pour les EDP",statut:"en_cours",directeur:teacher1,co:[teacher2]},
    {studentNumber:"ETU2200033",firstName:"Aïcha",lastName:"Saley",niveau:"licence",annee:"L3",niveauLong:"Licence 3",sujet:"EDO numériques",statut:"sujet_a_valider",directeur:teacher1,co:[teacher3]},
    {studentNumber:"ETU2200034",firstName:"Rabiou",lastName:"Mamane",niveau:"doctorat",annee:"D3",niveauLong:"Doctorat 3",sujet:"Optimisation stochastique des réseaux",statut:"soutenance_prevue",directeur:teacher4,co:[teacher5]},
    {studentNumber:"ETU2200035",firstName:"Hassane",lastName:"Idrissa",niveau:"doctorat",annee:"D1",niveauLong:"Doctorat 1",sujet:"Apprentissage automatique pour la prévision climatique au Sahel",statut:"en_cours",directeur:teacher1,co:[teacher4,teacher5]},
  ];
  const encadres={};
  for(const e of encadresDemo){
    const etu=await db.student.create({data:{
      studentNumber:e.studentNumber,firstName:e.firstName,lastName:e.lastName,
      email:`${e.studentNumber.toLowerCase()}@uam.test`,passwordHash:hashPassword(process.env.DEMO_PASSWORD),
      program:"FAST — Mathématiques",level:e.niveauLong,group:"Encadrement",
      enrollmentStatus:"INSCRIT",startYear:"2024",profilDonnees:"UNIVERSITE_LMD",
    }});
    const coJson=e.co.map(t=>({id:t.id,nom:nomEns(t)}));
    const enc=await db.encadrement.create({data:{teacherId:e.directeur.id,studentId:etu.id,niveau:e.niveau,annee:e.annee,sujet:e.sujet,statut:e.statut,coEncadrants:JSON.stringify(coJson)}});
    if(e.co.length) await db.encadrementMembre.createMany({data:e.co.map(t=>({encadrementId:enc.id,teacherId:t.id,role:"co_encadrant"}))});
    encadres[e.studentNumber]={etu,enc};
  }
  const {etu: etuFatouma, enc: encFatouma}=encadres.ETU2200031;
  const {etu: etuIbrahim, enc: encIbrahim}=encadres.ETU2200032;
  const {etu: etuAicha, enc: encAicha}=encadres.ETU2200033;
  const {etu: etuRabiou, enc: encRabiou}=encadres.ETU2200034;
  const {etu: etuHassane, enc: encHassane}=encadres.ETU2200035;
  const dateRef=NOW;
  const j=(jours)=>isoJour(jourSuivant(dateRef,jours));
  await db.encadrementJalon.createMany({data:[
    {encadrementId:encFatouma.id,intitule:"Rapport annuel",echeance:new Date(`${j(27)}T10:00:00Z`),libelleDate:"15 janv.",ordre:1},
    {encadrementId:encFatouma.id,intitule:"Comité de suivi",echeance:null,libelleDate:"Mars",ordre:2},
    {encadrementId:encFatouma.id,intitule:"Pré-soutenance",echeance:new Date("2027-04-20T10:00:00Z"),libelleDate:"20 avr.",ordre:3},
    {encadrementId:encFatouma.id,intitule:"Soutenance",echeance:new Date("2027-06-30T10:00:00Z"),libelleDate:"30 juin",ordre:4},
    {encadrementId:encIbrahim.id,intitule:"Rapport intermédiaire",echeance:new Date(`${j(53)}T10:00:00Z`),libelleDate:"10 févr.",ordre:1},
    {encadrementId:encIbrahim.id,intitule:"Dépôt et soutenance",echeance:new Date("2027-06-15T10:00:00Z"),libelleDate:"15 juin",ordre:2},
    {encadrementId:encAicha.id,intitule:"Proposition de sujet",echeance:new Date(`${j(22)}T10:00:00Z`),libelleDate:"10 janv.",ordre:1},
    {encadrementId:encAicha.id,intitule:"Dépôt et soutenance",echeance:new Date("2027-05-30T10:00:00Z"),libelleDate:"30 mai",ordre:2},
    {encadrementId:encRabiou.id,intitule:"Dépôt du manuscrit",echeance:new Date(`${j(9)}T10:00:00Z`),libelleDate:"28 déc.",ordre:1},
    {encadrementId:encRabiou.id,intitule:"Soutenance",echeance:new Date(`${j(32)}T10:00:00Z`),libelleDate:"20 janv.",ordre:2},
    {encadrementId:encHassane.id,intitule:"Comité de suivi",echeance:null,libelleDate:"Mars",ordre:1},
    {encadrementId:encHassane.id,intitule:"Rapport annuel",echeance:new Date(`${j(27)}T10:00:00Z`),libelleDate:"15 janv.",ordre:2},
  ]});
  // Réunions : une en attente pour Fatouma (maquette), une confirmée pour Ibrahim (visible dans l'emploi du temps).
  await db.reunionEncadrement.createMany({data:[
    {encadrementId:encFatouma.id,teacherId:teacher1.id,date:j(3),debut:"10:00",fin:"11:00",lieuType:"salle",lieuLibelle:"Salle de réunion du laboratoire",ordreDuJour:"Relecture du chapitre 2 et plan du chapitre 3.",statut:"proposee",participants:JSON.stringify([teacher4.id,teacher5.id])},
    {encadrementId:encIbrahim.id,teacherId:teacher1.id,date:j(-3),debut:"10:30",fin:"12:30",lieuType:"salle",lieuLibelle:"Salle de réunion du laboratoire",ordreDuJour:"Plan du chapitre 1 et bibliographie.",statut:"confirmee",participants:JSON.stringify([teacher2.id]),reponses:JSON.stringify({[teacher2.id]:"confirmee"})},
    {encadrementId:encRabiou.id,teacherId:teacher4.id,date:j(4),debut:"14:00",fin:"15:00",lieuType:"visio",lieuLibelle:"Visioconférence",ordreDuJour:"Préparation de la soutenance.",statut:"proposee",participants:JSON.stringify([teacher5.id])},
    {encadrementId:encHassane.id,teacherId:teacher1.id,date:j(2),debut:"11:00",fin:"12:00",lieuType:"salle",lieuLibelle:"Salle de réunion du laboratoire",ordreDuJour:"Comité de suivi : méthodologie de prévision climatique.",statut:"proposee",participants:JSON.stringify([teacher4.id,teacher5.id])},
    {encadrementId:encAicha.id,teacherId:teacher1.id,date:j(5),debut:"09:00",fin:"10:00",lieuType:"salle",lieuLibelle:"Salle de réunion du laboratoire",ordreDuJour:"Validation du sujet et plan de travail.",statut:"proposee",participants:JSON.stringify([teacher3.id])},
  ]});
  // Pièce jointe de démonstration (Chapitre2_v3.pdf · v3).
  const fichierDemo=await db.fichierMessage.create({data:{nom:"Chapitre2_v3.pdf",type:"PDF",taille:1843200,version:"v3",content:Buffer.from("%PDF-1.4\n% D\u00e9monstration U-Connect\n"),uploadedPar:`etudiant:${etuFatouma.id}`}});
  const pieceDemo=JSON.stringify([{id:fichierDemo.id,nom:fichierDemo.nom,type:fichierDemo.type,taille:fichierDemo.taille,version:fichierDemo.version}]);
  // Conversations de démonstration.
  const convFatouma=await db.conversation.create({data:{type:"encadre",teacherId:teacher1.id,studentId:etuFatouma.id,encadrementId:encFatouma.id,teacherLastReadAt:ilYa(0,9,0),studentLastReadAt:ilYa(0,9,45),lastMessageAt:ilYa(0,9,44)}});
  await db.message.createMany({data:[
    {conversationId:convFatouma.id,auteurRole:"encadre",auteurId:etuFatouma.id,texte:"Bonjour Professeur, j'ai déposé la version 3 du chapitre 2.",piecesJointes:pieceDemo,statut:"envoye",creeLe:ilYa(0,9,12)},
    {conversationId:convFatouma.id,auteurRole:"enseignant",auteurId:teacher1.id,texte:"Merci. Je le relis avant notre réunion de mardi.",piecesJointes:"[]",statut:"lu",creeLe:ilYa(0,9,40)},
    {conversationId:convFatouma.id,auteurRole:"encadre",auteurId:etuFatouma.id,texte:"Parfait. J'ai ajouté les résultats numériques en annexe.",piecesJointes:"[]",statut:"envoye",creeLe:ilYa(0,9,44)},
  ]});
  const convRabiou=await db.conversation.create({data:{type:"encadre",teacherId:teacher4.id,studentId:etuRabiou.id,encadrementId:encRabiou.id,teacherLastReadAt:ilYa(2,8,0),studentLastReadAt:ilYa(1,17,31),lastMessageAt:ilYa(1,17,30)}});
  await db.message.createMany({data:[
    {conversationId:convRabiou.id,auteurRole:"enseignant",auteurId:teacher4.id,texte:"Merci d'avoir envoyé le manuscrit. Je vous fais un retour avant la soutenance.",piecesJointes:"[]",statut:"lu",creeLe:ilYa(2,8,10)},
    {conversationId:convRabiou.id,auteurRole:"encadre",auteurId:etuRabiou.id,texte:"Version finale envoyée.",piecesJointes:"[]",statut:"envoye",creeLe:ilYa(1,17,30)},
  ]});
  const convAdmin=await db.conversation.create({data:{type:"administration",teacherId:teacher1.id,adminLabel:"Administration · Département",teacherLastReadAt:ilYa(1,12,0),lastMessageAt:ilYa(1,11,10)}});
  await db.message.createMany({data:[
    {conversationId:convAdmin.id,auteurRole:"administration",auteurId:null,texte:"Validation du comité de suivi",piecesJointes:"[]",statut:"lu",creeLe:ilYa(1,11,10)},
  ]});
  const convIbrahim=await db.conversation.create({data:{type:"encadre",teacherId:teacher1.id,studentId:etuIbrahim.id,encadrementId:encIbrahim.id,teacherLastReadAt:ilYa(5,15,0),studentLastReadAt:ilYa(5,16,0),lastMessageAt:ilYa(5,14,20)}});
  await db.message.createMany({data:[
    {conversationId:convIbrahim.id,auteurRole:"encadre",auteurId:etuIbrahim.id,texte:"Voici le plan du chapitre 1.",piecesJointes:"[]",statut:"lu",creeLe:ilYa(5,14,20)},
    {conversationId:convIbrahim.id,auteurRole:"enseignant",auteurId:teacher1.id,texte:"Bien reçu. Nous en parlons mercredi.",piecesJointes:"[]",statut:"lu",creeLe:ilYa(5,15,0)},
  ]});
  const convAicha=await db.conversation.create({data:{type:"encadre",teacherId:teacher1.id,studentId:etuAicha.id,encadrementId:encAicha.id,teacherLastReadAt:ilYa(4,11,0),studentLastReadAt:ilYa(4,10,20),lastMessageAt:ilYa(4,10,15)}});
  await db.message.createMany({data:[
    {conversationId:convAicha.id,auteurRole:"enseignant",auteurId:teacher1.id,texte:"Votre proposition de sujet est à valider avant les vacances.",piecesJointes:"[]",statut:"lu",creeLe:ilYa(4,9,50)},
    {conversationId:convAicha.id,auteurRole:"encadre",auteurId:etuAicha.id,texte:"Merci Professeur.",piecesJointes:"[]",statut:"lu",creeLe:ilYa(4,10,15)},
  ]});
  // Doctorant de vérification (ETU2200035 · Hassane Idrissa) : fil dédié dans la Réception du titulaire.
  const convHassane=await db.conversation.create({data:{type:"encadre",teacherId:teacher1.id,studentId:etuHassane.id,encadrementId:encHassane.id,objet:"Préparation du comité de suivi",teacherFolder:"reception",studentFolder:"reception",teacherLastReadAt:ilYa(1,10,0),studentLastReadAt:ilYa(0,8,0),lastMessageAt:ilYa(0,8,15)}});
  await db.message.createMany({data:[
    {conversationId:convHassane.id,auteurRole:"enseignant",auteurId:teacher1.id,objet:"Préparation du comité de suivi",texte:"Bonjour Hassane, merci de préparer le résumé de vos travaux pour le comité de suivi.",corpsHtml:"<p>Bonjour Hassane,</p><p>Merci de préparer le résumé de vos travaux pour le comité de suivi.</p>",destinataires:JSON.stringify([{id:etuHassane.id,nom:"Hassane Idrissa",initiales:"HI",role:"encadre"}]),piecesJointes:"[]",statut:"lu",creeLe:ilYa(1,10,5)},
    {conversationId:convHassane.id,auteurRole:"encadre",auteurId:etuHassane.id,objet:"Re : Préparation du comité de suivi",texte:"Bonjour Professeur, le résumé est prêt. Je vous le transmets avant la réunion.",corpsHtml:"<p>Bonjour Professeur,</p><p>Le résumé est prêt. Je vous le transmets avant la réunion.</p>",destinataires:JSON.stringify([{id:teacher1.id,nom:"Moussa Garba",initiales:"MG",role:"enseignant"}]),piecesJointes:"[]",statut:"envoye",creeLe:ilYa(0,8,15)},
  ]});
  // Documents de l'encadré Fatouma (dossiers, versions, statuts de relecture).
  const dossiersDemo=await Promise.all(["Bibliographie","Chapitres","Données","Articles","Comptes rendus"].map((nom)=>db.encadrementDossier.create({data:{encadrementId:encFatouma.id,nom,createdById:teacher1.id}})));
  const dossierParNom=Object.fromEntries(dossiersDemo.map((d)=>[d.nom,d.id]));
  const ajouterDoc=async(dossier,nom,type,statut,versions,commentaires=[])=>{
    const doc=await db.encadrementDocument.create({data:{dossierId:dossierParNom[dossier],nom,type,statut,currentVersion:versions.length,createdById:teacher1.id,noteVersion:versions[versions.length-1].note||null}});
    for(let i=0;i<versions.length;i++){
      const v=versions[i];
      await db.encadrementDocumentVersion.create({data:{documentId:doc.id,numero:i+1,nomFichier:v.fichier||`${nom.replace(/[^A-Za-z0-9]+/g,"_")}_v${i+1}.${type.toLowerCase()}`,type,taille:120000+i*40000,noteVersion:v.note||null,content:Buffer.from(`Démo U-Connect — ${nom} v${i+1}\n`),deposePar:v.par||"enseignant",deposeParId:v.par==="encadre"?etuFatouma.id:teacher1.id,createdAt:ilYa(20-i,10,0)}});
    }
    for(const c of commentaires){
      await db.encadrementDocumentCommentaire.create({data:{documentId:doc.id,auteur:c.auteur||"Moussa Garba",auteurRole:c.role||"enseignant",texte:c.texte,createdAt:ilYa(3,16,0)}});
    }
    return doc;
  };
  await ajouterDoc("Bibliographie","Revue de littérature — écoulements poreux","PDF","valide",[{note:"Première version"},{note:"Bibliographie complétée"}]);
  await ajouterDoc("Chapitres","Chapitre 1 — Cadre théorique","PDF","valide",[{note:"Première version"},{note:"Corrections mineures"}]);
  await ajouterDoc("Chapitres","Chapitre 2 — Modélisation","PDF","a_relire",[{note:"Première version"},{note:"Ajout des équations"},{fichier:"Chapitre2_v3.pdf",note:"Ajout des résultats numériques en annexe"}],[{auteur:"Moussa Garba",role:"enseignant",texte:"Développez la partie 2.4 sur les conditions aux limites."}]);
  await ajouterDoc("Chapitres","Plan du chapitre 3","DOCX","commente",[{note:"Proposition de plan"}],[{auteur:"Moussa Garba",role:"enseignant",texte:"Ajoutez une section sur la validation expérimentale."}]);
  await ajouterDoc("Données","Résultats numériques — annexe","XLSX","commente",[{note:"Jeu de données v1"}],[{auteur:"Moussa Garba",role:"enseignant",texte:"Vérifiez les unités du tableau 2."}]);
  await ajouterDoc("Articles","Article — Méthodes spectrales","PDF","a_relire",[{par:"encadre",note:"Soumission prévue en janvier"}]);
  await ajouterDoc("Comptes rendus","CR réunion du 12 novembre","PDF","valide",[{par:"encadre",note:"Compte rendu validé"}]);
  // Documents de démonstration pour les autres encadrements (un dossier, un document, une version).
  for(const [num, entree] of Object.entries(encadres)){
    if(entree.enc.studentId===encFatouma.studentId) continue;
    const nomDossier=entree.enc.id===encRabiou.id?"Annexes":"Chapitres";
    const dossier=await db.encadrementDossier.create({data:{encadrementId:entree.enc.id,nom:nomDossier,createdById:entree.enc.teacherId}});
    const doc=await db.encadrementDocument.create({data:{dossierId:dossier.id,nom:"Manuscrit — version de travail",type:"PDF",statut:"a_relire",noteVersion:"Première version",currentVersion:1,createdById:entree.enc.teacherId}});
    await db.encadrementDocumentVersion.create({data:{documentId:doc.id,numero:1,nomFichier:"Manuscrit_v1.pdf",type:"PDF",taille:150000,noteVersion:"Première version",content:Buffer.from(`Démo U-Connect — ${num} v1\n`),deposePar:"enseignant",deposeParId:entree.enc.teacherId,createdAt:ilYa(10,10,0)}});
  }
  // Notifications de l'enseignant : 3 non lues sur 5.
  await db.teacherNotification.createMany({data:[
    {teacherId:teacher1.id,type:"MESSAGE",title:"Nouveau message de Fatouma Boubacar",body:"Parfait. J'ai ajouté les résultats numériques en annexe.",link:`/enseignant/messages/fil/${convFatouma.id}`,dedupeKey:"uam-demo:teacher:msg:fatouma",createdAt:ilYa(0,9,44)},
    {teacherId:teacher1.id,type:"DOCUMENT",title:"Document déposé — Chapitre 2 — Modélisation",body:"Fatouma Boubacar a déposé la version v3 de « Chapitre 2 — Modélisation » : ajout des résultats numériques en annexe.",link:`/enseignant/encadres/${encFatouma.id}/documents`,dedupeKey:"uam-demo:teacher:doc:chapitre2-v3",createdAt:ilYa(0,9,12)},
    {teacherId:teacher1.id,type:"JALON",title:"Jalon proche : Rapport annuel",body:"Le jalon « Rapport annuel » de Fatouma Boubacar arrive à échéance le 15 janvier.",link:`/enseignant/encadres/${encFatouma.id}`,dedupeKey:"uam-demo:teacher:jalon:rapport-annuel",createdAt:ilYa(1,8,0)},
    {teacherId:teacher1.id,type:"REUNION",title:"Réunion confirmée — Ibrahim Moussa",body:"Réunion du mercredi 16 décembre de 10:30 à 12:30 · Salle de réunion du laboratoire.",link:`/enseignant/encadres/${encIbrahim.id}`,readAt:ilYa(3,9,0),dedupeKey:"uam-demo:teacher:reunion:ibrahim",createdAt:ilYa(3,8,45)},
    {teacherId:teacher4.id,type:"MESSAGE",title:"Nouveau message de Rabiou Mamane",body:"Version finale envoyée.",link:`/enseignant/messages/fil/${convRabiou.id}`,readAt:ilYa(2,8,0),dedupeKey:"uam-demo:teacher:msg:rabiou",createdAt:ilYa(1,17,30)},
  ]});
  await db.teacher.update({where:{id:teacher1.id},data:{unreadNotifs:3}});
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
    version:"2026-12-01T08:00:00Z", fuseau:"Africa/Niamey",
    etablissement:"UAM", faculte:"FAST", departement:null, periode:null,
    valideDu:"2026-09-28", valideAu:"2027-02-06", jours:"[1,2,3,4,5,6]",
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
  // Emploi du temps enseignant : semaine 12 du semestre (semaine 51, 14–20 déc. 2026).
  // Ces séances appartiennent au seul enseignant Moussa Garba (teacherId).
  // Chaque séance référence un créneau par son identifiant (creneauId), jamais par une heure.
  const edtSlots=await Promise.all([
    db.scheduleSlot.create({data:{courseId:edtMat.id,teacherId:teacher1.id,week:12,day:1,start:"08:00",end:"10:00",creneauId:"cr1",kind:"CM",room:"Amphi A",publicLabel:"Tous les étudiants",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR}}),
    // Mardi 15 : changement de salle décidé par l'administration (créneau 2).
    db.scheduleSlot.create({data:{courseId:edtPhy.id,teacherId:teacher1.id,week:12,day:2,start:"10:30",end:"12:30",creneauId:"cr2",kind:"TD",room:"Amphi B",publicLabel:"Groupe B",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR,modified:true,oldRoom:"Salle 12",changeOrigin:"ADMINISTRATION"}}),
    db.scheduleSlot.create({data:{courseId:edtInf.id,teacherId:teacher1.id,week:12,day:3,start:"14:00",end:"16:00",creneauId:"cr3",kind:"TP",room:"Labo info 2",publicLabel:"Groupe 1",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR}}),
    db.scheduleSlot.create({data:{courseId:edtMat.id,teacherId:teacher1.id,week:12,day:4,start:"08:00",end:"10:00",creneauId:"cr1",kind:"CM",room:"Amphi A",publicLabel:"Tous les étudiants",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR}}),
    db.scheduleSlot.create({data:{courseId:edtInf.id,teacherId:teacher1.id,week:12,day:4,start:"14:00",end:"16:00",creneauId:"cr3",kind:"TP",room:"Labo info 2",publicLabel:"Groupe 1",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR}}),
    // Vendredi 18 : séance annulée à la demande de l'enseignant, à rattraper (créneau 2).
    db.scheduleSlot.create({data:{courseId:edtPhy.id,teacherId:teacher1.id,week:12,day:5,start:"10:30",end:"12:30",creneauId:"cr2",kind:"TD",room:"Salle 12",publicLabel:"Groupe A",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR,cancelled:true,changeOrigin:"ENSEIGNANT",makeupInfo:"Séance à rattraper"}}),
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
  // Emploi du temps de démonstration : semaine 12 (14–19 déc. 2026), groupe MPI-2.
  await db.scheduleSlot.createMany({data:[
    {courseId:mat1.id,week:12,day:1,start:"16:30",end:"18:30",creneauId:"cr4",kind:"CM",room:"Amphi 1",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:mat1.id,week:12,day:1,start:"10:30",end:"12:30",creneauId:"cr2",kind:"TD",room:"B 204",teacher:"Mme Aïssata Mahamadou",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:chm.id,week:12,day:2,start:"08:00",end:"10:00",creneauId:"cr1",kind:"CM",room:"Amphi 1",teacher:"M. Oumarou Seyni",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:mat2.id,week:12,day:3,start:"08:00",end:"10:00",creneauId:"cr1",kind:"TD",room:"B 204",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:inf.id,week:12,day:3,start:"10:30",end:"12:30",creneauId:"cr2",kind:"TP",room:"Salle info 2",teacher:"Mme Aïssata Mahamadou",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:phy.id,week:12,day:4,start:"16:30",end:"18:30",creneauId:"cr4",kind:"CM",room:"Amphi 2",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:mat4.id,week:12,day:4,start:"10:30",end:"12:30",creneauId:"cr2",kind:"TD",room:"A 203",teacher:"Mme Aïssata Mahamadou",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:geo.id,week:12,day:5,start:"08:00",end:"10:00",creneauId:"cr1",kind:"CM",room:"A 110",teacher:"M. Oumarou Seyni",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:mat3.id,week:12,day:5,start:"14:00",end:"16:00",creneauId:"cr3",kind:"TP",room:"Salle info 1",teacher:"Mme Aïssata Mahamadou",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:mat1.id,week:11,day:1,start:"08:00",end:"10:00",creneauId:"cr1",kind:"CM",room:"Amphi 1",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:mat2.id,week:11,day:3,start:"08:00",end:"10:00",creneauId:"cr1",kind:"TD",room:"B 204",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR},
    {courseId:phy.id,week:13,day:4,start:"08:00",end:"10:00",creneauId:"cr1",kind:"CM",room:"Amphi 2",teacher:"M. Moussa Garba",group:"Groupe MPI-2",semester:"S3",year:YEAR},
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
  console.log("Seed UAM OK:", stu.studentNumber);
  return stu;
}
