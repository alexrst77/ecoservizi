

// === UTILISATEURS & AUTH ===
var utilisateurActuel = null;
var pinSaisi = "";
var estConnecte = false;
var USERS_DEFAUT = [
  {id:"alex", nom:"Alex", initiale:"A", pin:"0407", role:"Gerant - ECO SERVIZI"}
];

// Nom complet pour les signatures de mail selon le profil connecte
function nomComplet() {
  var u = utilisateurActuel;
  if (!u) return "ECO SERVIZI";
  if (u.id === "alex") return "Alexandre Rossit";
    return u.nom || "ECO SERVIZI";
}

function chargerUtilisateurs(cb) {
  db.collection("config").doc("users").get().then(function(doc) {
    var users = doc.exists && doc.data().liste ? doc.data().liste : USERS_DEFAUT;
    cb(users);
  }).catch(function() { cb(USERS_DEFAUT); });
}

function sauverUtilisateurs(users) {
  db.collection("config").doc("users").set({liste: users}).catch(function(){});
}

function afficherChoixUsers() {
  ["ecran-users","ecran-login","ecran-accueil"].forEach(function(id) {
    var e = document.getElementById(id);
    if (e) e.classList.remove("cache");
    if (id !== "ecran-users") e && e.classList.add("cache");
  });
  document.getElementById("app").style.display = "none";
  chargerUtilisateurs(function(users) {
    var liste = document.getElementById("liste-users");
    if (!liste) return;
    liste.innerHTML = "";
    users.forEach(function(u) {
      var card = document.createElement("div");
      card.className = "user-card";
      card.innerHTML =
        "<div class='user-avatar'>" + echapper(u.initiale) + "</div>" +
        "<div><div class='user-nom'>" + echapper(u.nom) + "</div>" +
        "<div class='user-role'>" + echapper(u.role) + "</div></div>" +
        "<div style='margin-left:auto;color:#6E6E73;font-size:20px'>&#x203A;</div>";
      (function(user) { card.onclick = function() { selectionnerUser(user); }; })(u);
      liste.appendChild(card);
    });
    majInfoStats();
  });
}

function selectionnerUser(user) {
  utilisateurActuel = user;
  pinSaisi = "";
  majPinDisplay();
  var eu = document.getElementById("ecran-users");
  var el = document.getElementById("ecran-login");
  if (eu) eu.classList.add("cache");
  if (el) el.classList.remove("cache");
  var av = document.getElementById("avatar-login");
  var nm = document.getElementById("nom-login");
  if (av) av.textContent = user.initiale;
  if (nm) nm.textContent = user.nom;
  document.getElementById("login-erreur").textContent = "";
}

function pinTouche(c) {
  if (pinSaisi.length >= 4) return;
  pinSaisi += c;
  majPinDisplay();
  if (pinSaisi.length === 4) setTimeout(verifierPin, 100);
}

function pinEff() {
  pinSaisi = pinSaisi.slice(0, -1);
  majPinDisplay();
  document.getElementById("login-erreur").textContent = "";
}

function majPinDisplay() {
  for (var i = 0; i < 4; i++) {
    var dot = document.getElementById("pd" + i);
    if (dot) dot.classList.toggle("plein", i < pinSaisi.length);
  }
}

function verifierPin() {
  if (!utilisateurActuel) return;
  if (pinSaisi === utilisateurActuel.pin) {
    estConnecte = true;
    localStorage.setItem("eco_user", utilisateurActuel.id);
    localStorage.setItem("eco_connecte", "1");
    document.getElementById("ecran-login").classList.add("cache");
    ouvrirAccueil();
  } else {
    document.getElementById("login-erreur").textContent = "Code incorrect";
    pinSaisi = "";
    majPinDisplay();
  }
}

function ouvrirAccueil() {
  estConnecte = true;
  document.getElementById("app").style.display = "none";
  var ea = document.getElementById("ecran-accueil");
  if (ea) { ea.classList.remove("cache"); construireAccueil(); }
}

function ouvrirApp() { ouvrirAccueil(); }

function lancerCalculateur() {
  var ea = document.getElementById("ecran-accueil");
  if (ea) ea.classList.add("cache");
  var eu = document.getElementById("ecran-users");
  if (eu) eu.classList.add("cache");
  var ep = document.getElementById("ecran-login");
  if (ep) ep.classList.add("cache");
  document.getElementById("app").style.display = "flex";
  allerVers("calc");
  majCompteurDevis();
  masquerBottomNav();
  initAutocompleteClient();
}

// Met a jour le compteur de devis dans la banniere et le numero
function majCompteurDevis() {
  if (!db) return;
  db.collection("devis").get().then(function(snap) {
    var total = snap.size || 0;
    var cptBan = trouverEl("cpt-devis-banniere");
    if (cptBan) cptBan.textContent = total + " devis";
    // Calculer le prochain numero a partir du plus grand numero de l'annee en cours
    var yyyy = String(new Date().getFullYear());
    var maxNum = 0;
    snap.forEach(function(doc) {
      var d = doc.data();
      var n = String(d.num || "");
      // Format attendu : AAAA-XXX ; on prend le suffixe numerique de l'annee courante
      var m = n.match(/(\d{4})-(\d+)/);
      if (m && m[1] === yyyy) {
        var suffixe = parseInt(m[2], 10);
        if (suffixe > maxNum) maxNum = suffixe;
      } else {
        // Ancien format sans annee : on tente juste le nombre
        var seul = parseInt(n.replace(/[^0-9]/g, ""), 10);
        if (!isNaN(seul) && seul > maxNum) maxNum = seul;
      }
    });
    var dNum = trouverEl("d-num");
    if (dNum) {
      dNum.value = yyyy + "-" + String(maxNum + 1).padStart(3,"0");
    }
  }).catch(function(){});
}

function retourAccueil() {
  // Fermer tous les panneaux et overlays ouverts (sinon ils cachent l'accueil)
  fermerTousLesPanneaux();
  document.getElementById("app").style.display = "none";
  var ea = document.getElementById("ecran-accueil");
  if (ea) { ea.classList.remove("cache"); construireAccueil(); }
  afficherBottomNav("accueil");
}

// Ferme tous les panneaux/overlays superposes
function fermerTousLesPanneaux() {
  var ids = ["panneau-tresor","panneau-planning","panneau-stats","panneau-clients","panneau-memo","panneau-bi","panneau-campagne","panneau-ia","panneau-mois","panneau-semaine","overlay-devis","overlay-voir-devis","planning-ia-result"];
  ids.forEach(function(id){ var el = document.getElementById(id); if (el) el.remove(); });
  // Filet de securite : tout element dont l'id commence par panneau- ou overlay-
  var tous = document.querySelectorAll("[id^='panneau-'],[id^='overlay-']");
  tous.forEach(function(el){ el.remove(); });
  if (typeof memoPolling !== "undefined" && memoPolling) { clearInterval(memoPolling); memoPolling = null; }
}

// Barre de navigation flottante
function afficherBottomNav(actif) {
  var nav = document.getElementById("bottom-nav");
  if (!nav) return;
  nav.classList.remove("cache");
  var items = nav.querySelectorAll(".nav-item");
  items.forEach(function(it) {
    if (it.getAttribute("data-nav") === actif) it.classList.add("actif");
    else it.classList.remove("actif");
  });
}
function masquerBottomNav() {
  var nav = document.getElementById("bottom-nav");
  if (nav) nav.classList.add("cache");
}

// Animation de comptage des chiffres KPI
function animerNombre(el, valeurFinale, suffixe, duree, compact) {
  if (!el) return;
  suffixe = suffixe || "";
  duree = duree || 900;
  var debut = performance.now();
  var valDebut = 0;
  function frame(now) {
    var p = Math.min((now - debut) / duree, 1);
    // easing out cubic
    var eased = 1 - Math.pow(1 - p, 3);
    var val = Math.round(valDebut + (valeurFinale - valDebut) * eased);
    if (compact && typeof formatEuroCompact === "function") {
      el.textContent = formatEuroCompact(val);
    } else {
      el.textContent = val.toLocaleString("fr-FR") + suffixe;
    }
    if (p < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function navGoTo(dest) {
  if (dest === "accueil") { retourAccueil(); return; }
  // Fermer les panneaux ouverts avant d'ouvrir le nouveau (evite l'empilement)
  fermerTousLesPanneaux();
  if (dest === "tresorerie") { if (typeof ouvrirPanneauTresorerie === "function") { ouvrirPanneauTresorerie(); afficherBottomNav("tresorerie"); } return; }
  if (dest === "planning") { if (typeof ouvrirPlanning === "function") { ouvrirPlanning(); afficherBottomNav("planning"); } return; }
  if (dest === "historique") { if (typeof afficherStats === "function") { afficherStats(); afficherBottomNav("historique"); } return; }
}

function deconnecter() {
  estConnecte = false;
  utilisateurActuel = null;
  localStorage.removeItem("eco_connecte");
  localStorage.removeItem("eco_user");
  afficherChoixUsers();
}

function connexionFaceID() {}

// Format euro compact pour les KPI de l'accueil (evite les chiffres coupes)
function formatEuroCompact(n) {
  n = Math.round(n || 0);
  if (Math.abs(n) >= 100000) {
    var k = n / 1000;
    return (Math.round(k * 10) / 10).toLocaleString("fr-FR") + " k€";
  }
  return n.toLocaleString("fr-FR") + " €";
}

// Condense des entretiens prevus cette semaine, affiche sur l'accueil
function construireEntretiensSemaine() {
  var zone = document.getElementById("acc-entretiens-semaine");
  if (!zone) return;
  var semaine = getSemaineCourante();
  var plannings = JSON.parse(localStorage.getItem("ecoservizi_planning") || "null") || (typeof PLANNING_DEFAUT !== "undefined" ? PLANNING_DEFAUT : []);
  var parClient = {};
  plannings.forEach(function(plan) {
    Object.keys(plan.interventions || {}).forEach(function(prest) {
      if ((plan.interventions[prest] || []).indexOf(semaine) >= 0) {
        if (!parClient[plan.client]) parClient[plan.client] = [];
        parClient[plan.client].push(prest);
      }
    });
  });
  var clients = Object.keys(parClient);
  var html = "<div class='acc-sem-head'>" +
      "<span class='acc-sem-titre'>Cette semaine &middot; S" + semaine + "</span>" +
      "<span class='acc-sem-nb'>" + clients.length + " entretien" + (clients.length > 1 ? "s" : "") + "</span>" +
    "</div>";
  if (!clients.length) {
    html += "<div class='acc-sem-vide'>Aucun entretien prevu cette semaine</div>";
  } else {
    html += "<div class='acc-sem-liste'>";
    clients.forEach(function(cl) {
      var chips = parClient[cl].map(function(p) {
        return "<span class='acc-sem-chip' style='background:" + (PREST_COULEURS[p] || "#86868B") + "'>" + echapper(p) + "</span>";
      }).join("");
      html += "<div class='acc-sem-ligne' onclick='ouvrirPlanning()'>" +
          "<span class='acc-sem-client'>" + echapper(cl) + "</span>" +
          "<span class='acc-sem-chips'>" + chips + "</span>" +
        "</div>";
    });
    html += "</div>";
  }
  zone.innerHTML = html;
}

function construireAccueil() {
  var ea = document.getElementById("ecran-accueil");
  if (!ea) return;
  var user = utilisateurActuel || {nom: "Equipe", initiale: "C"};
  var moisNoms = ["Janvier","Fevrier","Mars","Avril","Mai","Juin","Juillet","Aout","Septembre","Octobre","Novembre","Decembre"];
  var moisNom = moisNoms[new Date().getMonth()];

  ea.innerHTML =
    "<div class='acc-header' style='width:100%;flex-shrink:0'>" +
      "<div class='acc-topbar'>" +
        "<img src='data:image/png;base64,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' alt='ECO SERVIZI' class='acc-topbar-logo'/>" +
        "<div class='acc-topbar-right'>" +
          "<button onclick='location.reload()' class='acc-topbar-btn' title='Rafraichir'><svg width='17' height='17' viewBox='0 0 24 24' fill='none'><path d='M23 4v6h-6' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/><path d='M1 20v-6h6' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/><path d='M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/></svg></button>" +
          "<button onclick='ouvrirReglages()' class='acc-topbar-btn' title='Reglages'><svg width='17' height='17' viewBox='0 0 24 24' fill='none'><circle cx='12' cy='12' r='3' stroke='currentColor' stroke-width='2'/><path d='M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z' stroke='currentColor' stroke-width='2'/></svg></button>" +
          "<div class='acc-avatar' onclick='deconnecter()' title='Deconnexion'>" + echapper(user.initiale) + "</div>" +
        "</div>" +
      "</div>" +
      "</div>" +
      "<div class='acc-stat-row'>" +
        "<div class='acc-stat'><div class='acc-stat-val' id='acc-nb-devis'>-</div><div class='acc-stat-lbl'>Devis</div></div>" +
        "<div class='acc-stat'><div class='acc-stat-val acc-stat-ca' id='acc-ca'>-</div><div class='acc-stat-lbl'>Previsionnel</div></div>" +
        "<div class='acc-stat'><div class='acc-stat-val acc-stat-ca' id='acc-ca-mois'>-</div><div class='acc-stat-lbl'>CA HT " + moisNom + "</div></div>" +
        "<div class='acc-stat'><div class='acc-stat-val' id='acc-ca-annee' style='color:#0071E3'>-</div><div class='acc-stat-lbl'>CA HT " + new Date().getFullYear() + "</div></div>" +
      "</div>" +
    "</div>" +
    "<div class='acc-body'>" +
      "<div class='acc-section'>Actions rapides</div>" +
      "<div class='acc-grid'>" +
        "<button class='acc-btn acc-btn-gold' onclick='lancerCalculateur()'><span class='acc-ico'><svg width=\"26\" height=\"26\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z\" fill=\"white\" opacity=\".9\"/><path d=\"M14 2v6h6\" fill=\"none\" stroke=\"white\" stroke-width=\"1.5\" stroke-linecap=\"round\"/><line x1=\"8\" y1=\"13\" x2=\"16\" y2=\"13\" stroke=\"rgba(0,0,0,.3)\" stroke-width=\"1.5\" stroke-linecap=\"round\"/><line x1=\"8\" y1=\"17\" x2=\"13\" y2=\"17\" stroke=\"rgba(0,0,0,.3)\" stroke-width=\"1.5\" stroke-linecap=\"round\"/></svg></span><span class='acc-lbl'>Nouveau devis</span><span class='acc-desc'>Calculer et generer</span></button>" +
        "<button class='acc-btn acc-btn-dark' onclick='ouvrirPanneauClients()'><span class='acc-ico'><svg width=\"26\" height=\"26\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"9\" cy=\"7\" r=\"4\" fill=\"white\"/><path d=\"M2 21v-1a7 7 0 0 1 7-7 7 7 0 0 1 7 7v1\" stroke=\"white\" stroke-width=\"2\" stroke-linecap=\"round\"/><circle cx=\"18\" cy=\"8\" r=\"3\" fill=\"white\" opacity=\".7\"/><path d=\"M22 21v-1a5 5 0 0 0-4-4.9\" stroke=\"white\" stroke-width=\"1.8\" stroke-linecap=\"round\" opacity=\".7\"/></svg></span><span class='acc-lbl'>Mes clients</span><span class='acc-desc'>Base de donnees</span></button>" +
        "<button class='acc-btn acc-btn-green' onclick='afficherStats()'><span class='acc-ico'><svg width=\"26\" height=\"26\" viewBox=\"0 0 24 24\" fill=\"none\"><rect x=\"3\" y=\"14\" width=\"4\" height=\"7\" rx=\"1.5\" fill=\"white\" opacity=\".6\"/><rect x=\"10\" y=\"9\" width=\"4\" height=\"12\" rx=\"1.5\" fill=\"white\" opacity=\".8\"/><rect x=\"17\" y=\"5\" width=\"4\" height=\"16\" rx=\"1.5\" fill=\"white\"/></svg></span><span class='acc-lbl'>Historique</span><span class='acc-desc'>Devis et CA</span></button>" +
        "<button class=\'acc-btn\' style=\'background:linear-gradient(135deg,#18181F,#111116);color:#0071E3\' onclick=\'ouvrirPlanning()\'><span class=\'acc-ico\'><svg width=\"26\" height=\"26\" viewBox=\"0 0 24 24\" fill=\"none\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"18\" rx=\"3\" fill=\"white\" opacity=\".15\"/><rect x=\"3\" y=\"4\" width=\"18\" height=\"18\" rx=\"3\" stroke=\"white\" stroke-width=\"1.8\"/><line x1=\"3\" y1=\"9\" x2=\"21\" y2=\"9\" stroke=\"white\" stroke-width=\"1.5\"/><line x1=\"8\" y1=\"2\" x2=\"8\" y2=\"6\" stroke=\"white\" stroke-width=\"2\" stroke-linecap=\"round\"/><line x1=\"16\" y1=\"2\" x2=\"16\" y2=\"6\" stroke=\"white\" stroke-width=\"2\" stroke-linecap=\"round\"/><rect x=\"7\" y=\"13\" width=\"3\" height=\"3\" rx=\"1\" fill=\"white\" opacity=\".8\"/><rect x=\"14\" y=\"13\" width=\"3\" height=\"3\" rx=\"1\" fill=\"white\"/></svg></span><span class=\'acc-lbl\'>Planning</span><span class=\'acc-desc\'>52 semaines</span></button>" +
        
        "<button class='acc-btn acc-btn-purple' onclick='ouvrirPanneauMemo()'><span class='acc-ico'><svg width=\"26\" height=\"26\" viewBox=\"0 0 24 24\" fill=\"none\"><rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"2.5\" fill=\"white\" opacity=\".15\"/><rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"2.5\" stroke=\"white\" stroke-width=\"1.8\"/><line x1=\"8\" y1=\"8\" x2=\"16\" y2=\"8\" stroke=\"white\" stroke-width=\"1.5\" stroke-linecap=\"round\"/><line x1=\"8\" y1=\"12\" x2=\"16\" y2=\"12\" stroke=\"white\" stroke-width=\"1.5\" stroke-linecap=\"round\"/><line x1=\"8\" y1=\"16\" x2=\"12\" y2=\"16\" stroke=\"white\" stroke-width=\"1.5\" stroke-linecap=\"round\"/></svg></span><span class='acc-lbl'>Memos</span><span class='acc-desc'>Notes et taches</span></button>" +
        "<button class='acc-btn acc-btn-terrain' onclick='ouvrirPanneauBI()'><span class='acc-ico'><svg width=\"26\" height=\"26\" viewBox=\"0 0 24 24\" fill=\"none\"><rect x=\"5\" y=\"4\" width=\"14\" height=\"17\" rx=\"2\" fill=\"white\" opacity=\".15\"/><rect x=\"5\" y=\"4\" width=\"14\" height=\"17\" rx=\"2\" stroke=\"white\" stroke-width=\"1.8\"/><rect x=\"9\" y=\"2\" width=\"6\" height=\"4\" rx=\"1.5\" fill=\"white\"/><path d=\"M9 12.5l2 2 4-4\" stroke=\"white\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></span><span class='acc-lbl'>Bon d'intervention</span><span class='acc-desc'>Generer et envoyer</span></button>" +
      
        "<button class='acc-btn' style='background:linear-gradient(135deg,#18181F,#111116);color:#0071E3' onclick='ouvrirCampagneMail()'><span class='acc-ico'><svg width=\"26\" height=\"26\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M22 2L11 13\" stroke=\"white\" stroke-width=\"2\" stroke-linecap=\"round\"/><path d=\"M22 2l-7 20-4-9-9-4 20-7z\" stroke=\"white\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></span><span class='acc-lbl'>Campagne mail</span><span class='acc-desc'>Demarcher vos clients</span></button>" +
        "<button class='acc-btn' style='background:linear-gradient(135deg,#18181F,#111116);color:#16A34A' onclick='ouvrirPanneauTresorerie()'><span class='acc-ico'><svg width=\"26\" height=\"26\" viewBox=\"0 0 24 24\" fill=\"none\"><rect x=\"5\" y=\"4\" width=\"14\" height=\"17\" rx=\"2\" fill=\"white\" opacity=\".15\"/><rect x=\"5\" y=\"4\" width=\"14\" height=\"17\" rx=\"2\" stroke=\"white\" stroke-width=\"1.8\"/><rect x=\"9\" y=\"2\" width=\"6\" height=\"4\" rx=\"1.5\" fill=\"white\"/><path d=\"M9 12.5l2 2 4-4\" stroke=\"white\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></span><span class='acc-lbl'>Tresorerie</span><span class='acc-desc'>Encaisse, depenses, dispo</span></button>" +
      "</div>" +
      "<div class='acc-entretiens' id='acc-entretiens-semaine'></div>" +
      "<div class='acc-devis-list' id='acc-derniers-devis'></div>" +
    "</div>";

  var now2 = new Date();

  var _now = new Date();
  var _y = _now.getFullYear(), _m = _now.getMonth();
  db.collection("devis").orderBy("timestamp","desc").limit(200).get().then(function(snap) {
    var nb = 0, total = 0;
    snap.forEach(function(doc) {
      var d = doc.data(); nb++;
      var ts = new Date(d.timestamp||0);
      // Previsionnel = devis du mois PAS ENCORE attribues a la tresorerie
      if (ts.getFullYear()===_y && ts.getMonth()===_m && !d.allocatedTo) total += d.totalTTC||0;
    });
    var elD = document.getElementById("acc-nb-devis");
    if (elD) elD.textContent = nb;
    var elCA = document.getElementById("acc-ca");
    if (elCA) elCA.textContent = formatEuroCompact(total);
  }).catch(function(){});

  majCAAccueil();
  construireEntretiensSemaine();
  afficherBottomNav("accueil");
  }


// Calcul du chiffre d'affaires pour l'accueil (tresorerie + contrats)
function majCAAccueil() {
  if (!db) return;
  var now = new Date();
  var moisCourant = now.getMonth();
  var anneeCourante = now.getFullYear();
  db.collection("tresorerie").get().then(function(snap) {
    var caMois = 0, caAnnee = 0;
    snap.forEach(function(doc) {
      var d = doc.data();
      var tous = [];
      (d.encaissements || []).forEach(function(e){ tous.push(e); });
      if (d.archives) { Object.keys(d.archives).forEach(function(an){ (d.archives[an]||[]).forEach(function(e){ tous.push(e); }); }); }
      tous.forEach(function(e) {
        // Alexandre/Guillaume = 2 EI sans TVA : montant net (pas de conversion)
        var montant = e.montant || 0;
        var parts = (e.date || "").split("/");
        if (parts.length === 3) {
          var mm = parseInt(parts[1],10) - 1;
          var yyyy = parseInt(parts[2],10);
          if (yyyy === anneeCourante) {
            caAnnee += montant;
            if (mm === moisCourant) caMois += montant;
          }
        }
      });
    });
    db.collection("contrats").get().then(function(snapC) {
      var mensuelTotalHT = 0, ponctuelMoisHT = 0, ponctuelAnneeHT = 0;
      snapC.forEach(function(doc) {
        var ct = doc.data();
        if (ct.type === "ponctuel") {
          var mHT = montantHT(ct.montant || 0, tauxTVA(ct.libelle));
          if (ct.annee === anneeCourante) {
            ponctuelAnneeHT += mHT;
            if (ct.mois === moisCourant) ponctuelMoisHT += mHT;
          }
        } else {
          mensuelTotalHT += montantHT(ct.montantMensuel || 0, tauxTVA(ct.client));
        }
      });
      // CA HT mois = encaissements HT du mois + contrats HT (1 mois) + ponctuels HT du mois
      var totalMois = caMois + mensuelTotalHT + ponctuelMoisHT;
      // CA HT annee = encaissements HT annee + contrats HT x12 + ponctuels HT annee
      var totalAnnee = caAnnee + (mensuelTotalHT * 12) + ponctuelAnneeHT;
      var elM = document.getElementById("acc-ca-mois");
      var elA = document.getElementById("acc-ca-annee");
      if (elM) animerNombre(elM, Math.round(totalMois), " \u20AC", 900, true);
      if (elA) animerNombre(elA, Math.round(totalAnnee), " \u20AC", 900, true);
    }).catch(function() {
      var elM = document.getElementById("acc-ca-mois");
      var elA = document.getElementById("acc-ca-annee");
      if (elM) elM.textContent = formatEuroCompact(caMois);
      if (elA) elA.textContent = formatEuroCompact(caAnnee);
    });
  }).catch(function(){});
}


function ouvrirReglages() {
  var panneau = document.createElement("div");
  panneau.style.cssText = "position:fixed;inset:0;z-index:999999;background:var(--fond);display:flex;flex-direction:column;font-family:-apple-system,sans-serif;overflow-y:auto";
  var barre = document.createElement("div");
  barre.style.cssText = "background:linear-gradient(135deg,#18181F,#111116);padding:14px 18px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;padding-top:calc(env(safe-area-inset-top,44px)+8px)";
  barre.innerHTML = "<span style='font-size:17px;font-weight:700;color:var(--blanc)'>Reglages</span>";
  var bf = document.createElement("button");
  bf.style.cssText = "background:rgba(0,0,0,.12);border:none;color:var(--blanc);padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  bf.textContent = "Fermer";
  bf.onclick = function() { panneau.remove(); };
  barre.appendChild(bf);
  var corps = document.createElement("div");
  corps.style.cssText = "padding:16px";

  // ===== SOCIETE (nom + logo) =====
  var secSoc = document.createElement("div");
  secSoc.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--txt-3);margin:0 0 8px 2px";
  secSoc.textContent = "Identite de la societe";
  corps.appendChild(secSoc);
  var carteSoc = document.createElement("div");
  carteSoc.style.cssText = "background:var(--blanc);border-radius:14px;padding:16px;margin-bottom:18px";
  // Apercu logo
  var apercuWrap = document.createElement("div");
  apercuWrap.style.cssText = "display:flex;align-items:center;gap:14px;margin-bottom:14px";
  var apercuLogo = document.createElement("div");
  apercuLogo.style.cssText = "width:60px;height:60px;border-radius:14px;background:var(--fond);display:flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0;border:1px solid rgba(0,0,0,.1)";
  if (SOCIETE_LOGO) {
    apercuLogo.innerHTML = "<img src='" + SOCIETE_LOGO + "' style='width:100%;height:100%;object-fit:contain'/>";
  } else {
    apercuLogo.innerHTML = "<span style='font-size:11px;color:var(--txt-3)'>Logo</span>";
  }
  apercuWrap.appendChild(apercuLogo);
  var apercuTxt = document.createElement("div");
  apercuTxt.style.cssText = "flex:1;font-size:13px;color:var(--txt-3);line-height:1.4";
  apercuTxt.textContent = "Logo affiche dans l'app, les devis et les mails. Format PNG conseille.";
  apercuWrap.appendChild(apercuTxt);
  carteSoc.appendChild(apercuWrap);
  // Input fichier cache
  var inpLogo = document.createElement("input");
  inpLogo.type = "file";
  inpLogo.accept = "image/png,image/jpeg,image/*";
  inpLogo.style.cssText = "display:none";
  inpLogo.onchange = function() {
    var f = inpLogo.files && inpLogo.files[0];
    if (!f) return;
    if (f.size > 1500000) { afficherToast("Image trop lourde (max 1.5 Mo)"); return; }
    var reader = new FileReader();
    reader.onload = function(ev) {
      SOCIETE_LOGO = ev.target.result;
      apercuLogo.innerHTML = "<img src='" + SOCIETE_LOGO + "' style='width:100%;height:100%;object-fit:contain'/>";
      afficherToast("Logo charge, pense a enregistrer");
    };
    reader.readAsDataURL(f);
  };
  carteSoc.appendChild(inpLogo);
  // Bouton choisir logo
  var btnLogo = document.createElement("button");
  btnLogo.style.cssText = "width:100%;height:42px;border-radius:11px;background:rgba(100,181,246,.15);border:none;color:var(--bleu);font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;margin-bottom:12px";
  btnLogo.textContent = "Choisir un logo (PNG)";
  btnLogo.onclick = function() { inpLogo.click(); };
  carteSoc.appendChild(btnLogo);
  // Champ nom
  var labNom = document.createElement("div");
  labNom.style.cssText = "font-size:11px;color:var(--txt-3);margin-bottom:6px";
  labNom.textContent = "Nom de la societe";
  carteSoc.appendChild(labNom);
  var inpNomSoc = document.createElement("input");
  inpNomSoc.type = "text";
  inpNomSoc.value = SOCIETE_NOM;
  inpNomSoc.placeholder = "ECO SERVIZI";
  inpNomSoc.style.cssText = "width:100%;padding:11px 13px;border:1px solid rgba(0,0,0,.1);border-radius:11px;font-size:15px;color:var(--txt);background:var(--fond);outline:none;font-family:-apple-system,sans-serif;-webkit-appearance:none;box-sizing:border-box;margin-bottom:12px";
  carteSoc.appendChild(inpNomSoc);
  // Bouton enregistrer
  var btnSvSoc = document.createElement("button");
  btnSvSoc.style.cssText = "width:100%;height:46px;border-radius:11px;background:linear-gradient(135deg,var(--or-2),var(--or));border:none;color:var(--blanc);font-size:14px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif";
  btnSvSoc.textContent = "Enregistrer l'identite";
  btnSvSoc.onclick = function() {
    var nom = inpNomSoc.value.trim() || "ECO SERVIZI";
    SOCIETE_NOM = nom;
    localStorage.setItem("eco_societe_nom", nom);
    if (SOCIETE_LOGO) localStorage.setItem("eco_societe_logo", SOCIETE_LOGO);
    btnSvSoc.disabled = true; btnSvSoc.textContent = "Enregistrement...";
    if (db) {
      db.collection("config").doc("societe").set({ nom: nom, logo: SOCIETE_LOGO || "" }).then(function() {
        appliquerSociete();
        afficherToast("Identite enregistree !");
        btnSvSoc.disabled = false; btnSvSoc.textContent = "Enregistrer l'identite";
      }).catch(function() {
        appliquerSociete();
        afficherToast("Enregistre en local");
        btnSvSoc.disabled = false; btnSvSoc.textContent = "Enregistrer l'identite";
      });
    } else {
      appliquerSociete();
      afficherToast("Enregistre en local");
      btnSvSoc.disabled = false; btnSvSoc.textContent = "Enregistrer l'identite";
    }
  };
  carteSoc.appendChild(btnSvSoc);
  corps.appendChild(carteSoc);

  // ===== SAUVEGARDE DES DONNEES =====
  var secBkp = document.createElement("div");
  secBkp.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--txt-3);margin:0 0 8px 2px";
  secBkp.textContent = "Sauvegarde des donnees";
  corps.appendChild(secBkp);
  var carteBkp = document.createElement("div");
  carteBkp.style.cssText = "background:var(--blanc);border-radius:14px;padding:16px;margin-bottom:18px";
  var bkpTxt = document.createElement("div");
  bkpTxt.style.cssText = "font-size:13px;color:var(--txt-3);line-height:1.5;margin-bottom:14px";
  bkpTxt.textContent = "Exporte tous tes clients, devis, tresorerie, memos et plannings dans un fichier de sauvegarde. Garde-le en lieu sur.";
  carteBkp.appendChild(bkpTxt);
  var btnDl = document.createElement("button");
  btnDl.style.cssText = "width:100%;height:46px;border-radius:11px;background:linear-gradient(135deg,var(--succes),#2EA043);border:none;color:var(--blanc);font-size:14px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif;margin-bottom:10px";
  btnDl.textContent = "Telecharger la sauvegarde";
  btnDl.onclick = function() { exporterToutesDonnees("download"); };
  carteBkp.appendChild(btnDl);
  var btnMail = document.createElement("button");
  btnMail.style.cssText = "width:100%;height:46px;border-radius:11px;background:rgba(100,181,246,.15);border:none;color:var(--bleu);font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnMail.textContent = "Envoyer par mail + telecharger";
  btnMail.onclick = function() { exporterToutesDonnees("mail"); };
  carteBkp.appendChild(btnMail);
  corps.appendChild(carteBkp);


  // Changer PIN
  var sec1 = document.createElement("div");
  sec1.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--txt-3);margin:0 0 8px 2px";
  sec1.textContent = "Changer mon PIN - " + ((utilisateurActuel || {}).nom || "");
  corps.appendChild(sec1);

  var cartePin = document.createElement("div");
  cartePin.style.cssText = "background:var(--blanc);border-radius:14px;padding:16px;margin-bottom:16px";
  cartePin.innerHTML =
    "<input id='rg-pin-a' type='password' inputmode='numeric' maxlength='4' placeholder='PIN actuel' style='width:100%;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:rgba(0,0,0,.12);color:#FFFFFF;font-size:16px;font-family:-apple-system,sans-serif;margin-bottom:8px;outline:none;-webkit-appearance:none;display:block'/>" +
    "<input id='rg-pin-n' type='password' inputmode='numeric' maxlength='4' placeholder='Nouveau PIN' style='width:100%;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:rgba(0,0,0,.12);color:#FFFFFF;font-size:16px;font-family:-apple-system,sans-serif;margin-bottom:8px;outline:none;-webkit-appearance:none;display:block'/>" +
    "<input id='rg-pin-c' type='password' inputmode='numeric' maxlength='4' placeholder='Confirmer PIN' style='width:100%;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:rgba(0,0,0,.12);color:#FFFFFF;font-size:16px;font-family:-apple-system,sans-serif;margin-bottom:10px;outline:none;-webkit-appearance:none;display:block'/>" +
    "<button id='rg-btn-pin' style='width:100%;height:44px;border-radius:11px;background:linear-gradient(135deg,#F2842C,#E8650A);border:none;font-size:14px;font-weight:600;color:#FFFFFF;cursor:pointer;font-family:-apple-system,sans-serif'>Changer le PIN</button>" +
    "<div id='rg-msg' style='text-align:center;font-size:12px;margin-top:8px;min-height:16px'></div>";
  corps.appendChild(cartePin);

  cartePin.querySelector("#rg-btn-pin").onclick = function() {
    var a = cartePin.querySelector("#rg-pin-a").value;
    var n2 = cartePin.querySelector("#rg-pin-n").value;
    var c2 = cartePin.querySelector("#rg-pin-c").value;
    var msg = cartePin.querySelector("#rg-msg");
    if (!utilisateurActuel) return;
    if (a !== utilisateurActuel.pin) { msg.style.color="var(--erreur)"; msg.textContent="PIN actuel incorrect"; return; }
    if (n2.length !== 4 || isNaN(Number(n2))) { msg.style.color="var(--erreur)"; msg.textContent="4 chiffres requis"; return; }
    if (n2 !== c2) { msg.style.color="var(--erreur)"; msg.textContent="Les PIN ne correspondent pas"; return; }
    chargerUtilisateurs(function(users) {
      var u = users.find(function(x) { return x.id === utilisateurActuel.id; });
      if (u) { u.pin = n2; utilisateurActuel.pin = n2; sauverUtilisateurs(users); }
      msg.style.color="var(--succes)"; msg.textContent="PIN change !";
    });
  };

  // Equipe
  var sec2 = document.createElement("div");
  sec2.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--txt-3);margin:0 0 8px 2px";
  sec2.textContent = "Equipe";
  corps.appendChild(sec2);
  chargerUtilisateurs(function(users) {
    users.forEach(function(u) {
      var cu = document.createElement("div");
      cu.style.cssText = "background:var(--blanc);border-radius:14px;padding:14px 16px;margin-bottom:8px;display:flex;align-items:center;gap:12px";
      cu.innerHTML =
        "<div style='width:40px;height:40px;border-radius:20px;background:linear-gradient(135deg,#F2842C,#E8650A);display:flex;align-items:center;justify-content:center;font-size:18px;color:#FFFFFF;font-weight:700;flex-shrink:0'>" + echapper(u.initiale) + "</div>" +
        "<div><div style='font-size:15px;font-weight:600;color:#1D1D1F'>" + echapper(u.nom) + "</div>" +
        "<div style='font-size:12px;color:#86868B'>" + echapper(u.role) + "</div></div>";
      corps.appendChild(cu);
    });
  });

  // === API IA ===
  var secAPI = document.createElement("div");
  secAPI.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--txt-3);margin:0 0 8px 2px";
  secAPI.textContent = "Assistant IA";
  corps.appendChild(secAPI);
  var carteAPI = document.createElement("div");
  carteAPI.style.cssText = "background:var(--blanc);border-radius:14px;padding:16px;margin-bottom:16px";
  var apiVal = localStorage.getItem("ecoservizi_api_key") || "";
  var apiInfoEl = document.createElement("div");
  apiInfoEl.style.cssText = "font-size:12px;margin-bottom:8px;color:" + (apiVal ? "var(--succes)" : "var(--erreur)");
  apiInfoEl.textContent = apiVal ? "Cle API configuree" : "Cle API manquante - IA inactive";
  var apiNoteEl = document.createElement("div");
  apiNoteEl.style.cssText = "font-size:11px;color:var(--txt-2);margin-bottom:10px";
  apiNoteEl.textContent = "Obtenir sur console.anthropic.com > API Keys";
  var inpAPIEl = document.createElement("input");
  inpAPIEl.type = "password";
  inpAPIEl.placeholder = "sk-ant-api03-...";
  inpAPIEl.value = apiVal;
  inpAPIEl.style.cssText = "width:100%;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:var(--fond);color:var(--txt);font-size:13px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none;margin-bottom:8px;display:block";
  var btnSvAPI = document.createElement("button");
  btnSvAPI.style.cssText = "width:100%;height:44px;border-radius:11px;background:linear-gradient(135deg,var(--violet),var(--violet-2));border:none;color:var(--blanc);font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;margin-bottom:6px;display:block";
  btnSvAPI.textContent = "Sauvegarder la cle";
  btnSvAPI.onclick = function() {
    var v = inpAPIEl.value.trim();
    localStorage.setItem("ecoservizi_api_key", v);
    apiInfoEl.textContent = v ? "Cle API configuree" : "Cle API manquante - IA inactive";
    apiInfoEl.style.color = v ? "var(--succes)" : "var(--erreur)";
    afficherToast(v ? "Cle API sauvegardee !" : "Cle supprimee");
  };
  var btnTstAPI = document.createElement("button");
  btnTstAPI.style.cssText = "width:100%;height:40px;border-radius:11px;background:rgba(47,107,69,.15);border:none;color:#3E8A5A;font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;display:block";
  btnTstAPI.textContent = "Tester la connexion IA";
  btnTstAPI.onclick = function() {
    var k = inpAPIEl.value.trim();
    if (!k) { afficherToast("Entre une cle d'abord"); return; }
    btnTstAPI.textContent = "Test..."; btnTstAPI.disabled = true;
    fetch("https://api.openai.com/v1/chat/completions", {
      method:"POST",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+k},
      body:JSON.stringify({model:"gpt-4o-mini",max_tokens:5,messages:[{role:"user",content:"ok"}]})
    }).then(function(r){return r.json();})
    .then(function(d){ btnTstAPI.textContent="Tester la connexion IA"; btnTstAPI.disabled=false; afficherToast(d.content ? "IA connectee !" : "Erreur API"); })
    .catch(function(){ btnTstAPI.textContent="Tester la connexion IA"; btnTstAPI.disabled=false; afficherToast("Echec - verifier la cle"); });
  };
  carteAPI.appendChild(apiInfoEl); carteAPI.appendChild(apiNoteEl);
  carteAPI.appendChild(inpAPIEl); carteAPI.appendChild(btnSvAPI); carteAPI.appendChild(btnTstAPI);
  corps.appendChild(carteAPI);



  // Tarif horaire
  var secTarif = document.createElement("div");
  secTarif.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--txt-3);margin:16px 0 8px 2px";
  secTarif.textContent = "Tarif horaire";
  corps.appendChild(secTarif);
  var carteTarif = document.createElement("div");
  carteTarif.style.cssText = "background:var(--blanc);border-radius:14px;padding:16px;margin-bottom:16px";
  var tarifActuel = parseInt(localStorage.getItem("ecoservizi_tarif") || "72");
  carteTarif.innerHTML =
    "<div style='font-size:13px;color:#86868B;margin-bottom:10px'>Tarif actuel : <span style='color:#F2842C;font-weight:700'>" + tarifActuel + " EUR HT/h</span></div>" +
    "<div style='display:flex;gap:8px;align-items:center'>" +
      "<input id='rg-tarif' type='number' value='" + tarifActuel + "' min='1' max='999' style='flex:1;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:rgba(0,0,0,.12);color:#FFFFFF;font-size:16px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none'/>" +
      "<span style='color:#86868B;font-size:13px'>EUR HT / heure</span>" +
    "</div>" +
    "<button id='rg-btn-tarif' style='width:100%;height:44px;border-radius:11px;background:linear-gradient(135deg,#F2842C,#E8650A);border:none;font-size:14px;font-weight:600;color:#FFFFFF;cursor:pointer;font-family:-apple-system,sans-serif;margin-top:10px'>Sauvegarder le tarif</button>" +
    "<div id='rg-msg-tarif' style='text-align:center;font-size:12px;margin-top:8px;min-height:16px'></div>";
  corps.appendChild(carteTarif);
  carteTarif.querySelector("#rg-btn-tarif").onclick = function() {
    var v = parseInt(carteTarif.querySelector("#rg-tarif").value);
    var msg = carteTarif.querySelector("#rg-msg-tarif");
    if (!v || v < 1) { msg.style.color="var(--erreur)"; msg.textContent="Tarif invalide"; return; }
    localStorage.setItem("ecoservizi_tarif", String(v));
    TARIF_HORAIRE = v;
    msg.style.color="var(--succes)"; msg.textContent="Tarif mis a jour : " + v + " EUR HT/h";
    calculer();
  };

  // Email soci\u00E9t\u00E9
  var secEmail = document.createElement("div");
  secEmail.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--txt-3);margin:0 0 8px 2px";
  secEmail.textContent = "Informations societe";
  corps.appendChild(secEmail);
  var carteEmail = document.createElement("div");
  carteEmail.style.cssText = "background:var(--blanc);border-radius:14px;padding:16px;margin-bottom:16px";
  var emailSoc = localStorage.getItem("ecoservizi_email") || "contact.ecoservizi@gmail.com";
  var telSoc = localStorage.getItem("ecoservizi_tel") || "06 88 12 02 83";
  carteEmail.innerHTML =
    "<label style='font-size:12px;color:#86868B;display:block;margin-bottom:4px'>Email</label>" +
    "<input id='rg-email' type='email' value='" + emailSoc + "' style='width:100%;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:rgba(0,0,0,.12);color:#FFFFFF;font-size:14px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none;margin-bottom:10px;display:block'/>" +
    "<label style='font-size:12px;color:#86868B;display:block;margin-bottom:4px'>Telephone</label>" +
    "<input id='rg-tel' type='tel' value='" + telSoc + "' style='width:100%;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:rgba(0,0,0,.12);color:#FFFFFF;font-size:14px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none;margin-bottom:10px;display:block'/>" +
    "<button id='rg-btn-email' style='width:100%;height:44px;border-radius:11px;background:linear-gradient(135deg,#F2842C,#E8650A);border:none;font-size:14px;font-weight:600;color:#FFFFFF;cursor:pointer;font-family:-apple-system,sans-serif'>Sauvegarder</button>" +
    "<div id='rg-msg-email' style='text-align:center;font-size:12px;margin-top:8px;min-height:16px'></div>";
  corps.appendChild(carteEmail);
  carteEmail.querySelector("#rg-btn-email").onclick = function() {
    var em = carteEmail.querySelector("#rg-email").value.trim();
    var tel = carteEmail.querySelector("#rg-tel").value.trim();
    var msg2 = carteEmail.querySelector("#rg-msg-email");
    if (!em) { msg2.style.color="var(--erreur)"; msg2.textContent="Email invalide"; return; }
    localStorage.setItem("ecoservizi_email", em);
    localStorage.setItem("ecoservizi_tel", tel);
    msg2.style.color="var(--succes)"; msg2.textContent="Informations sauvegardees !";
  };

  // TVA
  var secTVA = document.createElement("div");
  secTVA.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--txt-3);margin:0 0 8px 2px";
  secTVA.textContent = "TVA";
  corps.appendChild(secTVA);
  var carteTVA = document.createElement("div");
  carteTVA.style.cssText = "background:var(--blanc);border-radius:14px;padding:16px;margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;gap:12px";
  var tvaActuelle = localStorage.getItem("ecoservizi_tva") || "20";
  carteTVA.innerHTML =
    "<span style='font-size:14px;color:#FFFFFF'>Taux de TVA</span>" +
    "<div style='display:flex;align-items:center;gap:8px'>" +
      "<input id='rg-tva' type='number' value='" + tvaActuelle + "' min='0' max='100' style='width:70px;padding:8px 10px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:rgba(0,0,0,.12);color:#FFFFFF;font-size:15px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none;text-align:center'/>" +
      "<span style='color:#86868B;font-size:14px'>%</span>" +
      "<button id='rg-btn-tva' style='padding:8px 14px;border-radius:9px;background:linear-gradient(135deg,#F2842C,#E8650A);border:none;font-size:13px;font-weight:600;color:#FFFFFF;cursor:pointer;font-family:-apple-system,sans-serif'>OK</button>" +
    "</div>";
  corps.appendChild(carteTVA);
  carteTVA.querySelector("#rg-btn-tva").onclick = function() {
    var v2 = parseFloat(carteTVA.querySelector("#rg-tva").value);
    if (isNaN(v2)) return;
    localStorage.setItem("ecoservizi_tva", String(v2));
    TAUX_TVA = v2 / 100;
    afficherToast("TVA mise a jour : " + v2 + "%");
    calculer();
  };

  // Mode sombre toggle
  var secMode = document.createElement("div");
  secMode.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--txt-3);margin:0 0 8px 2px";
  secMode.textContent = "Apparence";
  corps.appendChild(secMode);
  var carteMode = document.createElement("div");
  carteMode.style.cssText = "background:var(--blanc);border-radius:14px;padding:16px;margin-bottom:24px;display:flex;align-items:center;justify-content:space-between";
  carteMode.innerHTML =
    "<span style='font-size:14px;color:#FFFFFF'>Mode sombre</span>" +
    "<button onclick='toggleDark()' style='background:linear-gradient(135deg,#2F6B45,#3E8A5A);border:none;color:#FFFFFF;padding:8px 18px;border-radius:20px;font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif'>Basculer</button>";
  corps.appendChild(carteMode);

  // Planning
  var secPlan2 = document.createElement("div");
  secPlan2.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--txt-3);margin:0 0 8px 2px";
  secPlan2.textContent = "Planning";
  corps.appendChild(secPlan2);
  var cartePlan2 = document.createElement("div");
  cartePlan2.style.cssText = "background:var(--blanc);border-radius:14px;padding:16px;margin-bottom:16px;display:flex;flex-direction:column;gap:8px";
  var nbClients = (JSON.parse(localStorage.getItem('ecoservizi_planning')||'[]').length || PLANNING_DEFAUT.length);
  var infoPlan = document.createElement("div");
  infoPlan.style.cssText = "font-size:13px;color:var(--txt-3)";
  infoPlan.textContent = nbClients + " clients dans le planning";
  var btnOuvPlan2 = document.createElement("button");
  btnOuvPlan2.style.cssText = "height:40px;border-radius:10px;background:rgba(100,181,246,.15);border:none;color:var(--bleu);font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnOuvPlan2.textContent = "Ouvrir le planning 52 semaines";
  btnOuvPlan2.onclick = function() { panneau.remove(); ouvrirPlanning(); };
  var btnRazPlan2 = document.createElement("button");
  btnRazPlan2.style.cssText = "height:40px;border-radius:10px;background:rgba(255,59,48,.15);border:none;color:var(--erreur);font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnRazPlan2.textContent = "Reinitialiser (donnees PDF d'origine)";
  btnRazPlan2.onclick = function() { if (confirm("Reinitialiser le planning ?")) { localStorage.removeItem('ecoservizi_planning'); afficherToast("Planning reinitialise"); panneau.remove(); } };
  cartePlan2.appendChild(infoPlan); cartePlan2.appendChild(btnOuvPlan2); cartePlan2.appendChild(btnRazPlan2);
  corps.appendChild(cartePlan2);

  // Raccourcis
  var secRacc = document.createElement("div");
  secRacc.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:var(--txt-3);margin:0 0 8px 2px";
  secRacc.textContent = "Raccourcis";
  corps.appendChild(secRacc);
  var carteRacc = document.createElement("div");
  carteRacc.style.cssText = "background:var(--blanc);border-radius:14px;padding:16px;margin-bottom:24px;display:flex;flex-direction:column;gap:8px";
  var btns3 = [
    {label:"Historique", fn:function(){ panneau.remove(); afficherStats(); }},
    {label:"Tresorerie", fn:function(){ panneau.remove(); ouvrirPanneauTresorerie(); }},
    {label:"Assistant IA", fn:function(){ panneau.remove(); ouvrirAssistantIA(); }}
  ];
  btns3.forEach(function(b) {
    var btn3 = document.createElement("button");
    btn3.style.cssText = "height:40px;border-radius:10px;background:rgba(255,255,255,.06);border:none;color:var(--blanc);font-size:13px;font-weight:500;cursor:pointer;font-family:-apple-system,sans-serif;text-align:left;padding:0 14px";
    btn3.textContent = b.label + " \u203A";
    btn3.onclick = b.fn;
    carteRacc.appendChild(btn3);
  });
  corps.appendChild(carteRacc);

  panneau.appendChild(barre);
  panneau.appendChild(corps);
  document.body.appendChild(panneau);
}

// === MODE SOMBRE ===
var modeSombre = false;

function toggleDark() {
  modeSombre = !modeSombre;
  document.body.classList.toggle("dark", modeSombre);
  localStorage.setItem("eco_dark", modeSombre ? "1" : "0");
  var btn = document.getElementById("btn-dark");
  if (btn) btn.textContent = modeSombre ? "\u2600\uFE0F" : "\u1F319";
}

// === HISTORIQUE DEVIS ===
function sauverDevisDansHistorique(numDevis, nomClient, auteur3) {
  var n = new Date();
  var date = ("0"+n.getDate()).slice(-2)+"/"+("0"+(n.getMonth()+1)).slice(-2)+"/"+n.getFullYear();
  var auteurSave = utilisateurActuel ? utilisateurActuel.nom : "";
  var t = calculer();
  var snap = {
    prests: etat.prests.slice(),
    autre: etat.autre,
    autreTexte: etat.autreTexte,
    interv: etat.interv,
    heures: etat.heures,
    fournitures: etat.fournitures,
    designation: lireChamp("main-designation"),
    // Toutes les lignes du devis (label + montant) pour reconstituer le PDF a l'identique
    rangees: (function(){ try { return construireRangees(); } catch(e){ return []; } })()
  };
  var data = {
    num: numDevis, client: nomClient || "Sans nom", date: date,
    totalHT: parseFloat(t.ht.toFixed(2)),
    totalTTC: parseFloat(t.ttc.toFixed(2)),
    timestamp: n.getTime(), auteur: auteurSave,
    adresse: lireChamp("c-adresse") || "",
    email: lireChamp("c-email") || "",
    tel: lireChamp("c-tel") || "",
    snapshot: snap
  };
  db.collection("devis").add(data).catch(function(e) {
    console.log("Erreur historique:", e);
  });
}

// === STATS / INFO PERSISTANCE ===
function majInfoStats() {
  // Afficher nb clients + dernier devis pour rassurer que les donnees existent
  db.collection("clients").get().then(function(snap) {
    var nb = snap.size;
    db.collection("devis").orderBy("timestamp","desc").limit(1).get().then(function(dSnap) {
      var dernierDevis = dSnap.empty ? null : dSnap.docs[0].data();
      var infos = nb + " clients enregistres";
      if (dernierDevis) infos += " \u00B7 Dernier devis : N" + dernierDevis.num + " (" + dernierDevis.date + ")";
      var el = document.getElementById("login-info");
      if (el) el.textContent = infos;
    });
  }).catch(function() {});
}

function afficherStats() {
  db.collection("devis").orderBy("timestamp","desc").limit(200).get().then(function(snap) {
    var devis = [];
    snap.forEach(function(doc) { devis.push(Object.assign({_id:doc.id}, doc.data())); });

    var panneau = document.createElement("div");
    panneau.id = "panneau-stats";
    panneau.style.cssText = "position:fixed;inset:0;z-index:999999;background:var(--gris3);display:flex;flex-direction:column;font-family:-apple-system,sans-serif";

    // Barre
    var barre = document.createElement("div");
    barre.style.cssText = "background:linear-gradient(135deg,var(--or-2),var(--or));color:var(--blanc);padding:12px 16px;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;padding-top:calc(env(safe-area-inset-top,44px) + 6px)";
    barre.innerHTML = "<div><div style='font-size:17px;font-weight:700'>Historique</div><div style='font-size:12px;font-weight:500;opacity:.85;margin-top:1px'>" + devis.length + " devis enregistre" + (devis.length>1?"s":"") + "</div></div>";
    var btnF = document.createElement("button");
    btnF.style.cssText = "background:rgba(255,255,255,.25);border:none;color:var(--blanc);padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
    btnF.textContent = "Fermer";
    btnF.onclick = function() { panneau.remove(); afficherBottomNav("accueil"); };
    barre.appendChild(btnF);

    // Recherche
    var searchBar = document.createElement("div");
    searchBar.style.cssText = "padding:10px 14px;background:var(--blanc);border-bottom:.5px solid var(--bord);flex-shrink:0";
    var searchInp = document.createElement("input");
    searchInp.type = "text";
    searchInp.placeholder = "Rechercher un client...";
    searchInp.style.cssText = "width:100%;padding:9px 14px;border:1.5px solid var(--bord);border-radius:10px;font-size:15px;font-family:-apple-system,sans-serif;outline:none;background:var(--fond);-webkit-appearance:none";
    searchInp.oninput = function() { afficherContenu(this.value.trim()); };
    searchBar.appendChild(searchInp);

    // Corps
    var liste = document.createElement("div");
    liste.style.cssText = "flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px";

    panneau.appendChild(barre);
    var modeHisto = "devis";
    // Onglets Devis / Factures
    var ongletsHisto = document.createElement("div");
    ongletsHisto.style.cssText = "display:flex;gap:8px;padding:10px 14px;background:rgba(17,17,22,.7);flex-shrink:0";
    var ongDevis = document.createElement("button");
    ongDevis.id = "ong-histo-devis";
    ongDevis.style.cssText = "flex:1;padding:10px;border-radius:12px;border:none;background:linear-gradient(135deg,var(--or-2),var(--or));color:#18181F;font-size:13px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif";
    ongDevis.textContent = "Devis";
    var ongFactures = document.createElement("button");
    ongFactures.id = "ong-histo-factures";
    ongFactures.style.cssText = "flex:1;padding:10px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:var(--txt-3);font-size:12px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
    ongFactures.textContent = "Devis Valide";
    var ongContrats = document.createElement("button");
    ongContrats.id = "ong-histo-contrats";
    ongContrats.style.cssText = "flex:1;padding:10px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:var(--txt-3);font-size:12px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
    ongContrats.textContent = "Contrats & CA";
    function majOngletsHisto() {
      var inactif = "rgba(255,255,255,.04)";
      var inactifBord = "1px solid rgba(255,255,255,.1)";
      // reset
      [ongDevis, ongFactures, ongContrats].forEach(function(o){ o.style.background = inactif; o.style.color = "var(--txt-3)"; o.style.border = inactifBord; });
      if (modeHisto === "devis") {
        ongDevis.style.background = "linear-gradient(135deg,var(--or-2),var(--or))"; ongDevis.style.color = "#18181F"; ongDevis.style.border = "none";
      } else if (modeHisto === "factures") {
        ongFactures.style.background = "linear-gradient(135deg,var(--violet),var(--violet-2))"; ongFactures.style.color = "var(--blanc)"; ongFactures.style.border = "none";
      } else {
        ongContrats.style.background = "linear-gradient(135deg,var(--bleu),#3A6FD8)"; ongContrats.style.color = "var(--blanc)"; ongContrats.style.border = "none";
      }
    }
    ongDevis.onclick = function() { modeHisto = "devis"; majOngletsHisto(); afficherContenu(searchInp.value.trim()); };
    ongFactures.onclick = function() { modeHisto = "factures"; majOngletsHisto(); afficherContenu(searchInp.value.trim()); };
    ongContrats.onclick = function() { modeHisto = "contrats"; majOngletsHisto(); afficherContenu(searchInp.value.trim()); };
    ongletsHisto.appendChild(ongDevis);
    ongletsHisto.appendChild(ongFactures);
    ongletsHisto.appendChild(ongContrats);


    panneau.appendChild(searchBar);
    panneau.appendChild(ongletsHisto);
    panneau.appendChild(liste);
    document.body.appendChild(panneau);

    var MOIS_NOMS = ["Jan","Fev","Mar","Avr","Mai","Jun","Jul","Aou","Sep","Oct","Nov","Dec"];

    function afficherContenu(filtre) {
      liste.innerHTML = "";
      // Mode special : Contrats & CA (affiche contrats + totaux factures tresorerie)
      if (modeHisto === "contrats") {
        afficherContenuContrats();
        return;
      }
      // Filtrer selon le mode : "factures" = uniquement les devis attribues a la tresorerie
      var base = (modeHisto === "factures")
        ? devis.filter(function(d){ return d.allocatedTo; })
        : devis;
      var filtered = filtre
        ? base.filter(function(d){ return (d.client||"").toLowerCase().indexOf(filtre.toLowerCase())>=0; })
        : base;

      if (!filtered.length) {
        liste.innerHTML = "<div style='text-align:center;color:var(--txt-3);padding:40px;font-size:14px'>Aucun devis trouve</div>";
        return;
      }

      var now = new Date();
      var totalMois = 0;
      filtered.forEach(function(d){
        var ts = new Date(d.timestamp||0);
        if (ts.getMonth()===now.getMonth()&&ts.getFullYear()===now.getFullYear()) totalMois+=d.totalTTC||0;
      });

      // Carte total mois
      var carte = document.createElement("div");
      carte.style.cssText = "background:linear-gradient(135deg,var(--or-2),var(--or));border-radius:16px;padding:20px;margin-bottom:14px;color:var(--blanc)";
      carte.innerHTML = "<div style='font-size:11px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;opacity:.8;margin-bottom:4px'>Total devis du mois</div><div style='font-size:36px;font-weight:200'>"+totalMois.toLocaleString("fr-FR",{minimumFractionDigits:2})+" EUR</div><div style='font-size:12px;opacity:.7;margin-top:4px'>"+filtered.length+" devis au total</div>";
      liste.appendChild(carte);

      if (!filtre) {
        // Graphique mini (6 mois)
        var graphDiv = document.createElement("div");
        graphDiv.style.cssText = "background:var(--blanc);border-radius:14px;padding:14px;margin-bottom:14px;box-shadow:0 1px 4px rgba(0,0,0,.07)";
        var graphLbl = document.createElement("div");
        graphLbl.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--txt-3);margin-bottom:10px";
        graphLbl.textContent = "6 derniers mois";
        graphDiv.appendChild(graphLbl);
        var mois6 = [];
        for (var i=5;i>=0;i--) {
          var dd=new Date(now.getFullYear(),now.getMonth()-i,1);
          var tot=0;
          filtered.forEach(function(dv){ var ts=new Date(dv.timestamp||0); if(ts.getFullYear()===dd.getFullYear()&&ts.getMonth()===dd.getMonth()) tot+=dv.totalTTC||0; });
          mois6.push({lbl:MOIS_NOMS[dd.getMonth()],tot:tot,cur:i===0});
        }
        var maxG=Math.max.apply(null,mois6.map(function(m){return m.tot;}))||1;
        var barContainer = document.createElement("div");
        barContainer.style.cssText = "display:flex;align-items:flex-end;gap:6px;height:60px";
        mois6.forEach(function(m) {
          var col = document.createElement("div");
          col.style.cssText = "flex:1;display:flex;flex-direction:column;align-items:center;gap:3px";
          var h = m.tot>0 ? Math.max(6,Math.round((m.tot/maxG)*50)) : 3;
          var bar = document.createElement("div");
          bar.style.cssText = "width:100%;border-radius:4px 4px 0 0;background:"+(m.cur?"var(--or-2)":"#E8D5B7")+";height:"+h+"px";
          var lbl = document.createElement("div");
          lbl.style.cssText = "font-size:9px;color:var(--txt-3);font-family:-apple-system,sans-serif";
          lbl.textContent = m.lbl;
          var val = document.createElement("div");
          val.style.cssText = "font-size:8px;color:"+(m.cur?"var(--or-2)":"#AEAEB2")+";font-family:-apple-system,sans-serif;font-weight:600";
          val.textContent = m.tot>0 ? (m.tot>=1000?(m.tot/1000).toFixed(1)+"k":Math.round(m.tot)+"") : "";
          col.appendChild(val); col.appendChild(bar); col.appendChild(lbl);
          barContainer.appendChild(col);
        });
        graphDiv.appendChild(barContainer);
        liste.appendChild(graphDiv);

        // Grouper par annee/mois
        var parMois = {};
        filtered.forEach(function(d){
          var ts=new Date(d.timestamp||0);
          var key=ts.getFullYear()+"-"+ts.getMonth();
          if(!parMois[key]) parMois[key]={y:ts.getFullYear(),m:ts.getMonth(),items:[]};
          parMois[key].items.push(d);
        });
        var parAnnee = {};
        Object.values(parMois).forEach(function(g){
          if(!parAnnee[g.y]) parAnnee[g.y]=[];
          parAnnee[g.y].push(g);
        });
        Object.keys(parAnnee).sort(function(a,b){return b-a;}).forEach(function(annee){
          var secLabel = document.createElement("div");
          secLabel.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--txt-3);padding:10px 2px 6px";
          var totAnnee = parAnnee[annee].reduce(function(s,g){return s+g.items.reduce(function(ss,d){return ss+(d.totalTTC||0);},0);},0);
          secLabel.textContent = annee + "  \u2014  " + totAnnee.toLocaleString("fr-FR",{minimumFractionDigits:2}) + " EUR";
          liste.appendChild(secLabel);
          parAnnee[annee].sort(function(a,b){return b.m-a.m;}).forEach(function(grp){
            // En-t\u00EAte mois cliquable
            var moisHdr = document.createElement("div");
            moisHdr.style.cssText = "background:var(--blanc);border-radius:10px;padding:10px 14px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.06)";
            var totM2 = grp.items.reduce(function(s,d){return s+(d.totalTTC||0);},0);
            moisHdr.innerHTML = "<div><div style='font-size:14px;font-weight:600;color:#1C1C1E'>"+MOIS_NOMS[grp.m]+" "+grp.y+"</div><div style='font-size:11px;color:var(--txt-3);margin-top:1px'>"+grp.items.length+" devis</div></div><div style='display:flex;align-items:center;gap:8px'><div style='font-size:14px;font-weight:700;color:var(--or-2)'>"+totM2.toLocaleString("fr-FR",{minimumFractionDigits:2})+" EUR</div><span style='color:var(--txt-3);font-size:16px'>\u203A</span></div>";
            var subListe = document.createElement("div");
            subListe.style.display = "none";
            var ouvert = false;
            moisHdr.onclick = function(){
              ouvert=!ouvert;
              subListe.style.display = ouvert?"block":"none";
              moisHdr.querySelector("span").style.transform = ouvert?"rotate(90deg)":"";
            };
            liste.appendChild(moisHdr);
            afficherListeDevis(grp.items, subListe);
            liste.appendChild(subListe);
          });
        });
      } else {
        // Mode recherche : liste directe
        afficherListeDevis(filtered, liste);
      }
    }

    function afficherContenuContrats() {
      liste.innerHTML = "<div style='text-align:center;color:var(--txt-3);padding:30px;font-size:14px'>Chargement...</div>";
      // Charger contrats + tresorerie en parallele
      Promise.all([
        db.collection("contrats").get(),
        db.collection("tresorerie").get()
      ]).then(function(res) {
        var snapC = res[0], snapT = res[1];
        var contrats = [];
        snapC.forEach(function(doc){ contrats.push(doc.data()); });
        liste.innerHTML = "";

        // Bouton Recap du mois
        var btnRecap = document.createElement("button");
        btnRecap.style.cssText = "width:100%;padding:14px;border-radius:16px;border:none;background:linear-gradient(135deg,var(--or-2),var(--or));color:#18181F;font-size:14px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif;margin-bottom:18px;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 4px 16px rgba(232,101,10,.3)";
        btnRecap.innerHTML = "<svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round'><path d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'/><path d='M14 2v6h6M8 13h8M8 17h5'/></svg> Recap du mois (PDF)";
        btnRecap.onclick = function(){ if (typeof genererRecapMensuel === "function") genererRecapMensuel(); };
        liste.appendChild(btnRecap);

        // \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 GRAPHIQUES PILOTAGE \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
        var anneeGraph = new Date().getFullYear();
        var moisLabels = ["J","F","M","A","M","J","J","A","S","O","N","D"];
        var moisNomsC = ["Jan","Fev","Mar","Avr","Mai","Juin","Juil","Aou","Sep","Oct","Nov","Dec"];

        // --- Donnees : CA net par mois (encaissements gerants) ---
        var caParMois = new Array(12).fill(0);
        var caParClient = {};
        var totalEncAn = 0, totalDepAn = 0, totalPersoAn = 0;
        snapT.forEach(function(doc){
          var d = doc.data();
          (d.encaissements || []).forEach(function(e){
            if (!e.valide) return;
            var montant = e.montant || 0;
            var parts = (e.date || "").split("/");
            if (parts.length === 3 && parseInt(parts[2],10) === anneeGraph) {
              var mm = parseInt(parts[1],10) - 1;
              if (mm >= 0 && mm < 12) caParMois[mm] += montant;
              totalEncAn += montant;
            }
            var cl = (e.client || "Autre").trim() || "Autre";
            caParClient[cl] = (caParClient[cl] || 0) + montant;
          });
          (d.depenses || []).forEach(function(x){ var p=(x.date||"").split("/"); if (p.length===3 && parseInt(p[2],10)===anneeGraph) totalDepAn += (x.montant||0); });
          (d.mouvements || []).forEach(function(x){ var p=(x.date||"").split("/"); if (x.type==="prelevement" && p.length===3 && parseInt(p[2],10)===anneeGraph) totalPersoAn += (x.montant||0); });
        });

        // ===== GRAPHIQUE 1 : Evolution CA 12 mois (barres) =====
        var titreG1 = document.createElement("div");
        titreG1.style.cssText = "font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--txt-3);margin:4px 2px 12px";
        titreG1.textContent = "Evolution du CA " + anneeGraph;
        liste.appendChild(titreG1);

        var carteG1 = document.createElement("div");
        carteG1.style.cssText = "background:linear-gradient(160deg,rgba(24,24,31,.9),rgba(17,17,22,.9));border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:16px 14px;margin-bottom:20px";
        var maxCA = Math.max.apply(null, caParMois) || 1;
        var moisActuel = new Date().getMonth();
        var barresHTML = "<div style='display:flex;align-items:flex-end;gap:4px;height:120px;margin-bottom:8px'>";
        caParMois.forEach(function(val, i){
          var h = Math.round((val / maxCA) * 100);
          if (h < 2 && val > 0) h = 2;
          var estMoisActuel = (i === moisActuel);
          var couleur = estMoisActuel ? "linear-gradient(180deg,var(--violet-2),var(--violet))" : (val > 0 ? "linear-gradient(180deg,var(--or-2),var(--or))" : "rgba(255,255,255,.05)");
          barresHTML += "<div style='flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%'>" +
            "<div style='width:100%;height:" + h + "%;background:" + couleur + ";border-radius:4px 4px 0 0;min-height:2px;transition:height .5s ease'></div>" +
            "<div style='font-size:8px;color:#52525B;margin-top:4px'>" + moisLabels[i] + "</div>" +
          "</div>";
        });
        barresHTML += "</div>";
        var totalAnnuel = caParMois.reduce(function(a,b){return a+b;},0);
        barresHTML += "<div style='display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid rgba(255,255,255,.06)'>" +
          "<span style='font-size:11px;color:#86868B'>Total " + anneeGraph + "</span>" +
          "<span style='font-size:16px;font-weight:700;color:#F2842C'>" + Math.round(totalAnnuel).toLocaleString('fr-FR') + " EUR</span></div>";
        carteG1.innerHTML = barresHTML;
        liste.appendChild(carteG1);

        // ===== GRAPHIQUE 2 : Encaisse / Depenses / Resultat (solo) =====
        var titreG2 = document.createElement("div");
        titreG2.style.cssText = "font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--txt-3);margin:4px 2px 12px";
        titreG2.textContent = "Bilan " + anneeGraph;
        liste.appendChild(titreG2);
        var carteG2 = document.createElement("div");
        carteG2.style.cssText = "background:linear-gradient(160deg,rgba(24,24,31,.9),rgba(17,17,22,.9));border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:16px;margin-bottom:20px";
        var resultatAn = totalEncAn - totalDepAn;
        var maxB = Math.max(totalEncAn, totalDepAn, 1);
        var segments = [
          { nom: "Encaisse", val: totalEncAn, coul: "#16A34A" },
          { nom: "Depenses", val: totalDepAn, coul: "#DC2626" },
          { nom: "Preleve (perso)", val: totalPersoAn, coul: "#E8650A" }
        ];
        var barStack = "";
        segments.forEach(function(s){
          barStack += "<div style='margin-bottom:10px'><div style='display:flex;justify-content:space-between;margin-bottom:4px'><span style='font-size:13px;color:#E4E4E7'>" + s.nom + "</span><span style='font-size:13px;font-weight:700;color:" + s.coul + "'>" + Math.round(s.val).toLocaleString('fr-FR') + " EUR</span></div>" +
            "<div style='height:8px;background:rgba(255,255,255,.05);border-radius:4px;overflow:hidden'><div style='width:" + Math.round(s.val/maxB*100) + "%;height:100%;background:" + s.coul + "'></div></div></div>";
        });
        barStack += "<div style='display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid rgba(255,255,255,.08)'><span style='font-size:12px;color:#86868B'>Resultat (encaisse - depenses)</span><span style='font-size:18px;font-weight:800;color:" + (resultatAn>=0?"#16A34A":"#DC2626") + "'>" + Math.round(resultatAn).toLocaleString('fr-FR') + " EUR</span></div>";
        carteG2.innerHTML = barStack;
        liste.appendChild(carteG2);

        // ===== GRAPHIQUE 3 : Top clients =====
        var titreG3 = document.createElement("div");
        titreG3.style.cssText = "font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--txt-3);margin:4px 2px 12px";
        titreG3.textContent = "Top clients";
        liste.appendChild(titreG3);

        var carteG3 = document.createElement("div");
        carteG3.style.cssText = "background:linear-gradient(160deg,rgba(24,24,31,.9),rgba(17,17,22,.9));border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:16px;margin-bottom:20px";
        var clientsTries = Object.keys(caParClient).map(function(k){ return { nom: k, val: caParClient[k] }; })
          .sort(function(a,b){ return b.val - a.val; }).slice(0, 5);
        if (clientsTries.length === 0) {
          carteG3.innerHTML = "<div style='text-align:center;color:var(--txt-3);font-size:13px;padding:10px'>Aucun encaissement</div>";
        } else {
          var maxClient = clientsTries[0].val || 1;
          var clientsHTML = "";
          clientsTries.forEach(function(cl, i){
            var pct = Math.round((cl.val / maxClient) * 100);
            var medaille = ["var(--or-2)","var(--txt-3)","#CD7F32","#52525B","#52525B"][i];
            clientsHTML += "<div style='margin-bottom:" + (i < clientsTries.length-1 ? "12px" : "0") + "'>" +
              "<div style='display:flex;justify-content:space-between;margin-bottom:4px'>" +
                "<span style='font-size:13px;color:#E4E4E7;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60%'>" + echapper(cl.nom) + "</span>" +
                "<span style='font-size:13px;font-weight:700;color:" + medaille + "'>" + Math.round(cl.val).toLocaleString('fr-FR') + " EUR</span>" +
              "</div>" +
              "<div style='height:6px;background:rgba(255,255,255,.05);border-radius:3px;overflow:hidden'><div style='width:" + pct + "%;height:100%;background:" + medaille + ";border-radius:3px'></div></div>" +
            "</div>";
          });
          carteG3.innerHTML = clientsHTML;
        }
        liste.appendChild(carteG3);
        // \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550 FIN GRAPHIQUES \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550




        // ===== SECTION CONTRATS RECURRENTS =====
        var secTitre2 = document.createElement("div");
        secTitre2.style.cssText = "font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--txt-3);margin:4px 2px 10px";
        secTitre2.textContent = "Contrats recurrents";
        liste.appendChild(secTitre2);

        var contratsRec = contrats.filter(function(ct){ return ct.type !== "ponctuel"; });
        var ponctuels = contrats.filter(function(ct){ return ct.type === "ponctuel"; });

        if (contratsRec.length === 0 && ponctuels.length === 0) {
          var vide = document.createElement("div");
          vide.style.cssText = "text-align:center;color:var(--txt-3);padding:20px;font-size:13px";
          vide.textContent = "Aucun contrat enregistre";
          liste.appendChild(vide);
        }

        var totalContratsHT = 0, totalContratsTTC = 0;
        contratsRec.forEach(function(ct){
          var mensuel = ct.montantMensuel || 0;
          var tva = tauxTVA(ct.client);
          var annuelTTC = mensuel * 12;
          var annuelHT = montantHT(mensuel, tva) * 12;
          totalContratsHT += annuelHT; totalContratsTTC += annuelTTC;
          var estTrim = ct.periodicite === "trimestriel";
          var carte = document.createElement("div");
          carte.style.cssText = "background:linear-gradient(160deg,rgba(24,24,31,.9),rgba(17,17,22,.9));border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:13px 15px;margin-bottom:8px";
          var badge = estTrim ? "<span style='font-size:9px;font-weight:700;color:var(--violet-2);background:rgba(62,138,90,.15);padding:1px 6px;border-radius:6px;margin-left:6px'>TRIM</span>" : "";
          carte.innerHTML =
            "<div style='display:flex;justify-content:space-between;align-items:flex-start'>" +
              "<div style='flex:1;min-width:0'><div style='font-size:14px;font-weight:600;color:#1D1D1F'>" + echapper(ct.client||"") + badge + "</div>" +
              "<div style='font-size:11px;color:#86868B;margin-top:2px'>" + mensuel.toFixed(2) + " EUR TTC/mois</div></div>" +
              "<div style='text-align:right'><div style='font-size:15px;font-weight:700;color:#16A34A'>" + annuelHT.toFixed(0) + " HT</div><div style='font-size:10px;color:#86868B'>" + annuelTTC.toFixed(0) + " TTC/an</div></div>" +
            "</div>";
          liste.appendChild(carte);
        });

        // Ponctuels
        var totalPonctuelsHT = 0, totalPonctuelsTTC = 0;
        ponctuels.forEach(function(ct){
          var m = ct.montant || 0;
          var mHT = montantHT(m, tauxTVA(ct.libelle));
          totalPonctuelsHT += mHT; totalPonctuelsTTC += m;
          var carte = document.createElement("div");
          carte.style.cssText = "background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);border-radius:14px;padding:13px 15px;margin-bottom:8px";
          carte.innerHTML =
            "<div style='display:flex;justify-content:space-between;align-items:flex-start'>" +
              "<div style='flex:1;min-width:0'><div style='font-size:14px;font-weight:600;color:#1D1D1F'>" + echapper(ct.libelle||"Divers") + "</div>" +
              "<div style='font-size:11px;color:#86868B;margin-top:2px'>Ponctuel \u00B7 " + echapper(ct.periode||"") + "</div></div>" +
              "<div style='text-align:right'><div style='font-size:15px;font-weight:700;color:#16A34A'>" + mHT.toFixed(0) + " HT</div><div style='font-size:10px;color:#86868B'>" + m.toFixed(0) + " TTC</div></div>" +
            "</div>";
          liste.appendChild(carte);
        });

        // Total contrats + ponctuels
        var carteTotalC = document.createElement("div");
        carteTotalC.style.cssText = "background:rgba(91,141,239,.12);border:1px solid rgba(91,141,239,.25);border-radius:18px;padding:16px;margin-top:12px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:center";
        carteTotalC.innerHTML =
          "<div><div style='font-size:12px;font-weight:700;color:#0071E3;text-transform:uppercase;letter-spacing:.05em'>Total contrats + ponctuels</div><div style='font-size:11px;color:#86868B;margin-top:2px'>TTC " + (totalContratsTTC + totalPonctuelsTTC).toLocaleString('fr-FR',{maximumFractionDigits:0}) + " EUR/an</div></div>" +
          "<div style='font-size:20px;font-weight:800;color:#0071E3'>" + (totalContratsHT + totalPonctuelsHT).toLocaleString('fr-FR',{maximumFractionDigits:0}) + " EUR<span style='font-size:12px;font-weight:600;color:#86868B'> HT</span></div>";
        liste.appendChild(carteTotalC);

      }).catch(function(e){
        liste.innerHTML = "<div style='text-align:center;color:var(--erreur);padding:30px;font-size:14px'>Erreur: " + e.message + "</div>";
      });
    }


    afficherContenu("");
  }).catch(function(e){ alert("Erreur: "+e.message); });
}


function ouvrirDetailMois(nomMois, devisListe, tousDevis) {
  var ancien = document.getElementById("panneau-mois");
  if (ancien) ancien.remove();
  var pn = document.createElement("div");
  pn.id = "panneau-mois";
  pn.style.cssText = "position:fixed;inset:0;z-index:9999999;background:var(--gris3);display:flex;flex-direction:column;font-family:-apple-system,sans-serif";
  var hdr = document.createElement("div");
  hdr.style.cssText = "background:linear-gradient(135deg,var(--or-2),var(--or));color:var(--blanc);padding:12px 16px;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;padding-top:calc(env(safe-area-inset-top,44px) + 6px)";
  hdr.innerHTML = "<span style='font-size:17px;font-weight:700'>" + nomMois + "</span>";
  var btnF2 = document.createElement("button");
  btnF2.style.cssText = "background:rgba(255,255,255,.25);border:none;color:var(--blanc);padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnF2.textContent = "Retour";
  btnF2.onclick = function() { pn.remove(); };
  hdr.appendChild(btnF2);
  var body = document.createElement("div");
  body.style.cssText = "flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px";
  // Total du mois
  var totalM = devisListe.reduce(function(s,d){return s+(d.totalTTC||0);},0);
  var carteM = document.createElement("div");
  carteM.style.cssText = "background:linear-gradient(135deg,var(--or-2),var(--or));border-radius:14px;padding:16px;margin-bottom:14px;color:var(--blanc)";
  carteM.innerHTML = "<div style='font-size:11px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;opacity:.8;margin-bottom:4px'>Total " + nomMois + "</div><div style='font-size:30px;font-weight:200'>" + totalM.toLocaleString("fr-FR",{minimumFractionDigits:2}) + " EUR</div><div style='font-size:12px;opacity:.7;margin-top:4px'>" + devisListe.length + " devis</div>";
  body.appendChild(carteM);
  afficherListeDevis(devisListe, body);
  pn.appendChild(hdr); pn.appendChild(body);
  document.body.appendChild(pn);
}

function afficherListeDevis(devisListe, container) {
  devisListe.forEach(function(d) {
    var item = document.createElement("div");
    item.style.cssText = "background:var(--blanc);border-radius:12px;padding:12px 14px;margin-bottom:8px;display:flex;flex-direction:column;gap:10px;box-shadow:0 1px 3px rgba(0,0,0,.07)";
    var inf = document.createElement("div"); inf.style.cssText = "flex:1;min-width:0";
    inf.innerHTML = "<div style='font-size:13px;font-weight:600;color:#1C1C1E;overflow-wrap:break-word;word-break:normal;line-height:1.3'>" + echapper(d.client||"") + "</div><div style='font-size:11px;color:var(--txt-3);margin-top:2px'>N" + echapper(d.num||"") + " \u00B7 " + echapper(d.date||"") + (d.auteur?" \u00B7 "+echapper(d.auteur):"") + "</div>";
    var mo = document.createElement("div"); mo.style.cssText = "text-align:right;flex-shrink:0";
    mo.innerHTML = "<div style='font-size:14px;font-weight:600;color:var(--or-2)'>" + (d.totalTTC||0).toFixed(2) + " EUR</div><div style='font-size:10px;color:var(--txt-3)'>TTC</div>";
    // Bouton Voir
    var bC = document.createElement("button");
    bC.style.cssText = "background:rgba(100,181,246,.15);border:none;color:var(--bleu);padding:4px 9px;border-radius:14px;font-size:11px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;flex-shrink:0;white-space:nowrap";
    bC.textContent = "Voir";
    (function(dv){ bC.onclick=function(e){ e.stopPropagation(); voirDevisPDF(dv); }; })(d);
    // Bouton Dupliquer
    var bD = document.createElement("button");
    bD.style.cssText = "background:rgba(76,217,100,.15);border:none;color:var(--succes);padding:4px 9px;border-radius:14px;font-size:11px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;flex-shrink:0;white-space:nowrap";
    bD.textContent = "Dupliquer";
    (function(dv){ bD.onclick=function(e){ e.stopPropagation(); var p=document.getElementById("panneau-stats"); if(p) p.remove(); var p2=document.getElementById("panneau-mois"); if(p2) p2.remove(); dupliquerDevis(dv); }; })(d);
    // Bouton Tresorerie
    var alloue = d.allocatedTo || "";
    var bT = document.createElement("button");
    bT.id = "bt-" + (d._id||"");
    bT.style.cssText = "border:none;padding:4px 9px;border-radius:14px;font-size:11px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;flex-shrink:0;white-space:nowrap;background:" + (alloue?"rgba(52,199,89,.2)":"rgba(232,101,10,.2)") + ";color:" + (alloue?"var(--succes)":"var(--or-2)");
    bT.textContent = alloue ? alloue.substring(0,4)+"." : "+ Tres.";
    (function(dv){ bT.onclick=function(e){ e.stopPropagation(); ajouterDevisATresorerie(dv); }; })(d);
    // Bouton Supprimer
    var bX = document.createElement("button");
    bX.style.cssText = "background:rgba(255,59,48,.1);border:none;color:var(--erreur);width:30px;height:30px;border-radius:15px;font-size:18px;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center";
    bX.textContent = "\u00D7";
    (function(id,nm){ bX.onclick=function(e){ e.stopPropagation(); if(!confirm("Supprimer le devis de "+nm+" ?"))return; db.collection("devis").doc(id).delete().then(function(){ item.remove(); afficherToast("Devis supprime"); }).catch(function(err){ afficherToast("Erreur: "+err.message); }); }; })(d._id, d.client||"ce client");
    var ligne1 = document.createElement("div"); ligne1.style.cssText = "display:flex;align-items:flex-start;justify-content:space-between;gap:10px";
    ligne1.appendChild(inf); ligne1.appendChild(mo);
    var ligne2 = document.createElement("div"); ligne2.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
    ligne2.appendChild(bC); ligne2.appendChild(bD); ligne2.appendChild(bT); ligne2.appendChild(bX);
    item.appendChild(ligne1); item.appendChild(ligne2);
    container.appendChild(item);
  });
}


function voirHistoriqueClient(nomClient) {
  db.collection("devis").where("client","==",nomClient).orderBy("timestamp","desc").get().then(function(snap) {
    var devis = [];
    snap.forEach(function(doc) { devis.push(Object.assign({_id:doc.id}, doc.data())); });

    var msg = "Historique de " + nomClient + " :\n\n";
    if (devis.length === 0) {
      msg += "Aucun devis";
    } else {
      devis.forEach(function(d) {
        msg += "N" + d.num + " \u00B7 " + d.date + " \u00B7 " + (d.totalTTC||0).toFixed(2) + " EUR TTC\n";
      });
    }
    alert(msg);
  }).catch(function(e) {
    alert("Erreur : " + e.message);
  });
}

// === ETAT ===
var TARIF_HORAIRE = parseInt(localStorage.getItem("ecoservizi_tarif")||"72");
var TAUX_TVA = (parseFloat(localStorage.getItem("ecoservizi_tva")||"20"))/100;
var etat = {
  prests: [],
  interv: 0,
  heures: "",
  fournitures: "",
  autre: false,
  autreTexte: "",
  photos: []
};
var lignes = [];
var compteurLigne = 0;
var champActif = null;
var valeurs = {};

// === HORLOGE ===
function majHorloge() {
  var d = new Date();
  var h = ("0" + d.getHours()).slice(-2);
  var m = ("0" + d.getMinutes()).slice(-2);
  var elH = document.getElementById("horloge"); if (elH) elH.textContent = h + ":" + m;
}
majHorloge();
setInterval(majHorloge, 60000);

// === UTILITAIRES ===
function euros(n) {
  if (!isFinite(n) || isNaN(n)) n = 0;
  return n.toLocaleString("fr-FR", {minimumFractionDigits: 2, maximumFractionDigits: 2}) + " EUR";
}

function echapper(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function lireChamp(id) {
  var e = document.getElementById(id);
  return e ? e.value : "";
}

function ecrire(id, v) {
  var e = document.getElementById(id);
  if (e) e.textContent = v;
}

function trouverEl(id) {
  return document.getElementById(id);
}

// === NAVIGATION ===
function allerVers(ecran) {
  if(ecran==="calc"){ var _t=trouverEl("total-ttc"); if(_t&&_t.textContent!=="0,00 EUR") afficherBandeauRAZ(); }
  var ec = ["calc", "devis"];
  for (var i = 0; i < ec.length; i++) {
    var s = trouverEl("ec-" + ec[i]);
    var o = trouverEl("ong-" + ec[i]);
    if (s) s.classList.toggle("actif", ec[i] === ecran);
    if (o) o.classList.toggle("actif", ec[i] === ecran);
  }
  var _tp=trouverEl("titre-page"); if(_tp) _tp.textContent = ecran === "calc" ? "Calculateur" : "Devis";
  if (ecran === "devis") {
    syncTotaux2();
    // Numero sauve au moment de la visualisation
  }
  fermerPave();
  // Retour en haut de page
  var contenu = trouverEl("contenu");
  if (contenu) contenu.scrollTop = 0;
}

// === PRESTATIONS ===
var nomPrests = {
  "haie": "Taille de haie",
  "tonte": "Tonte",
  "elagage": "Elagage",
  "abattage": "Abattage",
  "evac": "Evacuation / Compostage"
};

function togglePrest(p) {
  var idx = etat.prests.indexOf(p);
  if (idx >= 0) {
    etat.prests.splice(idx, 1);
  } else {
    etat.prests.push(p);
  }
  var liste = ["haie", "tonte", "elagage", "abattage", "evac"];
  for (var i = 0; i < liste.length; i++) {
    var b = trouverEl("bp-" + liste[i]);
    if (b) b.classList.toggle("actif", etat.prests.indexOf(liste[i]) >= 0);
  }
  calculer();
}

function toggleAutre(cle) {
  if (cle === "main") {
    etat.autre = !etat.autre;
    var b = trouverEl("bp-autre");
    var z = trouverEl("zone-autre-main");
    if (b) b.classList.toggle("actif", etat.autre);
    if (z) {
      z.classList.toggle("visible", etat.autre);
      if (etat.autre) {
        var inp = trouverEl("txt-autre-main");
        if (inp) inp.focus();
      }
    }
  } else {
    var lg = lignes.find(function(l) { return l.id === cle; });
    if (!lg) return;
    lg.autre = !lg.autre;
    var b2 = trouverEl("lbp-autre-" + cle);
    var z2 = trouverEl("lzone-autre-" + cle);
    if (b2) b2.classList.toggle("actif", lg.autre);
    if (z2) {
      z2.classList.toggle("visible", lg.autre);
      if (lg.autre) {
        var inp2 = trouverEl("ltxt-autre-" + cle);
        if (inp2) inp2.focus();
      }
    }
  }
  calculer();
}

// === INTERVENANTS ===
function setInterv(n) {
  etat.interv = n;
  for (var i = 1; i <= 4; i++) {
    var b = trouverEl("bi-" + i);
    if (b) b.classList.toggle("actif", i === n);
  }
  calculer();
}

function setIntervLigne(cle, n) {
  var lg = lignes.find(function(l) { return l.id === cle; });
  if (!lg) return;
  lg.interv = n;
  for (var i = 1; i <= 4; i++) {
    var b = trouverEl("lbi-" + cle + "-" + i);
    if (b) b.classList.toggle("actif", i === n);
  }
  calculer();
}

// === PAVE NUMERIQUE ===
function ouvrirPave(champId, cardId, curId) {
  fermerPave();
  champActif = champId;
  if (!valeurs[champId]) valeurs[champId] = "";
  var pave = trouverEl("pave");
  if (pave) pave.classList.add("visible");
  var card = trouverEl(cardId);
  if (card) card.classList.add("actif");
  var cur = trouverEl(curId);
  if (cur) cur.style.display = "inline-block";
  // Donner assez d'espace en bas pour scroller le champ au-dessus du pave
  var contenu = trouverEl("contenu");
  setTimeout(function() {
    var paveH = pave ? pave.offsetHeight : 280;
    if (contenu) contenu.style.paddingBottom = (paveH + 40) + "px";
    var ca = trouverEl(cardId);
    if (ca && contenu) {
      // Position du champ relative au conteneur scrollable
      var champTop = ca.offsetTop;
      var champH = ca.offsetHeight;
      var visibleH = contenu.clientHeight - paveH;
      // Scroller pour que le champ soit juste au-dessus du pave
      var cible = champTop - visibleH + champH + 20;
      contenu.scrollTo({ top: cible > 0 ? cible : 0, behavior: "smooth" });
    }
  }, 100);
}

function fermerPave() {
  champActif = null;
  var pave = trouverEl("pave");
  if (pave) pave.classList.remove("visible");
  var contenu = trouverEl("contenu");
  if (contenu) contenu.style.paddingBottom = "120px";
  var champs = document.querySelectorAll(".champ-tap");
  for (var i = 0; i < champs.length; i++) champs[i].classList.remove("actif");
  var curseurs = document.querySelectorAll(".curseur");
  for (var i = 0; i < curseurs.length; i++) curseurs[i].style.display = "none";
}

function appuyerTouche(k) {
  if (!champActif) return;
  var v = valeurs[champActif] || "";
  if (k === "X") {
    v = v.slice(0, -1);
  } else if (k === "." && v.indexOf(".") >= 0) {
    return;
  } else {
    var parties = v.split(".");
    if (parties[0].length >= 5 && k !== ".") return;
    v = v + k;
  }
  valeurs[champActif] = v;
  mettreAJourAffichage(champActif, v);
  calculer();
}

function mettreAJourAffichage(champId, v) {
  if (champId === "h") {
    etat.heures = v;
    var el = trouverEl("cv-h");
    if (el) { el.textContent = v || "0"; el.classList.toggle("vide", !v); }
    var w = etat.interv < 1 ? 1 : etat.interv;
    ecrire("cr-h", euros((parseFloat(v) || 0) * 72 * w));
  } else if (champId === "s") {
    etat.fournitures = v;
    var el2 = trouverEl("cv-s");
    if (el2) { el2.textContent = v || "0"; el2.classList.toggle("vide", !v); }
  } else {
    // champId = "lh-ID" ou "ls-ID"
    var parties = champId.split("-");
    if (parties.length === 2) {
      var type = parties[0];
      var cle = parties[1];
      var lg = lignes.find(function(l) { return l.id === cle; });
      if (lg) {
        if (type === "lh") {
          lg.heures = v;
          var elh = trouverEl("lcv-h-" + cle);
          if (elh) { elh.textContent = v || "0"; elh.classList.toggle("vide", !v); }
          var w2 = lg.interv < 1 ? 1 : lg.interv;
          ecrire("lcr-h-" + cle, euros((parseFloat(v) || 0) * 72 * w2));
        } else if (type === "ls") {
          lg.fournitures = v;
          var els = trouverEl("lcv-s-" + cle);
          if (els) { els.textContent = v || "0"; els.classList.toggle("vide", !v); }
        }
      }
    }
  }
}

// === PHOTOS ===
function ajouterPhotos(cle, input) {
  var arr = cle === "main" ? etat.photos : (lignes.find(function(l) { return l.id === cle; }) || {photos: []}).photos;
  var fichiers = Array.from(input.files || []);
  var dispo = 4 - arr.length;
  fichiers.slice(0, dispo).forEach(function(f) {
    var r = new FileReader();
    r.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        var canvas = document.createElement("canvas");
        var MAX = 800;
        var w = img.width, h = img.height;
        if (w > MAX || h > MAX) {
          if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
          else { w = Math.round(w * MAX / h); h = MAX; }
        }
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        arr.push(canvas.toDataURL("image/jpeg", 0.6));
        afficherPhotos(cle);
      };
      img.src = e.target.result;
    };
    r.readAsDataURL(f);
  });
  input.value = "";
}

function supprimerPhoto(cle, i) {
  var arr = cle === "main" ? etat.photos : (lignes.find(function(l) { return l.id === cle; }) || {photos: []}).photos;
  arr.splice(i, 1);
  afficherPhotos(cle);
}

function afficherPhotos(cle) {
  var grilleId = cle === "main" ? "photos-main" : "photos-lg-" + cle;
  var inputId = cle === "main" ? "input-photo-main" : "input-photo-lg-" + cle;
  var arr = cle === "main" ? etat.photos : (lignes.find(function(l) { return l.id === cle; }) || {photos: []}).photos;
  var grille = trouverEl(grilleId);
  if (!grille) return;
  grille.innerHTML = "";
  for (var i = 0; i < arr.length; i++) {
    var wrap = document.createElement("div");
    wrap.className = "photo-wrap";
    var img = document.createElement("img");
    img.className = "photo-img";
    img.src = arr[i];
    var btn = document.createElement("button");
    btn.className = "photo-suppr";
    btn.textContent = "X";
    (function(idx, k) {
      btn.onclick = function() { supprimerPhoto(k, idx); };
    })(i, cle);
    wrap.appendChild(img);
    wrap.appendChild(btn);
    grille.appendChild(wrap);
  }
  if (arr.length < 4) {
    var ajout = document.createElement("button");
    ajout.className = "btn-ajout-photo";
    ajout.innerHTML = "&#x1F4F7;<br/>Ajouter";
    (function(k) {
      ajout.onclick = function() {
        var inp = trouverEl("input-photo-" + (k === "main" ? "main" : "lg-" + k));
        if (inp) inp.click();
      };
    })(cle);
    grille.appendChild(ajout);
  }
}

// === LIGNES SUPPLEMENTAIRES ===
function ajouterLigne() {
  fermerPave();
  compteurLigne++;
  var cle = "lg" + compteurLigne;
  lignes.push({
    id: cle,
    prests: [],
    interv: 0,
    heures: "",
    fournitures: "",
    autre: false,
    autreTexte: "",
    designation: "",
    photos: []
  });
  valeurs["lh-" + cle] = "";
  valeurs["ls-" + cle] = "";
  afficherLignes();
  setTimeout(function() {
    var e = trouverEl("bloc-" + cle);
    if (e) e.scrollIntoView({behavior: "smooth", block: "start"});
  }, 150);
}

function supprimerLigne(cle) {
  lignes = lignes.filter(function(l) { return l.id !== cle; });
  afficherLignes();
  calculer();
}

function afficherLignes() {
  var liste = trouverEl("liste-desig");
  if (!liste) return;
  liste.innerHTML = "";

  for (var idx = 0; idx < lignes.length; idx++) {
    var lg = lignes[idx];
    var num = idx + 2;
    var cle = lg.id;

    var bloc = document.createElement("div");
    bloc.className = "bloc-desig";
    bloc.id = "bloc-" + cle;

    // Tete
    var tete = document.createElement("div");
    tete.className = "bloc-desig-tete";
    tete.innerHTML = "<span class=\"bloc-desig-titre\">Prestation " + num + "</span>";
    var btnSuppr = document.createElement("button");
    btnSuppr.style.cssText = "background:none;border:none;color:var(--erreur);font-size:20px;cursor:pointer;line-height:1;font-family:-apple-system,sans-serif;padding:0 2px";
    btnSuppr.textContent = "X";
    (function(k) { btnSuppr.onclick = function() { supprimerLigne(k); }; })(cle);
    tete.appendChild(btnSuppr);
    bloc.appendChild(tete);

    // Corps
    var corps = document.createElement("div");
    corps.className = "bloc-desig-corps";

    // -- Prests
    var t1 = document.createElement("div");
    t1.className = "titre-bloc";
    t1.textContent = "Type de prestation";
    corps.appendChild(t1);

    var grillePrest = document.createElement("div");
    grillePrest.className = "grille2";

    var plist = ["haie", "tonte", "elagage", "abattage"];
    var pico = ["&#x2702;", "&#x1F33F;", "&#x1F333;", "&#x1FA93;"];
    var pnom = ["Taille de haie", "Tonte", "Elagage", "Abattage"];
    for (var pi = 0; pi < plist.length; pi++) {
      var btnP = document.createElement("button");
      btnP.className = "btn-prest" + (lg.prests.indexOf(plist[pi]) >= 0 ? " actif" : "");
      btnP.id = "lbp-" + plist[pi] + "-" + cle;
      btnP.innerHTML = pico[pi] + " " + pnom[pi];
      (function(k, p) { btnP.onclick = function() { togglePrestLigne(k, p); }; })(cle, plist[pi]);
      grillePrest.appendChild(btnP);
    }
    var btnAutre = document.createElement("button");
    btnAutre.className = "btn-prest plein" + (lg.autre ? " actif" : "");
    btnAutre.id = "lbp-autre-" + cle;
    btnAutre.innerHTML = "&#x270F; Autre - saisie libre";
    (function(k) { btnAutre.onclick = function() { toggleAutre(k); }; })(cle);
    grillePrest.appendChild(btnAutre);
    corps.appendChild(grillePrest);

    var zoneAutre = document.createElement("div");
    zoneAutre.className = "zone-autre" + (lg.autre ? " visible" : "");
    zoneAutre.id = "lzone-autre-" + cle;
    var inputAutre = document.createElement("input");
    inputAutre.className = "input-texte";
    inputAutre.id = "ltxt-autre-" + cle;
    inputAutre.type = "text";
    inputAutre.placeholder = "Decris la prestation...";
    inputAutre.value = lg.autreTexte || "";
    (function(k) { inputAutre.oninput = function() {
      var lg2 = lignes.find(function(l) { return l.id === k; });
      if (lg2) { lg2.autreTexte = this.value; calculer(); }
    }; })(cle);
    zoneAutre.appendChild(inputAutre);
    corps.appendChild(zoneAutre);

    // -- Intervenants
    var t2 = document.createElement("div");
    t2.className = "titre-bloc";
    t2.textContent = "Intervenants";
    corps.appendChild(t2);

    var grilleInterv = document.createElement("div");
    grilleInterv.className = "grille4";
    for (var ni = 1; ni <= 4; ni++) {
      var btnI = document.createElement("button");
      btnI.className = "btn-interv" + (lg.interv === ni ? " actif" : "");
      btnI.id = "lbi-" + cle + "-" + ni;
      btnI.textContent = ni;
      (function(k, n) { btnI.onclick = function() { setIntervLigne(k, n); }; })(cle, ni);
      grilleInterv.appendChild(btnI);
    }
    corps.appendChild(grilleInterv);

    // -- Heures
    var t3 = document.createElement("div");
    t3.className = "titre-bloc";
    t3.textContent = "Heures de travail";
    corps.appendChild(t3);

    var champH = document.createElement("div");
    champH.className = "champ-tap";
    champH.id = "lct-h-" + cle;
    var hv = valeurs["lh-" + cle] || "";
    var w = lg.interv < 1 ? 1 : lg.interv;
    champH.innerHTML = "<div class=\"champ-lbl\">Nombre d heures</div>" +
      "<div class=\"champ-ligne\">" +
      "<span class=\"champ-val" + (hv ? "" : " vide") + "\" id=\"lcv-h-" + cle + "\">" + (hv || "0") + "</span>" +
      "<span class=\"champ-unite\">h x 72 EUR =</span>" +
      "<span class=\"champ-res\" id=\"lcr-h-" + cle + "\">" + euros((parseFloat(hv) || 0) * 72 * w) + "</span>" +
      "<span class=\"curseur\" id=\"lcur-h-" + cle + "\"></span>" +
      "</div>";
    (function(k) { champH.onclick = function() { ouvrirPave("lh-" + k, "lct-h-" + k, "lcur-h-" + k); }; })(cle);
    corps.appendChild(champH);

    // -- Fournitures
    var t4 = document.createElement("div");
    t4.className = "titre-bloc";
    t4.textContent = "Achats et fournitures";
    corps.appendChild(t4);

    var champS = document.createElement("div");
    champS.className = "champ-tap";
    champS.id = "lct-s-" + cle;
    var sv = valeurs["ls-" + cle] || "";
    champS.innerHTML = "<div class=\"champ-lbl\">Montant</div>" +
      "<div class=\"champ-ligne\">" +
      "<span class=\"champ-val" + (sv ? "" : " vide") + "\" id=\"lcv-s-" + cle + "\">" + (sv || "0") + "</span>" +
      "<span class=\"champ-unite\">EUR</span>" +
      "<span class=\"curseur\" id=\"lcur-s-" + cle + "\"></span>" +
      "</div>";
    (function(k) { champS.onclick = function() { ouvrirPave("ls-" + k, "lct-s-" + k, "lcur-s-" + k); }; })(cle);
    corps.appendChild(champS);

    // -- Designation
    var t5 = document.createElement("div");
    t5.className = "titre-bloc";
    t5.textContent = "Designation libre (optionnel)";
    corps.appendChild(t5);

    var inputDesig = document.createElement("input");
    inputDesig.className = "input-texte";
    inputDesig.id = "ldesig-" + cle;
    inputDesig.type = "text";
    inputDesig.placeholder = "Precision...";
    inputDesig.value = lg.designation || "";
    inputDesig.style.marginBottom = "8px";
    (function(k) { inputDesig.oninput = function() {
      var lg2 = lignes.find(function(l) { return l.id === k; });
      if (lg2) { lg2.designation = this.value; calculer(); }
    }; })(cle);
    corps.appendChild(inputDesig);

    // -- Photos
    var t6 = document.createElement("div");
    t6.className = "titre-bloc";
    t6.textContent = "Photos (optionnel)";
    corps.appendChild(t6);

    var grillePhotos = document.createElement("div");
    grillePhotos.className = "grille-photos";
    grillePhotos.id = "photos-lg-" + cle;
    corps.appendChild(grillePhotos);

    var inputPhoto = document.createElement("input");
    inputPhoto.type = "file";
    inputPhoto.id = "input-photo-lg-" + cle;
    inputPhoto.accept = "image/*";
    inputPhoto.multiple = true;
    inputPhoto.style.display = "none";
    (function(k) { inputPhoto.onchange = function() { ajouterPhotos(k, this); }; })(cle);
    corps.appendChild(inputPhoto);

    // -- Sous-total
    var stot = document.createElement("div");
    stot.className = "sous-total";
    stot.innerHTML = "<span style=\"font-size:12px;color:var(--txt-3)\">Sous-total HT</span><span style=\"font-size:15px;font-weight:700;color:var(--or)\" id=\"lstot-" + cle + "\">" + euros(0) + "</span>";
    corps.appendChild(stot);

    bloc.appendChild(corps);
    liste.appendChild(bloc);
    afficherPhotos(cle);
  }
  calculer();
}

function togglePrestLigne(cle, p) {
  var lg = lignes.find(function(l) { return l.id === cle; });
  if (!lg) return;
  var idx = lg.prests.indexOf(p);
  if (idx >= 0) {
    lg.prests.splice(idx, 1);
  } else {
    lg.prests.push(p);
  }
  var plist = ["haie", "tonte", "elagage", "abattage"];
  for (var i = 0; i < plist.length; i++) {
    var b = trouverEl("lbp-" + plist[i] + "-" + cle);
    if (b) b.classList.toggle("actif", lg.prests.indexOf(plist[i]) >= 0);
  }
  calculer();
}

// === CALCUL ===
function htLigne(h, w, s) {
  return (parseFloat(h) || 0) * 72 * (w < 1 ? 1 : w) + (parseFloat(s) || 0);
}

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
  var tva = totalHT * 0.2;
  var ttc = totalHT + tva;

  ecrire("total-ht", euros(totalHT));
  ecrire("total-tva", euros(tva));
  ecrire("total-ttc", euros(ttc));
  return {ht: totalHT, tva: tva, ttc: ttc};
}

function syncTotaux2() {
  var t = calculer();
  ecrire("total-ht2", euros(t.ht));
  ecrire("total-tva2", euros(t.tva));
  ecrire("total-ttc2", euros(t.ttc));
}

function reinitialiser() {
  etat = {prests: [], interv: 0, heures: "", fournitures: "", autre: false, autreTexte: "", photos: []};
  lignes = [];
  compteurLigne = 0;
  valeurs = {};
  // Recharger le prochain numero depuis Firebase
  var dNum2 = trouverEl("d-num");
  if (dNum2) {
    var n2 = new Date();
    var yyyy3 = String(n2.getFullYear());
    // Numero = annee + (nombre total de devis + 1)
    db.collection("devis").get().then(function(snap2) {
      var total2 = snap2.size || 0;
      var nextStr = String(total2 + 1).padStart(3,"0");
      if (dNum2) dNum2.value = yyyy3 + "-" + nextStr;
      var cptBan = trouverEl("cpt-devis-banniere");
      if (cptBan) cptBan.textContent = total2 + " devis";
    }).catch(function() {
      if (dNum2) dNum2.value = yyyy3 + "-001";
    });
  }
  var plist = ["haie", "tonte", "elagage", "abattage", "evac"];
  for (var i = 0; i < plist.length; i++) {
    var b = trouverEl("bp-" + plist[i]);
    if (b) b.classList.remove("actif");
  }
  var bAutre = trouverEl("bp-autre");
  var zAutre = trouverEl("zone-autre-main");
  var tAutreInp = trouverEl("txt-autre-main");
  var mainDesig = trouverEl("main-designation");
  if (bAutre) bAutre.classList.remove("actif");
  if (zAutre) zAutre.classList.remove("visible");
  if (tAutreInp) tAutreInp.value = "";
  if (mainDesig) mainDesig.value = "";
  for (var i = 1; i <= 4; i++) {
    var b2 = trouverEl("bi-" + i);
    if (b2) b2.classList.remove("actif");
  }
  afficherLignes();
  afficherPhotos("main");
  fermerPave();
  calculer();
}

// === CONSTRUCTION LIGNES DEVIS ===
function construireRangees() {
  var rangees = [];
  var h = parseFloat(etat.heures) || 0;
  var w = etat.interv < 1 ? 1 : etat.interv;
  var s = parseFloat(etat.fournitures) || 0;
  var designation = lireChamp("main-designation");

  // Prestation principale : heures + fournitures = une seule ligne
  var totalPrincipal = h * 72 * w + s;
  if (totalPrincipal > 0) {
    var pn = etat.prests.map(function(p) { return nomPrests[p] || p; });
    if (etat.autre && etat.autreTexte) pn.push(etat.autreTexte);
    var lbl = pn.length > 0 ? pn.join(", ") : "Prestation";
    if (designation) lbl = lbl + " - " + designation;
    rangees.push({label: lbl, total: totalPrincipal});
  }

  // Lignes supplementaires : idem, tout regroupe
  for (var i = 0; i < lignes.length; i++) {
    var lg = lignes[i];
    var lh = parseFloat(lg.heures) || 0;
    var lw = lg.interv < 1 ? 1 : lg.interv;
    var ls = parseFloat(lg.fournitures) || 0;
    var totalLigne = lh * 72 * lw + ls;
    if (totalLigne > 0) {
      var lpn = lg.prests.map(function(p) { return nomPrests[p] || p; });
      if (lg.autre && lg.autreTexte) lpn.push(lg.autreTexte);
      var llbl = lpn.length > 0 ? lpn.join(", ") : ("Prestation " + (i + 2));
      if (lg.designation) llbl = llbl + " - " + lg.designation;
      rangees.push({label: llbl, total: totalLigne});
    }
  }
  return rangees;
}

// Logo entreprise embarque (utilise dans le PDF devis, live + archives)
var LOGO_DEVIS_IMG = '<img src="data:image/png;base64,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" alt="ECO SERVIZI" style="height:55px;object-fit:contain"/>';

// === PDF ===
function construireDevis() {
  var t = calculer();
  var rangees = construireRangees();
  var num = lireChamp("d-num") || "001";
  var date = lireChamp("d-date") || "";
  var nom = lireChamp("c-nom");
  var adresse = lireChamp("c-adresse");
  var email = lireChamp("c-email");
  var tel = lireChamp("c-tel");

  var lignesHTML = "";
  for (var i = 0; i < rangees.length; i++) {
    var bg = i % 2 === 0 ? "var(--blanc)" : "#F7F4F0";
    lignesHTML += "<tr style='background:" + bg + "'>";
    lignesHTML += "<td style='padding:8px 12px;font-size:12px'>" + echapper(rangees[i].label) + "</td>";
    lignesHTML += "<td style='padding:8px 12px;text-align:right;font-weight:600;font-size:12px;white-space:nowrap'>" + rangees[i].total.toFixed(2) + " EUR</td>";
    lignesHTML += "</tr>";
  }

  var photosHTML = "";
  var groupesPhotos = [];
  if (etat.photos.length > 0) {
    var _tp=etat.prests.map(function(p){return nomPrests[p]||p;}); if(etat.autre&&etat.autreTexte)_tp.push(etat.autreTexte); groupesPhotos.push({titre:_tp.join(", ")||"Prestation principale",arr:etat.photos});
  }
  for (var i = 0; i < lignes.length; i++) {
    var lg = lignes[i];
    if (lg.photos && lg.photos.length > 0) {
      var lpn2 = lg.prests.map(function(p) { return nomPrests[p] || p; });
      if (lg.autre && lg.autreTexte) lpn2.push(lg.autreTexte);
      groupesPhotos.push({titre: lpn2.join(", ") || ("Prestation " + (i + 2)), arr: lg.photos});
    }
  }
  if (groupesPhotos.length > 0) {
    photosHTML = "<div style='margin-top:20px;border-top:1px solid var(--bord);padding-top:12px'>";
    photosHTML += "<div style='font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#E8650A;margin-bottom:8px'>Photos</div>";
    for (var g = 0; g < groupesPhotos.length; g++) {
      photosHTML += "<div style='margin-bottom:10px'>";
      if (groupesPhotos[g].titre) photosHTML += "<div style='font-size:9px;color:#86868B;margin-bottom:4px'>" + echapper(groupesPhotos[g].titre) + "</div>";
      photosHTML += "<div style='display:flex;flex-wrap:wrap;gap:5px'>";
      for (var p = 0; p < groupesPhotos[g].arr.length; p++) {
        photosHTML += '<img src="' + groupesPhotos[g].arr[p] + '" style="width:150px;height:120px;object-fit:cover;border-radius:5px;border:1px solid rgba(0,0,0,.08)"/>';
      }
      photosHTML += "</div></div>";
    }
    photosHTML += "</div>";
  }

  var logoSVG = LOGO_DEVIS_IMG;

  var html = "<!DOCTYPE html><html><head><meta charset='UTF-8'>";
  html += "<title>Devis " + echapper(num) + "<\/title>";
  html += "<style>*{box-sizing:border-box;margin:0;padding:0}";
  html += "body{font-family:Arial,Helvetica,sans-serif;color:#1C1C1E;font-size:13px;padding:28px 30px}";
  html += "@page{size:A4;margin:10mm 10mm 0 10mm}@media print{body{padding:0}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}}";
  html += "<\/style><\/head><body>";



  html += "<div style='display:flex;justify-content:space-between;align-items:flex-start'>" + logoSVG;
  html += "<div style='text-align:right'><div style='font-size:24px;font-weight:700;color:#E8650A'>DEVIS</div>";
  html += "<div style='font-size:11px;color:#86868B;margin-top:2px'>N&deg; " + echapper(num) + "</div>";
  html += "<div style='font-size:11px;color:#86868B'>Date : " + echapper(date) + "</div></div></div>";
  html += "<div style='height:2px;background:linear-gradient(90deg,#F2842C,#E8650A);margin:12px 0'></div>";

  html += "<div style='display:flex;justify-content:space-between;gap:16px;margin-bottom:16px'>";
  html += "<div><div style='font-size:13px;font-weight:700;margin-bottom:3px'>ECO SERVIZI</div>";
  html += "<div style='font-size:10px;color:#6E6E73;line-height:1.8'>";
  html += "<div style='background:#F7F4F0;border-radius:8px;padding:12px 14px;min-width:185px'>";
  html += "<div style='font-size:9px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#86868B;margin-bottom:5px'>Client</div>";
  if (nom) html += "<div style='font-size:13px;font-weight:700;margin-bottom:2px'>" + echapper(nom) + "</div>";
  if (adresse) html += "<div style='font-size:11px;color:#6E6E73'>" + echapper(adresse) + "</div>";
  if (email) html += "<div style='font-size:11px;color:#6E6E73'>" + echapper(email) + "</div>";
  if (tel) html += "<div style='font-size:11px;color:#6E6E73'>" + echapper(tel) + "</div>";
  html += "</div></div>";



  html += "<table style='width:100%;border-collapse:collapse;margin-bottom:16px'>";
  html += "<thead><tr style='background:#F2842C'><th style='padding:8px 12px;text-align:left;color:#FFFFFF;font-size:11px;font-weight:600'>Designation</th><th style='padding:8px 12px;text-align:right;color:#FFFFFF;font-size:11px;font-weight:600'>Montant HT</th></tr></thead>";
  html += "<tbody>" + lignesHTML + "</tbody></table>";

  html += "<div style='display:flex;justify-content:flex-end;margin-bottom:18px'>";
  html += "<div style='width:220px;border:1px solid rgba(0,0,0,.08);border-radius:8px;overflow:hidden'>";
  html += "<div style='display:flex;justify-content:space-between;padding:8px 14px;border-bottom:.5px solid rgba(0,0,0,.08);font-size:13px'><span style='color:#6E6E73'>Total HT</span><span style='font-weight:600'>" + t.ht.toFixed(2) + " EUR</span></div>";
  html += "<div style='display:flex;justify-content:space-between;padding:8px 14px;border-bottom:.5px solid rgba(0,0,0,.08);font-size:13px'><span style='color:#6E6E73'>TVA (20%)</span><span style='font-weight:600'>" + t.tva.toFixed(2) + " EUR</span></div>";
  html += "<div style='display:flex;justify-content:space-between;padding:10px 14px;background:#F2842C'><span style='color:#FFFFFF;font-weight:700;font-size:14px'>Total TTC</span><span style='color:#FFFFFF;font-weight:700;font-size:14px'>" + t.ttc.toFixed(2) + " EUR</span></div>";
  html += "</div></div>";

  html += photosHTML;

  html += "<div style='border-top:1px solid #ddd;padding-top:10px;margin-top:16px;text-align:center;font-size:8.5px;color:#86868B;line-height:1.8'>";
  html += "ECO SERVIZI &bull; ";
  html += "<br/>";
  html += "";
  html += "</div>";

  html += "<div style='border-top:1px solid rgba(0,0,0,.08);padding-top:8px;margin-top:8px'>";
  html += "<div style='font-size:8px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#aaa;margin-bottom:4px'>Conditions Generales</div>";
  html += "<div style='font-size:7.5px;color:#bbb;line-height:1.7;text-align:justify'>";
  html += "Le present devis est valable 30 jours. ";
  html += "Les travaux debuteront apres acceptation du devis. ";
  html += "Le reglement est exigible a reception de facture. ";
  html += "Toute prestation supplementaire fera l'objet d'une facturation complementaire. ";
  html += "Le client garantit lacces au chantier. ";
  html += "En cas dannulation, les fournitures commandees restent dues.";
  html += "</div></div>";
  html += "<\/body><\/html>";
  return html;
}

function envoyerDevisParMail() {
  var nom     = lireChamp("c-nom") || "";
  var email   = lireChamp("c-email") || "";
  var num     = lireChamp("d-num") || "001";
  var date    = lireChamp("d-date") || "";
  var t       = calculer();
  var ht      = t.ht.toFixed(2).replace(".", ",");
  var tva     = (t.ttc - t.ht).toFixed(2).replace(".", ",");
  var ttc     = t.ttc.toFixed(2).replace(".", ",");
  var auteur  = utilisateurActuel ? utilisateurActuel.nom : "ECO SERVIZI";
  var prenom  = nom ? nom.split(" ")[0] : "Madame, Monsieur";

  // Detail des prestations
  var lignes2 = [];
  var rangees = construireRangees();
  for (var i = 0; i < rangees.length; i++) {
    var rg = rangees[i];
    if (rg.label) lignes2.push("  * " + rg.label + " : " + rg.total.toFixed(2).replace(".", ",") + " EUR HT");
  }

  var nl = "%0D%0A";
  var sujet = encodeURIComponent("Devis N" + num + " - ECO SERVIZI - " + nom);

  // Corps construit ligne par ligne et encod\u00E9 manuellement
  var corps = encodeURIComponent("Bonjour " + prenom + ",") + nl + nl
    + encodeURIComponent("Veuillez trouver en piece jointe votre devis N" + num + " du " + date + ".") + nl + nl
    + encodeURIComponent("__________ RECAPITULATIF __________") + nl;

  for (var j = 0; j < lignes2.length; j++) {
    corps += nl + encodeURIComponent(lignes2[j]);
  }

  corps += nl + nl
    + encodeURIComponent("Total HT  : " + ht + " EUR") + nl
    + encodeURIComponent("TVA 20 %  : " + tva + " EUR") + nl
    + encodeURIComponent("Total TTC : " + ttc + " EUR") + nl + nl
    + encodeURIComponent("____________________________________") + nl + nl
    + encodeURIComponent("Pour valider ce devis, merci de nous retourner ce mail avec votre accord ecrit.") + nl + nl
    + encodeURIComponent("Nous restons disponibles pour toute question ou modification.") + nl + nl
    + encodeURIComponent("Cordialement,") + nl
    + encodeURIComponent(auteur) + nl
    + encodeURIComponent("ECO SERVIZI") + nl
    + encodeURIComponent("Tel : 06 88 12 02 83") + nl
    + encodeURIComponent("contact.ecoservizi@gmail.com");

  // 1. Generer et telecharger le PDF
  var nomFichier = "Devis-" + num + "-" + nom.replace(/\\s+/g,"-") + ".pdf";
  var iframe = document.getElementById("iframe-devis");
  if (iframe && iframe.contentWindow) {
    try { iframe.contentWindow.document.title = nomFichier.replace(".pdf",""); } catch(e){}
    iframe.contentWindow.print();
  }
  // 2. Popup d'instruction claire avec bouton pour ouvrir le mail quand pret
  var lienMail = "mailto:" + encodeURIComponent(email) +
      "?cc=" + encodeURIComponent("contact.ecoservizi@gmail.com") +
      "&subject=" + sujet +
      "&body=" + corps;
  afficherPopupEnvoiMail(lienMail, nomFichier);
}

// Popup claire pour guider l'envoi du devis par mail
function afficherPopupEnvoiMail(lienMail, nomFichier) {
  var ancien = document.getElementById("popup-envoi-mail");
  if (ancien) ancien.remove();
  var ov = document.createElement("div");
  ov.id = "popup-envoi-mail";
  ov.style.cssText = "position:fixed;inset:0;z-index:9999999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:24px;font-family:-apple-system,sans-serif";
  ov.innerHTML =
    "<div style=\'background:#FFFFFF;border-radius:22px;padding:24px;max-width:340px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.3)\'>" +
      "<div style=\'font-size:18px;font-weight:700;color:#1D1D1F;margin-bottom:6px\'>Envoyer le devis</div>" +
      "<div style=\'font-size:13px;color:#6E6E73;line-height:1.5;margin-bottom:18px\'>Suivez ces 2 etapes :</div>" +
      "<div style=\'display:flex;gap:12px;margin-bottom:14px\'>" +
        "<div style=\'width:26px;height:26px;border-radius:13px;background:#ECF5EF;color:#2F6B45;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;flex-shrink:0\'>1</div>" +
        "<div style=\'font-size:13px;color:#1D1D1F;line-height:1.45\'>Le PDF du devis vient de s\'ouvrir. Touchez <b>Partager</b> puis <b>Enregistrer dans Fichiers</b>.</div>" +
      "</div>" +
      "<div style=\'display:flex;gap:12px;margin-bottom:20px\'>" +
        "<div style=\'width:26px;height:26px;border-radius:13px;background:#ECF5EF;color:#2F6B45;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;flex-shrink:0\'>2</div>" +
        "<div style=\'font-size:13px;color:#1D1D1F;line-height:1.45\'>Ouvrez le mail (bouton ci-dessous), puis touchez le <b>trombone</b> et joignez le PDF enregistre.</div>" +
      "</div>" +
      "<a href=\'" + lienMail + "\' style=\'display:block;text-align:center;background:linear-gradient(135deg,#2F6B45,#3E8A5A);color:#fff;padding:14px;border-radius:14px;font-size:15px;font-weight:700;text-decoration:none;margin-bottom:8px\'>Ouvrir le mail</a>" +
      "<button onclick=\'document.getElementById(\"popup-envoi-mail\").remove()\' style=\'width:100%;background:none;border:none;color:#86868B;font-size:14px;padding:8px;cursor:pointer;font-family:-apple-system,sans-serif\'>Fermer</button>" +
    "</div>";
  document.body.appendChild(ov);
  ov.onclick = function(e){ if(e.target===ov) ov.remove(); };
}

function visualiserDevis() {
  syncTotaux2();
  // Sauver le numero COURANT et preparer le SUIVANT dans Firebase
  var numInput = trouverEl("d-num");
  var numDevis = numInput ? numInput.value : "001";
  if (numInput && numInput.value) {
    var parties = numInput.value.split("-");
    var numVal = parseInt(parties[parties.length - 1]) || 0;
    var anneeVal = parties[0] || "";
    var moisVal = parties[1] || "";
    // Stocker le numero COURANT - init() lira ce num et fera +1
    db.collection("config").doc("devis").set({
      num: numVal, annee: anneeVal, mois: moisVal
    }).catch(function(e) { console.log("Erreur save num:", e); });
  }
  // Sauver dans historique
  var nomClient = lireChamp("c-nom") || "Sans nom";
  sauverDevisDansHistorique(numDevis, nomClient, utilisateurActuel ? utilisateurActuel.nom : "");
  var html = construireDevis();
  var ancien = document.getElementById("overlay-devis");
  if (ancien) ancien.remove();

  var overlay = document.createElement("div");
  overlay.id = "overlay-devis";
  overlay.style.cssText = "position:fixed;inset:0;z-index:999999;background:#FFFFFF;display:flex;flex-direction:column";

  // Barre du haut avec Fermer + Imprimer
  var barre = document.createElement("div");
  barre.style.cssText = "background:#F2842C;color:#FFFFFF;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;padding-top:calc(env(safe-area-inset-top,44px) + 6px);gap:10px";

  var btnFermer = document.createElement("button");
  btnFermer.style.cssText = "background:rgba(255,255,255,.25);border:none;color:#FFFFFF;padding:7px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;white-space:nowrap";
  btnFermer.textContent = "Fermer";
  btnFermer.onclick = function() { overlay.remove(); };

  var titre = document.createElement("span");
  titre.style.cssText = "font-size:15px;font-weight:700;flex:1;text-align:center";
  titre.textContent = "Apercu du devis";

  var btnImprimer = document.createElement("button");
  btnImprimer.style.cssText = "background:#FFFFFF;border:none;color:#E8650A;padding:7px 14px;border-radius:20px;font-size:14px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif;white-space:nowrap";
  btnImprimer.textContent = "Sauvegarder PDF";
  btnImprimer.onclick = function() {
    var iframe = document.getElementById("iframe-devis");
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.print();
    }
  };

  var btnMail = document.createElement("button");
  btnMail.style.cssText = "background:rgba(255,255,255,.2);border:1.5px solid rgba(255,255,255,.6);color:#FFFFFF;padding:7px 14px;border-radius:20px;font-size:14px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif;white-space:nowrap";
  btnMail.innerHTML = "&#x2709;&#xFE0F; Envoyer";
  btnMail.onclick = function() { envoyerDevisParMail(); };

  barre.appendChild(btnFermer);
  barre.appendChild(titre);
  barre.appendChild(btnImprimer);
  barre.appendChild(btnMail);

  var iframe = document.createElement("iframe");
  iframe.id = "iframe-devis";
  iframe.style.cssText = "flex:1;border:none;width:100%";
  iframe.srcdoc = html;

  overlay.appendChild(barre);
  overlay.appendChild(iframe);
  document.body.appendChild(overlay);
}

function envoyerDevis() {
  syncTotaux2();
  var nom = lireChamp("c-nom");
  var email = lireChamp("c-email");
  var num = lireChamp("d-num") || "001";
  var corps = "Bonjour " + (nom || "") + ",\n\n";
  corps += "Veuillez trouver ci-joint votre devis.\n\n";
  corps += "Cordialement,\n"+SOCIETE_NOM+"\ncontact.ecoservizi@gmail.com";

  var sujet = "Devis "+SOCIETE_NOM+" N" + num;

  window.location.href = "mailto:" + encodeURIComponent(email) +
    "?cc=" + encodeURIComponent("contact.ecoservizi@gmail.com") +
    "&subject=" + encodeURIComponent(sujet) +
    "&body=" + encodeURIComponent(corps);
}

// === INIT ===
// === FIREBASE ===
var firebaseConfig = {
  apiKey: "AIzaSyBLPt84Nqv1NKygLIx5XNSecGESN0Y2oU0",
  authDomain: "creanature-c2ba0.firebaseapp.com",
  projectId: "creanature-c2ba0",
  storageBucket: "creanature-c2ba0.firebasestorage.app",
  messagingSenderId: "602609501333",
  appId: "1:602609501333:web:ffda7c8e38ad21d8b4c79c"
};
if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
var _fsBrut = firebase.firestore();
// ECO SERVIZI : toutes les collections prefixees 'eco_' -> donnees totalement separees de ECO SERVIZI
var db = {
  collection: function(nom) { return _fsBrut.collection('eco_' + nom); },
  enablePersistence: function(o) { return _fsBrut.enablePersistence(o); }
};

// === PERSISTANCE HORS-LIGNE ===
// Firestore garde les donnees en cache local (IndexedDB) : lecture hors-ligne,
// ecritures mises en file d'attente et synchronisees au retour du reseau.
try {
  db.enablePersistence({ synchronizeTabs: true }).catch(function(err) {
    // failed-precondition = plusieurs onglets ouverts ; unimplemented = navigateur non supporte
    if (err && err.code !== "failed-precondition" && err.code !== "unimplemented") {
      console.warn("Persistance hors-ligne indisponible:", err.code);
    }
  });
} catch (e) { /* ancienne version SDK */ }

// === GESTION HORS-LIGNE (indicateur + synchro) ===
var _etaitHorsLigne = false;
function majIndicateurReseau() {
  var badge = document.getElementById("offline-badge");
  if (!badge) return;
  var txt = document.getElementById("offline-txt");
  var dot = document.getElementById("offline-dot");
  if (!navigator.onLine) {
    // Hors ligne
    badge.style.display = "flex";
    badge.style.background = "rgba(239,68,68,.95)";
    if (txt) txt.textContent = "Hors ligne";
    if (dot) dot.style.background = "var(--blanc)";
    _etaitHorsLigne = true;
  } else {
    if (_etaitHorsLigne) {
      // Retour en ligne : afficher "Synchronise" brievement en vert
      badge.style.display = "flex";
      badge.style.background = "rgba(34,197,94,.95)";
      if (txt) txt.textContent = "Reconnecte - synchronisation";
      if (dot) dot.style.background = "var(--blanc)";
      setTimeout(function() {
        if (badge && navigator.onLine) badge.style.display = "none";
      }, 2500);
      _etaitHorsLigne = false;
    } else {
      badge.style.display = "none";
    }
  }
}
window.addEventListener("online", majIndicateurReseau);
window.addEventListener("offline", majIndicateurReseau);


// === SOCIETE (nom + logo personnalisables) ===
var SOCIETE_NOM = localStorage.getItem("eco_societe_nom") || "ECO SERVIZI";
var SOCIETE_LOGO = localStorage.getItem("eco_societe_logo") || "";

function chargerSociete() {
  if (!db) { appliquerSociete(); return; }
  db.collection("config").doc("societe").get().then(function(doc) {
    if (doc.exists) {
      var d = doc.data();
      if (d.nom) { SOCIETE_NOM = d.nom; localStorage.setItem("eco_societe_nom", d.nom); }
      if (d.logo) { SOCIETE_LOGO = d.logo; localStorage.setItem("eco_societe_logo", d.logo); }
    }
    appliquerSociete();
  }).catch(function(){ appliquerSociete(); });
}

function appliquerSociete() {
  // Logo dans la navbar
  try {
    var imgs = document.querySelectorAll('img[alt="ECO SERVIZI"]');
    for (var i = 0; i < imgs.length; i++) {
      if (SOCIETE_LOGO) imgs[i].src = SOCIETE_LOGO;
      imgs[i].alt = SOCIETE_NOM;
    }
  } catch(e){}
  // Nom dans l'accueil (acc-crea / acc-nature)
  try {
    var elCrea = document.querySelector(".acc-crea");
    var elNature = document.querySelector(".acc-nature");
    if (elCrea && elNature) {
      var parts = SOCIETE_NOM.split(" ");
      if (parts.length >= 2) {
        elCrea.textContent = parts[0];
        elNature.textContent = parts.slice(1).join(" ").toUpperCase();
      } else {
        elCrea.textContent = "";
        elNature.textContent = SOCIETE_NOM.toUpperCase();
      }
    }
    var epTitre = document.getElementById("ep-titre-soc");
    if (epTitre) epTitre.textContent = SOCIETE_NOM;
  } catch(e){}
}


// === SAUVEGARDE / EXPORT DE TOUTES LES DONNEES ===
function exporterToutesDonnees(modeEnvoi) {
  afficherToast("Preparation de la sauvegarde...");
  var collections = ["clients", "devis", "tresorerie", "memos", "planning", "bi_historique", "prev_historique", "config"];
  var backup = { _meta: { app: "ECO SERVIZI", date: new Date().toISOString(), version: 1 } };
  var promesses = collections.map(function(col) {
    return db.collection(col).get().then(function(snap) {
      var arr = [];
      snap.forEach(function(doc) { arr.push(Object.assign({ _id: doc.id }, doc.data())); });
      backup[col] = arr;
    }).catch(function() { backup[col] = []; });
  });
  Promise.all(promesses).then(function() {
    var json = JSON.stringify(backup, null, 2);
    var dateStr = new Date().toISOString().slice(0,10);
    var nomFichier = "sauvegarde_creanature_" + dateStr + ".json";
    if (modeEnvoi === "mail") {
      // Compter les elements pour le resume
      var resume = collections.map(function(col){ return "- " + col + " : " + (backup[col] ? backup[col].length : 0); }).join("\n");
      var sujet = encodeURIComponent("Sauvegarde ECO SERVIZI - " + dateStr);
      var corps = encodeURIComponent(
        "Sauvegarde des donnees ECO SERVIZI du " + dateStr + "\n\n" +
        "Resume :\n" + resume + "\n\n" +
        "Le fichier de sauvegarde complet a aussi ete telecharge sur l'appareil.\n" +
        "Pour le restaurer, gardez le fichier .json en lieu sur.\n"
      );
      // Telecharger ET ouvrir le mail
      telechargerFichier(json, nomFichier);
      window.location.href = "mailto:?subject=" + sujet + "&body=" + corps;
      afficherToast("Fichier telecharge + mail prepare");
    } else {
      telechargerFichier(json, nomFichier);
      afficherToast("Sauvegarde telechargee !");
    }
  }).catch(function() {
    afficherToast("Erreur lors de la sauvegarde");
  });
}

function telechargerFichier(contenu, nomFichier) {
  try {
    var blob = new Blob([contenu], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = nomFichier;
    document.body.appendChild(a);
    a.click();
    setTimeout(function() { document.body.removeChild(a); URL.revokeObjectURL(url); }, 200);
  } catch(e) {
    afficherToast("Telechargement impossible sur cet appareil");
  }
}

// === TVA / HT ===
// Regle : "Crea au 05/2026" = TVA 10%, tout le reste = TVA 20%
function tauxTVA(libelleOuClient) {
  var t = (libelleOuClient || "").toLowerCase();
  if (t.indexOf("crea") >= 0 && t.indexOf("05/2026") >= 0) return 0.10;
  if (t.indexOf("crea au 05") >= 0) return 0.10;
  return 0.20;
}
function montantHT(ttc, taux) {
  if (taux === undefined) taux = 0.20;
  return ttc / (1 + taux);
}

// === CLIENTS ===
var cacheClients = [];

function chargerClients() {
  return cacheClients;
}

function chargerClientsDepuisFirebase(callback) {
  db.collection("clients").orderBy("nom").get().then(function(snapshot) {
    cacheClients = [];
    snapshot.forEach(function(doc) {
      cacheClients.push(Object.assign({id: doc.id}, doc.data()));
    });
    if (callback) callback(cacheClients);
  }).catch(function(e) {
    console.log("Erreur chargement clients:", e);
    if (callback) callback([]);
  });
}

function sauverClients(clients) {
  cacheClients = clients;
}

function sauverClientActuel() {
  var nom = lireChamp("c-nom").trim();
  if (!nom) { alert("Saisis au moins le nom du client."); return; }
  var emailPrincipal = lireChamp("c-email");
  var email2Saisi = lireChamp("c-email2");
  var data = {
    nom: nom,
    adresse: lireChamp("c-adresse"),
    email: emailPrincipal,
    email2: email2Saisi || emailPrincipal,
    tel: lireChamp("c-tel"),
    date: new Date().toLocaleDateString("fr-FR")
  };
  // Chercher si existe deja par nom
  db.collection("clients").where("nom", "==", nom).get().then(function(snapshot) {
    if (!snapshot.empty) {
      // Mettre a jour
      snapshot.docs[0].ref.update(data).then(function() {
        chargerClientsDepuisFirebase(null);
        afficherToast("Client mis a jour !");
      });
    } else {
      // Creer
      db.collection("clients").add(data).then(function() {
        chargerClientsDepuisFirebase(null);
        afficherToast("Client enregistre !");
      });
    }
  }).catch(function(e) {
    afficherToast("Erreur : " + e.message);
  });
}

function afficherToast(msg) {
  var t = document.createElement("div");
  t.textContent = msg;
  t.style.cssText = "position:fixed;bottom:100px;left:50%;transform:translateX(-50%);background:var(--fond);color:var(--txt);padding:10px 20px;border-radius:20px;font-size:13px;font-weight:500;z-index:9999;font-family:-apple-system,sans-serif;white-space:nowrap";
  document.body.appendChild(t);
  setTimeout(function() { t.remove(); }, 2000);
}



// === AUTOCOMPLETION CLIENT sur le champ nom du devis ===
function initAutocompleteClient() {
  var champ = document.getElementById("c-nom");
  var boite = document.getElementById("c-nom-suggestions");
  if (!champ || !boite) return;
  // Precharger les clients si le cache est vide
  if ((!cacheClients || cacheClients.length === 0) && typeof chargerClientsDepuisFirebase === "function") {
    chargerClientsDepuisFirebase(function(){});
  }
  // Eviter d'attacher plusieurs fois
  if (champ._autocompleteInit) return;
  champ._autocompleteInit = true;

  champ.addEventListener("input", function() {
    var q = champ.value.trim().toLowerCase();
    if (!q || !cacheClients || cacheClients.length === 0) { boite.style.display = "none"; return; }
    var resultats = cacheClients.filter(function(cl) {
      return (cl.nom || "").toLowerCase().indexOf(q) >= 0;
    }).slice(0, 8);
    if (resultats.length === 0) { boite.style.display = "none"; return; }
    boite.innerHTML = "";
    resultats.forEach(function(cl) {
      var ligne = document.createElement("div");
      ligne.style.cssText = "padding:11px 14px;cursor:pointer;border-bottom:1px solid rgba(0,0,0,.05);display:flex;align-items:center;gap:10px";
      ligne.innerHTML = "<div style='width:30px;height:30px;border-radius:9px;background:var(--violet-doux);color:var(--violet);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;flex-shrink:0'>" + (cl.nom||"?").charAt(0).toUpperCase() + "</div>" +
        "<div style='min-width:0'><div style='font-size:14px;font-weight:600;color:#1D1D1F;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" + echapper(cl.nom||"") + "</div>" +
        "<div style='font-size:11px;color:#86868B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" + echapper(cl.adresse||cl.email||"") + "</div></div>";
      ligne.onmousedown = function(e) {
        e.preventDefault();
        remplirDevisAvecClient(cl);
        boite.style.display = "none";
      };
      boite.appendChild(ligne);
    });
    boite.style.display = "block";
  });
  // Masquer au clic ailleurs
  champ.addEventListener("blur", function() {
    setTimeout(function(){ boite.style.display = "none"; }, 150);
  });
}

// Remplir le formulaire de devis avec un client existant
function remplirDevisAvecClient(client) {
  if (!client) return;
  var setV = function(id, val) { var el = document.getElementById(id); if (el) el.value = val || ""; };
  setV("c-nom", client.nom);
  setV("c-adresse", client.adresse);
  setV("c-email", client.email);
  setV("c-email2", client.email2);
  setV("c-tel", client.tel);
  if (typeof afficherToast === "function") afficherToast("Client ajoute au devis");
}

// Ouvrir le panneau clients en mode selection (pour remplir un devis)
function ouvrirClientsPourDevis() {
  window._modeSelectionDevis = true;
  ouvrirPanneauClients();
}

function ouvrirPanneauClients() {
  var ancien = document.getElementById("panneau-clients");
  if (ancien) ancien.remove();

  // Afficher panneau avec chargement
  var panneau = document.createElement("div");
  panneau.id = "panneau-clients";
  panneau.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:999999;display:flex;align-items:flex-end;justify-content:center";
  panneau.innerHTML = "<div style='background:var(--fond);width:100%;max-width:430px;border-radius:22px 22px 0 0;padding:30px;text-align:center;font-family:-apple-system,sans-serif;color:var(--txt-3);font-size:14px'>Chargement...</div>";
  document.body.appendChild(panneau);
  panneau.onclick = function(e) { if (e.target === panneau) panneau.remove(); };

  chargerClientsDepuisFirebase(function(clients) {
    panneau.remove();
    _afficherPanneauClients(clients);
  });
}

function _afficherPanneauClients(clients) {
  var ancien = document.getElementById("panneau-clients");
  if (ancien) ancien.remove();

  var panneau = document.createElement("div");
  panneau.id = "panneau-clients";
  panneau.style.cssText = "position:fixed;inset:0;background:var(--fond);z-index:999999;display:flex;flex-direction:column;font-family:-apple-system,sans-serif";

  // En-tete
  var tete = document.createElement("div");
  tete.style.cssText = "background:linear-gradient(135deg,#18181F,#111116);padding:14px 16px;padding-top:calc(env(safe-area-inset-top,44px)+6px);display:flex;align-items:center;justify-content:space-between;flex-shrink:0";
  var titreTete = document.createElement("span");
  titreTete.id = "clients-titre";
  titreTete.style.cssText = "font-size:17px;font-weight:700;color:var(--blanc)";
  titreTete.textContent = "Mes clients";
  tete.appendChild(titreTete);
  var btnFermer = document.createElement("button");
  btnFermer.style.cssText = "background:rgba(255,255,255,.15);border:none;color:var(--blanc);padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnFermer.textContent = "Fermer";
  btnFermer.onclick = function() { panneau.remove(); window._modeSelectionDevis = false; };
  tete.appendChild(btnFermer);
  panneau.appendChild(tete);

  // Corps (contient soit la liste, soit l'edition)
  var corps = document.createElement("div");
  corps.id = "clients-corps";
  corps.style.cssText = "flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column";
  panneau.appendChild(corps);

  // ===== VUE LISTE =====
  function vueListe() {
    titreTete.textContent = "Mes clients";
    corps.innerHTML = "";
    // Barre recherche + bouton nouveau
    var rechWrap = document.createElement("div");
    rechWrap.style.cssText = "padding:12px 14px;background:var(--fond);border-bottom:.5px solid rgba(255,255,255,.08);flex-shrink:0;position:sticky;top:0;z-index:2;display:flex;gap:8px";
    var rechInp = document.createElement("input");
    rechInp.type = "text";
    rechInp.placeholder = "Rechercher un client...";
    rechInp.style.cssText = "flex:1;padding:10px 12px;border:1px solid rgba(0,0,0,.12);border-radius:10px;font-size:15px;color:var(--txt);background:var(--fond);outline:none;font-family:-apple-system,sans-serif;-webkit-appearance:none";
    rechWrap.appendChild(rechInp);
    var btnNouveau = document.createElement("button");
    btnNouveau.style.cssText = "background:linear-gradient(135deg,var(--or-2),var(--or));border:none;color:var(--blanc);padding:0 16px;border-radius:10px;font-size:20px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;flex-shrink:0";
    btnNouveau.textContent = "+";
    btnNouveau.title = "Nouveau client";
    btnNouveau.onclick = function() { vueEdition(null); };
    rechWrap.appendChild(btnNouveau);
    corps.appendChild(rechWrap);

    var liste = document.createElement("div");
    liste.style.cssText = "padding:12px 14px";
    corps.appendChild(liste);

    function rendre(filtre) {
      liste.innerHTML = "";
      var filtered = filtre
        ? clients.filter(function(c) { return (c.nom||"").toLowerCase().indexOf(filtre.toLowerCase()) >= 0; })
        : clients;
      // Compteur
      var cpt = document.createElement("div");
      cpt.style.cssText = "font-size:11px;color:var(--txt-3);margin-bottom:10px;letter-spacing:.04em";
      cpt.textContent = filtered.length + " client" + (filtered.length>1?"s":"");
      liste.appendChild(cpt);
      if (filtered.length === 0) {
        var vide = document.createElement("div");
        vide.style.cssText = "text-align:center;color:var(--txt-3);font-size:14px;padding:30px 0";
        vide.textContent = "Aucun client";
        liste.appendChild(vide);
        return;
      }
      filtered.forEach(function(c) {
        var item = document.createElement("div");
        item.style.cssText = "background:var(--blanc);border-radius:14px;padding:14px 16px;margin-bottom:8px;display:flex;align-items:center;gap:12px;cursor:pointer";
        // Avatar initiale
        var av = document.createElement("div");
        av.style.cssText = "width:42px;height:42px;border-radius:12px;background:linear-gradient(135deg,var(--or-2),var(--or));display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:700;color:var(--blanc);flex-shrink:0";
        av.textContent = (c.nom||"?").charAt(0).toUpperCase();
        item.appendChild(av);
        // Infos
        var infos = document.createElement("div");
        infos.style.cssText = "flex:1;min-width:0";
        infos.innerHTML =
          "<div style='font-size:15px;font-weight:600;color:#1D1D1F;margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" + echapper(c.nom||"") + "</div>" +
          (c.email ? "<div style='font-size:12px;color:var(--txt-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" + echapper(c.email) + "</div>" : "") +
          (c.tel ? "<div style='font-size:12px;color:var(--txt-3)'>" + echapper(c.tel) + "</div>" : "");
        item.appendChild(infos);
        // Chevron
        var chev = document.createElement("div");
        chev.style.cssText = "color:var(--txt-3);font-size:20px;flex-shrink:0";
        chev.innerHTML = "&#x203A;";
        item.appendChild(chev);
        // Clic = edition
        (function(client) {
          item.onclick = function() {
          if (window._modeSelectionDevis) {
            remplirDevisAvecClient(client);
            panneau.remove();
            window._modeSelectionDevis = false;
          } else {
            vueEdition(client);
          }
        };
        })(c);
        liste.appendChild(item);
      });
    }
    rechInp.oninput = function() { rendre(this.value); };
    rendre("");
    rechInp.focus && setTimeout(function(){ try { rechInp.focus(); } catch(e){} }, 100);
  }

  // ===== VUE EDITION (nouvel "onglet") =====
  function vueEdition(client) {
    var estNouveau = !client;
    titreTete.textContent = estNouveau ? "Nouveau client" : "Modifier le client";
    corps.innerHTML = "";
    var form = document.createElement("div");
    form.style.cssText = "padding:18px 16px;display:flex;flex-direction:column;gap:14px";

    function champ(label, val, placeholder, type) {
      var wrap = document.createElement("div");
      var lab = document.createElement("div");
      lab.style.cssText = "font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--txt-3);margin-bottom:6px";
      lab.textContent = label;
      wrap.appendChild(lab);
      var inp = document.createElement("input");
      inp.type = type || "text";
      inp.value = val || "";
      inp.placeholder = placeholder || "";
      inp.style.cssText = "width:100%;padding:12px 14px;border:1px solid rgba(0,0,0,.12);border-radius:11px;font-size:15px;color:var(--txt);background:var(--fond);outline:none;font-family:-apple-system,sans-serif;-webkit-appearance:none;box-sizing:border-box";
      wrap.appendChild(inp);
      form.appendChild(wrap);
      return inp;
    }

    var iNom = champ("Nom du client", client ? client.nom : "", "Jean Dupont");
    var iAdresse = champ("Adresse", client ? client.adresse : "", "12 rue des Fleurs, Paris");
    var iEmail = champ("Email (factures)", client ? client.email : "", "client@email.com", "email");
    var iEmail2 = champ("Email bon d'intervention / prevention", client ? (client.email2 || "") : "", "Laisser vide = meme email", "email");
    var iTel = champ("Telephone", client ? client.tel : "", "06 00 00 00 00", "tel");

    // Bouton enregistrer
    var btnSave = document.createElement("button");
    btnSave.style.cssText = "width:100%;height:50px;border-radius:13px;background:linear-gradient(135deg,var(--or-2),var(--or));border:none;font-size:15px;font-weight:700;color:var(--blanc);cursor:pointer;font-family:-apple-system,sans-serif;margin-top:6px";
    btnSave.textContent = estNouveau ? "Creer le client" : "Enregistrer les modifications";
    btnSave.onclick = function() {
      var nom = iNom.value.trim();
      if (!nom) { afficherToast("Saisis au moins le nom"); return; }
      var emailP = iEmail.value.trim();
      var data = {
        nom: nom,
        adresse: iAdresse.value.trim(),
        email: emailP,
        email2: iEmail2.value.trim() || emailP,
        tel: iTel.value.trim(),
        date: new Date().toLocaleDateString("fr-FR")
      };
      btnSave.disabled = true;
      btnSave.textContent = "Enregistrement...";
      // Mise a jour si existe (par id ou par nom), sinon creation
      function apresSave() {
        chargerClientsDepuisFirebase(function(cl) {
          clients = cl; cacheClients = cl;
          afficherToast(estNouveau ? "Client cree !" : "Client modifie !");
          vueListe();
        });
      }
      if (client && client.id) {
        db.collection("clients").doc(client.id).set(data).then(apresSave).catch(function(){ btnSave.disabled=false; afficherToast("Erreur"); });
      } else {
        db.collection("clients").where("nom","==",nom).get().then(function(snap){
          if (!snap.empty) { snap.docs[0].ref.set(data).then(apresSave); }
          else { db.collection("clients").add(data).then(apresSave); }
        }).catch(function(){ btnSave.disabled=false; afficherToast("Erreur"); });
      }
    };
    form.appendChild(btnSave);

    // Bouton retour
    var btnRetour = document.createElement("button");
    btnRetour.style.cssText = "width:100%;height:46px;border-radius:13px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);font-size:14px;font-weight:600;color:#AEAEB2;cursor:pointer;font-family:-apple-system,sans-serif";
    btnRetour.textContent = "Retour a la liste";
    btnRetour.onclick = function() { vueListe(); };
    form.appendChild(btnRetour);

    // Pour un client existant : historique + suppression
    if (!estNouveau) {
      var btnHisto = document.createElement("button");
      btnHisto.style.cssText = "width:100%;height:46px;border-radius:13px;background:rgba(100,181,246,.15);border:none;font-size:14px;font-weight:600;color:var(--bleu);cursor:pointer;font-family:-apple-system,sans-serif";
      btnHisto.textContent = "Voir l'historique des devis";
      (function(nc){
        btnHisto.onclick = function() {
          panneau.remove();
          db.collection("devis").orderBy("timestamp","desc").limit(200).get().then(function(snap) {
            var devis = [];
            snap.forEach(function(doc){ devis.push(Object.assign({_id:doc.id}, doc.data())); });
            var filtered = devis.filter(function(d){ return (d.client||"").toLowerCase().indexOf(nc.toLowerCase())>=0; });
            ouvrirHistoriqueClient(nc, filtered, devis);
          });
        };
      })(client.nom);
      form.appendChild(btnHisto);

      var btnSuppr = document.createElement("button");
      btnSuppr.style.cssText = "width:100%;height:46px;border-radius:13px;background:rgba(255,59,48,.12);border:none;font-size:14px;font-weight:600;color:var(--erreur);cursor:pointer;font-family:-apple-system,sans-serif";
      btnSuppr.textContent = "Supprimer ce client";
      (function(cl){
        btnSuppr.onclick = function() {
          if (!confirm("Supprimer " + cl.nom + " ?")) return;
          function apres() {
            clients = clients.filter(function(x){ return x.nom !== cl.nom; });
            cacheClients = clients;
            afficherToast("Client supprime");
            vueListe();
          }
          if (cl.id) { db.collection("clients").doc(cl.id).delete().then(apres).catch(apres); }
          else { db.collection("clients").where("nom","==",cl.nom).get().then(function(snap){ if(!snap.empty){ snap.docs[0].ref.delete().then(apres); } else apres(); }).catch(apres); }
        };
      })(client);
      form.appendChild(btnSuppr);
    }

    corps.appendChild(form);
  }

  vueListe();
  document.body.appendChild(panneau);
}



// === BANDEAU RAZ ===
function afficherBandeauRAZ() {
  if (document.getElementById("bandeau-raz")) return;
  var div=document.createElement("div"); div.id="bandeau-raz";
  div.style.cssText="position:fixed;top:0;left:50%;transform:translateX(-50%);width:100%;max-width:430px;background:linear-gradient(135deg,var(--or-2),var(--or));color:var(--blanc);padding:10px 16px;padding-top:calc(env(safe-area-inset-top,44px)+4px);display:flex;justify-content:space-between;align-items:center;z-index:999999;font-family:-apple-system,sans-serif;gap:8px";
  var txt=document.createElement("span"); txt.style.cssText="font-size:13px;font-weight:500"; txt.textContent="Nouveau devis ?";
  var btns=document.createElement("div"); btns.style.cssText="display:flex;gap:8px";
  var bR=document.createElement("button"); bR.style.cssText="background:var(--blanc);border:none;color:var(--or);padding:6px 14px;border-radius:20px;font-size:13px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif"; bR.textContent="Remettre a zero";
  bR.onclick=function(){ reinitialiser(); var b=document.getElementById("bandeau-raz"); if(b) b.remove(); };
  var bG=document.createElement("button"); bG.style.cssText="background:rgba(255,255,255,.2);border:none;color:var(--blanc);padding:6px 12px;border-radius:20px;font-size:13px;cursor:pointer;font-family:-apple-system,sans-serif"; bG.textContent="Garder";
  bG.onclick=function(){ var b=document.getElementById("bandeau-raz"); if(b) b.remove(); };
  btns.appendChild(bR); btns.appendChild(bG);
  div.appendChild(txt); div.appendChild(btns);
  document.body.appendChild(div);
  setTimeout(function(){ var b=document.getElementById("bandeau-raz"); if(b) b.remove(); }, 6000);
}

// === PANNEAU MEMO ===
var memoTypeCourant="tache"; var memoFiltreCourant="tout"; var memoPolling=null;

function ouvrirPanneauMemo() {
  masquerBottomNav();
  var ancien=document.getElementById("panneau-memo"); if(ancien) ancien.remove();
  var pn=document.createElement("div"); pn.id="panneau-memo";
  pn.style.cssText="position:fixed;inset:0;z-index:999999;background:var(--fond);display:flex;flex-direction:column;font-family:-apple-system,sans-serif";
  pn.innerHTML=
    "<div style='background:#2A1A3A;padding:14px 16px;padding-top:calc(env(safe-area-inset-top,44px) + 6px);display:flex;align-items:center;justify-content:space-between;flex-shrink:0'>"+
      "<span style='font-size:17px;font-weight:700;color:#FFFFFF'>Memo partage</span>"+
      "<button onclick='fermerPanneauMemo()' style='background:rgba(255,255,255,.1);border:none;color:#FFFFFF;padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif'>Fermer</button>"+
    "</div>"+
    "<div style='display:flex;gap:6px;padding:10px 14px;background:#F5F5F7;border-bottom:.5px solid #2C2C2E;flex-shrink:0;overflow-x:auto'>"+
      "<button class='memo-filtre-btn actif' id='mf-tout' onclick='setMemoFiltre(\"tout\")'>Tout</button>"+
      "<button class='memo-filtre-btn' id='mf-tache' onclick='setMemoFiltre(\"tache\")'>Taches</button>"+
      "<button class='memo-filtre-btn' id='mf-urgent' onclick='setMemoFiltre(\"urgent\")'>Urgent</button>"+
      "<button class='memo-filtre-btn' id='mf-note' onclick='setMemoFiltre(\"note\")'>Notes</button>"+
    "</div>"+
    "<div id='memo-liste' style='flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:10px 14px'></div>"+
    "<div style='flex-shrink:0;background:#FFFFFF;border-top:.5px solid rgba(0,0,0,.12);padding:10px 14px;padding-bottom:calc(env(safe-area-inset-bottom,34px) + 8px)'>"+
      "<div style='display:flex;gap:6px;margin-bottom:8px'>"+
        "<button class='memo-type-btn actif' id='mt-tache' onclick='setMemoType(\"tache\")'>Tache</button>"+
        "<button class='memo-type-btn' id='mt-note' onclick='setMemoType(\"note\")'>Note</button>"+
        "<button class='memo-type-btn urgent' id='mt-urgent' onclick='setMemoType(\"urgent\")'>Urgent</button>"+
      "</div>"+
      "<div style='display:flex;gap:8px;align-items:flex-end'>"+
        "<textarea id='memo-input' rows='1' placeholder='Ecrire une note...' style='flex:1;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:10px;font-size:14px;color:#FFFFFF;background:rgba(0,0,0,.12);outline:none;resize:none;min-height:40px;max-height:90px;font-family:-apple-system,sans-serif;-webkit-appearance:none' oninput='this.style.height=\"auto\";this.style.height=Math.min(this.scrollHeight,90)+\"px\"'></textarea>"+
        "<button onclick='envoyerMemo()' style='width:42px;height:42px;border-radius:21px;background:linear-gradient(135deg,#F2842C,#E8650A);border:none;color:#FFFFFF;font-size:20px;cursor:pointer;flex-shrink:0'>&#x27A4;</button>"+
      "</div>"+
    "</div>";
  document.body.appendChild(pn);
  memoFiltreCourant="tout"; memoTypeCourant="note";
  chargerMemos();
  if(memoPolling) clearInterval(memoPolling);
  memoPolling=setInterval(chargerMemos,20000);
}
function fermerPanneauMemo() {
  if(memoPolling){ clearInterval(memoPolling); memoPolling=null; }
  var pn=document.getElementById("panneau-memo"); if(pn) pn.remove();
  afficherBottomNav("accueil");
}
function setMemoFiltre(f) {
  memoFiltreCourant=f;
  document.querySelectorAll(".memo-filtre-btn").forEach(function(b){ b.classList.remove("actif"); });
  var el=document.getElementById("mf-"+f); if(el) el.classList.add("actif");
  chargerMemos();
}
function setMemoType(t) {
  memoTypeCourant=t;
  document.querySelectorAll(".memo-type-btn").forEach(function(b){ b.classList.remove("actif"); });
  var el=document.getElementById("mt-"+t); if(el) el.classList.add("actif");
}
function chargerMemos() {
  var liste=document.getElementById("memo-liste"); if(!liste) return;
  db.collection("memos").orderBy("timestamp","desc").limit(50).get().then(function(snap) {
    var r=[]; snap.forEach(function(doc){ r.push(Object.assign({_id:doc.id},doc.data())); });
    if(memoFiltreCourant!=="tout") r=r.filter(function(x){ return x.type===memoFiltreCourant; });
    if(!r.length){ liste.innerHTML="<div style='text-align:center;color:var(--txt-3);padding:30px;font-size:14px'>Aucune note</div>"; return; }
    liste.innerHTML="";
    r.forEach(function(n) {
      var div=document.createElement("div");
      div.className="note-item"+(n.type==="urgent"?" urgent":n.type==="tache"?" tache":"");
      var d=new Date(n.timestamp||0);
      var ds=("0"+d.getDate()).slice(-2)+"/"+("0"+(d.getMonth()+1)).slice(-2)+" "+("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2);
      div.innerHTML="<div class='note-txt"+(n.fait?" barre":"")+"'>"+echapper(n.texte||"")+"</div><div class='note-meta'>"+echapper(n.auteur||"")+" - "+ds+"</div>";
      var acts=document.createElement("div"); acts.className="note-acts";
      if(n.type==="tache"||n.type==="urgent"){
        var bF=document.createElement("button"); bF.className="note-act-btn";
        bF.style.cssText="background:"+(n.fait?"rgba(100,100,100,.15)":"rgba(52,199,89,.15)")+";color:"+(n.fait?"var(--txt-3)":"var(--succes)");
        bF.textContent=n.fait?"Rouvrir":"Fait !";
        (function(id,f){ bF.onclick=function(){ db.collection("memos").doc(id).update({fait:!f}).then(chargerMemos); }; })(n._id,n.fait);
        acts.appendChild(bF);
      }
      var bS=document.createElement("button"); bS.className="note-act-btn";
      bS.style.cssText="background:rgba(255,59,48,.12);color:var(--erreur)"; bS.textContent="Supprimer";
      (function(id){ bS.onclick=function(){ db.collection("memos").doc(id).delete().then(chargerMemos); }; })(n._id);
      acts.appendChild(bS); div.appendChild(acts); liste.appendChild(div);
    });
  }).catch(function(){ var l=document.getElementById("memo-liste"); if(l) l.innerHTML="<div style='text-align:center;color:var(--erreur);padding:20px'>Erreur connexion</div>"; });
}
function envoyerMemo() {
  var inp=document.getElementById("memo-input"); if(!inp) return;
  var txt=inp.value.trim(); if(!txt) return;
  var auteur=utilisateurActuel?utilisateurActuel.nom:"Equipe";
  db.collection("memos").add({texte:txt,type:memoTypeCourant,auteur:auteur,timestamp:Date.now(),fait:false})
    .then(function(){ inp.value=""; inp.style.height="auto"; chargerMemos(); })
    .catch(function(){ afficherToast("Erreur envoi"); });
}

// === PANNEAU BON D'INTERVENTION ===
var biPrestsSelec=[]; var biClientSelec=null;
var BI_PRESTS=[
  {id:"elagage",label:"Elagage"},
  {id:"abattage",label:"Abattage"},
  {id:"demontage",label:"Demontage par retention"},
  {id:"taille",label:"Taille de haie"},
  {id:"debrou",label:"Debroussaillage"},
  {id:"souche",label:"Rognage de souches"},
  {id:"evac",label:"Evacuation dechets verts"},
];
function ouvrirPanneauBI() {
  biPrestsSelec=[]; biClientSelec=null;
  var ancien=document.getElementById("panneau-bi"); if(ancien) ancien.remove();
  var pn=document.createElement("div"); pn.id="panneau-bi";
  pn.style.cssText="position:fixed;inset:0;z-index:999999;background:var(--fond);display:flex;flex-direction:column;font-family:-apple-system,sans-serif;overflow-y:auto";
  var grille=BI_PRESTS.map(function(p){
    var pl=p.id==="evac"?" plein":"";
    return "<button class='btn-prest"+pl+"' id='bip-"+p.id+"' onclick='toggleBIbtn(\""+p.id+"\")'>"+echapper(p.label)+"</button>";
  }).join("");
  pn.innerHTML=
    "<div style='background:#0D3D1A;padding:14px 16px;padding-top:calc(env(safe-area-inset-top,44px) + 6px);display:flex;align-items:center;justify-content:space-between;flex-shrink:0'>"+
      "<span style='font-size:17px;font-weight:700;color:#FFFFFF'>Terrain</span>"+
      "<button onclick='fermerPanneauBI()' style='background:rgba(255,255,255,.1);border:none;color:#FFFFFF;padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif'>Fermer</button>"+
    "</div>"+
    "<div style='display:flex;background:#0A2E14;border-bottom:.5px solid rgba(255,255,255,.1);flex-shrink:0'>"+
      "<button id='bi-ong-bi' onclick='ouvrirOngletBI()' style='flex:1;padding:12px;background:none;border:none;color:#FFFFFF;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;border-bottom:2px solid #FFFFFF'>Bon d\'intervention</button>"+
      "<button id='bi-ong-prev' onclick='ouvrirOngletPrevention()' style='flex:1;padding:12px;background:none;border:none;color:rgba(255,255,255,.5);font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;border-bottom:2px solid transparent'>Prevention</button>"+
    "</div>"+
    "<div style='flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch'>"+
    "<div id='bi-contenu-bi' style='padding:14px;padding-bottom:calc(env(safe-area-inset-bottom,34px)+20px)'>"+
      "<div class='titre-section'>Prestations realisees</div>"+
      "<div class='grille2' style='margin-bottom:12px'>"+grille+"</div>"+
      "<div class='titre-section'>Note complementaire</div>"+
      "<div class='carte' style='padding:11px;margin-bottom:12px'>"+
        "<textarea id='bi-note' rows='3' placeholder='Precisions...' style='width:100%;padding:8px 10px;border:1.5px solid var(--gris2);border-radius:9px;font-size:14px;color:var(--noir);background:var(--gris3);outline:none;resize:none;font-family:-apple-system,sans-serif;-webkit-appearance:none;display:block'></textarea>"+
      "</div>"+
      "<div class='titre-section'>Client</div>"+
      "<div class='carte' style='padding:11px;margin-bottom:12px'>"+
        "<input class='input-texte' id='bi-client-search' type='text' placeholder='Rechercher un client...' oninput='rechercherClientBI(this.value)'/>"+
        "<div id='bi-client-liste' style='margin-top:6px'></div>"+
        "<div id='bi-client-selectionne' style='display:none;margin-top:8px;padding:8px 12px;background:rgba(232,101,10,.1);border-radius:8px'>"+
          "<span style='font-size:13px;font-weight:600;color:#E8650A' id='bi-client-nom-aff'></span>"+
        "</div>"+
      "</div>"+
      "<button class='btn-or' onclick='envoyerBI()'>Envoyer le bon d'intervention</button>"+
      "<button class='btn-gris' onclick='reinitialiserBI()' style='margin-top:8px'>Reinitialiser</button>"+
      "<div style='margin-top:16px'><div style='font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#86868B;margin-bottom:8px'>Derniers envois</div><div id='bi-historique-liste'></div></div>"+
      "</div>"+
      "<div id='bi-contenu-prev' style='display:none;padding:14px;padding-bottom:calc(env(safe-area-inset-bottom,34px)+20px)'>"+
        "<div class='titre-section'>Date d\'intervention</div>"+
        "<div class='carte' style='padding:11px;margin-bottom:12px'><div style='display:flex;gap:8px'><div style='flex:1'><div style='font-size:11px;color:#86868B;margin-bottom:4px'>Du</div><input type='date' id='prev-date-debut' style='width:100%;padding:8px 10px;border:1.5px solid var(--gris2);border-radius:9px;font-size:14px;color:var(--noir);background:var(--gris3);outline:none;font-family:-apple-system,sans-serif;-webkit-appearance:none'></div><div style='flex:1'><div style='font-size:11px;color:#86868B;margin-bottom:4px'>Au</div><input type='date' id='prev-date-fin' style='width:100%;padding:8px 10px;border:1.5px solid var(--gris2);border-radius:9px;font-size:14px;color:var(--noir);background:var(--gris3);outline:none;font-family:-apple-system,sans-serif;-webkit-appearance:none'></div></div></div>"+
        "<div class='titre-section'>Type d\'intervention</div>"+
        "<div class='grille2' style='margin-bottom:12px'>"+
          "<button class='btn-prest' id='prev-prest-tonte' data-label='Tonte' onclick='this.classList.toggle(\"actif\")'>Tonte</button>"+
          "<button class='btn-prest' id='prev-prest-taille' data-label='Taille de haie' onclick='this.classList.toggle(\"actif\")'>Taille de haie</button>"+
          "<button class='btn-prest' id='prev-prest-feuilles' data-label='Ramassage feuilles' onclick='this.classList.toggle(\"actif\")'>Ramassage feuilles</button>"+
          "<button class='btn-prest' id='prev-prest-fauchage' data-label='Fauchage' onclick='this.classList.toggle(\"actif\")'>Fauchage</button>"+
        "</div>"+
        "<div class='titre-section'>Client</div>"+
        "<div class='carte' style='padding:11px;margin-bottom:12px'>"+
          "<input class='input-texte' id='prev-client-search' type='text' placeholder='Rechercher un client...' oninput='rechercherClientPrev(this.value)'/>"+
          "<div id='prev-client-liste' style='margin-top:6px'></div>"+
          "<div id='prev-client-selectionne' style='display:none;margin-top:8px;padding:8px 12px;background:rgba(232,101,10,.1);border-radius:8px;font-size:13px;font-weight:600;color:#E8650A'></div>"+
        "</div>"+
        "<button class='btn-or' onclick='envoyerPrevention()'>Envoyer l\'avis de passage</button>"+
        "<div style='margin-top:16px'><div style='font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#86868B;margin-bottom:8px'>Derniers envois</div><div id='prev-historique-liste'></div></div>"+
      "</div>"+
    "</div>"
    "</div>";
  document.body.appendChild(pn);
  chargerHistoriqueBI();
  chargerHistoriquePrevention();
}
function fermerPanneauBI(){ var pn=document.getElementById("panneau-bi"); if(pn) pn.remove(); }
function toggleBIbtn(id){
  var idx=biPrestsSelec.indexOf(id);
  if(idx>=0) biPrestsSelec.splice(idx,1); else biPrestsSelec.push(id);
  var btn=document.getElementById("bip-"+id); if(btn) btn.classList.toggle("actif",biPrestsSelec.indexOf(id)>=0);
}
function rechercherClientBI(val){
  var liste=document.getElementById("bi-client-liste"); if(!liste) return;
  if(!val||val.length<2){ liste.innerHTML=""; return; }
  db.collection("clients").orderBy("nom").get().then(function(snap){
    var r=[];
    snap.forEach(function(doc){ var d=doc.data(); if(d.nom&&d.nom.toLowerCase().indexOf(val.toLowerCase())>=0) r.push(Object.assign({_id:doc.id},d)); });
    liste.innerHTML="";
    r.slice(0,5).forEach(function(cl){
      var item=document.createElement("div");
      item.style.cssText="padding:9px 12px;background:rgba(232,101,10,.08);border-radius:8px;margin-bottom:4px;cursor:pointer;font-size:14px;color:var(--noir)";
      item.textContent=cl.nom+(cl.adresse?" - "+cl.adresse:"");
      (function(client){ item.onclick=function(){
        biClientSelec=client; liste.innerHTML="";
        var inp=document.getElementById("bi-client-search"); if(inp) inp.value=client.nom;
        var aff=document.getElementById("bi-client-selectionne"); if(aff) aff.style.display="block";
        var nm=document.getElementById("bi-client-nom-aff"); if(nm) nm.textContent=client.nom+(client.adresse?" - "+client.adresse:"");
      }; })(cl);
      liste.appendChild(item);
    });
  }).catch(function(){});
}
// Anti double-envoi : bloque les clics repetes sur un meme envoi mail
var _dernierEnvoiMail = {};
function peutEnvoyerMail(cle){
  var now = Date.now();
  if (_dernierEnvoiMail[cle] && (now - _dernierEnvoiMail[cle]) < 4000) return false;
  _dernierEnvoiMail[cle] = now;
  return true;
}

function envoyerBI(){
  if(biPrestsSelec.length===0){ afficherToast("Selectionne au moins une prestation"); return; }
  if(!peutEnvoyerMail("bi")){ return; }
  var note=(document.getElementById("bi-note")||{}).value||"";
  var nomCl=biClientSelec?biClientSelec.nom:""; var emailCl=biClientSelec?(biClientSelec.email2||biClientSelec.email||""):"";
  var d=new Date();
  var JOURS=["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"];
  var MOIS=["janvier","fevrier","mars","avril","mai","juin","juillet","aout","septembre","octobre","novembre","decembre"];
  var dateStr=JOURS[d.getDay()]+" "+d.getDate()+" "+MOIS[d.getMonth()]+" "+d.getFullYear();
  var auteur=utilisateurActuel?utilisateurActuel.nom:"ECO SERVIZI";
  var prenom=nomCl?nomCl.split(" ")[0]:"";
  var listePr=biPrestsSelec.map(function(id){ var p=BI_PRESTS.find(function(x){return x.id===id;}); return p?"   - "+p.label:id; }).join("\n");
  var corps="Bonjour,\n\nNous vous confirmons notre intervention realisee ce "+dateStr+".\nPrestations effectuees :\n"+listePr+"."+(note?"\nRemarques : "+note:"")+"\nNous restons disponibles.\n\nCordialement\n"+nomComplet()+"\n"+SOCIETE_NOM+".";
  var sujet="Bon d'intervention - "+dateStr+(nomCl?" - "+nomCl:"");
  window.location.href="mailto:"+encodeURIComponent(emailCl)+"?cc="+encodeURIComponent("contact.ecoservizi@gmail.com")+"&subject="+encodeURIComponent(sujet)+"&body="+encodeURIComponent(corps);
  afficherToast("Mail prepare !");
  // Sauver dans historique BI
  db.collection("bi_historique").add({
    client: nomCl || "",
    email: emailCl || "",
    prests: biPrestsSelec.slice(),
    note: note,
    date: dateStr,
    auteur: utilisateurActuel ? utilisateurActuel.nom : "",
    timestamp: Date.now()
  }).then(function(){ chargerHistoriqueBI(); }).catch(function(){});
}
function reinitialiserBI(){
  biPrestsSelec=[]; biClientSelec=null;
  BI_PRESTS.forEach(function(p){ var b=document.getElementById("bip-"+p.id); if(b) b.classList.remove("actif"); });
  var n=document.getElementById("bi-note"); if(n) n.value="";
  var i=document.getElementById("bi-client-search"); if(i) i.value="";
  var a=document.getElementById("bi-client-selectionne"); if(a) a.style.display="none";
  var l=document.getElementById("bi-client-liste"); if(l) l.innerHTML="";
}


// \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
// DEVIS : CONSULTER / MODIFIER / DUPLIQUER
// \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550

function chargerDevisDansCalculateur(d, dupliquer) {
  // R\u00E9initialiser d'abord
  reinitialiser();
  // Charger les prestations principales
  if (d.snapshot) {
    var snap = d.snapshot;
    // Prestations
    if (snap.prests) {
      snap.prests.forEach(function(p) {
        etat.prests.push(p);
        var btn = trouverEl("bp-" + p);
        if (btn) btn.classList.add("actif");
      });
    }
    if (snap.autre) { etat.autre = true; }
    if (snap.autreTexte) {
      etat.autreTexte = snap.autreTexte;
      var inp = trouverEl("txt-autre-main");
      if (inp) inp.value = snap.autreTexte;
      var z = trouverEl("zone-autre-main");
      if (z) z.classList.add("visible");
    }
    if (snap.interv) {
      etat.interv = snap.interv;
      for (var i = 1; i <= 4; i++) {
        var b = trouverEl("ib-" + i);
        if (b) b.classList.toggle("actif", i === snap.interv);
      }
    }
    if (snap.heures) {
      etat.heures = snap.heures;
      valeurs["fc-h"] = snap.heures;
      var vh = trouverEl("fv-h");
      if (vh) { vh.textContent = snap.heures; vh.classList.remove("dim"); }
    }
    if (snap.fournitures) {
      etat.fournitures = snap.fournitures;
      valeurs["fc-s"] = snap.fournitures;
      var vs = trouverEl("fv-s");
      if (vs) { vs.textContent = snap.fournitures; vs.classList.remove("dim"); }
    }
    if (snap.designation) {
      var md = trouverEl("main-designation");
      if (md) md.value = snap.designation;
    }
  }
  // Infos client
  if (d.client) { var ec = trouverEl("c-nom"); if (ec) ec.value = d.client; }
  if (d.adresse) { var ea = trouverEl("c-adresse"); if (ea) ea.value = d.adresse; }
  if (d.email) { var ee = trouverEl("c-email"); if (ee) ee.value = d.email; }
  if (d.tel) { var et = trouverEl("c-tel"); if (et) et.value = d.tel; }
  if (d.date) { var ed = trouverEl("d-date"); if (ed) ed.value = d.date; }
  // Num\u00E9ro : garder si modification, nouveau si dupliquer
  if (!dupliquer && d.num) {
    var en = trouverEl("d-num"); if (en) en.value = d.num;
  }
  calculer();
  // Aller sur l'onglet calc
  lancerCalculateur();
  allerVers("calc");
}

// Ajouter snapshot aux donn\u00E9es sauvegard\u00E9es dans Firebase
var _sauverDevisOrig = sauverDevisDansHistorique;
function sauverDevisDansHistorique(numDevis, nomClient, auteur2) {
  var n = new Date();
  var date = ("0"+n.getDate()).slice(-2)+"/"+("0"+(n.getMonth()+1)).slice(-2)+"/"+n.getFullYear();
  var auteurSave = utilisateurActuel ? utilisateurActuel.nom : "";
  var t = calculer();
  var snap = {
    prests: etat.prests.slice(),
    autre: etat.autre,
    autreTexte: etat.autreTexte,
    interv: etat.interv,
    heures: etat.heures,
    fournitures: etat.fournitures,
    designation: lireChamp("main-designation"),
    // Toutes les lignes du devis (label + montant) pour reconstituer le PDF a l'identique
    rangees: (function(){ try { return construireRangees(); } catch(e){ return []; } })()
  };
  var data = {
    num: numDevis, client: nomClient || "Sans nom", date: date,
    totalHT: parseFloat(t.ht.toFixed(2)),
    totalTTC: parseFloat(t.ttc.toFixed(2)),
    timestamp: n.getTime(), auteur: auteurSave,
    adresse: lireChamp("c-adresse") || "",
    email: lireChamp("c-email") || "",
    tel: lireChamp("c-tel") || "",
    snapshot: snap
  };
  db.collection("devis").add(data).catch(function(e) {
    console.log("Erreur historique:", e);
  });
}

// \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
// TRESORERIE
// \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550

var TRESOR_USERS = [
  { id: "alex", nom: "Alexandre", initiale: "A" },
  { id: "guil", nom: "Guillaume", initiale: "G" }
];

function ouvrirPanneauTresorerie() {
  var ancien = document.getElementById("panneau-tresor");
  if (ancien) ancien.remove();
  var pn = document.createElement("div");
  pn.id = "panneau-tresor";
  pn.style.cssText = "position:fixed;inset:0;z-index:999999;background:var(--fond);display:flex;flex-direction:column;font-family:-apple-system,sans-serif";
  // Header
  pn.innerHTML =
    "<div style='background:linear-gradient(135deg,#18181F,#111116);padding:14px 16px;padding-top:calc(env(safe-area-inset-top,44px)+6px);display:flex;align-items:center;justify-content:space-between;flex-shrink:0'>" +
      "<span style='font-size:17px;font-weight:700;color:#FFFFFF'>Tresorerie</span>" +
      "<button onclick='fermerPanneauTresorerie()' style='background:rgba(255,255,255,.1);border:none;color:#FFFFFF;padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif'>Fermer</button>" +
    "</div>" +
    "<div id='tresor-body' style='flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 14px;padding-bottom:calc(env(safe-area-inset-bottom,34px)+20px)'>" +
      "<div style='text-align:center;color:#86868B;padding:30px;font-size:14px'>Chargement...</div>" +
    "</div>";
  document.body.appendChild(pn);
  chargerTresorerie();
}

function fermerPanneauTresorerie() {
  var pn = document.getElementById("panneau-tresor");
  if (pn) pn.remove();
  afficherBottomNav("accueil");
}

function chargerTresorerie() {
  var body = document.getElementById("tresor-body");
  if (!body) return;
  db.collection("tresorerie").get().then(function(snap) {
    var data = {};
    snap.forEach(function(doc) { data[doc.id] = doc.data(); });
    // Charger aussi les contrats recurrents
    db.collection("contrats").get().then(function(snapC) {
      var contrats = [];
      snapC.forEach(function(doc) { contrats.push(Object.assign({_id: doc.id}, doc.data())); });
      afficherTresorerie(data, contrats);
    }).catch(function() { afficherTresorerie(data, []); });
  }).catch(function(e) {
    if (body) body.innerHTML = "<div style='text-align:center;color:var(--erreur);padding:20px'>Erreur: " + e.message + "</div>";
  });
}

// Pre-remplir les contrats existants (depuis la liste fournie)
function importerContratsInitiaux() {
  if (!confirm("Ajouter les 9 contrats de la liste (Arcese, ENA 2, DPD, SDC, Mutuelle SMPS, Duhaillier, SCI Epermailles, PIK, Verheyden) ?")) return;
  var contratsAImporter = [
    { client: "Arcese DP World France", montantMensuel: 2232.30, periodicite: "mensuel" },
    { client: "ENA 2 c/o Immobilier Gestion (SCI)", montantMensuel: 574.50, periodicite: "mensuel" },
    { client: "DPD France", montantMensuel: 517.81, periodicite: "mensuel" },
    { client: "SDC Les Capucins c/o Cabinet Montesquieu", montantMensuel: 892.00, periodicite: "mensuel" },
    { client: "Mutuelle SMPS", montantMensuel: 180.00, periodicite: "mensuel" },
    { client: "Duhaillier Cyril", montantMensuel: 72.00, periodicite: "mensuel" },
    { client: "SCI Des Epermailles", montantMensuel: 132.50, periodicite: "trimestriel" },
    { client: "PIK", montantMensuel: 155.00, periodicite: "trimestriel" },
    { client: "Verheyden", montantMensuel: 190.00, periodicite: "trimestriel" }
  ];
  afficherToast("Import en cours...");
  var promesses = contratsAImporter.map(function(ct) {
    return db.collection("contrats").add({
      type: "recurrent",
      periodicite: ct.periodicite,
      client: ct.client,
      montantMensuel: ct.montantMensuel,
      date: new Date().toISOString()
    });
  });
  Promise.all(promesses).then(function() {
    afficherToast("9 contrats importes !");
    chargerTresorerie();
  }).catch(function() {
    afficherToast("Erreur lors de l'import");
  });
}


function afficherTresorerie(data, contrats) {
  var body = document.getElementById("tresor-body");
  if (!body) return;
  body.innerHTML = "";

  TRESOR_USERS.forEach(function(usr) {
    var uid = usr.id;
    var d = data[uid] || { encaissements: [], avances: 0, avancesHisto: [], archives: {} };
    var encaissements = d.encaissements || [];
    // Migration : si avances est un nombre mais pas d'historique, on garde le nombre
    var avancesHisto = d.avancesHisto || [];
    var avances = 0;
    if (avancesHisto.length > 0) {
      avances = avancesHisto.reduce(function(s, a) { return s + (a.montant || 0); }, 0);
    } else {
      avances = d.avances || 0;
    }
    if (avances < 0) avances = 0;
    var archives = d.archives || {};
    // Totaux = encaissements actifs + archives (les archives ne se decomptent pas)
    var tousEnc = encaissements.slice();
    if (archives) {
      Object.keys(archives).forEach(function(an) {
        (archives[an] || []).forEach(function(e) { tousEnc.push(e); });
      });
    }
    var totalEnc = tousEnc.reduce(function(s, e) { return s + (e.valide ? (e.montant || 0) : 0); }, 0);
    var totalEnc2 = tousEnc.reduce(function(s, e) { return s + (e.montant || 0); }, 0);

    var section = document.createElement("div");
    section.style.cssText = "background:var(--blanc);border-radius:16px;padding:16px;margin-bottom:16px";

    section.innerHTML =
      "<div style='display:flex;align-items:center;gap:10px;margin-bottom:12px'>" +
        "<div style='width:36px;height:36px;border-radius:18px;background:linear-gradient(135deg,#F2842C,#E8650A);display:flex;align-items:center;justify-content:center;font-size:16px;color:#FFFFFF;font-weight:700'>" + usr.initiale + "</div>" +
        "<span style='font-size:16px;font-weight:700;color:#1D1D1F'>" + usr.nom + "</span>" +
      "</div>" +
      "<div style='display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:14px'>" +
        "<div style='background:#F5F5F7;border-radius:10px;padding:10px;text-align:center'>" +
          "<div style='font-size:14px;font-weight:700;color:#0071E3'>" + totalEnc2.toFixed(2) + " EUR</div>" +
          "<div style='font-size:9px;color:#86868B;margin-top:2px;text-transform:uppercase;letter-spacing:.05em'>Total facture</div>" +
        "</div>" +
        "<div style='background:#F5F5F7;border-radius:10px;padding:10px;text-align:center'>" +
          "<div style='font-size:14px;font-weight:700;color:#16A34A'>" + totalEnc.toFixed(2) + " EUR</div>" +
          "<div style='font-size:9px;color:#86868B;margin-top:2px;text-transform:uppercase;letter-spacing:.05em'>Encaisse valide</div>" +
        "</div>" +
        "<div style='background:#F5F5F7;border-radius:10px;padding:10px;text-align:center'>" +
          "<div style='font-size:18px;font-weight:700;color:#FF6B35'>" + avances.toFixed(2) + " EUR</div>" +
          "<div style='font-size:10px;color:#86868B;margin-top:2px;text-transform:uppercase;letter-spacing:.05em'>Avances</div>" +
        "</div>" +
      "</div>";

    // \u2500\u2500 Liste encaissements (annee en cours) \u2500\u2500
    var listDiv = document.createElement("div");
    listDiv.style.cssText = "margin-bottom:10px";
    var titleRow = document.createElement("div");
    titleRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:6px";
    var titleEnc = document.createElement("div");
    titleEnc.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--txt-3)";
    titleEnc.textContent = "Encaissements clients";
    titleRow.appendChild(titleEnc);
    // Bouton archives (si des archives existent)
    var anneesArchivees = Object.keys(archives).sort().reverse();
    if (anneesArchivees.length > 0) {
      var btnArch = document.createElement("button");
      btnArch.style.cssText = "background:rgba(100,181,246,.15);border:none;color:var(--bleu);padding:4px 10px;border-radius:12px;font-size:11px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
      btnArch.textContent = "Archives (" + anneesArchivees.length + ")";
      (function(userId, arch) {
        btnArch.onclick = function() { ouvrirArchivesEncaissements(usr.nom, arch, userId, data); };
      })(uid, archives);
      titleRow.appendChild(btnArch);
    }
    listDiv.appendChild(titleRow);

    encaissements.forEach(function(enc, idx) {
      var row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;gap:8px;background:var(--fond);border-radius:8px;padding:8px 10px;margin-bottom:5px";
      // Case de selection pour archivage
      var selBox = document.createElement("button");
      var estSelec = (window._encSelec && window._encSelec[uid] && window._encSelec[uid].indexOf(idx) >= 0);
      selBox.style.cssText = "width:20px;height:20px;border-radius:5px;border:2px solid " + (estSelec ? "var(--bleu)" : "rgba(0,0,0,.12)") + ";background:" + (estSelec ? "var(--bleu)" : "none") + ";cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--blanc)";
      selBox.innerHTML = estSelec ? "&#x2713;" : "";
      (function(userId, i) {
        selBox.onclick = function() {
          if (!window._encSelec) window._encSelec = {};
          if (!window._encSelec[userId]) window._encSelec[userId] = [];
          var p = window._encSelec[userId].indexOf(i);
          if (p >= 0) window._encSelec[userId].splice(p, 1);
          else window._encSelec[userId].push(i);
          chargerTresorerie();
        };
      })(uid, idx);
      row.appendChild(selBox);
      var cb = document.createElement("button");
      cb.style.cssText = "width:22px;height:22px;border-radius:11px;border:2px solid " + (enc.valide ? "var(--succes)" : "rgba(0,0,0,.12)") + ";background:" + (enc.valide ? "var(--succes)" : "none") + ";cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--blanc)";
      cb.innerHTML = enc.valide ? "&#x2713;" : "";
      (function(userId, i, v) {
        cb.onclick = function() {
          var d2 = data[userId] || { encaissements: [], avances: 0 };
          d2.encaissements[i].valide = !v;
          db.collection("tresorerie").doc(userId).set(d2).then(function() { chargerTresorerie(); });
        };
      })(uid, idx, enc.valide);
      var info = document.createElement("div");
      info.style.cssText = "flex:1;min-width:0";
      info.innerHTML = "<div style='font-size:13px;font-weight:600;color:var(--txt);white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" + echapper(enc.client || "") + "</div>" +
        "<div style='font-size:11px;color:#86868B'>" + enc.date + "</div>";
      var mont = document.createElement("div");
      mont.style.cssText = "font-size:14px;font-weight:700;color:" + (enc.valide ? "var(--succes)" : "#AEAEB2") + ";flex-shrink:0";
      mont.textContent = (enc.montant || 0).toFixed(2) + " EUR";
      var bDel = document.createElement("button");
      bDel.style.cssText = "background:rgba(255,59,48,.15);border:none;color:var(--erreur);width:24px;height:24px;border-radius:12px;font-size:14px;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center";
      bDel.innerHTML = "&#x00D7;";
      (function(userId, i) {
        bDel.onclick = function() {
          if (!confirm("Supprimer cet encaissement ?")) return;
          var d2 = data[userId] || { encaissements: [], avances: 0 };
          d2.encaissements.splice(i, 1);
          db.collection("tresorerie").doc(userId).set(d2).then(function() { chargerTresorerie(); });
        };
      })(uid, idx);
      row.appendChild(cb); row.appendChild(info); row.appendChild(mont); row.appendChild(bDel);
      listDiv.appendChild(row);
    });

    // Formulaire ajout encaissement
    var formEnc = document.createElement("div");
    formEnc.style.cssText = "display:flex;gap:6px;margin-top:6px";
    var inpClient = document.createElement("input");
    inpClient.type = "text"; inpClient.placeholder = "Client";
    inpClient.style.cssText = "flex:1;padding:8px 10px;border:1.5px solid rgba(0,0,0,.12);border-radius:8px;background:var(--fond);color:var(--txt);font-size:13px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none";
    var inpMont = document.createElement("input");
    inpMont.type = "number"; inpMont.placeholder = "EUR";
    inpMont.style.cssText = "width:80px;padding:8px 8px;border:1.5px solid rgba(0,0,0,.12);border-radius:8px;background:var(--fond);color:var(--txt);font-size:13px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none";
    var btnAdd = document.createElement("button");
    btnAdd.style.cssText = "background:linear-gradient(135deg,var(--or-2),var(--or));border:none;color:var(--blanc);padding:8px 12px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;flex-shrink:0";
    btnAdd.textContent = "+ Ajouter";
    (function(userId) {
      btnAdd.onclick = function() {
        var client = inpClient.value.trim();
        var montant = parseFloat(inpMont.value);
        if (!client || isNaN(montant) || montant <= 0) { afficherToast("Remplis client et montant"); return; }
        var d2 = data[userId] || { encaissements: [], avances: 0 };
        if (!d2.encaissements) d2.encaissements = [];
        var now = new Date();
        d2.encaissements.push({
          client: client, montant: montant, valide: false,
          date: ("0"+now.getDate()).slice(-2)+"/"+("0"+(now.getMonth()+1)).slice(-2)+"/"+now.getFullYear()
        });
        db.collection("tresorerie").doc(userId).set(d2).then(function() {
          inpClient.value = ""; inpMont.value = ""; chargerTresorerie();
        });
      };
    })(uid);
    formEnc.appendChild(inpClient); formEnc.appendChild(inpMont); formEnc.appendChild(btnAdd);
    listDiv.appendChild(formEnc);

    // Bouton archiver les encaissements selectionnes
    if (encaissements.length > 0) {
      var selec = (window._encSelec && window._encSelec[uid]) ? window._encSelec[uid].slice() : [];
      var nbSelec = selec.length;
      var barArch = document.createElement("div");
      barArch.style.cssText = "display:flex;gap:6px;margin-top:8px";
      var btnArchiver = document.createElement("button");
      btnArchiver.style.cssText = "flex:1;background:rgba(100,181,246,.15);border:1px solid rgba(100,181,246,.3);color:var(--bleu);padding:9px;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
      btnArchiver.textContent = nbSelec > 0 ? ("Archiver la selection (" + nbSelec + ")") : "Archiver (selectionne d'abord)";
      (function(userId, encs) {
        btnArchiver.onclick = function() {
          var sel = (window._encSelec && window._encSelec[userId]) ? window._encSelec[userId].slice() : [];
          if (sel.length === 0) { afficherToast("Coche les encaissements a archiver"); return; }
          var annee = new Date().getFullYear();
          var anneeArch = prompt("Archiver ces " + sel.length + " encaissement(s) sous quelle annee ?", String(annee));
          if (!anneeArch) return;
          anneeArch = anneeArch.trim();
          if (!confirm("Archiver " + sel.length + " encaissement(s) sous '" + anneeArch + "' ? Ils seront retires de la liste active.")) return;
          var d2 = data[userId] || { encaissements: [], avances: 0 };
          if (!d2.archives) d2.archives = {};
          if (!d2.archives[anneeArch]) d2.archives[anneeArch] = [];
          // Trier les index par ordre decroissant pour splice sans decalage
          sel.sort(function(a,b){ return b - a; });
          var aArchiver = [];
          sel.forEach(function(i) {
            if (d2.encaissements[i]) { aArchiver.push(d2.encaissements[i]); d2.encaissements.splice(i, 1); }
          });
          d2.archives[anneeArch] = d2.archives[anneeArch].concat(aArchiver.reverse());
          if (window._encSelec) window._encSelec[userId] = [];
          db.collection("tresorerie").doc(userId).set(d2).then(function() {
            afficherToast(aArchiver.length + " encaissement(s) archive(s) sous " + anneeArch);
            chargerTresorerie();
          });
        };
      })(uid, encaissements);
      barArch.appendChild(btnArchiver);
      // Bouton tout selectionner / deselectionner
      var btnToutSel = document.createElement("button");
      btnToutSel.style.cssText = "background:rgba(255,255,255,.06);border:1px solid rgba(0,0,0,.1);color:var(--txt-3);padding:9px 12px;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;flex-shrink:0";
      btnToutSel.textContent = (nbSelec === encaissements.length && nbSelec > 0) ? "Aucun" : "Tout";
      (function(userId, total) {
        btnToutSel.onclick = function() {
          if (!window._encSelec) window._encSelec = {};
          var cur = window._encSelec[userId] || [];
          if (cur.length === total) { window._encSelec[userId] = []; }
          else { window._encSelec[userId] = []; for (var k = 0; k < total; k++) window._encSelec[userId].push(k); }
          chargerTresorerie();
        };
      })(uid, encaissements.length);
      barArch.appendChild(btnToutSel);
      listDiv.appendChild(barArch);
    }
    section.appendChild(listDiv);

    // \u2500\u2500 Section avances avec historique \u2500\u2500
    var avDiv = document.createElement("div");
    avDiv.style.cssText = "margin-top:4px";
    var avTitleRow = document.createElement("div");
    avTitleRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:6px";
    var titleAv = document.createElement("div");
    titleAv.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--txt-3)";
    titleAv.textContent = "Avances a la societe";
    avTitleRow.appendChild(titleAv);
    // Bouton historique des avances
    if (avancesHisto.length > 0) {
      var btnHistoAv = document.createElement("button");
      btnHistoAv.style.cssText = "background:var(--violet-doux);border:none;color:#FF6B35;padding:4px 10px;border-radius:12px;font-size:11px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
      btnHistoAv.textContent = "Historique (" + avancesHisto.length + ")";
      (function(userId, histo, nom) {
        btnHistoAv.onclick = function() { ouvrirHistoriqueAvances(nom, histo, userId, data); };
      })(uid, avancesHisto, usr.nom);
      avTitleRow.appendChild(btnHistoAv);
    }
    avDiv.appendChild(avTitleRow);

    // Formulaire avances : montant + libelle
    var formAv = document.createElement("div");
    formAv.style.cssText = "display:flex;flex-direction:column;gap:6px;margin-bottom:8px";
    var ligne1 = document.createElement("div");
    ligne1.style.cssText = "display:flex;gap:6px";
    var inpAv = document.createElement("input");
    inpAv.type = "number"; inpAv.placeholder = "Montant EUR (+/-)";
    inpAv.style.cssText = "width:130px;padding:8px 10px;border:1.5px solid rgba(0,0,0,.12);border-radius:8px;background:var(--fond);color:var(--txt);font-size:13px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none";
    var inpLibelle = document.createElement("input");
    inpLibelle.type = "text"; inpLibelle.placeholder = "Motif (ex: achat carburant)";
    inpLibelle.style.cssText = "flex:1;padding:8px 10px;border:1.5px solid rgba(0,0,0,.12);border-radius:8px;background:var(--fond);color:var(--txt);font-size:13px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none";
    ligne1.appendChild(inpAv); ligne1.appendChild(inpLibelle);
    var btnAv = document.createElement("button");
    btnAv.style.cssText = "background:var(--violet);border:none;color:var(--blanc);padding:9px 12px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
    btnAv.textContent = "Enregistrer le mouvement";
    formAv.appendChild(ligne1); formAv.appendChild(btnAv);
    (function(userId, histoActuel) {
      btnAv.onclick = function() {
        var montant = parseFloat(inpAv.value);
        var libelle = inpLibelle.value.trim();
        if (isNaN(montant) || montant === 0) { afficherToast("Entre un montant"); return; }
        if (!libelle) { afficherToast("Indique le motif du mouvement"); return; }
        var d2 = data[userId] || { encaissements: [], avances: 0 };
        if (!d2.avancesHisto) {
          d2.avancesHisto = [];
          // Migration : si un ancien total existe, on le convertit en 1ere entree
          if (d2.avances && d2.avances > 0) {
            d2.avancesHisto.push({ montant: d2.avances, libelle: "Solde initial", date: "-" });
          }
        }
        var now = new Date();
        d2.avancesHisto.push({
          montant: montant, libelle: libelle,
          date: ("0"+now.getDate()).slice(-2)+"/"+("0"+(now.getMonth()+1)).slice(-2)+"/"+now.getFullYear()
        });
        // Recalculer le total
        d2.avances = d2.avancesHisto.reduce(function(s,a){ return s+(a.montant||0); }, 0);
        if (d2.avances < 0) d2.avances = 0;
        db.collection("tresorerie").doc(userId).set(d2).then(function() {
          inpAv.value = ""; inpLibelle.value = ""; chargerTresorerie();
        });
      };
    })(uid, avancesHisto);
    avDiv.appendChild(formAv);
    var avNote = document.createElement("div");
    avNote.style.cssText = "font-size:11px;color:var(--txt-2);text-align:center;margin-top:2px";
    avNote.textContent = "Montant positif = avance ajoutee, negatif = remboursement";
    avDiv.appendChild(avNote);
    section.appendChild(avDiv);
    body.appendChild(section);
  });

  // ===== RUBRIQUE CONTRATS RECURRENTS =====
  if (!contrats) contrats = [];
  var sectionC = document.createElement("div");
  sectionC.style.cssText = "background:var(--blanc);border-radius:16px;padding:16px;margin-bottom:16px";
  var totalMensuelContrats = 0, totalMensuelContratsHT = 0;
  contrats.forEach(function(ct) {
    if (ct.type !== "ponctuel") {
      var m = ct.montantMensuel || 0;
      totalMensuelContrats += m;
      totalMensuelContratsHT += montantHT(m, tauxTVA(ct.client));
    }
  });
  var totalAnnuelContrats = totalMensuelContrats * 12;
  var totalAnnuelContratsHT = totalMensuelContratsHT * 12;
  var totalPonctuels = 0, totalPonctuelsHT = 0;
  contrats.forEach(function(ct) {
    if (ct.type === "ponctuel") {
      var m = ct.montant || 0;
      totalPonctuels += m;
      totalPonctuelsHT += montantHT(m, tauxTVA(ct.libelle));
    }
  });

  sectionC.innerHTML =
    "<div style='display:flex;align-items:center;gap:10px;margin-bottom:14px'>" +
      "<div style='width:36px;height:36px;border-radius:18px;background:linear-gradient(135deg,#0071E3,#3A6FD8);display:flex;align-items:center;justify-content:center;font-size:16px;color:#FFFFFF'>\u21BB</div>" +
      "<span style='font-size:16px;font-weight:700;color:#1D1D1F'>Contrats recurrents</span>" +
    "</div>";

  var listeC = document.createElement("div");
  var titreM = document.createElement("div");
  titreM.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--txt-3);margin-bottom:8px";
  titreM.textContent = "Contrats";
  listeC.appendChild(titreM);
  // Bouton import initial (si aucun contrat recurrent)
  if (contrats.filter(function(ct){ return ct.type !== "ponctuel"; }).length === 0) {
    var btnImport = document.createElement("button");
    btnImport.style.cssText = "width:100%;padding:10px;border-radius:8px;background:rgba(62,138,90,.15);border:1px solid rgba(62,138,90,.3);color:var(--violet-2);font-size:12px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;margin-bottom:8px";
    btnImport.textContent = "Importer mes 9 contrats existants";
    btnImport.onclick = importerContratsInitiaux;
    listeC.appendChild(btnImport);
  }

  contrats.filter(function(ct){ return ct.type !== "ponctuel"; }).forEach(function(ct) {
    var row = document.createElement("div");
    row.style.cssText = "display:flex;align-items:center;gap:8px;background:var(--fond);border-radius:8px;padding:10px 12px;margin-bottom:5px";
    var info = document.createElement("div");
    info.style.cssText = "flex:1;min-width:0";
    var mensuel = ct.montantMensuel || 0;
    var estTrim = ct.periodicite === "trimestriel";
    var tvaCt = tauxTVA(ct.client);
    var mensuelHT = montantHT(mensuel, tvaCt);
    var ligneMontant;
    if (estTrim) {
      ligneMontant = (mensuel * 3).toFixed(2) + " EUR TTC/trim \u00B7 " + (mensuel * 12).toFixed(2) + " TTC/an";
    } else {
      ligneMontant = mensuel.toFixed(2) + " EUR TTC/mois \u00B7 " + (mensuel * 12).toFixed(2) + " TTC/an";
    }
    var ligneHT = mensuelHT.toFixed(2) + " EUR HT/mois \u00B7 " + (mensuelHT * 12).toFixed(2) + " HT/an (TVA " + Math.round(tvaCt*100) + "%)";
    var badge = estTrim ? "<span style='font-size:9px;font-weight:700;color:var(--violet-2);background:rgba(62,138,90,.15);padding:1px 6px;border-radius:6px;margin-left:6px'>TRIM</span>" : "";
    info.innerHTML = "<div style='font-size:14px;font-weight:600;color:var(--txt);white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" + echapper(ct.client || "") + badge + "</div>" +
      "<div style='font-size:11px;color:#86868B;margin-top:2px'>" + ligneMontant + "</div>" +
      "<div style='font-size:11px;color:#16A34A;margin-top:1px;font-weight:600'>" + ligneHT + "</div>";
    var bDel = document.createElement("button");
    bDel.style.cssText = "background:rgba(255,59,48,.15);border:none;color:var(--erreur);width:26px;height:26px;border-radius:13px;font-size:14px;cursor:pointer;flex-shrink:0";
    bDel.innerHTML = "&#x00D7;";
    (function(id) {
      bDel.onclick = function() {
        if (!confirm("Supprimer ce contrat ?")) return;
        db.collection("contrats").doc(id).delete().then(function(){ chargerTresorerie(); }).catch(function(){});
      };
    })(ct._id);
    row.appendChild(info); row.appendChild(bDel);
    listeC.appendChild(row);
  });

  // Formulaire ajout contrat (avec choix mensuel/trimestriel)
  var formWrap = document.createElement("div");
  formWrap.style.cssText = "margin-top:8px;margin-bottom:14px";
  var formC = document.createElement("div");
  formC.style.cssText = "display:flex;gap:6px;margin-bottom:6px";
  var inpClientC = document.createElement("input");
  inpClientC.type = "text"; inpClientC.placeholder = "Nom du client";
  inpClientC.style.cssText = "flex:1;padding:8px 10px;border:1.5px solid rgba(0,0,0,.12);border-radius:8px;background:var(--fond);color:var(--txt);font-size:13px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none";
  var inpMontC = document.createElement("input");
  inpMontC.type = "number"; inpMontC.placeholder = "Montant";
  inpMontC.style.cssText = "width:85px;padding:8px 8px;border:1.5px solid rgba(0,0,0,.12);border-radius:8px;background:var(--fond);color:var(--txt);font-size:13px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none";
  formC.appendChild(inpClientC); formC.appendChild(inpMontC);
  formWrap.appendChild(formC);
  // Ligne 2 : choix periodicite + bouton
  var formC2 = document.createElement("div");
  formC2.style.cssText = "display:flex;gap:6px";
  var selPeriode = document.createElement("select");
  selPeriode.style.cssText = "flex:1;padding:8px 10px;border:1.5px solid rgba(0,0,0,.12);border-radius:8px;background:var(--fond);color:var(--txt);font-size:13px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none";
  selPeriode.innerHTML = "<option value='mensuel'>Montant mensuel</option><option value='trimestriel'>Montant trimestriel</option>";
  formC2.appendChild(selPeriode);
  var btnAddC = document.createElement("button");
  btnAddC.style.cssText = "background:linear-gradient(135deg,var(--bleu),#3A6FD8);border:none;color:var(--blanc);padding:8px 16px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;flex-shrink:0";
  btnAddC.textContent = "+ Ajouter";
  btnAddC.onclick = function() {
    var client = inpClientC.value.trim();
    var montant = parseFloat(inpMontC.value);
    if (!client || isNaN(montant) || montant <= 0) { afficherToast("Remplis client et montant"); return; }
    var periodicite = selPeriode.value;
    var montantMensuel = (periodicite === "trimestriel") ? (montant / 3) : montant;
    db.collection("contrats").add({ type: "recurrent", periodicite: periodicite, client: client, montantMensuel: montantMensuel, date: new Date().toISOString() }).then(function() {
      afficherToast("Contrat ajoute"); chargerTresorerie();
    }).catch(function(){ afficherToast("Erreur"); });
  };
  formC2.appendChild(btnAddC);
  formWrap.appendChild(formC2);
  listeC.appendChild(formWrap);

  // Montants ponctuels
  var titreP = document.createElement("div");
  titreP.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--txt-3);margin-bottom:8px";
  titreP.textContent = "Montants ponctuels";
  listeC.appendChild(titreP);

  contrats.filter(function(ct){ return ct.type === "ponctuel"; }).forEach(function(ct) {
    var row = document.createElement("div");
    row.style.cssText = "display:flex;align-items:center;gap:8px;background:var(--fond);border-radius:8px;padding:10px 12px;margin-bottom:5px";
    var info = document.createElement("div");
    info.style.cssText = "flex:1;min-width:0";
    var tvaP = tauxTVA(ct.libelle);
    var montantPHT = montantHT(ct.montant||0, tvaP);
    info.innerHTML = "<div style='font-size:14px;font-weight:600;color:var(--txt)'>" + echapper(ct.libelle || "Divers") + "</div>" +
      "<div style='font-size:11px;color:#86868B;margin-top:2px'>" + (ct.montant||0).toFixed(2) + " EUR TTC \u00B7 " + echapper(ct.periode || "") + "</div>" +
      "<div style='font-size:11px;color:#16A34A;margin-top:1px;font-weight:600'>" + montantPHT.toFixed(2) + " EUR HT (TVA " + Math.round(tvaP*100) + "%)</div>";
    var bDel = document.createElement("button");
    bDel.style.cssText = "background:rgba(255,59,48,.15);border:none;color:var(--erreur);width:26px;height:26px;border-radius:13px;font-size:14px;cursor:pointer;flex-shrink:0";
    bDel.innerHTML = "&#x00D7;";
    (function(id) {
      bDel.onclick = function() {
        if (!confirm("Supprimer ce montant ?")) return;
        db.collection("contrats").doc(id).delete().then(function(){ chargerTresorerie(); }).catch(function(){});
      };
    })(ct._id);
    row.appendChild(info); row.appendChild(bDel);
    listeC.appendChild(row);
  });

  var formP = document.createElement("div");
  formP.style.cssText = "display:flex;gap:6px;margin-top:6px;margin-bottom:6px";
  var inpLibP = document.createElement("input");
  inpLibP.type = "text"; inpLibP.placeholder = "Libelle (ex: prime)";
  inpLibP.style.cssText = "flex:1;padding:8px 10px;border:1.5px solid rgba(0,0,0,.12);border-radius:8px;background:var(--fond);color:var(--txt);font-size:13px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none";
  var inpMontP = document.createElement("input");
  inpMontP.type = "number"; inpMontP.placeholder = "EUR";
  inpMontP.style.cssText = "width:80px;padding:8px 8px;border:1.5px solid rgba(0,0,0,.12);border-radius:8px;background:var(--fond);color:var(--txt);font-size:13px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none";
  var btnAddP = document.createElement("button");
  btnAddP.style.cssText = "background:rgba(91,141,239,.85);border:none;color:var(--blanc);padding:8px 12px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;flex-shrink:0";
  btnAddP.textContent = "+ Ajouter";
  btnAddP.onclick = function() {
    var lib = inpLibP.value.trim();
    var montant = parseFloat(inpMontP.value);
    if (!lib || isNaN(montant) || montant === 0) { afficherToast("Remplis libelle et montant"); return; }
    var now = new Date();
    var periode = ("0"+(now.getMonth()+1)).slice(-2) + "/" + now.getFullYear();
    db.collection("contrats").add({ type: "ponctuel", libelle: lib, montant: montant, periode: periode, annee: now.getFullYear(), mois: now.getMonth(), date: now.toISOString() }).then(function() {
      afficherToast("Montant ajoute"); chargerTresorerie();
    }).catch(function(){ afficherToast("Erreur"); });
  };
  formP.appendChild(inpLibP); formP.appendChild(inpMontP); formP.appendChild(btnAddP);
  listeC.appendChild(formP);

  sectionC.appendChild(listeC);

  var totalRub = document.createElement("div");
  totalRub.style.cssText = "margin-top:12px;padding-top:12px;border-top:1px solid rgba(0,0,0,.1)";
  totalRub.innerHTML =
    "<div style='display:flex;justify-content:space-between;margin-bottom:4px'><span style='font-size:12px;color:#86868B'>Contrats (annuel)</span><span style='font-size:12px;color:#86868B'>" + totalAnnuelContrats.toFixed(2) + " TTC</span></div>" +
    "<div style='display:flex;justify-content:space-between;margin-bottom:4px'><span style='font-size:12px;color:#86868B'>Contrats HT (annuel)</span><span style='font-size:13px;font-weight:600;color:#16A34A'>" + totalAnnuelContratsHT.toFixed(2) + " HT</span></div>" +
    "<div style='display:flex;justify-content:space-between;margin-bottom:4px'><span style='font-size:12px;color:#86868B'>Ponctuels</span><span style='font-size:12px;color:#86868B'>" + totalPonctuels.toFixed(2) + " TTC</span></div>" +
    "<div style='display:flex;justify-content:space-between;margin-bottom:8px'><span style='font-size:12px;color:#86868B'>Ponctuels HT</span><span style='font-size:13px;font-weight:600;color:#16A34A'>" + totalPonctuelsHT.toFixed(2) + " HT</span></div>" +
    "<div style='display:flex;justify-content:space-between;align-items:center;background:rgba(47,107,69,.12);border-radius:10px;padding:12px'><span style='font-size:12px;font-weight:700;color:#3E8A5A;text-transform:uppercase;letter-spacing:.04em'>Total recurrents HT</span><span style='font-size:18px;font-weight:700;color:#3E8A5A'>" + (totalAnnuelContratsHT + totalPonctuelsHT).toFixed(2) + " EUR</span></div>";
  sectionC.appendChild(totalRub);
  body.appendChild(sectionC);


}

function ouvrirHistoriqueAvances(nom, histo, userId, data) {
  var pop = document.createElement("div");
  pop.id = "popup-histo-avances";
  pop.style.cssText = "position:fixed;inset:0;z-index:9999999;background:rgba(0,0,0,.8);display:flex;align-items:flex-end;justify-content:center;font-family:-apple-system,sans-serif";
  var box = document.createElement("div");
  box.style.cssText = "background:var(--blanc);border-radius:20px 20px 0 0;width:100%;max-width:430px;max-height:80vh;display:flex;flex-direction:column;padding-bottom:calc(env(safe-area-inset-bottom,34px)+10px)";
  var hdr = document.createElement("div");
  hdr.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:18px 18px 14px;flex-shrink:0";
  hdr.innerHTML = "<div><div style='font-size:17px;font-weight:700;color:var(--blanc)'>Historique des avances</div><div style='font-size:12px;color:var(--txt-3);margin-top:2px'>" + echapper(nom) + "</div></div>";
  var btnX = document.createElement("button");
  btnX.style.cssText = "background:rgba(255,255,255,.1);border:none;color:var(--blanc);width:30px;height:30px;border-radius:15px;font-size:18px;cursor:pointer";
  btnX.innerHTML = "&#x00D7;";
  btnX.onclick = function() { pop.remove(); };
  hdr.appendChild(btnX);
  box.appendChild(hdr);
  var list = document.createElement("div");
  list.style.cssText = "flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 16px 16px";
  var total = 0;
  // Afficher du plus recent au plus ancien
  for (var i = histo.length - 1; i >= 0; i--) {
    var a = histo[i];
    total += (a.montant || 0);
    var row = document.createElement("div");
    row.style.cssText = "display:flex;align-items:center;gap:10px;background:var(--fond);border-radius:10px;padding:12px;margin-bottom:6px";
    var pos = (a.montant || 0) >= 0;
    var ic = document.createElement("div");
    ic.style.cssText = "width:32px;height:32px;border-radius:16px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700;background:" + (pos ? "rgba(76,217,100,.15)" : "rgba(255,59,48,.15)") + ";color:" + (pos ? "var(--succes)" : "var(--erreur)");
    ic.textContent = pos ? "+" : "-";
    var inf = document.createElement("div");
    inf.style.cssText = "flex:1;min-width:0";
    inf.innerHTML = "<div style='font-size:14px;font-weight:600;color:var(--txt)'>" + echapper(a.libelle || "Mouvement") + "</div><div style='font-size:11px;color:var(--txt-3);margin-top:2px'>" + echapper(a.date || "-") + "</div>";
    var mt = document.createElement("div");
    mt.style.cssText = "font-size:15px;font-weight:700;flex-shrink:0;color:" + (pos ? "var(--succes)" : "var(--erreur)");
    mt.textContent = (pos ? "+" : "") + (a.montant || 0).toFixed(2) + " EUR";
    var bDel = document.createElement("button");
    bDel.style.cssText = "background:rgba(255,59,48,.12);border:none;color:var(--erreur);width:26px;height:26px;border-radius:13px;font-size:14px;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center";
    bDel.innerHTML = "&#x00D7;";
    (function(index) {
      bDel.onclick = function() {
        if (!confirm("Supprimer ce mouvement ?")) return;
        var d2 = data[userId];
        d2.avancesHisto.splice(index, 1);
        d2.avances = d2.avancesHisto.reduce(function(s,x){ return s+(x.montant||0); }, 0);
        if (d2.avances < 0) d2.avances = 0;
        db.collection("tresorerie").doc(userId).set(d2).then(function() {
          pop.remove(); chargerTresorerie();
        });
      };
    })(i);
    row.appendChild(ic); row.appendChild(inf); row.appendChild(mt); row.appendChild(bDel);
    list.appendChild(row);
  }
  // Total
  var totRow = document.createElement("div");
  totRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;background:var(--violet-doux);border-radius:10px;padding:14px;margin-top:8px";
  totRow.innerHTML = "<span style='font-size:13px;font-weight:700;color:#FF6B35;text-transform:uppercase;letter-spacing:.05em'>Total avances</span><span style='font-size:18px;font-weight:700;color:#FF6B35'>" + total.toFixed(2) + " EUR</span>";
  list.appendChild(totRow);
  box.appendChild(list);
  pop.appendChild(box);
  pop.onclick = function(e) { if (e.target === pop) pop.remove(); };
  document.body.appendChild(pop);
}

function ouvrirArchivesEncaissements(nom, archives, userId, data) {
  var pop = document.createElement("div");
  pop.id = "popup-archives-enc";
  pop.style.cssText = "position:fixed;inset:0;z-index:9999999;background:rgba(0,0,0,.8);display:flex;align-items:flex-end;justify-content:center;font-family:-apple-system,sans-serif";
  var box = document.createElement("div");
  box.style.cssText = "background:var(--blanc);border-radius:20px 20px 0 0;width:100%;max-width:430px;max-height:82vh;display:flex;flex-direction:column;padding-bottom:calc(env(safe-area-inset-bottom,34px)+10px)";
  var hdr = document.createElement("div");
  hdr.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:18px 18px 14px;flex-shrink:0";
  hdr.innerHTML = "<div><div style='font-size:17px;font-weight:700;color:var(--blanc)'>Encaissements archives</div><div style='font-size:12px;color:var(--txt-3);margin-top:2px'>" + echapper(nom) + "</div></div>";
  var btnX = document.createElement("button");
  btnX.style.cssText = "background:rgba(255,255,255,.1);border:none;color:var(--blanc);width:30px;height:30px;border-radius:15px;font-size:18px;cursor:pointer";
  btnX.innerHTML = "&#x00D7;";
  btnX.onclick = function() { pop.remove(); };
  hdr.appendChild(btnX);
  box.appendChild(hdr);
  var list = document.createElement("div");
  list.style.cssText = "flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 16px 16px";
  var annees = Object.keys(archives).sort().reverse();
  annees.forEach(function(annee) {
    var encs = archives[annee] || [];
    var totalAnnee = encs.reduce(function(s,e){ return s+(e.montant||0); }, 0);
    var anneeHdr = document.createElement("button");
    anneeHdr.style.cssText = "width:100%;display:flex;align-items:center;justify-content:space-between;background:var(--fond);border:none;border-radius:10px;padding:13px 14px;margin-bottom:6px;cursor:pointer;font-family:-apple-system,sans-serif";
    anneeHdr.innerHTML = "<span style='font-size:15px;font-weight:700;color:var(--txt)'>" + echapper(annee) + " <span style='font-size:11px;color:var(--txt-3);font-weight:400'>(" + encs.length + ")</span></span><span style='font-size:14px;font-weight:700;color:var(--bleu)'>" + totalAnnee.toFixed(2) + " EUR</span>";
    var detail = document.createElement("div");
    detail.style.cssText = "display:none;margin-bottom:8px";
    encs.forEach(function(e, encIdx) {
      var r = document.createElement("div");
      r.style.cssText = "display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.03);border-radius:8px;padding:8px 10px;margin-bottom:4px";
      var infoHtml = "<div style='flex:1;min-width:0'><div style='font-size:13px;font-weight:600;color:var(--txt);white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" + echapper(e.client||"") + "</div><div style='font-size:11px;color:var(--txt-3)'>" + echapper(e.date||"") + "</div></div>" +
        "<div style='font-size:14px;font-weight:700;color:" + (e.valide?"#16A34A":"#AEAEB2") + "'>" + (e.montant||0).toFixed(2) + " EUR</div>";
      var infoDiv = document.createElement("div");
      infoDiv.style.cssText = "display:flex;align-items:center;gap:8px;flex:1;min-width:0";
      infoDiv.innerHTML = infoHtml;
      r.appendChild(infoDiv);
      // Bouton desarchiver une seule ligne
      var bUn = document.createElement("button");
      bUn.style.cssText = "background:rgba(76,217,100,.15);border:none;color:var(--succes);padding:5px 10px;border-radius:12px;font-size:11px;font-weight:600;cursor:pointer;flex-shrink:0;font-family:-apple-system,sans-serif";
      bUn.textContent = "Restaurer";
      (function(an, i) {
        bUn.onclick = function() {
          if (!confirm("Remettre cet encaissement dans la liste active ?")) return;
          var d2 = data[userId] || { encaissements: [], avances: 0, archives: {} };
          if (!d2.encaissements) d2.encaissements = [];
          if (!d2.archives || !d2.archives[an]) return;
          var item = d2.archives[an].splice(i, 1)[0];
          if (item) d2.encaissements.push(item);
          if (d2.archives[an].length === 0) delete d2.archives[an];
          db.collection("tresorerie").doc(userId).set(d2).then(function() {
            afficherToast("Encaissement restaure");
            pop.remove();
            chargerTresorerie();
          });
        };
      })(annee, encIdx);
      r.appendChild(bUn);
      detail.appendChild(r);
    });
    // Bouton desarchiver toute l'annee
    var btnDesarch = document.createElement("button");
    btnDesarch.style.cssText = "width:100%;background:rgba(76,217,100,.12);border:1px solid rgba(76,217,100,.3);color:var(--succes);padding:9px;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;margin-bottom:8px";
    btnDesarch.textContent = "Tout restaurer dans la liste (" + annee + ")";
    (function(an) {
      btnDesarch.onclick = function() {
        if (!confirm("Remettre les " + (archives[an]||[]).length + " encaissement(s) de " + an + " dans la liste active ?")) return;
        var d2 = data[userId] || { encaissements: [], avances: 0, archives: {} };
        if (!d2.encaissements) d2.encaissements = [];
        if (!d2.archives || !d2.archives[an]) return;
        d2.encaissements = d2.encaissements.concat(d2.archives[an]);
        delete d2.archives[an];
        db.collection("tresorerie").doc(userId).set(d2).then(function() {
          afficherToast("Annee " + an + " restauree");
          pop.remove();
          chargerTresorerie();
        });
      };
    })(annee);
    detail.appendChild(btnDesarch);
    (function(det) {
      anneeHdr.onclick = function() { det.style.display = det.style.display === "none" ? "block" : "none"; };
    })(detail);
    list.appendChild(anneeHdr);
    list.appendChild(detail);
  });
  box.appendChild(list);
  pop.appendChild(box);
  pop.onclick = function(e) { if (e.target === pop) pop.remove(); };
  document.body.appendChild(pop);
}





// === RECAP MENSUEL (a s'envoyer ou montrer a Guillaume) ===
function genererRecapMensuel() {
  var now = new Date();
  var moisNoms = ["Janvier","Fevrier","Mars","Avril","Mai","Juin","Juillet","Aout","Septembre","Octobre","Novembre","Decembre"];
  var moisCourant = now.getMonth();
  var anneeCourante = now.getFullYear();
  var moisNom = moisNoms[moisCourant];

  Promise.all([
    db.collection("devis").get(),
    db.collection("contrats").get(),
    db.collection("tresorerie").get()
  ]).then(function(res) {
    var snapD = res[0], snapC = res[1], snapT = res[2];

    // Devis valides du mois (allocatedTo)
    var devisValidesMois = 0, nbDevisValides = 0;
    snapD.forEach(function(doc){
      var d = doc.data();
      if (!d.allocatedTo) return;
      var ts = new Date(d.timestamp || 0);
      if (ts.getMonth() === moisCourant && ts.getFullYear() === anneeCourante) {
        devisValidesMois += (d.totalTTC || 0);
        nbDevisValides++;
      }
    });

    // Encaissements du mois par personne (net)
    var encMoisAlex = 0, encMoisGuil = 0;
    snapT.forEach(function(doc){
      var d = doc.data();
      var estAlex = (doc.id === "alex");
      var tousEnc = [];
      (d.encaissements || []).forEach(function(e){ tousEnc.push(e); });
      if (d.archives) { Object.keys(d.archives).forEach(function(an){ (d.archives[an]||[]).forEach(function(e){ tousEnc.push(e); }); }); }
      tousEnc.forEach(function(e){
        var parts = (e.date || "").split("/");
        if (parts.length === 3 && parseInt(parts[1],10)-1 === moisCourant && parseInt(parts[2],10) === anneeCourante) {
          if (estAlex) encMoisAlex += (e.montant||0); else encMoisGuil += (e.montant||0);
        }
      });
    });

    // Contrats Crea (equivalent mensuel HT)
    var contratsMensuelHT = 0, nbContrats = 0;
    snapC.forEach(function(doc){
      var ct = doc.data();
      if (ct.type === "ponctuel") return;
      contratsMensuelHT += montantHT(ct.montantMensuel||0, tauxTVA(ct.client));
      nbContrats++;
    });

    var caMoisTotal = encMoisAlex + encMoisGuil + contratsMensuelHT;

    // Construire le HTML du recap
    var h = "<!DOCTYPE html><html><head><meta charset='UTF-8'><title>Recap " + moisNom + " " + anneeCourante + "<\/title>";
    h += "<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Arial,Helvetica,sans-serif;color:#111116;font-size:13px;padding:28px 30px}@page{size:A4;margin:12mm}@media print{html{-webkit-print-color-adjust:exact;print-color-adjust:exact}}<\/style><\/head><body>";
    // En-tete
    h += "<div style='display:flex;justify-content:space-between;align-items:flex-start'>";
    h += "<div><div style='font-size:22px;font-weight:800;color:#111116'>" + echapper(SOCIETE_NOM.toUpperCase()) + "</div>";
    h += "<div style='font-size:10px;color:#2F6B45;font-weight:700;letter-spacing:2px;text-transform:uppercase;margin-top:2px'>Recap mensuel</div></div>";
    h += "<div style='text-align:right'><div style='font-size:24px;font-weight:800;background:linear-gradient(120deg,#F2842C,#2F6B45);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:#F2842C'>" + moisNom + "</div>";
    h += "<div style='font-size:12px;color:#86868B;margin-top:2px'>" + anneeCourante + "</div></div></div>";
    h += "<div style='height:3px;background:linear-gradient(90deg,#F2842C,#3E8A5A 60%,#2F6B45);border-radius:2px;margin:14px 0 20px'></div>";

    // Bloc CA total
    h += "<div style='background:linear-gradient(120deg,#F2842C,#2F6B45);border-radius:12px;padding:20px;color:#FFFFFF;margin-bottom:20px'>";
    h += "<div style='font-size:12px;text-transform:uppercase;letter-spacing:1px;opacity:.9'>Chiffre d'affaires du mois</div>";
    h += "<div style='font-size:32px;font-weight:800;margin-top:4px'>" + Math.round(caMoisTotal).toLocaleString('fr-FR') + " EUR</div></div>";

    // Detail par source
    h += "<div style='font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#86868B;margin-bottom:10px'>Detail par source</div>";
    h += "<table style='width:100%;border-collapse:collapse;margin-bottom:20px'>";
    var lignes = [
      ["Alexandre (EI)", encMoisAlex, "#F2842C"],
      ["Guillaume (EI)", encMoisGuil, "#E8650A"],
      ["Contrats ECO SERVIZI (HT/mois)", contratsMensuelHT, "#2F6B45"]
    ];
    lignes.forEach(function(l){
      h += "<tr style='border-bottom:1px solid rgba(0,0,0,.08)'>";
      h += "<td style='padding:10px 4px'><span style='display:inline-block;width:10px;height:10px;border-radius:3px;background:" + l[2] + ";margin-right:8px'></span>" + l[0] + "</td>";
      h += "<td style='padding:10px 4px;text-align:right;font-weight:700'>" + l[1].toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}) + " EUR</td></tr>";
    });
    h += "</table>";

    // Indicateurs
    h += "<div style='display:flex;gap:12px;margin-bottom:20px'>";
    h += "<div style='flex:1;border:1px solid rgba(0,0,0,.08);border-radius:12px;padding:14px;text-align:center'><div style='font-size:26px;font-weight:800;color:#F2842C'>" + nbDevisValides + "</div><div style='font-size:11px;color:#86868B;margin-top:2px'>Devis valides</div></div>";
    h += "<div style='flex:1;border:1px solid rgba(0,0,0,.08);border-radius:12px;padding:14px;text-align:center'><div style='font-size:26px;font-weight:800;color:#2F6B45'>" + nbContrats + "</div><div style='font-size:11px;color:#86868B;margin-top:2px'>Contrats actifs</div></div>";
    h += "<div style='flex:1;border:1px solid rgba(0,0,0,.08);border-radius:12px;padding:14px;text-align:center'><div style='font-size:20px;font-weight:800;color:#111116'>" + Math.round(devisValidesMois).toLocaleString('fr-FR') + "</div><div style='font-size:11px;color:#86868B;margin-top:2px'>EUR devis valides</div></div>";
    h += "</div>";

    h += "<div style='border-top:1px solid #ddd;padding-top:12px;text-align:center;font-size:10px;color:#aaa'>Genere le " + now.toLocaleDateString('fr-FR') + " - " + echapper(SOCIETE_NOM) + "</div>";
    h += "<\/body><\/html>";

    // Afficher dans un overlay avec bouton imprimer
    var overlay = document.createElement("div");
    overlay.style.cssText = "position:fixed;inset:0;z-index:9999999;background:#F5F5F7;display:flex;flex-direction:column";
    var barre = document.createElement("div");
    barre.style.cssText = "display:flex;align-items:center;gap:10px;padding:14px 16px;padding-top:calc(env(safe-area-inset-top,44px) + 8px);background:linear-gradient(135deg,#18181F,#111116)";
    var btnF = document.createElement("button");
    btnF.style.cssText = "background:rgba(255,255,255,.1);border:none;color:#FFFFFF;padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
    btnF.textContent = "Fermer";
    btnF.onclick = function(){ overlay.remove(); };
    var titre = document.createElement("div");
    titre.style.cssText = "flex:1;color:#FFFFFF;font-size:15px;font-weight:700";
    titre.textContent = "Recap " + moisNom;
    var btnPrint = document.createElement("button");
    btnPrint.style.cssText = "background:linear-gradient(135deg,#F2842C,#E8650A);border:none;color:#18181F;padding:6px 14px;border-radius:20px;font-size:13px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif;white-space:nowrap";
    btnPrint.textContent = "PDF / Envoyer";
    btnPrint.onclick = function(){ var fr = document.getElementById("iframe-recap"); if (fr && fr.contentWindow) fr.contentWindow.print(); };
    barre.appendChild(btnF); barre.appendChild(titre); barre.appendChild(btnPrint);
    var iframe = document.createElement("iframe");
    iframe.id = "iframe-recap";
    iframe.style.cssText = "flex:1;border:none;width:100%;background:#FFFFFF";
    iframe.srcdoc = h;
    overlay.appendChild(barre); overlay.appendChild(iframe);
    document.body.appendChild(overlay);
  }).catch(function(e){
    afficherToast("Erreur recap: " + e.message);
  });
}

function voirDevisPDF(d) {
  var snap = d.snapshot || {};
  var num = d.num || "001";
  var date = d.date || "";
  var nom = d.client || "";
  var adresse = d.adresse || "";
  var email = d.email || "";
  var tel = d.tel || "";
  var ht = d.totalHT || 0;
  var ttc = d.totalTTC || 0;
  var tva = ttc - ht;
  var lignesHTML = "";
  if (snap.rangees && snap.rangees.length > 0) {
    // Devis multi-lignes : on reconstitue chaque ligne telle que saisie
    for (var ri = 0; ri < snap.rangees.length; ri++) {
      var bg = ri % 2 === 0 ? "#FFFFFF" : "#F7F4F0";
      lignesHTML += "<tr style='background:" + bg + "'><td style='padding:8px 12px;font-size:12px'>" + echapper(snap.rangees[ri].label || "") + "</td><td style='padding:8px 12px;text-align:right;font-weight:600;font-size:12px;white-space:nowrap'>" + (snap.rangees[ri].total || 0).toFixed(2) + " EUR</td></tr>";
    }
  } else {
    // Ancien devis (sans lignes sauvegardees) : une seule ligne avec le total
    var prests = snap.prests || [];
    var labelPrest = prests.map(function(p) { return nomPrests[p] || p; });
    if (snap.autre && snap.autreTexte) labelPrest.push(snap.autreTexte);
    var label = labelPrest.length > 0 ? labelPrest.join(", ") : "Prestation";
    if (snap.designation) label = label + " - " + snap.designation;
    lignesHTML = "<tr style='background:#FFFFFF'><td style='padding:8px 12px;font-size:12px'>" + echapper(label) + "</td><td style='padding:8px 12px;text-align:right;font-weight:600;font-size:12px;white-space:nowrap'>" + ht.toFixed(2) + " EUR</td></tr>";
  }
  var html = "<!DOCTYPE html><html><head><meta charset='UTF-8'>";
  html += "<title>Devis " + echapper(num) + "<\/title>";
  html += "<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Arial,Helvetica,sans-serif;color:#1C1C1E;font-size:13px;padding:28px 30px}@page{size:A4;margin:10mm 10mm 0 10mm}@media print{body{padding:0}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}}<\/style><\/head><body>";
  html += "<div style='display:flex;justify-content:space-between;align-items:flex-start'>";
  html += LOGO_DEVIS_IMG;
  html += "<div style='text-align:right'><div style='font-size:28px;font-weight:800;letter-spacing:1px;background:linear-gradient(120deg,#F2842C,#2F6B45);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:#F2842C'>DEVIS</div>";
  html += "<div style='font-size:11px;color:#86868B;margin-top:4px'>N&deg; " + echapper(num) + "</div>";
  html += "<div style='font-size:11px;color:#86868B'>Date : " + echapper(date) + "</div></div></div>";
  html += "<div style='height:3px;background:linear-gradient(90deg,#F2842C 0%,#3E8A5A 60%,#2F6B45 100%);border-radius:2px;margin:12px 0'></div>";
  html += "<div style='display:flex;justify-content:space-between;gap:16px;margin-bottom:16px'>";
  html += "<div><div style='font-size:13px;font-weight:700;margin-bottom:3px'>ECO SERVIZI</div>";
  html += "<div style='font-size:10px;color:#6E6E73;line-height:1.8'>";
  html += "<div style='background:#F7F4F0;border-radius:8px;padding:12px 14px;min-width:185px'>";
  html += "<div style='font-size:9px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#86868B;margin-bottom:5px'>Client</div>";
  if (nom) html += "<div style='font-size:13px;font-weight:700;margin-bottom:2px'>" + echapper(nom) + "</div>";
  if (adresse) html += "<div style='font-size:11px;color:#6E6E73'>" + echapper(adresse) + "</div>";
  if (email) html += "<div style='font-size:11px;color:#6E6E73'>" + echapper(email) + "</div>";
  if (tel) html += "<div style='font-size:11px;color:#6E6E73'>" + echapper(tel) + "</div>";
  html += "</div></div>";
  html += "<table style='width:100%;border-collapse:collapse;margin-bottom:16px'>";
  html += "<thead><tr style='background:#F2842C'><th style='padding:8px 12px;text-align:left;color:#FFFFFF;font-size:11px;font-weight:600'>Designation</th><th style='padding:8px 12px;text-align:right;color:#FFFFFF;font-size:11px;font-weight:600'>Montant HT</th></tr></thead>";
  html += "<tbody>" + lignesHTML + "</tbody></table>";
  html += "<div style='display:flex;justify-content:flex-end;margin-bottom:18px'>";
  html += "<div style='width:220px;border:1px solid rgba(0,0,0,.08);border-radius:8px;overflow:hidden'>";
  html += "<div style='display:flex;justify-content:space-between;padding:8px 14px;border-bottom:.5px solid rgba(0,0,0,.08);font-size:13px'><span style='color:#6E6E73'>Total HT</span><span style='font-weight:600'>" + ht.toFixed(2) + " EUR</span></div>";
  html += "<div style='display:flex;justify-content:space-between;padding:8px 14px;border-bottom:.5px solid rgba(0,0,0,.08);font-size:13px'><span style='color:#6E6E73'>TVA (20%)</span><span style='font-weight:600'>" + tva.toFixed(2) + " EUR</span></div>";
  html += "<div style='display:flex;justify-content:space-between;padding:12px 14px;background:linear-gradient(120deg,#F2842C,#2F6B45)'><span style='color:#FFFFFF;font-weight:700;font-size:15px'>Total TTC</span><span style='color:#FFFFFF;font-weight:800;font-size:15px'>" + ttc.toFixed(2) + " EUR</span></div>";
  html += "</div></div>";
  html += "<div style='border-top:1px solid #ddd;padding-top:10px;margin-top:16px;text-align:center;font-size:8.5px;color:#86868B;line-height:1.8'>";
  html += "ECO SERVIZI &bull; ";
  html += "<br/>";
  html += "";
  html += "</div><\/body><\/html>";
  var ancien = document.getElementById("overlay-voir-devis");
  if (ancien) ancien.remove();
  var overlay = document.createElement("div");
  overlay.id = "overlay-voir-devis";
  overlay.style.cssText = "position:fixed;inset:0;z-index:9999999;background:#FFFFFF;display:flex;flex-direction:column";
  var barre = document.createElement("div");
  barre.style.cssText = "background:#F2842C;color:#FFFFFF;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;padding-top:calc(env(safe-area-inset-top,44px) + 6px);gap:10px";
  var btnF = document.createElement("button");
  btnF.style.cssText = "background:rgba(255,255,255,.25);border:none;color:#FFFFFF;padding:7px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnF.textContent = "Fermer";
  btnF.onclick = function() { overlay.remove(); };
  var titre = document.createElement("span");
  titre.style.cssText = "font-size:15px;font-weight:700;flex:1;text-align:center";
  titre.textContent = "Devis N" + num;
  var btnPDF = document.createElement("button");
  btnPDF.style.cssText = "background:#FFFFFF;border:none;color:#E8650A;padding:7px 14px;border-radius:20px;font-size:14px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif;white-space:nowrap";
  btnPDF.textContent = "Sauvegarder PDF";
  btnPDF.onclick = function() { var fr = document.getElementById("iframe-voir-devis"); if (fr && fr.contentWindow) fr.contentWindow.print(); };
  barre.appendChild(btnF); barre.appendChild(titre); barre.appendChild(btnPDF);
  var iframe = document.createElement("iframe");
  iframe.id = "iframe-voir-devis";
  iframe.style.cssText = "flex:1;border:none;width:100%";
  iframe.srcdoc = html;
  overlay.appendChild(barre); overlay.appendChild(iframe);
  document.body.appendChild(overlay);
}

function dupliquerDevis(d) {
  lancerCalculateur();
  allerVers("calc");
  reinitialiser();
  // Attendre que Firebase ait recharg\u00E9 le num\u00E9ro (async) avant de remplir
  setTimeout(function() {
    var snap = d.snapshot || {};
    // Prestations
    if (snap.prests) {
      snap.prests.forEach(function(p) {
        if (!etat.prests.includes(p)) etat.prests.push(p);
        var btn = trouverEl("bp-" + p);
        if (btn) btn.classList.add("actif");
      });
    }
    // Autre prestation
    if (snap.autre) { etat.autre = true; }
    if (snap.autreTexte) {
      etat.autreTexte = snap.autreTexte;
      var inp = trouverEl("txt-autre-main");
      if (inp) inp.value = snap.autreTexte;
      var z = trouverEl("zone-autre-main");
      if (z) z.classList.add("visible");
    }
    // Intervenants
    if (snap.interv) {
      var nb = parseInt(snap.interv);
      etat.interv = nb;
      for (var i = 1; i <= 4; i++) {
        var bI = trouverEl("bi-" + i);
        if (bI) bI.classList.toggle("actif", i === nb);
      }
    }
    // Heures
    if (snap.heures) {
      etat.heures = String(snap.heures);
      valeurs["fc-h"] = String(snap.heures);
      var vh = trouverEl("fv-h");
      if (vh) { vh.textContent = String(snap.heures); vh.classList.remove("dim"); }
    }
    // Fournitures
    if (snap.fournitures) {
      etat.fournitures = String(snap.fournitures);
      valeurs["fc-s"] = String(snap.fournitures);
      var vs = trouverEl("fv-s");
      if (vs) { vs.textContent = String(snap.fournitures); vs.classList.remove("dim"); }
    }
    // Designation
    if (snap.designation) {
      var md = trouverEl("main-designation");
      if (md) md.value = snap.designation;
    }
    // Client
    if (d.client) { var ec = trouverEl("c-nom"); if (ec) ec.value = d.client; }
    if (d.adresse) { var ea = trouverEl("c-adresse"); if (ea) ea.value = d.adresse; }
    if (d.email) { var ee = trouverEl("c-email"); if (ee) ee.value = d.email; }
    if (d.tel) { var et = trouverEl("c-tel"); if (et) et.value = d.tel; }
    calculer();
    afficherToast("Devis charge - nouveau numero pret");
  }, 800);
}

function ajouterDevisATresorerie(d) {
  // Si deja attribue : proposer de retirer l'attribution
  if (d.allocatedTo) {
    retirerDevisDeTresorerie(d);
    return;
  }
  var popup = document.createElement("div");
  popup.style.cssText = "position:fixed;inset:0;z-index:9999999;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;font-family:-apple-system,sans-serif";
  var box = document.createElement("div");
  box.style.cssText = "background:var(--blanc);border-radius:18px;padding:24px 20px;width:300px;max-width:90vw";
  var titre = document.createElement("div");
  titre.style.cssText = "font-size:17px;font-weight:700;color:var(--txt);margin-bottom:4px;text-align:center";
  titre.textContent = "Ajouter a la tresorerie";
  var sous = document.createElement("div");
  sous.style.cssText = "font-size:13px;color:var(--txt-3);margin-bottom:20px;text-align:center";
  sous.textContent = echapper(d.client || "") + " \u00B7 " + (d.totalTTC || 0).toFixed(2) + " EUR TTC";
  var btnsDiv = document.createElement("div");
  btnsDiv.style.cssText = "display:flex;flex-direction:column;gap:10px";
  var usrs = [{id:"alex",nom:"Alexandre",ini:"A"},{id:"guil",nom:"Guillaume",ini:"G"}];
  usrs.forEach(function(usr) {
    var btn = document.createElement("button");
    btn.style.cssText = "width:100%;height:52px;border-radius:14px;background:linear-gradient(135deg,var(--or-2),var(--or));border:none;color:var(--blanc);font-size:15px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;display:flex;align-items:center;gap:12px;padding:0 16px";
    btn.innerHTML = "<div style='width:32px;height:32px;border-radius:16px;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;flex-shrink:0'>" + usr.ini + "</div><span>" + usr.nom + "</span>";
    (function(userId, userName) {
      btn.onclick = function() {
        popup.remove();
        db.collection("tresorerie").doc(userId).get().then(function(doc) {
          var d2 = doc.exists ? doc.data() : {encaissements: [], avances: 0};
          if (!d2.encaissements) d2.encaissements = [];
          d2.encaissements.push({
            client: d.client || "Sans nom",
            montant: d.totalTTC || 0,
            valide: false,
            date: d.date || ""
          });
          db.collection("tresorerie").doc(userId).set(d2).then(function() {
            afficherToast("Ajoute a la tresorerie de " + userName);
            // Marquer le devis comme alloue
            if (d._id) {
              db.collection("devis").doc(d._id).update({allocatedTo: userName}).catch(function(){});
            }
            // Mettre a jour le bouton bT dans la liste si visible
            var btnTresor = document.getElementById("bt-" + (d._id||""));
            if (btnTresor) {
              btnTresor.textContent = userName.substring(0,4) + ".";
              btnTresor.style.background = "rgba(52,199,89,.2)";
              btnTresor.style.color = "var(--succes)";
            }
          }).catch(function(err){ afficherToast("Erreur: " + err.message); });
        }).catch(function(err){ afficherToast("Erreur: " + err.message); });
      };
    })(usr.id, usr.nom);
    btnsDiv.appendChild(btn);
  });
  var btnAnn = document.createElement("button");
  btnAnn.style.cssText = "width:100%;height:44px;border-radius:12px;background:rgba(255,255,255,.08);border:none;color:var(--txt-3);font-size:15px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;margin-top:10px";
  btnAnn.textContent = "Annuler";
  btnAnn.onclick = function() { popup.remove(); };
  box.appendChild(titre); box.appendChild(sous); box.appendChild(btnsDiv); box.appendChild(btnAnn);
  popup.appendChild(box);
  popup.onclick = function(e) { if (e.target === popup) popup.remove(); };
  document.body.appendChild(popup);
}


// === ASSISTANT IA ===
function ouvrirAssistantIA() {
  var ancien = document.getElementById("panneau-ia");
  if (ancien) ancien.remove();
  var pn = document.createElement("div");
  pn.id = "panneau-ia";
  pn.style.cssText = "position:fixed;inset:0;z-index:999999;background:var(--fond);display:flex;flex-direction:column;font-family:-apple-system,sans-serif";
  var hdr = document.createElement("div");
  hdr.style.cssText = "background:linear-gradient(135deg,var(--violet),var(--violet-2));padding:14px 16px;padding-top:calc(env(safe-area-inset-top,44px)+6px);display:flex;align-items:center;justify-content:space-between;flex-shrink:0";
  hdr.innerHTML = "<div><div style='font-size:17px;font-weight:700;color:var(--blanc)'>\u2728 Assistant devis</div><div style='font-size:11px;color:rgba(255,255,255,.7);margin-top:2px'>Decris le chantier, je remplis le devis</div></div><button onclick='document.getElementById(\"panneau-ia\").remove()' style='background:rgba(255,255,255,.15);border:none;color:var(--blanc);padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif'>Fermer</button>";
  var msgs = document.createElement("div");
  msgs.id = "ia-msgs";
  msgs.style.cssText = "flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:16px 14px;display:flex;flex-direction:column;gap:12px";
  msgs.appendChild(creerMsgIA("Bonjour ! Decris-moi le chantier, je remplis ton devis automatiquement.\n\nExemples :\n\u2022 Taille haie 80m, 2 hommes, 4h, evac dechets\n\u2022 Tonte chez Dupont, 3h solo\n\u2022 Elagage 2 arbres + abattage 1 pin, 3 intervenants demi-journee"));
  var footer = document.createElement("div");
  footer.style.cssText = "flex-shrink:0;background:var(--blanc);border-top:.5px solid rgba(0,0,0,.12);padding:10px 14px;padding-bottom:calc(env(safe-area-inset-bottom,34px)+8px)";
  var row = document.createElement("div");
  row.style.cssText = "display:flex;gap:8px;align-items:flex-end";
  var ta = document.createElement("textarea");
  ta.id = "ia-input";
  ta.placeholder = "Decris le chantier...";
  ta.rows = 2;
  ta.style.cssText = "flex:1;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:12px;background:var(--fond);color:var(--txt);font-size:15px;font-family:-apple-system,sans-serif;outline:none;resize:none;max-height:100px;-webkit-appearance:none";
  ta.oninput = function(){ this.style.height="auto"; this.style.height=Math.min(this.scrollHeight,100)+"px"; };
  ta.onkeydown = function(e){ if(e.key==="Enter"&&!e.shiftKey){ e.preventDefault(); envoyerMessageIA(); } };
  var btnS = document.createElement("button");
  btnS.style.cssText = "width:44px;height:44px;border-radius:22px;background:linear-gradient(135deg,var(--violet),var(--violet-2));border:none;color:var(--blanc);font-size:20px;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center";
  btnS.innerHTML = "&#x27A4;";
  btnS.onclick = function(){ envoyerMessageIA(); };
  row.appendChild(ta); row.appendChild(btnS);
  footer.appendChild(row);
  pn.appendChild(hdr); pn.appendChild(msgs); pn.appendChild(footer);
  document.body.appendChild(pn);
}

function retirerDevisDeTresorerie(d) {
  var popup = document.createElement("div");
  popup.style.cssText = "position:fixed;inset:0;z-index:9999999;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;font-family:-apple-system,sans-serif";
  var box = document.createElement("div");
  box.style.cssText = "background:var(--blanc);border-radius:18px;padding:24px 20px;width:300px;max-width:90vw";
  var titre = document.createElement("div");
  titre.style.cssText = "font-size:17px;font-weight:700;color:var(--txt);margin-bottom:4px;text-align:center";
  titre.textContent = "Annuler l'attribution";
  var sous = document.createElement("div");
  sous.style.cssText = "font-size:13px;color:var(--txt-3);margin-bottom:20px;text-align:center;line-height:1.4";
  sous.innerHTML = echapper(d.client || "") + " \u00B7 " + (d.totalTTC || 0).toFixed(2) + " EUR<br>Actuellement attribue a <b style='color:var(--txt)'>" + echapper(d.allocatedTo || "") + "</b>";
  var btnConf = document.createElement("button");
  btnConf.style.cssText = "width:100%;height:50px;border-radius:14px;background:rgba(255,59,48,.85);border:none;color:var(--blanc);font-size:15px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;margin-bottom:10px";
  btnConf.textContent = "Retirer de la tresorerie";
  btnConf.onclick = function() {
    popup.remove();
    // Trouver l'userId a partir du nom
    var userId = (d.allocatedTo === "Alexandre") ? "alex" : (d.allocatedTo === "Guillaume") ? "guil" : null;
    if (!userId) { afficherToast("Utilisateur introuvable"); return; }
    db.collection("tresorerie").doc(userId).get().then(function(doc) {
      var d2 = doc.exists ? doc.data() : {encaissements: [], avances: 0};
      if (!d2.encaissements) d2.encaissements = [];
      // Retirer le 1er encaissement qui correspond a ce devis (client + montant)
      var idxTrouve = -1;
      for (var i = 0; i < d2.encaissements.length; i++) {
        var e = d2.encaissements[i];
        if (e.client === (d.client||"Sans nom") && Math.abs((e.montant||0) - (d.totalTTC||0)) < 0.01) { idxTrouve = i; break; }
      }
      if (idxTrouve >= 0) d2.encaissements.splice(idxTrouve, 1);
      db.collection("tresorerie").doc(userId).set(d2).then(function() {
        // Effacer l'attribution sur le devis
        if (d._id) {
          db.collection("devis").doc(d._id).update({allocatedTo: ""}).catch(function(){});
        }
        d.allocatedTo = "";
        // Remettre le bouton bT a l'etat initial
        var btnTresor = document.getElementById("bt-" + (d._id||""));
        if (btnTresor) {
          btnTresor.textContent = "+ Tres.";
          btnTresor.style.background = "rgba(232,101,10,.15)";
          btnTresor.style.color = "var(--or-2)";
        }
        afficherToast("Attribution annulee");
        // Rafraichir la liste si possible
        if (typeof rafraichirListeDevis === "function") rafraichirListeDevis();
      }).catch(function(err){ afficherToast("Erreur: " + err.message); });
    }).catch(function(err){ afficherToast("Erreur: " + err.message); });
  };
  var btnAnn = document.createElement("button");
  btnAnn.style.cssText = "width:100%;height:44px;border-radius:12px;background:rgba(255,255,255,.08);border:none;color:var(--txt-3);font-size:15px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnAnn.textContent = "Garder l'attribution";
  btnAnn.onclick = function() { popup.remove(); };
  box.appendChild(titre); box.appendChild(sous); box.appendChild(btnConf); box.appendChild(btnAnn);
  popup.appendChild(box);
  popup.onclick = function(e) { if (e.target === popup) popup.remove(); };
  document.body.appendChild(popup);
}


function creerMsgIA(texte) {
  var div = document.createElement("div");
  div.style.cssText = "background:var(--carte-2);border:1px solid var(--bord);border-radius:16px;border-bottom-left-radius:4px;padding:12px 14px;max-width:85%;align-self:flex-start;white-space:pre-wrap;font-size:14px;color:var(--txt);line-height:1.5";
  div.textContent = texte;
  return div;
}

function creerMsgUser(texte) {
  var div = document.createElement("div");
  div.style.cssText = "background:linear-gradient(135deg,var(--violet),var(--violet-2));border-radius:16px;border-bottom-right-radius:4px;padding:12px 14px;max-width:85%;align-self:flex-end;white-space:pre-wrap;font-size:14px;color:var(--blanc);line-height:1.5";
  div.textContent = texte;
  return div;
}

function creerMsgLoading() {
  if (!document.getElementById("ia-style")) {
    var st = document.createElement("style");
    st.id = "ia-style";
    st.textContent = "@keyframes iapulse{0%,80%,100%{opacity:.3;transform:scale(.8)}40%{opacity:1;transform:scale(1)}}";
    document.head.appendChild(st);
  }
  var div = document.createElement("div");
  div.id = "ia-loading";
  div.style.cssText = "background:var(--blanc);border-radius:16px;border-bottom-left-radius:4px;padding:14px;align-self:flex-start";
  div.innerHTML = "<div style='display:flex;gap:5px;align-items:center'><div style='width:7px;height:7px;border-radius:50%;background:#3E8A5A;animation:iapulse 1s infinite 0s'></div><div style='width:7px;height:7px;border-radius:50%;background:#3E8A5A;animation:iapulse 1s infinite .2s'></div><div style='width:7px;height:7px;border-radius:50%;background:#3E8A5A;animation:iapulse 1s infinite .4s'></div></div>";
  return div;
}

function envoyerMessageIA() {
  var inp = document.getElementById("ia-input");
  if (!inp) return;
  var txt = inp.value.trim();
  if (!txt) return;
  inp.value = ""; inp.style.height = "auto";
  var msgs = document.getElementById("ia-msgs");
  if (!msgs) return;
  msgs.appendChild(creerMsgUser(txt));
  var loading = creerMsgLoading();
  msgs.appendChild(loading);
  msgs.scrollTop = msgs.scrollHeight;
  var ctx = "Prestations disponibles: haie=Taille de haie, tonte=Tonte, elagage=Elagage, abattage=Abattage, evac=Evacuation/Compostage. Tarif: 72 EUR HT par heure par intervenant. Client actuel: " + (lireChamp("c-nom")||"aucun") + ".";
  var _apiKey = localStorage.getItem("ecoservizi_api_key") || "";
  if (!_apiKey) {
    var _msgs = document.getElementById("ia-msgs");
    var _old = document.getElementById("ia-loading"); if(_old) _old.remove();
    if(_msgs) _msgs.appendChild(creerMsgIA("Cle API manquante. Va dans Reglages > Assistant IA pour configurer ta cle OpenAI (sk-...)."));
    return;
  }
  fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + _apiKey
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      max_tokens: 800,
      messages: [
        {role: "system", content: "Tu es un assistant pour ECO SERVIZI, entreprise de elagage en Seine-et-Marne. Analyse la description du chantier et reponds UNIQUEMENT en JSON valide:\n{\"prests\":[],\"interv\":1,\"heures\":\"4\",\"fournitures\":\"0\",\"designation\":\"label court pro\",\"client\":\"\",\"explication\":\"ce que tu as compris\"}\nprests = tableau d ids parmi: haie, tonte, elagage, abattage, evac. interv = 1 a 4. heures = nombre string (demi-journee=4, journee=8). fournitures = cout materiel sinon 0. designation = label court pour PDF. client = nom si mentionne sinon vide. explication = 1-2 phrases. Ne reponds QUE du JSON. " + ctx},
        {role: "user", content: txt}
      ]
    })
  })
  .then(function(r){ return r.json(); })
  .then(function(data){
    var old = document.getElementById("ia-loading"); if(old) old.remove();
    try {
      var raw = data.choices && data.choices[0] ? data.choices[0].message.content : (data.content && data.content[0] ? data.content[0].text : "");
      var parsed = JSON.parse(raw.replace(/```json|```/g,"").trim());
      afficherSuggestionIA(parsed, msgs);
    } catch(e) {
      msgs.appendChild(creerMsgIA("Je n'ai pas compris. Reformule avec le type de travaux, le nombre de personnes et la duree estimee."));
      msgs.scrollTop = msgs.scrollHeight;
    }
  })
  .catch(function(){
    var old = document.getElementById("ia-loading"); if(old) old.remove();
    msgs.appendChild(creerMsgIA("Erreur de connexion. Verifie ta connexion internet et reessaie."));
    msgs.scrollTop = msgs.scrollHeight;
  });
}

function afficherSuggestionIA(p, msgs) {
  var lignes = ["J'ai analyse : " + (p.explication||"")];
  if (p.prests && p.prests.length) lignes.push("Prestations : " + p.prests.map(function(x){return nomPrests[x]||x;}).join(", "));
  if (p.interv) lignes.push("Intervenants : " + p.interv);
  if (p.heures) { var h=parseFloat(p.heures); var nb=parseInt(p.interv)||1; lignes.push("Heures : " + p.heures + "h \u2192 " + (h*nb*72).toFixed(2) + " EUR HT"); }
  if (p.fournitures && parseFloat(p.fournitures)>0) lignes.push("Fournitures : " + p.fournitures + " EUR");
  if (p.client) lignes.push("Client : " + p.client);
  msgs.appendChild(creerMsgIA(lignes.join("\n")));
  var row = document.createElement("div");
  row.style.cssText = "display:flex;gap:8px;align-self:flex-start;flex-wrap:wrap";
  var bOk = document.createElement("button");
  bOk.style.cssText = "background:linear-gradient(135deg,var(--violet),var(--violet-2));border:none;color:var(--blanc);padding:10px 20px;border-radius:20px;font-size:14px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif";
  bOk.innerHTML = "\u2705 Appliquer au devis";
  bOk.onclick = function() {
    reinitialiser();
    if (p.prests) p.prests.forEach(function(x){ if(nomPrests[x]){ etat.prests.push(x); var b=trouverEl("bp-"+x); if(b) b.classList.add("actif"); } });
    if (p.interv) { var nb=parseInt(p.interv); if(nb>=1&&nb<=4){ etat.interv=nb; for(var i=1;i<=4;i++){ var bI=trouverEl("bi-"+i); if(bI) bI.classList.toggle("actif",i===nb); } } }
    if (p.heures) { var h=String(p.heures); etat.heures=h; valeurs["fc-h"]=h; var vh=trouverEl("fv-h"); if(vh){ vh.textContent=h; vh.classList.remove("dim"); } }
    if (p.fournitures && parseFloat(p.fournitures)>0) { var f=String(p.fournitures); etat.fournitures=f; valeurs["fc-s"]=f; var vs=trouverEl("fv-s"); if(vs){ vs.textContent=f; vs.classList.remove("dim"); } }
    if (p.designation) { var md=trouverEl("main-designation"); if(md) md.value=p.designation; }
    if (p.client) { var ec=trouverEl("c-nom"); if(ec&&!ec.value) ec.value=p.client; }
    calculer();
    document.getElementById("panneau-ia").remove();
    allerVers("calc");
    afficherToast("Devis rempli par l\'IA !");
  };
  var bNon = document.createElement("button");
  bNon.style.cssText = "background:rgba(255,255,255,.1);border:none;color:var(--txt-3);padding:10px 18px;border-radius:20px;font-size:14px;cursor:pointer;font-family:-apple-system,sans-serif";
  bNon.textContent = "Modifier";
  bNon.onclick = function(){ row.remove(); var inp2=document.getElementById("ia-input"); if(inp2) inp2.focus(); };
  row.appendChild(bOk); row.appendChild(bNon);
  msgs.appendChild(row);
  msgs.scrollTop = msgs.scrollHeight;
}


function chargerHistoriqueBI() {
  var cont = document.getElementById("bi-historique-liste");
  if (!cont) return;
  cont.innerHTML = "<div style='text-align:center;color:var(--txt-3);font-size:13px;padding:10px'>Chargement...</div>";
  db.collection("bi_historique").orderBy("timestamp","desc").limit(20).get().then(function(snap) {
    if (snap.empty) { cont.innerHTML = "<div style='text-align:center;color:var(--txt-3);font-size:13px;padding:10px'>Aucun envoi</div>"; return; }
    cont.innerHTML = "";
    snap.forEach(function(doc) {
      var d = doc.data(); var id = doc.id;
      var item = document.createElement("div");
      item.style.cssText = "display:flex;align-items:center;gap:8px;padding:9px 12px;background:rgba(255,255,255,.06);border-radius:10px;margin-bottom:6px";
      var info = document.createElement("div");
      info.style.cssText = "flex:1;min-width:0";
      var prestLabels = (d.prests||[]).map(function(p){ return BI_PRESTS.find(function(x){return x.id===p;}) ? BI_PRESTS.find(function(x){return x.id===p;}).label : p; }).join(", ");
      info.innerHTML = "<div style='font-size:13px;font-weight:600;color:var(--txt);white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>"+(d.client||"Sans client")+"</div><div style='font-size:11px;color:var(--txt-3);margin-top:1px'>"+d.date+(d.auteur?" \u00B7 "+d.auteur:"")+"</div><div style='font-size:10px;color:var(--txt-2);margin-top:1px'>"+prestLabels+"</div>";
      var bX = document.createElement("button");
      bX.style.cssText = "background:rgba(255,59,48,.15);border:none;color:var(--erreur);width:26px;height:26px;border-radius:13px;font-size:15px;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center";
      bX.textContent = "\u00D7";
      (function(docId){ bX.onclick=function(){ db.collection("bi_historique").doc(docId).delete().then(chargerHistoriqueBI).catch(function(){}); }; })(id);
      item.appendChild(info); item.appendChild(bX);
      cont.appendChild(item);
    });
  }).catch(function(){ cont.innerHTML = "<div style='text-align:center;color:var(--txt-3);font-size:13px;padding:10px'>Erreur</div>"; });
}

function chargerHistoriquePrevention() {
  var cont = document.getElementById("prev-historique-liste");
  if (!cont) return;
  cont.innerHTML = "<div style='text-align:center;color:var(--txt-3);font-size:13px;padding:10px'>Chargement...</div>";
  db.collection("prev_historique").orderBy("timestamp","desc").limit(20).get().then(function(snap) {
    if (snap.empty) { cont.innerHTML = "<div style='text-align:center;color:var(--txt-3);font-size:13px;padding:10px'>Aucun envoi</div>"; return; }
    cont.innerHTML = "";
    snap.forEach(function(doc) {
      var d = doc.data(); var id = doc.id;
      var item = document.createElement("div");
      item.style.cssText = "display:flex;align-items:center;gap:8px;padding:9px 12px;background:rgba(255,255,255,.06);border-radius:10px;margin-bottom:6px";
      var info = document.createElement("div");
      info.style.cssText = "flex:1;min-width:0";
      var prestLabels = (d.prests||[]).join(", ");
      info.innerHTML = "<div style='font-size:13px;font-weight:600;color:var(--txt);white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>"+(d.client||"Sans client")+"</div><div style='font-size:11px;color:var(--txt-3);margin-top:1px'>"+(d.date||"")+(d.auteur?" \u00B7 "+d.auteur:"")+"</div><div style='font-size:10px;color:var(--txt-2);margin-top:1px'>"+prestLabels+"</div>";
      var bX = document.createElement("button");
      bX.style.cssText = "background:rgba(255,59,48,.15);border:none;color:var(--erreur);width:26px;height:26px;border-radius:13px;font-size:15px;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center";
      bX.textContent = "\u00D7";
      (function(docId){ bX.onclick=function(){ db.collection("prev_historique").doc(docId).delete().then(chargerHistoriquePrevention).catch(function(){}); }; })(id);
      item.appendChild(info); item.appendChild(bX);
      cont.appendChild(item);
    });
  }).catch(function(){ cont.innerHTML = "<div style='text-align:center;color:var(--txt-3);font-size:13px;padding:10px'>Erreur</div>"; });
}



function ouvrirOngletPrevention() {
  var contBI = document.getElementById("bi-contenu-bi");
  var contPrev = document.getElementById("bi-contenu-prev");
  var ongBI = document.getElementById("bi-ong-bi");
  var ongPrev = document.getElementById("bi-ong-prev");
  if (!contBI || !contPrev) return;
  contBI.style.display = "none";
  contPrev.style.display = "block";
  var actif = "flex:1;padding:12px;background:none;border:none;color:var(--blanc);font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;border-bottom:2px solid var(--blanc)";
  var inactif = "flex:1;padding:12px;background:none;border:none;color:rgba(255,255,255,.5);font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;border-bottom:2px solid transparent";
  if (ongBI) ongBI.style.cssText = inactif;
  if (ongPrev) ongPrev.style.cssText = actif;
}

function ouvrirOngletBI() {
  var contBI = document.getElementById("bi-contenu-bi");
  var contPrev = document.getElementById("bi-contenu-prev");
  var ongBI = document.getElementById("bi-ong-bi");
  var ongPrev = document.getElementById("bi-ong-prev");
  if (!contBI || !contPrev) return;
  contBI.style.display = "block";
  contPrev.style.display = "none";
  var actif = "flex:1;padding:12px;background:none;border:none;color:var(--blanc);font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;border-bottom:2px solid var(--blanc)";
  var inactif = "flex:1;padding:12px;background:none;border:none;color:rgba(255,255,255,.5);font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;border-bottom:2px solid transparent";
  if (ongBI) ongBI.style.cssText = actif;
  if (ongPrev) ongPrev.style.cssText = inactif;
}

var prevClientSelec = null;

function rechercherClientPrev(val) {
  var liste = document.getElementById("prev-client-liste");
  if (!liste) return;
  if (!val || val.length < 2) { liste.innerHTML = ""; return; }
  db.collection("clients").orderBy("nom").get().then(function(snap) {
    var r = [];
    snap.forEach(function(doc) {
      var d = doc.data();
      if (d.nom && d.nom.toLowerCase().indexOf(val.toLowerCase()) >= 0) r.push(Object.assign({_id:doc.id},d));
    });
    liste.innerHTML = "";
    r.slice(0,5).forEach(function(cl) {
      var item = document.createElement("div");
      item.style.cssText = "padding:9px 12px;background:rgba(232,101,10,.08);border-radius:8px;margin-bottom:4px;cursor:pointer;font-size:14px;color:var(--noir)";
      item.textContent = cl.nom + (cl.adresse ? " - " + cl.adresse : "");
      (function(client) {
        item.onclick = function() {
          prevClientSelec = client;
          liste.innerHTML = "";
          var inp = document.getElementById("prev-client-search");
          if (inp) inp.value = client.nom;
          var aff = document.getElementById("prev-client-selectionne");
          if (aff) { aff.style.display = "block"; aff.textContent = client.nom + (client.email ? " - " + client.email : ""); }
        };
      })(cl);
      liste.appendChild(item);
    });
  });
}

function envoyerPrevention() {
  var dateDebEl = document.getElementById("prev-date-debut");
  var dateFinEl = document.getElementById("prev-date-fin");
  var dateDebVal = dateDebEl ? dateDebEl.value : "";
  var dateFinVal = dateFinEl ? dateFinEl.value : "";
  if (!dateDebVal) { afficherToast("Selectionne une date de debut"); return; }
  var dateVal = dateDebVal;
  var prestsSelec = [];
  ["tonte","taille","feuilles","fauchage"].forEach(function(p) {
    var b = document.getElementById("prev-prest-" + p);
    if (b && b.classList.contains("actif")) prestsSelec.push(b.getAttribute("data-label"));
  });
  if (!prestsSelec.length) { afficherToast("Selectionne au moins une intervention"); return; }
  if (!peutEnvoyerMail("prev")) { return; }

  var nomCl = prevClientSelec ? prevClientSelec.nom : "";
  var emailCl = prevClientSelec ? (prevClientSelec.email2 || prevClientSelec.email || "") : "";
  var prenom = nomCl ? nomCl.split(" ")[0] : "Madame, Monsieur";
  var auteur = utilisateurActuel ? utilisateurActuel.nom : "ECO SERVIZI";

  // Formatter la date
  var parts = dateDebVal.split("-");
  var JOURS = ["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"];
  var MOIS = ["janvier","fevrier","mars","avril","mai","juin","juillet","aout","septembre","octobre","novembre","decembre"];
  var dateObj = new Date(parseInt(parts[0]), parseInt(parts[1])-1, parseInt(parts[2]));
  var dateStr = JOURS[dateObj.getDay()] + " " + dateObj.getDate() + " " + MOIS[dateObj.getMonth()] + " " + dateObj.getFullYear();
  var dateStrFull = dateStr;
  if (dateFinVal && dateFinVal !== dateDebVal) {
    var pf = dateFinVal.split("-");
    var df = new Date(parseInt(pf[0]), parseInt(pf[1])-1, parseInt(pf[2]));
    dateStrFull = "du " + dateStr + " au " + JOURS[df.getDay()] + " " + df.getDate() + " " + MOIS[df.getMonth()] + " " + df.getFullYear();
  }

  var listePrest = prestsSelec.map(function(p){ return "  - " + p; }).join("\n");
  var sujet = "Avis de passage - "+SOCIETE_NOM+" - " + dateStrFull;
  var corps = "Bonjour " + prenom + ",\n\nNous vous informons que notre equipe interviendra chez vous le " + dateStr + " pour effectuer les travaux suivants :\n\n" + listePrest + "\n\nMerci de vous assurer que nous aurons acces a votre propriete ce jour-la.\n\nSi cette date ne vous convient pas, n'hesitez pas a nous contacter pour convenir d'un autre rendez-vous.\n\nCordialement,\n" + auteur + "\n"+SOCIETE_NOM+"\nTel : 06 88 12 02 83\ncontact.ecoservizi@gmail.com";

  var nl = "%0D%0A";
  var corpsEnc = encodeURIComponent("Bonjour " + prenom + ",") + nl + nl
    + encodeURIComponent("Nous vous informons que notre equipe interviendra chez vous " + dateStrFull + " pour :") + nl
    + prestsSelec.map(function(p){ return encodeURIComponent("  - " + p); }).join(nl)
    + nl + nl
    + encodeURIComponent("Merci de vous assurer que nous aurons acces a votre propriete ce jour-la.") + nl + nl
    + encodeURIComponent("Si cette date ne vous convient pas, contactez-nous pour reporter.") + nl + nl
    + encodeURIComponent("Cordialement,") + nl
    + encodeURIComponent(auteur) + nl
    + encodeURIComponent("ECO SERVIZI - Tel : 06 88 12 02 83 - contact.ecoservizi@gmail.com");

  window.location.href = "mailto:" + encodeURIComponent(emailCl)
    + "?cc=" + encodeURIComponent("contact.ecoservizi@gmail.com")
    + "&subject=" + encodeURIComponent(sujet)
    + "&body=" + corpsEnc;

  afficherToast("Mail de prevention prepare !");
  // Sauver dans historique prevention
  db.collection("prev_historique").add({
    client: nomCl || "",
    email: emailCl || "",
    prests: prestsSelec.slice(),
    date: dateStrFull,
    auteur: utilisateurActuel ? utilisateurActuel.nom : "",
    timestamp: Date.now()
  }).then(function(){ chargerHistoriquePrevention(); }).catch(function(){});
}


// \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
// PLANNING ANNUEL 52 SEMAINES
// \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550

// Donn\u00E9es planning initiales (issues du PDF)
var PLANNING_DEFAUT = [];

var PREST_COULEURS = {
  TONTE:     "#16A34A",
  FAUCHAGE:  "#FF9500",
  FEUILLES:  "#FF6B35",
  TAILLE:    "#0071E3",
  DESHERBAGE:"#C77DFF",
  ELAGAGE:   "#DC2626"
};

function getLundiSemaine(annee, semaine) {
  var jan4 = new Date(annee, 0, 4);
  var joursDepuis = (semaine - 1) * 7;
  var jourSemaine = jan4.getDay() || 7;
  var lundi = new Date(jan4);
  lundi.setDate(jan4.getDate() - (jourSemaine - 1) + joursDepuis);
  return lundi;
}

function formaterDateICS(date) {
  var y = date.getFullYear();
  var m = String(date.getMonth()+1).padStart(2,"0");
  var d = String(date.getDate()).padStart(2,"0");
  return y + m + d;
}

function genererICS(client) {
  var plannings = JSON.parse(localStorage.getItem("ecoservizi_planning") || "null") || PLANNING_DEFAUT;
  var plan = plannings.find(function(p){ return p.client === client; });
  if (!plan) return;
  var annee = new Date().getFullYear();
  var lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ECO SERVIZI//Planning//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH"
  ];
  Object.keys(plan.interventions).forEach(function(prest) {
    var semaines = plan.interventions[prest];
    semaines.forEach(function(sem) {
      var lundi = getLundiSemaine(annee, sem);
      var mardi = new Date(lundi); mardi.setDate(lundi.getDate()+1);
      var uid = "creanature-" + client.replace(/\s/g,"-") + "-" + prest + "-S" + sem + "-" + annee + "@creanature";
      lines.push("BEGIN:VEVENT");
      lines.push("UID:" + uid);
      lines.push("DTSTART;VALUE=DATE:" + formaterDateICS(lundi));
      lines.push("DTEND;VALUE=DATE:" + formaterDateICS(mardi));
      lines.push("SUMMARY:" + client + " - " + prest + " (S" + sem + ")");
      lines.push("DESCRIPTION:Planning ECO SERVIZI - " + client + " - " + prest);
      lines.push("CATEGORIES:ECO SERVIZI");
      lines.push("END:VEVENT");
    });
  });
  lines.push("END:VCALENDAR");
  var icsContent = lines.join("\r\n");
  var blob = new Blob([icsContent], {type: "text/calendar;charset=utf-8"});
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = "planning-" + client.replace(/\s/g,"-").toLowerCase() + "-" + annee + ".ics";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  afficherToast("Fichier ICS telecharge - ouvre-le pour importer dans Calendrier");
}

function ouvrirPlanning() {
  var ancien = document.getElementById("panneau-planning");
  if (ancien) ancien.remove();
  var pn = document.createElement("div");
  pn.id = "panneau-planning";
  pn.style.cssText = "position:fixed;inset:0;z-index:999999;background:var(--fond);display:flex;flex-direction:column;font-family:-apple-system,sans-serif";

  var hdr = document.createElement("div");
  hdr.style.cssText = "background:linear-gradient(135deg,#18181F,#111116);padding:14px 16px;padding-top:calc(env(safe-area-inset-top,44px)+6px);display:flex;align-items:center;justify-content:space-between;flex-shrink:0";
  hdr.innerHTML = "<div><div style='font-size:17px;font-weight:700;color:var(--blanc)'>Planning annuel</div><div style='font-size:11px;color:rgba(255,255,255,.6);margin-top:2px'>52 semaines</div></div>";
  var btnF = document.createElement("button");
  btnF.style.cssText = "background:rgba(255,255,255,.1);border:none;color:var(--blanc);padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnF.textContent = "Fermer";
  btnF.onclick = function(){ pn.remove(); };
  var btnSem = document.createElement("button");
  btnSem.style.cssText = "background:rgba(232,101,10,.25);border:none;color:var(--or-2);padding:6px 12px;border-radius:20px;font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnSem.textContent = "Sem. " + getSemaineCourante();
  btnSem.onclick = function(){ afficherSemaineEnCours(plannings, pn); };
  hdr.appendChild(btnSem);
  hdr.appendChild(btnF);

  // Onglets clients
  var plannings = JSON.parse(localStorage.getItem("ecoservizi_planning") || "null") || PLANNING_DEFAUT;
  var onglets = document.createElement("div");
  onglets.style.cssText = "display:flex;overflow-x:auto;background:#0D1A2A;padding:8px 12px;gap:8px;flex-shrink:0;-webkit-overflow-scrolling:touch";

  var corps = document.createElement("div");
  corps.style.cssText = "flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px";

  function afficherClient(plan) {
    corps.innerHTML = "";

    // Designation client
    var descDiv = document.createElement("div");
    descDiv.style.cssText = "margin-bottom:12px;display:flex;align-items:center;gap:8px";
    var descInp = document.createElement("input");
    descInp.type = "text";
    descInp.placeholder = "Designation / notes (optionnel)";
    descInp.value = plan.designation || "";
    descInp.style.cssText = "flex:1;padding:9px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:var(--blanc);color:var(--txt);font-size:13px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none";
    descInp.oninput = function() {
      plan.designation = this.value;
      localStorage.setItem("ecoservizi_planning", JSON.stringify(plannings));
    };
    descDiv.appendChild(descInp);
    corps.appendChild(descDiv);

    // Actions : sync + supprimer
    var actRow = document.createElement("div");
    actRow.style.cssText = "display:flex;gap:8px;margin-bottom:14px";
    var btnSync = document.createElement("button");
    btnSync.style.cssText = "flex:1;height:44px;border-radius:12px;background:linear-gradient(135deg,#18181F,#111116);border:none;color:var(--blanc);font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;gap:6px";
    btnSync.innerHTML = "<svg width='16' height='16' viewBox='0 0 24 24' fill='none'><rect x='3' y='4' width='18' height='18' rx='3' stroke='white' stroke-width='2'/><line x1='3' y1='9' x2='21' y2='9' stroke='white' stroke-width='2'/><line x1='8' y1='2' x2='8' y2='6' stroke='white' stroke-width='2' stroke-linecap='round'/><line x1='16' y1='2' x2='16' y2='6' stroke='white' stroke-width='2' stroke-linecap='round'/></svg> Calendrier";
    (function(cl){ btnSync.onclick = function(){ genererICS(cl); }; })(plan.client);
    var btnDel = document.createElement("button");
    btnDel.style.cssText = "height:44px;padding:0 14px;border-radius:12px;background:rgba(255,59,48,.15);border:none;color:var(--erreur);font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
    btnDel.textContent = "Supprimer";
    (function(cl) {
      btnDel.onclick = function() {
        if (!confirm("Supprimer le planning de " + cl + " ?")) return;
        var idx = plannings.findIndex(function(p){ return p.client===cl; });
        if (idx >= 0) {
          plannings.splice(idx, 1);
          localStorage.setItem("ecoservizi_planning", JSON.stringify(plannings));
          pn.remove();
          ouvrirPlanning();
        }
      };
    })(plan.client);
    actRow.appendChild(btnSync); actRow.appendChild(btnDel);
    corps.appendChild(actRow);

    // Copier ce planning vers un autre client
    var btnCopier = document.createElement("button");
    btnCopier.style.cssText = "width:100%;height:42px;border-radius:12px;background:rgba(232,101,10,.15);border:none;color:var(--or-2);font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;margin-bottom:14px;display:flex;align-items:center;justify-content:center;gap:6px";
    btnCopier.innerHTML = "<svg width='15' height='15' viewBox='0 0 24 24' fill='none'><rect x='9' y='9' width='11' height='11' rx='2' stroke='currentColor' stroke-width='2'/><path d='M5 15V5a2 2 0 0 1 2-2h10' stroke='currentColor' stroke-width='2' stroke-linecap='round'/></svg> Copier ce planning vers un autre client";
    (function(planSrc){ btnCopier.onclick = function(){ copierPlanningVers(planSrc, plannings, function(){ afficherClient(planSrc); }); }; })(plan);
    corps.appendChild(btnCopier);

    // Legende prestations cliquables pour ajouter/retirer
    var legende = document.createElement("div");
    legende.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px";
    var PRESTS_DISPO = ["TONTE","FAUCHAGE","FEUILLES","TAILLE","DESHERBAGE","ELAGAGE"];
    PRESTS_DISPO.forEach(function(p) {
      var actif = plan.interventions[p] && plan.interventions[p].length > 0;
      var chip = document.createElement("button");
      chip.style.cssText = "padding:4px 12px;border-radius:20px;font-size:11px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;border:2px solid " + (PREST_COULEURS[p]||"var(--txt-3)") + ";background:" + (actif ? (PREST_COULEURS[p]||"var(--txt-3)") : "transparent") + ";color:" + (actif ? "var(--blanc)" : (PREST_COULEURS[p]||"var(--txt-3)"));
      chip.textContent = p + (actif ? " (" + plan.interventions[p].length + ")" : " +");
      chip.setAttribute("data-prest", p);
      (function(prest, el) {
        el.onclick = function() {
          if (!plan.interventions[prest]) {
            plan.interventions[prest] = [];
          }
          afficherClient(plan);
        };
      })(p, chip);
      legende.appendChild(chip);
    });
    corps.appendChild(legende);

    // Hint
    var hint = document.createElement("div");
    hint.style.cssText = "font-size:11px;color:var(--txt-2);margin-bottom:10px;text-align:center";
    hint.textContent = "Touche une case pour ajouter / retirer une semaine";
    corps.appendChild(hint);

    // ===== VUE VERTICALE (mobile) : liste par mois =====
    var vueVerticale = document.createElement("div");
    vueVerticale.className = "planning-vue-verticale";
    vueVerticale.style.cssText = "display:flex;flex-direction:column;gap:10px;margin-bottom:14px";
    // Noms des mois et leur correspondance approximative en semaines
    var moisNoms = ["Janvier","Fevrier","Mars","Avril","Mai","Juin","Juillet","Aout","Septembre","Octobre","Novembre","Decembre"];
    // Pour chaque mois, trouver les semaines (approx : 4.33 sem/mois)
    for (var moi = 0; moi < 12; moi++) {
      var semDebut = Math.floor(moi * 4.333) + 1;
      var semFin = Math.floor((moi + 1) * 4.333);
      if (moi === 11) semFin = 52;
      // Collecter les interventions de ce mois
      var interventionsMois = [];
      Object.keys(plan.interventions).forEach(function(prest) {
        var sems = (plan.interventions[prest] || []).filter(function(s){ return s >= semDebut && s <= semFin; });
        if (sems.length > 0) interventionsMois.push({ prest: prest, sems: sems });
      });
      var carteMois = document.createElement("div");
      carteMois.style.cssText = "background:var(--blanc);border-radius:12px;padding:12px 14px";
      var entete = document.createElement("div");
      entete.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:" + (interventionsMois.length ? "10px" : "0");
      entete.innerHTML = "<span style='font-size:14px;font-weight:700;color:var(--txt)'>" + moisNoms[moi] + "</span>" +
        "<span style='font-size:10px;color:#6E6E73'>S" + semDebut + "-S" + semFin + "</span>";
      carteMois.appendChild(entete);
      if (interventionsMois.length === 0) {
        var vide = document.createElement("div");
        vide.style.cssText = "font-size:12px;color:var(--txt-2);font-style:italic";
        vide.textContent = "Aucune intervention";
        carteMois.appendChild(vide);
      } else {
        interventionsMois.forEach(function(item) {
          var ligne = document.createElement("div");
          ligne.style.cssText = "display:flex;align-items:center;gap:8px;padding:6px 0";
          var pastille = document.createElement("div");
          pastille.style.cssText = "width:10px;height:10px;border-radius:3px;flex-shrink:0;background:" + (PREST_COULEURS[item.prest] || "var(--or-2)");
          ligne.appendChild(pastille);
          var nom = document.createElement("div");
          nom.style.cssText = "flex:1;font-size:13px;font-weight:600;color:var(--txt)";
          nom.textContent = item.prest;
          ligne.appendChild(nom);
          var semLabels = document.createElement("div");
          semLabels.style.cssText = "font-size:11px;color:var(--txt-3);font-weight:500";
          semLabels.textContent = item.sems.map(function(s){ return "S" + s; }).join(", ");
          ligne.appendChild(semLabels);
          carteMois.appendChild(ligne);
        });
      }
      vueVerticale.appendChild(carteMois);
    }
    corps.appendChild(vueVerticale);

    // Tableau 52 semaines
    var tableWrap = document.createElement("div");
    tableWrap.className = "planning-vue-grille";
    tableWrap.style.cssText = "overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:12px;background:var(--blanc);padding:12px";

    var semNumRow = document.createElement("div");
    semNumRow.style.cssText = "display:flex;gap:2px;margin-bottom:6px;align-items:center";
    var lblSem = document.createElement("div");
    lblSem.style.cssText = "width:80px;flex-shrink:0;font-size:9px;color:var(--txt-2);font-weight:600;text-transform:uppercase";
    lblSem.textContent = "Semaine";
    semNumRow.appendChild(lblSem);
    // Groupes de 4 semaines (13 groupes = 52)
    for (var s=1; s<=52; s++) {
      var cell = document.createElement("div");
      cell.style.cssText = "width:16px;flex-shrink:0;text-align:center;font-size:7px;color:" + (s%4===0?"var(--txt-3)":"rgba(0,0,0,.12)");
      cell.textContent = s%4===0 ? String(s) : "";
      semNumRow.appendChild(cell);
    }
    tableWrap.appendChild(semNumRow);

    // Ligne par prestation
    Object.keys(plan.interventions).forEach(function(prest) {
      var semaines = plan.interventions[prest] || [];
      var row = document.createElement("div");
      row.style.cssText = "display:flex;gap:2px;margin-bottom:4px;align-items:center";
      var lbl = document.createElement("div");
      lbl.style.cssText = "width:80px;flex-shrink:0;font-size:10px;font-weight:600;color:" + (PREST_COULEURS[prest]||"#86868B");
      lbl.textContent = prest;
      row.appendChild(lbl);
      for (var s2=1; s2<=52; s2++) {
        var dot = document.createElement("div");
        var actif = semaines.indexOf(s2) >= 0;
        dot.style.cssText = "width:16px;height:16px;flex-shrink:0;border-radius:3px;cursor:pointer;background:" + (actif ? (PREST_COULEURS[prest]||"#F2842C") : "#EFEFF2") + ";transition:transform .1s";
        dot.title = "S" + s2;
        (function(prest2, sem, dotEl, plan2) {
          dotEl.onclick = function() {
            var idx2 = plan2.interventions[prest2].indexOf(sem);
            if (idx2 >= 0) {
              plan2.interventions[prest2].splice(idx2, 1);
              dotEl.style.background = "rgba(255,255,255,.05)";
            } else {
              plan2.interventions[prest2].push(sem);
              plan2.interventions[prest2].sort(function(a,b){return a-b;});
              dotEl.style.background = PREST_COULEURS[prest2]||"var(--or-2)";
            }
            localStorage.setItem("ecoservizi_planning", JSON.stringify(plannings));
            // Mettre \u00E0 jour le chip de l\u00E9gende
            var chips = legende.querySelectorAll("button");
            chips.forEach(function(ch) {
              if (ch.getAttribute("data-prest") === prest2) {
                var nb = plan2.interventions[prest2].length;
                ch.textContent = prest2 + (nb > 0 ? " (" + nb + ")" : " +");
                ch.style.background = nb > 0 ? (PREST_COULEURS[prest2]||"var(--txt-3)") : "transparent";
                ch.style.color = nb > 0 ? "var(--blanc)" : (PREST_COULEURS[prest2]||"var(--txt-3)");
              }
            });
          };
          dotEl.onmouseenter = function(){ dotEl.style.transform="scale(1.3)"; };
          dotEl.onmouseleave = function(){ dotEl.style.transform="scale(1)"; };
        })(prest, s2, dot, plan);
        row.appendChild(dot);
      }
      tableWrap.appendChild(row);
    });

    // Ligne semaine courante
    var semCourante = getSemaineCourante();
    var rows = tableWrap.querySelectorAll("div[style*='display:flex']");
    // Ajouter indicateur semaine courante
    var indicRow = document.createElement("div");
    indicRow.style.cssText = "display:flex;gap:2px;margin-top:6px;align-items:center";
    var indicLbl = document.createElement("div");
    indicLbl.style.cssText = "width:80px;flex-shrink:0;font-size:9px;color:var(--or-2);font-weight:600";
    indicLbl.textContent = "Auj. S" + semCourante;
    indicRow.appendChild(indicLbl);
    for (var s3=1; s3<=52; s3++) {
      var tick = document.createElement("div");
      tick.style.cssText = "width:16px;height:3px;flex-shrink:0;border-radius:2px;background:" + (s3===semCourante?"var(--or-2)":"transparent");
      indicRow.appendChild(tick);
    }
    tableWrap.appendChild(indicRow);
    corps.appendChild(tableWrap);
  }

  // Onglet "Ajouter client"
  function creerOnglet(texte, actif) {
    var btn = document.createElement("button");
    btn.style.cssText = "flex-shrink:0;padding:6px 14px;border-radius:20px;border:none;font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;background:" + (actif?"rgba(100,181,246,.3)":"rgba(255,255,255,.08)") + ";color:" + (actif?"var(--bleu)":"var(--txt-3)");
    btn.textContent = texte;
    return btn;
  }

  plannings.forEach(function(plan) {
    var ong = creerOnglet(plan.client, false);
    (function(p) {
      ong.onclick = function() {
        onglets.querySelectorAll("button").forEach(function(b){ b.style.background="rgba(255,255,255,.08)"; b.style.color="var(--txt-3)"; });
        ong.style.background="rgba(100,181,246,.3)"; ong.style.color="var(--bleu)";
        afficherClient(p);
      };
    })(plan);
    onglets.appendChild(ong);
  });

  // Bouton + nouveau client
  var btnNew = document.createElement("button");
  btnNew.style.cssText = "flex-shrink:0;padding:6px 14px;border-radius:20px;border:none;font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;background:rgba(232,101,10,.2);color:var(--or-2)";
  btnNew.textContent = "+ Nouveau";
  btnNew.onclick = function(){ ouvrirNouveauClientPlanning(plannings, function(){ pn.remove(); ouvrirPlanning(); }); };
  onglets.appendChild(btnNew);

  pn.appendChild(hdr); pn.appendChild(onglets); pn.appendChild(corps);
  document.body.appendChild(pn);

  // Afficher le premier client par d\u00E9faut
  if (plannings.length > 0) {
    onglets.querySelectorAll("button")[0].click();
  }
}


function afficherSemaineEnCours(plannings, parentPn) {
  var semaine = getSemaineCourante();
  var annee = new Date().getFullYear();
  var lundi = getLundiSemaine(annee, semaine);
  var JOURS = ["dim","lun","mar","mer","jeu","ven","sam"];
  var MOIS = ["jan","fev","mar","avr","mai","jun","jul","aou","sep","oct","nov","dec"];
  var lundiStr = JOURS[lundi.getDay()] + " " + lundi.getDate() + " " + MOIS[lundi.getMonth()];

  var ancien = document.getElementById("panneau-semaine");
  if (ancien) ancien.remove();
  var pn = document.createElement("div");
  pn.id = "panneau-semaine";
  pn.style.cssText = "position:fixed;inset:0;z-index:9999999;background:var(--fond);display:flex;flex-direction:column;font-family:-apple-system,sans-serif";

  var hdr = document.createElement("div");
  hdr.style.cssText = "background:linear-gradient(135deg,var(--or-2),var(--or));padding:14px 16px;padding-top:calc(env(safe-area-inset-top,44px)+6px);display:flex;align-items:center;justify-content:space-between;flex-shrink:0";
  hdr.innerHTML = "<div><div style='font-size:17px;font-weight:700;color:var(--blanc)'>Semaine " + semaine + "</div><div style='font-size:12px;color:rgba(255,255,255,.8);margin-top:2px'>A partir du " + lundiStr + " " + annee + "</div></div>";
  var btnF2 = document.createElement("button");
  btnF2.style.cssText = "background:rgba(255,255,255,.2);border:none;color:var(--blanc);padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnF2.textContent = "Retour";
  btnF2.onclick = function(){ pn.remove(); };
  hdr.appendChild(btnF2);

  var body = document.createElement("div");
  body.style.cssText = "flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px";

  // Collecter tout ce qui est pr\u00E9vu cette semaine
  var previsions = [];
  plannings.forEach(function(plan) {
    Object.keys(plan.interventions).forEach(function(prest) {
      if ((plan.interventions[prest]||[]).indexOf(semaine) >= 0) {
        previsions.push({ client: plan.client, prest: prest, designation: plan.designation || "" });
      }
    });
  });

  if (!previsions.length) {
    body.innerHTML = "<div style='text-align:center;color:var(--txt-3);padding:60px 20px;font-size:15px'>Aucune intervention prevue cette semaine</div>";
  } else {
    // R\u00E9sum\u00E9
    var resume = document.createElement("div");
    resume.style.cssText = "background:linear-gradient(135deg,var(--or-2),var(--or));border-radius:14px;padding:16px;margin-bottom:14px;color:var(--blanc)";
    resume.innerHTML = "<div style='font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;opacity:.8;margin-bottom:4px'>Total semaine " + semaine + "</div><div style='font-size:28px;font-weight:200'>" + previsions.length + " intervention" + (previsions.length > 1 ? "s" : "") + "</div><div style='font-size:12px;opacity:.7;margin-top:4px'>" + [...new Set(previsions.map(function(p){return p.client;}))].join(" \u00B7 ") + "</div>";
    body.appendChild(resume);

    // Grouper par client
    var parClient = {};
    previsions.forEach(function(p) {
      if (!parClient[p.client]) parClient[p.client] = [];
      parClient[p.client].push(p);
    });

    Object.keys(parClient).forEach(function(client) {
      var card = document.createElement("div");
      card.style.cssText = "background:var(--blanc);border-radius:14px;padding:14px;margin-bottom:10px";
      var titreClient = document.createElement("div");
      titreClient.style.cssText = "font-size:15px;font-weight:700;color:var(--txt);margin-bottom:10px";
      var desig = parClient[client][0].designation;
      titreClient.innerHTML = echapper(client) + (desig ? "<span style='font-size:11px;font-weight:400;color:var(--txt-3);margin-left:8px'>" + echapper(desig) + "</span>" : "");
      card.appendChild(titreClient);
      var prestRow = document.createElement("div");
      prestRow.style.cssText = "display:flex;flex-wrap:wrap;gap:6px";
      parClient[client].forEach(function(p) {
        var chip = document.createElement("div");
        chip.style.cssText = "padding:5px 14px;border-radius:20px;font-size:12px;font-weight:600;color:var(--blanc);background:" + (PREST_COULEURS[p.prest]||"var(--txt-3)");
        chip.textContent = p.prest;
        prestRow.appendChild(chip);
      });
      card.appendChild(prestRow);

      // Bouton pr\u00E9vention
      var btnPrev = document.createElement("button");
      btnPrev.style.cssText = "width:100%;height:38px;border-radius:10px;background:rgba(232,101,10,.15);border:none;color:var(--or-2);font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;margin-top:10px";
      btnPrev.textContent = "Envoyer avis de passage";
      (function(cl) {
        btnPrev.onclick = function() {
          pn.remove();
          if (parentPn) parentPn.remove();
          // Pr\u00E9-remplir la pr\u00E9vention avec ce client
          setTimeout(function() {
            ouvrirPanneauBI();
            setTimeout(function() {
              ouvrirOngletPrevention();
              var inp = document.getElementById("prev-client-search");
              if (inp) { inp.value = cl; rechercherClientPrev(cl); }
            }, 200);
          }, 100);
        };
      })(client);
      card.appendChild(btnPrev);
      body.appendChild(card);
    });
  }

  pn.appendChild(hdr); pn.appendChild(body);
  document.body.appendChild(pn);
}

function ouvrirHistoriqueClient(nomClient, devisFiltres, tousDevis) {
  var ancien = document.getElementById("panneau-histo-client");
  if (ancien) ancien.remove();
  var pn = document.createElement("div");
  pn.id = "panneau-histo-client";
  pn.style.cssText = "position:fixed;inset:0;z-index:9999999;background:var(--gris3);display:flex;flex-direction:column;font-family:-apple-system,sans-serif";
  var hdr = document.createElement("div");
  hdr.style.cssText = "background:linear-gradient(135deg,var(--or-2),var(--or));color:var(--blanc);padding:12px 16px;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;padding-top:calc(env(safe-area-inset-top,44px)+6px)";
  hdr.innerHTML = "<div><div style='font-size:17px;font-weight:700'>" + echapper(nomClient) + "</div><div style='font-size:12px;opacity:.8;margin-top:2px'>" + devisFiltres.length + " devis</div></div>";
  var btnF = document.createElement("button");
  btnF.style.cssText = "background:rgba(255,255,255,.25);border:none;color:var(--blanc);padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnF.textContent = "Fermer";
  btnF.onclick = function(){ pn.remove(); };
  hdr.appendChild(btnF);
  var body = document.createElement("div");
  body.style.cssText = "flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px";
  if (!devisFiltres.length) {
    body.innerHTML = "<div style='text-align:center;color:var(--txt-3);padding:40px;font-size:14px'>Aucun devis pour ce client</div>";
  } else {
    var totalCA = devisFiltres.reduce(function(s,d){return s+(d.totalTTC||0);},0);
    var carte = document.createElement("div");
    carte.style.cssText = "background:linear-gradient(135deg,var(--or-2),var(--or));border-radius:14px;padding:16px;margin-bottom:14px;color:var(--blanc)";
    carte.innerHTML = "<div style='font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;opacity:.8;margin-bottom:4px'>Total client</div><div style='font-size:30px;font-weight:200'>" + totalCA.toLocaleString("fr-FR",{minimumFractionDigits:2}) + " EUR TTC</div><div style='font-size:12px;opacity:.7;margin-top:4px'>" + devisFiltres.length + " devis</div>";
    body.appendChild(carte);
    afficherListeDevis(devisFiltres, body);
  }
  pn.appendChild(hdr); pn.appendChild(body);
  document.body.appendChild(pn);
}
function getSemaineCourante() {
  var now = new Date();
  var debut = new Date(now.getFullYear(), 0, 4);
  var diff = now - debut;
  return Math.ceil((diff / 86400000 + (debut.getDay()||7) - 1) / 7);
}

function ouvrirEditPlanning(clientNom, plannings, callback) {
  var plan = plannings.find(function(p){ return p.client===clientNom; });
  if (!plan) return;
  var popup = document.createElement("div");
  popup.style.cssText = "position:fixed;inset:0;z-index:9999999;background:rgba(0,0,0,.8);display:flex;align-items:flex-end;justify-content:center;font-family:-apple-system,sans-serif";
  var box = document.createElement("div");
  box.style.cssText = "background:var(--blanc);border-radius:20px 20px 0 0;padding:20px 16px;width:100%;max-width:430px;max-height:80vh;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:calc(env(safe-area-inset-bottom,34px)+20px)";
  box.innerHTML = "<div style='font-size:17px;font-weight:700;color:var(--txt);margin-bottom:4px'>" + echapper(clientNom) + "</div>" +
    "<div style='font-size:12px;color:#86868B;margin-bottom:16px'>Entrez les numeros de semaines separes par des virgules</div>";
  var PRESTS = ["TONTE","FAUCHAGE","FEUILLES","TAILLE","DESHERBAGE","ELAGAGE"];
  var inputs = {};
  PRESTS.forEach(function(p) {
    var sems = (plan.interventions[p] || []).join(",");
    var row = document.createElement("div");
    row.style.cssText = "margin-bottom:12px";
    var lbl = document.createElement("div");
    lbl.style.cssText = "font-size:11px;font-weight:700;color:" + (PREST_COULEURS[p]||"var(--txt-3)") + ";margin-bottom:4px;text-transform:uppercase;letter-spacing:.05em";
    lbl.textContent = p;
    var inp = document.createElement("input");
    inp.type = "text"; inp.value = sems;
    inp.placeholder = "ex: 14,16,18,20";
    inp.style.cssText = "width:100%;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:var(--fond);color:var(--txt);font-size:14px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none";
    inputs[p] = inp;
    row.appendChild(lbl); row.appendChild(inp);
    box.appendChild(row);
  });
  var btnSave = document.createElement("button");
  btnSave.style.cssText = "width:100%;height:48px;border-radius:12px;background:linear-gradient(135deg,var(--or-2),var(--or));border:none;color:var(--blanc);font-size:15px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif;margin-top:8px";
  btnSave.textContent = "Sauvegarder";
  btnSave.onclick = function() {
    PRESTS.forEach(function(p) {
      var val = inputs[p].value.trim();
      if (val) {
        plan.interventions[p] = val.split(",").map(function(s){ return parseInt(s.trim()); }).filter(function(n){ return !isNaN(n) && n>=1 && n<=52; });
      } else {
        delete plan.interventions[p];
      }
    });
    localStorage.setItem("ecoservizi_planning", JSON.stringify(plannings));
    popup.remove();
    afficherToast("Planning sauvegarde !");
    if (callback) callback();
  };
  var btnAnn = document.createElement("button");
  btnAnn.style.cssText = "width:100%;height:44px;border-radius:12px;background:rgba(255,255,255,.08);border:none;color:var(--txt-3);font-size:14px;cursor:pointer;font-family:-apple-system,sans-serif;margin-top:8px";
  btnAnn.textContent = "Annuler";
  btnAnn.onclick = function(){ popup.remove(); };
  box.appendChild(btnSave); box.appendChild(btnAnn);
  popup.appendChild(box);
  popup.onclick = function(e){ if(e.target===popup) popup.remove(); };
  document.body.appendChild(popup);
}

// Copier le planning d'un client source vers un autre (existant ou nouveau)
function copierPlanningVers(planSrc, plannings, callback) {
  var popup = document.createElement("div");
  popup.style.cssText = "position:fixed;inset:0;z-index:99999999;background:rgba(0,0,0,.85);display:flex;align-items:flex-end;justify-content:center;font-family:-apple-system,sans-serif";
  var box = document.createElement("div");
  box.style.cssText = "background:var(--blanc);border-radius:20px 20px 0 0;padding:20px 16px;width:100%;max-width:430px;max-height:85vh;display:flex;flex-direction:column;padding-bottom:calc(env(safe-area-inset-bottom,34px)+16px)";

  var nbSem = Object.keys(planSrc.interventions||{}).reduce(function(s,k){ return s + (planSrc.interventions[k]||[]).length; }, 0);
  var hdr = document.createElement("div");
  hdr.style.cssText = "margin-bottom:16px;flex-shrink:0";
  hdr.innerHTML = "<div style='font-size:17px;font-weight:700;color:var(--txt)'>Copier le planning</div>" +
    "<div style='font-size:12px;color:var(--txt-3);margin-top:3px'>Depuis <b style='color:var(--or-2)'>" + echapper(planSrc.client) + "</b> &middot; " + nbSem + " passage" + (nbSem>1?"s":"") + "</div>";
  box.appendChild(hdr);

  var corps = document.createElement("div");
  corps.style.cssText = "overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1";
  box.appendChild(corps);

  // Nouveau client
  var lbl1 = document.createElement("div");
  lbl1.style.cssText = "font-size:11px;font-weight:700;color:var(--txt-3);margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em";
  lbl1.textContent = "Vers un nouveau client";
  var inpNew = document.createElement("input");
  inpNew.type = "text"; inpNew.placeholder = "Nom du nouveau client";
  inpNew.style.cssText = "width:100%;padding:12px 14px;border:1.5px solid rgba(0,0,0,.12);border-radius:10px;background:var(--fond);color:var(--txt);font-size:15px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none;margin-bottom:8px;box-sizing:border-box";
  var btnNew = document.createElement("button");
  btnNew.style.cssText = "width:100%;height:46px;border-radius:12px;background:linear-gradient(135deg,var(--or-2),var(--or));border:none;color:var(--blanc);font-size:14px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif;margin-bottom:18px";
  btnNew.textContent = "Creer et coller";
  btnNew.onclick = function() {
    var nom = inpNew.value.trim().toUpperCase();
    if (!nom) { afficherToast("Entre un nom"); return; }
    if (plannings.find(function(p){ return p.client===nom; })) { afficherToast("Client deja existant - utilise la liste en dessous"); return; }
    plannings.push({ client: nom, interventions: JSON.parse(JSON.stringify(planSrc.interventions||{})), designation: "" });
    localStorage.setItem("ecoservizi_planning", JSON.stringify(plannings));
    popup.remove();
    afficherToast("Planning copie vers " + nom);
    if (callback) callback();
  };
  corps.appendChild(lbl1); corps.appendChild(inpNew); corps.appendChild(btnNew);

  // Client existant
  var autres = plannings.filter(function(p){ return p.client !== planSrc.client; })
    .sort(function(a,b){ return (a.client||"").localeCompare(b.client||""); });
  if (autres.length) {
    var lbl2 = document.createElement("div");
    lbl2.style.cssText = "font-size:11px;font-weight:700;color:var(--txt-3);margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em";
    lbl2.textContent = "Ou coller sur un client existant";
    corps.appendChild(lbl2);
    autres.forEach(function(p) {
      var row = document.createElement("button");
      row.style.cssText = "width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;border-radius:11px;border:1px solid var(--bord);background:var(--carte-2);color:var(--txt);font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;margin-bottom:8px;text-align:left";
      var cur = Object.keys(p.interventions||{}).reduce(function(s,k){ return s + (p.interventions[k]||[]).length; }, 0);
      row.innerHTML = "<span>" + echapper(p.client) + "</span><span style='font-size:11px;color:var(--txt-3);font-weight:400'>" + (cur ? cur + " passages" : "vide") + " →</span>";
      row.onclick = function() {
        var msg = cur
          ? echapper(p.client) + " a deja " + cur + " passages.\n\nOK = remplacer par le planning de " + planSrc.client + "\nAnnuler = ne rien faire"
          : "Coller le planning de " + planSrc.client + " sur " + p.client + " ?";
        if (!confirm(msg)) return;
        p.interventions = JSON.parse(JSON.stringify(planSrc.interventions||{}));
        localStorage.setItem("ecoservizi_planning", JSON.stringify(plannings));
        popup.remove();
        afficherToast("Planning copie vers " + p.client);
        if (callback) callback();
      };
      corps.appendChild(row);
    });
  }

  var btnAnn = document.createElement("button");
  btnAnn.style.cssText = "width:100%;height:44px;border-radius:12px;background:var(--survol);border:none;color:var(--txt-2);font-size:14px;cursor:pointer;font-family:-apple-system,sans-serif;margin-top:4px";
  btnAnn.textContent = "Annuler";
  btnAnn.onclick = function(){ popup.remove(); };
  corps.appendChild(btnAnn);

  box.appendChild(corps);
  popup.appendChild(box);
  document.body.appendChild(popup);
}

function ouvrirNouveauClientPlanning(plannings, callback) {
  var popup = document.createElement("div");
  popup.style.cssText = "position:fixed;inset:0;z-index:9999999;background:rgba(0,0,0,.85);display:flex;align-items:flex-end;justify-content:center;font-family:-apple-system,sans-serif";
  var box = document.createElement("div");
  box.style.cssText = "background:var(--blanc);border-radius:20px 20px 0 0;padding:20px 16px;width:100%;max-width:430px;max-height:85vh;display:flex;flex-direction:column;padding-bottom:calc(env(safe-area-inset-bottom,34px)+16px)";

  // Header
  var hdr = document.createElement("div");
  hdr.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-shrink:0";
  hdr.innerHTML = "<div style='font-size:17px;font-weight:700;color:var(--txt)'>Nouveau client planning</div>";
  var btnX = document.createElement("button");
  btnX.style.cssText = "background:rgba(255,255,255,.08);border:none;color:var(--txt-3);width:28px;height:28px;border-radius:14px;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center";
  btnX.textContent = "\u00D7";
  btnX.onclick = function(){ popup.remove(); };
  hdr.appendChild(btnX);
  box.appendChild(hdr);

  // Onglets
  var onglets = document.createElement("div");
  onglets.style.cssText = "display:flex;gap:6px;margin-bottom:16px;flex-shrink:0";
  var ongManuel = document.createElement("button");
  ongManuel.style.cssText = "flex:1;padding:9px;border-radius:10px;border:none;font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;background:rgba(232,101,10,.25);color:var(--or-2)";
  ongManuel.textContent = "Manuel";
  var ongIA = document.createElement("button");
  ongIA.style.cssText = "flex:1;padding:9px;border-radius:10px;border:none;font-size:13px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif;background:rgba(255,255,255,.08);color:var(--txt-3)";
  ongIA.innerHTML = "\u2728 Generer avec IA";
  onglets.appendChild(ongManuel); onglets.appendChild(ongIA);
  box.appendChild(onglets);

  // Contenu scrollable
  var corps = document.createElement("div");
  corps.style.cssText = "overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1";
  box.appendChild(corps);

  // \u2500\u2500 Panneau Manuel \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  var pManuel = document.createElement("div");
  var inp = document.createElement("input");
  inp.type = "text"; inp.placeholder = "Nom du client (ex: DUPONT SAS)";
  inp.style.cssText = "width:100%;padding:12px 14px;border:1.5px solid rgba(0,0,0,.12);border-radius:10px;background:var(--fond);color:var(--txt);font-size:15px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none;margin-bottom:12px;display:block;box-sizing:border-box";

  // Copier le planning d'un client existant
  var lblCopie = document.createElement("div");
  lblCopie.style.cssText = "font-size:11px;font-weight:700;color:var(--txt-3);margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em";
  lblCopie.textContent = "Copier les semaines depuis (optionnel)";
  var selCopie = document.createElement("select");
  selCopie.style.cssText = "width:100%;padding:12px 14px;border:1.5px solid rgba(0,0,0,.12);border-radius:10px;background:var(--fond);color:var(--txt);font-size:15px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none;margin-bottom:12px;display:block;box-sizing:border-box";
  var optVide = document.createElement("option");
  optVide.value = ""; optVide.textContent = "Planning vierge";
  selCopie.appendChild(optVide);
  plannings.slice().sort(function(a,b){ return (a.client||"").localeCompare(b.client||""); }).forEach(function(p) {
    var nbSem = Object.keys(p.interventions||{}).reduce(function(s,k){ return s + (p.interventions[k]||[]).length; }, 0);
    var o = document.createElement("option");
    o.value = p.client;
    o.textContent = p.client + (nbSem ? " (" + nbSem + " passages)" : "");
    selCopie.appendChild(o);
  });

  var btnCr = document.createElement("button");
  btnCr.style.cssText = "width:100%;height:48px;border-radius:12px;background:linear-gradient(135deg,var(--or-2),var(--or));border:none;color:var(--blanc);font-size:15px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif";
  btnCr.textContent = "Creer le planning";
  btnCr.onclick = function() {
    var nom = inp.value.trim().toUpperCase();
    if (!nom) { afficherToast("Entre un nom"); return; }
    if (plannings.find(function(p){ return p.client===nom; })) { afficherToast("Client deja existant"); return; }
    var interventions = {};
    var src = selCopie.value;
    if (src) {
      var planSrc = plannings.find(function(p){ return p.client===src; });
      if (planSrc) interventions = JSON.parse(JSON.stringify(planSrc.interventions || {}));
    }
    plannings.push({ client: nom, interventions: interventions, designation: "" });
    localStorage.setItem("ecoservizi_planning", JSON.stringify(plannings));
    popup.remove();
    afficherToast(src ? (nom + " cree depuis " + src) : (nom + " ajoute !"));
    if (callback) callback();
  };
  pManuel.appendChild(inp);
  pManuel.appendChild(lblCopie);
  pManuel.appendChild(selCopie);
  pManuel.appendChild(btnCr);
  corps.appendChild(pManuel);

  // \u2500\u2500 Panneau IA \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  var pIA = document.createElement("div");
  pIA.style.display = "none";

  var lblNom = document.createElement("div");
  lblNom.style.cssText = "font-size:11px;font-weight:700;color:var(--txt-3);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px";
  lblNom.textContent = "Nom du client";
  var inpNom = document.createElement("input");
  inpNom.type = "text"; inpNom.placeholder = "Ex: NOUVEAU CLIENT SAS";
  inpNom.style.cssText = "width:100%;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:var(--fond);color:var(--txt);font-size:14px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none;margin-bottom:12px;display:block;box-sizing:border-box";

  var lblDesc = document.createElement("div");
  lblDesc.style.cssText = "font-size:11px;font-weight:700;color:var(--txt-3);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px";
  lblDesc.textContent = "Prestations du contrat";
  var taDesc = document.createElement("textarea");
  taDesc.placeholder = "Ex: 10 tontes, 2 fauchages, 1 taille de haie, 3 desherbage...";
  taDesc.rows = 3;
  taDesc.style.cssText = "width:100%;padding:10px 12px;border:1.5px solid rgba(0,0,0,.12);border-radius:9px;background:var(--fond);color:var(--txt);font-size:14px;font-family:-apple-system,sans-serif;outline:none;resize:none;-webkit-appearance:none;margin-bottom:14px;display:block;box-sizing:border-box;line-height:1.4";

  var hint = document.createElement("div");
  hint.style.cssText = "background:rgba(47,107,69,.15);border-radius:10px;padding:10px 12px;margin-bottom:14px;font-size:12px;color:rgba(155,89,208,.9);line-height:1.5";
  hint.textContent = "L'IA va analyser les plannings existants pour caler les interventions sur les memes semaines que tes clients actuels.";

  var resultIA = document.createElement("div");
  resultIA.id = "planning-ia-result";

  var btnGen = document.createElement("button");
  btnGen.style.cssText = "width:100%;height:50px;border-radius:12px;background:linear-gradient(135deg,var(--violet),var(--violet-2));border:none;color:var(--blanc);font-size:15px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;gap:8px";
  btnGen.innerHTML = "<svg width='16' height='16' viewBox='0 0 24 24' fill='none'><path d='M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z' fill='white'/></svg> Generer le planning";
  btnGen.onclick = function() {
    var nom = inpNom.value.trim().toUpperCase();
    var desc = taDesc.value.trim();
    if (!nom) { afficherToast("Entre le nom du client"); return; }
    if (!desc) { afficherToast("Decris les prestations du contrat"); return; }
    if (plannings.find(function(p){ return p.client===nom; })) { afficherToast("Client deja existant"); return; }
    var apiKey = localStorage.getItem("ecoservizi_api_key") || "";
    if (!apiKey) { afficherToast("Cle API manquante - Reglages > Assistant IA"); return; }

    btnGen.textContent = "Generation en cours..."; btnGen.disabled = true;
    resultIA.innerHTML = "<div style='text-align:center;color:var(--txt-3);padding:16px;font-size:13px'>Analyse des plannings existants...</div>";

    // Construire le contexte des plannings existants
    var contexte = "Plannings existants:\n";
    plannings.forEach(function(p) {
      contexte += "\n" + p.client + ":\n";
      Object.keys(p.interventions).forEach(function(prest) {
        contexte += "  " + prest + ": semaines " + (p.interventions[prest]||[]).join(",") + "\n";
      });
    });

    fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type":"application/json", "Authorization":"Bearer " + apiKey },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        max_tokens: 800,
        messages: [
          {role:"system", content:"Tu es un expert en planification de travaux de paysagisme. Ton role: generer un planning annuel sur 52 semaines pour un nouveau client, en repartissant les interventions intelligemment sur les memes semaines que les clients existants (pour optimiser les deplacements), en evitant les semaines sans activite deja planifiee sauf si necessaire. Reponds UNIQUEMENT en JSON valide: {\"prests\":{\"TONTE\":[1,4,7],\"FAUCHAGE\":[10,20],\"TAILLE\":[15]}} avec les noms de prestations en majuscules (TONTE, FAUCHAGE, TAILLE, DESHERBAGE, FEUILLES, ELAGAGE) et les numeros de semaines. Ne reponds QUE du JSON."},
          {role:"user", content:"Nouveau client: " + nom + "\nPrestations du contrat: " + desc + "\n\n" + contexte}
        ]
      })
    })
    .then(function(r){ return r.json(); })
    .then(function(data) {
      btnGen.innerHTML = "<svg width='16' height='16' viewBox='0 0 24 24' fill='none'><path d='M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z' fill='white'/></svg> Generer le planning";
      btnGen.disabled = false;
      try {
        var raw = data.choices && data.choices[0] ? data.choices[0].message.content : "";
        var parsed = JSON.parse(raw.replace(/```json|```/g,"").trim());
        var prests = parsed.prests || parsed;
        resultIA.innerHTML = "";

        // Aper\u00E7u
        var prevDiv = document.createElement("div");
        prevDiv.style.cssText = "background:var(--fond);border-radius:12px;padding:14px;margin-bottom:12px";
        var prevTitre = document.createElement("div");
        prevTitre.style.cssText = "font-size:12px;font-weight:700;color:#3E8A5A;text-transform:uppercase;letter-spacing:.08em;margin-bottom:10px";
        prevTitre.textContent = "Planning genere pour " + nom;
        prevDiv.appendChild(prevTitre);
        Object.keys(prests).forEach(function(prest) {
          var sems = prests[prest] || [];
          var row = document.createElement("div");
          row.style.cssText = "display:flex;align-items:center;gap:8px;margin-bottom:6px";
          var chip = document.createElement("div");
          chip.style.cssText = "padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;color:var(--blanc);background:" + (PREST_COULEURS[prest]||"var(--txt-3)") + ";flex-shrink:0;min-width:80px;text-align:center";
          chip.textContent = prest;
          var semsDiv = document.createElement("div");
          semsDiv.style.cssText = "font-size:12px;color:var(--txt-3);flex:1";
          semsDiv.textContent = sems.length + " fois - S" + sems.slice(0,4).join(", S") + (sems.length > 4 ? "..." : "");
          row.appendChild(chip); row.appendChild(semsDiv);
          prevDiv.appendChild(row);
        });
        resultIA.appendChild(prevDiv);

        var btnApply = document.createElement("button");
        btnApply.style.cssText = "width:100%;height:50px;border-radius:12px;background:linear-gradient(135deg,var(--or-2),var(--or));border:none;color:var(--blanc);font-size:15px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif;margin-bottom:8px";
        btnApply.textContent = "Valider et ajouter au planning";
        btnApply.onclick = function() {
          plannings.push({ client: nom, interventions: prests, designation: "" });
          localStorage.setItem("ecoservizi_planning", JSON.stringify(plannings));
          popup.remove();
          afficherToast(nom + " ajoute avec " + Object.keys(prests).length + " prestations !");
          if (callback) callback();
        };
        var btnRegen = document.createElement("button");
        btnRegen.style.cssText = "width:100%;height:40px;border-radius:12px;background:rgba(47,107,69,.2);border:none;color:#3E8A5A;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
        btnRegen.textContent = "Regenerer";
        btnRegen.onclick = function() { resultIA.innerHTML = ""; btnGen.click(); };
        resultIA.appendChild(btnApply);
        resultIA.appendChild(btnRegen);
      } catch(e) {
        resultIA.innerHTML = "<div style='color:var(--erreur);padding:10px;text-align:center;font-size:13px'>Erreur de generation. Reformule et reessaie.</div>";
      }
    })
    .catch(function() {
      btnGen.innerHTML = "Generer le planning"; btnGen.disabled = false;
      resultIA.innerHTML = "<div style='color:var(--erreur);padding:10px;text-align:center;font-size:13px'>Erreur de connexion.</div>";
    });
  };

  pIA.appendChild(lblNom); pIA.appendChild(inpNom);
  pIA.appendChild(lblDesc); pIA.appendChild(taDesc);
  pIA.appendChild(hint); pIA.appendChild(resultIA); pIA.appendChild(btnGen);
  corps.appendChild(pIA);

  // Switcher onglets
  ongManuel.onclick = function() {
    ongManuel.style.background = "rgba(232,101,10,.25)"; ongManuel.style.color = "var(--or-2)";
    ongIA.style.background = "rgba(255,255,255,.08)"; ongIA.style.color = "var(--txt-3)";
    pManuel.style.display = "block"; pIA.style.display = "none";
  };
  ongIA.onclick = function() {
    ongIA.style.background = "rgba(47,107,69,.3)"; ongIA.style.color = "#3E8A5A";
    ongManuel.style.background = "rgba(255,255,255,.08)"; ongManuel.style.color = "var(--txt-3)";
    pManuel.style.display = "none"; pIA.style.display = "block";
  };

  popup.appendChild(box);
  popup.onclick = function(e){ if(e.target===popup) popup.remove(); };
  document.body.appendChild(popup);
}



// \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550
// MODULE CAMPAGNE MAIL
// \u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550

var CAMPAGNES_MODELES = [
  {
    id: "printemps",
    titre: "Offre printemps",
    emoji: "\u1F331",
    sujet: "ECO SERVIZI - Pr\u00E9parez votre jardin pour le printemps !",
    corps: "Bonjour,\n\nLe printemps approche et c'est le moment id\u00E9al pour pr\u00E9parer vos espaces verts !\n\nChez "+SOCIETE_NOM+", nous vous proposons :\n\n\u1F33F Tonte et mise en forme de vos pelouses\n\u2702\uFE0F Taille de haies et arbustes\n\u1F338 Nettoyage et pr\u00E9paration des massifs\n\u1F331 Plantation et entretien saisonnier\n\nProfitez de notre expertise pour un jardin impeccable d\u00E8s les beaux jours.\n\nContactez-nous pour obtenir un devis gratuit !\n\nCordialement,\nL'\u00E9quipe \"+SOCIETE_NOM+\"\nTel : 06 88 12 02 83\ncontact.ecoservizi@gmail.com"
  },
  {
    id: "automne",
    titre: "Nettoyage automne",
    emoji: "\u1F342",
    sujet: "ECO SERVIZI - Pr\u00E9parez votre jardin pour l'hiver",
    corps: "Bonjour,\n\nL'automne est l\u00E0 ! C'est le moment de pr\u00E9parer vos espaces verts pour affronter l'hiver dans les meilleures conditions.\n\nNos prestations automnales :\n\n\u1F342 Ramassage de feuilles\n\u2702\uFE0F Taille d'automne de vos haies\n\u1F33F Fauchage et d\u00E9broussaillage\n\u1F331 Traitement et protection de vos plantations\n\nN'attendez pas que votre jardin soit envahi ! Faites appel \u00E0 nos \u00E9quipes d\u00E8s maintenant.\n\nCordialement,\nL'\u00E9quipe \"+SOCIETE_NOM+\"\nTel : 06 88 12 02 83\ncontact.ecoservizi@gmail.com"
  },
  {
    id: "renouvellement",
    titre: "Renouvellement contrat",
    emoji: "\u1F4CB",
    sujet: "ECO SERVIZI - Renouvellement de votre contrat d'entretien",
    corps: "Bonjour,\n\nNous esp\u00E9rons que vous \u00EAtes satisfait(e) de nos services d'entretien de vos espaces verts.\n\n\u00C0 l'approche du renouvellement de votre contrat, nous souhaitons vous recontacter pour :\n\n\u2705 Faire le bilan de l'ann\u00E9e \u00E9coul\u00E9e\n\u2705 Adapter nos prestations \u00E0 vos besoins\n\u2705 Vous proposer notre offre pour la prochaine saison\n\nNous restons \u00E0 votre disposition pour convenir d'un rendez-vous ou r\u00E9pondre \u00E0 vos questions.\n\nMerci de votre confiance.\n\nCordialement,\nL'\u00E9quipe \"+SOCIETE_NOM+\"\nTel : 06 88 12 02 83\ncontact.ecoservizi@gmail.com"
  },
  {
    id: "voeux",
    titre: "V\u0153ux de fin d'ann\u00E9e",
    emoji: "\u1F384",
    sujet: "ECO SERVIZI vous souhaite une excellente ann\u00E9e !",
    corps: "Bonjour,\n\n\u00C0 l'occasion de la nouvelle ann\u00E9e, toute l'\u00E9quipe \"+SOCIETE_NOM+\" vous adresse ses meilleurs v\u0153ux.\n\nNous vous souhaitons une excellente ann\u00E9e, pleine de sant\u00E9, de bonheur et de beaux projets.\n\nMerci de nous faire confiance pour l'entretien de vos espaces verts. C'est gr\u00E2ce \u00E0 vous que nous pouvons continuer \u00E0 grandir et \u00E0 am\u00E9liorer nos services.\n\nNous nous r\u00E9jouissons de continuer \u00E0 travailler avec vous en cette nouvelle ann\u00E9e.\n\nChaleureusement,\nL'\u00E9quipe \"+SOCIETE_NOM+\"\nTel : 06 88 12 02 83\ncontact.ecoservizi@gmail.com"
  },
  {
    id: "nouveaute",
    titre: "Nouveau service",
    emoji: "\u2728",
    sujet: "ECO SERVIZI - D\u00E9couvrez nos nouveaux services",
    corps: "Bonjour,\n\n"+SOCIETE_NOM+" \u00E9volue et nous sommes ravis de vous annoncer de nouvelles prestations !\n\nNos nouveaut\u00E9s :\n\n\u1F333 \u00C9lagage et abattage d'arbres\n\u1F3E1 Am\u00E9nagement et cr\u00E9ation de jardins\n\u1F4A7 Installation de syst\u00E8mes d'arrosage automatique\n\u1F33F Conseils personnalis\u00E9s en v\u00E9g\u00E9talisation\n\nFaites confiance \u00E0 notre \u00E9quipe de professionnels pour embellir et valoriser vos espaces ext\u00E9rieurs.\n\nContactez-nous pour en savoir plus !\n\nCordialement,\nL'\u00E9quipe \"+SOCIETE_NOM+\"\nTel : 06 88 12 02 83\ncontact.ecoservizi@gmail.com"
  }
];

function ouvrirCampagneMail() {
  var ancien = document.getElementById("panneau-campagne");
  if (ancien) ancien.remove();

  var pn = document.createElement("div");
  pn.id = "panneau-campagne";
  pn.style.cssText = "position:fixed;inset:0;z-index:999999;background:var(--fond);display:flex;flex-direction:column;font-family:-apple-system,sans-serif";

  // Header
  var hdr = document.createElement("div");
  hdr.style.cssText = "background:linear-gradient(135deg,#18181F,#111116);padding:14px 16px;padding-top:calc(env(safe-area-inset-top,44px)+6px);display:flex;align-items:center;justify-content:space-between;flex-shrink:0";
  hdr.innerHTML = "<div><div style='font-size:17px;font-weight:700;color:var(--blanc)'>Campagne mail</div><div style='font-size:11px;color:rgba(255,255,255,.6);margin-top:2px'>Envoyer a tous vos clients</div></div>";
  var btnF = document.createElement("button");
  btnF.style.cssText = "background:rgba(255,255,255,.1);border:none;color:var(--blanc);padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnF.textContent = "Fermer";
  btnF.onclick = function(){ pn.remove(); };
  hdr.appendChild(btnF);

  // Corps scrollable
  var body = document.createElement("div");
  body.style.cssText = "flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px";

  // \u2500\u2500 Section mod\u00E8les \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  var titreModeles = document.createElement("div");
  titreModeles.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--txt-3);margin-bottom:10px";
  titreModeles.textContent = "Modeles prets";
  body.appendChild(titreModeles);

  CAMPAGNES_MODELES.forEach(function(m) {
    var card = document.createElement("button");
    card.style.cssText = "width:100%;background:var(--blanc);border:none;border-radius:14px;padding:14px 16px;margin-bottom:8px;display:flex;align-items:center;gap:12px;cursor:pointer;font-family:-apple-system,sans-serif;text-align:left";
    var ico = document.createElement("div");
    ico.style.cssText = "width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,#18181F,#111116);display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0";
    ico.textContent = m.emoji;
    var info = document.createElement("div");
    info.innerHTML = "<div style='font-size:15px;font-weight:600;color:var(--blanc);margin-bottom:3px'>" + echapper(m.titre) + "</div><div style='font-size:12px;color:var(--txt-3)'>" + echapper(m.sujet) + "</div>";
    card.appendChild(ico); card.appendChild(info);
    (function(modele){ card.onclick = function(){ ouvrirEditeurCampagne(modele, pn); }; })(m);
    body.appendChild(card);
  });

  // \u2500\u2500 Nouvelle campagne avec IA \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  var sep = document.createElement("div");
  sep.style.cssText = "font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--txt-3);margin:16px 0 10px";
  sep.textContent = "Creer avec l'IA";
  body.appendChild(sep);

  var cardIA = document.createElement("button");
  cardIA.style.cssText = "width:100%;background:linear-gradient(135deg,#2D1B69,#1A0F40);border:none;border-radius:14px;padding:16px;display:flex;align-items:center;gap:12px;cursor:pointer;font-family:-apple-system,sans-serif;text-align:left;margin-bottom:8px";
  cardIA.innerHTML = "<div style='width:44px;height:44px;border-radius:12px;background:rgba(47,107,69,.4);display:flex;align-items:center;justify-content:center;flex-shrink:0'><svg width='22' height='22' viewBox='0 0 24 24' fill='none'><path d='M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z' fill='white'/></svg></div><div><div style='font-size:15px;font-weight:600;color:var(--blanc);margin-bottom:3px'>Nouvelle campagne IA</div><div style='font-size:12px;color:rgba(255,255,255,.6)'>Decris ton objectif, ChatGPT redige</div></div>";
  cardIA.onclick = function(){ ouvrirIACampagne(pn); };
  body.appendChild(cardIA);

  // \u2500\u2500 Campagne libre \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  var cardLibre = document.createElement("button");
  cardLibre.style.cssText = "width:100%;background:var(--blanc);border:none;border-radius:14px;padding:16px;display:flex;align-items:center;gap:12px;cursor:pointer;font-family:-apple-system,sans-serif;text-align:left;margin-bottom:20px";
  cardLibre.innerHTML = "<div style='width:44px;height:44px;border-radius:12px;background:rgba(232,101,10,.2);display:flex;align-items:center;justify-content:center;flex-shrink:0'><svg width='22' height='22' viewBox='0 0 24 24' fill='none'><path d='M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7' stroke='var(--or-2)' stroke-width='2' stroke-linecap='round'/><path d='M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z' stroke='var(--or-2)' stroke-width='2' stroke-linecap='round'/></svg></div><div><div style='font-size:15px;font-weight:600;color:var(--blanc);margin-bottom:3px'>Message libre</div><div style='font-size:12px;color:var(--txt-3)'>Ecrire ton propre message</div></div>";
  cardLibre.onclick = function(){ ouvrirEditeurCampagne({id:"libre",titre:"Message libre",emoji:"\u270F\uFE0F",sujet:"",corps:""}, pn); };
  body.appendChild(cardLibre);

  pn.appendChild(hdr); pn.appendChild(body);
  document.body.appendChild(pn);
}

function ouvrirIACampagne(parentPn) {
  var popup = document.createElement("div");
  popup.style.cssText = "position:fixed;inset:0;z-index:9999999;background:var(--fond);display:flex;flex-direction:column;font-family:-apple-system,sans-serif";

  var hdr = document.createElement("div");
  hdr.style.cssText = "background:linear-gradient(135deg,var(--violet),var(--violet-2));padding:14px 16px;padding-top:calc(env(safe-area-inset-top,44px)+6px);display:flex;align-items:center;justify-content:space-between;flex-shrink:0";
  hdr.innerHTML = "<div><div style='font-size:17px;font-weight:700;color:var(--blanc)'>\u2728 IA - Campagne mail</div><div style='font-size:11px;color:rgba(255,255,255,.7);margin-top:2px'>Decris ton objectif</div></div>";
  var btnRetour = document.createElement("button");
  btnRetour.style.cssText = "background:rgba(255,255,255,.15);border:none;color:var(--blanc);padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnRetour.textContent = "Retour";
  btnRetour.onclick = function(){ popup.remove(); };
  hdr.appendChild(btnRetour);

  var body = document.createElement("div");
  body.style.cssText = "flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:16px";

  // Instructions
  var hint = document.createElement("div");
  hint.style.cssText = "background:var(--blanc);border-radius:12px;padding:14px;margin-bottom:14px;font-size:13px;color:var(--txt-3);line-height:1.6";
  hint.textContent = "Exemples :\n- Offre sp\u00E9ciale taille de haie pour l'automne avec 10% de remise\n- Rappel aux clients pour le nettoyage hivernal\n- Pr\u00E9sentation de notre nouveau service d'\u00E9lagage";
  body.appendChild(hint);

  // Zone de saisie
  var label = document.createElement("div");
  label.style.cssText = "font-size:12px;color:var(--txt-3);margin-bottom:6px;text-transform:uppercase;letter-spacing:.08em;font-weight:700";
  label.textContent = "D\u00E9cris ta campagne";
  body.appendChild(label);

  var ta = document.createElement("textarea");
  ta.placeholder = "Ex: Je veux envoyer un mail pour proposer une remise de 15% sur la tonte de printemps...";
  ta.rows = 4;
  ta.style.cssText = "width:100%;padding:12px 14px;border:1.5px solid rgba(0,0,0,.12);border-radius:12px;background:var(--blanc);color:var(--txt);font-size:15px;font-family:-apple-system,sans-serif;outline:none;resize:none;-webkit-appearance:none;display:block;box-sizing:border-box;margin-bottom:14px";
  body.appendChild(ta);

  // R\u00E9sultat IA
  var resultDiv = document.createElement("div");
  resultDiv.id = "ia-campagne-result";
  body.appendChild(resultDiv);

  // Bouton g\u00E9n\u00E9rer
  var btnGen = document.createElement("button");
  btnGen.style.cssText = "width:100%;height:52px;border-radius:14px;background:linear-gradient(135deg,var(--violet),var(--violet-2));border:none;color:var(--blanc);font-size:15px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;gap:8px";
  btnGen.innerHTML = "<svg width='18' height='18' viewBox='0 0 24 24' fill='none'><path d='M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z' fill='white'/></svg> Generer avec ChatGPT";
  btnGen.onclick = function() {
    var desc = ta.value.trim();
    if (!desc) { afficherToast("Decris d'abord ta campagne"); return; }
    var apiKey = localStorage.getItem("ecoservizi_api_key") || "";
    if (!apiKey) { afficherToast("Cle API manquante - Reglages > Assistant IA"); return; }
    btnGen.textContent = "Generation en cours..."; btnGen.disabled = true;
    resultDiv.innerHTML = "<div style='text-align:center;color:var(--txt-3);padding:20px;font-size:14px'>ChatGPT redige votre campagne...</div>";
    fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type":"application/json", "Authorization":"Bearer " + apiKey },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        max_tokens: 600,
        messages: [
          {role:"system", content:"Tu es un expert en communication pour ECO SERVIZI, entreprise de elagage en Seine-et-Marne. Redige un mail de campagne commercial professionnel et chaleureux. Reponds UNIQUEMENT en JSON: {\"sujet\":\"sujet du mail\",\"corps\":\"corps du mail complet avec sauts de ligne\"}. Le mail doit finir par la signature ECO SERVIZI, Tel : 06 88 12 02 83, contact.ecoservizi@gmail.com. Ne reponds QUE du JSON."},
          {role:"user", content:"Objectif de la campagne: " + desc}
        ]
      })
    })
    .then(function(r){ return r.json(); })
    .then(function(data) {
      btnGen.innerHTML = "<svg width='18' height='18' viewBox='0 0 24 24' fill='none'><path d='M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z' fill='white'/></svg> Generer avec ChatGPT";
      btnGen.disabled = false;
      try {
        var raw = data.choices && data.choices[0] ? data.choices[0].message.content : "";
        var parsed = JSON.parse(raw.replace(/```json|```/g,"").trim());
        var modeleIA = { id:"ia_"+Date.now(), titre:"Campagne IA", emoji:"\u2728", sujet:parsed.sujet, corps:parsed.corps };
        resultDiv.innerHTML = "";
        var preview = document.createElement("div");
        preview.style.cssText = "background:var(--blanc);border-radius:12px;padding:14px;margin-bottom:12px";
        preview.innerHTML = "<div style='font-size:10px;font-weight:700;color:var(--txt-3);text-transform:uppercase;letter-spacing:.08em;margin-bottom:8px'>Apercu gener\u00E9</div><div style='font-size:13px;font-weight:600;color:var(--or-2);margin-bottom:6px'>" + echapper(parsed.sujet) + "</div><div style='font-size:13px;color:var(--txt);white-space:pre-wrap;line-height:1.5'>" + echapper(parsed.corps.substring(0,300)) + (parsed.corps.length > 300 ? "..." : "") + "</div>";
        resultDiv.appendChild(preview);
        var btnUtiliser = document.createElement("button");
        btnUtiliser.style.cssText = "width:100%;height:50px;border-radius:14px;background:linear-gradient(135deg,var(--or-2),var(--or));border:none;color:var(--blanc);font-size:15px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif";
        btnUtiliser.textContent = "Utiliser ce mail";
        btnUtiliser.onclick = function(){ popup.remove(); if(parentPn) parentPn.remove(); ouvrirEditeurCampagne(modeleIA, null); };
        resultDiv.appendChild(btnUtiliser);
      } catch(e) {
        resultDiv.innerHTML = "<div style='color:var(--erreur);padding:10px;text-align:center;font-size:13px'>Erreur de g\u00E9n\u00E9ration. R\u00E9essaie.</div>";
      }
    })
    .catch(function() {
      btnGen.innerHTML = "Generer avec ChatGPT"; btnGen.disabled = false;
      resultDiv.innerHTML = "<div style='color:var(--erreur);padding:10px;text-align:center;font-size:13px'>Erreur de connexion.</div>";
    });
  };

  pn.appendChild(hdr); pn.appendChild(body); pn.appendChild(btnGen);

  // Padding sous le bouton
  var padBtn = document.createElement("div");
  padBtn.style.cssText = "height:calc(env(safe-area-inset-bottom,34px)+16px);background:var(--fond);flex-shrink:0";
  pn.appendChild(padBtn);

  var pn = popup;
  document.body.appendChild(popup);
}

function ouvrirEditeurCampagne(modele, parentPn) {
  var popup = document.createElement("div");
  popup.style.cssText = "position:fixed;inset:0;z-index:9999999;background:var(--fond);display:flex;flex-direction:column;font-family:-apple-system,sans-serif";

  var hdr = document.createElement("div");
  hdr.style.cssText = "background:linear-gradient(135deg,#18181F,#111116);padding:14px 16px;padding-top:calc(env(safe-area-inset-top,44px)+6px);display:flex;align-items:center;justify-content:space-between;flex-shrink:0";
  hdr.innerHTML = "<div style='font-size:17px;font-weight:700;color:var(--blanc)'>" + modele.emoji + " " + echapper(modele.titre) + "</div>";
  var btnRet = document.createElement("button");
  btnRet.style.cssText = "background:rgba(255,255,255,.1);border:none;color:var(--blanc);padding:6px 14px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer;font-family:-apple-system,sans-serif";
  btnRet.textContent = "Retour";
  btnRet.onclick = function(){ popup.remove(); };
  hdr.appendChild(btnRet);

  var body = document.createElement("div");
  body.style.cssText = "flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px";

  // Sujet
  var lblSujet = document.createElement("div");
  lblSujet.style.cssText = "font-size:11px;font-weight:700;color:var(--txt-3);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px";
  lblSujet.textContent = "Sujet du mail";
  var inpSujet = document.createElement("input");
  inpSujet.type = "text";
  inpSujet.value = modele.sujet;
  inpSujet.placeholder = "Sujet de votre campagne";
  inpSujet.style.cssText = "width:100%;padding:12px 14px;border:1.5px solid rgba(0,0,0,.12);border-radius:10px;background:var(--blanc);color:var(--txt);font-size:15px;font-family:-apple-system,sans-serif;outline:none;-webkit-appearance:none;display:block;box-sizing:border-box;margin-bottom:14px";

  // Corps
  var lblCorps = document.createElement("div");
  lblCorps.style.cssText = "font-size:11px;font-weight:700;color:var(--txt-3);text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px";
  lblCorps.textContent = "Corps du mail";
  var taCorps = document.createElement("textarea");
  taCorps.value = modele.corps;
  taCorps.rows = 12;
  taCorps.style.cssText = "width:100%;padding:12px 14px;border:1.5px solid rgba(0,0,0,.12);border-radius:10px;background:var(--blanc);color:var(--txt);font-size:14px;font-family:-apple-system,sans-serif;outline:none;resize:none;-webkit-appearance:none;display:block;box-sizing:border-box;margin-bottom:14px;line-height:1.5";

  // Destinataires
  var lblDest = document.createElement("div");
  lblDest.style.cssText = "font-size:11px;font-weight:700;color:var(--txt-3);text-transform:uppercase;letter-spacing:.08em;margin-bottom:8px";
  lblDest.textContent = "Destinataires";
  var destInfo = document.createElement("div");
  destInfo.style.cssText = "background:var(--blanc);border-radius:10px;padding:12px 14px;margin-bottom:14px;font-size:13px;color:var(--txt-3)";
  destInfo.textContent = "Chargement des clients...";

  // Charger les clients depuis Firebase
  var emails = [];
  db.collection("clients").get().then(function(snap) {
    var clients = [];
    snap.forEach(function(doc) {
      var d = doc.data();
      if (d.email) clients.push({nom: d.nom||"", email: d.email});
    });
    emails = clients.map(function(c){ return c.email; });
    destInfo.innerHTML = "<div style='font-size:15px;font-weight:600;color:var(--blanc);margin-bottom:4px'>" + clients.length + " clients avec email</div><div style='font-size:11px;color:var(--txt-2)'>" + clients.slice(0,3).map(function(c){return echapper(c.nom);}).join(", ") + (clients.length > 3 ? " et " + (clients.length-3) + " autres" : "") + "</div>";
    if (clients.length === 0) {
      destInfo.innerHTML = "<div style='color:var(--erreur);font-size:13px'>Aucun client avec email dans votre base</div>";
    }
  }).catch(function(){ destInfo.textContent = "Erreur chargement clients"; });

  body.appendChild(lblSujet); body.appendChild(inpSujet);
  body.appendChild(lblCorps); body.appendChild(taCorps);
  body.appendChild(lblDest); body.appendChild(destInfo);

  // Bouton envoyer
  var footer = document.createElement("div");
  footer.style.cssText = "flex-shrink:0;padding:14px;padding-bottom:calc(env(safe-area-inset-bottom,34px)+10px);background:var(--fond);border-top:.5px solid #2C2C2E";
  var btnEnvoyer = document.createElement("button");
  btnEnvoyer.style.cssText = "width:100%;height:52px;border-radius:14px;background:linear-gradient(135deg,#18181F,#111116);border:none;color:var(--blanc);font-size:15px;font-weight:700;cursor:pointer;font-family:-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;gap:8px";
  btnEnvoyer.innerHTML = "<svg width='18' height='18' viewBox='0 0 24 24' fill='none'><path d='M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/></svg> Envoyer la campagne";
  btnEnvoyer.onclick = function() {
    var sujet = inpSujet.value.trim();
    var corps = taCorps.value.trim();
    if (!sujet) { afficherToast("Entre un sujet"); return; }
    if (!corps) { afficherToast("Entre le corps du mail"); return; }
    if (!emails.length) { afficherToast("Aucun client avec email"); return; }
    var bcc = emails.map(function(e){ return encodeURIComponent(e); }).join(",");
    var nl = "%0D%0A";
    var corpsEnc = corps.split("\n").map(function(l){ return encodeURIComponent(l); }).join(nl);
    window.location.href = "mailto:contact.ecoservizi@gmail.com?bcc=" + bcc
      + "&subject=" + encodeURIComponent(sujet)
      + "&body=" + corpsEnc;
    afficherToast("Mail prepare - " + emails.length + " destinataires en BCC");
    setTimeout(function(){ popup.remove(); if(parentPn) parentPn.remove(); }, 1000);
  };
  footer.appendChild(btnEnvoyer);

  popup.appendChild(hdr); popup.appendChild(body); popup.appendChild(footer);
  document.body.appendChild(popup);
}


function init() {
  chargerSociete();
  // Attacher evenements pave
  var touches = ["7","8","9","4","5","6","1","2","3",".","0"];
  for (var i = 0; i < touches.length; i++) {
    (function(k) {
      var id = k === "." ? "tv" : "t" + k;
      var b = trouverEl(id);
      if (b) b.onclick = function() { appuyerTouche(k); };
    })(touches[i]);
  }
  var teff = trouverEl("teff");
  if (teff) teff.onclick = function() { appuyerTouche("X"); };
  var tok = trouverEl("tok");
  if (tok) tok.onclick = fermerPave;

  // Prestations
  var plist = ["haie", "tonte", "elagage", "abattage", "evac"];
  for (var i = 0; i < plist.length; i++) {
    (function(p) {
      var b = trouverEl("bp-" + p);
      if (b) b.onclick = function() { togglePrest(p); };
    })(plist[i]);
  }
  var bAutre = trouverEl("bp-autre");
  if (bAutre) bAutre.onclick = function() { toggleAutre("main"); };

  // Intervenants
  for (var i = 1; i <= 4; i++) {
    (function(n) {
      var b = trouverEl("bi-" + n);
      if (b) b.onclick = function() { setInterv(n); };
    })(i);
  }

  // Champs
  var cth = trouverEl("ct-h");
  if (cth) cth.onclick = function() { ouvrirPave("h", "ct-h", "cur-h"); };
  var cts = trouverEl("ct-s");
  if (cts) cts.onclick = function() { ouvrirPave("s", "ct-s", "cur-s"); };

  // Autre texte main
  var tAutreMain = trouverEl("txt-autre-main");
  if (tAutreMain) tAutreMain.oninput = function() { etat.autreTexte = this.value; calculer(); };

  // Photos main
  var inputPhMain = trouverEl("input-photo-main");
  if (inputPhMain) inputPhMain.onchange = function() { ajouterPhotos("main", this); };

  // Boutons
  var btnAjout = trouverEl("btn-ajouter-desig");
  if (btnAjout) btnAjout.onclick = ajouterLigne;
  var btnReset = trouverEl("btn-reset");
  if (btnReset) btnReset.onclick = reinitialiser;
  var btnDevis = trouverEl("btn-vers-devis");
  if (btnDevis) btnDevis.onclick = function() { allerVers("devis"); };
  var btnVisu = trouverEl("btn-visualiser");
  if (btnVisu) btnVisu.onclick = visualiserDevis;
  var btnRetour = trouverEl("btn-retour");
  if (btnRetour) btnRetour.onclick = function() { allerVers("calc"); };
  var btnND = trouverEl("btn-nouveau-devis");
  if (btnND) btnND.onclick = function() { reinitialiser(); allerVers("calc"); };

  // Clients
  var btnMesClients = trouverEl("btn-mes-clients");
  if (btnMesClients) btnMesClients.onclick = ouvrirClientsPourDevis;
  if (typeof initAutocompleteClient === "function") initAutocompleteClient();
  var btnSauverClient = trouverEl("btn-sauver-client");
  if (btnSauverClient) btnSauverClient.onclick = sauverClientActuel;

  // Date et numero
  var d = new Date();
  var dd = ("0" + d.getDate()).slice(-2);
  var mm = ("0" + (d.getMonth() + 1)).slice(-2);
  var yyyy = d.getFullYear();
  var dDate = trouverEl("d-date");
  if (dDate) dDate.value = dd + "/" + mm + "/" + yyyy;
  // Numero de devis auto-incremente depuis Firebase
  var dNum = trouverEl("d-num");
  if (dNum) {
    var yyyy2 = yyyy, mm2 = mm;
    db.collection("config").doc("devis").get().then(function(doc) {
      var dernierNum = 0;
      if (doc.exists) {
        var data = doc.data();
        // Reset si nouvelle annee/mois
        if (data.annee === yyyy2 && data.mois === mm2) {
          dernierNum = data.num || 0;
        }
      }
      var numStr = String(dernierNum + 1).padStart(3, "0");
      if (dNum) dNum.value = yyyy2 + "-" + mm2 + "-" + numStr;
    }).catch(function() {
      if (dNum) dNum.value = yyyy2 + "-" + mm2 + "-001";
    });
  }

  // Onglets
  var oCalc = trouverEl("ong-calc");
  if (oCalc) oCalc.onclick = function() { allerVers("calc"); };
  var oDevis = trouverEl("ong-devis");
  if (oDevis) oDevis.onclick = function() { allerVers("devis"); };

  // Fermer install
  var btnFI = trouverEl("btn-fermer-install");
  if (btnFI) btnFI.onclick = function() { trouverEl("barre-install").classList.remove("visible"); };

  // Banner install
  var sa = window.navigator.standalone === true || window.matchMedia("(display-mode:standalone)").matches;
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (ios && !sa) {
    var bi = trouverEl("barre-install");
    if (bi) bi.classList.add("visible");
  }

  // Mode sombre
  if (localStorage.getItem("eco_dark") === "1") {
    modeSombre = true;
    document.body.classList.add("dark");
    var btnD = document.getElementById("btn-dark");
    if (btnD) btnD.textContent = "\u2600\uFE0F";
  }

  // Demarrage : afficher choix utilisateur
  document.getElementById("app").style.display = "none";

  // Verifier si session active avec utilisateur connu
  var sessionActive = localStorage.getItem("eco_connecte") === "1";
  var userId = localStorage.getItem("eco_user");

  if (sessionActive && userId) {
    // Recharger l'utilisateur depuis Firebase et ouvrir directement
    chargerUtilisateurs(function(users) {
      var u = users.find(function(x){ return x.id === userId; });
      if (u) {
        utilisateurActuel = u;
        ouvrirAccueil();
      } else {
        afficherChoixUsers();
      }
    });
  } else {
    afficherChoixUsers();
  }

  afficherPhotos("main");
  calculer();
}


// === PWA : manifest + service worker inline (fichier unique) ===
(function() {
  // 1. Manifest inline via Blob
  try {
    var manifest = {
      name: "ECO SERVIZI",
      short_name: "ECO SERVIZI",
      start_url: ".",
      display: "standalone",
      background_color: "#09090B",
      theme_color: "#09090B",
      icons: []
    };
    var mBlob = new Blob([JSON.stringify(manifest)], { type: "application/json" });
    var mUrl = URL.createObjectURL(mBlob);
    var link = document.createElement("link");
    link.rel = "manifest";
    link.href = mUrl;
    document.head.appendChild(link);
  } catch (e) { /* ignore */ }

  // 2. Service Worker inline : cache l'app pour chargement hors-ligne
  if ("serviceWorker" in navigator) {
    var swCode = [
      "var CACHE = 'ecoservizi-v1';",
      "self.addEventListener('install', function(e){ self.skipWaiting(); });",
      "self.addEventListener('activate', function(e){ e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.map(function(k){ if(k!==CACHE) return caches.delete(k); })); }).then(function(){ return self.clients.claim(); })); });",
      "self.addEventListener('fetch', function(e){",
      "  var req = e.request;",
      "  if (req.method !== 'GET') return;",
      "  var url = new URL(req.url);",
      "  // Ne pas intercepter Firebase/Firestore (gere sa propre persistance)",
      "  if (url.hostname.indexOf('firestore') >= 0 || url.hostname.indexOf('googleapis') >= 0 || url.hostname.indexOf('firebaseio') >= 0 || url.hostname.indexOf('gstatic') >= 0) return;",
      "  // CACHE D'ABORD (stale-while-revalidate) : affichage instantane, maj en arriere-plan",
      "  e.respondWith(",
      "    caches.match(req).then(function(cached){",
      "      var reseau = fetch(req).then(function(res){",
      "        if (res && res.status === 200 && url.origin === location.origin) {",
      "          var copy = res.clone();",
      "          caches.open(CACHE).then(function(cache){ try { cache.put(req, copy); } catch(err){} });",
      "        }",
      "        return res;",
      "      }).catch(function(){ return cached; });",
      "      return cached || reseau;",
      "    })",
      "  );",
      "});"
    ].join("\n");
    try {
      var swBlob = new Blob([swCode], { type: "text/javascript" });
      var swUrl = URL.createObjectURL(swBlob);
      navigator.serviceWorker.register(swUrl).then(function(reg) {
        // SW enregistre
      }).catch(function(err) {
        console.warn("Service Worker non enregistre:", err.message);
      });
    } catch (e) { /* ignore */ }
  }
})();


window.addEventListener("load", function(){ init(); if (typeof majIndicateurReseau === "function") majIndicateurReseau(); });
