'use strict';
/* London – leere Hülle. Alle Inhalte kommen aus einer Datei, die auf dem Gerät importiert wird. */
const main = document.querySelector('main'), PRE = 'london-';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lade = (k, d) => { try { return JSON.parse(localStorage.getItem(PRE + k)) ?? d; } catch { return d; } };
const zufall = a => a[Math.floor(Math.random() * a.length)];
/* Eigene Icons, ein Strichstil: 64er-Raster, Linie 3, eine gefüllte Fläche als Akzent */
const HERZ = 'M0 7C-6 2.5-8-.5-8-3.5A4.2 4.2 0 0 1 0-5.5 4.2 4.2 0 0 1 8-3.5C8-.5 6 2.5 0 7z';
const herz = (x, y, g = 1, k = 'f', d = 0) => `<path class="${k}" transform="translate(${x} ${y}) rotate(${d}) scale(${g})" d="${HERZ}"/>`;
const ICONS = {
  // Kerze mit Herz im Schein
  abend: `<path class="z" d="M23 32h18v22H23z"/><path d="M23 54V35c0-2 1.5-3 3-3h12c1.5 0 3 1 3 3v19M14 54h36M32 32v-5M23 38c3 0 3 6 6 6s3-6 6-6 3 3 6 3"/><path class="f" d="M32 27c-4.5 0-7-3-7-6.5 0-5 5-7.5 7-14.5 2 7 7 9.5 7 14.5 0 3.5-2.5 6.5-7 6.5z"/><path d="M14 20l-5-2M50 20l5-2M17 9l-3-4M47 9l3-4"/>`,
  // Zwei Karten, die vordere mit Herz
  karten: `<rect class="z" x="11" y="13" width="27" height="38" rx="5" transform="rotate(-13 24 32)"/><rect x="26" y="13" width="28" height="40" rx="5" style="fill:var(--kachel,#4a101d)" transform="rotate(9 40 33)"/>${herz(40, 33.5, 1.05, 'f', 9)}`,
  // Zwei verschlungene Ringe mit Herz
  galerie: `<circle class="z" cx="23" cy="39" r="15"/><circle cx="41" cy="39" r="15"/>${herz(32, 13, 1.05)}`,
  // Würfel mit Herzen als Augen
  wuerfel: `<rect class="z" x="12" y="12" width="40" height="40" rx="10" transform="rotate(-10 32 32)"/>${herz(20.5, 24.5, .62, 'f', -10)}${herz(32, 32.5, .62, 'f', -10)}${herz(43.5, 40.5, .62, 'f', -10)}`,
  // Zwei Herzen, die Schnittmenge ist gefüllt
  abgleich: `<defs><clipPath id="hz"><path transform="translate(24 33) scale(2.3)" d="${HERZ}"/></clipPath></defs><g clip-path="url(#hz)">${herz(41, 33, 2.3)}</g><path transform="translate(24 33) scale(2.3)" vector-effect="non-scaling-stroke" d="${HERZ}"/><path transform="translate(41 33) scale(2.3)" vector-effect="non-scaling-stroke" d="${HERZ}"/>`
};
const icon = n => `<svg class="icon" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
const LEER = { p: null, erg: null, fav: [], war: [], weg: [], filter: {}, hitze: 1, ort: false };
let D = lade('inhalt', null), S = { ...LEER, ...lade('stand', {}) };
let G = null, W = null, Q = null, B = null, uhr = null, toastT, wach = null;

function sichern() {
  try { localStorage.setItem(PRE + 'stand', JSON.stringify(S)); }
  catch { toast('Speichern hat nicht geklappt. Ist der Speicher voll?'); }
}
function toast(t) {
  const e = document.querySelector('#toast'); e.textContent = t; e.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 3500);
}
function zeige(html, farbe = 'f-abend', neu = true) {
  uhrStopp(); main.className = farbe; main.innerHTML = html;
  if (neu) { scrollTo(0, 0); const h = main.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
}
const kopf = (rechts = '', a = 'start', t = 'Zurück') => `<div class="top"><button class="leise" data-a="${a}">‹ ${t}</button>${rechts}</div>`;
const andere = g => g === 'f' ? 'm' : 'f';
const text = (t, a) => esc(t).replaceAll('{A}', esc(S.p[a])).replaceAll('{B}', esc(S.p[andere(a)]));

/* 'ja' | 'vielleicht' | 'nein'. Ohne Abgleich bleibt alles mit Thema draußen. */
function erlaubt(th, b) {
  const w = (th || []).map(t => S.erg?.[t.replace('{b}', b)] || 'nein');
  return w.includes('nein') ? 'nein' : w.includes('vielleicht') ? 'vielleicht' : 'ja';
}

/* ---------- Bildschirm anlassen ---------- */
async function wachhalten() { try { if (!wach) { wach = await navigator.wakeLock.request('screen'); wach.addEventListener('release', () => { wach = null; }); } } catch { } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && (G || W)) wachhalten(); });

/* ---------- Timer ---------- */
let ton = null;
function uhrStopp() { clearInterval(uhr); uhr = null; }
const zeit = s => s < 60 ? s + ' Sek.' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' Min.';
const uhrHtml = s => s ? `<button class="uhr" data-a="uhr" data-s="${Number(s)}"><i></i><span>${zeit(Number(s))} starten</span></button>` : '';
function uhrStart(b) {
  const s = Number(b.dataset.s), sp = b.querySelector('span'), bal = b.querySelector('i');
  if (uhr) { uhrStopp(); sp.textContent = zeit(s) + ' starten'; bal.style.transform = 'scaleX(0)'; return; }
  try { ton ??= new (window.AudioContext || window.webkitAudioContext)(); ton.resume(); } catch { }
  const ende = Date.now() + s * 1000;
  const tick = () => {
    const r = Math.max(0, ende - Date.now());
    sp.textContent = r ? zeit(Math.ceil(r / 1000)) : 'Zeit ist um'; bal.style.transform = `scaleX(${1 - r / (s * 1000)})`;
    if (!r) { uhrStopp(); gong(); }
  };
  uhr = setInterval(tick, 200); tick();
}
function gong() {
  try {
    const o = ton.createOscillator(), g = ton.createGain(), t = ton.currentTime;
    o.frequency.value = 392; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6);
    o.connect(g).connect(ton.destination); o.start(t); o.stop(t + 1.7);
  } catch { }
}

/* ---------- Inhaltsdatei ---------- */
function pruefe(d) {
  const arr = (x, f) => Array.isArray(x) && x.length > 0 && x.every(f), str = x => typeof x === 'string' && x.trim() !== '';
  const th = x => x.th === undefined || (Array.isArray(x.th) && x.th.every(str));
  if (d?.format !== 'london-inhalte') return 'Das ist keine Inhaltsdatei für London.';
  if (!d.titel || !['abend', 'karten', 'galerie', 'wuerfel'].every(k => str(d.titel[k]?.name) && str(d.titel[k]?.info))) return 'In der Datei fehlen die Titel.';
  if (!arr(d.themen, t => str(t.id) && str(t.name))) return 'In der Datei stimmt etwas bei „themen“ nicht.';
  if (!arr(d.stufen, s => Number.isInteger(s.id) && str(s.name) && (s.hinweis === undefined || str(s.hinweis)))) return 'In der Datei stimmt etwas bei „stufen“ nicht.';
  const ids = d.stufen.map(s => s.id), bek = d.themen.map(t => t.id);
  const kennt = x => th(x) && (x.th || []).every(t => t.includes('{b}') ? ['f', 'm'].every(g => bek.includes(t.replace('{b}', g))) : bek.includes(t));
  const falsch = Array.isArray(d.karten) ? d.karten.findIndex(k => !(str(k.t) && ids.includes(k.s) && kennt(k) && [undefined, 'f', 'm'].includes(k.wer))) : 0;
  if (falsch >= 0) return `Karte ${falsch + 1} in der Datei ist fehlerhaft.`;
  if (!ids.every(i => d.karten.some(k => k.s === i))) return 'Mindestens eine Stufe hat keine Karten.';
  if (d.kartenProStufe !== undefined && !(Number.isInteger(d.kartenProStufe) && d.kartenProStufe > 0)) return '„kartenProStufe“ muss eine ganze Zahl sein.';
  if (!arr(d.abend, a => str(a.name) && (a.galerie === true || arr(a.stufen, i => ids.includes(i))))) return 'In der Datei stimmt etwas bei „abend“ nicht.';
  if (!arr(d.filter, f => str(f.feld) && str(f.name) && f.werte && typeof f.werte === 'object')) return 'In der Datei stimmt etwas bei „filter“ nicht.';
  const g = Array.isArray(d.galerie) ? d.galerie.findIndex(x => !(Number.isInteger(x.nr) && str(x.name) && str(x.text) && d.filter.every(f => f.werte[x[f.feld]]))) : 0;
  if (g >= 0 || !d.galerie.length) return `Eintrag ${g + 1} bei „galerie“ ist fehlerhaft.`;
  if (new Set(d.galerie.map(x => x.nr)).size !== d.galerie.length) return 'Bei „galerie“ ist eine Nummer doppelt vergeben.';
  if (d.bildUrl !== undefined && !(str(d.bildUrl) && d.bildUrl.startsWith('https://'))) return 'Die Bildadresse in der Datei ist ungültig.';
  const w = d.wuerfel;
  if (!w || !['aktion', 'ziel', 'ort'].every(k => arr(w[k], x => str(x.t) && kennt(x))) || !arr(w.dauer, x => Number(x) > 0) || !arr(w.hitze, str)
    || !(w.paare || []).every(x => str(x.aktion) && str(x.ziel) && kennt(x))) return 'In der Datei stimmt etwas bei „wuerfel“ nicht.';
  return '';
}
async function importiere(f) {
  let d; try { d = JSON.parse(await f.text()); } catch { return toast('Die Datei lässt sich nicht lesen. Ist es die richtige?'); }
  const fehler = pruefe(d); if (fehler) return toast(fehler);
  try { localStorage.setItem(PRE + 'inhalt', JSON.stringify(d)); } catch { return toast('Der Speicher auf dem Handy reicht nicht aus.'); }
  const neueThemen = S.erg && d.themen.some(t => !(t.id in S.erg));
  D = d; navigator.storage?.persist?.().catch(() => { });
  A.start(); toast(neueThemen ? 'Inhalte geladen. Es gibt neue Themen, macht den Abgleich noch einmal.' : 'Inhalte geladen.');
}
const dateiKnopf = t => `<label><input type="file" data-datei><span class="btn pri">${t}</span></label>`;

/* ---------- Spielverlauf ---------- */
function pfad(abend) {
  if (!abend) return D.stufen.filter(s => !s.nurAbend).map((s, i) => ({ st: s.id, halt: i }));
  return D.abend.flatMap((a, i) => a.galerie ? [{ gal: true, halt: i }] : a.stufen.map(st => ({ st, halt: i })));
}
const stufe = id => D.stufen.find(s => s.id === id);
const schrittName = x => x.gal ? D.titel.galerie.name : stufe(x.st).name;
function linie() {
  const halte = G.abend ? D.abend : D.stufen.filter(s => !s.nurAbend), j = G.pfad[G.i].halt;
  return `<ol class="linie">${halte.map((h, i) => `<li class="${i < j ? 'war' : i === j ? 'ist' : ''}"${i === j ? ' aria-current="step"' : ''}>${esc(h.name)}</li>`).join('')}</ol>`;
}
function ziehen() {
  const st = G.pfad[G.i].st;
  const L = D.karten.map((k, i) => ({ ...k, i })).filter(k => k.s === st && (!k.wer || k.wer === G.dran) && erlaubt(k.th, andere(G.dran)) !== 'nein');
  let P = L.filter(k => !G.weg.has(k.i));
  if (!P.length) { L.forEach(k => G.weg.delete(k.i)); P = L.filter(k => k.i !== G.k?.i); }
  G.k = zufall(P.length ? P : L) || null; if (G.k) G.weg.add(G.k.i);
}
function schritt(i) {
  G.i = i; G.n = 1;
  if (G.pfad[i].gal) { B = null; naechstes(); A.galerie(); } else { ziehen(); spiel(); }
}
// Nach so vielen Karten geht es von selbst eine Stufe höher (nicht in die Galerie, das tippt ihr an)
const PRO_STUFE = () => G.max;
const steigt = () => !!G.pfad[G.i + 1]?.st && !G.pfad[G.i].gal;
function weiterKnopf(pri) {
  const n = G.pfad[G.i + 1];
  return n ? `<button class="btn ${pri ? 'pri' : ''}" data-a="hoch">${n.st && !G.pfad[G.i].gal ? 'Gleich zu' : 'Weiter zu'} „${esc(schrittName(n))}“</button>` : `<button class="btn ${pri ? 'pri' : ''}" data-a="fertig">Beenden</button>`;
}
function spiel(neu = true) {
  const x = G.pfad[G.i], k = G.k, reif = !steigt() && G.n >= PRO_STUFE(), max = PRO_STUFE(), nr = Math.min(G.n, max), v = k && erlaubt(k.th, andere(G.dran)) === 'vielleicht';
  const farbe = G.abend ? 'f-abend' : 'f-karten';
  zeige(`${kopf(G.i > 0 ? '<button class="leise" data-a="runter">Einen Schritt zurück</button>' : '', 'start', 'Aufhören')}${linie()}
    ${steigt() && k ? `<div class="balken"><p><span>Karte ${nr} von ${max}</span><span>dann „${esc(schrittName(G.pfad[G.i + 1]))}“</span></p><div><i style="--von:${(nr - 1) / max};--bis:${nr / max}"></i></div></div>` : ''}
    <div class="titel">${icon(G.abend ? 'abend' : 'karten')}<div><h1>${esc(stufe(x.st).name)}</h1><p class="mute">${esc(stufe(x.st).info)}</p></div></div>
    ${stufe(x.st).hinweis ? `<p class="ansage">${esc(stufe(x.st).hinweis)}</p>` : ''}
    ${k ? `<section class="karte"><p class="dran">${esc(S.p[G.dran])} ist dran</p><p class="text">${text(k.t, G.dran)}</p>
      ${v ? '<p class="hinweis">Vielleicht-Thema: fragt euch kurz, ob es heute passt.</p>' : ''}${uhrHtml(k.sek)}</section>`
      : '<section class="karte"><p class="text">Hier passt gerade keine Karte zu euren Wünschen.</p></section>'}
    <div class="unten">${k ? '<div class="zwei"><button class="btn" data-a="skip">Überspringen</button><button class="btn ' + (reif ? '' : 'pri') + '" data-a="weiter">Nächste Karte</button></div>' : ''}${weiterKnopf(reif || !k)}</div>`, farbe, neu);
}

/* ---------- Galerie ---------- */
function auswahl() {
  const F = S.filter;
  return D.galerie.filter(x => !S.weg.includes(x.nr) && (F.risiko || !x.risiko)
    && D.filter.every(f => !F[f.feld]?.length || F[f.feld].includes(x[f.feld]))
    && (!F.fav || S.fav.includes(x.nr)) && (!F.neu || !S.war.includes(x.nr)));
}
function naechstes() {
  const L = auswahl(), P = L.filter(x => x.nr !== B); B = (zufall(P) || L[0])?.nr ?? null;
}
const chip = (a, v, an, t) => `<button class="chip" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!an}">${esc(t)}</button>`;
function filterHtml(offen) {
  const F = S.filter, n = D.filter.reduce((s, f) => s + (F[f.feld]?.length || 0), 0) + !!F.fav + !!F.neu + !!F.risiko;
  return `<details data-filter${offen ? ' open' : ''}><summary>Filter${n ? ` (${n} aktiv)` : ''} · ${auswahl().length} zur Auswahl</summary>
    ${D.filter.map(f => `<div class="gruppe"><p>${esc(f.name)}</p><div class="chips">${Object.entries(f.werte).map(([k, t]) => chip('filter', f.feld + ':' + k, F[f.feld]?.includes(k), t)).join('')}</div></div>`).join('')}
    <div class="gruppe"><p>Außerdem</p><div class="chips">${chip('schalter', 'fav', F.fav, 'Nur Favoriten')}${chip('schalter', 'neu', F.neu, 'Noch nicht probiert')}${chip('schalter', 'risiko', F.risiko, 'Auch riskante')}</div></div></details>`;
}

