/* SV-Trainer - Ansichten und Ablauf des Lernpfads (seit Lager 19, 29.12.2026)

   Inhalt und Reihenfolge stehen in daten-lernpfad.js, die Auswahl der Karten in
   karten.js (pfadSchlange). Hier stehen nur Ansichten und Knoepfe. Die Datei
   wird VOR app.js geladen und benutzt dessen Helfer erst beim Aufruf. */

/* Schriftlicher Teil laut Pruefungsordnung, siehe Lernplan. */
const PFAD_PRUEFUNG = '2027-02-15';

/* --------------------------------------------------- Starten und Verlassen */
function pfadStarten() {
  const e = STAND.einst;
  if (e.fokus !== 'P-S') fokusSetzen('P-S');
  e.pfad = true;
  delete e.pfadAus;
  if (heute() < PFAD_PRUEFUNG) e.zielDatum = PFAD_PRUEFUNG;
  STAND.laufendeRunde = null;
  /* Was schon vorher gekonnt war, gilt still als geschafft. Sonst regnet es nach
     der ersten Runde Meldungen fuer alte Arbeit. */
  STAND.pfadFertig = STAND.pfadFertig || {};
  PFAD_ETAPPEN.forEach(x => { if (etappenStand(x.nr).fertig && !STAND.pfadFertig[x.nr]) STAND.pfadFertig[x.nr] = heute(); });
  sichern();
  bauKarten();
}

function pfadVerlassen() {
  fokusBeenden();
  STAND.einst.pfadAus = true;
  sichern();
}

/* Realistische Zeit: Ankreuzen geht schnell, frei antworten dauert laenger. */
function pfadMinuten(ids) {
  return Math.max(1, Math.round(ids.reduce((s, id) => s + (pfadFrei(id) ? 1.5 : 0.6), 0)));
}

/* 13 Striche: geschafft, hier bist du, kommt noch. */
function etappenBand() {
  const jetzt = pfadEtappe();
  const d = el('div', 'ziellinie etappenband');
  PFAD_ETAPPEN.forEach(e => d.appendChild(el('i', etappenStand(e.nr).fertig ? 'voll' : (e.nr === jetzt ? 'jetzt' : ''))));
  return d;
}

/* -------------------------------------------------- Einstieg auf "Heute" */
function pfadEinstieg(b) {
  if (heute() > PFAD_PRUEFUNG || STAND.einst.pfadAus) return false;
  const kn = el('button', 'losknopf');
  kn.appendChild(el('b', null, 'Lernpfad starten'));
  kn.appendChild(el('span', null, 'Die 100 Fragen der 1000er in 13 Etappen, bis zur Prüfung am ' + datumText(PFAD_PRUEFUNG)));
  kn.onclick = () => { pfadStarten(); zeige('start'); };
  b.appendChild(kn);
  b.appendChild(el('p', 'satz', 'Eine Frage baut auf der anderen auf. Dein bisheriger Lernstand zählt mit, und du kommst jederzeit zurück.'));
  b.appendChild(el('h2', null, 'Oder lernen wie bisher'));
  return true;
}

