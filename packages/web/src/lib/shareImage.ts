import type { Difficulty } from "@sudoku-race/shared";

/**
 * Carte de résultat en image (1080 × 1080, carrée pour les messageries) :
 * numéro, date, niveau, temps, rang dans le cercle, pénalités. Sans la grille :
 * elle ne gâche rien à ceux qui ne l'ont pas encore faite. Le motif de tuiles
 * est décoratif, tiré du numéro de la grille.
 */
export interface ShareCard {
  appName: string;
  /** « n° 33 · vendredi 4 décembre » */
  subtitle: string;
  level: Difficulty;
  levelLabel: string;
  time: string;
  /** « 1er sur 3 », ou null sans amis */
  rank: string | null;
  /** « dont 60 s de pénalité (1 indice) », ou null */
  penalty: string | null;
  /** adresse du site, en bas */
  site: string;
  /** graine du motif décoratif */
  seed: number;
}

const SIZE = 1080;
const INK = "#16191d";
const MUTED = "#5f6672";
const BG = "#f5f4f0";
const ACCENT = "#b4440e";
const LEVEL: Record<Difficulty, string> = { easy: "#2e9a4a", medium: "#b98900", hard: "#d0571c", expert: "#8b4fcf" };
const FONT = '"Atkinson Hyperlegible Next", "Atkinson Hyperlegible", system-ui, sans-serif';
const MONO = '"Atkinson Hyperlegible Mono", ui-monospace, Menlo, monospace';

/** Même dessin que le logo : cadre, grille 3 × 3, une case pleine et la flèche (unités de 24). */
function logo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = ACCENT;
  ctx.fillStyle = ACCENT;
  ctx.lineWidth = 1.5;
  ctx.stroke(new Path2D("M8.67 2v20M15.33 2v20M2 8.67h20M2 15.33h20"));
  ctx.fillRect(15.33, 2, 6.67, 6.67);
  ctx.fill(new Path2D("M11 9.9l3.2 2.1-3.2 2.1z"));
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(2, 2, 20, 20, 3);
  ctx.stroke();
  ctx.restore();
}

/** Bande de cases, carrés de 3 en gras et quelques cases pleines (purement décorative, tirée du numéro). */
function tiles(ctx: CanvasRenderingContext2D, seed: number, x: number, y: number, cols: number, rows: number, cell: number) {
  let s = seed * 2654435761 || 1;
  const rand = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < cols * rows; i++) {
    const r = rand();
    ctx.fillStyle = r < 0.12 ? ACCENT : r < 0.3 ? "#ffd54a" : r < 0.45 ? "#fbe3d3" : "#ffffff";
    ctx.fillRect(x + (i % cols) * cell, y + Math.floor(i / cols) * cell, cell, cell);
  }
  const lines = (bold: boolean) => {
    ctx.strokeStyle = bold ? INK : "#c3c7c0";
    ctx.lineWidth = bold ? 6 : 2;
    ctx.beginPath();
    for (let c = 1; c < cols; c++) if ((c % 3 === 0) === bold) ctx.moveTo(x + c * cell, y), ctx.lineTo(x + c * cell, y + rows * cell);
    for (let r = 1; r < rows; r++) if ((r % 3 === 0) === bold) ctx.moveTo(x, y + r * cell), ctx.lineTo(x + cols * cell, y + r * cell);
    ctx.stroke();
  };
  lines(false);
  lines(true);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.strokeRect(x, y, cols * cell, rows * cell);
}

export async function renderShareCard(card: ShareCard): Promise<Blob> {
  await Promise.all([document.fonts?.load(`800 64px ${FONT}`), document.fonts?.load(`700 200px ${MONO}`)]).catch(() => {});
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, SIZE, SIZE);

  const pad = 96;
  logo(ctx, pad, pad - 8, 88);
  ctx.fillStyle = INK;
  ctx.font = `800 72px ${FONT}`;
  ctx.textBaseline = "middle";
  ctx.fillText(card.appName, pad + 112, pad + 36);

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = MUTED;
  ctx.font = `500 40px ${FONT}`;
  ctx.fillText(card.subtitle, pad, pad + 168);

  // niveau, en pastille
  ctx.font = `800 40px ${FONT}`;
  const lw = ctx.measureText(card.levelLabel).width + 56;
  ctx.fillStyle = LEVEL[card.level];
  ctx.beginPath();
  ctx.roundRect(pad, pad + 206, lw, 68, 34);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(card.levelLabel, pad + 28, pad + 254);

  // le temps, en grand (plus petit s'il dépasse une heure, pour tenir dans la largeur)
  ctx.fillStyle = INK;
  ctx.font = `700 230px ${MONO}`;
  const tw = ctx.measureText(card.time).width;
  if (tw > SIZE - 2 * pad) ctx.font = `700 ${Math.floor((230 * (SIZE - 2 * pad)) / tw)}px ${MONO}`;
  ctx.fillText(card.time, pad - 8, pad + 520);

  ctx.font = `700 48px ${FONT}`;
  let y = pad + 610;
  if (card.rank) {
    ctx.fillStyle = ACCENT;
    ctx.fillText(card.rank, pad, y);
    y += 64;
  }
  if (card.penalty) {
    ctx.fillStyle = MUTED;
    ctx.font = `500 36px ${FONT}`;
    ctx.fillText(card.penalty, pad, y);
  }

  tiles(ctx, card.seed, pad, SIZE - pad - 150, 12, 2, 74);
  ctx.fillStyle = MUTED;
  ctx.font = `700 34px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillText(card.site, SIZE - pad, pad + 36);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
}

/** Partage natif du fichier quand il est possible (téléphone), sinon téléchargement. */
export async function shareImage(blob: Blob, name: string, text: string): Promise<"shared" | "downloaded" | "cancelled"> {
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return "shared";
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}
