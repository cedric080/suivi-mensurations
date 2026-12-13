(function(){
var VERSION="1.6.0",VDATE="11 décembre 2026";
var PFX="suivi-mensurations-u-";
var META=[];
function add(g,list){list.forEach(function(x){META.push({k:x[0],l:x[1],u:x[2]||"",d:x[3]==null?1:x[3],g:g})})}
add("Poids et IMC",[["weight","Poids","kg",2],["bmi","IMC",""]]);
add("Mensurations au mètre",[["waist","Tour de taille","cm"],["hips","Hanches","cm"],["chest","Poitrine","cm"],["arm","Bras","cm"],["thigh","Cuisse","cm"]]);
add("Composition (balance)",[["fat_kg","Masse grasse","kg"],["fat_pct","Taux de graisse","%"],["muscle_kg","Masse musculaire","kg"],["skel_kg","Muscle squelettique","kg"]]);
add("Santé (balance)",[["visc","Graisse viscérale (grade)","",0],["water_kg","Poids de l’eau","kg"],["bmr","Métabolisme de base","kcal",0],["body_age","Âge du corps","ans",0],["score","Score corporel","/100",0]]);
add("Détails (balance)",[["bone_kg","Masse osseuse","kg"],["protein_kg","Masse de protéines","kg"],["subfat_pct","Graisse sous-cutanée","%"],["asmi","ASMI","kg/m²"],["whr","Rapport taille/hanches","",2]]);
add("Graisse par membre",[["fat_la","Bras gauche","kg"],["fat_ra","Bras droit","kg"],["fat_tr","Tronc","kg"],["fat_ll","Jambe gauche","kg"],["fat_rl","Jambe droite","kg"]]);
add("Muscle par membre",[["mus_la","Bras gauche","kg"],["mus_ra","Bras droit","kg"],["mus_tr","Tronc","kg"],["mus_ll","Jambe gauche","kg"],["mus_rl","Jambe droite","kg"]]);
var FIELDS=META.filter(function(m){return m.k!=="bmi"}).map(function(m){return m.k});
var EXTRA=["Composition (balance)","Santé (balance)","Détails (balance)","Graisse par membre","Muscle par membre"];
var cfg=window.APP_CONFIG||{},sb=null,auth=null,db=null,user=null,pendingName="";
if(cfg.FIREBASE&&cfg.FIREBASE.apiKey&&window.firebase){try{window.firebase.initializeApp(cfg.FIREBASE);auth=window.firebase.auth();db=window.firebase.firestore();sb=true}catch(e){sb=null}}
var S,cur="weight",pendingDel=null,expanded=null,syncing=false,again=false;
var $=function(i){return document.getElementById(i)};
function blank(){S={height:"",name:"",entries:[],deleted:[],profDirty:false}}
function key(){return PFX+(user?user.id:"local")}
function load(){blank();try{var r=localStorage.getItem(key());if(r){var d=JSON.parse(r);if(d&&Array.isArray(d.entries)){S.height=cleanNum(d.height)||"";S.name=typeof d.name==="string"?d.name.slice(0,60):"";S.entries=d.entries.map(function(e){var o=cleanEntry(e);if(o&&e&&e.dirty)o.dirty=true;return o}).filter(Boolean);S.deleted=(Array.isArray(d.deleted)?d.deleted:[]).filter(okDate);S.profDirty=!!d.profDirty}}}catch(e){}}
function persist(){try{localStorage.setItem(key(),JSON.stringify(S))}catch(e){$("msg").textContent="Enregistrement impossible sur cet appareil."}}
function today(){var d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function fr(d){var p=d.split("-");return p[2]+"/"+p[1]+"/"+p[0]}
function num(v){var n=parseFloat(String(v).replace(",","."));return isNaN(n)?null:n}
function okDate(d){return typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)}
function cleanNum(v){var n=typeof v==="number"?v:(typeof v==="string"?parseFloat(v.replace(",",".")):NaN);return isFinite(n)?n:null}
function cleanEntry(x){if(!x||!okDate(x.date))return null;var o={date:x.date,note:typeof x.note==="string"?x.note.slice(0,200):""};FIELDS.forEach(function(k){o[k]=cleanNum(x[k])});return o}
function fn(n,d){var p=Math.pow(10,d==null?1:d);return (Math.round(n*p)/p).toString().replace(".",",")}
function esc(t){return String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}
function f1(n){return (Math.round(n*10)/10).toString().replace(".",",")}
function bmi(e){var h=num(S.height);if(!h||!e.weight)return null;var m=h/100;return e.weight/(m*m)}
function val(e,k){return k==="bmi"?bmi(e):(e[k]==null?null:e[k])}
function sorted(){return S.entries.slice().sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:0})}