/* ------------------------------------------------- "Heute" im Lernpfad */
function vPfadStart(b) {
  const nr = pfadEtappe(), e = PFAD_ETAPPEN[nr - 1], st = etappenStand(nr);
  const g = STAND.einst.rundenGroesse, gemacht = Math.floor((STAND.tage[heute()] || 0) / g), plan = pfadRunden();
  const fertig = gemacht >= plan;
  const alle = PFAD_ETAPPEN.every(x => etappenStand(x.nr).fertig);
  kopf('Lernpfad', alle ? 'Alle 13 Etappen geschafft' : 'Etappe ' + nr + ' von 13');

  if (STAND.laufendeRunde) {
    const r = STAND.laufendeRunde, kn = el('button', 'losknopf weiter');
    kn.appendChild(el('b', null, 'Weiter in der Runde'));
    kn.appendChild(el('span', null, 'Karte ' + (r.i + 1) + ' von ' + r.gesamt + '  ·  da warst du stehengeblieben'));
    kn.onclick = () => { LERN = STAND.laufendeRunde; zeige('lern-karte'); };
    b.appendChild(kn);
  } else {
    const q = warteschlange(STAND.einst.fach, 'plan', g);
    const kn = el('button', 'losknopf');
    kn.disabled = !q.length;
    kn.appendChild(el('b', null, !q.length ? 'Heute ist alles erledigt' : (gemacht ? 'Noch eine Runde' : 'Los geht’s')));
    kn.appendChild(el('span', null, !q.length ? 'Morgen geht es weiter.'
      : q.length + (q.length === 1 ? ' Karte' : ' Karten') + '  ·  rund ' + pfadMinuten(q) + ' Minuten' +
        (fertig ? '  ·  freiwillig' : '')));
    if (q.length) kn.onclick = () => starteLernen(STAND.einst.fach, 'plan', 'mc');
    b.appendChild(kn);
  }

  const rest = tageZwischen(heute(), STAND.einst.zielDatum);
  b.appendChild(el('p', 'satz', rest < 0 ? 'Der Prüfungstag ist vorbei. Ein neues Datum stellst du unter Mehr, Einstellungen ein.'
    : rest === 0 ? 'Heute ist Prüfung. Du hast dafür geübt. Viel Erfolg!'
    : fertig ? 'Dein Plan für heute ist geschafft. Noch ' + rest + (rest === 1 ? ' Tag' : ' Tage') + ' bis zur Prüfung.'
    : 'Plan für heute: ' + (plan === 1 ? 'eine kurze Runde' : plan + ' kurze Runden') +
      (gemacht ? ', ' + gemacht + ' davon ' + (gemacht === 1 ? 'ist' : 'sind') + ' fertig' : '') +
      '. Noch ' + rest + (rest === 1 ? ' Tag' : ' Tage') + ' bis zur Prüfung.'));

  if (STAND.laufendePruefung) {
    const kn = el('button', 'kachel');
    kn.appendChild(el('b', null, 'Angefangene Prüfung fortsetzen'));
    kn.appendChild(el('small', null, 'Frage ' + Math.min(STAND.laufendePruefung.i + 1, STAND.laufendePruefung.anzahl) + ' von ' + STAND.laufendePruefung.anzahl));
    kn.onclick = () => { PR = STAND.laufendePruefung; zeige(PR.noten ? 'pruefung-pruefen' : 'pruefung-frage'); };
    b.appendChild(kn);
  }

  /* Wo stehe ich: das Band und die Etappe, an der gerade gearbeitet wird. */
  const k = el('button', 'kachel');
  k.style.borderLeftColor = 'var(--gut)';
  k.appendChild(etappenBand());
  k.appendChild(el('b', null, alle ? 'Alle Etappen geschafft' : e.sym + '  Etappe ' + nr + ': ' + e.name));
  k.appendChild(el('small', null, (alle ? 'Jetzt geht es ums Sichern. ' : st.gewusst + ' von ' + st.gesamt + ' Fragen gewusst. ') + 'Antippen zeigt den ganzen Weg.'));
  k.onclick = () => zeige('pfad');
  b.appendChild(k);

  const p = el('button', 'kachel');
  p.style.borderLeftColor = 'var(--m-blau)';
  p.appendChild(el('b', null, 'Probeprüfung'));
  p.appendChild(el('small', null, 'Frei antworten mit Uhr, wie am Prüfungstag'));
  p.onclick = () => zeige('pruefung');
  b.appendChild(p);

  if (STAND.einst.belohnung === 'deutlich') { const z = belohnungsZeile(); z.style.marginTop = '1.1rem'; b.appendChild(z); }

  const d = el('details', 'aufklapp');
  d.appendChild(el('summary', null, 'Mehr dazu'));
  const s = pfadStand();
  d.appendChild(el('p', 'hin', s.gesehen + ' von 100 Fragen hattest du schon. ' + s.gewusst + ' davon gewusst, ' + s.reif +
    ' prüfungsreif. Prüfungsreif heißt: schon einmal frei beantwortet, mit allen verlangten Kernpunkten.'));
  d.appendChild(el('p', 'hin', 'Es kommen gerade nur die 1000er Fragen dran. Alles andere ruht, nichts geht verloren.'));
  const re = el('button', 'knopf stumm breit', 'Rechenwege üben');
  re.onclick = () => zeige('rechnen');
  d.appendChild(re);
  const aus = el('button', 'knopf stumm breit', 'Lernpfad verlassen');
  aus.style.marginTop = '.5rem';
  aus.onclick = () => {
    if (!confirm('Lernpfad verlassen? Dein Stand bleibt gespeichert. Danach kommen wieder alle Fächer dran.')) return;
    pfadVerlassen();
    zeige('start');
  };
  d.appendChild(aus);
  b.appendChild(d);
}

