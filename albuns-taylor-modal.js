/* Galeria automática da ficha musical, com a imagem como protagonista. */
(() => {
const app=window.TAYLOR_APP, $=id=>document.getElementById(id);
if(!app)return;
const dlg=$("albumDialog"),light=$("lightbox"),tracksDialog=$("tracklistDialog"),INTERVAL=5000;
let album=null,photos=[],slideIndex=0,timer=null,paused=false,activeTrackButton=null;

function stopSlideshow(){
 if(timer!==null){clearInterval(timer);timer=null;}
}
function startSlideshow(){
 stopSlideshow();
 if(photos.length>1&&dlg.open&&!document.hidden&&!paused&&!light.open){
   timer=setInterval(()=>setSlide(slideIndex+1),INTERVAL);
 }
}
function setSlide(index,{restart=false}={}){
 if(!photos.length)return;
 slideIndex=(index%photos.length+photos.length)%photos.length;
 const stage=$("galleryBody");
 stage.querySelectorAll(".era-slide").forEach((slide,i)=>{
   const active=i===slideIndex;
   slide.classList.toggle("is-active",active);
   slide.setAttribute("aria-hidden",String(!active));
 });
 const counter=stage.querySelector(".era-counter");
 if(counter)counter.textContent=String(slideIndex+1).padStart(2,"0")+" / "+String(photos.length).padStart(2,"0");
 const caption=stage.querySelector(".era-caption");
 if(caption)caption.textContent=photos[slideIndex].caption;
 const credit=stage.querySelector(".era-source");
 if(credit){
   const item=photos[slideIndex];
   credit.hidden=!item.source;
   if(item.source){
     credit.href=item.source;
     credit.textContent=item.kind||"Fonte da imagem";
   }
 }
 stage.querySelectorAll(".era-dot").forEach((dot,i)=>{
   dot.setAttribute("aria-pressed",String(i===slideIndex));
 });
 const progress=stage.querySelector(".era-progress");
 if(progress){
   progress.classList.remove("is-playing");
   // Reinicia a barra somente quando a foto efetivamente muda.
   void progress.offsetWidth;
   progress.classList.toggle("is-playing",!paused&&!light.open&&photos.length>1);
 }
 if(light.open)syncLightbox();
 if(restart)startSlideshow();
}
function syncLightbox(){
 if(!photos.length||!light.open)return;
 const item=photos[slideIndex];
 $("lightboxImage").src=item.src;
 $("lightboxImage").alt=item.caption+" · "+album.title;
 $("lightboxCaption").textContent=album.title+" — "+item.caption+" · "+(slideIndex+1)+" / "+photos.length;
}
function openFullscreen(){
 if(!photos.length)return;
 if(!light.open)light.showModal();
 syncLightbox();
 stopSlideshow();
 setSlide(slideIndex);
}
function gallery(a){
 const body=$("galleryBody");
 body.replaceChildren();
 photos=Array.isArray(window.TAYLOR_GALLERY?.[a.id])?[...window.TAYLOR_GALLERY[a.id]]:[];
 slideIndex=0;
 $("fullGallery").hidden=!photos.length;
 if(!photos.length){
   body.className="gallery-empty";
   const h=document.createElement("strong");h.textContent="Imagens em preparação";
   const p=document.createElement("p");p.textContent="Ainda não foi localizada imagem confiável desta era. A galeria será preenchida conforme forem importadas fotos oficiais.";
   body.append(h,p);
   return;
 }
 body.className="era-slideshow";
 body.setAttribute("aria-label","Apresentação automática das fotos da era "+a.title);
 const viewport=document.createElement("div");viewport.className="era-viewport";
 photos.forEach((item,i)=>{
   const slide=document.createElement("div");
   slide.className="era-slide"+(i===0?" is-active":"");
   slide.setAttribute("aria-hidden",String(i!==0));
   const blur=document.createElement("img");blur.className="era-backdrop";
   blur.src=item.src;blur.alt="";blur.setAttribute("aria-hidden","true");blur.draggable=false;
   const img=document.createElement("img");img.className="era-photo";
   img.src=item.src;img.alt="Foto da era "+a.title+": "+item.caption;
   img.loading=i<2?"eager":"lazy";img.decoding="async";img.draggable=false;
   img.onerror=()=>{slide.classList.add("era-broken");blur.style.display="none";img.style.display="none"};
   slide.append(blur,img);
   viewport.append(slide);
 });
 const footer=document.createElement("div");footer.className="era-overlay";
 const caption=document.createElement("strong");caption.className="era-caption";caption.textContent=photos[0].caption;
 const right=document.createElement("span");right.className="era-counter";
 right.textContent="01 / "+String(photos.length).padStart(2,"0");
 const source=document.createElement("a");source.className="era-source";
 source.target="_blank";source.rel="noopener noreferrer";source.hidden=true;
 const identification=document.createElement("div");identification.className="era-identification";
 identification.append(caption,source);footer.append(identification,right);
 if(photos.length>1){
   for(const [offset,label] of [[-1,"Imagem anterior"],[1,"Próxima imagem"]]){
     const arrow=document.createElement("button");arrow.type="button";
     arrow.className="era-arrow "+(offset===-1?"era-prev":"era-next");
     arrow.setAttribute("aria-label",label);
     arrow.textContent=offset===-1?"❮":"❯";
     arrow.onclick=()=>setSlide(slideIndex+offset,{restart:true});
     viewport.append(arrow);
   }
 }
 const progress=document.createElement("div");progress.className="era-progress";
 const fill=document.createElement("span");fill.className="era-progress-fill";progress.append(fill);
 body.append(viewport,footer,progress);
 if(photos.length>1){
   const controls=document.createElement("div");controls.className="era-controls";
   const dots=document.createElement("div");dots.className="era-dots";
   dots.setAttribute("aria-label","Escolher imagem da era");
   photos.forEach((_,i)=>{
     const dot=document.createElement("button");dot.type="button";dot.className="era-dot";
     dot.setAttribute("aria-label","Ver imagem "+(i+1));
     dot.onclick=()=>setSlide(i,{restart:true});dots.append(dot);
   });
   const play=document.createElement("button");play.type="button";play.className="btn era-play";
   const label=()=>{play.textContent=paused?"▶ Reproduzir":"⏸ Pausar";};
   label();
   play.onclick=()=>{paused=!paused;label();setSlide(slideIndex,{restart:true});};
   controls.append(dots,play);body.append(controls);
 }
 setSlide(0);
}
function closeTrackPreview({restoreFocus=false}={}){
 const button=activeTrackButton;
 activeTrackButton=null;
 if(button)button.setAttribute("aria-expanded","false");
 $("trackPreviewPlayer").replaceChildren();
 $("trackPreview").hidden=true;
 $("trackPreviewLink").removeAttribute("href");
 if(restoreFocus&&tracksDialog.open)button?.focus();
}
function trackUrl(edition,entry){
 const url=new URL(edition.url);
 if(entry){
   url.pathname=url.pathname.replace(/^\/[a-z]{2}\//i,"/"+entry.region+"/");
   url.searchParams.set("i",String(entry.id));
 }
 return url;
}
function openTrackPreview(title,edition,entry,button){
 if(activeTrackButton===button){
   closeTrackPreview({restoreFocus:true});
   return;
 }
 closeTrackPreview();
 activeTrackButton=button;
 button.setAttribute("aria-expanded","true");
 const link=trackUrl(edition,entry);
 $("trackPreviewLink").href=link.href;
 $("trackPreviewTitle").textContent=title;
 const player=document.createElement("iframe");
 player.title="Prévia no Apple Music: "+title;
 player.allow="autoplay *; encrypted-media *";
 link.hostname="embed.music.apple.com";
 link.searchParams.set("theme","dark");
 player.src=link.href;
 $("trackPreviewPlayer").replaceChildren(player);
 $("trackPreview").hidden=false;
 $("trackPreviewTitle").focus();
}
function renderTracklist(a){
 closeTrackPreview();
 const list=$("albumTracks");
 list.replaceChildren();
 const edition=window.TAYLOR_TRACK_PREVIEWS?.[a.id];
 for(const title of a.tracks.length?a.tracks:["Tracklist em revisão"]){
   const row=document.createElement("li");
   const label=document.createElement("span");
   label.className="track-name";
   label.textContent=title;
   row.append(label);
   const entry=edition?.tracks[title];
   if(entry?.preview){
     const button=document.createElement("button");
     button.type="button";button.className="btn track-preview-trigger";
     button.textContent="▶ Prévia";
     button.setAttribute("aria-label","Prévia de "+title);
     button.setAttribute("aria-controls","trackPreview");
     button.setAttribute("aria-expanded","false");
     button.onclick=()=>openTrackPreview(title,edition,entry,button);
     row.append(button);
   }else if(edition){
     const link=document.createElement("a");
     link.className="track-fallback";
     link.target="_blank";link.rel="noopener noreferrer";
     link.href=trackUrl(edition,entry).href;
     link.textContent=entry?"Ouvir faixa ↗":"Abrir álbum ↗";
     link.setAttribute("aria-label",entry
       ?"Ouvir "+title+" no Apple Music"
       :"Abrir "+a.title+" no Apple Music, prévia de "+title+" indisponível");
     row.append(link);
   }
   list.append(row);
 }
}

window.TAYLOR_OPEN=id=>{
 const a=app.byId[id];if(!a)return;
 stopSlideshow();if(light.open)light.close();
 album=a;photos=[];paused=false;
 if(tracksDialog.open)tracksDialog.close();
 $("albumName").textContent=a.title;
 $("albumEdition").textContent="TAYLOR SWIFT · "+(a.id.endsWith("-tv")?"TAYLOR'S VERSION":a.id==="anthology"||a.id==="encore"?"EDIÇÃO ESPECIAL":"ÁLBUM");
 $("albumYear").textContent=a.year;
 $("albumGenre").textContent=a.genre;
 $("albumTrackCount").textContent=a.tracks.length?a.tracks.length+" faixas":"Em revisão";
 $("albumMemo").textContent=a.memo;
 $("tracklistCount").textContent=String(a.tracks.length||"—")+" faixas";
 $("trackDialogTitle").textContent=a.title;
 $("trackDialogMeta").textContent=a.year+" · "+a.genre+" · "+a.tracks.length+" faixas";
 renderTracklist(a);
 const verdict=app.tiers.find(t=>t.id===app.getState()[a.id]);
 $("albumVerdict").textContent=verdict?.name||"Aguardando julgamento";
 const box=$("rankChoices");box.replaceChildren();
 [...app.tiers,{id:"",name:"Não classificado"}].forEach(t=>{
   const b=document.createElement("button");b.type="button";b.textContent=t.name;
   if((app.getState()[a.id]||"")===t.id)b.classList.add("selected");
   b.onclick=()=>{app.move(a.id,t.id);dlg.close();app.notice("Veredito atualizado!")};
   box.append(b);
 });
 let cover=$("albumCoverMini");
 if(!cover){
   cover=document.createElement("img");cover.id="albumCoverMini";cover.className="album-cover-mini";
   cover.width=72;cover.height=72;cover.alt="";cover.decoding="async";
   dlg.querySelector(".modal-head").prepend(cover);
 }
 cover.src="./assets/albuns/taylor-swift/"+encodeURIComponent(a.id)+"/poster.webp";
 gallery(a);
 if(!dlg.open)dlg.showModal();
 startSlideshow();
};
$("openTracklist").onclick=()=>{if(!tracksDialog.open)tracksDialog.showModal()};
$("closeTracklist").onclick=()=>tracksDialog.close();
$("closeTrackPreview").onclick=()=>closeTrackPreview({restoreFocus:true});
tracksDialog.addEventListener("click",e=>{if(e.target===tracksDialog)tracksDialog.close()});
tracksDialog.addEventListener("close",()=>{closeTrackPreview();if(dlg.open)$("openTracklist").focus()});
$("closeAlbum").onclick=()=>dlg.close();
$("fullGallery").onclick=openFullscreen;
$("lightboxClose").onclick=()=>light.close();
light.addEventListener("close",()=>{if(dlg.open)setSlide(slideIndex,{restart:true});});
$("galleryBody").addEventListener("keydown",event=>{
 if(photos.length<2)return;
 if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
   event.preventDefault();
   setSlide(slideIndex+(event.key==="ArrowLeft"?-1:1),{restart:true});
 }
});
$("prevPhoto").onclick=()=>setSlide(slideIndex-1,{restart:true});
$("nextPhoto").onclick=()=>setSlide(slideIndex+1,{restart:true});
light.addEventListener("keydown",e=>{
 if(e.key==="ArrowLeft"){e.preventDefault();setSlide(slideIndex-1,{restart:true})}
 if(e.key==="ArrowRight"){e.preventDefault();setSlide(slideIndex+1,{restart:true})}
});
const fullscreenImage=$("lightboxImage");
fullscreenImage.addEventListener("touchstart",e=>{
 if(e.touches.length===1)fullscreenImage.dataset.swipeX=e.touches[0].clientX;
},{passive:true});
fullscreenImage.addEventListener("touchend",e=>{
 const x=Number(fullscreenImage.dataset.swipeX);
 const delta=e.changedTouches[0]?.clientX-x;
 if(Math.abs(delta)>55)setSlide(slideIndex+(delta<0?1:-1),{restart:true});
},{passive:true});
dlg.addEventListener("close",()=>{stopSlideshow();if(light.open)light.close();if(tracksDialog.open)tracksDialog.close()});
document.addEventListener("visibilitychange",()=>{
 if(document.hidden)stopSlideshow();
 else if(dlg.open)startSlideshow();
});
})();