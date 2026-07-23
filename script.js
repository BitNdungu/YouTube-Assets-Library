/* ==========================================================================
   YT Asset Library — vanilla JS, no build step, no framework.
   Data flow: assets.json / DEFAULT_ASSETS (fallback) -> localStorage -> UI.
   Browsers cannot write back to a local assets.json file, so edits persist
   in localStorage. Use the Export button to download an updated assets.json.
   ========================================================================== */

const STORAGE_KEY = "ytAssetLibrary.assets.v1";

/* Embedded fallback so the app still has data if fetch('assets.json') is
   blocked (Chrome refuses fetch() of local files opened via file://). Keep
   this in sync with assets.json. */
const DEFAULT_ASSETS = [
  { id: "a_seed_01", title: "Mohamed Salah Solo Wonder Goal vs Everton", youtubeUrl: "https://www.youtube.com/watch?v=qERX3naSBNQ", videoId: "qERX3naSBNQ", country: "Egypt", category: "Goals", tags: ["Salah", "Premier League", "Solo Run"], notes: "Classic Salah solo run and finish. Strong pick for a 'best African players abroad' segment.", start: 15, end: 45, rating: 5, downloaded: true, used: false },
  { id: "a_seed_02", title: "Hakimi's Panenka Sends Morocco Through", youtubeUrl: "https://www.youtube.com/watch?v=IbXu9fJdhZU", videoId: "IbXu9fJdhZU", country: "Morocco", category: "World Cup", tags: ["Hakimi", "Penalty Shootout", "Round of 16"], notes: "The decisive penalty that knocked out Spain in 2022. Big emotional beat for the Morocco episode.", start: 20, end: 65, rating: 5, downloaded: true, used: true },
  { id: "a_seed_03", title: "Osimhen Header Downs Algeria in the Quarters", youtubeUrl: "https://www.youtube.com/watch?v=YbIpRmKsGHI", videoId: "YbIpRmKsGHI", country: "Nigeria", category: "AFCON", tags: ["Osimhen", "Header", "Super Eagles"], notes: "Big moment from the Nigeria AFCON run. Check for a wider replay angle of the header.", start: 10, end: 40, rating: 4, downloaded: false, used: false },
  { id: "a_seed_04", title: "Senegal Lift Their First AFCON Trophy", youtubeUrl: "https://www.youtube.com/watch?v=6Ox7XG6QZ3g", videoId: "6Ox7XG6QZ3g", country: "Senegal", category: "Celebrations", tags: ["Trophy Lift", "Sadio Mane", "History"], notes: "Full trophy lift footage. Good closer for the Senegal segment.", start: 0, end: 50, rating: 5, downloaded: true, used: true },
  { id: "a_seed_05", title: "Ghana Fans Erupt After World Cup Opener Win", youtubeUrl: "https://www.youtube.com/watch?v=x5wlctDZyhQ", videoId: "x5wlctDZyhQ", country: "Ghana", category: "Fans", tags: ["Black Stars", "Fan Reaction", "Street Celebration"], notes: "Street-level reaction footage. Great texture for a fans montage.", start: 5, end: 35, rating: 3, downloaded: false, used: false },
  { id: "a_seed_06", title: "Aboubakar's Late Winner Stuns Brazil", youtubeUrl: "https://www.youtube.com/watch?v=rFgLU123HTE", videoId: "rFgLU123HTE", country: "Cameroon", category: "World Cup", tags: ["Aboubakar", "Upset", "Group Stage"], notes: "Official FIFA angle, clean broadcast quality. Easy to cut against.", start: 30, end: 80, rating: 4, downloaded: true, used: false },
  { id: "a_seed_07", title: "Cape Verde Stun Ghana in Group Stage Upset", youtubeUrl: "https://www.youtube.com/watch?v=VGGU4dBdUAA", videoId: "VGGU4dBdUAA", country: "Cape Verde", category: "AFCON", tags: ["Underdogs", "Vozinha", "Group B"], notes: "Cape Verde's breakout AFCON run. Vozinha's saves from this game are worth a closer look too.", start: 25, end: 70, rating: 4, downloaded: false, used: false },
  { id: "a_seed_08", title: "Messi Finally Lifts the World Cup", youtubeUrl: "https://www.youtube.com/watch?v=4dZOsaUAilg", videoId: "4dZOsaUAilg", country: "Argentina", category: "World Cup", tags: ["Messi", "Trophy Lift", "Final"], notes: "The iconic trophy lift. Useful cutaway whenever the tournament's biggest storyline comes up.", start: 0, end: 40, rating: 5, downloaded: true, used: true },
  { id: "a_seed_09", title: "Lusail Stadium Drone Flyover", youtubeUrl: "https://www.youtube.com/watch?v=9T9mHCIGRnU", videoId: "9T9mHCIGRnU", country: "Qatar", category: "Stadiums", tags: ["Drone Shot", "Lusail", "B-Roll"], notes: "Clean establishing B-roll for any segment touching the World Cup final venue.", start: 5, end: 30, rating: 3, downloaded: true, used: false },
  { id: "a_seed_10", title: "Ivory Coast Complete Home Comeback to Win AFCON", youtubeUrl: "https://www.youtube.com/watch?v=ulb9ubQZ6wo", videoId: "ulb9ubQZ6wo", country: "Ivory Coast", category: "News", tags: ["Host Nation", "Comeback", "Final"], notes: "BBC recap of the final. Good narration reference for the Ivory Coast episode.", start: 10, end: 55, rating: 4, downloaded: false, used: true }
];