/* ------------------------------------------------------- Der ganze Weg */
function vPfad(b) {
  const jetzt = pfadEtappe(), s = pfadStand();
  kopf('Der ganze Weg', s.gewusst + ' von 100 Fragen gewusst');
  b.appendChild(el('p', 'satz', 'Der Weg geht wie ein Gutachten: erst die Regeln, dann Grundstück und Haus, dann der Wert, zum Schluss dein Beruf.'));
  PFAD_ETAPPEN.forEach(e => {
    const st = etappenStand(e.nr);
    const k = el('button', 'kachel');
    k.style.borderLeftColor = st.fertig ? 'var(--gut)' : (e.nr === jetzt ? 'var(--akzent)' : 'var(--linie)');
    const kz = el('div', 'kachelkopf');
    kz.appendChild(el('b', null, e.sym + '  ' + e.nr + '. ' + e.name));
    if (st.fertig) kz.appendChild(el('span', 'marke gruen', 'geschafft'));
    else if (e.nr === jetzt) kz.appendChild(el('span', 'marke p', 'hier bist du'));
    k.appendChild(kz);
    k.appendChild(el('small', null, st.gewusst + ' von ' + st.gesamt + ' gewusst' + (st.reif ? '  ·  ' + st.reif + ' prüfungsreif' : '')));
    const fo = el('div', 'fortschritt'); fo.style.margin = '.5rem 0 0';
    const fi = el('i'); fi.style.width = (100 * st.gewusst / st.gesamt) + '%';
    if (st.fertig) fi.style.background = 'var(--gut)';
    fo.appendChild(fi); k.appendChild(fo);
    k.onclick = () => zeige('etappe', e.nr);
    b.appendChild(k);
  });
}

/* Ziel, roter Faden und Merkbild einer Etappe. */
function etappenText(b, e) {
  const d = el('div', 'bildkarte');
  d.appendChild(el('div', 'grosssymbol', e.sym));
  d.appendChild(el('div', 'wort', e.name));
  d.appendChild(el('p', null, e.ziel));
  const l = el('ul', 'faden');
  e.faden.forEach(t => l.appendChild(el('li', null, t)));
  d.appendChild(l);
  const m = el('div', 'merkhilfe'), q = el('div', 'mh eselsbruecke');
  q.appendChild(el('b', null, '\u{1F9E0}  Dein Bild dazu'));
  q.appendChild(el('p', null, e.bild));
  m.appendChild(q); d.appendChild(m);
  b.appendChild(d);
}

const ZUSTAND_TEXT = ['kommt noch', 'geübt', 'gewusst', 'prüfungsreif'];

function vEtappe(b, nr) {
  nr = +nr || pfadEtappe();
  const e = PFAD_ETAPPEN[nr - 1], n = Math.min(STAND.einst.rundenGroesse, e.fragen.length);
  kopf('Etappe ' + nr + ' von 13', e.name);
  etappenText(b, e);
  const kn = el('button', 'knopf breit', 'Diese Etappe üben, ' + n + ' Karten');
  kn.style.margin = '.4rem 0 1rem';
  kn.onclick = () => { (STAND.pfadGesehen = STAND.pfadGesehen || {})[nr] = heute(); starteLernen('P-S', 'etappe:' + nr, 'mc'); };
  b.appendChild(kn);
  b.appendChild(el('h2', null, 'Die Fragen in ihrer Reihenfolge'));
  e.fragen.forEach(id => {
    const c = NACH_ID[id]; if (!c) return;
    const z = pfadZustand(id), u = el('button', 'uebersicht-schritt');
    u.style.borderLeft = '4px solid ' + ['var(--linie)', 'var(--akzent)', 'var(--m-blau)', 'var(--gut)'][z];
    const kz = el('div', 'k');
    kz.appendChild(el('span', 'n', kuerzen(c.f, 95)));
    kz.appendChild(el('span', 'v', ZUSTAND_TEXT[z]));
    u.appendChild(kz);
    u.appendChild(el('div', 'u', 'Nr. ' + id));
    u.onclick = () => fenster('Nr. ' + id + '  ' + c.f, 'Das gehört in die Antwort:\n' + c.wissen.p.map(p => '• ' + p).join('\n') +
      (c.wissen.h ? '\n\nHinweis: ' + c.wissen.h : '') + '\n\nVoller Text aus dem Katalog:\n' + c.a);
    b.appendChild(u);
  });
}