function renderTabs(){$("metric").value=cur}
function renderChart(){
 var m=META.filter(function(x){return x.k===cur})[0],u=m.u?" "+m.u:"";
 var pts=sorted().map(function(e){return{d:e.date,v:val(e,cur)}}).filter(function(p){return p.v!=null});
 var st=$("stats"),ch=$("chart");
 if(cur==="bmi"&&!num(S.height)){st.innerHTML="";ch.innerHTML='<div class="empty">Renseignez votre taille (cm) dans une mesure pour calculer l’IMC.</div>';return}
 if(!pts.length){st.innerHTML="";ch.innerHTML='<div class="empty">Aucune valeur pour cet indicateur pour l’instant.</div>';return}
 var a=pts[0].v,z=pts[pts.length-1].v,diff=z-a;
 st.innerHTML='<div><b>'+fn(a,m.d)+u+'</b><span>Départ</span></div><div><b>'+fn(z,m.d)+u+'</b><span>Dernière mesure</span></div><div><b>'+(diff>0?"+":"")+fn(diff,m.d)+u+'</b><span>Variation</span></div>';
 if(pts.length<2){ch.innerHTML='<div class="empty">Ajoutez une deuxième mesure pour voir la courbe.</div>';return}
 var W=600,H=250,L=48,R=14,T=14,B=30;
 var vs=pts.map(function(p){return p.v}),mn=Math.min.apply(null,vs),mx=Math.max.apply(null,vs),ms=m.d>=2?0.1:1;
 if(mx-mn<ms){mn-=ms/2;mx+=ms/2}var pad=(mx-mn)*.12;mn-=pad;mx+=pad;
 var t0=new Date(pts[0].d).getTime(),t1=new Date(pts[pts.length-1].d).getTime(),span=(t1-t0)||1;
 function X(d){return L+(new Date(d).getTime()-t0)/span*(W-L-R)}
 function Y(v){return T+(1-(v-mn)/(mx-mn))*(H-T-B)}
 var s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Courbe : '+esc(m.l)+'">';
 for(var i=0;i<4;i++){var gv=mn+(mx-mn)*i/3,gy=Y(gv);
  s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+gy+'" y2="'+gy+'" stroke="var(--line)"/><text x="'+(L-6)+'" y="'+(gy+4)+'" text-anchor="end" font-size="11" fill="var(--muted)">'+fn(gv,m.d)+'</text>'}
 s+='<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" points="'+pts.map(function(p){return X(p.d).toFixed(1)+","+Y(p.v).toFixed(1)}).join(" ")+'"/>';
 pts.forEach(function(p){s+='<circle cx="'+X(p.d).toFixed(1)+'" cy="'+Y(p.v).toFixed(1)+'" r="4" fill="var(--accent)"><title>'+fr(p.d)+" : "+fn(p.v,m.d)+u+'</title></circle>'});
 s+='<text x="'+L+'" y="'+(H-8)+'" font-size="11" fill="var(--muted)">'+fr(pts[0].d)+'</text><text x="'+(W-R)+'" y="'+(H-8)+'" text-anchor="end" font-size="11" fill="var(--muted)">'+fr(pts[pts.length-1].d)+'</text></svg>';
 ch.innerHTML=s;
}
function renderHist(){
 var es=sorted().reverse(),h=$("hist");
 if(!es.length){h.innerHTML='<div class="empty">Votre historique apparaîtra ici.</div>';return}
 var t='<table><thead><tr><th>Date</th><th>Poids</th><th>Tour de taille</th><th>Graisse %</th><th>Muscle kg</th><th>IMC</th><th></th></tr></thead><tbody>';
 es.forEach(function(e){var b=bmi(e),open=expanded===e.date;
  function c(v){return '<td>'+(v==null?"–":fn(v))+'</td>'}
  t+='<tr><td><button class="lnk" data-det="'+e.date+'" aria-expanded="'+open+'">'+fr(e.date)+'</button></td>'+c(e.weight)+c(e.waist)+c(e.fat_pct)+c(e.muscle_kg)+c(b)+
   '<td><button data-id="'+e.date+'"'+(pendingDel===e.date?' class="sure">Confirmer':'>Supprimer')+'</button></td></tr>';
  if(open){var parts=META.filter(function(m){return m.k!=="bmi"&&e[m.k]!=null}).map(function(m){return esc(m.g.indexOf("par membre")>0?m.g+" – "+m.l:m.l)+" : "+fn(e[m.k],m.d)+(m.u?" "+m.u:"")});
   if(e.note)parts.push("Note : "+esc(e.note));
   t+='<tr><td colspan="7" style="text-align:left;white-space:normal;color:var(--muted)">'+(parts.join(" · ")||"Aucun détail")+'</td></tr>'}
 });
 h.innerHTML=t+'</tbody></table>';
 Array.prototype.forEach.call(h.querySelectorAll("button[data-det]"),function(b){b.onclick=function(){var d=b.getAttribute("data-det");expanded=expanded===d?null:d;renderHist()}});
 Array.prototype.forEach.call(h.querySelectorAll("button[data-id]"),function(b){b.onclick=function(){
  var id=b.getAttribute("data-id");
  if(pendingDel===id){S.entries=S.entries.filter(function(e){return e.date!==id});if(user)S.deleted.push(id);pendingDel=null;persist();render();sync()}
  else{pendingDel=id;renderHist()}}});
}
function buildMetric(){var sel=$("metric"),last="",og=null;
 META.forEach(function(m){if(m.g!==last){og=document.createElement("optgroup");og.label=m.g;sel.appendChild(og);last=m.g}
  var o=document.createElement("option");o.value=m.k;o.textContent=m.l;og.appendChild(o)});
 sel.onchange=function(){cur=sel.value;render()}}
function buildExtra(){var box=$("extra");
 EXTRA.forEach(function(g){var det=document.createElement("details"),sm=document.createElement("summary");sm.textContent=g;det.appendChild(sm);
  var gr=document.createElement("div");gr.className="grid sm";gr.style.marginTop="10px";
  META.filter(function(m){return m.g===g}).forEach(function(m){var d=document.createElement("div"),lb=document.createElement("label"),inp=document.createElement("input");
   lb.htmlFor="f-"+m.k;lb.textContent=m.l+(m.u?" ("+m.u+")":"");inp.id="f-"+m.k;inp.type="number";inp.step="any";inp.setAttribute("inputmode","decimal");
   d.appendChild(lb);d.appendChild(inp);gr.appendChild(d)});
  det.appendChild(gr);box.appendChild(det)})}
function fromUrl(){
 try{var q=new URLSearchParams(location.search);if(!q.toString())return;var got=[],al={poids:"weight",graisse:"fat_pct"};
  q.forEach(function(val,key){var k=al[key]||key;if(FIELDS.indexOf(k)<0)return;var v=num(val);if(v==null)return;
   if(k==="fat_pct"&&v>0&&v<=1)v=v*100;$("f-"+k).value=Math.round(v*100)/100;
   var m=META.filter(function(x){return x.k===k})[0];got.push(m.l)});
  var d=q.get("date");if(d&&/^\d{4}-\d{2}-\d{2}$/.test(d))$("f-date").value=d;
  if(got.length)$("msg").textContent="Valeurs reçues : "+got.join(", ")+". Vérifiez, puis enregistrez.";
  if(window.history&&history.replaceState)history.replaceState(null,"",location.pathname)}catch(e){}}
function renderBk(){$("bk").value=JSON.stringify({height:S.height,entries:S.entries.map(function(e){var o={};for(var k in e)if(k!=="dirty")o[k]=e[k];return o})})}
function render(){renderTabs();renderChart();renderHist();renderBk()}
function status(t){$("syncst").textContent=t}

