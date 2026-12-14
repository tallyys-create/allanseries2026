import shows from "./personagens.js?v=3";

const $ = id => document.getElementById(id);
const screens = ["welcome","question","results"];
let screen, scoreFile, scoreImageUrl, playerName, correctCount, level, questions, current, selected, revealed;
const input = $("query");
const folder = "assets/quizzes/personagens/";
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

const normalize = value => value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
const catalog = shows.flatMap(show => show.names.map(entry => {
  const [name,...aliases] = entry.split("|");
  const names = [name,...aliases];
  const titles = [show.title,...show.aliases];
  const terms = [...names,...titles];
  return {name,show,label:name+" ("+show.title+")", names:names.map(normalize),
    keys:[...new Set([...terms,...terms.flatMap(t=>t.split(/\s+/)),name+show.title].map(normalize).filter(Boolean))]};
}));

// A primeira opção é a resposta. As três seguintes entram em ambos os níveis de múltipla escolha.
const rounds = [
  ["cabelo castanho ondulado","Luna Valente","Violetta Castillo","Cléo Sertori","Daisy O'Brian","Bia Urquiza","Rory Gilmore","Tori Vega","Elena Gilbert"],
  ["mão com um anel","Isabel Conklin","Taylor Jewel","Ruby Bell","Sarah Cameron","Elena Gilbert","Lydia Beaufort","Kiara Carrera","Ámbar Smith"],
  ["cabelo claro e cacheado","Bruno","Jeremiah Fisher","Nick Nelson","Léo McCartney","JJ Maybank","Will Benjamin","Ricky Bowen","Charlie Spring"],
  ["tronco e ombros","James Beaufort","Garrett Graham","Conrad Fisher","Rafe Cameron","Jeremiah Fisher","Paxton Hall-Yoshida","Will Benjamin","Stefan Salvatore"]
].map(([detail,...names],i)=>({id:i+1,detail,options:names.map(name=>{
  const hits = catalog.filter(c=>c.name===name);
  if(hits.length!==1) throw Error("Confira o personagem "+name);
  return hits[0];
})}));

// Distância de edição com troca de letras vizinhas.
function distance(a,b) {
  let prev, row = Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const next=[i];
    for(let j=1;j<=b.length;j++){
      next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+Number(a[i-1]!==b[j-1]));
      if(i>1 && j>1 && a[i-1]===b[j-2] && a[i-2]===b[j-1]) next[j]=Math.min(next[j],prev[j-2]+1);
    }
    prev=row; row=next;
  }
  return row[b.length];
}

function rank(c,q) {
  if(c.names.includes(q)) return 0;
  if(c.keys.includes(q)) return 1;
  if(c.keys.some(k=>k.startsWith(q))) return 2;
  if(c.keys.some(k=>k.includes(q))) return 3;
  const limit=q.length>=7?2:q.length>=3?1:0;
  if(limit && c.keys.some(k=>k.length>=q.length-limit && distance(q,k.slice(0,q.length))<=limit)) return 4;
  return Infinity;
}

function choose(c) {
  selected=c;
  $("confirm").disabled=!c;
  if(level==="Difícil" && c) {
    input.value=c.label;
    $("choices").replaceChildren();
    $("matches").textContent="Sua escolha: "+c.label;
    $("confirm").focus();
  }
}

function options(items) {
  const box=$("choices");
  box.replaceChildren();
  for(const c of items) {
    const btn=document.createElement("button");
    btn.className="quiet";
    btn.setAttribute("aria-pressed","false");
    const sub=document.createElement("small");
    sub.textContent="("+c.show.title+")";
    btn.append(c.name," ",sub);
    btn.onclick=()=>{
      for(const b of box.children) b.setAttribute("aria-pressed",String(b===btn));
      choose(c);
    };
    box.append(btn);
  }
  box.scrollTop=0;
}