/* ---------- Würfel ---------- */
function wurf() {
  const w = D.wuerfel, b = andere(W.dran), ok = x => (x.s || 1) <= S.hitze && erlaubt(x.th, b) !== 'nein', paare = [];
  for (const a of w.aktion.filter(ok)) for (const z of w.ziel.filter(ok)) {
    const p = (w.paare || []).find(p => p.aktion === a.t && p.ziel === z.t);
    if (!p || (!p.nie && erlaubt(p.th, b) !== 'nein')) paare.push([a, z, p]);
  }
  if (!paare.length) return null;
  // erst die Aktion, dann das Ziel: so kommt jede Aktion gleich oft
  const a = zufall([...new Set(paare.map(p => p[0]))]), [, z, p] = zufall(paare.filter(x => x[0] === a));
  const o = zufall(w.ort.filter(ok));
  return { a: a.t, z: z.t, d: zufall(w.dauer), o: o?.t, v: [a.th, z.th, p?.th, S.ort && o ? o.th : []].some(t => erlaubt(t, b) === 'vielleicht') };
}
function wuerfelSeite(neu = false) {
  const r = W.r, w = D.wuerfel, feld = (n, t) => `<div class="w"><small>${n}</small><b>${esc(t ?? '?')}</b></div>`;
  zeige(`${kopf('DeviceMotionEvent' in window ? `<button class="leise" data-a="schuetteln">Schütteln: ${W.motion ? 'an' : 'aus'}</button>` : '')}
    <div class="titel">${icon('wuerfel')}<h1>${esc(D.titel.wuerfel.name)}</h1></div>
    <div class="chips">${w.hitze.map((h, i) => chip('hitze', i + 1, S.hitze === i + 1, h)).join('')}${chip('ort', '', S.ort, 'Mit Ort')}</div>
    <p class="karte" style="padding:16px 20px"><span class="dran">${esc(S.p[W.dran])} ist dran</span><span class="mute">${esc(S.p[andere(W.dran)])} genießt.</span></p>
    <div class="wuerfel">${feld('Was', r?.a)}${feld('Wo', r?.z)}${feld('Wie lange', r && zeit(r.d))}${S.ort ? feld('An welchem Ort', r?.o) : ''}</div>
    ${r?.v ? '<p class="hinweis">Vielleicht-Thema: fragt euch kurz, ob es heute passt.</p>' : ''}${r ? uhrHtml(r.d) : ''}
    <div class="unten">${r ? '<button class="btn" data-a="nochmal">Passt nicht, neu würfeln</button>' : ''}<button class="btn pri" data-a="wuerfeln">${r ? 'Weitergeben und würfeln' : 'Würfeln'}</button></div>`, 'f-wuerfel', neu);
}
function rollen() {
  if (W.rollt) return; W.rollt = true; W.r = wurf(); if (!W.r) { W.rollt = false; return toast('Dafür passt gerade keine Kombination.'); }
  const ziel = W; wuerfelSeite(); main.querySelectorAll('.unten .btn,.uhr').forEach(b => { b.disabled = true; });
  main.querySelectorAll('.w b').forEach(b => { b.textContent = '…'; });
  main.querySelector('.wuerfel').classList.add('rollt');
  setTimeout(() => { if (W !== ziel) return; W.rollt = false; wuerfelSeite(); }, 750);
}
let ruck = 0;
function bewegung(e) {
  const a = e.accelerationIncludingGravity; if (!a || !W?.motion) return;
  if (Math.hypot(a.x, a.y, a.z) > 24 && Date.now() - ruck > 1500) { ruck = Date.now(); A.wuerfeln(); }
}

