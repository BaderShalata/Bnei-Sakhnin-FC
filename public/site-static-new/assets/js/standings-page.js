(function () {
  const API_BASE = window.SITE_API_BASE || window.SAKHNIN_API_BASE || window.location.origin || "http://127.0.0.1:5000";
  const defaults = { teamId: 15960, tournamentId: 902, season: "25/26" };
  const state = { ...defaults, roundFilter: "", roundTouched: false, rounds: [], roundInfo: {}, mode: "regular", activeStage: "RelegationRound", cachedStages: {}, requestId: 0 };

  const copy = {
    ar: {
      home: "الرئيسية", pageTitle: "اللائحة", kicker: "الدوري الإسرائيلي الممتاز", lead: "تابع ترتيب الفرق، النقاط، وعدد المباريات حسب المرحلة الحالية من الموسم.",
      season: "الموسم", seasonSelect: "اختيار العام", leagueSelect: "اختيار البطولة",
      heading: "جدول الترتيب", regular: "الدوري", upper: "البلي أوف العلوي", lower: "البلي أوف السفلي", notesTitle: "ملاحظات اللائحة",
      team: "الفريق", playedShort: "ل", winsShort: "ف", drawsShort: "ت", lossesShort: "خ", goalsForShort: "له", goalsAgainstShort: "عليه", diffShort: "+/-", pointsShort: "نق",
      loading: "جاري تحميل اللائحة...", empty: "لا توجد بيانات للائحة", teams: "فريق", updated: "آخر تحديث الآن",
    },
    he: {
      home: "ראשי", pageTitle: "טבלת הליגה", kicker: "ליגת העל", lead: "עקבו אחרי מיקום הקבוצות, הנקודות ומספר המשחקים לפי שלב העונה.",
      season: "עונה", seasonSelect: "בחירת שנה", leagueSelect: "בחירת ליגה",
      heading: "טבלת הליגה", regular: "ליגה", upper: "פלייאוף עליון", lower: "פלייאוף תחתון", notesTitle: "הערות טבלה",
      team: "קבוצה", playedShort: "מש", winsShort: "נצ", drawsShort: "ת", lossesShort: "הפ", goalsForShort: "ז", goalsAgainstShort: "ח", diffShort: "+/-", pointsShort: "נק",
      loading: "טוען טבלה...", empty: "אין נתוני טבלה", teams: "קבוצות", updated: "עודכן עכשיו",
    },
    en: {
      home: "Home", pageTitle: "League Table", kicker: "Israeli Premier League", lead: "Follow team positions, points, and matches played for the current stage of the season.",
      season: "Season", seasonSelect: "Select Season", leagueSelect: "Select Competition",
      heading: "Standings", regular: "League", upper: "Upper Playoff", lower: "Lower Playoff", notesTitle: "Table Notes",
      team: "Team", playedShort: "P", winsShort: "W", drawsShort: "D", lossesShort: "L", goalsForShort: "GF", goalsAgainstShort: "GA", diffShort: "+/-", pointsShort: "Pts",
      loading: "Loading standings...", empty: "No standings data", teams: "teams", updated: "Updated now",
    },
  };

  function lang() {
    const value = window.currentSiteLanguage || document.documentElement.lang || "ar";
    return value === "he" ? "he" : value === "en" ? "en" : "ar";
  }

  function text() {
    return copy[lang()] || copy.ar;
  }

  function roundSearchLabel() {
    const value = lang();
    if (value === "he") return "חיפוש מחזור";
    if (value === "en") return "Search Round";
    return "بحث عن الجولة";
  }

  function roundOptionLabel(round) {
    const value = lang();
    if (value === "he") return `מחזור ${round}`;
    if (value === "en") return `Round ${round}`;
    return `الجولة ${round}`;
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function initials(name) {
    return String(name || "").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "FC";
  }

  function applyCopy() {
    const t = text();
    document.querySelectorAll("[data-standings-copy]").forEach((node) => {
      const key = node.dataset.standingsCopy;
      if (t[key]) node.textContent = t[key];
    });
    if (byId("standings-heading")) byId("standings-heading").textContent = state.mode === "playoff" ? t.heading : (window.sakhninSectionTitles?.leagueTable || t.heading);
    if (byId("standings-stage-label")) byId("standings-stage-label").textContent = state.mode === "playoff"
      ? (state.activeStage === "ChampionshipRound" ? t.upper : t.lower)
      : t.regular;
    if (byId("standings-season")) byId("standings-season").textContent = state.season;
    if (byId("round-filter-label")) byId("round-filter-label").textContent = roundSearchLabel();
  }

  async function loadPageDesign() {
    try {
      const response = await fetch(`${API_BASE}/site/page-design?language=${encodeURIComponent(lang())}&page=standings`);
      if (!response.ok) throw new Error("Page design unavailable");
      const data = await response.json();
      const page = data.page || {};
      const t = text();
      if (page.title) {
        t.pageTitle = page.title;
        t.heading = page.title;
      }
      if (page.headerImageUrl) {
        const root = document.documentElement;
        root.style.setProperty("--standings-hero-image", `url("${String(page.headerImageUrl).replace(/"/g, "%22")}")`);
        root.style.setProperty("--standings-hero-fit", page.headerImageFit === "contain" ? "contain" : "cover");
        root.style.setProperty("--standings-hero-position", `${Number(page.headerImagePositionX ?? 50)}% ${Number(page.headerImagePositionY ?? 50)}%`);
        const scale = Math.max(50, Math.min(350, Number(page.headerImageScale || 100)));
        root.style.setProperty("--standings-hero-size", scale === 100 ? (page.headerImageFit === "contain" ? "contain" : "cover") : `${scale}% auto`);
      }
      const root = document.documentElement;
      root.style.setProperty("--standings-hero-background", page.headerBackgroundColor || "#07090d");
      root.style.setProperty("--standings-hero-dark-opacity", String(Math.max(0, Math.min(100, Number(page.headerDarkOverlayOpacity ?? 82))) / 100));
      root.style.setProperty("--standings-hero-gradient-opacity", String(Math.max(0, Math.min(100, Number(page.headerGradientOpacity ?? 70))) / 100));
      const sideMenu = byId("standings-side-menu");
      if (sideMenu) sideMenu.hidden = page.showRightMenu !== true;
      if (page.seo?.title) document.title = page.seo.title;
      const upsertMeta = (name, content) => {
        if (!content) return;
        let node = document.querySelector(`meta[name="${name}"]`);
        if (!node) {
          node = document.createElement("meta");
          node.setAttribute("name", name);
          document.head.appendChild(node);
        }
        node.setAttribute("content", content);
      };
      upsertMeta("description", page.seo?.description);
      upsertMeta("keywords", page.seo?.keywords);
    } catch (error) {
      console.warn("Standings page design unavailable:", error);
    }
  }

  function setLoading() {
    byId("standings-body").innerHTML = `<tr><td colspan="10" class="standings-empty">${text().loading}</td></tr>`;
    byId("standings-notes").hidden = true;
  }

  function crest(row) {
    const name = row.display_name || row.name || "";
    return row.logo_url
      ? `<img class="standings-logo" src="${escapeHtml(row.logo_url)}" alt="${escapeHtml(name)}" />`
      : `<span class="standings-crest">${escapeHtml(initials(name))}</span>`;
  }

  function goalDiff(row) {
    const diff = Number(row.goals_scored || 0) - Number(row.goals_received || 0);
    return diff > 0 ? `+${diff}` : String(diff);
  }

  function renderRows(rows = []) {
    const t = text();
    if (!rows.length) {
      byId("standings-body").innerHTML = `<tr><td colspan="10" class="standings-empty">${t.empty}</td></tr>`;
      byId("standings-count").textContent = "0";
      byId("standings-updated").textContent = t.updated;
      return;
    }
    byId("standings-body").innerHTML = rows.map((row) => `
      <tr class="${Number(row.team_id) === Number(state.teamId) ? "is-sakhnin" : ""}">
        <td class="rank-col">${row.display_position ?? row.position ?? ""}</td>
        <td class="team-col"><div class="standings-team">${crest(row)}<span>${escapeHtml(row.display_name || row.name || "")}</span></div></td>
        <td>${row.games_count ?? 0}</td>
        <td>${row.wins ?? 0}</td>
        <td>${row.draws ?? 0}</td>
        <td>${row.losses ?? 0}</td>
        <td>${row.goals_scored ?? 0}</td>
        <td>${row.goals_received ?? 0}</td>
        <td>${goalDiff(row)}</td>
        <td class="points-col">${row.points ?? 0}</td>
      </tr>
    `).join("");
    byId("standings-count").textContent = `${rows.length} ${t.teams}`;
    byId("standings-updated").textContent = t.updated;
  }

  function renderNotes(notes = []) {
    const box = byId("standings-notes");
    const list = byId("standings-notes-list");
    if (!box || !list) return;
    const visibleNotes = notes.filter((note) => note.title || note.body);
    box.hidden = !visibleNotes.length;
    list.innerHTML = visibleNotes.map((note) => `
      <article class="standings-note-item">
        ${note.title ? `<strong>${escapeHtml(note.title)}</strong>` : ""}
        ${note.body ? `<p>${escapeHtml(note.body)}</p>` : ""}
      </article>
    `).join("");
  }

  async function fetchStage(stage, roundOverride = state.roundFilter) {
    const effectiveRound = roundOverride || "";
    const roundParam = effectiveRound ? `&roundNumber=${encodeURIComponent(effectiveRound)}` : "";
    const response = await fetch(`${API_BASE}/site/standings?language=${encodeURIComponent(lang())}&tournamentId=${encodeURIComponent(state.tournamentId)}&seasonName=${encodeURIComponent(state.season)}&stage=${encodeURIComponent(stage)}&limit=20${roundParam}`);
    if (!response.ok) throw new Error(`Failed to load ${stage}`);
    const data = await response.json();
    return { title: data.title || "", rows: Array.isArray(data.standings) ? data.standings : [], apiNotes: Array.isArray(data.apiNotes) ? data.apiNotes : [] };
  }

  async function fetchNotes(stage) {
    const response = await fetch(`${API_BASE}/site/standing-notes?language=${encodeURIComponent(lang())}&tournamentId=${encodeURIComponent(state.tournamentId)}&seasonName=${encodeURIComponent(state.season)}&stage=${encodeURIComponent(stage)}`);
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data.notes) ? data.notes : [];
  }

  function hasPlayoffData(stageData) {
    return stageData.rows.length && stageData.rows.some((row) => Number(row.games_count || 0) > 26);
  }

  function setTabsVisible(visible) {
    const tabs = byId("standings-tabs");
    if (tabs) tabs.hidden = !visible;
  }

  function selectedRoundNumber() {
    return Number(state.roundFilter || defaultRoundForStage(state.activeStage) || 0);
  }

  function isPlayoffRoundSelected() {
    const regularMax = Number(state.roundInfo?.regularMax || 26);
    const selectedRound = selectedRoundNumber();
    return selectedRound > regularMax;
  }

  async function activateTab(stage) {
    state.activeStage = stage;
    document.querySelectorAll("#standings-tabs button").forEach((button) => {
      const active = button.dataset.stage === stage;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    applyCopy();
    renderRows(state.cachedStages[stage]?.rows || []);
    const manualNotes = await fetchNotes(stage);
    renderNotes([...(state.cachedStages[stage]?.apiNotes || []), ...manualNotes]);
  }

  function fillSelect(select, items, valueKey, labelKey, selectedValue) {
    if (!select) return;
    select.innerHTML = items.map((item) => {
      const value = typeof item === "string" ? item : item[valueKey];
      const label = typeof item === "string" ? item : item[labelKey];
      return `<option value="${escapeHtml(value)}" ${String(value) === String(selectedValue) ? "selected" : ""}>${escapeHtml(label)}</option>`;
    }).join("");
  }

  function buildCombo(name, items, valueKey, labelKey, selectedValue) {
    const combo = document.querySelector(`[data-combo="${name}"]`);
    if (!combo) return;
    const selected = items.find((item) => String(typeof item === "string" ? item : item[valueKey]) === String(selectedValue)) || items[0];
    const selectedLabel = typeof selected === "string" ? selected : selected?.[labelKey] || "";
    combo.innerHTML = `
      <button class="match-filter-combo-button" type="button" aria-expanded="false">${escapeHtml(selectedLabel)}</button>
      <div class="match-filter-combo-menu">
        ${items.map((item) => {
          const value = typeof item === "string" ? item : item[valueKey];
          const label = typeof item === "string" ? item : item[labelKey];
          return `<button class="match-filter-combo-option ${String(value) === String(selectedValue) ? "is-active" : ""}" type="button" data-value="${escapeHtml(value)}">${escapeHtml(label)}</button>`;
        }).join("")}
      </div>
    `;
  }

  function roundOptions() {
    const rounds = state.rounds.length ? state.rounds : Array.from({ length: 36 }, (_, index) => index + 1);
    return [
      { id: "", name: roundSearchLabel() },
      ...rounds.map((round) => {
        return { id: String(round), name: roundOptionLabel(round) };
      }),
    ];
  }

  function defaultRoundForStage(stage) {
    const info = state.roundInfo || {};
    if (stage === "ChampionshipRound") return Number(info.championshipMax || 0) || Math.max(...(state.rounds.length ? state.rounds : [36]));
    if (stage === "RelegationRound") return Number(info.relegationMax || 0) || 33;
    return Number(info.regularMax || 0) || 26;
  }

  function syncRoundControls() {
    const select = byId("round-select");
    if (select) select.value = state.roundFilter || "";
    buildCombo("round", roundOptions(), "id", "name", state.roundFilter);
  }

  function syncAutoRoundForStage(stage) {
    if (state.roundTouched) return;
    state.roundFilter = String(defaultRoundForStage(stage));
    syncRoundControls();
  }

  async function loadOptions() {
    try {
      const response = await fetch(`${API_BASE}/site/standings-options?language=${encodeURIComponent(lang())}`);
      if (!response.ok) throw new Error("Options unavailable");
      const data = await response.json();
      const seasons = Array.isArray(data.seasons) && data.seasons.length ? data.seasons : [defaults.season];
      const leagues = Array.isArray(data.leagues) && data.leagues.length ? data.leagues : [{ id: defaults.tournamentId, name: text().kicker }];
      state.rounds = Array.isArray(data.rounds) && data.rounds.length ? data.rounds.map(Number).filter(Boolean) : state.rounds;
      state.roundInfo = data.roundInfo && typeof data.roundInfo === "object" ? data.roundInfo : state.roundInfo;
      if (!seasons.includes(state.season)) state.season = seasons[0] || defaults.season;
      if (!leagues.some((item) => Number(item.id) === Number(state.tournamentId))) state.tournamentId = leagues[0]?.id || defaults.tournamentId;
      syncAutoRoundForStage(state.activeStage);
      fillSelect(byId("season-select"), seasons, "id", "name", state.season);
      fillSelect(byId("league-select"), leagues, "id", "name", state.tournamentId);
      fillSelect(byId("round-select"), roundOptions(), "id", "name", state.roundFilter);
      buildCombo("season", seasons, "id", "name", state.season);
      buildCombo("league", leagues, "id", "name", state.tournamentId);
      buildCombo("round", roundOptions(), "id", "name", state.roundFilter);
    } catch (error) {
      console.warn("Standing options unavailable:", error);
      fillSelect(byId("season-select"), [state.season], "id", "name", state.season);
      fillSelect(byId("league-select"), [{ id: state.tournamentId, name: text().kicker }], "id", "name", state.tournamentId);
      fillSelect(byId("round-select"), roundOptions(), "id", "name", state.roundFilter);
      buildCombo("season", [state.season], "id", "name", state.season);
      buildCombo("league", [{ id: state.tournamentId, name: text().kicker }], "id", "name", state.tournamentId);
      buildCombo("round", roundOptions(), "id", "name", state.roundFilter);
    }
  }

  async function loadStandings() {
    const localRequest = ++state.requestId;
    syncAutoRoundForStage(state.activeStage);
    applyCopy();
    setLoading();
    try {
      const [regular, upper, lower] = await Promise.all([
        fetchStage("RegularSeason", state.roundTouched ? state.roundFilter : defaultRoundForStage("RegularSeason")),
        fetchStage("ChampionshipRound", state.roundTouched ? state.roundFilter : defaultRoundForStage("ChampionshipRound")),
        fetchStage("RelegationRound", state.roundTouched ? state.roundFilter : defaultRoundForStage("RelegationRound")),
      ]);
      if (localRequest !== state.requestId) return;
      state.cachedStages = { RegularSeason: regular, ChampionshipRound: upper, RelegationRound: lower };
      if (isPlayoffRoundSelected() && (hasPlayoffData(upper) || hasPlayoffData(lower))) {
        state.mode = "playoff";
        setTabsVisible(true);
        await activateTab(state.cachedStages[state.activeStage]?.rows?.length ? state.activeStage : (lower.rows.length ? "RelegationRound" : "ChampionshipRound"));
      } else {
        state.mode = "regular";
        setTabsVisible(false);
        state.activeStage = "RegularSeason";
        applyCopy();
        renderRows(regular.rows);
        const manualNotes = await fetchNotes("RegularSeason");
        renderNotes([...(regular.apiNotes || []), ...manualNotes]);
      }
    } catch (error) {
      if (localRequest !== state.requestId) return;
      console.warn("Standings page unavailable:", error);
      renderRows([]);
      renderNotes([]);
    }
  }

  function bindFilters() {
    byId("standings-filters")?.addEventListener("change", async (event) => {
      if (event.target?.id === "round-select") {
        state.roundTouched = Boolean(event.target.value);
      } else {
        state.roundTouched = false;
      }
      state.season = byId("season-select")?.value || state.season;
      state.tournamentId = byId("league-select")?.value || state.tournamentId;
      state.roundFilter = byId("round-select")?.value || "";
      syncRoundControls();
      await loadStandings();
    });
    document.addEventListener("click", async (event) => {
      const button = event.target.closest(".match-filter-combo-button");
      const option = event.target.closest(".match-filter-combo-option");
      if (!button && !option) {
        document.querySelectorAll(".match-filter-combo.is-open").forEach((combo) => {
          combo.classList.remove("is-open");
          combo.querySelector(".match-filter-combo-button")?.setAttribute("aria-expanded", "false");
        });
        return;
      }
      if (button) {
        const combo = button.closest(".match-filter-combo");
        const willOpen = !combo.classList.contains("is-open");
        document.querySelectorAll(".match-filter-combo.is-open").forEach((item) => item.classList.remove("is-open"));
        combo.classList.toggle("is-open", willOpen);
        button.setAttribute("aria-expanded", willOpen ? "true" : "false");
        return;
      }
      const combo = option.closest(".match-filter-combo");
      const value = option.dataset.value || "";
      if (combo.dataset.combo === "round") {
        state.roundTouched = Boolean(value);
      } else {
        state.roundTouched = false;
      }
      const targetSelect = combo.dataset.combo === "season"
        ? byId("season-select")
        : combo.dataset.combo === "round"
          ? byId("round-select")
          : byId("league-select");
      if (targetSelect) targetSelect.value = value;
      combo.classList.remove("is-open");
      state.season = byId("season-select")?.value || state.season;
      state.tournamentId = byId("league-select")?.value || state.tournamentId;
      state.roundFilter = byId("round-select")?.value || "";
      await loadOptions();
      await loadStandings();
    });
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest("#standings-tabs button");
    if (!button) return;
    syncAutoRoundForStage(button.dataset.stage || "RelegationRound");
    activateTab(button.dataset.stage || "RelegationRound");
  });

  window.addEventListener("sakhnin-site-language-change", async () => {
    await loadPageDesign();
    applyCopy();
    await loadOptions();
    await loadStandings();
  });
  window.addEventListener("sakhnin-section-settings-ready", () => applyCopy());

  const boot = window.SakhninSiteShell?.ready || Promise.resolve();
  boot.then(async () => {
    bindFilters();
    await loadPageDesign();
    applyCopy();
    await loadOptions();
    await loadStandings();
  });
})();