/* ---- synchronisation (Firebase) ---- */
function tmo(p,ms){return Promise.race([p,new Promise(function(_,rej){setTimeout(function(){rej(new Error("timeout"))},ms)})])}
async function sync(){
 if(!sb||!user||!user.verified)return;
 if(syncing){again=true;return}
 syncing=true;status("Synchronisation…");
 try{
  if(!navigator.onLine)throw new Error("offline");
  var uref=db.collection("users").doc(user.id),mref=uref.collection("measurements");
  var batch=db.batch(),n=0,delSnap=S.deleted.slice();
  delSnap.forEach(function(d){batch.delete(mref.doc(d));n++});
  var dirty=S.entries.filter(function(e){return e.dirty}),snap=dirty.map(function(e){return JSON.stringify(e)});
  dirty.forEach(function(e){var r={date:e.date,note:e.note||"",updatedAt:Date.now()};FIELDS.forEach(function(k){r[k]=e[k]==null?null:e[k]});batch.set(mref.doc(e.date),r);n++});
  if(n){await tmo(batch.commit(),15000);
   S.deleted=S.deleted.filter(function(d){return delSnap.indexOf(d)<0});
   dirty.forEach(function(e,i){if(JSON.stringify(e)===snap[i])delete e.dirty})}
  var ps=await tmo(uref.get(),15000);
  var nm=S.name||user.name||"";
  if(S.profDirty||!ps.exists){await tmo(uref.set({prenom:nm,height_cm:num(S.height)},{merge:true}),15000);S.name=nm;S.profDirty=false}
  else{var pd=ps.data();S.height=cleanNum(pd.height_cm)||S.height;S.name=(typeof pd.prenom==="string"?pd.prenom.slice(0,60):"")||nm}
  var ms=await tmo(mref.orderBy("date").get(),15000);
  var keep=S.entries.filter(function(e){return e.dirty}),kd=keep.map(function(e){return e.date});
  var rem=ms.docs.map(function(d){var r=d.data(),x={date:r.date||d.id,note:r.note};FIELDS.forEach(function(k){x[k]=r[k]});return cleanEntry(x)})
   .filter(function(o){return o&&kd.indexOf(o.date)<0&&S.deleted.indexOf(o.date)<0});
  S.entries=rem.concat(keep);
  persist();render();showWho();$("f-height").value=S.height||"";
  var d=new Date();status("Synchronisé à "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"));
 }catch(e){persist();status("Hors connexion : vos mesures restent sur cet appareil et seront envoyées dès que possible.")}
 syncing=false;if(again){again=false;sync()}
}

/* ---- compte ---- */
function amsg(t){$("amsg").textContent=t}
function errFr(e){var c=(e&&e.code)||"";
 if(/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c))return "E-mail ou mot de passe incorrect.";
 if(c==="auth/email-already-in-use")return "Un compte existe déjà avec cet e-mail : connectez-vous.";
 if(c==="auth/weak-password")return "Mot de passe trop court (8 caractères minimum).";
 if(c==="auth/invalid-email")return "Adresse e-mail invalide.";
 if(c==="auth/too-many-requests")return "Trop d’essais, patientez un instant.";
 if(c==="auth/network-request-failed")return "Pas de connexion internet.";
 if(c==="auth/requires-recent-login")return "Pour votre sécurité, déconnectez-vous puis reconnectez-vous avant de réessayer.";
 if(c==="auth/user-disabled")return "Ce compte est désactivé.";
 if(c==="auth/operation-not-allowed")return "La connexion par e-mail n’est pas activée dans Firebase (Authentication > Mode de connexion).";
 return "Échec : "+((e&&e.message)||c)}
function norm(u){return u?{id:u.uid,email:u.email,name:u.displayName||"",verified:!!u.emailVerified}:null}
function showWho(){if(user)$("who").textContent="Connecté : "+(S.name?S.name+" ("+user.email+")":user.email)}
function enter(){
 var verified=!!(user&&user.verified),logged=!sb||verified;
 $("auth").hidden=!sb;$("auth-out").hidden=!!user;$("auth-in").hidden=!verified;$("auth-verif").hidden=!(user&&!verified);$("app").hidden=!logged;
 if(user&&!verified){$("v-mail").textContent=user.email;status("");return}
 if(!logged){status("");return}
 load();
 if(pendingName){S.name=pendingName;S.profDirty=true;persist();pendingName=""}
 $("f-height").value=S.height||"";showWho();render();sync();
}
$("a-in").onclick=async function(){
 var em=$("a-mail").value.trim(),pw=$("a-pass").value;
 if(!em||!pw){amsg("Saisissez votre e-mail et votre mot de passe.");return}
 amsg("Connexion…");
 try{var r=await auth.signInWithEmailAndPassword(em,pw);user=norm(r.user);$("a-pass").value="";amsg("");enter()}
 catch(e){amsg(errFr(e))}};
$("a-up").onclick=async function(){
 var em=$("a-mail").value.trim(),pw=$("a-pass").value,nmv=$("a-name").value.trim();
 if(!em||pw.length<8){amsg("Saisissez un e-mail et un mot de passe de 8 caractères minimum.");return}
 amsg("Création du compte…");
 try{var r=await auth.createUserWithEmailAndPassword(em,pw);
  if(nmv){try{await r.user.updateProfile({displayName:nmv})}catch(e){}}
  try{await r.user.sendEmailVerification()}catch(e){}
  user=norm(r.user);user.name=nmv;pendingName=nmv;$("a-pass").value="";amsg("");enter();amsg("Compte créé : un e-mail de confirmation vient d’être envoyé.")}
 catch(e){amsg(errFr(e))}};
$("a-reset").onclick=async function(){
 var em=$("a-mail").value.trim();
 if(!em){amsg("Saisissez d’abord votre e-mail, puis cliquez sur « Mot de passe oublié ».");return}
 try{await auth.sendPasswordResetEmail(em);amsg("Si un compte existe avec cet e-mail, un lien de réinitialisation vient d’être envoyé.")}
 catch(e){amsg(errFr(e))}};
$("a-sync").onclick=function(){sync()};
$("a-out").onclick=async function(){
 await sync();
 if(S.deleted.length||S.entries.some(function(e){return e.dirty})){amsg("Des mesures ne sont pas encore envoyées. Reconnectez-vous à internet avant de vous déconnecter.");return}
 try{localStorage.removeItem(key())}catch(e){}
 try{await auth.signOut()}catch(e){}
 user=null;blank();amsg("");status("");enter()};

$("v-ok").onclick=async function(){
 try{await auth.currentUser.reload();
  if(auth.currentUser.emailVerified){await auth.currentUser.getIdToken(true);user=norm(auth.currentUser);amsg("");enter()}
  else amsg("Adresse pas encore confirmée : cliquez sur le lien du message reçu, puis réessayez.")}
 catch(e){amsg(errFr(e))}};
$("v-resend").onclick=async function(){
 try{await auth.currentUser.sendEmailVerification();amsg("E-mail renvoyé à "+user.email+".")}catch(e){amsg(errFr(e))}};
$("v-out").onclick=async function(){try{await auth.signOut()}catch(e){}user=null;blank();amsg("");enter()};
$("d-go").onclick=async function(){
 var pw=$("d-pass").value,conf=$("d-conf").value.trim();
 if(conf!=="SUPPRIMER"){amsg("Tapez SUPPRIMER (en majuscules) pour confirmer.");return}
 if(!pw){amsg("Saisissez votre mot de passe.");return}
 if(!navigator.onLine){amsg("Une connexion internet est nécessaire pour supprimer le compte.");return}
 var b=$("d-go");b.disabled=true;amsg("Suppression en cours…");
 try{
  var cu=auth.currentUser;
  await cu.reauthenticateWithCredential(window.firebase.auth.EmailAuthProvider.credential(user.email,pw));
  var uref=db.collection("users").doc(user.id),snap=await uref.collection("measurements").get(),docs=snap.docs;
  for(var i=0;i<docs.length;i+=400){var bt=db.batch();docs.slice(i,i+400).forEach(function(d){bt.delete(d.ref)});await bt.commit()}
  await uref.delete();
  await cu.delete();
  try{localStorage.removeItem(key())}catch(e){}
  user=null;blank();$("d-pass").value="";$("d-conf").value="";enter();amsg("Votre compte et toutes vos données ont été supprimés.");
 }catch(e){amsg(errFr(e))}
 b.disabled=false};

