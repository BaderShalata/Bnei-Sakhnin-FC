(function () {
  const API_BASE = window.SITE_API_BASE || window.SAKHNIN_API_BASE || window.location.origin || "http://127.0.0.1:5000";
  const state = { activeTab: "all", videos: [] };
  const copy = {
    ar: { home: "الرئيسية", pageTitle: "فيديوهات النادي", kicker: "مكتبة الفيديو", all: "الكل", videos: "فيديو", watch: "شاهد الفيديو", latest: "أحدث فيديو", empty: "لا توجد فيديوهات", loading: "جاري تحميل الفيديوهات" },
    he: { home: "ראשי", pageTitle: "סרטוני המועדון", kicker: "ספריית וידאו", all: "הכל", videos: "סרטונים", watch: "צפייה בסרטון", latest: "סרטון מוביל", empty: "אין סרטונים", loading: "טוען סרטונים" },
    en: { home: "Home", pageTitle: "Club Videos", kicker: "Video Library", all: "All", videos: "Videos", watch: "Watch Video", latest: "Featured Video", empty: "No videos", loading: "Loading videos" },
  };

  function lang() {
    const value = window.currentSiteLanguage || document.documentElement.lang || "ar";
    return value === "he" ? "he" : value === "en" ? "en" : "ar";
  }

  function text() {
    return copy[lang()] || copy.ar;
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const locale = lang() === "he" ? "he-IL" : lang() === "en" ? "en-US" : "ar";
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(date);
  }

  function videoTitle(video) {
    return video.display_title || video.title || video.translations?.[lang()]?.title || video.translations?.ar?.title || "";
  }

  function categoryKey(video) {
    return video.subcategory_id ? `sub:${video.subcategory_id}` : video.category_id ? `cat:${video.category_id}` : "uncategorized";
  }

  function categoryTitle(video) {
    return video.subcategory_title || video.category_title || (lang() === "he" ? "כללי" : lang() === "en" ? "General" : "عام");
  }

  function filteredVideos() {
    return state.activeTab === "all" ? state.videos : state.videos.filter((video) => categoryKey(video) === state.activeTab);
  }

  function buildTabs() {
    const t = text();
    const map = new Map();
    state.videos.forEach((video) => {
      const key = categoryKey(video);
      if (!map.has(key)) map.set(key, categoryTitle(video));
    });
    const tabs = [{ key: "all", label: t.all }, ...[...map.entries()].map(([key, label]) => ({ key, label }))];
    if (state.activeTab !== "all" && !tabs.some((tab) => tab.key === state.activeTab)) state.activeTab = "all";
    byId("videos-tabs").innerHTML = tabs.map((tab) => `<button class="${tab.key === state.activeTab ? "is-active" : ""}" type="button" data-tab="${escapeHtml(tab.key)}">${escapeHtml(tab.label)}</button>`).join("");
  }

  function playIcon() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  }

  function renderFeature(video) {
    const t = text();
    if (!video) {
      byId("videos-feature").innerHTML = "";
      return;
    }
    byId("videos-feature").innerHTML = `
      <article class="video-feature-card">
        <div class="video-player">
          ${video.embed_url ? `<iframe src="${escapeHtml(video.embed_url)}" title="${escapeHtml(videoTitle(video))}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>` : ""}
        </div>
        <div class="video-feature-body">
          <span>${escapeHtml(t.latest)} · ${escapeHtml(categoryTitle(video))}</span>
          <h3>${escapeHtml(videoTitle(video))}</h3>
          <p>${escapeHtml(formatDate(video.published_at) || categoryTitle(video))}</p>
        </div>
      </article>
    `;
  }

  function renderGrid() {
    const t = text();
    const videos = filteredVideos();
    byId("videos-count").textContent = String(videos.length);
    renderFeature(videos[0]);
    const rest = videos.slice(1);
    byId("videos-grid").innerHTML = rest.length ? rest.map((video) => `
      <button class="video-tile" type="button" data-video-id="${escapeHtml(video.id)}">
        <span class="video-thumb">
          <img src="${escapeHtml(video.thumbnail_url || "")}" alt="${escapeHtml(videoTitle(video))}" style="object-fit:${escapeHtml(video.image_fit || "cover")};object-position:${Number(video.image_position_x ?? 50)}% ${Number(video.image_position_y ?? 50)}%;" />
          <span class="video-play">${playIcon()}</span>
        </span>
        <span class="video-tile-body">
          <small>${escapeHtml(categoryTitle(video))}</small>
          <strong>${escapeHtml(videoTitle(video))}</strong>
          <em>${escapeHtml(formatDate(video.published_at))}</em>
        </span>
      </button>
    `).join("") : `<div class="videos-empty">${escapeHtml(videos.length ? "" : t.empty)}</div>`;
  }

  function render() {
    const t = text();
    document.querySelectorAll("[data-videos-copy]").forEach((node) => {
      const key = node.dataset.videosCopy;
      if (t[key]) node.textContent = t[key];
    });
    buildTabs();
    renderGrid();
  }

  async function loadVideos() {
    byId("videos-grid").innerHTML = `<div class="videos-loading"><span></span>${escapeHtml(text().loading)}...</div>`;
    const response = await fetch(`${API_BASE}/site/videos?language=${encodeURIComponent(lang())}&limit=80`);
    if (!response.ok) throw new Error("Failed to load videos");
    const data = await response.json();
    state.videos = Array.isArray(data.videos) ? data.videos : [];
    render();
  }

  document.addEventListener("click", (event) => {
    const tab = event.target.closest("#videos-tabs button");
    if (tab) {
      state.activeTab = tab.dataset.tab || "all";
      render();
      return;
    }
    const tile = event.target.closest(".video-tile");
    if (tile) {
      const video = state.videos.find((item) => String(item.id) === String(tile.dataset.videoId));
      if (video) {
        renderFeature(video);
        document.querySelector(".videos-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  });

  window.addEventListener("sakhnin-site-language-change", async () => {
    await loadVideos();
  });

  const boot = window.SakhninSiteShell?.ready || Promise.resolve();
  boot.then(loadVideos).catch(() => {
    byId("videos-grid").innerHTML = `<div class="videos-empty">${escapeHtml(text().empty)}</div>`;
  });
})();