input.oninput=()=>{
  choose(null);
  const q=normalize(input.value);
  const hits=q?catalog.map(c=>({c,r:rank(c,q)})).filter(x=>isFinite(x.r))
    .sort((a,b)=>a.r-b.r||a.c.name.localeCompare(b.c.name,"pt")):[];
  options(hits.map(x=>x.c));
  $("matches").textContent=!q?"":hits.length?"Selecione uma sugestão para confirmar.":"Nenhum resultado. Tente outra grafia ou o nome da série.";
};
$("play").onkeydown=e=>{
  if(level!=="Difícil" || e.isComposing) return;
  if(e.target===input && e.key==="Enter"){
    e.preventDefault();
    if(selected) $("confirm").click();
    else $("choices").firstElementChild?.click();
  }
  if(e.target!==input && !$("choices").contains(e.target)) return;
  if(e.key==="ArrowDown" || e.key==="ArrowUp"){
    e.preventDefault();
    const next=e.target===input?$("choices").firstElementChild:e.key==="ArrowDown"?e.target.nextElementSibling:e.target.previousElementSibling||input;
    next?.focus();
  }
};

function updateScore(){
  $("live-score").textContent=correctCount+(correctCount===1?" acerto":" acertos");
}
function startRound(){
  const round=questions[current];
  revealed=false;
  choose(null);
  $("answer").hidden=true;
  $("play").hidden=false;
  $("round-label").textContent="Pergunta "+(current+1)+" de "+questions.length;
  $("round-progress").max=questions.length;
  $("round-progress").value=current+1;
  updateScore();
  $("mode").textContent="Nível "+level;
  $("flip").classList.remove("turned");
  $("hint").src=folder+"0-"+round.id+".png";
  $("hint").alt="Pista: "+round.detail;
  $("full").src=folder+"1-"+round.id+".png";
  $("full").setAttribute("aria-hidden","true");
  $("hint").removeAttribute("aria-hidden");
  const hard=level==="Difícil";
  $("search").hidden=!hard;
  input.value="";
  $("matches").textContent="";
  options(hard?[]:shuffle(round.options.slice(0,level==="Fácil"?4:8)));
  showScreen("question","question-title");
}

function reveal(guess){
  if(revealed || screen!=="question") return;
  revealed=true;
  const right=questions[current].options[0];
  const success=guess===right;
  if(success) correctCount++;
  updateScore();
  $("play").hidden=true;
  $("answer").hidden=false;
  $("flip").classList.add("turned");
  $("hint").setAttribute("aria-hidden","true");
  $("full").removeAttribute("aria-hidden");
  $("full").alt=right.label;
  $("verdict").dataset.correct=success;
  $("verdict").textContent=success?"✓ Você acertou!":guess?"Você errou!":"Você passou";
  $("reveal-title").textContent=right.name;
  $("series").textContent=right.show.title;
  $("cover").src="assets/series/"+right.show.id+"/poster.webp";
  $("cover").alt="Pôster de "+right.show.title;
  $("picked").textContent=guess?"Sua escolha: "+guess.label:"Você deixou esta pergunta em branco.";
  $("next-round").textContent=current+1===questions.length?"Ver resultado →":"Próxima pergunta →";
  window.scrollTo(0,0);
  $("reveal-title").focus({preventScroll:true});
}
$("confirm").onclick=()=>{if(selected) reveal(selected)};
$("skip").onclick=()=>reveal(null);
$("next-round").onclick=()=>{if(++current<questions.length) startRound();else showResults()};
$("start-form").onsubmit=e=>{
  e.preventDefault();
  level=e.target.elements.level.value;
  playerName=$("player-name").value.replace(/[\p{Cc}\p{Bidi_Control}]/gu,"").replace(/\s+/g," ").trim();
  questions=shuffle(rounds);
  current=correctCount=0;
  startRound();
};
$("round-count").textContent="Edição de teste · "+rounds.length+" perguntas";
$("restart").onclick=()=>{clearScoreCard();showScreen("welcome","welcome-title")};
$("share").onclick=shareScore;

function clearScoreCard() {
  if (scoreImageUrl) URL.revokeObjectURL(scoreImageUrl);
  scoreImageUrl = "";
  scoreFile = null;
  $("score-image").removeAttribute("src");
  $("score-preview").hidden = true;
  $("download-score").hidden = true;
  $("download-score").removeAttribute("href");
}