/* Vor der ersten neuen Frage einer Etappe steht einmal ihr roter Faden. Zaehlt
   nicht als Karte. Rueckgabe true: Die Einfuehrung steht, keine Frage zeigen. */
function pfadEinfuehrung(b, id) {
  const nr = PFAD_NR[id];
  STAND.pfadGesehen = STAND.pfadGesehen || {};
  if (!nr || STAND.pfadGesehen[nr]) return false;
  kopf('Neue Etappe', nr + ' von 13');
  etappenText(b, PFAD_ETAPPEN[nr - 1]);
  const kn = el('button', 'knopf breit', 'Weiter zur ersten Frage');
  kn.style.marginTop = '.4rem';
  kn.onclick = () => { STAND.pfadGesehen[nr] = heute(); sichern(); zeige('lern-karte'); };
  b.appendChild(kn);
  return true;
}

/* ------------------------------------------- Eine Frage mit Wissen dahinter
   Zwei Stufen: ankreuzen (die drei falschen sind typische Verwechslungen, von
   Hand geschrieben) und frei antworten mit Kernpunkten zum Abhaken. */
const kernSoll = (w) => w.n || w.p.length;
const kernNote = (hat, soll) => (hat >= soll ? 3 : (hat >= Math.ceil(soll / 2) && hat > 0 ? 2 : 1));

/* Fragen mit a) und b): jeder Teil bekommt seine eigene Zeile. */
const teileUntereinander = t => t.replace(/ (?=[b-h]\) )/g, '\n');

function wissenFrage(kf, c, id, frei) {
  const w = c.wissen;
  if (frei) {
    const soll = kernSoll(w);
    kf.appendChild(el('div', 'kataloghinweis', 'Frei antworten, wie in der Prüfung. Gesucht ' +
      (soll === 1 ? 'ist 1 Punkt.' : 'sind ' + soll + ' Punkte.')));
    if (LERN.auf) return;
    LERN.text = LERN.text || {};
    const ta = el('textarea');
    ta.rows = 4;
    ta.placeholder = 'Sag es laut, oder diktier hier Stichpunkte. Das Feld darf leer bleiben.';
    ta.value = LERN.text[id] || '';
    ta.oninput = () => { LERN.text[id] = ta.value; };
    ta.onblur = () => sichern();
    kf.appendChild(ta);
    const kn = el('button', 'knopf breit', 'Antwort zeigen');
    kn.style.marginTop = '.6rem';
    kn.onclick = () => { LERN.auf = true; sichern(); zeige('lern-karte'); };
    kf.appendChild(kn);
    const l = el('button', 'knopf stumm breit', 'Lieber ankreuzen');
    l.style.marginTop = '.6rem';
    l.onclick = () => { (LERN.leichter = LERN.leichter || {})[id] = true; sichern(); zeige('lern-karte'); };
    kf.appendChild(l);
    return;
  }

  /* Platz 0 ist die richtige, 1 bis 3 sind die falschen. Aeltere gespeicherte
     Runden haben hier noch Kennungen stehen, die werden neu gemischt. */
  if (!LERN.opts[id] || typeof LERN.opts[id][0] !== 'number') LERN.opts[id] = mischen([0, 1, 2, 3]);
  if (w.z) kf.appendChild(el('div', 'kataloghinweis', w.z));
  const d = el('div', 'wahl');
  LERN.opts[id].forEach((o, i) => {
    const kn = el('button');
    kn.appendChild(el('div', 'obuchstabe', 'ABCD'[i]));
    kn.appendChild(el('div', 'otext', teileUntereinander(o === 0 ? w.k : w.x[o - 1])));
    if (LERN.auf) {
      if (o === 0) kn.classList.add('gut');
      else if (o === LERN.wahlNr) kn.classList.add('schlecht');
      kn.disabled = true;
    } else {
      kn.onclick = () => { LERN.wahl = o === 0 ? id : '__daneben__'; LERN.wahlNr = o; LERN.auf = true; zeige('lern-karte'); };
    }
    d.appendChild(kn);
  });
  kf.appendChild(d);
  if (!LERN.auf) {
    const wn = el('button', 'knopf stumm breit', 'Weiß ich nicht, zeig es mir');
    wn.style.marginTop = '.6rem';
    wn.onclick = () => { LERN.wahl = '__daneben__'; LERN.wahlNr = -1; LERN.auf = true; zeige('lern-karte'); };
    kf.appendChild(wn);
    return;
  }
  const gut = LERN.wahl === id, r = el('div', 'rueck ' + (gut ? 'gut' : 'schlecht'));
  r.appendChild(el('b', null, gut ? 'Richtig.' : (LERN.wahlNr === -1 ? 'Kein Problem, jetzt lernst du es.' : 'Daneben. Richtig ist die grüne Antwort.')));
  if (!gut) r.appendChild(el('span', null, 'Die Frage kommt bald noch einmal.'));
  kf.appendChild(r);
}

