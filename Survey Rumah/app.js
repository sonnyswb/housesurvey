const STORAGE_KEY = "house_survey_cards_v3";

let db = loadDB();          // { houses: [] }
let editingId = null;

// lightbox state
let lbHouseId = null;
let lbIndex = 0;

// ---------- DOM ----------
const el = (id) => document.getElementById(id);

const cardsEl = el("cards");
const countLabel = el("countLabel");

// filters
const nameFilter = el("nameFilter");
const ltMin = el("ltMin");
const ltMax = el("ltMax");
const lbMin = el("lbMin");
const lbMax = el("lbMax");
const filterSurveyed = el("filterSurveyed");
const filterBanjirYes = el("filterBanjirYes");
const sortSelect = el("sortSelect");
const resetFiltersBtn = el("resetFiltersBtn");

// top actions
const addBtn = el("addBtn");
const exportBtn = el("exportBtn");
const importFile = el("importFile");
const clearBtn = el("clearBtn");

// modal
const modal = el("modal");
const modalTitle = el("modalTitle");
const modalBackdrop = el("modalBackdrop");
const xBtn = el("xBtn");
const cancelBtn = el("cancelBtn");
const deleteBtn = el("deleteBtn");
const houseForm = el("houseForm");

const fDeveloper = el("fDeveloper");
const fSurveyed = el("fSurveyed");
const fBanjir = el("fBanjir");
const fAddress = el("fAddress");
const fPrice = el("fPrice");
const fScore = el("fScore");
const fLT = el("fLT");
const fLB = el("fLB");
const fGps = el("fGps");
const fPhone = el("fPhone");
const fPositive = el("fPositive");
const fNegatives = el("fNegatives");

const useMyLocationBtn = el("useMyLocationBtn");
const gpsStatus = el("gpsStatus");

const photoInput = el("photoInput");
const photoPreview = el("photoPreview");

// lightbox
const lightbox = el("lightbox");
const lbBackdrop = el("lbBackdrop");
const lbImg = el("lbImg");
const lbCounter = el("lbCounter");
const lbPrev = el("lbPrev");
const lbNext = el("lbNext");
const lbClose = el("lbClose");

// ---------- Storage ----------
function loadDB() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { houses: [] };
  try {
    const parsed = JSON.parse(raw);
    return { houses: Array.isArray(parsed.houses) ? parsed.houses.map(normalizeHouse) : [] };
  } catch {
    return { houses: [] };
  }
}
function saveDB() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function setNoScroll(on){
  document.body.classList.toggle("noscroll", !!on);
}

function openAdd() {
  // ...existing...
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  setNoScroll(true);
}

function openEdit(id) {
  // ...existing...
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  setNoScroll(true);
}

function closeModal() {
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
  photoInput.value = "";
  gpsStatus.textContent = "";
  setNoScroll(false);
}


function openLightbox(houseId, index) {
  // ...existing...
  lightbox.classList.remove("hidden");
  lightbox.setAttribute("aria-hidden", "false");
  setNoScroll(true);
  updateLightbox();
}

function closeLightbox() {
  lightbox.classList.add("hidden");
  lightbox.setAttribute("aria-hidden", "true");
  lbHouseId = null;
  lbIndex = 0;
  lbImg.src = "";
  lbCounter.textContent = "";
  setNoScroll(false);
}

