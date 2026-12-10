(() => {
const albums=window.TAYLOR_ALBUMS, byId=Object.fromEntries(albums.map(a=>[a.id,a]));
const tiers=[
{id:"repeat",name:"Dono do Repeat",color:"#a7e18d",description:"Obra-prima. Eu ouviria sem parar!"},
{id:"hinos",name:"Hino atrás de Hino",color:"#f1c46e",description:"Quase tudo aqui é música favorita."},
{id:"fone",name:"No Meu Fone",color:"#e9ae75",description:"Gostei, e sempre volto a ouvir."},
{id:"momentos",name:"Tem Seus Momentos",color:"#c89dcb",description:"Algumas faixas salvam o álbum."},
{id:"pular",name:"Dá pra Pular",color:"#9badd0",description:"Poucas músicas prendem minha atenção."},
{id:"skip",name:"Skip sem Dó",color:"#b1b9b8",description:"Não funcionou para mim."}];
const host=document.documentElement.dataset.mode==="allan";
if(host&&sessionStorage.getItem("allanwoodtv-host-session-v1")!=="yes"){location.replace("./index.html?acesso=allan&tier=albuns");return;}
const key="allanwoodtv-taylor-2026-"+(host?"allan":"publico");
let state={};try{state=JSON.parse(localStorage.getItem(key)||"{}");}catch{}
let order={};try{order=JSON.parse(localStorage.getItem(key+"-order")||"{}")||{};}catch{}
const initialized=Object.keys(order).length>0;
if(!initialized)for(const t of tiers)order[t.id]=albums.filter(a=>state[a.id]===t.id).map(a=>a.id);
let history=[];
const $=id=>document.getElementById(id);
const tierFor=id=>state[id]||"";
const normalize=value=>String(value).normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
function renderCatalogue(){
 const pool=$("pool"),query=normalize($("albumSearch").value).trim().split(/\s+/).filter(Boolean);
 const unsettled=albums.filter(a=>!tierFor(a.id));
 const shown=unsettled.filter(a=>query.every(word=>normalize([a.title,a.year].join(" ")).includes(word)));
 pool.replaceChildren(...shown.map(card));
 $("poolCount").textContent=query.length?shown.length+(shown.length===1?" álbum encontrado":" álbuns encontrados"):unsettled.length+" restantes";
 if(!shown.length){
   const empty=document.createElement("p");
   empty.className="album-empty";
   empty.textContent=query.length?"Nenhum álbum encontrado.": "Todos os álbuns foram julgados.";
   pool.append(empty);
 }
}
$("albumSearch").addEventListener("input",renderCatalogue);
function snap(){return {state:{...state},order:JSON.parse(JSON.stringify(order))}}
function save(){localStorage.setItem(key,JSON.stringify(state));localStorage.setItem(key+"-order",JSON.stringify(order));render();}
function move(id,tier,beforeId){if(!byId[id]||!(tier===""||tiers.some(t=>t.id===tier)))return;
 const old=tierFor(id),current=order[tier]||[];
 if(old===tier&&beforeId===id)return;
 if(old===tier&&beforeId==null&&current.at(-1)===id)return;
 if(old===""&&tier==="")return;
 history.push(snap());
 Object.keys(order).forEach(t=>order[t]=order[t].filter(x=>x!==id));
 if(tier){state[id]=tier;if(!order[tier])order[tier]=[];
  const index=beforeId?order[tier].indexOf(beforeId):-1;
  if(index>=0)order[tier].splice(index,0,id);else order[tier].push(id);
 }else delete state[id];save();
}
function card(a){const el=document.createElement("button");el.className="album";el.type="button";el.draggable=true;el.dataset.id=a.id;el.title="Ver "+a.title;el.style.setProperty("--album",a.color);el.innerHTML='<span class="album-art"><span class="art-fallback"></span><span class="badge-year"></span></span><span class="album-title"></span>';el.querySelector(".art-fallback").textContent=a.title;el.querySelector(".badge-year").textContent=a.year;el.querySelector(".album-title").textContent=a.title;
el.setAttribute("aria-label","Abrir ficha de "+a.title);
el.addEventListener("click",()=>window.TAYLOR_OPEN(a.id));
const img=document.createElement("img");img.alt="Capa de "+a.title;img.loading="lazy";img.decoding="async";img.width=700;img.height=700;
img.draggable=false;img.onerror=()=>{img.remove();el.classList.add("cover-missing");};
img.src="./assets/albuns/taylor-swift/"+encodeURIComponent(a.id)+"/poster.webp";
el.querySelector(".album-art").prepend(img);return el;}
function render(){const board=$("board");board.replaceChildren();for(const [i,t] of tiers.entries()){const row=document.createElement("div");row.className="tier";row.innerHTML='<div class="tier-label"><small class="tier-number"></small><b class="tier-name"></b><span class="tier-count"></span></div><div class="tier-body"><p class="tier-description"></p><div class="tier-dock"></div></div>';row.querySelector(".tier-label").style.background=t.color;row.querySelector(".tier-number").textContent="VEREDITO "+String(i+1).padStart(2,"0");row.querySelector(".tier-name").textContent=t.name;row.querySelector(".tier-description").textContent=t.description;const dock=row.querySelector(".tier-dock");const items=albums.filter(a=>tierFor(a.id)===t.id).sort((a,b)=>{const pos=order[t.id]||[];const ai=pos.indexOf(a.id),bi=pos.indexOf(b.id);return (ai<0?999:ai)-(bi<0?999:bi)});row.querySelector(".tier-count").textContent=items.length+" "+(items.length===1?"álbum":"álbuns");if(!items.length){const hint=document.createElement("span");hint.className="hint";hint.textContent="Arraste álbuns para cá";dock.append(hint);}items.forEach(a=>dock.append(card(a)));board.append(row);}renderCatalogue();const done=albums.filter(a=>tierFor(a.id)).length;$("doneCount").textContent=done;$("leftCount").textContent=albums.length-done;}
window.TAYLOR_APP={albums,byId,tiers,getState:()=>state,getOrder:()=>JSON.parse(JSON.stringify(order)),getOrdered:(tier)=>{const ids=order[tier]||[];return [...albums.filter(a=>state[a.id]===tier)].sort((a,b)=>{const x=ids.indexOf(a.id),y=ids.indexOf(b.id);return (x<0?999:x)-(y<0?999:y)})},move,render,notice:msg=>{const n=$("notice");n.textContent=msg;n.hidden=false;setTimeout(()=>n.hidden=true,2300)}};
$("undoBtn").onclick=()=>{if(history.length){const last=history.pop();state=last.state;order=last.order;save();}else window.TAYLOR_APP.notice("Nada para desfazer.")};
$("resetBtn").onclick=()=>{if(confirm("Zerar o ranking desta versão?")){history.push(snap());state={};order={};save()}};
render();
})();