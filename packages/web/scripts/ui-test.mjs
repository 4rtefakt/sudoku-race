/**
 * Test de bout en bout du front avec Chromium (playwright-core) :
 *   node scripts/ui-test.mjs [http://127.0.0.1:5173]
 * Worker local avec base remplie (`npm run db:local`) : les solutions sont lues
 * dans packages/worker/seed/puzzles.sql pour remplir les grilles.
 * Alice (bureau, clair, français) défie Bob (mobile, sombre, anglais), puis
 * Bob récupère son profil sur un troisième appareil. Captures dans $SHOTS.
 */
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const shots = process.env.SHOTS ?? "./shots";
mkdirSync(shots, { recursive: true });
const base = process.argv[2] ?? "http://127.0.0.1:5173";
let exe = process.env.PW_EXE ?? "/opt/pw-browsers/chromium";
try { if (statSync(exe).isDirectory()) exe = undefined; } catch { exe = undefined; }
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const fail = (m) => { console.error("FAIL:", m); process.exit(1); };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const seed = readFileSync(fileURLToPath(new URL("../../worker/seed/puzzles.sql", import.meta.url)), "utf8");
const puzzles = new Map([...seed.matchAll(/\('(\d{4}-\d{2}-\d{2})','(\d{81})','(\d{81})'/g)].map((m) => [m[1], { grid: m[2], solution: m[3] }]));
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const { grid, solution } = puzzles.get(today) ?? fail(`pas de grille pour ${today}`);
const empties = [...grid].flatMap((ch, i) => (ch === "0" ? [i] : []));
const examples = readFileSync(fileURLToPath(new URL("../src/lib/examples.ts", import.meta.url)), "utf8");
const TUTORIAL = JSON.parse(/export const TUTORIAL = (\{[\s\S]*?\});/.exec(examples)[1]);

function watch(page, who) {
  page.on("pageerror", (e) => console.log(`pageerror ${who}:`, e.message));
  page.on("console", (m) => m.type() === "error" && !m.text().includes("ERR_CERT") && !m.text().includes("fonts.g") && console.log(`console ${who}:`, m.text()));
}
const cell = (page, i) => page.locator(".sudoku .s-cell").nth(i);
const box = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
const peer = (i, j) => i !== j && (Math.floor(i / 9) === Math.floor(j / 9) || i % 9 === j % 9 || box(i) === box(j));
async function type(page, i, d) {
  await cell(page, i).click();
  await page.keyboard.press(String(d));
}

try {
  // 1. Alice ouvre le site : profil anonyme créé, grille cachée jusqu'au départ
  const ctxA = await browser.newContext({ viewport: { width: 1180, height: 900 }, locale: "fr-FR" });
  // pas de partage natif (Chrome le propose sous Windows, pas sous Linux) : l'image se télécharge
  await ctxA.addInitScript(() => Object.defineProperty(Navigator.prototype, "canShare", { value: undefined, configurable: true }));
  const alice = await ctxA.newPage();
  watch(alice, "A");
  await alice.goto(base);
  await alice.waitForSelector(".intro-card", { timeout: 15000 });
  if (await alice.evaluate(() => localStorage.getItem("sudokurace:secret"))) fail("pas de profil créé à la simple visite");
  if ((await alice.locator(".sudoku.hidden .s-digit").count()) !== 0) fail("la grille ne doit pas être visible avant le départ");
  await alice.screenshot({ path: `${shots}/a-intro.png` });
  await alice.click(".intro-card button");
  await alice.waitForSelector(".keypad");
  const givens = await alice.locator(".s-cell.given").count();
  if (givens !== 81 - empties.length) fail(`indices affichés : ${givens}`);
  log("Alice : grille découverte,", givens, "indices");

  // notes, annulation
  const [e0, e1] = empties;
  await cell(alice, e0).click();
  await alice.keyboard.press("n");
  await alice.keyboard.press("1");
  await alice.keyboard.press("2");
  if ((await cell(alice, e0).locator(".s-notes span").allTextContents()).join("") !== "12") fail("notes");
  await alice.keyboard.press("n");
  await alice.keyboard.press("Control+z");
  if ((await cell(alice, e0).locator(".s-notes span").allTextContents()).join("") !== "1") fail("annuler une note");

  // vérification automatique : un doublon compte 10 s (même s'il est aussi faux), un chiffre faux 30 s
  const clash = Number(grid[[...grid].findIndex((ch, i) => ch !== "0" && Math.floor(i / 9) === Math.floor(e1 / 9))]);
  await alice.click(".tools .tool:has-text('Vérif. auto')");
  await type(alice, e1, clash);
  await alice.waitForSelector(".s-cell.conflict");
  if (!(await alice.locator(".penalty").textContent()).includes("+10 s")) fail("pénalité d'un doublon");
  await alice.keyboard.press("Backspace");
  const wrong = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => d !== Number(solution[e1]) && ![...grid].some((ch, j) => peer(e1, j) && ch === String(d)));
  let penalty = 10;
  if (wrong) {
    await type(alice, e1, wrong);
    await alice.waitForFunction(() => document.querySelector(".penalty")?.textContent?.includes("+40 s"));
    if (!(await cell(alice, e1).getAttribute("class")).includes("conflict")) fail("chiffre faux signalé");
    await alice.keyboard.press("Backspace");
    penalty = 40;
  }

  // annuler, rétablir, et l'historique survit au rechargement
  await alice.keyboard.press("Control+z");
  if ((await cell(alice, e1).textContent()) !== String(wrong ?? clash)) fail("annuler l'effacement");
  await alice.click(".tools .tool:has-text('Rétablir')");
  if ((await cell(alice, e1).locator(".s-digit").count()) !== 0) fail("rétablir l'effacement");
  await alice.reload();
  await alice.waitForSelector(".keypad");
  await alice.keyboard.press("Control+z");
  if ((await cell(alice, e1).textContent()) !== String(wrong ?? clash)) fail("annuler après rechargement");
  await alice.keyboard.press("Control+y");
  if ((await cell(alice, e1).locator(".s-digit").count()) !== 0) fail("rétablir après rechargement");
  if (!(await alice.locator(".penalty").textContent()).includes(`+${penalty} s`)) fail("pas de pénalité en plus en annulant ou rétablissant");
  await alice.click(".tools .tool:has-text('Vérif. auto')");
  log(`Alice : notes, annuler/rétablir (après rechargement) et vérification OK (+${penalty} s)`);

  // indice : une case marquée, une explication, +60 s, et le bouton qui place le chiffre
  await alice.click(".tools .tool:has-text('Indice')");
  await alice.waitForSelector(".hint-card");
  const hinted = await alice.evaluate(() => [...document.querySelectorAll(".sudoku .s-cell")].findIndex((c) => c.classList.contains("hint-target")));
  if (hinted < 0 || grid[hinted] !== "0") fail(`indice sans case marquée (${hinted})`);
  if (!(await alice.locator(".penalty").textContent()).includes("1 indice")) fail("indice compté");
  await alice.screenshot({ path: `${shots}/a-hint.png` });
  // le bouton pose le chiffre même en mode notes
  await alice.click(".tools .tool:has-text('Notes')");
  await alice.click(".hint-card button.primary");
  await alice.waitForSelector(".hint-card", { state: "detached" });
  if ((await cell(alice, hinted).textContent()) !== solution[hinted]) fail("chiffre de l'indice");
  await alice.click(".tools .tool:has-text('Notes')");
  await alice.click(".tools .tool:has-text('Indice')");
  await alice.waitForSelector(".hint-card");
  await alice.click(".hint-card button:has-text('OK')");
  penalty += 60 + 60;
  log("Alice : deux indices justes (+120 s)");

  // remplissage ; la dernière case au pavé
  const rest = empties.filter((i) => i !== hinted);
  for (const i of rest.slice(0, -1)) await type(alice, i, solution[i]);
  await cell(alice, empties[0]).click();
  await alice.screenshot({ path: `${shots}/a-playing.png` });
  const end = rest.at(-1);
  await cell(alice, end).click();
  await alice.click(`.keypad .key >> nth=${Number(solution[end]) - 1}`);
  await alice.waitForSelector(".result", { timeout: 10000 });
  const timeA = (await alice.locator(".result-time").textContent()).trim();
  if (!(await alice.locator(".result").textContent()).includes(`${penalty} s de pénalité`)) fail("pénalité dans le résultat");
  await alice.waitForSelector(".ranking li.me");
  await alice.screenshot({ path: `${shots}/a-solved.png`, fullPage: true });
  // image du résultat : sans partage natif (ordinateur), elle se télécharge
  const [dl] = await Promise.all([alice.waitForEvent("download"), alice.click(".result-actions button:has-text('Image')")]);
  await dl.saveAs(`${shots}/a-share.png`);
  const png = readFileSync(`${shots}/a-share.png`);
  if (png.length < 20_000 || png.toString("hex", 0, 4) !== "89504e47") fail(`image de partage (${png.length} octets)`);
  log("Alice : grille finie en", timeA);

  await alice.click("a[href='/friends']");
  await alice.waitForSelector(".friend-code");
  const codeA = (await alice.locator(".friend-code").first().textContent()).trim();

  // 2. Bob ouvre le lien de duel d'Alice sur mobile, en sombre et en anglais
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "en-US", colorScheme: "dark" });
  const bob = await ctxB.newPage();
  watch(bob, "B");
  await bob.goto(`${base}/${today}/vs/${codeA}`);
  // sans profil, le défi attend un geste : un robot qui ouvre le lien n'ajoute personne
  await bob.waitForSelector(".duel button.primary", { timeout: 15000 });
  if (await bob.evaluate(() => localStorage.getItem("sudokurace:secret"))) fail("pas de profil avant d'accepter le défi");
  await bob.screenshot({ path: `${shots}/b-duel-anon.png` });
  await bob.click(".duel button.primary");
  await bob.waitForSelector(".duel .duel-times", { timeout: 15000 });
  await bob.waitForFunction((t) => document.querySelector(".duel-times")?.textContent?.includes(t), timeA);
  if (!(await bob.locator(".duel").textContent()).includes("is now in your friends")) fail("ajout par le lien de duel");
  await bob.screenshot({ path: `${shots}/b-duel.png` });
  await bob.click(".intro-card button");
  await bob.waitForSelector(".keypad");
  // appui long sur une touche : une note, pas un chiffre
  await cell(bob, empties[0]).tap();
  const key1 = bob.locator(".keypad .key").nth(0);
  await key1.dispatchEvent("pointerdown");
  await bob.waitForTimeout(600);
  await key1.dispatchEvent("pointerup");
  await key1.dispatchEvent("click");
  if ((await cell(bob, empties[0]).locator(".s-notes span").allTextContents()).join("") !== "1" || (await cell(bob, empties[0]).locator(".s-digit").count()) !== 0) fail("appui long = note");
  await bob.screenshot({ path: `${shots}/b-playing.png` });
  for (const i of empties) {
    await cell(bob, i).tap();
    await bob.click(`.keypad .key >> nth=${Number(solution[i]) - 1}`);
  }
  await bob.waitForSelector(".result", { timeout: 10000 });
  await bob.waitForSelector(".duel-verdict");
  const verdict = await bob.locator(".duel-verdict").textContent();
  await bob.waitForFunction(() => document.querySelectorAll(".ranking li").length === 2);
  await bob.screenshot({ path: `${shots}/b-solved.png`, fullPage: true });
  log("Bob : fini au pavé tactile ·", verdict);

  await bob.goto(`${base}/friends`);
  await bob.waitForSelector(".friend-code");
  const codeB = (await bob.locator(".friend-code").first().textContent()).trim();
  if (!(await bob.locator(".friend-list").textContent()).includes("hasn't added you yet")) fail("amitié à sens unique");

  // 3. Alice ne voit Bob qu'après l'avoir ajouté (lien d'invitation)
  await alice.goto(base);
  await alice.waitForSelector(".ranking li");
  if ((await alice.locator(".ranking li").count()) !== 1) fail("Alice ne devrait voir qu'elle-même");
  await alice.goto(`${base}/add/${codeB.toLowerCase()}`);
  await alice.waitForSelector(".big-line");
  await alice.click("a.button.primary");
  await alice.waitForFunction(() => document.querySelectorAll(".ranking li").length === 2);
  await alice.waitForSelector(".season table");
  await alice.screenshot({ path: `${shots}/a-board.png`, fullPage: true });
  log("Alice : ajoute Bob, classement à deux et saison");

  // statistiques : 1 grille, 2e sur 2, avec la moyenne de Bob
  await alice.goto(`${base}/stats`);
  await alice.waitForSelector(".stats-table");
  if (!(await alice.locator(".ranking.recent").textContent()).includes("2e sur 2")) fail("rang dans les statistiques");
  if (!(await alice.locator(".ranking.rivals").textContent()).includes("0 – 1")) fail("face-à-face dans les statistiques");
  if ((await alice.locator(".tile-value").first().textContent()).trim() !== "1") fail("grilles finies");
  await alice.screenshot({ path: `${shots}/a-stats.png`, fullPage: true });
  // calendrier : le jour fini y est
  await alice.goto(`${base}/calendar`);
  await alice.waitForSelector(".month a.month-day.today.done");
  await alice.screenshot({ path: `${shots}/a-calendar.png`, fullPage: true });
  // techniques : dix exemples, des candidats barrés
  await alice.goto(`${base}/techniques`);
  await alice.waitForSelector(".technique .sudoku");
  if ((await alice.locator(".technique").count()) !== 10) fail("dix techniques");
  if ((await alice.locator(".technique .s-notes .struck").count()) === 0) fail("candidats barrés");
  await alice.screenshot({ path: `${shots}/a-techniques.png`, fullPage: true });
  // appli installable : manifeste, icônes, service worker
  const man = await alice.request.get(`${base}/manifest.webmanifest`);
  if (!man.ok() || (await man.json()).name !== "Sudoku Race") fail("manifeste");
  for (const f of ["icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "sw.js"]) if (!(await alice.request.get(`${base}/${f}`)).ok()) fail(f);
  if (!(await (await alice.request.get(`${base}/robots.txt`)).text()).includes("Disallow: /add/")) fail("robots.txt");
  log("Alice : statistiques, calendrier, techniques et fichiers d'installation");

  // jour passé depuis le bandeau (la première puce ouvre le calendrier)
  await alice.goto(base);
  await alice.waitForSelector(".archive a.chip.all");
  await alice.click(".archive a.chip:not(.all) >> nth=0");
  await alice.waitForSelector(".intro-card");
  if (!(await alice.locator(".day-head").textContent()).includes("jour passé")) fail("mention du jour passé");

  // 4. Bob renomme son profil et affiche son code de transfert
  await bob.goto(`${base}/settings`);
  await bob.fill("#pseudo", "Bob");
  await bob.click("form:has(#pseudo) button[type=submit]");
  await bob.waitForSelector("#pseudo-hint.ok");
  await bob.click("button:has-text('Show my transfer code')");
  await bob.waitForSelector("svg.qr");
  const secret = (await bob.locator("code.secret").textContent()).trim();
  await bob.screenshot({ path: `${shots}/b-settings.png`, fullPage: true });

  // 5. Troisième appareil vierge : le lien du QR code reprend le profil de Bob
  const ctxC = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "fr-FR" });
  const carol = await ctxC.newPage();
  watch(carol, "C");
  await carol.goto(`${base}/restore#${secret}`);
  await carol.waitForSelector(".big-line", { timeout: 15000 });
  if (!(await carol.locator(".big-line").textContent()).includes("Bob")) fail("profil récupéré");
  if (carol.url().includes(secret)) fail("le secret doit quitter la barre d'adresse");
  await carol.click("a.button.primary");
  await carol.waitForSelector(".result");
  log("Troisième appareil : profil de Bob repris, résultat du jour retrouvé");

  await alice.goto(base);
  await alice.waitForFunction(() => [...document.querySelectorAll(".ranking li")].some((li) => li.textContent.includes("Bob")));

  // entraînement : une grille moyenne finie, une nouvelle tout de suite, puis une 9 × 9 experte générée dans le navigateur
  await alice.goto(`${base}/practice/medium`);
  await alice.waitForSelector(".practice .keypad", { timeout: 30000 });
  const ps = await alice.evaluate(() => JSON.parse(localStorage.getItem("sudokurace:practice:medium")));
  const pcells = (i) => alice.locator(".practice .s-cell").nth(i);
  for (const i of [...ps.puzzle.grid].flatMap((ch, j) => (ch === "0" ? [j] : []))) {
    await pcells(i).click();
    await alice.keyboard.press(ps.puzzle.solution[i]);
  }
  await alice.waitForSelector(".practice .result");
  await alice.screenshot({ path: `${shots}/a-practice-done.png`, fullPage: true });
  // revenir sur une grille finie ne change pas son temps
  const practiceScore = () => alice.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("sudokurace:practice:medium")).solved));
  const kept = await practiceScore();
  await alice.waitForTimeout(1100);
  await alice.reload();
  await alice.waitForSelector(".practice .result");
  await alice.waitForTimeout(300);
  if (!kept || (await practiceScore()) !== kept) fail("temps d'entraînement changé en revenant");
  await alice.click(".practice .result button.primary");
  await alice.waitForFunction((id) => JSON.parse(localStorage.getItem("sudokurace:practice:medium")).id !== id && !document.querySelector(".practice .result"), ps.id, { timeout: 30000 });
  await alice.goto(`${base}/practice/expert`);
  await alice.waitForSelector(".practice .keypad", { timeout: 30000 });
  if ((await alice.locator(".practice .s-cell").count()) !== 81) fail("grille experte 9 × 9");
  await alice.screenshot({ path: `${shots}/a-practice-expert.png`, fullPage: true });
  log("Alice : image du résultat, face-à-face, entraînement (moyen fini, expert généré)");

  // deux onglets d'un nouveau joueur : le second reprend le profil du premier
  const ctxE = await browser.newContext({ locale: "fr-FR" });
  const [eve, eve2] = [await ctxE.newPage(), await ctxE.newPage()];
  for (const p of [eve, eve2]) {
    await p.goto(base);
    await p.waitForSelector(".intro-card");
  }
  await eve.click(".intro-card button");
  await eve.waitForSelector(".keypad");
  const eveSecret = await eve.evaluate(() => localStorage.getItem("sudokurace:secret"));
  await eve2.click("h1");
  await eve2.waitForSelector(".keypad");
  if ((await eve2.evaluate(() => localStorage.getItem("sudokurace:secret"))) !== eveSecret) fail("le second onglet a remplacé le profil");
  await ctxE.close();
  log("Eve : deux onglets, un seul profil");

  // 6. Dave, nouveau sur téléphone : tutoriel guidé, puis une grille passée en « chiffre d'abord »
  const ctxD = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "fr-FR" });
  const dave = await ctxD.newPage();
  watch(dave, "D");
  await dave.goto(base);
  await dave.waitForSelector(".intro-card .tutorial-prompt", { timeout: 15000 });
  await dave.click(".tutorial-prompt a");
  await dave.waitForSelector(".tutorial-play .s-cell.hint-target");
  await dave.screenshot({ path: `${shots}/d-tutorial.png`, fullPage: true });
  const tcells = (i) => dave.locator(".tutorial-play .s-cell").nth(i);
  for (const step of [1, 2]) {
    await dave.waitForFunction((n) => document.querySelector(".tutorial-say")?.textContent?.includes(`Étape ${n}`), step);
    const at = await dave.evaluate(() => [...document.querySelectorAll(".tutorial-play .s-cell")].findIndex((c) => c.classList.contains("hint-target")));
    await tcells(at).tap();
    await dave.click(`.tutorial-play .keypad .key >> nth=${Number(TUTORIAL.solution[at]) - 1}`);
  }
  await dave.waitForFunction(() => document.querySelector(".tutorial-say")?.textContent?.includes("Termine la grille"));
  const todo = await dave.evaluate(() => [...document.querySelectorAll(".tutorial-play .s-cell")].flatMap((c, i) => (c.querySelector(".s-digit") ? [] : [i])));
  for (const i of todo) {
    await tcells(i).tap();
    await dave.click(`.tutorial-play .keypad .key >> nth=${Number(TUTORIAL.solution[i]) - 1}`);
  }
  await dave.waitForSelector(".tutorial-say .ok");
  await dave.screenshot({ path: `${shots}/d-tutorial-done.png`, fullPage: true });
  log("Dave : tutoriel guidé (carré, case) puis fini");

  await dave.goto(`${base}/settings`);
  await dave.check("label.switch:has-text(\"Chiffre d'abord\") input");
  const past = [...puzzles.keys()].sort()[0];
  const P = puzzles.get(past);
  await dave.goto(`${base}/${past}`);
  await dave.waitForSelector(".intro-card");
  if ((await dave.locator(".tutorial-prompt").count()) !== 0) fail("plus d'invitation au tutoriel une fois fait");
  await dave.click(".intro-card button");
  await dave.waitForSelector(".keypad.digit-first");
  const pcell = (i) => dave.locator(".sudoku .s-cell").nth(i);
  for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    const where = [...P.grid].flatMap((ch, i) => (ch === "0" && P.solution[i] === String(d) ? [i] : []));
    if (!where.length) continue;
    await dave.click(`.keypad .key >> nth=${d - 1}`);
    if (d === 2) {
      // faire défiler en partant d'une case n'y écrit rien
      const box = await pcell(where[0]).boundingBox();
      const cdp = await ctxD.newCDPSession(dave);
      const at = (dy) => [{ x: box.x + box.width / 2, y: box.y + box.height / 2 - dy }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
      for (const dy of [20, 40, 60, 80]) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(dy) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await dave.waitForTimeout(200);
      if ((await pcell(where[0]).locator(".s-digit").count()) !== 0) fail("défiler a posé un chiffre");
      await pcell(where[0]).tap();
      await dave.screenshot({ path: `${shots}/d-digit-first.png` });
      await pcell(where[0]).tap(); // retoucher la case retire le chiffre
      if ((await pcell(where[0]).locator(".s-digit").count()) !== 0) fail("retoucher retire le chiffre");
    }
    for (const i of where) await pcell(i).tap();
  }
  await dave.waitForSelector(".result", { timeout: 10000 });
  log(`Dave : grille du ${past} finie en « chiffre d'abord »`);
  console.log("OK");
} finally {
  await browser.close();
}