// ---------- Helpers ----------
function normalizeHouse(h) {
  return {
    id: h.id || crypto.randomUUID(),
    developerName: String(h.developerName ?? "").trim(),
    address: String(h.address ?? "").trim(),
    housePrice: toInt(h.housePrice, 0),
    houseSizeLT: toInt(h.houseSizeLT, 0),
    houseSizeLB: toInt(h.houseSizeLB, 0),
    positive: String(h.positive ?? "").trim(),
    negatives: String(h.negatives ?? "").trim(),
    score: toInt(h.score, 0),
    gpsLocationMaps: String(h.gpsLocationMaps ?? "").trim(),
    surveyed: h.surveyed === true,
    banjir: h.banjir === true,
    developerContactNumber: String(h.developerContactNumber ?? "").trim(),
    photos: Array.isArray(h.photos) ? h.photos : [] // {dataUrl, addedAt}
  };
}
function toInt(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}
function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
function isUrl(s) {
  try { new URL(s); return true; } catch { return false; }
}
function phoneToTel(phone) {
  const p = String(phone || "").trim();
  if (!p) return "";
  const cleaned = p.replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : "";
}
function formatPrice(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString("id-ID");
}
function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
function mapsLinkFromCoords(lat, lng) {
  return `https://www.google.com/maps?q=${lat},${lng}`;
}
function numOrNull(v) {
  if (v === "" || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// ---------- Filtering + Sorting ----------
function applyFiltersAndSort() {
  const qName = (nameFilter.value || "").trim().toLowerCase();
  const ltMinV = numOrNull(ltMin.value);
  const ltMaxV = numOrNull(ltMax.value);
  const lbMinV = numOrNull(lbMin.value);
  const lbMaxV = numOrNull(lbMax.value);
  const onlySurveyed = filterSurveyed.checked;
  const onlyBanjirYes = filterBanjirYes.checked;

  let arr = db.houses.filter(h => {
    if (qName && !String(h.developerName || "").toLowerCase().includes(qName)) return false;

    if (onlySurveyed && !h.surveyed) return false;
    if (onlyBanjirYes && !h.banjir) return false;

    if (ltMinV != null && h.houseSizeLT < ltMinV) return false;
    if (ltMaxV != null && h.houseSizeLT > ltMaxV) return false;

    if (lbMinV != null && h.houseSizeLB < lbMinV) return false;
    if (lbMaxV != null && h.houseSizeLB > lbMaxV) return false;

    return true;
  });

  const sort = sortSelect.value;
  if (sort === "score_desc") arr.sort((a,b) => (b.score ?? 0) - (a.score ?? 0));
  else if (sort === "score_asc") arr.sort((a,b) => (a.score ?? 0) - (b.score ?? 0));
  else if (sort === "price_desc") arr.sort((a,b) => (b.housePrice ?? 0) - (a.housePrice ?? 0));
  else if (sort === "price_asc") arr.sort((a,b) => (a.housePrice ?? 0) - (b.housePrice ?? 0));

  return arr;
}

// ---------- Render Cards ----------
function render() {
  const visible = applyFiltersAndSort();
  countLabel.textContent = `${visible.length} / ${db.houses.length} houses`;

  cardsEl.innerHTML = "";

  visible.forEach((h) => {
    const surveyedBadge = h.surveyed
      ? `<span class="badge ok">Surveyed</span>`
      : `<span class="badge">Not yet</span>`;

    const banjirBadge = h.banjir
      ? `<span class="badge warn">Banjir: Yes</span>`
      : `<span class="badge">Banjir: No</span>`;

    const mapsOk = isUrl(h.gpsLocationMaps);
    const tel = phoneToTel(h.developerContactNumber);
    const cover = h.photos?.[0]?.dataUrl;

    const card = document.createElement("article");
    card.className = "card";

    // clicking card opens edit (except when clicking image/links)
    card.addEventListener("click", () => openEdit(h.id));

    const imgHtml = cover ? `
      <div class="card-img" title="Tap to view photos">
        <img src="${cover}" alt="cover"/>
        <div class="photo-badge">${h.photos.length} photos</div>
      </div>
    ` : "";

    card.innerHTML = `
      ${imgHtml}

      <div class="card-head">
        <div class="dev">${escapeHtml(h.developerName || "Untitled developer")}</div>
        <div class="badges">${surveyedBadge}${banjirBadge}</div>
      </div>

      <div class="card-body">
        <div class="addr">
          <div class="label">Address</div>
          <div class="text">${escapeHtml(h.address || "—")}</div>
        </div>

        <div class="kpis">
          <div class="kpi">
            <div class="label">Price</div>
            <div class="value">${escapeHtml(formatPrice(h.housePrice))}</div>
          </div>
          <div class="kpi">
            <div class="label">LT / LB</div>
            <div class="value">${escapeHtml(String(h.houseSizeLT))} / ${escapeHtml(String(h.houseSizeLB))}</div>
          </div>
        </div>

        <div class="pn">
          <div class="pbox">
            <div class="label">Positive</div>
            <div class="text">${escapeHtml(h.positive || "—")}</div>
          </div>
          <div class="pbox">
            <div class="label">Negatives</div>
            <div class="text">${escapeHtml(h.negatives || "—")}</div>
          </div>
        </div>

        <div class="links">
          <a class="link ${mapsOk ? "" : "gray"}"
             href="${mapsOk ? h.gpsLocationMaps : "#"}"
             target="${mapsOk ? "_blank" : ""}" rel="noreferrer"
             onclick="event.stopPropagation(); ${mapsOk ? "" : "event.preventDefault();"}">
            📍 Maps
          </a>

          <a class="link ${tel ? "" : "gray"}"
             href="${tel || "#"}"
             onclick="event.stopPropagation(); ${tel ? "" : "event.preventDefault();"}">
            📞 Contact
          </a>
        </div>
      </div>

      <div class="card-foot">
        <div class="score">
          <div class="small">Score</div>
          <b>${escapeHtml(String(h.score))}</b>
        </div>
        <div class="small">Tap card to edit</div>
      </div>
    `;

    // If there is an image, make clicking the image open slider (not edit)
    if (cover) {
      const imgDiv = card.querySelector(".card-img");
      imgDiv.addEventListener("click", (e) => {
        e.stopPropagation();
        openLightbox(h.id, 0);
      });
    }

    cardsEl.appendChild(card);
  });
}

// ---------- Modal (Add/Edit) ----------
function openAdd() {
  editingId = null;
  modalTitle.textContent = "Add House";
  deleteBtn.style.display = "none";

  houseForm.reset();
  fSurveyed.value = "no";
  fBanjir.value = "no";
  photoPreview.innerHTML = "";
  gpsStatus.textContent = "";

  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  fDeveloper.focus();
}

function openEdit(id) {
  const h = db.houses.find(x => x.id === id);
  if (!h) return;

  editingId = id;
  modalTitle.textContent = "Edit House";
  deleteBtn.style.display = "inline-flex";

  fDeveloper.value = h.developerName;
  fSurveyed.value = h.surveyed ? "yes" : "no";
  fBanjir.value = h.banjir ? "yes" : "no";
  fAddress.value = h.address || "";
  fPrice.value = String(h.housePrice ?? 0);
  fScore.value = String(h.score ?? 0);
  fLT.value = String(h.houseSizeLT ?? 0);
  fLB.value = String(h.houseSizeLB ?? 0);
  fGps.value = h.gpsLocationMaps || "";
  fPhone.value = h.developerContactNumber || "";
  fPositive.value = h.positive || "";
  fNegatives.value = h.negatives || "";

  gpsStatus.textContent = "";
  renderPhotoPreview(h);

  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
}

function closeModal() {
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
  photoInput.value = "";
  gpsStatus.textContent = "";
}

// ---------- Photos (in form) ----------
function renderPhotoPreview(house) {
  photoPreview.innerHTML = "";
  if (!house.photos?.length) return;

  house.photos.forEach((p, idx) => {
    const div = document.createElement("div");
    div.className = "thumb";
    div.innerHTML = `
      <img src="${p.dataUrl}" alt="photo ${idx+1}"/>
      <button type="button" title="Delete photo">×</button>
    `;
    div.querySelector("button").addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      house.photos.splice(idx, 1);
      renderPhotoPreview(house);
    });
    photoPreview.appendChild(div);
  });
}