/* ---------- Abgleich ---------- */
function frage(neu = true) {
  const g = Q.g, offen = D.themen.filter(t => !Q[g][t.id]).length;
  zeige(`${kopf('', 'start', 'Abbrechen')}<div><h1>${esc(S.p[g])}, was magst du?</h1><p class="mute">Nur du schaust jetzt aufs Handy. Einzelne Antworten werden nicht gespeichert.</p></div>
    <div class="liste">${D.themen.map(t => `<div class="zeile"><h2>${esc(t.name)}</h2>${t.info ? `<p class="mute">${esc(t.info)}</p>` : ''}<div class="wahl">${[['ja', 'Ja'], ['vielleicht', 'Vielleicht'], ['nein', 'Nein']].map(([k, n]) => chip('antwort', t.id + ':' + k, Q[g][t.id] === k, n)).join('')}</div></div>`).join('')}</div>
    <div class="unten"><button class="btn pri" data-a="fragefertig"${offen ? ' disabled' : ''}>${offen ? `Noch ${offen} offen` : 'Fertig'}</button></div>`, 'f-abgleich', neu);
}
const uebergabe = () => zeige(`${kopf('', 'start', 'Abbrechen')}<div class="unten" style="margin-block:auto"><h1>Gib das Handy an ${esc(S.p[Q.g])}</h1><p class="mute">Die andere Person schaut weg.</p><button class="btn pri" data-a="fragen">Ich bin ${esc(S.p[Q.g])}</button></div>`, 'f-abgleich');

