import type { Difficulty } from "./days.js";
import type { Lang } from "./pseudos.js";

/** Réponses d'erreur : `{ error: "not_found" }`, etc. */
export interface ApiError {
  error: string;
}

export interface Profile {
  pseudo: string;
  friendCode: string;
}

export interface CreatePlayerRequest {
  lang?: Lang;
}

/** Le secret n'est renvoyé qu'une fois, à la création ; le serveur n'en garde que le SHA-256. */
export interface CreatePlayerResponse extends Profile {
  secret: string;
}

export interface UpdatePlayerRequest {
  pseudo: string;
}

export interface Score {
  timeMs: number;
  /** doublons signalés (+10 s chacun) */
  mistakes: number;
  /** chiffres signalés faux par rapport à la solution, sans être des doublons (+30 s chacun) */
  wrong: number;
  /** indices demandés (+60 s chacun) */
  hints: number;
  finishedAt: number;
}

/**
 * GET /api/puzzle/:day. La grille et sa solution ne sont envoyées qu'une
 * fois le chrono lancé (POST /api/start) ; la solution sert à la
 * vérification automatique.
 */
export interface PuzzleInfo {
  day: string;
  today: string;
  difficulty: Difficulty;
  /** heure serveur, pour recaler le chrono du client */
  now: number;
  startedAt: number | null;
  grid: string | null;
  solution: string | null;
  score: Score | null;
}

export interface StartRequest {
  day: string;
}

export interface StartResponse {
  day: string;
  difficulty: Difficulty;
  now: number;
  startedAt: number;
  grid: string;
  solution: string;
}

export interface FinishRequest {
  day: string;
  grid: string;
  mistakes: number;
  wrong?: number;
  hints?: number;
}

export interface FinishResponse {
  score: Score;
  /** vrai si un score existait déjà pour ce jour (il n'est pas remplacé) */
  already: boolean;
}

export interface BoardEntry {
  pseudo: string;
  friendCode: string;
  me: boolean;
  rank: number;
  timeMs: number;
  mistakes: number;
  wrong: number;
  hints: number;
  finishedAt: number;
}

export interface BoardWaiting {
  pseudo: string;
  friendCode: string;
  me: boolean;
  started: boolean;
}

export interface BoardResponse {
  day: string;
  entries: BoardEntry[];
  /** moi et mes amis sans score ce jour-là */
  waiting: BoardWaiting[];
}

/** Face-à-face avec un ami : les jours où nous avons fini tous les deux. */
export interface HeadToHead {
  /** jours que nous avons finis tous les deux */
  common: number;
  wins: number;
  losses: number;
  ties: number;
  /** écart moyen (son temps − le mien) : positif quand je suis plus rapide */
  avgGapMs: number;
}

export interface Friend {
  pseudo: string;
  friendCode: string;
  /** null tant que nous n'avons fini aucune grille en commun */
  h2h: HeadToHead | null;
  /** il ou elle m'a aussi ajouté·e */
  mutual: boolean;
  addedAt: number;
}

export interface FriendsResponse {
  friends: Friend[];
}

export interface AddFriendResponse {
  friend: Friend;
  already: boolean;
}

export type DayState = "new" | "started" | "done";

export interface DayStatus {
  day: string;
  difficulty: Difficulty;
  state: DayState;
  timeMs?: number;
}

/** GET /api/days : jours jouables, du plus récent au plus ancien. */
export interface DaysResponse {
  today: string;
  days: DayStatus[];
}

export interface SeasonRow {
  pseudo: string;
  friendCode: string;
  me: boolean;
  total: number;
  perDay: (number | null)[];
}

/** GET /api/season/:day : semaine (lundi → dimanche) qui contient ce jour. */
export interface SeasonResponse {
  days: string[];
  rows: SeasonRow[];
}

export interface DifficultyStats {
  difficulty: Difficulty;
  solved: number;
  bestMs: number | null;
  avgMs: number | null;
  /** temps médian : une grille laissée ouverte des heures ne fausse pas tout */
  medianMs: number | null;
  /** moyenne et médiane de mes amis (sans moi) à ce niveau, null s'ils n'en ont fini aucune */
  friendsAvgMs: number | null;
  friendsMedianMs: number | null;
}

export interface Rival extends HeadToHead {
  pseudo: string;
  friendCode: string;
}

export interface RecentResult {
  day: string;
  difficulty: Difficulty;
  timeMs: number;
  mistakes: number;
  wrong: number;
  hints: number;
  /** rang dans mon cercle ce jour-là, parmi `of` joueurs qui ont fini */
  rank: number;
  of: number;
}

/** GET /api/stats : mes statistiques (aucune série : seulement des totaux et des temps). */
export interface StatsResponse {
  solved: number;
  /** commencées mais pas finies */
  started: number;
  totalMs: number;
  /** finies sans erreur signalée ni indice */
  clean: number;
  /** jours où j'ai fini premier de mon cercle, à au moins deux */
  wins: number;
  byDifficulty: DifficultyStats[];
  /** 10 dernières grilles finies, de la plus récente à la plus ancienne */
  recent: RecentResult[];
  /** face-à-face avec chacun de mes amis, du plus souvent affronté au moins souvent */
  rivals: Rival[];
}