photoInput.addEventListener("change", async (e) => {
  if (!editingId) {
    alert("Save the house first, then upload photos.");
    photoInput.value = "";
    return;
  }
  const h = db.houses.find(x => x.id === editingId);
  if (!h) return;

  const files = Array.from(e.target.files || []);
  for (const file of files) {
    const dataUrl = await readFileAsDataURL(file);
    h.photos.push({ dataUrl, addedAt: Date.now() });
  }
  renderPhotoPreview(h);
  photoInput.value = "";
});

// ---------- Use My Location ----------
useMyLocationBtn.addEventListener("click", async () => {
  gpsStatus.textContent = "";

  if (!("geolocation" in navigator)) {
    gpsStatus.textContent = "Geolocation not supported in this browser.";
    return;
  }

  useMyLocationBtn.disabled = true;
  gpsStatus.textContent = "Getting location (GPS)…";

  try {
    const pos = await getPositionSmart();
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;

    fGps.value = mapsLinkFromCoords(lat, lng);
    gpsStatus.textContent = `Tagged: ${lat.toFixed(6)}, ${lng.toFixed(6)} (${accuracyLabel(pos.coords.accuracy)})`;
  } catch (err) {
    gpsStatus.textContent = explainGeoError(err);
  } finally {
    useMyLocationBtn.disabled = false;
  }
});