/* Die Kernpunkte zum Antippen. beiWahl bekommt die Zahl der angetippten. */
function kernListe(w, haken, beiWahl) {
  const d = el('div', 'kernliste');
  w.p.forEach((t, i) => {
    const kn = el('button', 'kern' + (haken.indexOf(i) >= 0 ? ' an' : ''));
    const box = el('span', 'kasten', haken.indexOf(i) >= 0 ? '✓' : '');
    kn.setAttribute('aria-pressed', String(haken.indexOf(i) >= 0));
    kn.appendChild(box);
    kn.appendChild(el('span', 'otext', t));
    kn.onclick = () => {
      const s = haken.indexOf(i);
      if (s >= 0) haken.splice(s, 1); else haken.push(i);
      kn.classList.toggle('an', s < 0);
      kn.setAttribute('aria-pressed', String(s < 0));
      box.textContent = s < 0 ? '✓' : '';
      beiWahl(haken.length);
    };
    d.appendChild(kn);
  });
  return d;
}

const nurEinige = (w) => (w.n && w.n < w.p.length ? 'Hier reichen ' + w.n + ' davon.' : '');

function wissenHilfe(c) {
  const d = el('div', 'merkhilfe');
  [['Hinweis zum Katalog', c.wissen.h, 'mh achtung'], ['Warum das stimmt', c.warum, 'mh'], ['\u{1F9E0}  Eselsbrücke', c.bruecke, 'mh eselsbruecke']]
    .forEach(([t, x, k]) => {
      if (!x) return;
      const e = el('div', k);
      e.appendChild(el('b', null, t));
      e.appendChild(el('p', null, x));
      d.appendChild(e);
    });
  return d.childNodes.length ? d : null;
}

function katalogKlappe(c) {
  const d = el('details', 'aufklapp');
  d.style.marginTop = '1rem';
  d.appendChild(el('summary', null, 'Voller Text aus dem Katalog'));
  d.appendChild(el('div', 'inhalt notiz', c.a));
  const gm = gesetzesMarken(c);
  if (gm) { gm.style.marginTop = '.6rem'; d.appendChild(gm); }
  return d;
}

