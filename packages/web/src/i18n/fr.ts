import type { Difficulty, StepTrace, UnitKind } from "@sudoku-race/shared";

const THIS: Record<UnitKind, string> = { row: "cette ligne", col: "cette colonne", box: "ce carré" };
const SAME: Record<UnitKind, string> = { row: "la même ligne", col: "la même colonne", box: "le même carré" };

const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);
const list = (ds: number[]) => (ds.length < 2 ? ds.join("") : `${ds.slice(0, -1).join(", ")} et ${ds.at(-1)}`);

export const fr = {
  locale: "fr-FR",
  appName: "Sudoku Race",
  tagline: "Un sudoku par jour, le même pour tout le monde. Le plus rapide de tes amis gagne.",
  loading: "Chargement…",
  retry: "Réessayer",
  networkError: "Le serveur ne répond pas. Vérifie ta connexion et réessaie.",
  home: "Accueil",
  friends: "Amis",
  settings: "Réglages",
  help: "Aide",
  close: "Fermer",
  cancel: "Annuler",
  save: "Enregistrer",
  saved: "Enregistré",
  copy: "Copier",
  copied: "Copié",
  share: "Partager",
  you: "toi",
  skipToGrid: "Aller à la grille",

  // Jours
  today: "Aujourd'hui",
  archive: "Grilles des jours précédents",
  puzzleNumber: (n: number) => `n° ${n}`,
  difficulty: { easy: "Facile", medium: "Moyen", hard: "Difficile", expert: "Expert" } as Record<Difficulty, string>,
  dayStateDone: (time: string) => `terminée en ${time}`,
  dayStateStarted: "commencée",
  dayStateNew: "pas encore jouée",
  notYet: "Cette grille n'est pas encore sortie. Reviens le jour venu !",
  noPuzzle: "Pas de grille pour ce jour.",
  pastDayNote: "Grille d'un jour passé : ton temps compte dans le classement de ce jour-là.",

  // Avant le départ
  startTitle: "Prêt·e ?",
  startHint: "Le chrono démarre quand tu découvres la grille et ne s'arrête plus, même si tu fermes la page : ton temps est celui de l'horloge.",
  start: "Découvrir la grille",
  starting: "C'est parti…",
  resume: "Reprendre",

  // Partie
  gridLabel: "Grille de sudoku",
  cellLabel: (r: number, c: number, v: number, given: boolean, notes: number[]) =>
    `Ligne ${r + 1}, colonne ${c + 1}, ${v ? `${v}${given ? " (donné)" : ""}` : notes.length ? `vide, notes ${notes.join(" ")}` : "vide"}`,
  keypad: "Pavé de chiffres",
  digitLeft: (d: number, left: number) => `${d}, encore ${left}`,
  undo: "Annuler",
  redo: "Rétablir",
  erase: "Effacer",
  notes: "Notes",
  notesOn: "Notes activées",
  check: "Vérif. auto",
  checkHint: "Signale les erreurs au fil de la partie : +10 s par doublon, +30 s par chiffre faux.",
  hint: "Indice",
  hintCost: "Un indice coûte 60 s ; le même indice redemandé ne compte qu'une fois.",
  hintWrong: (d: number) => `Ce ${d} n'est pas le bon chiffre.`,
  hintReveal: (d: number) => `Pas de déduction simple d'ici : la case marquée est un ${d}.`,
  hintHidden: (d: number, unit: UnitKind) => `Dans ${{ row: "sa ligne", col: "sa colonne", box: "son carré" }[unit]}, le ${d} n'a plus qu'une place possible : la case marquée.`,
  hintNaked: (d: number) => `La case marquée ne peut être que ${d} : les huit autres chiffres sont déjà dans sa ligne, sa colonne ou son carré (surlignés).`,
  hintNakedAfter: (d: number) => `la case marquée n'a plus qu'un chiffre possible, le ${d}.`,
  hintBefore: (step: string, n: number) => (n > 1 ? `Il faut d'abord ${n} éliminations plus fines. La dernière : ${step}` : `Il faut d'abord une étape plus fine. ${step}`),
  hintStep: ({ technique, digits, unit, into }: StepTrace): string => {
    const here = unit ? THIS[unit] : "";
    const d = digits[0];
    switch (technique) {
      case "lockedCandidates":
        return `Candidats verrouillés : dans ${here}, le ${d} ne peut aller que dans les cases surlignées, toutes dans ${SAME[into!]} ; il est donc exclu du reste de ${THIS[into!]}.`;
      case "nakedPair":
        return `Paire : dans ${here}, les deux cases surlignées ne peuvent porter que ${list(digits)} ; les autres cases n'ont donc ni l'un ni l'autre.`;
      case "nakedTriple":
      case "nakedQuad":
        return `${technique === "nakedTriple" ? "Triplet : dans" : "Quadruplet : dans"} ${here}, les ${technique === "nakedTriple" ? "trois" : "quatre"} cases surlignées ne peuvent porter que ${list(digits)} ; les autres cases n'en ont donc aucun.`;
      case "hiddenPair":
        return `Paire cachée : dans ${here}, ${list(digits)} ne peuvent aller que dans les deux cases surlignées, qui ne portent donc rien d'autre.`;
      case "hiddenTriple":
      case "hiddenQuad":
        return `${technique === "hiddenTriple" ? "Triplet caché : dans" : "Quadruplet caché : dans"} ${here}, ${list(digits)} ne peuvent aller que dans les ${technique === "hiddenTriple" ? "trois" : "quatre"} cases surlignées, qui ne portent donc rien d'autre.`;
      case "xWing":
      case "swordfish": {
        const n = technique === "xWing" ? "deux" : "trois";
        const [from, to] = unit === "row" ? ["lignes", "colonnes"] : ["colonnes", "lignes"];
        return `${technique === "xWing" ? "X-wing" : "Swordfish"} : dans ces ${n} ${from}, le ${d} ne peut aller que dans les cases surlignées, qui tiennent dans ${n} ${to} ; il est donc exclu du reste de ces ${to}.`;
      }
      case "xyWing":
        return `XY-wing : les trois cases surlignées n'ont que deux candidats chacune. Quel que soit le chiffre de celle qui voit les deux autres, l'une de ces deux autres est un ${d} ; une case qui les voit toutes les deux n'est donc pas un ${d}.`;
      default:
        return "";
    }
  },
  hintThen: "Ensuite :",
  hintPlace: (d: number) => `Placer le ${d}`,
  hintErase: "Effacer",
  hintClose: "OK",
  hintsCount: (n: number) => `${n} ${plural(n, "indice", "indices")}`,
  timer: "Chrono",
  mistakes: (n: number) => `${n} ${plural(n, "erreur", "erreurs")}`,
  penalty: (ms: number) => `+${ms / 1000} s`,
  fullWithErrors: "La grille est pleine mais contient des doublons.",
  submitting: "Vérification…",
  submitFailed: "Impossible d'enregistrer ton temps. Réessaie.",
  wrongGrid: "Le serveur ne valide pas cette grille.",

  // Résultat
  solvedTitle: "Grille terminée !",
  yourTime: "Ton temps",
  withPenalty: (ms: number, errors: number, hints: number) =>
    `dont ${ms / 1000} s de pénalité (${[errors ? `${errors} ${plural(errors, "erreur", "erreurs")}` : "", hints ? `${hints} ${plural(hints, "indice", "indices")}` : ""].filter(Boolean).join(", ")})`,
  rankAmong: (rank: number, n: number) => (n <= 1 ? "Ajoute des amis pour vous comparer." : `${rank === 1 ? "1er" : `${rank}e`} sur ${n}`),
  challenge: "Défier un ami",
  challengeText: (n: number, time: string) => `Sudoku Race n° ${n} : ${time}. Tu fais mieux ?`,
  challengeOpen: (n: number) => `Sudoku Race n° ${n} : on fait la course sur cette grille ?`,
  shareResult: "Partager mon temps",
  shareImage: "Image",
  imageSaved: "Image enregistrée",
  resultText: (n: number, date: string, time: string, diff: string) => `Sudoku Race n° ${n} (${date}, ${diff}) : ${time}`,
  linkCopied: "Lien copié dans le presse-papiers",

  // Classement
  board: "Classement",
  boardEmpty: "Personne n'a encore fini cette grille.",
  boardNoFriends: "Ajoute des amis pour comparer vos temps.",
  addFriends: "Ajouter des amis",
  waiting: "Pas encore fini :",
  inProgress: "en cours",
  mistakesShort: (n: number) => `${n} err.`,
  hintsShort: (n: number) => `${n} ind.`,

  // Saison
  season: "Saison de la semaine",
  seasonHint: "Chaque jour : 3 points au plus rapide, 2 au deuxième, 1 à tous ceux qui finissent.",
  points: (n: number) => `${n} pt${n > 1 ? "s" : ""}`,
  weekdaysShort: ["L", "M", "M", "J", "V", "S", "D"],

  // Duel
  duelTitle: (name: string) => `Duel contre ${name}`,
  duelIntro: (name: string) => `${name} te défie sur cette grille. Même grille, meilleur temps.`,
  duelAdded: (name: string) => `${name} est maintenant dans tes amis.`,
  duelTheirTime: (name: string, time: string) => `${name} : ${time}`,
  duelNotYet: (name: string) => `${name} n'a pas encore fini.`,
  duelWin: "Tu gagnes le duel !",
  duelLose: (name: string) => `${name} gagne ce duel.`,
  duelTie: "Égalité parfaite !",
  duelReply: "Renvoyer le défi",
  duelReplyHint: (name: string) => `Pour que ${name} voie ton temps, envoie-lui ton lien.`,
  duelSelf: "C'est ton propre lien de défi : envoie-le à un ami.",
  duelUnknown: "Ce lien de défi n'est pas valide.",

  // Amis
  friendsTitle: "Tes amis",
  friendsIntro: "Le classement ne montre que toi et les joueurs que tu as ajoutés. Pas de classement général.",
  yourCode: "Ton code ami",
  inviteLink: "Ton lien d'invitation",
  inviteHint: "Qui ouvre ce lien t'ajoute à sa liste. Ajoute-le ou ajoute-la en retour pour voir son temps.",
  inviteText: "Ajoute-moi sur Sudoku Race et comparons nos temps :",
  addByCode: "Ajouter avec un code",
  codePlaceholder: "Code à 6 caractères",
  add: "Ajouter",
  invalidCode: "Code invalide : 6 lettres ou chiffres.",
  unknownCode: "Aucun joueur avec ce code.",
  selfCode: "C'est ton propre code.",
  alreadyFriend: (name: string) => `${name} est déjà dans ta liste.`,
  friendAdded: (name: string) => `${name} ajouté·e.`,
  noFriends: "Tu n'as encore ajouté personne. Envoie ton lien ou saisis le code d'un ami.",
  mutual: "vous vous suivez",
  notMutual: "ne t'a pas encore ajouté·e",
  remove: "Retirer",
  removeConfirm: (name: string) => `Retirer ${name} de tes amis ?`,

  // Sans profil (avant le premier geste)
  boardGuest: "Ton classement et celui de tes amis s'afficheront ici dès que tu joues.",
  duelAnonTitle: "Un défi t'attend",
  duelAnon: "Un ami te défie sur cette grille : même grille, meilleur temps.",
  duelAccept: "Relever le défi",
  inviteAnon: "Un joueur t'invite à comparer vos temps sur Sudoku Race.",
  inviteAccept: "Accepter l'invitation",
  showMyCode: "Afficher mon code",

  // Ajout par lien
  addTitle: "Nouvel ami",
  addDone: (name: string) => `${name} est dans ta liste : son temps apparaît dans ton classement.`,
  addBack: "Tu apparaîtras dans son classement quand il ou elle t'aura ajouté·e aussi : envoie-lui ton lien.",
  sendMyLink: "Envoyer mon lien",
  play: "Jouer",

  // Réglages
  settingsTitle: "Réglages",
  pseudo: "Pseudo",
  pseudoHint: "20 caractères au plus. Visible par tes amis.",
  badPseudo: "Pseudo vide ou trop long.",
  language: "Langue",
  theme: "Thème",
  themeAuto: "Automatique",
  themeLight: "Clair",
  themeDark: "Sombre",
  checkDefault: "Vérification automatique",
  checkDefaultHint: "Signale les doublons et les chiffres faux pendant la partie, au prix de 10 s par doublon et 30 s par chiffre faux.",
  bigNotes: "Grosses notes",
  bigNotesHint: "Notes plus grandes et plus lisibles dans la grille.",
  digitFirst: "Chiffre d'abord",
  digitFirstHint: "Choisis un chiffre au pavé, puis touche les cases où le mettre (touche à nouveau un chiffre posé pour l'effacer). Plus rapide sur téléphone.",
  boxKeypad: "Pavé qui suit le carré",
  boxKeypadHint: "Estompe au pavé les chiffres déjà posés dans le carré de 3 × 3 de la case choisie.",
  inputTitle: "Saisie",
  longPressHint: "Astuce : un appui long sur un chiffre du pavé écrit une note.",
  transfer: "Changer d'appareil",
  transferIntro: "Pas de compte : ton profil tient dans ce code secret. Garde-le pour retrouver ton profil sur un autre appareil ou après avoir vidé ton navigateur.",
  showCode: "Afficher mon code de transfert",
  hideCode: "Masquer",
  transferWarning: "Ne le partage avec personne : il donne accès à ton profil.",
  qrHint: "Scanne ce QR code avec l'appareil photo de ton autre appareil.",
  restore: "Récupérer un profil",
  restoreHint: "Colle ici le code de transfert (ou le lien) de ton autre appareil.",
  restorePlaceholder: "Code de transfert",
  restoreButton: "Récupérer",
  restoreInvalid: "Code de transfert invalide.",
  restoreUnknown: "Ce code ne correspond à aucun profil.",
  restoreConfirm: (name: string) => `Utiliser le profil « ${name} » sur cet appareil ? Le profil actuel de ce navigateur sera remplacé (garde son code si tu veux le retrouver).`,
  restoreSame: "C'est déjà le profil de cet appareil.",
  restoreDone: (name: string) => `Profil « ${name} » récupéré.`,
  restoreTitle: "Récupération de profil",
  confirm: "Confirmer",

  // Navigation
  stats: "Stats",
  techniques: "Techniques",
  calendar: "Calendrier",
  tutorial: "Tutoriel",

  // Techniques
  techniquesTitle: "Les techniques",
  techniquesIntro: "Chaque grille se résout sans deviner. Voici les déductions dont chaque niveau a besoin ; un niveau se sert aussi de celles des niveaux d'avant. Les exemples sont tirés de vraies grilles, au moment où la technique sert.",
  candidatesNote: "Les petits chiffres sont les candidats : ce qui reste possible dans chaque case. Les cases surlignées portent le raisonnement, la case entourée est celle qui avance, et les candidats barrés sont éliminés.",
  levelIntro: {
    easy: "Lundi et mardi : les singletons suffisent.",
    medium: "Mercredi et jeudi : candidats verrouillés et paires.",
    hard: "Vendredi et samedi : triplets et X-wing.",
    expert: "Dimanche : XY-wing, swordfish et, très rarement, quadruplets.",
  } as Record<Difficulty, string>,
  techniqueName: {
    hiddenSingle: "Singleton caché",
    nakedSingle: "Singleton nu",
    lockedCandidates: "Candidats verrouillés",
    nakedPair: "Paire",
    hiddenPair: "Paire cachée",
    nakedTriple: "Triplet",
    hiddenTriple: "Triplet caché",
    xWing: "X-wing",
    xyWing: "XY-wing",
    swordfish: "Swordfish",
  } as Record<string, string>,
  techniqueRule: {
    hiddenSingle: "Dans une ligne, une colonne ou un carré, un chiffre qui manque n'a plus qu'une case possible : il y va.",
    nakedSingle: "Une case dont tous les chiffres sauf un sont exclus (déjà dans sa ligne, sa colonne ou son carré) prend celui qui reste.",
    lockedCandidates: "Si toutes les places possibles d'un chiffre dans un carré sont sur une même ligne (ou colonne), il est exclu du reste de cette ligne. Et inversement : si toutes ses places sur une ligne sont dans un même carré, il est exclu du reste du carré.",
    nakedPair: "Deux cases d'une même ligne, colonne ou carré qui n'ont que les deux mêmes candidats se partagent ces deux chiffres : les autres cases les perdent.",
    hiddenPair: "Si deux chiffres d'une ligne, d'une colonne ou d'un carré n'ont que les deux mêmes places possibles, ces deux cases n'ont pas d'autre candidat.",
    nakedTriple: "Même idée avec trois cases qui n'ont que trois candidats à elles trois (chacune peut n'en avoir que deux) : les autres cases les perdent. Le quadruplet, très rare, fait pareil avec quatre.",
    hiddenTriple: "Trois chiffres qui n'ont que les trois mêmes places possibles les occupent toutes : ces cases perdent leurs autres candidats.",
    xWing: "Sur deux lignes, un chiffre n'a que deux places, dans les deux mêmes colonnes. Il occupera deux coins opposés du rectangle : les autres cases de ces deux colonnes le perdent. Pareil en échangeant lignes et colonnes.",
    xyWing: "Une case pivot a deux candidats, X et Y. Elle voit une case XZ et une case YZ. Que le pivot soit X ou Y, l'une des deux est un Z : toute case qui les voit toutes les deux perd le Z.",
    swordfish: "Un X-wing à trois : sur trois lignes, les places d'un chiffre tiennent dans trois colonnes ; les autres cases de ces colonnes le perdent.",
  } as Record<string, string>,
  example: "Exemple :",

  // Tutoriel
  tutorialTitle: "Tutoriel",
  tutorialIntro: "Une grille presque remplie pour apprendre à trouver un chiffre. Pas de chrono, rien ne compte.",
  tutorialRule1: "La règle : chaque ligne, chaque colonne et chaque carré de 3 × 3 contient les chiffres de 1 à 9, une seule fois.",
  tutorialRule2: "On ne devine jamais : il y a toujours une case qu'on peut remplir à coup sûr. Voici les deux façons de la trouver.",
  tutorialStep: (n: number) => `Étape ${n} sur 2`,
  tutorialAct: (d: number) => `Touche la case marquée, puis le ${d} au pavé.`,
  tutorialFree: "Bien joué ! Termine la grille. Le bouton Indice t'aide si tu bloques (ici, il ne coûte rien).",
  tutorialWrong: "Pas tout à fait : ce chiffre n'est pas le bon. Efface-le et regarde à nouveau sa ligne, sa colonne et son carré.",
  tutorialDone: "Bravo, grille finie : tu sais jouer !",
  tutorialPlay: "Jouer la grille du jour",
  tutorialRestart: "Recommencer",
  tutorialPrompt: "Première fois ? Le tutoriel prend une minute.",
  tutorialOpen: "Ouvrir le tutoriel",
  later: "Plus tard",

  // Statistiques
  statsTitle: "Tes statistiques",
  statsIntro: "Des totaux et des temps, sans série à tenir.",
  statSolved: "Grilles finies",
  statStarted: "Commencées",
  statTotal: "Temps cumulé",
  statClean: "Sans aide",
  statCleanHint: "ni erreur signalée ni indice",
  statWins: "Premier·e",
  statWinsHint: "de ton cercle, à au moins deux",
  statsByLevel: "Par niveau",
  colLevel: "Niveau",
  colSolved: "Finies",
  colBest: "Record",
  colAvg: "Moyenne",
  colMedian: "Médiane",
  h2hTitle: "Face à face",
  h2hRecord: (w: number, l: number, ties: number) => `${w} – ${l}${ties ? ` · ${ties} ${plural(ties, "égalité", "égalités")}` : ""}`,
  h2hGap: (time: string, ahead: boolean) => (ahead ? `${time} d'avance en moyenne` : `${time} de retard en moyenne`),
  h2hNote: "Tes victoires – tes défaites, sur les grilles que vous avez finies tous les deux.",
  colFriends: "Amis",
  statsFriendsNote: "Médiane : la moitié de tes grilles vont plus vite, et une grille oubliée ouverte ne fausse pas tout. Amis : médiane des joueurs que tu as ajoutés, à ce niveau.",
  statsRecent: "Dernières grilles",
  rankOf: (rank: number, of: number) => (of > 1 ? `${rank === 1 ? "1er" : `${rank}e`} sur ${of}` : "seul·e"),
  statsEmpty: "Finis ta première grille pour voir tes statistiques.",

  // Calendrier
  calendarTitle: "Calendrier",
  calendarMonthDone: (done: number, total: number) => `${done} sur ${total} ${plural(total, "finie", "finies")}`,
  calendarPrev: "Mois précédent",
  calendarNext: "Mois suivant",
  calendarLegend: "Le trait en haut de chaque jour donne le niveau. Temps : grille finie ; … : commencée.",
  allDays: "Tout",

  // Entraînement
  practice: "Entraînement",
  practiceTitle: "Entraînement",
  practiceIntro: "Des grilles en plus, autant que tu veux, au niveau de ton choix. Rien n'est compté : ni classement ni saison. Les indices coûtent leur temps comme d'habitude.",
  practiceNew: "Nouvelle grille",
  practiceSkip: "Passer à une autre grille",
  practiceGenerating: "Grille en préparation…",
  practiceFailed: "Impossible de préparer une grille.",
  practiceBest: (time: string) => `Ton meilleur temps à ce niveau : ${time}.`,
  practiceRecord: "Nouveau record à ce niveau !",
  practiceCta: (level: string) => `S'entraîner (${level})`,

  // Installation
  installTitle: "Installer l'appli",
  installHint: "Ajoute Sudoku Race à ton écran d'accueil : il s'ouvre en plein écran, comme une appli, et la grille gagne de la place.",
  installButton: "Installer",
  installIos: "Sur iPhone ou iPad : bouton Partager de Safari, puis « Sur l'écran d'accueil ».",
  installOther: "Dans le menu du navigateur : « Installer l'application » ou « Ajouter à l'écran d'accueil ».",
  installDone: "Sudoku Race est installé sur cet appareil.",

  // Aide
  helpTitle: "Comment jouer",
  helpRules: "Remplis la grille pour que chaque ligne, chaque colonne et chaque carré de 3 × 3 contienne les chiffres de 1 à 9, une seule fois. Chaque grille n'a qu'une solution.",
  helpScoring: "Ton score, c'est ton temps, du moment où tu découvres la grille jusqu'à la dernière case. La vérification automatique signale les erreurs : 10 s par doublon, 30 s par chiffre qui n'est pas celui de la solution (10 s s'il est aussi en doublon). Chaque indice ajoute 60 s.",
  helpWeek: "Lundi et mardi faciles, mercredi et jeudi moyens, vendredi et samedi difficiles, dimanche expert. Les grilles passées restent jouables.",
  helpKeys: [
    ["1 – 9", "écrit le chiffre (ou la note en mode notes)"],
    ["Maj + chiffre", "ajoute ou retire une note (clavier QWERTY ; en AZERTY, passe par N)"],
    ["N", "active ou coupe le mode notes"],
    ["Flèches", "déplacent la sélection"],
    ["Retour arrière, Suppr, 0", "efface la case"],
    ["Ctrl + Z, U", "annule"],
    ["Ctrl + Y, Ctrl + Maj + Z, R", "rétablit"],
  ] as [string, string][],
  footer: "Pas de compte, pas de pub, pas de série à tenir.",
};

export type Strings = typeof fr;
