const SCORING = [
  { seconds: 5, points: 100 },
  { seconds: 10, points: 75 },
  { seconds: 20, points: 50 },
  { seconds: 30, points: 25 },
];
const MEDIA = new URL("assets/quizzes/aberturas-series/", document.baseURI);
const $ = (id) => document.getElementById(id);
const screens = ["welcome", "question", "reveal", "results"];
const lookup = new Map();
const titleOrder = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });
const normalize = (value) => String(value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "")
  .toLowerCase().replace(/[\p{P}\p{S}\s]+/gu, " ").trim();
const number = new Intl.NumberFormat("pt-BR");
const video = $("opening");
const rail = $("posters");

let registeredQuestions = [];
let catalog = [];
let questions = [];
let roundIndex = 0;
let score = 0;
let correctCount = 0;
let screen = "welcome";
let choice = null;
let longest = null;
let lastClip = null;
let audioContext = null;
let sound = null;
let soundRequest = 0;
let bufferPromise = null;

function configuredOptions(question) {
  const options = SCORING.filter(({ seconds }) => seconds <= question.audioSeconds);
  return options.length ? options : [{ seconds: question.audioSeconds, points: SCORING[0].points }];
}

function showScreen(id, heading) {
  screen = id;
  for (const name of screens) $(name).hidden = name !== id;
  window.scrollTo(0, 0);
  $(heading).focus({ preventScroll: true });
}

function shuffle(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

async function read(url, format) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Falha ao carregar os dados do quiz.");
  return format === "json" ? response.json() : response.text();
}

async function loadQuiz() {
  $("retry").hidden = true;
  $("load-message").textContent = "Carregando as rodadas…";
  $("start").disabled = true;
  try {
    const [data, seriesPage] = await Promise.all([
      read(new URL("perguntas.json", MEDIA), "json"),
      read("series-2026-publico.html", "text"),
    ]);
    // O catálogo oficial continua na página de Séries, também usada pelo importador de imagens.
    const catalogueJSON = seriesPage.match(/const DEFAULT_SHOWS=(\[[\s\S]*?\n\]);/)?.[1];
    if (!catalogueJSON || !Array.isArray(data)) throw new Error("Dados do catálogo indisponíveis.");
    catalog = JSON.parse(catalogueJSON).map((item) => ({
      id: item.id,
      title: item.title,
      poster: item.image,
      search: normalize([item.title, ...(item.aliases ?? [])].join(" ")),
    })).sort((a, b) => titleOrder.compare(a.title, b.title));
    lookup.clear();
    for (const item of catalog) lookup.set(item.id, item);
    const validFile = (value, suffix) => typeof value === "string" && /^[a-z0-9-]+\.[a-z0-9]+$/i.test(value) && value.endsWith(suffix);
    if (!data.length || new Set(data.map((q) => q.answerId)).size !== data.length || data.some((q) =>
      !lookup.has(q.answerId) || !validFile(q.audio, ".mp3") || !validFile(q.video, ".mp4")
      || !Number.isFinite(q.audioSeconds) || q.audioSeconds <= 0)) {
      throw new Error("Há rodadas com arquivos ou séries inválidos.");
    }
    registeredQuestions = data;
    $("round-count").textContent = `Edição de teste · ${data.length} rodadas`;
    $("load-message").textContent = "";
    $("start").disabled = false;
  } catch {
    $("load-message").textContent = "Não foi possível carregar o quiz.";
    $("retry").hidden = false;
  }
}

function renderRules() {
  for (const { seconds, points } of SCORING) {
    const item = document.createElement("div");
    const duration = document.createElement("dt");
    const value = document.createElement("dd");
    duration.textContent = `${seconds} s`;
    value.textContent = `${points} pts`;
    item.append(duration, value);
    $("score-key").append(item);
  }
}

function startGame() {
  if (!registeredQuestions.length) return;
  questions = shuffle(registeredQuestions);
  roundIndex = 0;
  score = 0;
  correctCount = 0;
  startRound();
}

function stopClip() {
  soundRequest += 1;
  if (sound) {
    const previous = sound;
    sound = null;
    previous.stop();
  }
}

function stopOpening() {
  video.pause();
  video.removeAttribute("src");
  video.load();
}