function getPosition(options) {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

async function getPositionSmart() {
  // Try GPS/high accuracy first (can be slow indoors)
  try {
    return await getPosition({
      enableHighAccuracy: true,
      timeout: 25000,      // longer
      maximumAge: 0
    });
  } catch (err) {
    // If timeout/unavailable, try network location
    if (err && (err.code === 3 || err.code === 2)) {
      gpsStatus.textContent = "GPS slow. Trying network location…";
      return await getPosition({
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 60000   // allow cached recent location
      });
    }
    throw err;
  }
}

function accuracyLabel(meters) {
  if (!Number.isFinite(meters)) return "unknown accuracy";
  if (meters <= 20) return `±${Math.round(meters)}m (good)`;
  if (meters <= 80) return `±${Math.round(meters)}m (ok)`;
  return `±${Math.round(meters)}m (rough)`;
}

function explainGeoError(err) {
  if (!err) return "Location failed. Try again.";

  // Standard codes: 1=permission denied, 2=position unavailable, 3=timeout
  if (err.code === 1) {
    return "Permission denied. Enable Location permission in browser settings and try again.";
  }
  if (err.code === 2) {
    return "Location unavailable. Turn on device location/GPS, try outdoors, or disable VPN.";
  }
  if (err.code === 3) {
    return "Location timed out. Move to an open area, turn on GPS, or try again.";
  }
  return `Location error: ${err.message || "Unknown error"}`;
}


// ---------- Collect & Validate ----------
function collectFromForm() {
  const developerName = fDeveloper.value.trim();
  const address = fAddress.value.trim();

  const housePrice = Number(fPrice.value);
  const houseSizeLT = Number(fLT.value);
  const houseSizeLB = Number(fLB.value);
  const score = Number(fScore.value);

  if (!developerName) throw new Error("Developer name is required.");
  if (!Number.isFinite(housePrice) || housePrice < 0) throw new Error("House price must be a valid integer.");
  if (!Number.isFinite(houseSizeLT) || houseSizeLT < 0) throw new Error("LT must be a valid integer.");
  if (!Number.isFinite(houseSizeLB) || houseSizeLB < 0) throw new Error("LB must be a valid integer.");
  if (!Number.isFinite(score) || score < 0) throw new Error("Score must be valid.");

  const gps = fGps.value.trim();
  if (gps && !isUrl(gps)) throw new Error("GPS must be a valid URL (or empty).");

  const base = {
    id: editingId || undefined,
    developerName,
    address,
    housePrice: Math.trunc(housePrice),
    houseSizeLT: Math.trunc(houseSizeLT),
    houseSizeLB: Math.trunc(houseSizeLB),
    positive: fPositive.value.trim(),
    negatives: fNegatives.value.trim(),
    score: Math.trunc(score),
    gpsLocationMaps: gps,
    surveyed: fSurveyed.value === "yes",
    banjir: fBanjir.value === "yes",
    developerContactNumber: fPhone.value.trim(),
    photos: editingId ? (db.houses.find(x => x.id === editingId)?.photos || []) : []
  };

  return normalizeHouse(base);
}

// ---------- CRUD ----------
houseForm.addEventListener("submit", (e) => {
  e.preventDefault();
  try {
    const h = collectFromForm();

    if (editingId) {
      const idx = db.houses.findIndex(x => x.id === editingId);
      if (idx >= 0) db.houses[idx] = h;
      saveDB(); render(); closeModal();
    } else {
      db.houses.unshift(h);
      saveDB(); render(); closeModal();
      openEdit(h.id); // so you can upload photos immediately
    }
  } catch (err) {
    alert(err.message || "Invalid input.");
  }
});

deleteBtn.addEventListener("click", () => {
  if (!editingId) return;
  if (!confirm("Delete this house (and all photos)?")) return;
  db.houses = db.houses.filter(x => x.id !== editingId);
  saveDB(); render(); closeModal();
});

// ---------- Export/Import/Clear ----------
function exportJSON() {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `house-survey-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
function importJSON(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const incoming = Array.isArray(parsed.houses) ? parsed.houses.map(normalizeHouse) : [];
      db = { houses: incoming };
      saveDB(); render();
      alert("Import success ✅");
    } catch {
      alert("Import failed. Use a JSON file created by Export.");
    }
  };
  reader.readAsText(file);
}
function clearAll() {
  if (!confirm("Clear all houses? This removes everything in this browser.")) return;
  db = { houses: [] };
  saveDB(); render();
}

// ---------- Lightbox (Photo slider) ----------
function openLightbox(houseId, index) {
  const h = db.houses.find(x => x.id === houseId);
  if (!h || !h.photos || h.photos.length === 0) return;

  // safety: ensure dataUrl exists
  if (!h.photos[0]?.dataUrl) return;

  lbHouseId = houseId;
  lbIndex = Math.max(0, Math.min(index, h.photos.length - 1));

  lightbox.classList.remove("hidden");
  lightbox.setAttribute("aria-hidden", "false");
  updateLightbox();
}


function closeLightbox() {
  lightbox.classList.add("hidden");
  lightbox.setAttribute("aria-hidden", "true");
  lbHouseId = null;
  lbIndex = 0;
  lbImg.src = "";
  lbCounter.textContent = "";
}

function updateLightbox() {
  const h = db.houses.find(x => x.id === lbHouseId);
  if (!h) return;

  const total = h.photos.length;
  lbIndex = ((lbIndex % total) + total) % total; // wrap
  lbImg.src = h.photos[lbIndex].dataUrl;
  lbCounter.textContent = `${lbIndex + 1} / ${total}`;
}

function lbPrevFn() { lbIndex -= 1; updateLightbox(); }
function lbNextFn() { lbIndex += 1; updateLightbox(); }

// keyboard controls
document.addEventListener("keydown", (e) => {
  if (lightbox.classList.contains("hidden")) return;
  if (e.key === "Escape") closeLightbox();
  if (e.key === "ArrowLeft") lbPrevFn();
  if (e.key === "ArrowRight") lbNextFn();
});

// basic swipe support (mobile)
let touchStartX = null;
lightbox.addEventListener("touchstart", (e) => {
  const t = e.touches?.[0];
  if (!t) return;
  touchStartX = t.clientX;
}, { passive: true });

lightbox.addEventListener("touchend", (e) => {
  if (touchStartX == null) return;
  const t = e.changedTouches?.[0];
  if (!t) return;
  const dx = t.clientX - touchStartX;
  touchStartX = null;

  if (Math.abs(dx) < 35) return;
  if (dx > 0) lbPrevFn();
  else lbNextFn();
}, { passive: true });

lbBackdrop.addEventListener("click", closeLightbox);
lbClose.addEventListener("click", closeLightbox);
lbPrev.addEventListener("click", lbPrevFn);
lbNext.addEventListener("click", lbNextFn);

// ---------- Filter events ----------
function wireFilterInputs() {
  const inputs = [nameFilter, ltMin, ltMax, lbMin, lbMax, filterSurveyed, filterBanjirYes, sortSelect];
  inputs.forEach(i => i.addEventListener(i.tagName === "SELECT" || i.type === "checkbox" ? "change" : "input", render));

  resetFiltersBtn.addEventListener("click", () => {
    nameFilter.value = "";
    ltMin.value = "";
    ltMax.value = "";
    lbMin.value = "";
    lbMax.value = "";
    filterSurveyed.checked = false;
    filterBanjirYes.checked = false;
    sortSelect.value = "none";
    render();
  });
}

// ---------- Global events ----------
addBtn.addEventListener("click", openAdd);
exportBtn.addEventListener("click", exportJSON);
importFile.addEventListener("change", (e) => {
  const f = e.target.files?.[0];
  if (f) importJSON(f);
  e.target.value = "";
});
clearBtn.addEventListener("click", clearAll);

modalBackdrop.addEventListener("click", closeModal);
xBtn.addEventListener("click", closeModal);
cancelBtn.addEventListener("click", closeModal);

// ---------- Init ----------
wireFilterInputs();
render();
