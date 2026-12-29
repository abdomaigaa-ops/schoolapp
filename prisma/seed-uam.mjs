/**
 * Jeu de dÃ©monstration UNIVERSITE_LMD (UAM/FAST) â€” SÃ‰PARÃ‰ du jeu Ã©cole.
 * Ne jamais l'insÃ©rer dans la base Ã©cole : ce script ne tourne que si
 * PROFIL_ETABLISSEMENT=UNIVERSITE_LMD (voir seed.mjs). Il purge ses propres
 * lignes (profilDonnees=UNIVERSITE_LMD) puis crÃ©e son Ã©tudiant et ses modules.
 * Ã‰tudiant : Licence 2 MPI, semestre 3. Modules UE avec ECUE, un DEF explicite
 * et une ligne en attente NORMAL (jamais DEF dÃ©duit).
 */
import { randomBytes, scryptSync } from "node:crypto";
function hashPassword(p){const salt=randomBytes(16).toString("hex");return `${salt}:${scryptSync(p,salt,64).toString("hex")}`;}
export async function seedUAM(db){
  if(process.env.NODE_ENV==="production") throw new Error("Seed de dÃ©monstration interdit en production (NODE_ENV=production).");
  const YEAR="2026/2027";
  const pub=new Date("2026-12-05T10:00:00Z");
  // Purge ciblÃ©e prÃ©cÃ©dente UAM uniquement.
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
  // Cours de dÃ©mo dÃ©jÃ  prÃ©sents : on les purge avant recrÃ©ation (idempotent).
  const codesDemo=["MAT3011","MAT3012","MAT3013","MAT3014","CHM3011","PHY3011","INF302","ANG301","STA3011","MAT1011","MAT1012","MAT2011","MAT2012","MAT-301-1","INF-303-1","PHY-302-1"];
  // Espace doctorant / systÃ¨me central local : purge des tables dÃ©diÃ©es.
  await db.auditNote.deleteMany();
  await db.noteEvaluation.deleteMany();
  await db.evaluationCentrale.deleteMany();
  await db.presenceSurveillance.deleteMany();
  await db.incidentSurveillance.deleteMany();
  await db.affectationCentrale.deleteMany();
  await db.surveillanceCentrale.deleteMany();
  // Espace encadrement & messagerie : purge explicite avant Ã©tudiants/enseignants.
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
  await db.supportItem.deleteMany(); // support de cours de dÃ©monstration (mÃªme arborescence)
  await db.scheduleChangeRequest.deleteMany(); // demandes de changement de dÃ©monstration
  await db.sessionAttendance.deleteMany(); // appels de dÃ©monstration
  await db.scheduleSlot.deleteMany(); // emploi du temps de dÃ©monstration
  await db.horaireGrille.deleteMany(); // grilles horaires centralisÃ©es de dÃ©monstration
  await db.classementValide.deleteMany();
  await db.filiere.deleteMany();
  await db.campagne.deleteMany();
  await db.announcement.deleteMany({where:{program:"FAST â€” Licence 2 MPI"}});
  await db.grade.deleteMany({where:{course:{code:{in:codesDemo}}}}).catch(()=>{});
  await db.course.deleteMany({where:{code:{in:codesDemo}}}).catch(()=>{});
  // Comptes enseignants fictifs dÃ©diÃ©s aux tests navigateur de l'espace enseignant.
  // Ils sont purgÃ©s/recrÃ©Ã©s uniquement dans le jeu UNIVERSITE_LMD de dÃ©monstration.
  const oldTeachers=await db.teacher.findMany({where:{profileDonnees:"UNIVERSITE_LMD"},select:{id:true}});
  const oldTeacherIds=oldTeachers.map(x=>x.id);
  if(oldTeacherIds.length){
    await db.teacherSession.deleteMany({where:{teacherId:{in:oldTeacherIds}}});
    await db.teacher.deleteMany({where:{id:{in:oldTeacherIds}}});
  }
  await db.teacher.createMany({data:[
    {teacherNumber:"ENS240001",firstName:"Moussa",lastName:"Garba",email:"moussa.garba@uam.test",passwordHash:hashPassword(process.env.DEMO_TEACHER_PASSWORD || process.env.DEMO_PASSWORD),roleCode:"ENSEIGNANT",gradeCode:"PROFESSEUR_TITULAIRE",accountStatus:"ACTIF",profileDonnees:"UNIVERSITE_LMD",etablissement:"UAM",faculte:"FAST",departement:"MATH",periode:"2026-S3"},
    {teacherNumber:"ENS240002",firstName:"AÃ¯ssata",lastName:"Mahamadou",email:"aissata.mahamadou@uam.test",passwordHash:hashPassword(process.env.DEMO_TEACHER_PASSWORD || process.env.DEMO_PASSWORD),roleCode:"ENSEIGNANT",gradeCode:null,accountStatus:"ACTIF",profileDonnees:"UNIVERSITE_LMD"},
    {teacherNumber:"ENS240003",firstName:"Oumarou",lastName:"Seyni",email:"oumarou.seyni@uam.test",passwordHash:hashPassword(process.env.DEMO_TEACHER_PASSWORD || process.env.DEMO_PASSWORD),roleCode:"ENSEIGNANT",gradeCode:null,accountStatus:"ACTIF",profileDonnees:"UNIVERSITE_LMD"},
    {teacherNumber:"ENS240004",firstName:"Halima",lastName:"Ousmane",email:"halima.ousmane@uam.test",passwordHash:hashPassword(process.env.DEMO_TEACHER_PASSWORD || process.env.DEMO_PASSWORD),roleCode:"ENSEIGNANT",gradeCode:"MAIWRE_CONFERENCES",accountStatus:"ACTIF",profileDonnees:"UNIVERSITE_LMD",departement:"MATH"},
    {teacherNumber:"ENS240005",firstName:"Souley",lastName:"Issaka",email:"souley.issaka@uam.test",passwordhash:hashPassword(process.env.DEMO_TEACHER_PASSWORD || process.env.DEMO_PASSWORD),roleCode:"ENSEIGNANT",gradeCode:"MAITVE_ASSIMANT",accountStatus:"ACTIF",profileDonnees:"school",departement:"MATH"},
   ]});
  const teachers=await db.teacher.findMany({where:{profileDonnees:"UNIVERSITE_LMD"}});
  const teacher1=teachers.find(t=>t.teacherNumber==="ENS240001");
  const teacher2=teachers.find(t=>t.teacherNumber==="ENS240002");
  const teacher3=teachers.find(t=>t.teacherNumber==="ENS240003");
  const teacher4=teachers.find(t=>t.teacherNumber==="ENS240004");
  const teacher5=teachers.find(t=>t.teacherNumber==="ENS240005");
  // Liste des Ã©tudiants de dÃ©mo dÃ©jÃ  prÃ©sents dans la second partie du script.
  // (le script suite avec les cours de dÃ©mo)
  // Cours de dÃ©mo dÃ©jÃ  prÃ©sents.
  const mat1=await db.course.create({data:{code:"MAT30111",title:"AlgÃ¨bre linÃ©aire",credits:6,coefficient:2,"semester:"2026-S3",school:{connect:{id:1.}}});
  const mat2=await db.course.create({data:{code:"MAVÌÌLˆ‹]Nˆ[˜[\ÙH°êY[H‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ŽˆŒŒ‹TÌÊ__JNÂˆÛÛœÝX]ÏX]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆ“PUÌLÈ‹]Nˆ”›Ø˜Xš[]0ê\È‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ˆŽˆŒŒ‹TÌÊ__JNÂˆÛÛœÝX]X]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆ“PUÌM‹]Nˆ‘ðê[Ûpê]šYH‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ŽˆŒŒ‹TÌÊ__JNÂˆÛÛœÝÚ[LOX]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆÒLÌLH‹]NˆÚ[ZYHÜ™Ø[š\]YH‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ŽˆŒŒ‹TÌÊ__JNÂˆÛÛœÝLOX]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆ”LÌLH‹]Nˆ”\Ú\]YH]X[\]YH‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ŽˆŒŒ‹TÌÈ‹ØÚÛÛžØÛÛ›™XÝžÚYŒKŸ__JNÂˆÛÛœÝ[™ŒOX]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆ’S‘ŒÌˆ‹]Nˆ”›ÙÜ˜[[X][Ûˆ]ÝXÝ\™\ÈHÛ›°êY\È‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ŽˆŒŒ‹TÌÈ‹ØÚÛÛžØÛÛ›™XÝžÚYŒKŸ__JNÂˆÛÛœÝ[™ÌOX]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆS‘ÌÌH‹]Nˆ[™ÛZ\È‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ˆŽˆŒŒ‹TÌÊ__JNÂˆÛÛœÝÝLOX]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆ”ÕLÌH‹]Nˆ”Ý]\Ý\]Y\È‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ŽˆŒŒ‹TÌÊ__JNÂˆËÈÛÝ\œÈH0ê[[È0êZ°è°ê\Ù[È[œÈHÙXÛÛ™H\YHHØÜ™\‚ˆÛÛœÝX]LOX]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆ“PUŒLLH‹]Nˆ“X]0ê[X]\]Y\È
JH‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ŽˆŒŒ‹TÌÌˆŸ_JNÂˆÛÛœÝX]ŒOX]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆ“PUŒLH‹]Nˆ[˜[\ÙH
ŠH‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ŽˆŒŒ‹TÌÌˆŸ_JNÂˆÛÛœÝX]ŒX]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆ“PUŒLLˆ‹]Nˆ[ðêœ™H
ŠH‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ŽˆŒŒ‹TÌÌˆŸ_JNÂˆÛÛœÝYX]X]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆ“PULÌKLH‹]Nˆ“X]:[X]\]Y\È]Ý]\Ý\]Y\È‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ˆŽˆŒŒ‹TÌÈŸ_JNÂˆÛÛœÝY[™X]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆ’S‘‹LÌËLH‹]Nˆ”›ÙÜ˜[[X][Ûˆ]ÝXÝ\™\ÈHÛ™ðêY\È‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ˆŽˆŒŒ‹TÌÈŸ_JNÂˆÛÛœÝYOX]ØZ]‹˜ÛÝ\œÙK˜Ü™X]JÙ]NžØÛÙNˆ”KLÌ‹LH‹]Nˆ”\Ú\]YH
ÌŠH‹Ü™Y]Î‹ÛÙY™šXÚY[Œ‹œÙ[Y\Ý\ŽˆŒŒ‹TÌÈ‹ØÚÛÛžØÛÛ›™XÝžÚYŒKŸ__JNÂˆÛÛœÝÝOX]ØZ]‹œÝY[˜Ü™X]JÙ]NžÜÝY[[X™\Žˆ‘ULH‹š\œÝ˜[YNˆ[Z[˜]H‹\Ý˜[YNˆ‘[Ü‹[XZ[ˆ˜[Z[˜]K™[ÜX[K™YK›™H‹\ÜÝÛÜ™\Úš\Ú\ÜÝÛÜ™
›ØÙ\ÜË™[‹‘SS×ÔTÔÕÓÔ‘
K›ÛPÛÙNˆ‘UQPS•‹Ü˜YPÛÙNˆ“PÑSÑWÌˆ‹XØÛÝ[Ý]\ÎˆPÕQˆ‹›Ùš[QÛ›™Y\ÎˆœØÚÛÛ‹]X›\ÜÙ[Y[ˆ•PSH‹˜XÝ[Nˆ‘TÕ‹\\[Y[ˆ“PU‹œ\š[ÙHŽˆŒŒ‹TÌÈŸ_JNÂˆÛÛœÝÝY[Ñ[[ÏVÞÈÝY[[X™\Žˆ‘ULˆ‹š\œÝ˜[YNˆ’\ÜØ[™H‹\Ý˜[YNˆ’Yš\ÜØHˆKÈÝY[[X™\Žˆ‘ULÈ‹š\œÝ˜[YNˆ‘˜][XH‹\Ý˜[YNˆ“Ý[X\›ÝHˆKÈÝY[[X™\Žˆ‘UL‹š\œÝ˜[YNˆ“[Ý\ÜØH‹\Ý˜[YNˆ[HˆKH›X\
[[ÈOˆ
È‹‹™[[Ë[XZ[˜[[ËœÝY[[X™\‹ÓÝÙ\Ø\ÙJ
_PX[K\ÝÜ\ÜÝÛÜ™\Úš\Ú\ÜÝÛÜ™
›ØÙ\ÜË™[‹‘SS×ÔTÔÕÓÔ‘
K›ÛPÛÙNˆ‘UQPS•‹Ü˜YPÛÙNˆ“PÑSÑWÌˆ‹XØÛÝ[Ý]\ÎˆPÕQˆ‹›Ùš[QÛ›™Y\ÎˆœØÚÛÛ‹]X›\ÜÙ[Y[ˆ•PSIÈ‹™˜XÝ[HŽˆ‘TÕ‹\\[Y[ˆ“PU‹œ\š[ÙHŽˆŒŒ‹TÌÈˆJJNÂˆ›ÜŠÛÛœÝÙˆÝY[Ñ[[ÊH]ØZ]‹œÝY[˜Ü™X]JÙ]N™JNÂˆÛÛœÝ]YX[ÕOVÞÚYˆ™LH‹X]šXÝ[Nˆ‘ULŒLH‹›ÛNˆ]ØHX[ÈŸKÚYˆ™Lˆ‹X]šXÝ[Nˆ‘ULŒLˆ‹›ÛNˆ“[Ý\ÜØH[HŸKÚYˆ™LÈ‹X]šXÝ[Nˆ‘ULŒLÈ‹›ÛNˆ‘˜]HÝ[X\›ÝHŸWNÂˆ]ØZ]‹™]˜[X][ÛÙ[˜[K˜Ü™X]SX[žJÙ]N–ÂˆÚYˆ™]˜[ÝÌH‹™\ÜÛœØX›RYXXÚ\ŒKšYYNˆ’S‘‹LÌËLH‹YU]™Nˆ”›ÙÜ˜[[X][Ûˆ]ÝXÝ\™\ÈHÛ›°êY\È‹\Nˆ•‹Ü›Ý\NˆŒH‹[][Nˆ•H8 %ÝXÝ\™\ÈHÛ™ðêY\È‹]YX[Î’”ÓÓ‹œÝš[™ÚYžJ]YX[ÕJKÝ]]ˆ˜WÜØZ\Ú\ˆŸKˆÚYˆ™]˜[ÝÌˆ‹™\ÜÛœØX›RYXXÚ\ŒKšYYNˆ’S‘‹LÌËLH‹YU]™Nˆ”›ÙÜ˜[[X][Ûˆ]ÝXÝ\™\ÈHÛ›°êY\È‹\Nˆ•‹Ü›Ý\NˆŒH‹[][Nˆ•ˆ8 %[ÛÜš]Y\ÈHšH‹]YX[Î’”ÓÓ‹œÝš[™ÚYžJ]YX[ÕJKÝ]]ˆ˜WÜØZ\Ú\ˆŸKˆÚYˆ™]˜[Ù]—ÌH‹™\ÜÛœØX›RYXXÚ\ŒKšYYNˆ“PUŒÌKLH‹YU]™Nˆ[ðêœ™H[°êXZ\™H‹\Nˆ‘US‹Ü›Ý\Nˆ‘Ü›Ý\HTKLˆ‹[][Nˆ‘^[Y[ˆš[˜[‹]YX[Î’”ÓÓ‹œÝš[™ÚYžJ]YX[ÕJKÝ]]ˆ˜WÜØZ\Ú\ˆŸKˆ_JNÂˆÛÛœÝÛÛ\]\œÑ[[ÏVÞÈÝY[YˆÝKšYXœÙ[˜Ù\ÎŒÈKËÈ[Z[˜]BˆÈÝY[Yˆ
]ØZ]‹œÝY[™š[™š\œÝ
ÈÚ\™NˆÈÝY[[X™\Žˆ‘ULˆˆHJJK™]YX[Y›ÛNˆ’\ÜØ[™HYš\ÜØH‹XœÙ[˜Ù\ÎˆˆKˆÈÝY[[X™\Žˆ‘ULÈ‹›ÛNˆ‘˜][XHÝ[X\›ÝH‹XœÙ[˜Ù\ÎˆHKˆÈÝY[[X™\Žˆ‘UL‹›ÛNˆ“[Ý\ÜØH[H‹XœÙ[˜Ù\ÎˆKˆNÂˆ›ÜŠÛÛœÝÈÙˆÛÛ\]\œÑ[[ßH]ØZ]‹˜ÛÛ\]\XœÙ[˜ÙK˜Ü™X]JÙ]NžÜÝY[Y˜Ë™]YX[YËœÝY[YXœÙ[˜Ù\Î˜Ë˜XœÙ[˜Ù\ßJNÂˆËÈÞ\Ý0êYHÙ[˜[ØØ[
\ÜXÙHØÝÜ˜[
HˆY™™XÝ][ÛœËÝ\™Z[[˜Ù\Ë0ê]˜[X][ÛœÈ‚ˆ]ØZ]‹˜Y™™XÝ][ÛÙ[˜[K˜Ü™X]SX[žJÙ]N–ÂˆÚYˆ˜Y™—ÌŒÈ‹ÝY[Y™]Q˜]Ý[XKšYYNˆ’S‘‹LÌËLH‹YU]™Nˆ”›ÙÜ˜[[X][Ûˆ]ÝXÝ\™\ÈHÛ›°êY\È‹\Nˆ•‹Ü›Ý\\Î’”ÓÓ‹œÝš[™ÚYžJÈŒH—JK™\ÜÛœØX›RYˆ™[œ×ÌMˆ‹™\ÜÛœØX›S›ÛNˆ”ˆ[Ý\ÜØHØ\˜˜H‹NˆŒŒ‹LKLM‹]NˆŒŒËLKLÌ‹Ý]]ˆ˜XÝ]™HŸKˆÚYˆ˜Y™—ÌŒ‹ÝY[Y™]R\ÜØ[™KšYYNˆ’S‘‹LÌËLH‹YU]™Nˆ”›ÙÜ˜[[X][Ûˆ]ÝXÝ\™\ÈHÛ™ðêY\È‹\Nˆ•‹Ü›Ý\\Î’”ÓÓ‹œÝš[™ÚYžJÈŒH—JK™\ÜÛœØX›RYˆ™[œ×ÌMÈ‹™\ÜÛœØX›S›ÛNˆ”ˆ\ÜÛÝY›ÝH[XYÝH‹NˆŒŒ‹LKLM‹]NˆŒŒËLKLÌ‹Ý]]ˆ˜XÝ]™HŸKˆÚYˆ˜Y™—ÌŒH‹ÝY[Y™]T˜Xš[ÝKšYYNˆ“PULÌLH‹YU]™Nˆ[˜[\ÙH°êY[H‹\Nˆ•‹Ü›Ý\\Î’”ÓÓ‹œÝš[™ÚYžJÈH—JK™\ÜÛœØX›RYˆ™[œ×ÌN‹™\ÜÛœØX›S›ÛNˆ”ˆ[ZYÝHÛÝ[^H‹NˆŒŒ‹LKLM‹]NˆŒŒËLKLÌ‹Ý]]ˆ˜XÝ]™HŸKˆ_JNÂˆ]ØZ]‹œÝ\™Z[[˜ÙPÙ[˜[K˜Ü™X]SX[žJÙ]N–ÂˆÚYˆœÝ\—ÌÌ‹ÝY[Y™]Q˜]Ý[XKšY[][Nˆ‘^[Y[ˆÙ[Y\ÝšY[8 %›ÙÜ˜[[X][Ûˆ‹YNˆ’S‘‹LÌËLH‹YU]™Nˆ”›ÙÜ˜[[X][Ûˆ]ÝXÝ\™\ÈHÛ›°êY\È‹]NˆŒŒËLKLL‹X]ˆŒŒ‹š[ŽˆŒLŒ‹œØ[HŽˆ”Ø[HŒL‹Y™™XÝYŽŽLÝ\™Z[[Î’”ÓÓ‹œÝš[™ÚYžJÈ”ˆ[Ý\ÜØHØ\˜˜H‹‘˜]Ý[XH›ÝX˜XØ\ˆ—JKÛÛœÚYÛ™\Îˆ•°ê\šYšY^ˆ	ÚY[]0êHHÚ\]YHØ[™Y]]˜[H\ÝšX][Ûˆ\ÈÝZ™]ËˆÚYÛ˜[^ˆÝ][˜ÚY[\Z\ÈH™]Z[HH0ê\Ù[˜ÙKˆŸKˆÚYˆœÝ\—ÌÌH‹ÝY[Y™]R\ÜØ[™KšY[][Nˆ‘^[Y[ˆÙ[Y\ÝšY[8 %›ÙÜ˜[[X][Ûˆ‹YNˆ’S‘‹LÌËLH‹YU]™Nˆ”›ÙÜ˜[[X][Ûˆ]ÝXÝ\™\ÈHÛ›°êY\È‹]NˆŒŒËLKLLˆ‹X]ˆŒŒ‹š[ŽˆŒLŒ‹Ø[Nˆ”Ø[HLŒH‹Y™™XÝYŽŒLŒÝ\™Z[[Î’”ÓÓ‹œÝš[™ÚYžJÈ”ˆ\ÜÛÝY›ÝH[XYÝH‹’\ÜØ[™HYš\ÜØH—JKÛÛœÚYÛ™\Îˆ•°ê\šYšY^ˆ	ÚY[]0êHHÚ\]YHØ[™Y]]˜[H\ÝšX][Ûˆ\ÈÝZ™]ËˆÚYÛ˜[^ˆÝ][˜ÚY[\Z\ÈH™]Z[HH°ê\Ù[˜ÙKˆŸKˆÚYˆœÝ\—ÌÌˆ‹ÝY[Y™]T˜Xš[ÝKšY[][NˆÛÛ°íHÛÛ[H8 %[˜[\ÙH°êY[H‹YNˆ“PULÌKLH‹YU]™Nˆ[˜[\ÙH°êY[H‹]NˆŒŒËLKL‹X]ˆŒMŒ‹š[ŽˆŒMŽŒ‹Ø[Nˆ[\HŒH‹Y™™XÝYŽŒŒLÝ\™Z[[Î’”ÓÓ‹œÝš[™ÚYžJÈ”ˆ[ZYÝHÛÝ[^H‹”˜Xš[ÝHX[X[™H—JKÛÛœÚYÛ™\Îˆ”Ý\™Z[[˜ÙH[ˆšYðíYKˆ™[]™^ˆ\È™]\™È]\ÈÛÜY\ÈÝ\ˆH™]Z[HH°ê\Ù[˜ÙKˆŸKˆÚYˆœÝ\—ÌÌÈ‹ÝY[Yˆˆ‹XXÚ\’YXXÚ\ŒKšY[][Nˆ‘^[Y[ˆš[˜[8 %[ðêœ™H[°êXZ\™H‹YNˆ“PUŒÌKLH‹YU]™Nˆ[ðêœ™H[°êXZ\™H‹]NˆŒŒËLKLMH‹X]ˆŒŒ‹š[ŽˆŒLŒ‹Ø[Nˆ[\HH‹Y™™XÝYŽŒMLÝ\™Z[[Î’”ÓÓ‹œÝš[™ÚYžJÈ“[Ý\ÜØHØ\˜˜H‹’[[XHÝ\ÛX[™H—JKÛÛœÚYÛ™\Îˆ”Ý\™Z[[˜ÙH[œÙZYÛ˜[ˆ™[]™^ˆ\È°ê\Ù[˜Ù\È]ÚYÛ˜[^ˆÝ][˜ÚY[]™XÈ[™HpêÙH›Ú[HÚH™\ÛÚ[‹ˆŸKˆÚYˆœÝ\—ÌÌ‹œÝY[YŽ™]Q˜]Ý[XKšYš[][HŽˆ‘^[Y[ˆÙ[Y\ÝšY[8 %›ÙÜ˜[[X][Ûˆ‹YHŽˆ’S‘‹LÌËLH‹YU]™HŽˆ”›ÙÜ˜[[X][Ûˆ]ÝXÝ\™\ÈHÛ™ðêY\È‹™]HŽˆŒŒËLKLL‹™X]ŽˆŒŒ‹™š[ˆŽˆŒLŒ‹œØ[HŽˆ”Ø[HL‹™Y™™XÝYˆŽŽLœÝ\™Z[[ÈŽ–ÖÈ”ˆ[Ý\ÜØHØ\˜˜H‹‘˜]Ý[XH›ÝX˜XØ\ˆ—K˜ÛÛœÚYÛ™\ÈŽˆ•°ê\šYšY^ˆ	ÚY[]0êHHÚ\]YHØ[™Y]]˜[H\ÝšX][Ûˆ\ÈÝZ™]ËˆÚYÛ˜[^ˆÝ][˜ÚY[\Z\ÈH™]Z[HH°ê\Ù[˜ÙKˆŸKˆJNÂˆÛÛœÛÛK›ÙÊ”ÙYYPSHÒÈ‹ÝKœÝY[[X™\ŠNÂˆ™]\›ˆÝNÂŸB