/* ---------- Aktionen ---------- */
const A = {
  start() {
    G = W = Q = null; wach?.release?.().catch(() => { });
    if (!D) return zeige(`<div style="margin-block:auto;display:flex;flex-direction:column;gap:18px"><h1>London</h1><p>Die App ist noch leer. Lade deine Inhaltsdatei, sie bleibt nur auf diesem Gerät.</p>${dateiKnopf('Inhaltsdatei auswählen')}<p class="mute">Auf dem iPhone zuerst über „Teilen“ zum Home-Bildschirm hinzufügen und die Datei dann dort laden.</p></div>`);
    if (!S.p) return A.namen();
    const h = (a, i, t) => `<button class="spiel f-${i}${i === 'karten' ? ' gross' : ''}" data-a="${a}">${icon(i)}<span><b>${esc(t.name)}</b><span>${esc(t.info)}</span></span></button>`;
    zeige(`<div class="top"><h1>London</h1><button class="leise" data-a="mehr">Einstellungen</button></div>
      <div class="plan">${h('karten', 'karten', D.titel.karten)}${h('abend', 'abend', D.titel.abend)}${h('galerieStart', 'galerie', D.titel.galerie)}${h('wuerfelStart', 'wuerfel', D.titel.wuerfel)}${h('abgleich', 'abgleich', { name: 'Wunsch-Abgleich', info: S.erg ? 'Ansehen oder neu machen' : 'Noch offen, am besten zuerst' })}</div>
      ${S.erg ? '' : '<p class="hinweis">Solange der Abgleich fehlt, bleiben alle Karten zu besonderen Themen draußen.</p>'}`);
  },
  namen() {
    zeige(`${S.p ? kopf('', 'mehr') : ''}<div><h1>Wer spielt?</h1><p class="mute">Die Namen bleiben auf diesem Gerät.</p></div>
      <label>Sie<input type="text" id="nf" maxlength="20" autocomplete="off" value="${esc(S.p?.f)}"></label>
      <label>Er<input type="text" id="nm" maxlength="20" autocomplete="off" value="${esc(S.p?.m)}"></label>
      <div class="unten"><button class="btn pri" data-a="namenOk">Speichern</button></div>`);
  },
  namenOk() {
    const f = main.querySelector('#nf').value.trim(), m = main.querySelector('#nm').value.trim();
    if (!f || !m) return toast('Bitte beide Namen eintragen.');
    S.p = { f, m }; sichern(); A.start();
  },
  abend() { spielStart(true); },
  karten(neu = true) {
    const n = S.proStufe || D.kartenProStufe || 6, z = [...new Set([3, 4, 5, 6, 8, 10, 12, 15, n])].sort((x, y) => x - y), st = pfad(false).length;
    zeige(`${kopf()}<div class="titel">${icon('karten')}<h1>${esc(D.titel.karten.name)}</h1></div>
      <section class="karte"><h2>Wie viele Karten pro Stufe?</h2><div class="anzahl">${z.map(x => chip('anzahl', x, x === n, x)).join('')}</div>
      <p class="mute">${st} Stufen, zusammen ${st * n} Karten. Früher weitergehen könnt ihr jederzeit.</p></section>
      <div class="unten"><button class="btn pri" data-a="kartenLos">Los geht’s</button></div>`, 'f-karten', neu !== false);
  },
  anzahl(v) { S.proStufe = Number(v); sichern(); A.karten(false); },
  kartenLos() { spielStart(false, S.proStufe); },
  weiter() {
    if (steigt() && G.n >= PRO_STUFE()) { A.hochJa(); return toast(`Jetzt: ${schrittName(G.pfad[G.i])}`); }
    G.dran = andere(G.dran); G.n++; ziehen(); spiel();
  },
  skip() { ziehen(); spiel(); },
  runter() { schritt(G.i - 1); },
  hoch() {
    const n = esc(schrittName(G.pfad[G.i + 1]));
    zeige(`<div class="unten" style="margin-block:auto"><h1>Sicher, dass ihr weitergehen wollt?</h1><p class="mute">Als Nächstes kommt „${n}“.</p>
      <button class="btn pri" data-a="hochJa">Ja, weiter</button><button class="btn" data-a="bleiben">Noch bleiben</button></div>`, G.abend ? 'f-abend' : 'f-karten');
  },
  bleiben() { G.pfad[G.i].gal ? A.galerie() : spiel(); },
  hochJa() { if (!G.pfad[G.i].gal) G.dran = andere(G.dran); schritt(G.i + 1); },
  fertig() {
    const galerie = !G.abend;
    zeige(`<div class="unten" style="margin-block:auto"><h1>${G.abend ? 'Schön war’s.' : 'Ihr seid am Ende der Linie.'}</h1><p class="mute">${G.abend ? 'Licht aus, Handy weg.' : 'Weiter geht es, wohin ihr wollt.'}</p>
      ${galerie ? `<button class="btn pri" data-a="galerieStart">Zu „${esc(D.titel.galerie.name)}“</button>` : ''}<button class="btn" data-a="start">Zur Übersicht</button></div>`);
  },
  galerieStart() { G = null; naechstes(); A.galerie(); },
  galerie(neu = true, offen = false) {
    const x = D.galerie.find(y => y.nr === B), an = l => x && S[l].includes(x.nr);
    zeige(`${G ? kopf(`<button class="leise" data-a="runter">Einen Schritt zurück</button>`, 'start', 'Aufhören') + linie() : kopf('<button class="leise" data-a="alle">Alle ansehen</button>')}
      ${x ? `<section class="karte"><div class="titel">${icon('galerie')}<h1>${esc(x.name)}</h1></div><p class="merk">${D.filter.map(f => esc(f.werte[x[f.feld]])).join(' · ')}</p><p>${esc(x.text)}</p>
        ${x.risiko ? `<p class="hinweis">${esc(x.risiko)}</p>` : ''}
        ${D.bildUrl ? `<a class="btn" href="${esc(D.bildUrl.replace('{nr}', x.nr))}" target="_blank" rel="noopener noreferrer">Bild ansehen</a>` : ''}
        <div class="chips">${chip('merken', 'fav', an('fav'), 'Favorit')}${chip('merken', 'war', an('war'), 'Schon probiert')}${chip('merken', 'weg', an('weg'), an('weg') ? 'Ausgeblendet' : 'Nie wieder zeigen')}</div></section>`
        : '<section class="karte"><h1>Nichts gefunden</h1><p>Mit diesen Filtern bleibt nichts übrig. Nimm einen heraus.</p></section>'}
      ${filterHtml(offen || !x)}
      <div class="unten"><button class="btn pri" data-a="zufall"${auswahl().length ? '' : ' disabled'}>Zufällig wählen</button>${G ? weiterKnopf(false) : ''}</div>`, G ? 'f-abend' : 'f-galerie', neu);
  },
  zufall() { naechstes(); A.galerie(); },
  merken(l) {
    const i = S[l].indexOf(B); i < 0 ? S[l].push(B) : S[l].splice(i, 1); sichern();
    if (l === 'weg' && i < 0) { naechstes(); A.galerie(); toast('Ausgeblendet. Zurückholen geht in den Einstellungen.'); } else A.galerie(false, main.querySelector('details')?.open);
  },
  filter(v) {
    const [f, k] = v.split(':'), L = S.filter[f] ||= [], i = L.indexOf(k); i < 0 ? L.push(k) : L.splice(i, 1); A.filterNeu();
  },
  schalter(v) { S.filter[v] = !S.filter[v]; A.filterNeu(); },
  filterNeu() { sichern(); if (!auswahl().some(x => x.nr === B)) naechstes(); A.galerie(false, true); },
  alle() {
    const L = auswahl();
    zeige(`${kopf('', 'galerieZurueck')}<div><h1>${esc(D.titel.galerie.name)}</h1><p class="mute">${L.length} passend zu deinen Filtern</p></div>
      <div class="liste">${L.map(x => `<button class="zeile" data-a="oeffne" data-v="${x.nr}"><b>${esc(x.name)}</b>${S.fav.includes(x.nr) ? ' · Favorit' : ''}${S.war.includes(x.nr) ? ' · probiert' : ''}<br><span class="mute">${D.filter.map(f => esc(f.werte[x[f.feld]])).join(' · ')}</span></button>`).join('')}</div>`, 'f-galerie');
  },
  galerieZurueck() { A.galerie(); },
  oeffne(v) { B = Number(v); A.galerie(); },
  wuerfelStart() { W = { dran: zufall(['f', 'm']), r: null, motion: false }; wachhalten(); wuerfelSeite(true); },
  wuerfeln() { if (W.rollt) return; if (W.r) W.dran = andere(W.dran); rollen(); },
  nochmal() { rollen(); },
  hitze(v) { if (W.rollt) return; S.hitze = Number(v); W.r = null; sichern(); wuerfelSeite(); },
  ort() { if (W.rollt) return; S.ort = !S.ort; W.r = null; sichern(); wuerfelSeite(); },
  async schuetteln() {
    if (W.rollt) return; const z = W;
    if (!W.motion && DeviceMotionEvent.requestPermission) {
      try { if (await DeviceMotionEvent.requestPermission() !== 'granted') throw 0; } catch { return toast('Bewegung ist nicht freigegeben. Der Knopf geht trotzdem.'); }
    }
    if (W !== z) return; W.motion = !W.motion; wuerfelSeite();
  },
  abgleich() {
    if (!S.erg) return A.abgleichNeu();
    const L = w => D.themen.filter(t => S.erg[t.id] === w).map(t => `<p class="zeile">${esc(t.name)}</p>`).join('');
    const ja = L('ja'), v = L('vielleicht');
    zeige(`${kopf()}<div class="titel">${icon('abgleich')}<h1>Das passt bei euch</h1></div>${ja ? `<section class="karte"><h2>Beide Ja</h2><div class="liste">${ja}</div></section>` : ''}${v ? `<section class="karte"><h2>Vielleicht</h2><p class="mute">Kommt vor, mit kurzer Rückfrage.</p><div class="liste">${v}</div></section>` : ''}
      ${ja || v ? '' : '<p>Diesmal gibt es keine gemeinsamen Themen. Die Spiele laufen trotzdem mit den übrigen Karten.</p>'}<p class="mute">Alles andere kommt in keinem Spiel vor.</p>
      <div class="unten"><button class="btn" data-a="abgleichNeu">Abgleich neu machen</button></div>`, 'f-abgleich');
  },
  abgleichNeu() { Q = { g: 'f', f: {}, m: {} }; uebergabe(); },
  fragen() { frage(); },
  antwort(v) { const i = v.lastIndexOf(':'); Q[Q.g][v.slice(0, i)] = v.slice(i + 1); frage(false); },
  fragefertig() {
    if (Q.g === 'f') { Q.g = 'm'; return uebergabe(); }
    S.erg = Object.fromEntries(D.themen.map(({ id }) => { const w = [Q.f[id], Q.m[id]]; return [id, w.includes('nein') ? 'nein' : w.includes('vielleicht') ? 'vielleicht' : 'ja']; }));
    Q = null; sichern(); A.abgleich();
  },
  mehr() {
    zeige(`${kopf()}<h1>Einstellungen</h1><div class="liste"><button class="zeile" data-a="namen">Namen ändern</button>
      <button class="zeile" data-a="holen"${S.weg.length ? '' : ' disabled'}>Ausgeblendete zurückholen (${S.weg.length})</button>
      <button class="zeile" data-a="loeschFrage">Alles von diesem Gerät löschen</button></div>${dateiKnopf('Neue Inhaltsdatei laden')}
      <p class="mute">Favoriten, Namen und Abgleich bleiben beim Laden erhalten.</p>`);
  },
  holen() { S.weg = []; sichern(); A.mehr(); toast('Alle sind wieder dabei.'); },
  loeschFrage() {
    zeige(`${kopf('', 'mehr', 'Abbrechen')}<div class="unten" style="margin-block:auto"><h1>Wirklich alles löschen?</h1><p>Inhalte, Namen, Abgleich und Favoriten verschwinden von diesem Gerät. Das lässt sich nicht rückgängig machen.</p><button class="btn pri" data-a="loeschen">Alles löschen</button></div>`);
  },
  loeschen() { localStorage.removeItem(PRE + 'inhalt'); localStorage.removeItem(PRE + 'stand'); D = null; S = structuredClone(LEER); A.start(); },
};
function spielStart(abend, max) { G = { abend, max: max || D.kartenProStufe || 6, pfad: pfad(abend), i: 0, dran: zufall(['f', 'm']), weg: new Set(), k: null, n: 1 }; wachhalten(); schritt(0); }

main.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  if (b.dataset.a === 'uhr') return uhrStart(b);
  const v = b.dataset.v, a = b.dataset.a; A[a](v);
  // Nach dem Neuzeichnen den Fokus auf demselben Knopf halten (Tastatur, VoiceOver)
  if (v !== undefined && !document.activeElement?.closest('main')) [...main.querySelectorAll(`[data-a="${a}"]`)].find(x => x.dataset.v === v)?.focus({ preventScroll: true });
});
main.addEventListener('change', e => { if (e.target.matches('[data-datei]') && e.target.files[0]) { importiere(e.target.files[0]); e.target.value = ''; } });
main.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('#nf,#nm')) A.namenOk(); });
addEventListener('devicemotion', bewegung);
A.start();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