/* ------------------------------ State ------------------------------ */
let assets = [];
let filtered = [];
let editingId = null;
let currentRating = 0;

/* ------------------------------ DOM refs ------------------------------ */
const assetGrid = document.getElementById("assetGrid");
const emptyState = document.getElementById("emptyState");
const assetCountEl = document.getElementById("assetCount");
const searchInput = document.getElementById("searchInput");
const countryFilter = document.getElementById("countryFilter");
const categoryFilter = document.getElementById("categoryFilter");
const countryList = document.getElementById("countryList");
const categoryList = document.getElementById("categoryList");

const addAssetBtn = document.getElementById("addAssetBtn");
const exportBtn = document.getElementById("exportBtn");
const resetBtn = document.getElementById("resetBtn");

const formModalOverlay = document.getElementById("formModalOverlay");
const formModalTitle = document.getElementById("formModalTitle");
const assetForm = document.getElementById("assetForm");
const closeFormBtn = document.getElementById("closeFormBtn");
const cancelFormBtn = document.getElementById("cancelFormBtn");
const ratingInputEl = document.getElementById("ratingInput");

const previewModalOverlay = document.getElementById("previewModalOverlay");
const previewFrame = document.getElementById("previewFrame");
const previewTitle = document.getElementById("previewTitle");
const previewMeta = document.getElementById("previewMeta");
const closePreviewBtn = document.getElementById("closePreviewBtn");

const toastEl = document.getElementById("toast");
let toastTimer = null;

/* ------------------------------ Helpers ------------------------------ */
function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function generateId() {
  return "a_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
}

function extractVideoId(url) {
  const match = String(url || "").match(
    /(?:youtube\.com\/watch\?v=|youtube\.com\/embed\/|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : "";
}

function parseTimeToSeconds(input) {
  const str = String(input || "").trim();
  if (!str) return 0;
  if (/^\d+$/.test(str)) return parseInt(str, 10);
  const parts = str.split(":").map(Number);
  if (parts.some(isNaN)) return 0;
  return parts.reduce((acc, val) => acc * 60 + val, 0);
}

function formatSecondsToTime(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  requestAnimationFrame(() => toastEl.classList.add("show"));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
    setTimeout(() => { toastEl.hidden = true; }, 200);
  }, 2200);
}

/* ------------------------------ Data loading ------------------------------ */
async function fetchSourceAssets() {
  try {
    const res = await fetch("assets.json", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return data;
    }
  } catch (e) {
    /* fetch is blocked under file://, fall back to the embedded copy */
  }
  return JSON.parse(JSON.stringify(DEFAULT_ASSETS));
}

async function loadAssets() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {
      /* corrupted storage, fall through to the source file */
    }
  }
  return fetchSourceAssets();
}

function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(assets));
  } catch (e) {
    showToast("Could not save — browser storage may be full");
  }
}

/* ------------------------------ Filtering & rendering ------------------------------ */
function populateFilterOptions() {
  const countries = [...new Set(assets.map((a) => a.country).filter(Boolean))].sort();
  const categories = [...new Set(assets.map((a) => a.category).filter(Boolean))].sort();
  fillSelect(countryFilter, countries, "All Countries");
  fillSelect(categoryFilter, categories, "All Categories");
  countryList.innerHTML = countries.map((c) => `<option value="${escapeHtml(c)}">`).join("");
  categoryList.innerHTML = categories.map((c) => `<option value="${escapeHtml(c)}">`).join("");
}

function fillSelect(select, values, allLabel) {
  const current = select.value;
  select.innerHTML =
    `<option value="">${allLabel}</option>` +
    values.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
  if (values.includes(current)) select.value = current;
}

