/* ==========================================================================
   ECO SERVIZI - surcouche de l'app (chargee APRES app.js)
   - Calculateur repense pour l'elagage (au type d'intervention, pas a l'heure x equipe)
   - Devis PDF aux couleurs ECO SERVIZI avec quantites / PU / mentions legales
   - Tresorerie solo (pas d'associe) : encaissements, depenses, perso, provision
   Les fonctions declarees ici remplacent celles du meme nom dans app.js.
   ========================================================================== */

// ---------------------------------------------------------------------------
// 1. PARAMETRES : infos societe + conditions devis
var GRILLE = { acompte: 30, validite: 30, provision: 25 };
try { var _g = JSON.parse(localStorage.getItem("ecoservizi_grille") || "{}"); ["acompte","validite","provision"].forEach(function(k){ if (typeof _g[k] === "number") GRILLE[k] = _g[k]; }); } catch(e) {}
function sauverGrille() {
  try { localStorage.setItem("ecoservizi_grille", JSON.stringify(GRILLE)); } catch(e) {}
  if (db) db.collection("config").doc("grille").set(GRILLE).catch(function(){});
}
// ---------------------------------------------------------------------------
var ECO_SOC_DEFAUT = {
  raison: "ECO SERVIZI", statut: "", adresse: "", cpVille: "",
  siret: "", tvaIntra: "", iban: "", assurance: "",
  email: "contact.ecoservizi@gmail.com", tel: "06 88 12 02 83", web: "www.ecoservizi.fr"
};
var ECO_SOC = (function(){
  var s = JSON.parse(JSON.stringify(ECO_SOC_DEFAUT));
  try { var l = JSON.parse(localStorage.getItem("ecoservizi_infos") || "{}"); Object.keys(l).forEach(function(k){ s[k] = l[k]; }); } catch(e) {}
  return s;
})();
function sauverInfosSoc() {
  try { localStorage.setItem("ecoservizi_infos", JSON.stringify(ECO_SOC)); } catch(e) {}
  if (db) db.collection("config").doc("infos").set(ECO_SOC).catch(function(){});
}
// Synchro depuis Firestore au demarrage (si modifie depuis un autre appareil)
setTimeout(function(){
  if (!db) return;
  db.collection("config").doc("grille").get().then(function(doc){
    if (doc.exists) { var s = doc.data(); ["acompte","validite","provision"].forEach(function(k){ if (typeof s[k] === "number") GRILLE[k] = s[k]; }); try { localStorage.setItem("ecoservizi_grille", JSON.stringify(GRILLE)); } catch(e){} }
  }).catch(function(){});
  db.collection("config").doc("infos").get().then(function(doc){
    if (doc.exists) { var s = doc.data(); Object.keys(s).forEach(function(k){ ECO_SOC[k] = s[k]; }); try { localStorage.setItem("ecoservizi_infos", JSON.stringify(ECO_SOC)); } catch(e){} }
  }).catch(function(){});
}, 300);

// TVA : un seul taux pour toute l'activite (20, 10 ou 0 = franchise art. 293 B)
function tauxTVA() { return TAUX_TVA; }
function libelleTVA() { return TAUX_TVA === 0 ? "TVA non applicable" : "TVA (" + Math.round(TAUX_TVA * 1000) / 10 + "%)"; }
function nomComplet() { return (utilisateurActuel && utilisateurActuel.nom ? utilisateurActuel.nom + " - " : "") + (ECO_SOC.raison || SOCIETE_NOM); }

function n2(v) { var x = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isNaN(x) ? 0 : x; }
function eur(v) { return euros(v); }
function arrondi(v) { return Math.round(v * 100) / 100; }
function dateFR(d) { d = d || new Date(); return ("0"+d.getDate()).slice(-2) + "/" + ("0"+(d.getMonth()+1)).slice(-2) + "/" + d.getFullYear(); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }


// ---------------------------------------------------------------------------
// 2. CALCULATEUR : meme logique qu'avant (72 EUR x heures x intervenants + fournitures)
//    seule la TVA suit le reglage (20 / 10 / franchise)
// ---------------------------------------------------------------------------
function calculer() {
  var w = etat.interv < 1 ? 1 : etat.interv;
  var h = parseFloat(etat.heures) || 0;
  var s = parseFloat(etat.fournitures) || 0;
  var htPrincipal = h * 72 * w + s;
  ecrire("cr-h", euros(h * 72 * w));
  var el_h = trouverEl("cv-h");
  if (el_h) { el_h.textContent = etat.heures || "0"; el_h.classList.toggle("vide", !etat.heures); }
  var el_s = trouverEl("cv-s");
  if (el_s) { el_s.textContent = etat.fournitures || "0"; el_s.classList.toggle("vide", !etat.fournitures); }
  var htLignes = 0;
  for (var i = 0; i < lignes.length; i++) {
    var lg = lignes[i];
    var lw = lg.interv < 1 ? 1 : lg.interv;
    var lh = parseFloat(lg.heures) || 0;
    var ls = parseFloat(lg.fournitures) || 0;
    var ht = lh * 72 * lw + ls;
    htLignes += ht;
    ecrire("lstot-" + lg.id, euros(ht));
    ecrire("lcr-h-" + lg.id, euros(lh * 72 * lw));
  }
  var totalHT = htPrincipal + htLignes;
  var tva = totalHT * TAUX_TVA;
  var ttc = totalHT + tva;
  ecrire("total-ht", euros(totalHT));
  ecrire("total-tva", euros(tva));
  ecrire("total-ttc", euros(ttc));
  ecrire("lbl-tva", libelleTVA());
  return { ht: totalHT, tva: tva, ttc: ttc };
}
function syncTotaux2() {
  var t = calculer();
  ecrire("total-ht2", euros(t.ht));
  ecrire("total-tva2", euros(t.tva));
  ecrire("total-ttc2", euros(t.ttc));
  ecrire("lbl-tva2", libelleTVA());
}

// Memes lignes qu'avant + le detail (heures x intervenants, fournitures) pour le PDF
function construireRangees() {
  var rangees = [];
  function ligne(prests, autre, autreTexte, desig, h, w, s, defaut) {
    var total = h * 72 * w + s;
    if (total <= 0) return;
    var pn = prests.map(function(p) { return nomPrests[p] || p; });
    if (autre && autreTexte) pn.push(autreTexte);
    var lbl = pn.length > 0 ? pn.join(", ") : defaut;
    if (desig) lbl = lbl + " - " + desig;
    var det = [];
    if (h > 0) det.push(String(h).replace(".", ",") + " h x " + w + " intervenant" + (w > 1 ? "s" : "") + " x 72 €");
    if (s > 0) det.push("fournitures " + euros(s));
    rangees.push({ label: lbl, detail: det.join(" + "), total: total });
  }
  ligne(etat.prests, etat.autre, etat.autreTexte, lireChamp("main-designation"), parseFloat(etat.heures) || 0, etat.interv < 1 ? 1 : etat.interv, parseFloat(etat.fournitures) || 0, "Prestation");
  for (var i = 0; i < lignes.length; i++) {
    var lg = lignes[i];
    ligne(lg.prests, lg.autre, lg.autreTexte, lg.designation, parseFloat(lg.heures) || 0, lg.interv < 1 ? 1 : lg.interv, parseFloat(lg.fournitures) || 0, "Prestation " + (i + 2));
  }
  return rangees;
}