/* ---- saisie ---- */
$("save").onclick=function(){
 var e={date:$("f-date").value||today(),note:$("f-note").value.trim(),dirty:true};
 FIELDS.forEach(function(k){e[k]=num($("f-"+k).value)});
 var h=num($("f-height").value);if(h&&h!==num(S.height)){S.height=h;S.profDirty=true}
 if(FIELDS.every(function(k){return e[k]==null})){$("msg").textContent="Saisissez au moins une valeur avant d’enregistrer.";return}
 var same=S.entries.filter(function(x){return x.date===e.date})[0];
 if(same){FIELDS.forEach(function(k){if(e[k]!=null)same[k]=e[k]});if(e.note)same.note=e.note;same.dirty=true;$("msg").textContent="Mesure du "+fr(e.date)+" mise à jour."}
 else{S.entries.push(e);$("msg").textContent="Mesure du "+fr(e.date)+" enregistrée."}
 S.deleted=S.deleted.filter(function(d){return d!==e.date});
 FIELDS.concat(["note"]).forEach(function(k){$("f-"+k).value="";$("f-"+k).classList.remove("lu")});
 persist();render();sync();
};
$("copy").onclick=function(){var t=$("bk");t.select();var ok=false;
 try{if(navigator.clipboard){navigator.clipboard.writeText(t.value);ok=true}}catch(e){}
 if(!ok){try{ok=document.execCommand("copy")}catch(e){}}
 $("bkmsg").textContent=ok?"Données copiées. Collez-les dans un fichier ou un message pour les garder.":"Sélectionnez le texte et copiez-le manuellement."};
$("imp").onclick=function(){
 try{var d=JSON.parse($("bk").value);if(!d||!Array.isArray(d.entries))throw 0;
  var cnt=0;
  d.entries.forEach(function(x0){var x=cleanEntry(x0);if(!x)return;cnt++;
   var same=S.entries.filter(function(e){return e.date===x.date})[0];
   if(same){FIELDS.forEach(function(k){if(x[k]!=null)same[k]=x[k]});if(x.note)same.note=x.note;same.dirty=true}
   else{x.dirty=true;S.entries.push(x)}});
  var hh=cleanNum(d.height);if(hh&&hh>50&&hh<260){S.height=hh;S.profDirty=true;$("f-height").value=hh}
  persist();render();sync();var ig=d.entries.length-cnt;$("bkmsg").textContent=cnt+" mesure(s) importée(s) et fusionnées."+(ig?" "+ig+" ignorée(s) : date ou format invalide.":"")}
 catch(e){$("bkmsg").textContent="Ce texte n’est pas une sauvegarde valide."}};

