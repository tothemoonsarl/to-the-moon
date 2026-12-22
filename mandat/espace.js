// Espace privé : la page ne contient AUCUN texte du mandat (dépôt public). Tout arrive de
// /api/espace/contenu, une fois la session vérifiée par le serveur.
(function(){
  const $=id=>document.getElementById(id), L=document.documentElement.lang, M=JSON.parse($('mots').textContent), AP=window.__APERCU;
  const loc={fr:'fr-CH',en:'en-CH',de:'de-CH',it:'it-CH'}[L];
  const appel=async(geste,corps)=>{const r=await fetch('/api/espace/'+geste,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(corps||{})});return{ok:r.ok,statut:r.status,d:await r.json().catch(()=>({}))}};
  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
  const etat=(t,ko)=>{$('etat').textContent=t;$('etat').classList.toggle('ko',!!ko)};
  const porte=()=>{$('porte').hidden=false;$('dossier').hidden=true;$('sortir').hidden=true};
  const pc=(n,s=true)=>n==null?'—':(s&&n>0?'+':n<0?'−':'')+Math.abs(n).toLocaleString(loc,{minimumFractionDigits:2,maximumFractionDigits:2})+' %';
  const jour=t=>new Date(t).toLocaleDateString(loc,{day:'2-digit',month:'2-digit',year:'numeric'});

  function courbe(pts,T){
    const W=1000,H=240,tous=pts.flatMap(p=>[p[1],p[2]]),a=Math.min(...tous),z=Math.max(...tous),e=(z-a)||1,t0=pts[0][0],d=(pts.at(-1)[0]-t0)||1;
    const X=t=>((t-t0)/d*W).toFixed(1),Y=v=>(H-8-(v-a)/e*(H-16)).toFixed(1),li=(k,c,l)=>`<polyline fill="none" stroke="${c}" stroke-width="${l}" stroke-linejoin="round" vector-effect="non-scaling-stroke" points="${pts.map(p=>X(p[0])+','+Y(p[k])).join(' ')}"/>`;
    const g=el('div','graphe'),der=pts.at(-1),n=v=>v.toLocaleString(loc,{minimumFractionDigits:2,maximumFractionDigits:2});
    g.innerHTML=`<div class="leg"><span><i style="background:var(--ink)"></i>${T.prog} <b>${n(der[1])}</b></span><span><i style="background:var(--btc)"></i>${T.btc} <b>${n(der[2])}</b></span></div>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img"><line x1="0" x2="${W}" y1="${Y(100)}" y2="${Y(100)}" stroke="var(--rule)" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>${li(2,'var(--btc)',2)}${li(1,'var(--ink)',2.5)}</svg>
      <div class="axe"><span>${jour(t0)}</span><span>${T.base}</span><span>${jour(der[0])}</span></div>`;
    g.querySelector('svg').setAttribute('aria-label',`${T.prog} ${n(der[1])}, ${T.btc} ${n(der[2])}. ${T.base}.`);
    return g;
  }
  function programme(f,T){
    const s=$('programme');s.textContent='';
    s.append(el('h2','',T.perf),el('p','sous',T.perfSous),el('p','diff',T.diff));
    if(!f||!f.trades){s.append(el('p','sous',f?T.vide:T.indispo));return}
    const c=el('div','chiffres');
    [[pc(f.pct),T.k.pct],[pc(f.moisPct),T.k.mois],[pc(f.reculMaxPct),T.k.recul],[String(f.trades),T.k.ops]].forEach(([v,l])=>{const d=el('div');d.append(el('b','',v),el('span','',l));c.append(d)});
    s.append(c);if(f.courbe&&f.courbe.length>1)s.append(courbe(f.courbe,T));
    const m=Object.keys(f.mens||{}).sort();
    if(m.length){const w=el('div','def'),t=el('table','mens'),h=el('tr'),l=el('tr');t.append(el('caption','',T.mens));
      m.slice(-12).forEach(k=>{h.append(el('th','',new Date(k+'-15').toLocaleDateString(loc,{month:'short',year:'numeric'})));l.append(el('td','',pc(f.mens[k])))});t.append(h,l);w.append(t);s.append(w)}
    const n=el('p','petit',T.notes+(f.majLe?` ${T.maj} ${jour(f.majLe)}.`:''));n.style.marginTop='24px';s.append(n);
  }
  function afficher({contenu:c,fiche:f}){
    const T=c.textes;
    $('kick').textContent=T.kick;$('h1').replaceChildren(T.h1+' ',el('em','',T.h2));
    $('piliers').replaceChildren(...T.piliers.map(([b,x])=>{const d=el('div');d.append(el('b','',b),el('span','',x));return d}));
    $('ts').textContent=T.ts;$('tsSous').textContent=T.tsSous;
    $('cond').replaceChildren(...c.groupes.map(([g,l])=>{const s=el('section'),dl=el('dl');l.forEach(([k,v])=>{const d=el('div');d.append(el('dt','',k),el('dd','',v));dl.append(d)});s.append(el('h3','',g),dl);return s}));
    $('risque').textContent=T.risque;$('risques').replaceChildren(...T.risques.map(x=>el('li','',x)));
    $('mention').textContent=T.mention+' '+T.version+' '+c.version+'.';
    programme(f,T);
    $('porte').hidden=true;$('dossier').hidden=false;$('sortir').hidden=false;scrollTo(0,0);
  }
  async function ouvrir(){
    if(AP){afficher(AP[L]||AP);return true}
    const r=await appel('contenu',{langue:L});
    if(r.ok){afficher(r.d);return true}
    porte();if(r.statut!==401)etat(M.panne,true);return false;
  }
  $('entree').addEventListener('submit',async e=>{
    e.preventDefault();const b=$('envoyer');
    if(AP)return ouvrir();
    b.disabled=true;etat(M.envoi);
    try{const r=await appel('lien',{email:$('email').value,suisse:$('suisse').checked,langue:L});
      if(r.ok)etat(M.envoye);else etat(r.statut===429?M.trop:r.statut===400?M.saisie:M.panne,true)}
    catch{etat(M.panne,true)}
    b.disabled=false;
  });
  $('sortir').addEventListener('click',async()=>{if(!AP)await appel('sortir').catch(()=>{});porte();etat('')});
  // Le jeton du lien reçu est retiré de l'adresse avant tout le reste.
  (async()=>{
    if(AP)return porte();
    const j=(location.hash.match(/^#acces=(.+)$/)||[])[1];
    if(j)history.replaceState(null,'',location.pathname);
    try{
      if(j){const r=await appel('entrer',{jeton:j});if(!r.ok){porte();return etat(r.statut===401?M.expire:M.panne,true)}}
      await ouvrir();
    }catch{porte();etat(M.panne,true)}
  })();
})();
