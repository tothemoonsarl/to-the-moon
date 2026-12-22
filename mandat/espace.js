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
    const s=el('div');
    s.append(el('h2','',T.perf),el('p','sous',T.perfSous),el('p','diff',T.diff));
    if(!f||!f.trades){s.append(el('p','sous',f?T.vide:T.indispo));return s}
    const c=el('div','chiffres');
    [[pc(f.pct),T.k.pct],[pc(f.moisPct),T.k.mois],[pc(f.reculMaxPct),T.k.recul],[String(f.trades),T.k.ops]].forEach(([v,l])=>{const d=el('div');d.append(el('b','',v),el('span','',l));c.append(d)});
    s.append(c);if(f.courbe&&f.courbe.length>1)s.append(courbe(f.courbe,T));
    const m=Object.keys(f.mens||{}).sort();
    if(m.length){const w=el('div','def'),t=el('table','mens'),h=el('tr'),l=el('tr');t.append(el('caption','',T.mens));
      m.slice(-12).forEach(k=>{h.append(el('th','',new Date(k+'-15').toLocaleDateString(loc,{month:'short',year:'numeric'})));l.append(el('td','',pc(f.mens[k])))});t.append(h,l);w.append(t);s.append(w)}
    const n=el('p','petit',T.notes+(f.majLe?` ${T.maj} ${jour(f.majLe)}.`:''));n.style.marginTop='24px';s.append(n);return s;
  }
  const liste=(l,c)=>{const u=el('ul',c);u.append(...l.map(x=>el('li','',x)));return u};
  const mandat=(T,D)=>{
    const p=el('div','piliers'),c=el('div','cartes'),z=[p,el('h2','',D.bref),c];
    p.append(...T.piliers.map(([b,x])=>{const d=el('div');d.append(el('b','',b),el('span','',x));return d}));
    c.append(...D.cartes.map(([b,x])=>{const d=el('div');d.append(el('h3','',b),el('p','',x));return d}));
    if(D.bio.length){const g=el('div','gerant');g.append(el('h2','',D.gerant),...D.bio.map(x=>el('p','',x)));z.push(g)}
    return z;
  };
  const conditions=(T,D,c)=>{
    const t=el('div','tuiles'),k=el('div','cond');
    t.append(...D.tuiles.map(([v,x])=>{const d=el('div');d.append(el('b','',v),el('span','',x));return d}));
    k.append(...c.groupes.map(([g,l])=>{const s=el('section'),dl=el('dl');l.forEach(([q,v])=>{const d=el('div');d.append(el('dt','',q),el('dd','',v));dl.append(d)});s.append(el('h3','',g),dl);return s}));
    return[el('h2','',T.ts),el('p','sous',T.tsSous),t,k];
  };
  const demarrage=D=>{
    const f=el('div','etapes');let n=0;
    D.phases.forEach(([t,l])=>{const o=el('ol');o.start=n+1;
      o.append(...l.map(([q,x,w,q2])=>{const i=el('li'),a=el('div'),m=el('div','meta');a.append(el('h4','',q),el('p','',x));m.append(el('b','',D.qui[w]),el('span','',q2));i.append(el('span','no',++n),a,m);return i}));
      const s=el('section');s.append(el('h3','',t),o);f.append(s)});
    const p=el('div','prepa');p.append(el('h3','',D.prepa),liste(D.pieces));
    return[el('h2','',D.etapes),el('p','sous',D.etapesSous),f,el('p','total',D.total),el('p','petit',D.delais),p];
  };
  const risques=(T,D)=>{
    const d=el('div','deux'),a=el('div'),b=el('div');
    a.append(el('h2','',T.risque),liste(T.risques,'risques'));b.append(el('h2','',D.jamais),liste(D.jamaisL,'risques'));d.append(a,b);return[d];
  };
  // Un thème à la fois. L'onglet ouvert suit d'une langue à l'autre, le temps de la visite.
  function choisir(id,focus){
    if(!$('t-'+id))id='mandat';
    document.querySelectorAll('#onglets button').forEach(b=>{const o=b.id==='t-'+id;b.setAttribute('aria-selected',o);b.tabIndex=o?0:-1;$('p-'+b.id.slice(2)).hidden=!o;if(o){if(focus)b.focus({preventScroll:true});const r=$('onglets');r.scrollLeft=b.offsetLeft-r.offsetLeft-16}});
    try{sessionStorage.setItem('mandat-onglet',id)}catch{}
    const h=$('onglets').parentNode,y=$('panneaux').getBoundingClientRect().top+scrollY-h.offsetHeight;if(scrollY>y)scrollTo(0,y);
  }
  function afficher({contenu:c,fiche:f}){
    const T=c.textes,D=c.dossier;
    $('kick').textContent=T.kick;$('h1').replaceChildren(T.h1+' ',el('em','',T.h2));
    $('mention').textContent=T.mention+' '+T.version+' '+c.version+'.';
    const P={mandat:mandat(T,D),conditions:conditions(T,D,c),demarrage:demarrage(D),resultats:[programme(f,T)],risques:risques(T,D)},ids=Object.keys(P);
    $('onglets').replaceChildren(...ids.map(id=>{const b=el('button','',D.onglets[id]);b.type='button';b.id='t-'+id;b.setAttribute('role','tab');b.setAttribute('aria-controls','p-'+id);b.onclick=()=>choisir(id);return b}));
    $('panneaux').replaceChildren(...ids.map(id=>{const s=el('section','bloc'),w=el('div','wrap');s.id='p-'+id;s.setAttribute('role','tabpanel');s.setAttribute('aria-labelledby','t-'+id);w.append(...P[id]);s.append(w);return s}));
    $('onglets').onkeydown=e=>{const i=ids.indexOf(e.target.id.slice(2)),d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d&&i>=0){e.preventDefault();choisir(ids[(i+d+ids.length)%ids.length],true)}};
    $('porte').hidden=true;$('dossier').hidden=false;$('sortir').hidden=false;
    let o='mandat';try{o=sessionStorage.getItem('mandat-onglet')||o}catch{}
    choisir(o);scrollTo(0,0);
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