function applyFilters() {
  const q = searchInput.value.trim().toLowerCase();
  const country = countryFilter.value;
  const category = categoryFilter.value;
  filtered = assets.filter((a) => {
    const haystack = [a.title, a.notes, a.country, a.category, ...(a.tags || [])].join(" ").toLowerCase();
    const matchesQuery = !q || haystack.includes(q);
    const matchesCountry = !country || a.country === country;
    const matchesCategory = !category || a.category === category;
    return matchesQuery && matchesCountry && matchesCategory;
  });
  renderAssets();
}

function cardTemplate(asset) {
  const stars = "★".repeat(asset.rating) + "☆".repeat(5 - asset.rating);
  const tags = (asset.tags || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("");
  const notesHtml = asset.notes ? `<p class="card-notes">${escapeHtml(asset.notes)}</p>` : "";
  return `
    <article class="asset-card" data-id="${asset.id}">
      <div class="thumb-wrap" data-action="preview">
        <img class="thumb" src="https://img.youtube.com/vi/${encodeURIComponent(asset.videoId)}/hqdefault.jpg" alt="" loading="lazy">
        <span class="pennant">${escapeHtml(asset.country || "—")}</span>
        <span class="play-overlay"><span>&#9654;</span></span>
      </div>
      <div class="card-body">
        <p class="eyebrow">${escapeHtml(asset.category || "Uncategorized")}</p>
        <h3 class="card-title">${escapeHtml(asset.title)}</h3>
        <div class="tag-row">${tags}</div>
        ${notesHtml}
      </div>
      <div class="card-footer">
        <span class="timecode">${formatSecondsToTime(asset.start)}&ndash;${formatSecondsToTime(asset.end)}</span>
        <span class="stars" title="Rating: ${asset.rating}/5">${stars}</span>
      </div>
      <div class="status-row">
        <span class="status-chip ${asset.used ? "on" : ""}">${asset.used ? "✓ Used" : "Not used"}</span>
        <span class="status-chip ${asset.downloaded ? "on" : ""}">${asset.downloaded ? "⬇ Downloaded" : "Not downloaded"}</span>
      </div>
      <div class="card-actions">
        <button class="btn-icon" data-action="preview" type="button">▶ Preview</button>
        <button class="btn-icon" data-action="youtube" type="button">↗ YouTube</button>
        <button class="btn-icon" data-action="edit" type="button">✎ Edit</button>
        <button class="btn-icon danger" data-action="delete" type="button">🗑 Delete</button>
      </div>
    </article>`;
}

function renderAssets() {
  assetCountEl.textContent = `${filtered.length} asset${filtered.length === 1 ? "" : "s"}`;
  if (filtered.length === 0) {
    assetGrid.innerHTML = "";
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;
  assetGrid.innerHTML = filtered.map(cardTemplate).join("");
}

/* ------------------------------ Modal helpers ------------------------------ */
function showModal(overlay) {
  overlay.hidden = false;
  document.body.classList.add("modal-open");
}

function hideModal(overlay) {
  overlay.hidden = true;
  document.body.classList.remove("modal-open");
  if (overlay === previewModalOverlay) previewFrame.src = "";
}

function setRating(value) {
  currentRating = value;
  ratingInputEl.querySelectorAll(".star").forEach((star) => {
    star.classList.toggle("active", Number(star.dataset.value) <= value);
  });
}

/* ------------------------------ Add / Edit ------------------------------ */
function openAddModal() {
  editingId = null;
  formModalTitle.textContent = "Add Asset";
  assetForm.reset();
  setRating(0);
  document.getElementById("assetId").value = "";
  showModal(formModalOverlay);
  document.getElementById("titleInput").focus();
}

function openEditModal(id) {
  const asset = assets.find((a) => a.id === id);
  if (!asset) return;
  editingId = id;
  formModalTitle.textContent = "Edit Asset";
  document.getElementById("assetId").value = asset.id;
  document.getElementById("titleInput").value = asset.title;
  document.getElementById("urlInput").value = asset.youtubeUrl;
  document.getElementById("videoIdInput").value = asset.videoId;
  document.getElementById("countryInput").value = asset.country;
  document.getElementById("categoryInput").value = asset.category;
  document.getElementById("tagsInput").value = (asset.tags || []).join(", ");
  document.getElementById("notesInput").value = asset.notes || "";
  document.getElementById("startInput").value = formatSecondsToTime(asset.start);
  document.getElementById("endInput").value = formatSecondsToTime(asset.end);
  document.getElementById("downloadedInput").checked = !!asset.downloaded;
  document.getElementById("usedInput").checked = !!asset.used;
  setRating(asset.rating || 0);
  showModal(formModalOverlay);
}

function handleFormSubmit(e) {
  e.preventDefault();
  const urlInput = document.getElementById("urlInput");
  const videoIdInput = document.getElementById("videoIdInput");
  const asset = {
    id: editingId || generateId(),
    title: document.getElementById("titleInput").value.trim(),
    youtubeUrl: urlInput.value.trim(),
    videoId: videoIdInput.value.trim() || extractVideoId(urlInput.value.trim()),
    country: document.getElementById("countryInput").value.trim(),
    category: document.getElementById("categoryInput").value.trim(),
    tags: document.getElementById("tagsInput").value.split(",").map((t) => t.trim()).filter(Boolean),
    notes: document.getElementById("notesInput").value.trim(),
    start: parseTimeToSeconds(document.getElementById("startInput").value),
    end: parseTimeToSeconds(document.getElementById("endInput").value),
    rating: currentRating,
    downloaded: document.getElementById("downloadedInput").checked,
    used: document.getElementById("usedInput").checked
  };

  if (editingId) {
    const idx = assets.findIndex((a) => a.id === editingId);
    if (idx !== -1) assets[idx] = asset;
  } else {
    assets.unshift(asset);
  }

  saveToStorage();
  populateFilterOptions();
  applyFilters();
  hideModal(formModalOverlay);
  showToast(editingId ? "Asset updated" : "Asset added");
}

function deleteAsset(id) {
  const asset = assets.find((a) => a.id === id);
  if (!asset) return;
  if (!confirm(`Delete "${asset.title}"? This can't be undone.`)) return;
  assets = assets.filter((a) => a.id !== id);
  saveToStorage();
  populateFilterOptions();
  applyFilters();
  showToast("Asset deleted");
}

/* ------------------------------ Preview & external link ------------------------------ */
function openPreview(id) {
  const asset = assets.find((a) => a.id === id);
  if (!asset) return;
  const start = asset.start || 0;
  const end = asset.end || 0;
  let src = `https://www.youtube.com/embed/${encodeURIComponent(asset.videoId)}?start=${start}`;
  if (end > start) src += `&end=${end}`;
  src += "&autoplay=1&rel=0";
  previewFrame.src = src;
  previewTitle.textContent = asset.title;
  previewMeta.textContent = `${asset.country} • ${asset.category} • ${formatSecondsToTime(start)}–${formatSecondsToTime(end)}`;
  showModal(previewModalOverlay);
}

function openYouTube(id) {
  const asset = assets.find((a) => a.id === id);
  if (!asset) return;
  window.open(asset.youtubeUrl, "_blank", "noopener");
}

/* ------------------------------ Export / Reset ------------------------------ */
function exportAssets() {
  const blob = new Blob([JSON.stringify(assets, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "assets.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast("Exported assets.json");
}

async function resetAssets() {
  if (!confirm("Reset all data back to the 10 sample assets? Unsaved edits will be lost unless exported first.")) return;
  localStorage.removeItem(STORAGE_KEY);
  assets = await fetchSourceAssets();
  populateFilterOptions();
  applyFilters();
  showToast("Reset to sample data");
}

/* ------------------------------ Event wiring ------------------------------ */
assetGrid.addEventListener("click", (e) => {
  const actionEl = e.target.closest("[data-action]");
  if (!actionEl) return;
  const card = e.target.closest(".asset-card");
  const id = card?.dataset.id;
  if (!id) return;
  const action = actionEl.dataset.action;
  if (action === "preview") openPreview(id);
  else if (action === "youtube") openYouTube(id);
  else if (action === "edit") openEditModal(id);
  else if (action === "delete") deleteAsset(id);
});

searchInput.addEventListener("input", applyFilters);
countryFilter.addEventListener("change", applyFilters);
categoryFilter.addEventListener("change", applyFilters);

addAssetBtn.addEventListener("click", openAddModal);
closeFormBtn.addEventListener("click", () => hideModal(formModalOverlay));
cancelFormBtn.addEventListener("click", () => hideModal(formModalOverlay));
assetForm.addEventListener("submit", handleFormSubmit);

document.getElementById("urlInput").addEventListener("input", (e) => {
  const id = extractVideoId(e.target.value);
  if (id) document.getElementById("videoIdInput").value = id;
});

ratingInputEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".star");
  if (btn) setRating(Number(btn.dataset.value));
});

closePreviewBtn.addEventListener("click", () => hideModal(previewModalOverlay));

[formModalOverlay, previewModalOverlay].forEach((overlay) => {
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) hideModal(overlay);
  });
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!formModalOverlay.hidden) hideModal(formModalOverlay);
  if (!previewModalOverlay.hidden) hideModal(previewModalOverlay);
});

exportBtn.addEventListener("click", exportAssets);
resetBtn.addEventListener("click", resetAssets);

/* ------------------------------ Init ------------------------------ */
(async function init() {
  assets = await loadAssets();
  populateFilterOptions();
  applyFilters();
})();