function startRound() {
  stopClip();
  stopOpening();
  choice = longest = lastClip = bufferPromise = null;
  const question = questions[roundIndex];
  $("round-label").textContent = `Pergunta ${roundIndex + 1} de ${questions.length}`;
  $("live-score").textContent = `${number.format(score)} pts`;
  $("round-progress").max = questions.length;
  $("round-progress").value = roundIndex + 1;
  $("audio-progress").value = 0;
  $("audio-progress").max = 1;
  $("audio-status").textContent = "Escolha um tempo para ouvir.";
  $("search").value = "";
  $("repeat").disabled = true;
  $("point-status").textContent = "Ouça um trecho para liberar a resposta.";
  $("durations").replaceChildren(...configuredOptions(question).map(durationButton));
  updateChoice();
  showScreen("question", "question-title");
  drawPosters();
}

function durationButton(option) {
  const button = document.createElement("button");
  const length = document.createElement("strong");
  const prize = document.createElement("small");
  button.type = "button";
  button.className = "quiet duration";
  button.dataset.seconds = option.seconds;
  button.setAttribute("aria-pressed", "false");
  length.textContent = option.seconds < 5 ? "Trecho todo" : `▶ ${option.seconds} s`;
  prize.textContent = `${option.points} pts`;
  button.append(length, prize);
  button.addEventListener("click", () => playClip(option));
  return button;
}

function getBuffer(question) {
  if (!bufferPromise) {
    bufferPromise = fetch(new URL(question.audio, MEDIA)).then((response) => {
      if (!response.ok) throw new Error("Trecho indisponível");
      return response.arrayBuffer();
    }).then((data) => audioContext.decodeAudioData(data));
  }
  return bufferPromise;
}

async function playClip(option) {
  stopClip();
  const serial = soundRequest;
  const question = questions[roundIndex];
  $("audio-status").textContent = "Preparando o trecho…";
  $("audio-progress").value = 0;
  try {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!audioContext) audioContext = new Context();
    await audioContext.resume();
    if (serial !== soundRequest || screen !== "question") return;
    const buffer = await getBuffer(question);
    if (serial !== soundRequest || screen !== "question") return;

    const source = audioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(audioContext.destination);
    const start = audioContext.currentTime;
    const length = Math.min(buffer.duration, option.seconds);
    source.start(start, 0, length);
    sound = source;
    lastClip = option;
    if (!longest || option.seconds > longest.seconds) longest = option;
    $("repeat").disabled = false;
    $("point-status").textContent = `Esta resposta vale ${longest.points} pontos.`;
    $("audio-status").textContent = option.seconds >= 5 ? `Tocando ${option.seconds} s…` : "Tocando o trecho completo…";
    for (const button of $("durations").children) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.seconds) === option.seconds));
    }
    updateChoice();

    const tick = () => {
      if (sound !== source) return;
      $("audio-progress").value = Math.min(1, (audioContext.currentTime - start) / length);
      requestAnimationFrame(tick);
    };
    source.onended = () => {
      source.disconnect();
      if (sound !== source) return;
      sound = null;
      $("audio-progress").value = 1;
      $("audio-status").textContent = "Trecho concluído.";
    };
    tick();
  } catch {
    if (serial !== soundRequest || screen !== "question") return;
    bufferPromise = null;
    $("audio-status").textContent = "Não deu para tocar o áudio. Escolha o trecho novamente.";
  }
}

function makeCard(show) {
  const button = document.createElement("button");
  const poster = document.createElement("span");
  const image = document.createElement("img");
  const fallback = document.createElement("span");
  const label = document.createElement("span");
  button.type = "button";
  button.className = "card";
  button.dataset.id = show.id;
  button.setAttribute("aria-pressed", String(choice?.id === show.id));
  poster.className = "poster";
  image.alt = "";
  image.loading = "lazy";
  image.decoding = "async";
  image.addEventListener("error", () => {
    if (show.poster && !image.dataset.external) {
      image.dataset.external = "true";
      image.src = show.poster;
    } else {
      image.hidden = true;
    }
  });
  image.src = `assets/series/${encodeURIComponent(show.id)}/poster.webp`;
  fallback.textContent = label.textContent = show.title;
  fallback.setAttribute("aria-hidden", "true");
  label.className = "card-name";
  poster.append(image, fallback);
  button.append(poster, label);
  button.addEventListener("click", () => {
    choice = show;
    updateChoice();
  });
  return button;
}

function updateChoice() {
  for (const button of rail.children) button.setAttribute("aria-pressed", String(button.dataset.id === choice?.id));
  $("selection").textContent = choice ? `Sua escolha: ${choice.title}` : "Nenhuma série selecionada.";
  $("confirm").disabled = !choice || !longest;
}