function wissenAntwort(kf, c, id, frei, imPfad, abhaken) {
  const w = c.wissen, soll = kernSoll(w);
  const knopf = (text, note, stumm) => {
    const kn = el('button', 'knopf breit' + (stumm ? ' stumm' : ''), text);
    kn.style.marginTop = stumm ? '.6rem' : '1rem';
    kn.onclick = () => abhaken(note);
    kf.appendChild(kn);
    return kn;
  };

  if (frei) {
    if (LERN.text && LERN.text[id] && LERN.text[id].trim()) {
      kf.appendChild(el('div', 'zwischen', 'Deine Stichpunkte'));
      kf.appendChild(el('div', 'inhalt notiz', LERN.text[id].trim()));
    }
    kf.appendChild(el('div', 'zwischen', 'Tipp an, was du hattest. ' + nurEinige(w)));
    LERN.haken = LERN.haken || {};
    const haken = LERN.haken[id] = LERN.haken[id] || [];
    const beschrifte = () => {
      const hat = Math.min(haken.length, soll);
      weiter.textContent = hat ? 'Weiter mit ' + hat + ' von ' + soll : 'Weiter, nichts davon gewusst';
    };
    kf.appendChild(kernListe(w, haken, () => { beschrifte(); sichern(); }));
    const hf = wissenHilfe(c); if (hf) kf.appendChild(hf);
    const weiter = knopf('', 1);
    weiter.onclick = () => abhaken(kernNote(haken.length, soll));
    beschrifte();
    kf.appendChild(katalogKlappe(c));
    return;
  }

  kf.appendChild(el('div', 'zwischen', 'Das gehört in deine Antwort. ' + nurEinige(w)));
  const l = el('ul', 'faden');
  w.p.forEach(t => l.appendChild(el('li', null, t)));
  kf.appendChild(l);
  const hf = wissenHilfe(c); if (hf) kf.appendChild(hf);

  const leichter = !!(LERN.leichter && LERN.leichter[id]);
  if (LERN.wahl !== id && !LERN.vertippt) {
    knopf('Weiter', 1);
    if (LERN.wahlNr > 0) {
      const v = knopf('Vertippt, ich wusste es', 1, true);
      v.onclick = () => { LERN.vertippt = true; zeige('lern-karte'); };
    }
  } else if (leichter) {
    knopf('Weiter', 2);
  } else if (imPfad) {
    knopf('Wusste ich', 3);
    knopf('War geraten', 2, true);
  } else {
    const n = el('div', 'noten');
    NOTEN.forEach(x => {
      const kn = el('button');
      kn.appendChild(document.createTextNode(x.t));
      kn.appendChild(el('small', null, x.u));
      kn.onclick = () => abhaken(x.g);
      n.appendChild(kn);
    });
    kf.appendChild(n);
    knopf('Doch nicht gewusst, nur geraten', 1, true);
  }
  kf.appendChild(katalogKlappe(c));
}

/* ----------------------------------------------------- Ende einer Runde */
function pfadRundenEnde(b) {
  STAND.pfadFertig = STAND.pfadFertig || {};
  const neu = PFAD_ETAPPEN.filter(e => !STAND.pfadFertig[e.nr] && etappenStand(e.nr).fertig);
  neu.forEach(e => {
    STAND.pfadFertig[e.nr] = heute();
    const d = el('div', 'rueck gut');
    d.appendChild(el('b', null, e.sym + '  Etappe ' + e.nr + ' geschafft: ' + e.name));
    d.appendChild(el('span', null, 'Jede Frage davon sitzt beim Ankreuzen. Als Nächstes antwortest du frei.'));
    b.appendChild(d);
  });
  if (neu.length) sichern();
}

/* ------------------------------------------------------- Probepruefung */
/* Gezogen wird nur aus Fragen, die schon dran waren. Sonst wuerde eine Probe
   die Reihenfolge des Pfads zerreissen. Und quer ueber die Etappen, damit nicht
   zufaellig drei Viertel aus einem Thema kommen. */
function pfadProbeZiehen(anzahl) {
  const koerbe = mischen(PFAD_ETAPPEN.map(e => mischen(e.fragen.filter(id => NACH_ID[id] && !istNeu(id)))).filter(k => k.length));
  const raus = [];
  while (raus.length < anzahl && koerbe.some(k => k.length)) {
    for (const k of koerbe) if (k.length && raus.length < anzahl) raus.push(k.pop());
  }
  return mischen(raus);
}

function startePfadPruefung(anzahl, minuten) {
  const ids = pfadProbeZiehen(anzahl);
  if (!ids.length) { hinweis('Dafür brauchst du erst ein paar gelernte Fragen.'); return; }
  const fragen = ids.map(id => ({ id, max: kernSoll(NACH_ID[id].wissen), art: 'frei', kern: true }));
  PR = { fragen, ids, i: 0, antworten: {}, notizen: {}, haken: {}, noten: null, anzahl: ids.length,
         minuten, ende: Date.now() + minuten * 60000, bestehen: 50, original: 'Probeprüfung', pfad: true,
         maxPunkte: fragen.reduce((s, f) => s + f.max, 0) };
  STAND.laufendePruefung = PR;
  sichern();
  zeige('pruefung-frage');
}

