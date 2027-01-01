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
export async function seedUAMComptes(db){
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
  return { YEAR, pub, stu, teacher1, teacher2, teacher3, etuFatouma, etuHassane, etuRabiou };
}