var RANGE={weight:[30,400],fat_kg:[1,300],fat_pct:[2,80],muscle_kg:[5,200],skel_kg:[3,120],visc:[1,60],water_kg:[5,200],bmr:[500,5000],body_age:[5,120],score:[0,150],bone_kg:[0.5,15],protein_kg:[1,60],subfat_pct:[1,80],asmi:[2,30],whr:[0.4,2]};
function parseReport(text,words,W){
 var out={},t=String(text).replace(/\r/g,"");
 function nb(s){return parseFloat(String(s).replace(",","."))}
 function grab(re){var m=t.match(re);return m?nb(m[1]):null}
 function row(re){var m=t.match(new RegExp("^"+re+"[^\\n]*","mi"));if(!m)return[];return m[0].split(/\s+/).filter(function(x){return /^\d+[.,]\d+$/.test(x)}).map(nb)}
 var dm=t.match(/Temps de test\s*:?\s*(\d{2})\/(\d{2})\/(\d{4})/);if(dm)out.date=dm[3]+"-"+dm[2]+"-"+dm[1];
 var hm=t.match(/Hauteur\s*:?\s*(\d{2,3})\s*cm/i);if(hm)out.height=+hm[1];
 var r;
 r=row("Poids\\s+\\d");if(r.length)out.weight=r[0];
 r=row("Masse grasse\\s+\\d");if(r.length){out.fat_kg=r[0];if(r.length>1)out.fat_pct=r[1]}
 r=row("Masse osseuse\\s+\\d");if(r.length)out.bone_kg=r[0];
 r=row("Masse de prot\\S*\\s+\\d");if(r.length)out.protein_kg=r[0];
 r=row("Poids de l.eau\\s+\\d");if(r.length)out.water_kg=r[0];
 r=row("Masse musculaire\\s+\\d");if(r.length)out.muscle_kg=r[0];
 r=row("Muscle squelettique\\s+\\d");if(r.length)out.skel_kg=r[0];
 var v;
 v=grab(/Grade de graisse visc\S*\s+(\d+)/i);if(v!=null)out.visc=v;
 v=grab(/Taux m\S*tabolique basal\s+(\d+)/i);if(v!=null)out.bmr=v;
 v=grab(/[ÂAÀ]ge du corps\s+(\d+)/i);if(v!=null)out.body_age=v;
 v=grab(/Graisse sous-cutan\S*\s+(\d+[.,]\d+)/i);if(v!=null)out.subfat_pct=v;
 v=grab(/ASMI\s+(\d+[.,]\d+)/);if(v!=null)out.asmi=v;
 v=grab(/WHR\s+(\d+[.,]\d+)/i);if(v!=null)out.whr=v;
 v=grab(/(\d{1,3})\s*\/\s*1\s*0\s*0\s*Points/i);if(v!=null){if(v>150)v=v%100;out.score=v}
 if(out.fat_pct==null&&out.fat_kg&&out.weight)out.fat_pct=Math.round(out.fat_kg/out.weight*1000)/10;
 // analyse segmentaire : positions des chiffres autour du schéma
 var ay=null,ey=null;
 words.forEach(function(w){if(ay==null&&/segmentaire/i.test(w.t))ay=w.y0;if(ey==null&&/^Plage$/i.test(w.t))ey=w.y0});
 var vals=[];
 words.forEach(function(w){
  if(!/^\d{1,2}[.,]\d$/.test(w.t))return;
  if(ay!=null&&w.y0<ay)return;if(ey!=null&&w.y0>ey)return;if(w.x0>W*0.62)return;
  var nx=words.filter(function(m){return m!==w&&m.x0>=w.x1-4&&m.x0-w.x1<80&&Math.abs(m.y0-w.y0)<25&&/^k/i.test(m.t)})[0];
  if(nx)vals.push({v:nb(w.t),x:w.x0,y:w.y0});
 });
 [["fat",0.14,function(x){return x<W*0.29}],["mus",0.43,function(x){return x>=W*0.29}]].forEach(function(col){
  var it=vals.filter(function(a){return col[2](a.x)}).sort(function(a,b){return a.y-b.y}),rows=[];
  it.forEach(function(a){var last=rows[rows.length-1];if(last&&Math.abs(last[0].y-a.y)<60)last.push(a);else rows.push([a])});
  if(rows.length!==3)return;
  var p=col[0]+"_",mid=W*col[1],tmp={};
  rows[0].forEach(function(a){tmp[p+(a.x<mid?"la":"ra")]=a.v});
  if(rows[1].length===1)tmp[p+"tr"]=rows[1][0].v;
  rows[2].forEach(function(a){tmp[p+(a.x<mid?"ll":"rl")]=a.v});
  // cohérence avec le total : un chiffre mal lu fait écarter toute la série
  var tot=out[col[0]==="fat"?"fat_kg":"muscle_kg"],ks=Object.keys(tmp),sum=ks.reduce(function(a,k){return a+tmp[k]},0);
  if(tot&&((ks.length===5&&Math.abs(sum-tot)/tot>0.15)||sum>tot*1.15))return;
  ks.forEach(function(k){out[k]=tmp[k]});
 });
 // contrôle de plausibilité
 Object.keys(out).forEach(function(k){var rg=RANGE[k];if(!rg&&/^(fat|mus)_(la|ra|tr|ll|rl)$/.test(k))rg=[0.1,100];if(rg&&(out[k]<rg[0]||out[k]>rg[1]))delete out[k]});
 return out;
}
var DOCHTML='<div class="doc"><span class="scan"></span></div>';
function checkSvg(){return '<svg class="chk" viewBox="0 0 52 52" width="40" height="40" aria-hidden="true"><circle class="c1" cx="26" cy="26" r="23"/><path class="c2" d="M15 27l8 8 15-17"/></svg>'}
function crossSvg(){return '<svg class="chk xx" viewBox="0 0 52 52" width="40" height="40" aria-hidden="true"><circle class="c1" cx="26" cy="26" r="23"/><path class="c2" d="M18 18l16 16M34 18l-16 16"/></svg>'}
function cardState(ids,mode,text,pct){
 var p=$(ids[0]),bar=$(ids[3]),i=bar.firstChild;
 p.className="prog on "+mode;$(ids[2]).textContent=text;
 if(p.dataset.m!==mode){p.dataset.m=mode;$(ids[1]).innerHTML=mode==="busy"?DOCHTML:(mode==="ok"?checkSvg():crossSvg())}
 if(mode==="busy"){if(pct==null){bar.classList.add("ind");i.style.width=""}else{bar.classList.remove("ind");i.style.width=pct+"%"}}
 else{bar.classList.remove("ind");i.style.width=mode==="ok"?"100%":"0%"}
}
function repState(m,t,p){cardState(["prog","pico","repst","pbar"],m,t,p)}
function pdfState(m,t,p){cardState(["xprog","xpico","xst","xbar"],m,t,p)}
var LOADED={};
function loadScript(src){return LOADED[src]||(LOADED[src]=new Promise(function(ok,ko){var sc=document.createElement("script");sc.src=src;sc.onload=ok;sc.onerror=function(){delete LOADED[src];ko(new Error("fichier "+src+" introuvable"))};document.head.appendChild(sc)}))}
function wordsOf(r){var words=[];(r.data.blocks||[]).forEach(function(b){(b.paragraphs||[]).forEach(function(p){(p.lines||[]).forEach(function(l){(l.words||[]).forEach(function(w){words.push({t:w.text,x0:w.bbox.x0,y0:w.bbox.y0,x1:w.bbox.x1,y1:w.bbox.y1})})})})});return words}
var SEG=["la","ra","tr","ll","rl"];
function segCount(o){return Object.keys(o).filter(function(k){return /^(fat|mus)_(la|ra|tr|ll|rl)$/.test(k)}).length}
function segOk(o,pre,tot){var ks=SEG.filter(function(x){return o[pre+"_"+x]!=null}),sum=ks.reduce(function(a,x){return a+o[pre+"_"+x]},0);return !tot||!((ks.length===5&&Math.abs(sum-tot)/tot>0.15)||sum>tot*1.15)}
async function ocrPage(worker,src,W,H){
 var r=await worker.recognize(src,{},{text:true,blocks:true}),words=wordsOf(r),res=parseReport(r.data.text,words,W);
 // 2e lecture, agrandie, des seuls schémas par membre, si des chiffres manquent
 if(segCount(res)<10){
  var ay=null,ey=null;words.forEach(function(w){if(ay==null&&/segmentaire/i.test(w.t))ay=w.y0;if(ey==null&&/^Plage$/i.test(w.t))ey=w.y0});
  if(ay!=null){
   var y0=Math.max(0,ay-30),h=Math.min(H-y0,(ey!=null?ey:ay+900)-y0+60),cw=Math.round(W*0.64),sc=2;
   var cv=document.createElement("canvas");cv.width=cw*sc;cv.height=Math.round(h*sc);var cx=cv.getContext("2d");cx.fillStyle="#fff";cx.fillRect(0,0,cv.width,cv.height);cx.imageSmoothingQuality="high";cx.drawImage(src,0,y0,cw,h,0,0,cv.width,cv.height);
   try{await worker.setParameters({tessedit_pageseg_mode:"11"});
    var r2=await worker.recognize(cv,{},{blocks:true}),seg2=parseReport("",wordsOf(r2),W*sc);
    ["fat","mus"].forEach(function(pre){
     var tot=res[pre==="fat"?"fat_kg":"muscle_kg"],n1=SEG.filter(function(x){return res[pre+"_"+x]!=null}).length,n2=SEG.filter(function(x){return seg2[pre+"_"+x]!=null}).length;
     if(n2>n1&&segOk(seg2,pre,tot))SEG.forEach(function(x){if(seg2[pre+"_"+x]!=null)res[pre+"_"+x]=seg2[pre+"_"+x];else delete res[pre+"_"+x]})});
   }catch(e){}
   try{await worker.setParameters({tessedit_pageseg_mode:"3"})}catch(e){}
  }
 }
 return res}