function vProbepruefung(b) {
  kopf('Probeprüfung', 'Fragenteil, ohne Hilfsmittel');
  const da = pfadStand().gesehen;
  b.appendChild(el('p', 'satz', 'Du antwortest frei in Stichpunkten. Danach hakst du ab, welche Kernpunkte drinstanden. Bestanden ist ab 50 Prozent.'));
  [[6, 30, 'Kurze Probe', 'Gut für jede Woche.'],
   [24, 120, 'Ganze Probe', 'So lang ist der Fragenteil am ' + datumText(PFAD_PRUEFUNG) + '. Die Zahl der Fragen ist eine Annahme, rund 5 Minuten je Frage.']
  ].forEach(([n, min, t, u]) => {
    const kn = el('button', 'kachel');
    kn.style.borderLeftColor = 'var(--m-blau)';
    kn.disabled = da < n;
    kn.appendChild(el('b', null, t + ': ' + n + ' Fragen, ' + min + ' Minuten'));
    kn.appendChild(el('small', null, da < n ? 'Geht auf, sobald du ' + n + ' Fragen geübt hast. Bisher sind es ' + da + '.' : u));
    if (da >= n) kn.onclick = () => startePfadPruefung(n, min);
    else kn.style.opacity = '.6';
    b.appendChild(kn);
  });
  b.appendChild(el('p', 'hin', 'Es kommen nur Fragen dran, die du schon geübt hast. Was nicht saß, wandert zurück ins Lernen.'));
  const p = STAND.pruefungen.filter(x => x.original === 'Probeprüfung').slice(-5).reverse();
  if (p.length) {
    b.appendChild(el('h2', null, 'Deine letzten Proben'));
    const t = el('table', 'tabelle');
    p.forEach(x => {
      const r = el('tr');
      r.appendChild(el('td', null, datumText(x.datum)));
      r.appendChild(el('td', null, x.anzahl + ' Fragen'));
      const e = el('td', null, x.prozent + ' %  ' + (x.bestanden ? 'bestanden' : 'noch nicht'));
      e.style.color = x.bestanden ? 'var(--gut)' : 'var(--schlecht)';
      r.appendChild(e); t.appendChild(r);
    });
    b.appendChild(t);
  }
}

/* Selbst bewerten: antippen statt Punkte schaetzen. */
function kernBewertung(b, f, c, weiter) {
  const kf = el('div', 'karte-frage');
  kf.appendChild(el('div', 'thema', 'Nr. ' + c.nr + '  ·  ' + f.max + (f.max === 1 ? ' Punkt' : ' Punkte')));
  kf.appendChild(el('div', 'f', c.f));
  kf.appendChild(el('div', 'zwischen', 'Deine Antwort'));
  kf.appendChild(el('div', 'inhalt notiz', (PR.notizen[f.id] || '').trim() || '(nichts notiert)'));
  kf.appendChild(el('div', 'zwischen', 'Tipp an, was drinstand. ' + nurEinige(c.wissen)));
  PR.haken = PR.haken || {};
  const haken = PR.haken[f.id] = PR.haken[f.id] || [];
  const kn = el('button', 'knopf breit');
  const beschrifte = () => { kn.textContent = 'Weiter mit ' + Math.min(haken.length, f.max) + ' von ' + f.max; };
  kf.appendChild(kernListe(c.wissen, haken, () => { beschrifte(); sichern(); }));
  kn.style.marginTop = '1rem';
  kn.onclick = () => weiter(Math.min(haken.length, f.max));
  beschrifte();
  kf.appendChild(kn);
  const hf = wissenHilfe(c); if (hf) kf.appendChild(hf);
  kf.appendChild(katalogKlappe(c));
  b.appendChild(kf);
}

/* Genau diese Fragen als Runde, zum Nacharbeiten nach einer Probe. */
function starteListe(ids) {
  const q = ids.slice(0, STAND.einst.rundenGroesse);
  LERN = { q, i: 0, auf: false, wahl: null, opts: {}, stil: 'mc', fach: 'alle', modus: 'plan', gesamt: q.length,
           gezaehlt: { 1: 0, 2: 0, 3: 0, 4: 0 }, punkte: 0, start: Date.now() };
  STAND.laufendeRunde = LERN;
  sichern();
  zeige('lern-karte');
}
