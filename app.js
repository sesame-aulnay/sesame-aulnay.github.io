{
const S = window.SITE;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const eur = n => Number(n).toLocaleString("fr-FR") + " €";
const longDay = d => d.toLocaleDateString("fr-FR", {weekday: "long", day: "numeric", month: "long"});

/* ---------- annonces ---------- */
const DEPS = {"28": "Eure-et-Loir", "60": "Oise", "77": "Seine-et-Marne", "78": "Yvelines", "91": "Essonne", "92": "Hauts-de-Seine", "93": "Seine-Saint-Denis", "94": "Val-de-Marne", "95": "Val-d'Oise"};
const PAGE = 12;
let ads = [], shown = PAGE;
const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[-']/g, " ");
function filtered() {
  const q = norm($("q").value.trim()), dep = $("dep").value, max = Number($("max").value) || Infinity, tri = $("tri").value;
  const list = ads.filter(a => (!q || norm(a.titre).includes(q) || (a.cp || "").startsWith(q)) && (!dep || a.dep === dep) && (a.prix || 0) <= max);
  list.sort(tri === "ville" ? (x, y) => x.titre.localeCompare(y.titre, "fr") : tri === "prixd" ? (x, y) => y.prix - x.prix : (x, y) => x.prix - y.prix);
  return list;
}
function card(a) {
  return `<article class="card">
      <div class="im">${/^https:\/\//.test(a.image || "") || /^img\//.test(a.image || "") ? `<img src="${esc(a.image)}" alt="" loading="lazy" decoding="async">` : ""}<span>Terrain + maison</span></div>
      <div class="bd">
        <h3 class="serif">${esc(a.titre)}</h3>
        <div class="loc">${esc(a.ville)}</div>
        <div class="facts">${[a.maison && "Maison " + a.maison + " m²", a.terrain && "Terrain " + a.terrain + " m²", a.chambres && a.chambres + " chambres"].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join("")}</div>
        ${a.prix ? `<div class="price">${esc(eur(a.prix))}<small>terrain + maison</small></div>` : ""}
        <div class="act">${/^https:\/\//.test(a.lien || "") ? `<a href="${esc(a.lien)}" target="_blank" rel="noopener">Voir l’annonce</a>` : ""}<button type="button" data-rdv="${esc(a.id)}">Prendre rdv</button></div>
      </div>
    </article>`;
}
function renderAds() {
  const list = filtered();
  $("count").textContent = `${list.length} annonce${list.length > 1 ? "s" : ""}${list.length !== ads.length ? " sur " + ads.length : ""}`;
  $("list").innerHTML = list.length ? list.slice(0, shown).map(card).join("") : `<div class="empty">Aucune annonce ne correspond à cette recherche. Élargissez les critères, ou demandez un rendez-vous : nous avons aussi des terrains qui ne sont pas encore en ligne.</div>`;
  $("more").hidden = list.length <= shown;
  $("more").textContent = `Voir plus d’annonces (${list.length - shown} restantes)`;
}
let qt = 0;
["q", "dep", "max", "tri"].forEach(id => $(id).addEventListener(id === "q" ? "input" : "change", () => { clearTimeout(qt); qt = setTimeout(() => { shown = PAGE; renderAds(); }, id === "q" ? 150 : 0); }));
$("more").onclick = () => { shown += PAGE * 2; renderAds(); };
function chooseAd(id) {
  const ad = ads.find(a => a.id === id);
  $("bien").value = ad ? ad.id : "";
  $("bienBox").hidden = !ad;
  if (ad) $("bienTxt").textContent = `${ad.titre} · ${eur(ad.prix)} · réf. ${ad.id}`;
}
$("bienX").onclick = () => chooseAd("");
$("list").addEventListener("click", e => {
  const b = e.target.closest("[data-rdv]"); if (!b) return;
  chooseAd(b.dataset.rdv);
  $("rdv").scrollIntoView();
});
fetch("annonces.json", {cache: "no-store"}).then(r => r.json()).then(d => {
  ads = (d.annonces || []).filter(a => a && a.id);
  $("sample").hidden = !d.exemple;
  const deps = [...new Set(ads.map(a => a.dep))].sort();
  $("dep").insertAdjacentHTML("beforeend", deps.map(k => `<option value="${esc(k)}">${esc((DEPS[k] || "Département") + " (" + k + ")")}</option>`).join(""));
  $("max").querySelectorAll("option[value='']~option").forEach(o => { o.value = o.textContent; o.textContent = "Jusqu’à " + eur(o.value); });
  renderAds();
}).catch(() => { $("list").innerHTML = `<div class="empty">Les annonces n’ont pas pu être chargées. Réessayez dans un instant.</div>`; });

/* bouton flottant : masqué quand le formulaire est à l'écran */
const vis = {};
const fabObs = new IntersectionObserver(es => { es.forEach(e => vis[e.target.id || "hero"] = e.isIntersecting); $("fab").classList.toggle("off", !!(vis.rdv || vis.hero)); }, {threshold: .15});
fabObs.observe($("rdv")); fabObs.observe(document.querySelector(".hero .btns"));

/* ---------- créneaux ---------- */
let taken = {}, closed = new Set();
const today = new Date(); today.setHours(0, 0, 0, 0);
const first = new Date(today); first.setDate(first.getDate() + S.minDays);
const last = new Date(today); last.setDate(last.getDate() + S.weeks * 7);
const monday = d => { const m = new Date(d); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m; };
let wk = monday(first), day = null, time = null;

const hoursOf = d => (S.hours[d.getDay()] || []).filter(h => h < 12 || h >= 14);
const free = (d, h) => (taken[`${iso(d)} ${h}`] || 0) < S.capacity;
const dayOpen = d => d >= first && d <= last && !closed.has(iso(d)) && hoursOf(d).some(h => free(d, h));

function renderWeek() {
  const end = new Date(wk); end.setDate(end.getDate() + 6);
  $("wk").textContent = `${wk.getDate()} ${wk.toLocaleDateString("fr-FR", {month: "short"})} – ${end.getDate()} ${end.toLocaleDateString("fr-FR", {month: "short", year: "numeric"})}`;
  $("prev").disabled = wk <= monday(first);
  $("next").disabled = end >= last;
  $("days").innerHTML = Array.from({length: 7}, (_, i) => {
    const d = new Date(wk); d.setDate(d.getDate() + i);
    const on = day && iso(d) === iso(day);
    return `<button type="button" class="day" data-d="${iso(d)}" aria-pressed="${!!on}" ${dayOpen(d) ? "" : "disabled"} aria-label="${esc(longDay(d))}"><small>${d.toLocaleDateString("fr-FR", {weekday: "short"}).replace(".", "")}</small><span>${d.getDate()}</span></button>`;
  }).join("");
}
function renderSlots() {
  if (!day) { $("slots").innerHTML = ""; $("slotHint").textContent = "Choisissez d’abord un jour."; return; }
  $("slots").innerHTML = hoursOf(day).map(h => `<button type="button" class="slot" data-h="${h}" aria-pressed="${time === h}" ${free(day, h) ? "" : "disabled"}>${h}h00</button>`).join("");
  $("slotHint").textContent = `Créneaux d’une heure le ${longDay(day)}.`;
}
function recap() {
  $("rMode").textContent = $("mVi").checked ? "En visio" : "À l’agence";
  $("rDay").textContent = day ? longDay(day) : "—";
  $("rTime").textContent = time != null ? `${time}h00 – ${time + 1}h00` : "—";
  $("s1").classList.add("fin");
  $("s2").classList.toggle("fin", !!day);
  $("s3").classList.toggle("fin", time != null);
}
$("days").addEventListener("click", e => {
  const b = e.target.closest("[data-d]"); if (!b || b.disabled) return;
  const [y, m, dd] = b.dataset.d.split("-").map(Number);
  day = new Date(y, m - 1, dd); time = null;
  renderWeek(); renderSlots(); recap();
});
$("slots").addEventListener("click", e => {
  const b = e.target.closest("[data-h]"); if (!b || b.disabled) return;
  time = Number(b.dataset.h); renderSlots(); recap();
});
$("prev").onclick = () => { wk.setDate(wk.getDate() - 7); renderWeek(); };
$("next").onclick = () => { wk.setDate(wk.getDate() + 7); renderWeek(); };
document.querySelectorAll("input[name=mode]").forEach(r => r.onchange = recap);
// si aucune journée ouverte cette semaine, passer à la suivante
function firstOpenWeek() {
  for (let i = 0; i < S.weeks + 1; i++) {
    if (Array.from({length: 7}, (_, k) => { const d = new Date(wk); d.setDate(d.getDate() + k); return dayOpen(d); }).some(Boolean)) return;
    wk.setDate(wk.getDate() + 7);
  }
}
fetch("reservations.json", {cache: "no-store"}).then(r => r.json()).then(d => {
  (d.valides || []).forEach(v => { const h = parseInt(String(v.heure), 10), k = `${v.date} ${h}`; if (v.date && !isNaN(h)) taken[k] = (taken[k] || 0) + (Number(v.places) || 1); });
  closed = new Set(d.fermetures || []);
}).catch(() => {}).finally(() => { firstOpenWeek(); renderWeek(); renderSlots(); recap(); });
renderWeek(); recap();

/* ---------- envoi ---------- */
const REQ = ["prenom", "nom", "tel", "mail", "secteur"];
const form = $("form"), msg = $("msg");
form.addEventListener("input", e => e.target.closest(".f")?.classList.remove("bad"));
form.addEventListener("submit", async e => {
  e.preventDefault();
  msg.className = "msg"; msg.textContent = "";
  if ($("hp").value) return;
  const bad = REQ.filter(k => !$(k).value.trim());
  if ($("mail").value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($("mail").value.trim())) bad.push("mail");
  if ($("tel").value && $("tel").value.replace(/\D/g, "").length < 9) bad.push("tel");
  document.querySelectorAll(".f").forEach(f => f.classList.toggle("bad", bad.includes(f.querySelector("input,select,textarea")?.id)));
  const err = t => { msg.className = "msg err"; msg.textContent = t; };
  if (!day || time == null) return err("Choisissez un jour et une heure de rendez-vous.");
  if (bad.length) return err("Vérifiez les champs en rouge : nom, prénom, téléphone, e-mail et secteur sont obligatoires.");
  if (!$("ok").checked) return err("Cochez la case d’accord pour que nous puissions vous recontacter.");
  const ad = ads.find(a => a.id === $("bien").value);
  const v = k => $(k).value.trim();
  const mode = $("mVi").checked ? "Visio" : "Agence (1 rue de Pimodan, Aulnay-sous-Bois)";
  const when = `${longDay(day)} à ${time}h00`;
  const data = {
    _subject: `Demande de RDV · ${v("prenom")} ${v("nom")} · ${when}`,
    _template: "table", _captcha: "false", _replyto: v("mail"), ...(S.cc ? {_cc: S.cc} : {}),
    "Rendez-vous": mode, "Date": longDay(day), "Heure": `${time}h00 – ${time + 1}h00`, "Date (code)": `${iso(day)} ${time}`,
    "Prénom": v("prenom"), "Nom": v("nom"), "Téléphone": v("tel"), "E-mail": v("mail"), "Secteur recherché": v("secteur"),
    "Annonce": ad ? `${ad.titre} (${ad.cp}) · ${eur(ad.prix)} · réf. ${ad.id} · ${ad.lien}` : "Aucune en particulier",
    "Message": v("note") || "—"
  };
  if (S.repo) {
    // Le dépôt est public : le lien ne contient que le créneau, jamais les coordonnées du client.
    const gh = verbe => `https://github.com/${S.repo}/issues/new?title=${encodeURIComponent(`${verbe} ${iso(day)} ${time}h`)}&body=${encodeURIComponent("Cliquez sur « Create » pour valider.")}`;
    data["✅ Rdv confirmé (occupe 1 place sur 2)"] = gh("Confirmer");
    data["⛔ Bloquer tout ce créneau"] = gh("Bloquer");
  }
  const btn = $("send"); btn.disabled = true; btn.textContent = "Envoi en cours…";
  try {
    // Le service d'envoi met parfois plusieurs minutes à répondre alors que le mail part bien :
    // on attend au plus 2 s une erreur franche, puis on confirme en laissant la requête se terminer.
    // Envoi « simple » (FormData, sans en-tête personnalisé) : pas de requête préalable CORS, compatible avec tous les navigateurs mobiles.
    const fd = new FormData(); Object.entries(data).forEach(([k, val]) => fd.append(k, val));
    const req = fetch(S.endpoint, {method: "POST", headers: {Accept: "application/json"}, body: fd})
      .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok || String(j.success) === "false") throw new Error(j.message || r.status); return true; });
    req.catch(() => {});
    await Promise.race([req, new Promise(ok => setTimeout(() => ok("attente"), 2000))]);
    $("doneTxt").textContent = `Merci ${v("prenom")} ! Votre demande pour le ${when} (${$("mVi").checked ? "en visio" : "à l’agence"}) nous est bien parvenue. D’autres rendez-vous sont peut-être déjà prévus sur ce créneau : nous vous recontactons rapidement pour vous le confirmer.`;
    $("done").hidden = false; $("doneOk").focus();
    form.reset(); chooseAd(""); day = null; time = null; renderWeek(); renderSlots(); recap();
  } catch (_) {
    err(`L’envoi n’a pas abouti. Réessayez, ou écrivez-nous à ${S.email}.`);
  } finally { btn.disabled = false; btn.textContent = "Envoyer ma demande de rendez-vous"; }
});
$("doneOk").onclick = () => { $("done").hidden = true; };
$("done").addEventListener("click", e => { if (e.target === $("done")) $("done").hidden = true; });
addEventListener("keydown", e => { if (e.key === "Escape") $("done").hidden = true; });
}