async function readReport(file){
 var btn=$("rep");btn.disabled=true;
 try{
  var isPdf=file.type==="application/pdf"||/\.pdf$/i.test(file.name||"");
  repState("busy","Préparation du lecteur…");
  await loadScript("tesseract.min.js");
  var simd=false;try{simd=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))}catch(e){}
  var base=new URL(".",location.href).href.replace(/\/$/,"");
  var worker=await Tesseract.createWorker("fra",1,{workerPath:base+"/worker.min.js",corePath:base+(simd?"/tesseract-core-simd-lstm.wasm.js":"/tesseract-core-lstm.wasm.js"),langPath:base,gzip:true,workerBlobURL:false,
   logger:function(m){if(m.status==="recognizing text"){var q=Math.round(m.progress*100);repState("busy","Lecture du rapport… "+q+" %",q)}}});
  var res={};
  if(isPdf){
   repState("busy","Ouverture de « "+(file.name||"PDF")+" »…");
   var pdfjs=window.__pdfjs||(window.__pdfjs=await import(base+"/pdf.min.js"));
   pdfjs.GlobalWorkerOptions.workerSrc=base+"/pdf.worker.min.js";
   var doc=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise,np=Math.min(doc.numPages,3);
   for(var pn=1;pn<=np;pn++){
    repState("busy","Lecture de la page "+pn+" sur "+np+"…");
    var pg=await doc.getPage(pn),vp0=pg.getViewport({scale:1}),sc=Math.min(2480/vp0.width,4096/vp0.height),vp=pg.getViewport({scale:sc});
    var cv=document.createElement("canvas");cv.width=Math.round(vp.width);cv.height=Math.round(vp.height);
    var cx=cv.getContext("2d");cx.fillStyle="#fff";cx.fillRect(0,0,cv.width,cv.height);
    await pg.render({canvasContext:cx,viewport:vp}).promise;
    res=await ocrPage(worker,cv,cv.width,cv.height);
    if(res.weight!=null||res.fat_kg!=null)break;
   }
  }else{
   repState("busy","Lecture de « "+(file.name||"l’image")+" »…");
   var url=URL.createObjectURL(file),img=await new Promise(function(ok,ko){var i=new Image();i.onload=function(){ok(i)};i.onerror=function(){ko(new Error("image illisible"))};i.src=url});
   var ic=document.createElement("canvas");ic.width=img.naturalWidth;ic.height=img.naturalHeight;var ix=ic.getContext("2d");ix.fillStyle="#fff";ix.fillRect(0,0,ic.width,ic.height);ix.drawImage(img,0,0);
   URL.revokeObjectURL(url);
   res=await ocrPage(worker,ic,ic.width,ic.height);
  }
  await worker.terminate();
  var n=0,missing=[];
  META.forEach(function(m){if(m.k==="bmi"||m.k==="waist"||m.k==="hips"||m.k==="chest"||m.k==="arm"||m.k==="thigh"||m.k==="weight")return;
   if(res[m.k]!=null){$("f-"+m.k).value=res[m.k];$("f-"+m.k).classList.add("lu");n++}else missing.push((m.g.indexOf("par membre")>0?m.g+" – ":"")+m.l)});
  if(res.weight!=null){$("f-weight").value=res.weight;$("f-weight").classList.add("lu");n++}
  if(res.date)$("f-date").value=res.date;
  if(res.height)$("f-height").value=res.height;
  Array.prototype.forEach.call(document.querySelectorAll("#extra details"),function(d){d.open=true});
  if(!n){repState("err","Aucune valeur reconnue : utilisez le rapport FitDays d’origine (image nette ou PDF), sans zoom ni recadrage.")}
  else{repState("ok",n+" valeurs lues"+(res.date?" (rapport du "+fr(res.date)+")":"")+". Les cases lues sont surlignées : vérifiez-les, puis cliquez sur « Enregistrer la mesure »."+(missing.length?" Non lues : "+missing.join(", ")+".":""))}
 }catch(e){repState("err","Lecture impossible : "+(e&&e.message?e.message:e))}
 btn.disabled=false;$("repf").value="";
}
document.addEventListener("input",function(e){if(e.target&&e.target.classList)e.target.classList.remove("lu")});
$("rep").onclick=function(){$("repf").click()};
$("repf").onchange=function(){if(this.files&&this.files[0])readReport(this.files[0])};

/* ---- vérification des fichiers ---- */
var FILES=[["index.html","m"],["app.js","v"],["config.js","m"],["sw.js","m"],["manifest.webmanifest"],["icon.svg"],["icon-192.png"],["icon-512.png"],["apple-touch-icon.png"],["firebase-app-compat.js"],["firebase-auth-compat.js"],["firebase-firestore-compat.js"],["tesseract.min.js"],["worker.min.js"],["tesseract-core-simd-lstm.wasm.js"],["tesseract-core-lstm.wasm.js"],["fra.traineddata.gz"],["pdf.min.js"],["pdf.worker.min.js"],["jspdf.umd.min.js"]];
function mm(v){return String(v).split(".").slice(0,2).join(".")}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
async function checkFiles(manual){
 var b=$("chk");
 if(manual){b.disabled=true;b.textContent="Vérification en cours…"}
 try{await checkRun(manual)}finally{b.disabled=false;b.textContent="Vérifier les fichiers de l’appli"}
}
async function checkRun(manual){
 var box=$(manual?"fcheckb":"fcheck"),rows={};
 function show(cls,html){box.className="alert"+(cls?" "+cls:"");box.innerHTML=html;box.hidden=false}
 if(location.protocol.indexOf("http")!==0){if(manual)show("","<b>Vérification impossible</b> : ouvrez l’appli depuis son adresse web.");return}
 if(!navigator.onLine){if(manual)show("","<b>Vérification impossible</b> hors connexion.");return}
 if(manual){
  show("ok",'<div class="vh" id="vh"><span class="spin"></span><b>Vérification en cours…</b></div><details open id="vdet"><summary>Détail des fichiers</summary><ul class="vl" id="vl"></ul></details>');
  var ul=$("vl");FILES.forEach(function(f){var li=document.createElement("li");li.innerHTML='<i class="st"></i>'+f[0];ul.appendChild(li);rows[f[0]]=li});
  box.scrollIntoView({block:"nearest",behavior:"smooth"});
 }
 function mark(name,state){var li=rows[name];if(!li)return;li.className=state==="busy"?"now":"";li.firstChild.className="st "+state}
 var bad=[],upd="",cfgBad="";
 if(!window.APP_CONFIG)cfgBad="config.js : illisible ou erreur de syntaxe (la configuration n’a pas été chargée)";
 else if(!(cfg.FIREBASE&&cfg.FIREBASE.apiKey))cfgBad="config.js : les valeurs Firebase sont vides";
 if(cfgBad)bad.push(cfgBad);
 else if(!window.firebase)bad.push("Les fichiers firebase-…-compat.js ne sont pas chargés");
 for(var i=0;i<FILES.length;i++){var f=FILES[i],why="";
  if(manual){mark(f[0],"busy");await sleep(110)}
  try{
   if(f[1]){
    var r=await fetch(f[0]+"?chk="+Date.now(),{cache:"no-store"});
    if(!r.ok)why=f[0]+" : fichier manquant";
    else{var t=await r.text();
     if(f[1]==="v"){var m=t.match(/var VERSION="([^"]+)"/);if(m&&m[1]!==VERSION)upd=m[1]}
     else{var m2=t.match(/app-version:\s*([0-9.]+)/);
      if(!m2)why=f[0]+" : version non reconnue (ancien fichier ?)";
      else if(mm(m2[1])!==mm(VERSION))why=f[0]+" : version "+m2[1]+" au lieu de "+mm(VERSION)}}
   }else{var h=await fetch(f[0],{method:"HEAD",cache:"no-store"});if(!h.ok)why=f[0]+" : fichier manquant"}
  }catch(e){why=f[0]+" : introuvable"}
  if(why)bad.push(why);
  if(manual)mark(f[0],(why||(f[0]==="config.js"&&cfgBad))?"ko":"ok");
 }
 var list=bad.map(function(x){return"<li>"+x+"</li>"}).join("");
 if(manual){
  var vh=$("vh"),vd=$("vdet");
  if(bad.length){box.className="alert";vh.innerHTML=crossSvg()+"<b>À vérifier sur GitHub</b>";vh.insertAdjacentHTML("afterend",'<ul class="rs">'+list+"</ul>")}
  else if(upd){vh.innerHTML=checkSvg()+"<span><b>Mise à jour disponible</b> (v"+esc(upd)+") : fermez complètement l’appli, puis rouvrez-la.</span>";vd.open=false}
  else{vh.innerHTML=checkSvg()+"<span><b>Tout est à jour</b> · version "+VERSION+" · "+FILES.length+" fichiers vérifiés</span>";vd.open=false}
  if(!bad.length)$("fcheck").hidden=true;
  setTimeout(function(){box.scrollIntoView({block:"nearest",behavior:"smooth"})},60);
  return;
 }
 if(bad.length)show("","<b>À vérifier sur GitHub</b><ul class='rs'>"+list+"</ul>");
 else if(upd)show("ok","<b>Mise à jour disponible</b> (v"+esc(upd)+") : fermez complètement l’appli, puis rouvrez-la.");
 else box.hidden=true;
}
$("chk").onclick=function(){checkFiles(true)};