function drawPosters() {
  const words = normalize($("search").value).split(/\s+/).filter(Boolean);
  const matches = catalog.filter((show) => words.every((word) => show.search.includes(word)));
  rail.replaceChildren(...matches.map(makeCard));
  rail.scrollLeft = 0;
  $("no-results").hidden = matches.length > 0;
  updateArrows();
}

function updateArrows() {
  $("previous-cards").disabled = rail.scrollLeft <= 1;
  $("next-cards").disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1;
}

function reveal() {
  if (screen !== "question" || !choice || !longest) return;
  stopClip();
  const current = questions[roundIndex];
  const answer = lookup.get(current.answerId);
  const isCorrect = choice.id === answer.id;
  const points = isCorrect ? longest.points : 0;
  score += points;
  correctCount += Number(isCorrect);
  $("verdict").textContent = isCorrect ? "Você acertou!" : "Você errou!";
  $("verdict").dataset.correct = String(isCorrect);
  $("reveal-title").textContent = answer.title;
  $("answer-detail").textContent = isCorrect
    ? `Maior trecho ouvido: ${longest.seconds < 5 ? "trecho completo" : longest.seconds + " s"}.`
    : `Sua escolha: ${choice.title}.`;
  $("earned").textContent = `+${points} pts`;
  $("next-round").textContent = roundIndex === questions.length - 1 ? "Ver pontuação →" : "Próxima pergunta →";
  $("video-status").hidden = true;
  video.src = new URL(current.video, MEDIA).href;
  showScreen("reveal", "reveal-title");
  video.play().catch(() => {
    if (screen === "reveal" && questions[roundIndex] === current) {
      $("video-status").textContent = "Toque no vídeo para assistir à abertura.";
      $("video-status").hidden = false;
    }
  });
}

function showResults() {
  const points = document.createElement("span");
  points.textContent = " pts";
  $("total").replaceChildren(number.format(score), points);
  $("accuracy").textContent = `${correctCount} de ${questions.length} aberturas acertadas`;
  $("share-status").textContent = "";
  $("share-copy").hidden = true;
  showScreen("results", "results-title");
}

async function shareScore() {
  const link = new URL(location.pathname, location.origin).href;
  const message = `Fiz ${number.format(score)} pontos e acertei ${correctCount} de ${questions.length} aberturas no quiz Aberturas de Séries do AllanWoodTV!`;
  if (navigator.share) {
    try {
      await navigator.share({ title: "Aberturas de Séries · AllanWoodTV", text: message, url: link });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  const text = `${message}\n${link}`;
  try {
    await navigator.clipboard.writeText(text);
    $("share-status").textContent = "Pontuação copiada para compartilhar.";
  } catch {
    $("share-copy").value = text;
    $("share-copy").hidden = false;
    $("share-copy").select();
    $("share-status").textContent = "Copie o texto para compartilhar sua pontuação.";
  }
}

$("retry").addEventListener("click", loadQuiz);
$("start").addEventListener("click", startGame);
$("repeat").addEventListener("click", () => { if (lastClip) playClip(lastClip); });
$("search").addEventListener("input", drawPosters);
$("previous-cards").addEventListener("click", () => rail.scrollBy({ left: -rail.clientWidth * .85, behavior: "smooth" }));
$("next-cards").addEventListener("click", () => rail.scrollBy({ left: rail.clientWidth * .85, behavior: "smooth" }));
rail.addEventListener("scroll", updateArrows, { passive: true });
window.addEventListener("resize", () => { if (screen === "question") updateArrows(); });
$("confirm").addEventListener("click", reveal);
video.addEventListener("playing", () => { $("video-status").hidden = true; });
video.addEventListener("error", () => {
  if (screen !== "reveal" || !video.getAttribute("src")) return;
  $("video-status").textContent = "O vídeo não carregou. Você ainda pode seguir no quiz.";
  $("video-status").hidden = false;
});
$("next-round").addEventListener("click", () => {
  stopOpening();
  roundIndex += 1;
  if (roundIndex < questions.length) startRound();
  else showResults();
});
$("restart").addEventListener("click", startGame);
$("share").addEventListener("click", shareScore);
$("fullscreen").hidden = !document.fullscreenEnabled;
$("fullscreen").addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $("fullscreen").hidden = true;
  }
});
document.addEventListener("fullscreenchange", () => {
  const label = document.fullscreenElement ? "Sair da tela cheia" : "Tela cheia";
  $("fullscreen").querySelector("span").textContent = label;
  $("fullscreen").setAttribute("aria-label", label);
});

renderRules();
loadQuiz();

