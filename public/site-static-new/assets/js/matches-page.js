(function () {
  const API_BASE = window.SITE_API_BASE || window.SAKHNIN_API_BASE || window.location.origin || "http://127.0.0.1:5000";
  const state = { season: "25/26", league: 902, teamId: 15960, tab: "upcoming", roundFilter: "", data: { upcoming: [], previous: [] } };
  const copy = {
    ar: {
      home: "الرئيسية", pageTitle: "المباريات", kicker: "الدوري الإسرائيلي الممتاز", season: "الموسم",
      seasonSelect: "اختيار العام", leagueSelect: "اختيار البطولة", upcoming: "المباريات القادمة", previous: "المباريات السابقة",
      buyTicket: "احجز تذكرتك", details: "تفاصيل المباراة", homeLabel: "بيت", awayLabel: "خارج", empty: "لا توجد مباريات", loading: "جاري تحميل المباريات", scorers: "مسجلو الأهداف", roundSearch: "بحث عن الجولة",
    },
    he: {
      home: "ראשי", pageTitle: "משחקים", kicker: "ליגת העל", season: "עונה",
      seasonSelect: "בחירת שנה", leagueSelect: "בחירת ליגה", upcoming: "משחקים קרובים", previous: "משחקים קודמים",
      buyTicket: "קניית כרטיס", details: "פרטי המשחק", homeLabel: "בית", awayLabel: "חוץ", empty: "אין משחקים", loading: "טוען משחקים", scorers: "כובשים", roundSearch: "חיפוש מחזור",
    },
    en: {
      home: "Home", pageTitle: "Matches", kicker: "Israeli Premier League", season: "Season",
      seasonSelect: "Select Season", leagueSelect: "Select Competition", upcoming: "Upcoming Matches", previous: "Previous Matches",
      buyTicket: "Buy Ticket", details: "Match Details", homeLabel: "Home", awayLabel: "Away", empty: "No matches", loading: "Loading matches", scorers: "Scorers", roundSearch: "Search Round",
    },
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

  function applyCopy() {
    const t = text();
    document.querySelectorAll("[data-matches-copy]").forEach((node) => {
      const key = node.dataset.matchesCopy;
      if (t[key]) node.textContent = t[key];
    });
    if (byId("matches-season")) byId("matches-season").textContent = state.season;
  }

  function formatDateParts(value) {
    if (!value) return { date: "-", time: "" };
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return { date: value, time: "" };
    const language = lang() === "ar" ? "ar" : lang() === "he" ? "he" : "en";
    const timeOptions = { hour: "2-digit", minute: "2-digit", hour12: lang() === "ar" ? false : undefined };
    return {
      date: new Intl.DateTimeFormat(language, { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(date),
      time: new Intl.DateTimeFormat(language, timeOptions).format(date),
    };
  }

  function icon(name) {
    const paths = {
      calendar: '<path d="M7 2v3M17 2v3M3.5 9h17M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/>',
      clock: '<path d="M12 6v6l4 2"/><circle cx="12" cy="12" r="9"/>',
      pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
      ticket: '<path d="M3 9a3 3 0 0 0 0 6v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3a3 3 0 0 0 0-6V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v3Z"/><path d="M13 5v14"/>',
      trophy: '<path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z"/><path d="M5 5H3v2a4 4 0 0 0 4 4M19 5h2v2a4 4 0 0 1-4 4"/>',
    };
    return `<svg class="match-meta-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[name] || ""}</svg>`;
  }

  function translatedMetaLabel(key) {
    const labels = {
      ar: { date: "التاريخ", time: "الوقت", venue: "الملعب", finalScore: "النتيجة النهائية" },
      he: { date: "תאריך", time: "שעה", venue: "אצטדיון", finalScore: "תוצאה סופית" },
      en: { date: "Date", time: "Time", venue: "Venue", finalScore: "Final Score" },
    };
    return (labels[lang()] || labels.ar)[key] || key;
  }

  function renderTeam(name, logo, side) {
    return `
      <div class="fixture-team is-${side}">
        <img class="fixture-logo" src="${escapeHtml(logo)}" alt="${escapeHtml(name)}" />
        <strong>${escapeHtml(name)}</strong>
      </div>
    `;
  }

  function renderCompetition(match, roundOnly = false) {
    const logo = match.league_logo_url || "";
    const label = roundOnly ? (match.round_label || "") : (match.competition || match.league_name || "");
    return `
      <div class="fixture-competition">
        ${logo ? `<img src="${escapeHtml(logo)}" alt="${escapeHtml(match.league_name || match.competition || "")}" />` : icon("trophy")}
        <span>${escapeHtml(label)}</span>
      </div>
    `;
  }

  function renderMeta(match, parts, compact = false) {
    if (compact) {
      return `
        <div class="fixture-meta-grid is-compact">
          <div class="fixture-meta-item">${icon("calendar")}<strong>${escapeHtml(parts.date)}</strong></div>
          <div class="fixture-meta-item">${icon("clock")}<strong>${escapeHtml(parts.time || "-")}</strong></div>
          <div class="fixture-meta-item">${icon("pin")}<strong>${escapeHtml(match.stadium_name || "-")}</strong></div>
        </div>
      `;
    }
    return `
      <div class="fixture-meta-grid">
        <div class="fixture-meta-item">${icon("calendar")}<span>${escapeHtml(translatedMetaLabel("date"))}</span><strong>${escapeHtml(parts.date)}</strong></div>
        <div class="fixture-meta-item">${icon("clock")}<span>${escapeHtml(translatedMetaLabel("time"))}</span><strong>${escapeHtml(parts.time || "-")}</strong></div>
        <div class="fixture-meta-item">${icon("pin")}<span>${escapeHtml(translatedMetaLabel("venue"))}</span><strong>${escapeHtml(match.stadium_name || "-")}</strong></div>
      </div>
    `;
  }

  function renderTicket(match) {
    const url = match.ticket_url || "";
    if (!url) return `<span class="fixture-ticket is-disabled">${icon("ticket")}<span>${escapeHtml(text().buyTicket)}</span></span>`;
    return `<a class="fixture-ticket" href="${escapeHtml(url)}">${icon("ticket")}<span>${escapeHtml(text().buyTicket)}</span></a>`;
  }

  function isSakhninMatch(match) {
    const teamId = Number(state.teamId);
    const homeId = Number(match.home_team_id);
    const awayId = Number(match.away_team_id);
    if (homeId === teamId || awayId === teamId) return true;
    const names = [match.home_team_name, match.away_team_name].map((value) => String(value || "").toLowerCase());
    return names.some((name) => name.includes("sakhnin") || name.includes("סכנין") || name.includes("سخنين"));
  }

  function getRoundNumber(match) {
    const found = String(match.round_label || match.competition || "").match(/\d+/);
    if (found) return Number(found[0]);
    const direct = Number(match.round);
    return Number.isFinite(direct) && direct > 0 ? direct : null;
  }

  function roundMatchesQuery(match) {
    const selected = String(state.roundFilter || "").trim();
    if (!selected) return true;
    const roundNumber = getRoundNumber(match);
    return roundNumber !== null && String(roundNumber) === selected;
  }

  function renderRoundOptions() {
    const select = byId("matches-round-filter");
    if (!select) return;
    const t = text();
    const rows = (state.tab === "previous" ? state.data.previous : state.data.upcoming).filter(isSakhninMatch);
    const rounds = [...new Set(rows.map(getRoundNumber).filter((value) => Number.isFinite(value)))].sort((a, b) => a - b);
    select.innerHTML = `<option value="">${escapeHtml(t.roundSearch || "بحث عن الجولة")}</option>${rounds.map((round) => `<option value="${round}">${escapeHtml(lang() === "he" ? `מחזור ${round}` : lang() === "en" ? `Round ${round}` : `الجولة ${round}`)}</option>`).join("")}`;
    if (state.roundFilter && rounds.includes(Number(state.roundFilter))) {
      select.value = state.roundFilter;
    } else {
      state.roundFilter = "";
      select.value = "";
    }
    const roundOptions = [
      { value: "", label: t.roundSearch || "بحث عن الجولة" },
      ...rounds.map((round) => ({ value: String(round), label: lang() === "he" ? `מחזור ${round}` : lang() === "en" ? `Round ${round}` : `الجولة ${round}` })),
    ];
    select.innerHTML = roundOptions.map((item) => `<option value="${escapeHtml(item.value)}">${escapeHtml(item.label)}</option>`).join("");
    select.value = state.roundFilter || "";
    renderCombo("round", roundOptions, state.roundFilter);
  }

  function renderUpcoming(matches) {
    const t = text();
    matches = matches.filter((match) => isSakhninMatch(match) && roundMatchesQuery(match));
    if (!matches.length) return `<div class="matches-empty">${escapeHtml(t.empty)}</div>`;
    return matches.map((match) => {
      const isHome = Number(match.home_team_id) === Number(state.teamId);
      const parts = formatDateParts(match.date);
      return `
        <article class="fixture-card ${isHome ? "is-home" : "is-away"}">
          <div class="fixture-side-badge">${isHome ? escapeHtml(t.homeLabel) : escapeHtml(t.awayLabel)}</div>
          <div class="fixture-card-inner">
            <header class="fixture-card-head">
              ${renderCompetition(match, true)}
              ${renderTicket(match)}
            </header>
            <div class="fixture-matchup">
              ${renderTeam(match.home_team_name, match.home_team_logo_url, "home")}
              <div class="fixture-score is-vs"><span>VS</span></div>
              ${renderTeam(match.away_team_name, match.away_team_logo_url, "away")}
            </div>
            ${renderMeta(match, parts, true)}
          </div>
        </article>
      `;
    }).join("");
  }

  function scorerText(scorer) {
    const minutes = Array.isArray(scorer.goal_minutes) && scorer.goal_minutes.length ? ` (${scorer.goal_minutes.join(", ")})` : "";
    const goals = Number(scorer.goals || 0) > 1 ? ` x${scorer.goals}` : "";
    const ownGoal = Number(scorer.own_goals || 0) > 0 ? (lang() === "he" ? " ע׳" : lang() === "en" ? " OG" : " ذاتي") : "";
    return `${scorer.player_name}${goals}${ownGoal}${minutes}`;
  }

  function scoringTeamIdFor(match, scorer) {
    const ownGoals = Number(scorer.own_goals || 0);
    if (ownGoals > 0) {
      return Number(scorer.team_id) === Number(match.home_team_id) ? Number(match.away_team_id) : Number(match.home_team_id);
    }
    return Number(scorer.team_id);
  }

  function aggregateScorers(items) {
    const map = new Map();
    items.forEach((item) => {
      const key = `${item.player_id || item.player_name}:${Number(item.own_goals || 0) > 0 ? "own" : "goal"}`;
      const existing = map.get(key) || { ...item, goals: 0, own_goals: 0, goal_minutes: [] };
      existing.goals += Number(item.goals || 0);
      existing.own_goals += Number(item.own_goals || 0);
      if (Array.isArray(item.goal_minutes)) existing.goal_minutes.push(...item.goal_minutes);
      map.set(key, existing);
    });
    return [...map.values()];
  }

  function renderTeamScorers(match, teamId) {
    const scorers = aggregateScorers(
      Array.isArray(match.scorers) ? match.scorers.filter((item) => scoringTeamIdFor(match, item) === Number(teamId)) : []
    );
    if (!scorers.length) return "";
    return `
      <div class="fixture-team-scorers">
        ${scorers.map((item) => `<span>${escapeHtml(scorerText(item))}</span>`).join("")}
      </div>
    `;
  }

  function renderResultTeam(match, side) {
    const isHome = side === "home";
    const teamId = isHome ? match.home_team_id : match.away_team_id;
    const name = isHome ? match.home_team_name : match.away_team_name;
    const logo = isHome ? match.home_team_logo_url : match.away_team_logo_url;
    return `
      <div class="fixture-result-team is-${side}">
        <img class="fixture-logo" src="${escapeHtml(logo)}" alt="${escapeHtml(name)}" />
        <div class="fixture-result-team-body">
          <strong>${escapeHtml(name)}</strong>
          ${renderTeamScorers(match, teamId)}
        </div>
      </div>
    `;
  }

  function renderResultMeta(match, parts) {
    return `
      <div class="fixture-result-meta">
        <span>${icon("calendar")}${escapeHtml(parts.date)}</span>
        <span>${icon("clock")}${escapeHtml(parts.time || "-")}</span>
        <span>${icon("pin")}${escapeHtml(match.stadium_name || "-")}</span>
      </div>
    `;
  }

  function renderPrevious(matches) {
    const t = text();
    if (!matches.length) return `<div class="matches-empty">${escapeHtml(t.empty)}</div>`;
    return matches.map((match) => {
      const parts = formatDateParts(match.date);
      const scorers = Array.isArray(match.scorers) ? match.scorers : [];
      const scorerHtml = scorers.length
        ? `<div class="match-scorers"><strong>${escapeHtml(t.scorers)}:</strong>${scorers.map((item) => `<span>${escapeHtml(scorerText(item))}</span>`).join("")}</div>`
        : "";
      return `
        <article class="match-result-row">
          <div class="match-date"><strong>${escapeHtml(parts.date)}</strong><span>${escapeHtml(parts.time)} · ${escapeHtml(match.stadium_name || "")}</span></div>
          <div class="match-result-main">
            <div class="result-team"><img class="match-logo" src="${escapeHtml(match.home_team_logo_url)}" alt="${escapeHtml(match.home_team_name)}" /><span>${escapeHtml(match.home_team_name)}</span></div>
            <div class="result-score">${escapeHtml(match.home_score ?? "-")} - ${escapeHtml(match.away_score ?? "-")}</div>
            <div class="result-team"><span>${escapeHtml(match.away_team_name)}</span><img class="match-logo" src="${escapeHtml(match.away_team_logo_url)}" alt="${escapeHtml(match.away_team_name)}" /></div>
          </div>
          ${scorerHtml}
        </article>
      `;
    }).join("");
  }

  function renderPreviousCards(matches) {
    const t = text();
    matches = matches.filter((match) => isSakhninMatch(match) && roundMatchesQuery(match));
    if (!matches.length) return `<div class="matches-empty">${escapeHtml(t.empty)}</div>`;
    return matches.map((match) => {
      const parts = formatDateParts(match.date);
      return `
        <article class="fixture-card is-result">
          <div class="fixture-card-inner">
            <header class="fixture-card-head">
              ${renderCompetition(match, true)}
              <span class="fixture-result-label">${escapeHtml(t.details)}</span>
            </header>
            <div class="fixture-result-layout">
              ${renderResultTeam(match, "home")}
              <div class="fixture-result-center">
                <div class="fixture-score">${escapeHtml(match.home_score ?? "-")}<span>-</span>${escapeHtml(match.away_score ?? "-")}</div>
                ${renderResultMeta(match, parts)}
              </div>
              ${renderResultTeam(match, "away")}
            </div>
          </div>
        </article>
      `;
    }).join("");
  }

  function render() {
    const rows = state.tab === "previous" ? state.data.previous : state.data.upcoming;
    renderRoundOptions();
    byId("matches-list").innerHTML = state.tab === "previous" ? renderPreviousCards(rows) : renderUpcoming(rows);
    document.querySelectorAll(".matches-tabs button").forEach((button) => button.classList.toggle("is-active", button.dataset.tab === state.tab));
  }

  function renderCombo(type, options, selectedValue) {
    const combo = document.querySelector(`.match-filter-combo[data-combo="${type}"]`);
    if (!combo) return;
    const selected = options.find((item) => String(item.value) === String(selectedValue)) || options[0];
    combo.innerHTML = `
      <button class="match-filter-combo-button" type="button" aria-expanded="false">${escapeHtml(selected?.label || "")}</button>
      <div class="match-filter-combo-menu">
        ${options.map((item) => `
          <button
            class="match-filter-combo-option ${String(item.value) === String(selectedValue) ? "is-active" : ""}"
            type="button"
            data-value="${escapeHtml(item.value)}"
          >${escapeHtml(item.label)}</button>
        `).join("")}
      </div>
    `;
  }

  async function loadOptions() {
    try {
      const response = await fetch(`${API_BASE}/site/standings-options?language=${encodeURIComponent(lang())}`);
      if (!response.ok) throw new Error("Options unavailable");
      const data = await response.json();
      const seasons = data.seasons?.length ? data.seasons : ["25/26"];
      const leagues = data.leagues?.length ? data.leagues : [{ id: 902, name: text().kicker }];
      byId("matches-season-select").innerHTML = seasons.map((season) => `<option value="${escapeHtml(season)}">${escapeHtml(season)}</option>`).join("");
      byId("matches-league-select").innerHTML = leagues.map((league) => `<option value="${escapeHtml(league.id)}">${escapeHtml(league.name)}</option>`).join("");
      byId("matches-season-select").value = state.season;
      byId("matches-league-select").value = String(state.league);
      renderCombo("season", seasons.map((season) => ({ value: season, label: season })), state.season);
      renderCombo("league", leagues.map((league) => ({ value: league.id, label: league.name })), state.league);
    } catch (error) {
      console.warn("Match filter options unavailable:", error);
      const seasons = [state.season];
      const leagues = [{ id: state.league, name: text().kicker }];
      if (byId("matches-season-select")) byId("matches-season-select").innerHTML = seasons.map((season) => `<option value="${escapeHtml(season)}">${escapeHtml(season)}</option>`).join("");
      if (byId("matches-league-select")) byId("matches-league-select").innerHTML = leagues.map((league) => `<option value="${escapeHtml(league.id)}">${escapeHtml(league.name)}</option>`).join("");
      renderCombo("season", seasons.map((season) => ({ value: season, label: season })), state.season);
      renderCombo("league", leagues.map((league) => ({ value: league.id, label: league.name })), state.league);
    }
  }

  async function loadMatches() {
    byId("matches-list").innerHTML = `<div class="matches-loading"><span></span>${escapeHtml(text().loading)}...</div>`;
    const response = await fetch(`${API_BASE}/site/matches?language=${encodeURIComponent(lang())}&league=${encodeURIComponent(state.league)}&season=${encodeURIComponent(state.season)}&teamId=${encodeURIComponent(state.teamId)}&previousLimit=30&upcomingLimit=30`);
    if (!response.ok) throw new Error("Failed to load matches");
    state.data = await response.json();
    render();
  }

  function bind() {
    byId("matches-filters")?.addEventListener("change", async (event) => {
      if (event.target?.id === "matches-round-filter") return;
      state.season = byId("matches-season-select")?.value || state.season;
      state.league = byId("matches-league-select")?.value || state.league;
      if (byId("matches-season")) byId("matches-season").textContent = state.season;
      await loadMatches();
    });
    byId("matches-round-filter")?.addEventListener("change", (event) => {
      state.roundFilter = event.target.value || "";
      render();
    });
    document.querySelectorAll(".matches-tabs button").forEach((button) => {
      button.addEventListener("click", () => {
        state.tab = button.dataset.tab || "upcoming";
        state.roundFilter = "";
        render();
      });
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
      const select = combo.dataset.combo === "season"
        ? byId("matches-season-select")
        : combo.dataset.combo === "league"
          ? byId("matches-league-select")
          : byId("matches-round-filter");
      if (select) select.value = value;
      combo.classList.remove("is-open");
      if (combo.dataset.combo === "round") {
        state.roundFilter = value;
        render();
        return;
      }
      state.season = byId("matches-season-select")?.value || state.season;
      state.league = byId("matches-league-select")?.value || state.league;
      if (byId("matches-season")) byId("matches-season").textContent = state.season;
      await loadOptions();
      await loadMatches();
    });
  }

  window.addEventListener("sakhnin-site-language-change", async () => {
    applyCopy();
    await loadOptions();
    await loadMatches();
  });

  const boot = window.SakhninSiteShell?.ready || Promise.resolve();
  boot.then(async () => {
    bind();
    applyCopy();
    await loadOptions();
    await loadMatches();
  }).catch(() => {
    byId("matches-list").innerHTML = `<div class="matches-empty">${escapeHtml(text().empty)}</div>`;
  });
})();