/* ---- export CSV et rapport PDF ---- */
function exMsg(t){$("exmsg").textContent=t}
function saveBlob(name,blob){var u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(u);a.remove()},2000)}
function csvCell(v){if(v==null||v==="")return "";var t=typeof v==="number"?String(v).replace(".",","):String(v);if(typeof v!=="number"&&/^[=+\-@\t\r]/.test(t))t="'"+t;return /[";\n\r]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t}
function csvText(){
 var cols=META.filter(function(m){return m.k!=="bmi"}),head=["Date"].concat(cols.map(function(m){return (m.g.indexOf("par membre")>0?m.g+" - ":"")+m.l+(m.u?" ("+m.u+")":"")}),["IMC","Note"]);
 var rows=sorted().map(function(e){var b=bmi(e);return [e.date].concat(cols.map(function(m){return e[m.k]}),[b==null?null:Math.round(b*10)/10,e.note||""]).map(csvCell).join(";")});
 return "\ufeff"+[head.map(csvCell).join(";")].concat(rows).join("\r\n")+"\r\n"}
$("csvbtn").onclick=function(){
 if(!S.entries.length){exMsg("Aucune mesure à exporter.");return}
 saveBlob("mensurations_"+today()+".csv",new Blob([csvText()],{type:"text/csv;charset=utf-8"}));
 exMsg("Fichier CSV créé : "+S.entries.length+" mesure(s). Ouvrez-le avec Excel.")};
function series(k){return sorted().map(function(e){return{d:e.date,v:val(e,k)}}).filter(function(p){return p.v!=null})}
function svgToPng(svg,w,h){return new Promise(function(ok,ko){var img=new Image();img.onload=function(){var c=document.createElement("canvas");c.width=w;c.height=h;var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);ok(c.toDataURL("image/png"))};img.onerror=function(){ko(new Error("graphique"))};img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg)})}
function chartPng(m,pts){
 var W=600,H=320,L=58,R=18,T=46,B=36,vs=pts.map(function(p){return p.v}),mn=Math.min.apply(null,vs),mx=Math.max.apply(null,vs),ms=m.d>=2?0.1:1;
 if(mx-mn<ms){mn-=ms/2;mx+=ms/2}var pad=(mx-mn)*.12;mn-=pad;mx+=pad;
 var t0=new Date(pts[0].d).getTime(),t1=new Date(pts[pts.length-1].d).getTime(),span=(t1-t0)||1;
 function X(d){return L+(new Date(d).getTime()-t0)/span*(W-L-R)}
 function Y(v){return T+(1-(v-mn)/(mx-mn))*(H-T-B)}
 var f='font-family="Helvetica,Arial,sans-serif"',u=m.u?" ("+m.u+")":"";
 var s='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><rect width="'+W+'" height="'+H+'" fill="#fff"/>';
 s+='<text x="'+L+'" y="28" '+f+' font-size="19" font-weight="bold" fill="#241b4d">'+esc(m.l+u)+'</text>';
 for(var i=0;i<4;i++){var gv=mn+(mx-mn)*i/3,gy=Y(gv);s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+gy+'" y2="'+gy+'" stroke="#dcd8ee"/><text x="'+(L-8)+'" y="'+(gy+5)+'" text-anchor="end" '+f+' font-size="14" fill="#4a4568">'+fn(gv,m.d)+'</text>'}
 s+='<polyline fill="none" stroke="#5b43c4" stroke-width="3" stroke-linejoin="round" points="'+pts.map(function(p){return X(p.d).toFixed(1)+","+Y(p.v).toFixed(1)}).join(" ")+'"/>';
 pts.forEach(function(p){s+='<circle cx="'+X(p.d).toFixed(1)+'" cy="'+Y(p.v).toFixed(1)+'" r="4.5" fill="#5b43c4"/>'});
 var lp=pts[pts.length-1],pp=pts[pts.length-2],ly=pp.v>lp.v?Y(lp.v)+24:Y(lp.v)-10;s+='<text x="'+Math.min(X(lp.d),W-R)+'" y="'+ly+'" text-anchor="end" '+f+' font-size="15" font-weight="bold" fill="#241b4d">'+fn(lp.v,m.d)+'</text>';
 s+='<text x="'+L+'" y="'+(H-10)+'" '+f+' font-size="14" fill="#4a4568">'+fr(pts[0].d)+'</text><text x="'+(W-R)+'" y="'+(H-10)+'" text-anchor="end" '+f+' font-size="14" fill="#4a4568">'+fr(pts[pts.length-1].d)+'</text></svg>';
 return svgToPng(s,W*2,H*2)}