function renderScoreCard(result) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível");

  const backdrop = ctx.createLinearGradient(0, 0, 1080, 1080);
  backdrop.addColorStop(0, "#172d20");
  backdrop.addColorStop(.6, "#101a13");
  backdrop.addColorStop(1, "#36281c");
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, 1080, 1080);

  const glow = ctx.createRadialGradient(1000, 950, 0, 1000, 950, 740);
  glow.addColorStop(0, "#ff9c402b");
  glow.addColorStop(1, "#ff9c4000");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.strokeStyle = "#d8edc749";
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, 984, 984);

  function text(value, x, y, weight, size, color, maxWidth) {
    ctx.font = weight + " " + size + 'px "Outfit", Arial, sans-serif';
    while (ctx.measureText(value).width > maxWidth && size > 26) {
      size -= 2;
      ctx.font = weight + " " + size + 'px "Outfit", Arial, sans-serif';
    }
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, maxWidth);
  }

  ctx.textAlign = "left";
  text("ALLANWOODTV", 88, 136, 900, 40, "#fff8ed", 520);
  for (const [index, height] of [28, 56, 87, 50, 72, 36, 55, 25].entries()) {
    const x = 796 + index * 21;
    ctx.fillStyle = index % 3 === 2 ? "#ffb457" : "#a5ea9c";
    ctx.fillRect(x, 122 - height / 2, 10, height);
  }

  ctx.textAlign = "center";
  text("ACERTE O PERSONAGEM", 540, 286, 900, 70, "#fff8ed", 890);
  text("PELA PARTE DO CORPO", 540, 342, 800, 31, "#a5ea9c", 850);
  ctx.fillStyle = "#f0ffe71b";
  ctx.fillRect(110, 381, 860, 2);
  if (result.name) text(result.name, 540, 470, 800, 62, "#fff8ed", 845);
  text(result.correct + "/" + result.total, 540, 707, 900, 238, "#ffb457", 790);
  text("ACERTOS", 540, 766, 800, 35, "#ffcf91", 790);
  const count = "Nível " + result.level;
  text(count, 540, 875, 800, 51, "#a5ea9c", 850);
  text(new URL(".", result.link).href.replace(/^https?:\/\//, "").replace(/\/$/, ""),
    540, 970, 600, 29, "#b9c9ba", 845);
  return canvas;
}

function prepareScoreCard(result) {
  const share = $("share");
  share.disabled = true;
  const enableShare = () => { share.disabled = false; };
  try {
    // Prepara o PNG antes do clique para a abertura do compartilhamento nativo.
    renderScoreCard(result).toBlob((blob) => {
      if (screen !== "results") return;
      if (blob) {
        scoreFile = new File([blob], "placar-allanwoodtv.png", { type: "image/png" });
        scoreImageUrl = URL.createObjectURL(blob);
        $("score-image").src = scoreImageUrl;
        $("score-preview").hidden = false;
        $("download-score").href = scoreImageUrl;
        $("download-score").hidden = false;
      }
      enableShare();
    }, "image/png");
  } catch {
    enableShare();
  }
}

function quizLink() {
  return new URL(location.pathname, location.origin).href;
}

function showResults() {
  clearScoreCard();
  $("total").textContent = correctCount + "/" + questions.length;
  $("result-player").textContent = playerName;
  $("result-player").hidden = !playerName;
  $("accuracy").textContent = "Acertos · Nível " + level;
  $("share-status").textContent = "";
  $("share-copy").hidden = true;
  showScreen("results", "results-title");
  prepareScoreCard({ name: playerName, level, correct: correctCount, total: questions.length, link: quizLink() });
}

async function shareScore() {
  const link = quizLink();
  const title = "Acerte o Personagem pela Parte do Corpo · AllanWoodTV";
  const label = correctCount + " de " + questions.length + " no nível " + level;
  const lead = playerName ? playerName + " fez " : "Fiz ";
  const message = lead + label + " no quiz Acerte o Personagem pela Parte do Corpo do AllanWoodTV!";
  const payload = { title, text: message, url: link };
  const withImage = scoreFile && navigator.canShare?.({ files: [scoreFile] });

  if (navigator.share) {
    try {
      await navigator.share(withImage ? { ...payload, files: [scoreFile] } : payload);
      if (!withImage && scoreFile) $("share-status").textContent = "Use Baixar imagem para anexar o cartão também.";
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }

  const text = message + "\n" + link;
  try {
    await navigator.clipboard.writeText(text);
    $("share-status").textContent = scoreFile
      ? "Texto e link copiados. Use Baixar imagem para anexar o cartão."
      : "Pontuação copiada para compartilhar.";
  } catch {
    $("share-copy").value = text;
    $("share-copy").hidden = false;
    $("share-copy").select();
    $("share-status").textContent = "Copie o texto para compartilhar sua pontuação.";
  }
}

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