// ---------------------------------------------------------------------------
// 3. DEVIS : historique, rechargement, PDF
// ---------------------------------------------------------------------------
function logoDevis() {
  return "<img src='" + (SOCIETE_LOGO || (LOGO_DEVIS_IMG.match(/src="([^"]+)"/) || [])[1] || "") + "' style='height:58px;object-fit:contain' alt=''/>";
}

// Construit le HTML A4 du devis (utilise pour le devis en cours ET l'historique)
function htmlDevisEco(o) {
  var S = ECO_SOC, OR = "#E8650A", AN = "#191919";
  var taux = (typeof o.taux === "number") ? o.taux : TAUX_TVA;
  var lignesHTML = "";
  var avecQte = (o.rows || []).some(function(r){ return typeof r.qte === "number"; });
  (o.rows || []).forEach(function(r, i){
    if (!avecQte) {
      lignesHTML += "<tr style='background:" + (i % 2 ? "#F7F4F0" : "#FFFFFF") + "'><td style='padding:9px 10px;font-size:12px'><b>" + echapper(r.label || "") + "</b>" + (r.detail ? "<div style='font-size:10px;color:#777;margin-top:2px'>" + echapper(r.detail) + "</div>" : "") + "</td><td style='padding:9px 10px;text-align:right;font-weight:700;font-size:12px;white-space:nowrap'>" + (r.total || 0).toFixed(2) + " \u20AC</td></tr>";
      return;
    }
    var qte = (typeof r.qte === "number") ? (Math.round(r.qte * 100) / 100).toLocaleString("fr-FR") : "";
    var pu = (typeof r.pu === "number") ? r.pu.toFixed(2) : "";
    lignesHTML += "<tr style='background:" + (i % 2 ? "#F7F4F0" : "#FFFFFF") + "'>" +
      "<td style='padding:8px 10px;font-size:12px'><b>" + echapper(r.label || "") + "</b>" + (r.detail ? "<div style='font-size:10px;color:#777;margin-top:2px'>" + echapper(r.detail) + "</div>" : "") + "</td>" +
      "<td style='padding:8px 6px;text-align:center;font-size:11px;white-space:nowrap'>" + qte + " " + echapper(r.unite || "") + "</td>" +
      "<td style='padding:8px 6px;text-align:right;font-size:11px;white-space:nowrap'>" + pu + "</td>" +
      "<td style='padding:8px 10px;text-align:right;font-weight:700;font-size:12px;white-space:nowrap'>" + (r.total || 0).toFixed(2) + " €</td></tr>";
  });
  var acompte = arrondi(o.ttc * GRILLE.acompte / 100);
  var h = "<!DOCTYPE html><html><head><meta charset='UTF-8'><title>Devis " + echapper(o.num) + "</title><style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Arial,Helvetica,sans-serif;color:#1C1C1E;font-size:13px;padding:26px 28px}@page{size:A4;margin:10mm}@media print{body{padding:0}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}}table{border-collapse:collapse;width:100%}</style></head><body>";
  h += "<div style='display:flex;justify-content:space-between;align-items:flex-start'>" + logoDevis() +
       "<div style='text-align:right'><div style='font-size:26px;font-weight:800;color:" + AN + ";letter-spacing:1px'>DEVIS</div>" +
       "<div style='font-size:11px;color:#777;margin-top:3px'>N° " + echapper(o.num) + "</div><div style='font-size:11px;color:#777'>Date : " + echapper(o.date) + "</div>" +
       "<div style='font-size:11px;color:#777'>Valable " + GRILLE.validite + " jours</div></div></div>";
  h += "<div style='height:3px;background:" + OR + ";border-radius:2px;margin:12px 0 14px'></div>";
  h += "<div style='display:flex;justify-content:space-between;gap:16px;margin-bottom:16px'>" +
       "<div style='font-size:10.5px;color:#555;line-height:1.7'><div style='font-size:13px;font-weight:800;color:" + AN + "'>" + echapper(S.raison || "ECO SERVIZI") + "</div>" +
       (S.adresse ? echapper(S.adresse) + "<br/>" : "") + (S.cpVille ? echapper(S.cpVille) + "<br/>" : "") +
       (S.tel ? "Tél. " + echapper(S.tel) + "<br/>" : "") + (S.email ? echapper(S.email) : "") + "</div>" +
       "<div style='background:#F7F4F0;border-left:3px solid " + OR + ";border-radius:6px;padding:11px 14px;min-width:200px'><div style='font-size:9px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#999;margin-bottom:5px'>Client</div>" +
       (o.client ? "<div style='font-size:13px;font-weight:700;margin-bottom:2px'>" + echapper(o.client) + "</div>" : "") +
       (o.adresse ? "<div style='font-size:11px;color:#555'>" + echapper(o.adresse) + "</div>" : "") +
       (o.email ? "<div style='font-size:11px;color:#555'>" + echapper(o.email) + "</div>" : "") +
       (o.tel ? "<div style='font-size:11px;color:#555'>" + echapper(o.tel) + "</div>" : "") + "</div></div>";
  h += "<table style='margin-bottom:14px'><thead><tr style='background:" + AN + "'>" +
       "" + (avecQte ? "<th style='padding:8px 10px;text-align:left;color:#fff;font-size:10.5px'>Désignation</th><th style='padding:8px 6px;color:#fff;font-size:10.5px'>Qté</th><th style='padding:8px 6px;text-align:right;color:#fff;font-size:10.5px'>PU HT</th><th style='padding:8px 10px;text-align:right;color:#fff;font-size:10.5px'>Total HT</th>" : "<th style='padding:8px 10px;text-align:left;color:#fff;font-size:10.5px'>Désignation</th><th style='padding:8px 10px;text-align:right;color:#fff;font-size:10.5px'>Montant HT</th>") + "</tr></thead><tbody>" + lignesHTML + "</tbody></table>";
  h += "<div style='display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:16px'>" +
       "<div style='flex:1;font-size:10.5px;color:#555;line-height:1.6'>" + (taux === 0 ? "<b>TVA non applicable, art. 293 B du CGI</b><br/>" : "") +
       "Acompte à la commande : <b>" + GRILLE.acompte + " %</b> soit " + acompte.toFixed(2) + " €<br/>Solde à réception de facture." +
       (S.iban ? "<br/>Règlement par virement : IBAN " + echapper(S.iban) : "") + "</div>" +
       "<div style='width:230px;border:1px solid #e5e5e5;border-radius:8px;overflow:hidden'>" +
       "<div style='display:flex;justify-content:space-between;padding:8px 14px;border-bottom:1px solid #eee'><span style='color:#666'>Total HT</span><b>" + o.ht.toFixed(2) + " €</b></div>" +
       (taux > 0 ? "<div style='display:flex;justify-content:space-between;padding:8px 14px;border-bottom:1px solid #eee'><span style='color:#666'>TVA " + Math.round(taux * 1000) / 10 + " %</span><b>" + o.tva.toFixed(2) + " €</b></div>" : "") +
       "<div style='display:flex;justify-content:space-between;padding:11px 14px;background:" + OR + ";color:#fff;font-weight:800;font-size:14px'><span>" + (taux > 0 ? "Total TTC" : "Net à payer") + "</span><span>" + o.ttc.toFixed(2) + " €</span></div></div></div>";
  if (o.photosHTML) h += o.photosHTML;
  h += "<div style='display:flex;gap:16px;margin-top:8px'>" +
       "<div style='flex:1;font-size:8px;color:#999;line-height:1.6;text-align:justify'><b style='color:#777;text-transform:uppercase;letter-spacing:.06em'>Conditions</b><br/>" +
       "Devis valable " + GRILLE.validite + " jours. Travaux réalisés selon les règles de l'art de l'élagage. Le client garantit l'accès au chantier et signale tout réseau (électrique, téléphonique, gaz) à proximité. " +
       "Sauf mention contraire, les déchets verts sont évacués uniquement si une ligne « Évacuation » figure au devis. Les dates d'intervention peuvent être décalées en cas d'intempéries ou de vent fort. " +
       "Toute prestation non prévue fera l'objet d'un avenant. En cas de retard de paiement, pénalités au taux légal et indemnité forfaitaire de 40 € pour frais de recouvrement (professionnels).</div>" +
       "<div style='width:210px;border:1px dashed #bbb;border-radius:8px;padding:9px;font-size:9.5px;color:#666;min-height:78px'>Bon pour accord<br/><span style='font-size:8.5px;color:#999'>Date, signature, mention « lu et approuvé »</span></div></div>";
  var legal = [S.raison || "ECO SERVIZI"];
  if (S.statut) legal.push(S.statut);
  if (S.adresse || S.cpVille) legal.push([S.adresse, S.cpVille].filter(Boolean).join(", "));
  if (S.siret) legal.push("SIRET " + S.siret);
  if (S.tvaIntra) legal.push("TVA " + S.tvaIntra);
  if (S.assurance) legal.push("Assurance RC Pro : " + S.assurance);
  h += "<div style='border-top:1px solid #ddd;margin-top:14px;padding-top:8px;text-align:center;font-size:8.5px;color:#888;line-height:1.7'>" + legal.map(echapper).join(" &bull; ") +
       (S.siret ? "" : "<br/><span style='color:#E8650A'>Mentions légales à compléter dans Réglages &gt; Infos légales</span>") + "</div>";
  h += "</body></html>";
  return h;
}

function photosDevisHTML() {
  if (!etat.photos || !etat.photos.length) return "";
  var h = "<div style='margin:6px 0 12px'><div style='font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#E8650A;margin-bottom:6px'>Photos du chantier</div><div style='display:flex;flex-wrap:wrap;gap:5px'>";
  etat.photos.forEach(function(p){ h += "<img src='" + p + "' style='width:150px;height:115px;object-fit:cover;border-radius:5px;border:1px solid #eee'/>"; });
  return h + "</div></div>";
}

function construireDevis() {
  var t = calculer();
  var b = { rows: construireRangees(), ht: t.ht, tva: t.tva, ttc: t.ttc };
  return htmlDevisEco({
    num: lireChamp("d-num") || "001", date: lireChamp("d-date") || dateFR(),
    client: lireChamp("c-nom"), adresse: lireChamp("c-adresse"), email: lireChamp("c-email"), tel: lireChamp("c-tel"),
    rows: b.rows, ht: b.ht, tva: b.tva, ttc: b.ttc, taux: TAUX_TVA, photosHTML: photosDevisHTML()
  });
}

function voirDevisPDF(d) {
  var snap = d.snapshot || {};
  var ht = d.totalHT || 0, ttc = d.totalTTC || 0;
  var rows = (snap.rangees && snap.rangees.length) ? snap.rangees : [{ label: "Prestation", total: ht }];
  var taux = (typeof d.tauxTVA === "number") ? d.tauxTVA : (ht > 0 ? arrondi((ttc - ht) / ht) : TAUX_TVA);
  var html = htmlDevisEco({ num: d.num || "", date: d.date || "", client: d.client, adresse: d.adresse, email: d.email, tel: d.tel, rows: rows, ht: ht, tva: arrondi(ttc - ht), ttc: ttc, taux: taux });
  var ancien = document.getElementById("overlay-voir-devis"); if (ancien) ancien.remove();
  var ov = document.createElement("div");
  ov.id = "overlay-voir-devis";
  ov.style.cssText = "position:fixed;inset:0;z-index:9999999;background:#FFFFFF;display:flex;flex-direction:column";
  var barre = document.createElement("div");
  barre.style.cssText = "background:#191919;color:#FFFFFF;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;padding-top:calc(env(safe-area-inset-top,44px) + 6px);gap:10px";
  barre.innerHTML = "<button id='vd-f' style='background:rgba(255,255,255,.15);border:none;color:#fff;padding:7px 14px;border-radius:20px;font-size:14px;font-weight:600'>Fermer</button><span style='font-size:15px;font-weight:700;flex:1;text-align:center'>Devis N°" + echapper(d.num || "") + "</span><button id='vd-p' style='background:#E8650A;border:none;color:#fff;padding:7px 14px;border-radius:20px;font-size:14px;font-weight:700'>Sauvegarder PDF</button>";
  var fr = document.createElement("iframe");
  fr.id = "iframe-voir-devis"; fr.style.cssText = "flex:1;border:none;width:100%"; fr.srcdoc = html;
  ov.appendChild(barre); ov.appendChild(fr); document.body.appendChild(ov);
  document.getElementById("vd-f").onclick = function(){ ov.remove(); };
  document.getElementById("vd-p").onclick = function(){ if (fr.contentWindow) fr.contentWindow.print(); };
}

// ---------------------------------------------------------------------------
// 5. TRESORERIE SOLO
// ---------------------------------------------------------------------------
var TR_DOC = "eco";
var TR = { annee: new Date().getFullYear(), mois: new Date().getMonth(), onglet: "enc", cat: "Carburant" };
var TR_CATS = ["Carburant", "Materiel / entretien", "Location", "Dechetterie", "Assurance", "URSSAF / impots", "Telephone / web", "Sous-traitance", "Autre"];
var TR_MODES = ["Virement", "Cheque", "Especes", "CB"];
var MOIS_C = ["Jan", "Fev", "Mar", "Avr", "Mai", "Juin", "Juil", "Aou", "Sep", "Oct", "Nov", "Dec"];
var MOIS_L = ["Janvier", "Fevrier", "Mars", "Avril", "Mai", "Juin", "Juillet", "Aout", "Septembre", "Octobre", "Novembre", "Decembre"];

function trNormal(d) {
  d = d || {};
  return { encaissements: d.encaissements || [], depenses: d.depenses || [], mouvements: d.mouvements || [], soldeInitial: d.soldeInitial || 0 };
}
function trDate(s) { var p = String(s || "").split("/"); return p.length === 3 ? { j: +p[0], m: +p[1] - 1, a: +p[2] } : null; }
function trDans(s, a, m) { var d = trDate(s); return !!d && d.a === a && (m < 0 || d.m === m); }
function trHT(ttc) { return TAUX_TVA > 0 ? ttc / (1 + TAUX_TVA) : ttc; }
function somme(arr, f) { return arr.reduce(function(s, x){ return s + (f ? f(x) : (x.montant || 0)); }, 0); }
function trSauver(d) { return db.collection("tresorerie").doc(TR_DOC).set(d).then(function(){ chargerTresorerie(); }).catch(function(e){ afficherToast("Erreur : " + e.message); }); }
function inpDateVersFR(v) { if (!v) return dateFR(); var p = v.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
function aujourdhuiISO() { var d = new Date(); return d.getFullYear() + "-" + ("0"+(d.getMonth()+1)).slice(-2) + "-" + ("0"+d.getDate()).slice(-2); }

function chargerTresorerie() {
  var body = document.getElementById("tresor-body"); if (!body) return;
  Promise.all([db.collection("tresorerie").doc(TR_DOC).get(), db.collection("contrats").get()]).then(function(res){
    var contrats = []; res[1].forEach(function(doc){ contrats.push(Object.assign({ _id: doc.id }, doc.data())); });
    afficherTresorerie(res[0].exists ? res[0].data() : {}, contrats);
  }).catch(function(e){ body.innerHTML = "<div class='tr-vide' style='color:var(--erreur)'>Erreur : " + e.message + "</div>"; });
}

function afficherTresorerie(raw, contrats) {
  var body = document.getElementById("tresor-body"); if (!body) return;
  var d = trNormal(raw); contrats = (contrats || []).filter(function(c){ return c.type !== "ponctuel"; });
  var A = TR.annee, M = TR.mois;
  // Tout-temps
  var encOK = d.encaissements.filter(function(e){ return e.valide; });
  var apports = d.mouvements.filter(function(x){ return x.type === "apport"; });
  var prels = d.mouvements.filter(function(x){ return x.type === "prelevement"; });
  var solde = d.soldeInitial + somme(encOK) + somme(apports) - somme(d.depenses) - somme(prels);
  var aEnc = somme(d.encaissements.filter(function(e){ return !e.valide; }));
  // Provision charges sur l'annee civile en cours
  var anC = new Date().getFullYear();
  var provAn = somme(encOK.filter(function(e){ return trDans(e.date, anC, -1); }), function(e){ return trHT(e.montant || 0); }) * GRILLE.provision / 100;
  var payeAn = somme(d.depenses.filter(function(x){ return x.categorie === "URSSAF / impots" && trDans(x.date, anC, -1); }));
  var resteProv = Math.max(0, provAn - payeAn);
  var dispo = solde - resteProv;
  // Periode choisie
  var encP = encOK.filter(function(e){ return trDans(e.date, A, M); });
  var depP = d.depenses.filter(function(x){ return trDans(x.date, A, M); });
  var prelP = prels.filter(function(x){ return trDans(x.date, A, M); });
  var caP = somme(encP), depTot = somme(depP), resP = caP - depTot;
  // Previsionnel 3 mois
  var recMens = somme(contrats, function(c){ return c.montantMensuel || 0; });
  var moisEcoules = Math.max(1, new Date().getMonth() + 1);
  var depMoy = somme(d.depenses.filter(function(x){ return trDans(x.date, anC, -1); })) / moisEcoules;
  var prev3 = dispo + aEnc + recMens * 3 - depMoy * 3;
  var libP = M < 0 ? String(A) : (MOIS_L[M] + " " + A);

  var h = "";
  h += "<div class='tr-kpis'>" +
    "<div class='tr-kpi hero'><div class='l'>Disponible reel</div><div class='v' style='color:" + (dispo >= 0 ? "#fff" : "#F87171") + "'>" + euros(dispo) + "</div>" +
      "<div class='s'>Solde estime " + euros(solde) + " − charges a provisionner " + euros(resteProv) + "<br/>(" + GRILLE.provision + "% du HT encaisse en " + anC + ", deja paye : " + euros(payeAn) + ")</div></div>" +
    "<div class='tr-kpi'><div class='v' style='color:var(--bleu)'>" + euros(aEnc) + "</div><div class='l'>A encaisser</div></div>" +
    "<div class='tr-kpi'><div class='v' style='color:" + (prev3 >= 0 ? "var(--succes)" : "var(--erreur)") + "'>" + euros(prev3) + "</div><div class='l'>Prevision a 3 mois</div></div>" +
  "</div>";
  // Periode
  h += "<div class='tr-per'><button data-tr='annee' data-v='-1'>‹</button><button class='" + (M < 0 ? "on" : "") + "' data-tr='mois' data-v='-1'>" + A + "</button>";
  for (var m = 0; m < 12; m++) h += "<button class='" + (M === m ? "on" : "") + "' data-tr='mois' data-v='" + m + "'>" + MOIS_C[m] + "</button>";
  h += "<button data-tr='annee' data-v='1'>›</button></div>";
  // Graph annee
  var encM = [], depM = [];
  for (var i = 0; i < 12; i++) { encM.push(somme(encOK.filter(function(e){ return trDans(e.date, A, i); }))); depM.push(somme(d.depenses.filter(function(x){ return trDans(x.date, A, i); }))); }
  var mx = Math.max.apply(null, encM.concat(depM).concat([1]));
  h += "<div class='tr-card'><div class='tr-titre'>" + libP + "</div>" +
    "<div class='tr-ligne'><span>Encaisse</span><b style='color:var(--succes)'>" + euros(caP) + "</b></div>" +
    "<div class='tr-ligne'><span>Depenses</span><b style='color:var(--erreur)'>− " + euros(depTot) + "</b></div>" +
    "<div class='tr-ligne' style='border-top:1px solid var(--bord);margin-top:3px;padding-top:8px'><span><b>Resultat</b></span><b style='color:" + (resP >= 0 ? "var(--succes)" : "var(--erreur)") + "'>" + euros(resP) + "</b></div>" +
    "<div class='tr-ligne'><span style='color:var(--txt-3)'>Preleve pour toi</span><span style='color:var(--txt-3)'>" + euros(somme(prelP)) + "</span></div>" +
    "<div class='tr-bars'>" + encM.map(function(v, j){
      return "<div class='c" + (j === M ? " on" : "") + "' data-tr='mois' data-v='" + j + "'><div class='p'><i style='height:" + Math.round(v / mx * 100) + "%;background:#16A34A'></i><i style='height:" + Math.round(depM[j] / mx * 100) + "%;background:#E8650A'></i></div><span>" + MOIS_C[j].charAt(0) + "</span></div>";
    }).join("") + "</div><div class='tr-leg'><span><i style='background:#16A34A'></i>Encaisse</span><span><i style='background:#E8650A'></i>Depenses</span></div></div>";
  // Onglets
  var tabs = [["enc", "Encaiss."], ["dep", "Depenses"], ["perso", "Perso"], ["rec", "Recurrents"]];
  h += "<div class='tr-tabs'>" + tabs.map(function(t){ return "<button class='" + (TR.onglet === t[0] ? "on" : "") + "' data-tr='onglet' data-v='" + t[0] + "'>" + t[1] + "</button>"; }).join("") + "</div>";
  h += "<div class='tr-card'>";
  if (TR.onglet === "enc") {
    var att = d.encaissements.filter(function(e){ return !e.valide; });
    var vus = d.encaissements.filter(function(e){ return e.valide && trDans(e.date, A, M); });
    h += "<div class='tr-titre'>En attente de paiement (" + att.length + ")</div>";
    h += att.length ? att.map(function(e){ return trLigneEnc(e); }).join("") : "<div class='tr-vide'>Rien en attente 👍</div>";
    h += "<div class='tr-titre' style='margin-top:12px'>Encaisses · " + libP + " (" + vus.length + ")</div>";
    h += vus.length ? vus.map(function(e){ return trLigneEnc(e); }).join("") : "<div class='tr-vide'>Aucun encaissement</div>";
    h += "<div class='tr-form'><input class='plein' id='tr-e-cl' placeholder='Client'/><input id='tr-e-mt' type='number' inputmode='decimal' placeholder='Montant TTC'/>" +
      "<select id='tr-e-mode'>" + TR_MODES.map(function(x){ return "<option>" + x + "</option>"; }).join("") + "</select><input id='tr-e-dt' type='date' value='" + aujourdhuiISO() + "'/>" +
      "<select id='tr-e-st'><option value='0'>A encaisser</option><option value='1'>Deja encaisse</option></select>" +
      "<button class='tr-btn plein' data-tr='addEnc'>+ Ajouter un encaissement</button></div>";
  } else if (TR.onglet === "dep") {
    var dl = depP.slice().sort(function(a, b){ return (trDate(b.date) || {j:0}).j - (trDate(a.date) || {j:0}).j; });
    var parCat = {}; depP.forEach(function(x){ parCat[x.categorie || "Autre"] = (parCat[x.categorie || "Autre"] || 0) + (x.montant || 0); });
    var cats = Object.keys(parCat).sort(function(a, b){ return parCat[b] - parCat[a]; });
    h += "<div class='tr-titre'>Depenses · " + libP + "</div>";
    if (cats.length) h += cats.map(function(c){ return "<div class='tr-ligne'><span>" + echapper(c) + "</span><b>" + euros(parCat[c]) + "</b></div>"; }).join("") + "<div style='height:8px'></div>";
    h += dl.length ? dl.map(function(x){ return "<div class='tr-item'><div class='info'><div class='n'>" + echapper(x.libelle || x.categorie) + "</div><div class='d'>" + echapper(x.date) + " · " + echapper(x.categorie || "") + "</div></div><div class='m' style='color:var(--erreur)'>−" + euros(x.montant || 0) + "</div><button class='tr-x' data-tr='delDep' data-v='" + x.id + "'>×</button></div>"; }).join("") : "<div class='tr-vide'>Aucune depense sur la periode</div>";
    h += "<div class='tr-form'><select class='plein' id='tr-d-cat'>" + TR_CATS.map(function(c){ return "<option" + (c === TR.cat ? " selected" : "") + ">" + c + "</option>"; }).join("") + "</select>" +
      "<input class='plein' id='tr-d-lib' placeholder='Libelle (ex : plein camion, chaine tronconneuse)'/><input id='tr-d-mt' type='number' inputmode='decimal' placeholder='Montant'/><input id='tr-d-dt' type='date' value='" + aujourdhuiISO() + "'/>" +
      "<button class='tr-btn plein' data-tr='addDep'>+ Ajouter une depense</button></div>";
  } else if (TR.onglet === "perso") {
    var mv = d.mouvements.filter(function(x){ return trDans(x.date, A, M); });
    h += "<div class='tr-titre'>Apports et prelevements · " + libP + "</div><div style='font-size:12px;color:var(--txt-3);margin-bottom:8px'>Ce que tu te verses (prelevement) ou que tu remets dans l'entreprise (apport).</div>";
    h += "<div class='tr-ligne'><span>Total preleve " + A + "</span><b>" + euros(somme(prels.filter(function(x){ return trDans(x.date, A, -1); }))) + "</b></div>";
    h += mv.length ? mv.map(function(x){ var pos = x.type === "apport"; return "<div class='tr-item'><div class='info'><div class='n'>" + (pos ? "Apport" : "Prelevement") + (x.libelle ? " · " + echapper(x.libelle) : "") + "</div><div class='d'>" + echapper(x.date) + "</div></div><div class='m' style='color:" + (pos ? "var(--succes)" : "var(--eco-orange)") + "'>" + (pos ? "+" : "−") + euros(x.montant || 0) + "</div><button class='tr-x' data-tr='delMv' data-v='" + x.id + "'>×</button></div>"; }).join("") : "<div class='tr-vide'>Aucun mouvement</div>";
    h += "<div class='tr-form'><select id='tr-m-type'><option value='prelevement'>Prelevement (pour moi)</option><option value='apport'>Apport (dans la boite)</option></select><input id='tr-m-mt' type='number' inputmode='decimal' placeholder='Montant'/>" +
      "<input id='tr-m-lib' placeholder='Motif (optionnel)'/><input id='tr-m-dt' type='date' value='" + aujourdhuiISO() + "'/><button class='tr-btn plein' data-tr='addMv'>+ Enregistrer</button></div>";
  } else {
    h += "<div class='tr-titre'>Contrats recurrents</div><div style='font-size:12px;color:var(--txt-3);margin-bottom:8px'>Entretiens reguliers factures chaque mois/trimestre. Utilises pour la prevision.</div>";
    h += contrats.length ? contrats.map(function(c){ var tri = c.periodicite === "trimestriel"; return "<div class='tr-item'><div class='info'><div class='n'>" + echapper(c.client || "") + "</div><div class='d'>" + (tri ? euros((c.montantMensuel || 0) * 3) + " / trimestre" : euros(c.montantMensuel || 0) + " / mois") + " · " + euros((c.montantMensuel || 0) * 12) + " / an</div></div><button class='tr-x' data-tr='delCt' data-v='" + c._id + "'>×</button></div>"; }).join("") : "<div class='tr-vide'>Aucun contrat</div>";
    h += "<div class='tr-ligne' style='margin-top:4px'><span>Total mensuel</span><b>" + euros(recMens) + "</b></div>";
    h += "<div class='tr-form'><input class='plein' id='tr-c-cl' placeholder='Client'/><input id='tr-c-mt' type='number' inputmode='decimal' placeholder='Montant TTC'/><select id='tr-c-per'><option value='mensuel'>par mois</option><option value='trimestriel'>par trimestre</option></select><button class='tr-btn plein' data-tr='addCt'>+ Ajouter un contrat</button></div>";
  }
  h += "</div>";
  // Parametres
  h += "<div class='tr-card'><div class='tr-titre'>Parametres</div><div class='tr-form'>" +
    "<label style='font-size:11px;color:var(--txt-3)'>Solde bancaire de depart<input id='tr-p-solde' type='number' inputmode='decimal' value='" + d.soldeInitial + "'/></label>" +
    "<label style='font-size:11px;color:var(--txt-3)'>Provision charges (% du HT)<input id='tr-p-prov' type='number' inputmode='decimal' value='" + GRILLE.provision + "'/></label>" +
    "<button class='tr-btn sec plein' data-tr='params'>Enregistrer les parametres</button>" +
    "<button class='tr-btn sec plein' data-tr='recap'>📄 Recap du mois (PDF)</button></div></div>";
  body.innerHTML = h;
  body._trData = d;
  if (!body.dataset.branche) {
    body.dataset.branche = "1";
    body.addEventListener("click", function(e){ var b = e.target.closest("[data-tr]"); if (b) actionTresor(b.getAttribute("data-tr"), b.getAttribute("data-v"), body._trData); });
  }
}

function trLigneEnc(e) {
  return "<div class='tr-item'><button class='tr-rond" + (e.valide ? " on" : "") + "' data-tr='togEnc' data-v='" + e.id + "'>" + (e.valide ? "✓" : "") + "</button>" +
    "<div class='info'><div class='n'>" + echapper(e.client || "") + (e.num ? " <span style='font-weight:400;color:var(--txt-3)'>· " + echapper(e.num) + "</span>" : "") + "</div><div class='d'>" + echapper(e.date || "") + (e.mode ? " · " + echapper(e.mode) : "") + (e.valide ? "" : " · en attente") + "</div></div>" +
    "<div class='m' style='color:" + (e.valide ? "var(--succes)" : "var(--txt-3)") + "'>" + euros(e.montant || 0) + "</div><button class='tr-x' data-tr='delEnc' data-v='" + e.id + "'>×</button></div>";
}

function actionTresor(act, v, d) {
  function val(id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; }
  // Donnees anciennes sans id : on en attribue
  ["encaissements", "depenses", "mouvements"].forEach(function(k){ d[k].forEach(function(x){ if (!x.id) x.id = uid(); }); });
  if (act === "mois") { TR.mois = parseInt(v, 10); chargerTresorerie(); return; }
  if (act === "annee") { TR.annee += parseInt(v, 10); chargerTresorerie(); return; }
  if (act === "onglet") { TR.onglet = v; chargerTresorerie(); return; }
  if (act === "recap") { genererRecapMensuel(); return; }
  if (act === "togEnc") {
    var e = d.encaissements.find(function(x){ return x.id === v; }); if (!e) return;
    e.valide = !e.valide;
    if (e.valide) { e.dateFacture = e.dateFacture || e.date; e.date = dateFR(); }
    trSauver(d); afficherToast(e.valide ? "Encaisse ✓" : "Remis en attente"); return;
  }
  if (act === "delEnc" || act === "delDep" || act === "delMv") {
    if (!confirm("Supprimer cette ligne ?")) return;
    var key = act === "delEnc" ? "encaissements" : act === "delDep" ? "depenses" : "mouvements";
    var gone = d[key].find(function(x){ return x.id === v; });
    d[key] = d[key].filter(function(x){ return x.id !== v; });
    if (gone && gone.devisId) db.collection("devis").doc(gone.devisId).update({ allocatedTo: "" }).catch(function(){});
    trSauver(d); return;
  }
  if (act === "addEnc") {
    var cl = val("tr-e-cl"), mt = n2(val("tr-e-mt"));
    if (!cl || mt <= 0) { afficherToast("Client et montant"); return; }
    d.encaissements.push({ id: uid(), client: cl, montant: mt, mode: val("tr-e-mode"), date: inpDateVersFR(val("tr-e-dt")), valide: val("tr-e-st") === "1" });
    trSauver(d); return;
  }
  if (act === "addDep") {
    var mt2 = n2(val("tr-d-mt")); TR.cat = val("tr-d-cat");
    if (mt2 <= 0) { afficherToast("Indique un montant"); return; }
    d.depenses.push({ id: uid(), categorie: TR.cat, libelle: val("tr-d-lib"), montant: mt2, date: inpDateVersFR(val("tr-d-dt")) });
    trSauver(d); return;
  }
  if (act === "addMv") {
    var mt3 = n2(val("tr-m-mt"));
    if (mt3 <= 0) { afficherToast("Indique un montant"); return; }
    d.mouvements.push({ id: uid(), type: val("tr-m-type"), libelle: val("tr-m-lib"), montant: mt3, date: inpDateVersFR(val("tr-m-dt")) });
    trSauver(d); return;
  }
  if (act === "addCt") {
    var c = val("tr-c-cl"), mc = n2(val("tr-c-mt")), per = val("tr-c-per");
    if (!c || mc <= 0) { afficherToast("Client et montant"); return; }
    db.collection("contrats").add({ type: "recurrent", periodicite: per, client: c, montantMensuel: per === "trimestriel" ? mc / 3 : mc, date: new Date().toISOString() }).then(chargerTresorerie);
    return;
  }
  if (act === "delCt") { if (confirm("Supprimer ce contrat ?")) db.collection("contrats").doc(v).delete().then(chargerTresorerie); return; }
  if (act === "params") {
    d.soldeInitial = n2(val("tr-p-solde"));
    GRILLE.provision = n2(val("tr-p-prov")) || 0; sauverGrille();
    trSauver(d); afficherToast("Parametres enregistres"); return;
  }
}

// Bouton "+ Tres." de l'historique : le devis passe en "a encaisser"
function ajouterDevisATresorerie(d) {
  if (d.allocatedTo) { retirerDevisDeTresorerie(d); return; }
  if (!confirm("Facture envoyee ?\n" + (d.client || "") + " · " + (d.totalTTC || 0).toFixed(2) + " EUR TTC\n\nLe montant passe en \"a encaisser\" dans la tresorerie.")) return;
  var ref = db.collection("tresorerie").doc(TR_DOC);
  ref.get().then(function(doc){
    var t = trNormal(doc.exists ? doc.data() : {});
    t.encaissements.push({ id: uid(), client: d.client || "Sans nom", num: d.num || "", montant: d.totalTTC || 0, valide: false, date: dateFR(), devisId: d._id || "" });
    return ref.set(t);
  }).then(function(){
    if (d._id) db.collection("devis").doc(d._id).update({ allocatedTo: "Facture" }).catch(function(){});
    d.allocatedTo = "Facture";
    var bt = document.getElementById("bt-" + (d._id || ""));
    if (bt) { bt.textContent = "Fact."; bt.style.background = "rgba(52,199,89,.2)"; bt.style.color = "var(--succes)"; }
    afficherToast("Ajoute aux encaissements a venir");
  }).catch(function(e){ afficherToast("Erreur : " + e.message); });
}
function retirerDevisDeTresorerie(d) {
  if (!confirm("Retirer ce devis de la tresorerie ?\n" + (d.client || "") + " · " + (d.totalTTC || 0).toFixed(2) + " EUR")) return;
  var ref = db.collection("tresorerie").doc(TR_DOC);
  ref.get().then(function(doc){
    var t = trNormal(doc.exists ? doc.data() : {});
    var i = t.encaissements.findIndex(function(e){ return (d._id && e.devisId === d._id) || (e.client === (d.client || "Sans nom") && Math.abs((e.montant || 0) - (d.totalTTC || 0)) < 0.01); });
    if (i >= 0) t.encaissements.splice(i, 1);
    return ref.set(t);
  }).then(function(){
    if (d._id) db.collection("devis").doc(d._id).update({ allocatedTo: "" }).catch(function(){});
    d.allocatedTo = "";
    var bt = document.getElementById("bt-" + (d._id || ""));
    if (bt) { bt.textContent = "+ Tres."; bt.style.background = "rgba(232,101,10,.15)"; bt.style.color = "var(--or-2)"; }
    afficherToast("Retire de la tresorerie");
  }).catch(function(e){ afficherToast("Erreur : " + e.message); });
}

// Accueil : CA HT du mois / de l'annee = encaissements reellement recus
function majCAAccueil() {
  if (!db) return;
  var now = new Date();
  db.collection("tresorerie").doc(TR_DOC).get().then(function(doc){
    var t = trNormal(doc.exists ? doc.data() : {});
    var ok = t.encaissements.filter(function(e){ return e.valide; });
    var caM = somme(ok.filter(function(e){ return trDans(e.date, now.getFullYear(), now.getMonth()); }), function(e){ return trHT(e.montant || 0); });
    var caA = somme(ok.filter(function(e){ return trDans(e.date, now.getFullYear(), -1); }), function(e){ return trHT(e.montant || 0); });
    var e1 = document.getElementById("acc-ca-mois"); if (e1) e1.textContent = formatEuroCompact(caM);
    var e2 = document.getElementById("acc-ca-annee"); if (e2) e2.textContent = formatEuroCompact(caA);
  }).catch(function(){});
}

// Recap mensuel imprimable
function genererRecapMensuel() {
  var A = TR.annee, M = TR.mois < 0 ? new Date().getMonth() : TR.mois;
  Promise.all([db.collection("tresorerie").doc(TR_DOC).get(), db.collection("devis").get()]).then(function(res){
    var t = trNormal(res[0].exists ? res[0].data() : {});
    var dv = []; res[1].forEach(function(doc){ var x = doc.data(); var ts = new Date(x.timestamp || 0); if (ts.getFullYear() === A && ts.getMonth() === M) dv.push(x); });
    var enc = t.encaissements.filter(function(e){ return e.valide && trDans(e.date, A, M); });
    var dep = t.depenses.filter(function(x){ return trDans(x.date, A, M); });
    var prel = t.mouvements.filter(function(x){ return x.type === "prelevement" && trDans(x.date, A, M); });
    var att = t.encaissements.filter(function(e){ return !e.valide; });
    var ca = somme(enc), caHT = somme(enc, function(e){ return trHT(e.montant || 0); }), dp = somme(dep);
    var parCat = {}; dep.forEach(function(x){ parCat[x.categorie || "Autre"] = (parCat[x.categorie || "Autre"] || 0) + (x.montant || 0); });
    function L(a, b, c) { return "<tr><td style='padding:7px 10px;border-bottom:1px solid #eee'>" + a + "</td><td style='padding:7px 10px;border-bottom:1px solid #eee;text-align:right;font-weight:700;color:" + (c || "#191919") + "'>" + b + "</td></tr>"; }
    var h = "<!DOCTYPE html><html><head><meta charset='UTF-8'><title>Recap " + MOIS_L[M] + " " + A + "</title><style>body{font-family:Arial,sans-serif;padding:26px;color:#191919;font-size:13px}table{width:100%;border-collapse:collapse;margin-bottom:18px}h2{font-size:12px;text-transform:uppercase;letter-spacing:.1em;color:#E8650A;margin:18px 0 6px}@media print{html{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>";
    h += "<div style='display:flex;justify-content:space-between;align-items:center'>" + logoDevis() + "<div style='text-align:right'><div style='font-size:22px;font-weight:800'>Recap " + MOIS_L[M] + " " + A + "</div><div style='color:#888;font-size:11px'>edite le " + dateFR() + "</div></div></div><div style='height:3px;background:#E8650A;margin:12px 0'></div>";
    h += "<h2>Activite</h2><table>" + L("Devis emis", dv.length + " · " + euros(somme(dv, function(x){ return x.totalHT || 0; })) + " HT") + L("Encaisse (TTC)", euros(ca), "#16A34A") + L("Encaisse (HT)", euros(caHT)) + L("Depenses", "− " + euros(dp), "#DC2626") + L("<b>Resultat</b>", euros(ca - dp), (ca - dp) >= 0 ? "#16A34A" : "#DC2626") + L("Preleve pour moi", euros(somme(prel))) + L("A provisionner (charges " + GRILLE.provision + "%)", euros(caHT * GRILLE.provision / 100), "#E8650A") + L("Reste a encaisser (toutes periodes)", euros(somme(att)), "#0071E3") + "</table>";
    h += "<h2>Encaissements</h2><table>" + (enc.length ? enc.map(function(e){ return L(echapper(e.date + " · " + e.client + (e.mode ? " (" + e.mode + ")" : "")), euros(e.montant || 0)); }).join("") : L("Aucun", "")) + "</table>";
    h += "<h2>Depenses par categorie</h2><table>" + (Object.keys(parCat).length ? Object.keys(parCat).map(function(c){ return L(echapper(c), euros(parCat[c])); }).join("") : L("Aucune", "")) + "</table>";
    h += "</body></html>";
    var ov = document.createElement("div");
    ov.style.cssText = "position:fixed;inset:0;z-index:99999999;background:#fff;display:flex;flex-direction:column";
    ov.innerHTML = "<div style='background:#191919;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:10px 16px;padding-top:calc(env(safe-area-inset-top,44px) + 6px)'><button id='rc-f' style='background:rgba(255,255,255,.15);border:none;color:#fff;padding:7px 14px;border-radius:20px;font-size:14px'>Fermer</button><b>Recap " + MOIS_L[M] + "</b><button id='rc-p' style='background:#E8650A;border:none;color:#fff;padding:7px 14px;border-radius:20px;font-size:14px;font-weight:700'>PDF</button></div>";
    var fr = document.createElement("iframe"); fr.style.cssText = "flex:1;border:none;width:100%"; fr.srcdoc = h;
    ov.appendChild(fr); document.body.appendChild(ov);
    document.getElementById("rc-f").onclick = function(){ ov.remove(); };
    document.getElementById("rc-p").onclick = function(){ if (fr.contentWindow) fr.contentWindow.print(); };
  }).catch(function(e){ afficherToast("Erreur : " + e.message); });
}

// ---------------------------------------------------------------------------
// 6. REGLAGES : infos legales + conditions devis (ajoutes en tete du panneau)
// ---------------------------------------------------------------------------
var _ouvrirReglagesOrig = ouvrirReglages;
ouvrirReglages = function() {
  _ouvrirReglagesOrig();
  var panneaux = document.querySelectorAll("body > div");
  var pn = panneaux[panneaux.length - 1];
  var corps = pn && pn.children[1];
  if (!corps) return;
  var bloc = document.createElement("div");
  var champs = [["raison", "Raison sociale"], ["statut", "Statut (ex : EI - micro-entreprise)"], ["adresse", "Adresse"], ["cpVille", "Code postal + ville"], ["siret", "SIRET"], ["tvaIntra", "N° TVA intracom (si assujetti)"], ["iban", "IBAN"], ["assurance", "Assurance RC Pro (assureur + n°)"], ["email", "Email"], ["tel", "Telephone"]];
  var st = "width:100%;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:var(--fond);color:var(--txt);font-size:14px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none;box-sizing:border-box;margin-bottom:8px";
  var titre = "font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--txt-3);margin:0 0 8px 2px";
  var h = "<div style='" + titre + "'>Infos legales (devis)</div><div style='background:var(--blanc);border-radius:14px;padding:16px;margin-bottom:18px'>";
  champs.forEach(function(c){ h += "<label style='font-size:11px;color:var(--txt-3)'>" + c[1] + "</label><input data-soc='" + c[0] + "' style='" + st + "' value='" + echapper(ECO_SOC[c[0]] || "") + "'/>"; });
  h += "<label style='font-size:11px;color:var(--txt-3)'>TVA appliquee</label><select id='eco-tva' style='" + st + "'>" +
    [["20", "20 % (taux normal)"], ["10", "10 % (travaux chez particulier, logement > 2 ans)"], ["0", "Franchise - TVA non applicable (art. 293 B)"]].map(function(o){ return "<option value='" + o[0] + "'" + (Math.round(TAUX_TVA * 100) === +o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>";
  h += "<button id='eco-sv-soc' style='width:100%;height:46px;border-radius:11px;background:linear-gradient(135deg,#F2842C,#E8650A);border:none;color:#fff;font-size:14px;font-weight:700'>Enregistrer les infos</button></div>";
  h += "<div style='" + titre + "'>Conditions des devis</div><div style='background:var(--blanc);border-radius:14px;padding:16px;margin-bottom:18px'>" +
    "<label style='font-size:11px;color:var(--txt-3)'>Acompte demande (%)</label><input id='eco-acompte' type='number' inputmode='decimal' style='" + st + "' value='" + GRILLE.acompte + "'/>" +
    "<label style='font-size:11px;color:var(--txt-3)'>Validite du devis (jours)</label><input id='eco-validite' type='number' inputmode='numeric' style='" + st + "' value='" + GRILLE.validite + "'/>" +
    "<button id='eco-sv-gr' style='width:100%;height:46px;border-radius:11px;background:linear-gradient(135deg,#F2842C,#E8650A);border:none;color:#fff;font-size:14px;font-weight:700'>Enregistrer</button></div>";
  bloc.innerHTML = h;
  corps.insertBefore(bloc, corps.firstChild);
  bloc.querySelector("#eco-sv-soc").onclick = function(){
    bloc.querySelectorAll("[data-soc]").forEach(function(i){ ECO_SOC[i.getAttribute("data-soc")] = i.value.trim(); });
    sauverInfosSoc();
    var tv = bloc.querySelector("#eco-tva").value;
    localStorage.setItem("ecoservizi_tva", tv); TAUX_TVA = parseFloat(tv) / 100;
    if (ECO_SOC.email) localStorage.setItem("ecoservizi_email", ECO_SOC.email);
    if (ECO_SOC.tel) localStorage.setItem("ecoservizi_tel", ECO_SOC.tel);
    calculer(); afficherToast("Infos enregistrees");
  };
  bloc.querySelector("#eco-sv-gr").onclick = function(){
    GRILLE.acompte = n2(bloc.querySelector("#eco-acompte").value);
    GRILLE.validite = n2(bloc.querySelector("#eco-validite").value) || 30;
    sauverGrille(); afficherToast("Conditions enregistrees");
  };
};

// ---------------------------------------------------------------------------
// 7. DEMARRAGE
// ---------------------------------------------------------------------------
// Un seul utilisateur : on saute l'ecran "Qui es-tu ?" et on va direct au PIN
var _afficherChoixUsersOrig = afficherChoixUsers;
afficherChoixUsers = function() {
  _afficherChoixUsersOrig();
  chargerUtilisateurs(function(users){ if (users.length === 1) selectionnerUser(users[0]); });
};
// Bouton retour du PIN inutile en solo
document.addEventListener("DOMContentLoaded", function(){ var b = document.getElementById("btn-retour-users"); if (b) b.style.display = "none"; });

window.addEventListener("load", function(){
  var lbl = document.querySelector("#ecran-users .ep-sous"); if (lbl) lbl.textContent = "Connexion";
});

// iPhone Duo : si l'ecran a une colonne systeme a droite (safe-area >= 70px),
// on y place la barre de menu verticale.
function detecterColonneDroite() {
  var p = document.createElement("div");
  p.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;padding-right:env(safe-area-inset-right,0px)";
  document.body.appendChild(p);
  var sar = parseFloat(getComputedStyle(p).paddingRight) || 0;
  p.remove();
  // Mode deux ecrans a la verticale (pas de colonne systeme) : on reserve une colonne a droite
  var w = window.innerWidth, h = window.innerHeight;
  if (sar < 70 && w >= 460 && w <= 900 && h > w) sar = 130;
  document.documentElement.style.setProperty("--sar", sar + "px");
  document.body.classList.toggle("duo-droite", sar >= 70);
}
window.addEventListener("load", detecterColonneDroite);
window.addEventListener("resize", detecterColonneDroite);
window.addEventListener("orientationchange", function(){ setTimeout(detecterColonneDroite, 300); });