async function makePdf(){
 var es=sorted();
 if(!es.length){exMsg("Aucune mesure à mettre dans le rapport.");return}
 var btn=$("pdfbtn");btn.disabled=true;$("xact").hidden=true;exMsg("");window.__pdf=null;
 try{
  pdfState("busy","Préparation du rapport…");
  await loadScript("jspdf.umd.min.js");
  var doc=new window.jspdf.jsPDF({unit:"mm",format:"a4"}),PW=210,PH=297,M=15,y=M;
  function T(t,x,yy,o){doc.text(String(t),x,yy,o||{})}
  function need(hh){if(y+hh>PH-16){doc.addPage();y=M;return true}return false}
  function title(t){need(14);doc.setFont("helvetica","bold");doc.setFontSize(12);doc.setTextColor(36,27,77);T(t,M,y);y+=6}
  function unit(m){return m.u?" "+m.u:""}
  // en-tête
  doc.setFont("helvetica","bold");doc.setFontSize(19);doc.setTextColor(91,67,196);T("Suivi de mensurations",M,y+6);y+=13;
  doc.setFont("helvetica","normal");doc.setFontSize(10);doc.setTextColor(60);
  T("Rapport établi le "+fr(today())+(S.name?" - "+S.name:""),M,y);y+=5;
  T("Période : du "+fr(es[0].date)+" au "+fr(es[es.length-1].date)+" - "+es.length+" mesure"+(es.length>1?"s":"")+(num(S.height)?" - Taille : "+fn(num(S.height),0)+" cm":""),M,y);y+=4;
  doc.setDrawColor(200);doc.line(M,y,PW-M,y);y+=7;
  // synthèse
  title("Synthèse");
  var xs=[M,122,150,178,PW-M];
  function head(cols,rights){doc.setFont("helvetica","bold");doc.setFontSize(9);doc.setTextColor(90);cols.forEach(function(c,i){T(c,rights[i],y,i?{align:"right"}:{})});y+=2;doc.setDrawColor(200);doc.line(M,y,PW-M,y);y+=4.5}
  head(["Indicateur","Début","Dernière","Variation","%"],xs);
  var lastG="";
  META.forEach(function(m){var pts=series(m.k);if(!pts.length)return;
   if(need(10)){head(["Indicateur","Début","Dernière","Variation","%"],xs)}
   if(m.g!==lastG){lastG=m.g;doc.setFont("helvetica","bold");doc.setFontSize(9);doc.setTextColor(91,67,196);T(m.g,M,y);y+=5}
   var a0=pts[0].v,z=pts[pts.length-1].v,d=z-a0;
   doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(30);
   T(m.l,M+3,y);T(fn(a0,m.d)+unit(m),xs[1],y,{align:"right"});T(fn(z,m.d)+unit(m),xs[2],y,{align:"right"});
   if(pts.length>1){T((d>0?"+":"")+fn(d,m.d)+unit(m),xs[3],y,{align:"right"});if(a0)T((d>0?"+":"")+fn(d/a0*100,1)+" %",xs[4],y,{align:"right"})}
   else{T("-",xs[3],y,{align:"right"})}
   y+=5.2});
  y+=4;
  // courbes
  var want=["weight","bmi","waist","fat_pct","muscle_kg","visc"].filter(function(k){return series(k).length>=2});
  if(want.length){
   pdfState("busy","Création des courbes…",30);
   y+=2;need(62);title("Évolution");
   for(var i=0;i<want.length;i++){
    var m=META.filter(function(x){return x.k===want[i]})[0],png=await chartPng(m,series(want[i]));
    if(i%2===0){if(i>0)y+=54;if(y+52>PH-16){doc.addPage();y=M}}
    doc.addImage(png,"PNG",M+(i%2)*92,y,88,47);
    pdfState("busy","Création des courbes…",30+Math.round((i+1)/want.length*40));
   }
   y+=54;
  }
  // historique
  pdfState("busy","Mise en page de l’historique…",80);
  y+=4;need(36);title("Historique des mesures");
  var hk=["weight","bmi","waist","fat_pct","muscle_kg","visc"],hl=["Poids (kg)","IMC","Tour taille (cm)","Graisse (%)","Muscle (kg)","Visc."],hx=[M,62,84,112,138,164,PW-M];
  function hhead(){head(["Date"].concat(hl),hx)}
  hhead();
  es.slice().reverse().forEach(function(e){
   if(need(7)){hhead()}
   doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(30);T(fr(e.date),M,y);
   hk.forEach(function(k,i){var v=val(e,k),m=META.filter(function(x){return x.k===k})[0];T(v==null?"-":fn(v,m.d),hx[i+1],y,{align:"right"})});
   y+=5.2});
  // pied de page
  var n=doc.getNumberOfPages();
  for(var p=1;p<=n;p++){doc.setPage(p);doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(120);T("Page "+p+"/"+n+" - Document généré par l’appli Suivi de mensurations. Il ne remplace pas un avis médical.",M,PH-8)}
  window.__pdf={blob:doc.output("blob"),name:"rapport-mensurations-"+today()+".pdf"};
  pdfState("ok","Rapport prêt : "+n+" page"+(n>1?"s":"")+".");$("xact").hidden=false;
 }catch(e){pdfState("err","Création impossible : "+(e&&e.message?e.message:e))}
 btn.disabled=false;
}
$("pdfbtn").onclick=makePdf;
$("xshare").onclick=async function(){
 var f=window.__pdf;if(!f)return;
 try{var file=new File([f.blob],f.name,{type:"application/pdf"});
  if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:"Rapport de suivi de mensurations"});return}}
 catch(e){if(e&&e.name==="AbortError")return}
 saveBlob(f.name,f.blob)};

/* ---- démarrage ---- */
async function init(){
 $("ver").textContent="v"+VERSION;$("foot").textContent="Version "+VERSION+" · "+VDATE;
 $("sub").textContent=sb?"Une mesure par date, une courbe par indicateur. Vos données vous suivent sur tous vos appareils.":"Une mesure par date, une courbe par indicateur. Tout reste enregistré sur cet appareil.";
 $("f-date").value=today();
 buildMetric();buildExtra();fromUrl();
 if("serviceWorker" in navigator&&location.protocol==="https:"){try{navigator.serviceWorker.register("sw.js?v="+VERSION)}catch(e){}}
 if(sb){
  await new Promise(function(res){var un=auth.onAuthStateChanged(function(u){un();user=norm(u);res()},function(){res()})});
  if(user&&!user.verified&&navigator.onLine){try{await auth.currentUser.reload();if(auth.currentUser.emailVerified)await auth.currentUser.getIdToken(true);user=norm(auth.currentUser)}catch(e){}}
  window.addEventListener("online",sync);
  document.addEventListener("visibilitychange",function(){if(!document.hidden)sync()});
 }
 enter();
 setTimeout(function(){checkFiles(false)},1500);
}
init();
})();
