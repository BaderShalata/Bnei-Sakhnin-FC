(function () {
  const API_BASE = window.SAKHNIN_API_BASE || window.location.origin || "http://127.0.0.1:5000";
  const languages = { AR: "ar", HE: "he", EN: "en" };
  window.SITE_API_BASE = API_BASE;
  window.currentSiteLanguage = localStorage.getItem("sakhnin_site_language") || "ar";
  window.sakhninSectionTitles = {};
  window.sakhninSectionLabels = {};
  window.sakhninSectionLinks = {};

  const footerCopy = {
    ar: {
      quick: "روابط سريعة", home: "الرئيسية", about: "عن النادي", team: "الفريق والطاقم", academy: "الأكاديمية", contact: "تواصل معنا",
      matches: "المباريات والأخبار", next: "المباراة القادمة", results: "آخر النتائج", table: "جدول الترتيب", news: "آخر الأخبار", tickets: "احجز تذكرة",
      reach: "تواصل معنا", privacy: "سياسة الخصوصية", terms: "شروط الاستخدام", subtitle: "Football Club · منذ 1946",
      desc: "ناد عريق يمثل كرة القدم العربية في إسرائيل، نفخر بانتمائنا ونواصل المسيرة بعزم وإصرار.",
      rights: "© 2026 اتحاد أبناء سخنين - جميع الحقوق محفوظة",
    },
    he: {
      quick: "קישורים מהירים", home: "ראשי", about: "על המועדון", team: "הקבוצה והצוות", academy: "האקדמיה", contact: "צור קשר",
      matches: "משחקים וחדשות", next: "המשחק הבא", results: "תוצאות אחרונות", table: "טבלת הליגה", news: "חדשות", tickets: "כרטיסים",
      reach: "צור קשר", privacy: "מדיניות פרטיות", terms: "תנאי שימוש", subtitle: "Football Club · מאז 1946",
      desc: "מועדון עם שורשים עמוקים בכדורגל הערבי, גאה בזהות שלו וממשיך קדימה בנחישות.",
      rights: "© 2026 בני סכנין - כל הזכויות שמורות",
    },
    en: {
      quick: "Quick Links", home: "Home", about: "About", team: "Team & Staff", academy: "Academy", contact: "Contact",
      matches: "Matches & News", next: "Next Match", results: "Latest Results", table: "League Table", news: "News", tickets: "Tickets",
      reach: "Contact", privacy: "Privacy Policy", terms: "Terms", subtitle: "Football Club · Since 1946",
      desc: "A proud football club rooted in its community, carrying its identity forward with ambition.",
      rights: "© 2026 Ittihad Bnei Sakhnin - All rights reserved",
    },
  };

  function byId(id) {
    return document.getElementById(id);
  }

  function makeHeaderLink(item, className = "") {
    const link = document.createElement("a");
    link.href = item.url || "#";
    link.textContent = item.label || "";
    if (className) link.className = className;
    if (item.openInNewTab) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
    return link;
  }

  function socialKind(item = {}) {
    const haystack = `${item.label || ""} ${item.url || ""} ${item.icon || ""}`.toLowerCase();
    if (haystack.includes("instagram")) return "instagram";
    if (haystack.includes("youtube") || haystack.includes("youtu.be")) return "youtube";
    if (haystack.includes("tiktok")) return "tiktok";
    if (haystack.includes("facebook") || haystack.includes("fb.")) return "facebook";
    if (haystack.includes("twitter") || haystack.includes("x.com")) return "x";
    return "link";
  }

  function socialIcon(kind) {
    const icons = {
      facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M14.5 8.1h2.1V4.7c-.4-.1-1.7-.2-3.2-.2-3.1 0-5.2 1.9-5.2 5.4v3H4.8v3.8h3.4v8.8h4.1v-8.8h3.3l.5-3.8h-3.8v-2.6c0-1.1.3-2.2 2.2-2.2Z"/></svg>',
      instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="4.5" width="15" height="15" rx="4.2" fill="none" stroke="currentColor"/><circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor"/><circle cx="16.7" cy="7.4" r="1.1" fill="currentColor" stroke="none"/></svg>',
      youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6.5" width="18" height="11" rx="3" fill="none" stroke="currentColor"/><path fill="currentColor" stroke="none" d="m10.3 9.2 5 2.8-5 2.8V9.2Z"/></svg>',
      tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M15 4.5c.3 2.7 1.8 4.4 4.5 4.6v3.6a8.2 8.2 0 0 1-4.4-1.4v5.8c0 4.9-5.3 6.4-8.2 3.7-2.5-2.3-2-6.5 1-8.1 1-.5 2-.6 3.1-.4v3.8c-.4-.1-.8-.1-1.2.1-1.6.5-1.9 2.6-.6 3.5 1.2.8 2.9.1 2.9-1.6V4.5H15Z"/></svg>',
      x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="m4.7 4.8 6.4 8.5-6.1 6h2.6l4.7-4.6 3.5 4.6h3.9l-6.7-9 5.7-5.5h-2.6l-4.3 4.2-3.1-4.2h-4Z"/></svg>',
      link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 14.5 14.5 9.5"/><path d="M10.7 6.4l1-1a4.2 4.2 0 0 1 6 6l-1.6 1.6a4.2 4.2 0 0 1-5.9.1"/><path d="M13.3 17.6l-1 1a4.2 4.2 0 0 1-6-6l1.6-1.6a4.2 4.2 0 0 1 5.9-.1"/></svg>',
    };
    return icons[kind] || icons.link;
  }

  function socialLabel(kind, fallback = "Link") {
    const labels = {
      facebook: "Facebook",
      instagram: "Instagram",
      youtube: "YouTube",
      tiktok: "TikTok",
      x: "X",
      link: fallback,
    };
    return labels[kind] || fallback;
  }

  function toolIcon(kind) {
    const icons = {
      user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/></svg>',
      search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>',
      lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
      share: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4M8.7 13.3l6.6 4.4"/></svg>',
    };
    return icons[kind] || "";
  }

  function toolLabel(kind) {
    const labels = {
      ar: { user: "دخول", search: "بحث", lock: "", share: "تواصل" },
      he: { user: "כניסה", search: "חיפוש", lock: "", share: "רשתות" },
      en: { user: "Login", search: "Search", lock: "", share: "Social" },
    };
    return (labels[window.currentSiteLanguage] || labels.ar)[kind] || "";
  }

  function hydrateToolIcons() {
    [
      [".icon-user", "user"],
      [".icon-search", "search"],
      [".icon-lock", "lock"],
      [".icon-share", "share"],
    ].forEach(([selector, kind]) => {
      document.querySelectorAll(selector).forEach((node) => {
        node.classList.add("site-ui-icon");
        node.innerHTML = toolIcon(kind);
      });
    });
  }

  function isCurrentPath(url = "") {
    const target = String(url).split("#")[0].split("?")[0];
    const leaf = target.split("/").filter(Boolean).pop() || "";
    if (!leaf) return window.location.pathname.endsWith("/site-static/") || window.location.pathname.endsWith("/site-static");
    return window.location.pathname.endsWith(leaf);
  }

  function renderHeaderNav(items) {
    const nav = byId("main-nav");
    if (!nav) return;
    nav.replaceChildren();
    const fallback = {
      ar: [
        { label: "الرئيسية", url: "/site-static/" },
        { label: "اللائحة", url: "/site-static/standings.html" },
        { label: "المباريات", url: "/site-static/matches.html" },
        { label: "الفيديوهات", url: "/site-static/videos.html" },
      ],
      he: [
        { label: "ראשי", url: "/site-static/" },
        { label: "טבלה", url: "/site-static/standings.html" },
        { label: "משחקים", url: "/site-static/matches.html" },
        { label: "וידאו", url: "/site-static/videos.html" },
      ],
      en: [
        { label: "Home", url: "/site-static/" },
        { label: "Standings", url: "/site-static/standings.html" },
        { label: "Matches", url: "/site-static/matches.html" },
        { label: "Videos", url: "/site-static/videos.html" },
      ],
    };
    const navItems = Array.isArray(items) && items.length ? items : fallback[window.currentSiteLanguage] || fallback.ar;
    navItems.forEach((item, index) => {
      const children = Array.isArray(item.children) ? item.children.filter((child) => child?.label) : [];
      const active = item.active || isCurrentPath(item.url) || (index === 0 && !/\/(standings|matches|videos)\.html$/.test(window.location.pathname));
      if (!children.length) {
        const link = makeHeaderLink(item);
        if (active) link.classList.add("is-active");
        nav.appendChild(link);
        return;
      }
      const wrapper = document.createElement("div");
      wrapper.className = "nav-item";
      const parent = makeHeaderLink(item, "has-dropdown");
      if (active) parent.classList.add("is-active");
      const arrow = document.createElement("span");
      arrow.className = "chevron";
      parent.append(" ", arrow);
      const list = document.createElement("ul");
      list.className = "dropdown";
      children.forEach((child) => {
        const li = document.createElement("li");
        li.appendChild(makeHeaderLink(child));
        list.appendChild(li);
      });
      wrapper.append(parent, list);
      nav.appendChild(wrapper);
    });
  }

  function renderSocialLinks(links = []) {
    const card = byId("social-card");
    const footer = byId("footer-social");
    const valid = Array.isArray(links) ? links.filter((item) => item?.url) : [];
    if (card && valid.length) {
      card.replaceChildren(...valid.map((item) => {
        const link = document.createElement("a");
        const kind = socialKind(item);
        link.href = item.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.ariaLabel = item.label || "Social";
        link.dataset.socialKind = kind;
        link.innerHTML = socialIcon(kind);
        return link;
      }));
    }
    if (footer && valid.length) {
      footer.replaceChildren(...valid.map((item) => {
        const link = document.createElement("a");
        link.className = "ft-soc";
        link.href = item.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.ariaLabel = item.label || "Social";
        const kind = socialKind(item);
        link.dataset.socialKind = kind;
        link.innerHTML = socialIcon(kind);
        return link;
      }));
    }
  }

  function hydrateStaticSocialIcons() {
    document.querySelectorAll("[data-social-kind]").forEach((link) => {
      if (!link.innerHTML.trim()) {
        const kind = link.dataset.socialKind || "link";
        link.innerHTML = socialIcon(kind);
      }
    });
  }

  function setupPopups() {
    const triggers = [
      ["auth-trigger", "auth-card"],
      ["social-trigger", "social-card"],
      ["lang-trigger", "lang-card"],
    ].map(([triggerId, cardId]) => [byId(triggerId), byId(cardId)]).filter(([trigger, card]) => trigger && card);
    function closeAll(except = null) {
      triggers.forEach(([trigger, card]) => {
        if (card === except) return;
        card.classList.remove("is-open");
        trigger.setAttribute("aria-expanded", "false");
      });
    }
    triggers.forEach(([trigger, card]) => {
      trigger.addEventListener("click", (event) => {
        event.stopPropagation();
        const willOpen = !card.classList.contains("is-open");
        closeAll(card);
        card.classList.toggle("is-open", willOpen);
        trigger.setAttribute("aria-expanded", willOpen ? "true" : "false");
      });
    });
    document.addEventListener("click", () => closeAll());
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeAll();
    });
  }

  function setupLanguageButtons() {
    document.querySelectorAll("#lang-card button").forEach((button) => {
      button.addEventListener("click", () => {
        const selected = languages[button.dataset.lang] || "ar";
        window.currentSiteLanguage = selected;
        localStorage.setItem("sakhnin_site_language", selected);
        document.documentElement.lang = selected;
        document.documentElement.dir = selected === "en" ? "ltr" : "rtl";
        loadSiteSettings(selected);
        loadPublicHeader(selected);
        applyFooterCopy(selected);
        window.dispatchEvent(new CustomEvent("sakhnin-site-language-change", { detail: { language: selected } }));
      });
    });
  }

  function applyFooterCopy(language) {
    const text = footerCopy[language] || footerCopy.ar;
    document.querySelectorAll("[data-i18n-footer]").forEach((node) => {
      node.textContent = text[node.dataset.i18nFooter] || node.textContent;
    });
    if (byId("footer-brand-subtitle")) byId("footer-brand-subtitle").textContent = text.subtitle;
    if (byId("footer-desc")) byId("footer-desc").textContent = text.desc;
    if (byId("footer-copy")) byId("footer-copy").textContent = text.rights;
  }

  function applySiteSettings(settings = {}) {
    window.sakhninSectionTitles = settings.sectionTitles || {};
    window.sakhninSectionLabels = settings.sectionLabels || {};
    window.sakhninSectionLinks = settings.sectionLinks || {};
    if (settings.faviconUrl) {
      const favicon = document.querySelector('link[rel="icon"]');
      if (favicon) favicon.href = settings.faviconUrl;
    }
    if (settings.siteName) document.title = `${document.title.split("|")[0].trim()} | ${settings.siteName}`;
    if (byId("footer-address") && settings.contact?.address) byId("footer-address").textContent = settings.contact.address;
    if (byId("footer-email") && settings.contact?.email) {
      byId("footer-email").textContent = settings.contact.email;
      byId("footer-email").href = `mailto:${settings.contact.email}`;
    }
    if (byId("footer-phone") && (settings.contact?.phone || settings.contact?.mobile)) {
      const phone = settings.contact.phone || settings.contact.mobile;
      byId("footer-phone").textContent = phone;
      byId("footer-phone").href = `tel:${phone}`;
    }
    window.dispatchEvent(new CustomEvent("sakhnin-section-settings-ready"));
  }

  async function loadSiteSettings(language = window.currentSiteLanguage) {
    try {
      const response = await fetch(`${API_BASE}/site/settings?language=${encodeURIComponent(language)}`);
      if (!response.ok) throw new Error("Settings request failed");
      const data = await response.json();
      applySiteSettings(data.settings || {});
    } catch (error) {
      console.warn("Using static site settings fallback:", error.message);
    }
  }

  async function loadPublicHeader(language = window.currentSiteLanguage) {
    try {
      const response = await fetch(`${API_BASE}/site/header?language=${encodeURIComponent(language)}`);
      if (!response.ok) throw new Error("Header request failed");
      const data = await response.json();
      const header = data.header || {};
      window.currentSiteLanguage = header.language || language;
      localStorage.setItem("sakhnin_site_language", window.currentSiteLanguage);
      document.documentElement.lang = window.currentSiteLanguage;
      document.documentElement.dir = header.direction || (window.currentSiteLanguage === "en" ? "ltr" : "rtl");
      const label = window.currentSiteLanguage === "he" ? "HE" : window.currentSiteLanguage === "en" ? "EN" : "AR";
      if (byId("lang-label")) byId("lang-label").textContent = label;
      document.querySelectorAll("#lang-card button").forEach((button) => button.classList.toggle("is-active", button.dataset.lang === label));
      if (byId("site-brand")) byId("site-brand").href = header.homeUrl || "/site-static/";
      if (byId("site-logo") && header.logoUrl) byId("site-logo").src = header.logoUrl;
      if (byId("footer-logo") && header.logoUrl) byId("footer-logo").src = header.logoUrl;
      if (byId("site-brand-name")) byId("site-brand-name").textContent = header.brandName || byId("site-brand-name").textContent;
      if (byId("footer-brand-name")) byId("footer-brand-name").textContent = header.brandName || byId("footer-brand-name").textContent;
      if (byId("site-brand-subtitle")) byId("site-brand-subtitle").textContent = header.brandSubtitle || byId("site-brand-subtitle").textContent;
      renderHeaderNav(header.navItems);
      renderSocialLinks(header.socialLinks);
    } catch (error) {
      console.warn("Using static header fallback:", error.message);
      renderHeaderNav();
    }
  }

  async function mountPartial(selector, url) {
    const target = document.querySelector(selector);
    if (!target) return;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed to load ${url}`);
    target.innerHTML = await response.text();
  }

  window.SakhninSiteShell = {
    ready: Promise.all([
      mountPartial("[data-site-header]", "partials/header.html?v=20260608-svg-icons"),
      mountPartial("[data-site-footer]", "partials/footer.html?v=20260608-svg-icons"),
    ]).then(() => {
      document.documentElement.lang = window.currentSiteLanguage;
      document.documentElement.dir = window.currentSiteLanguage === "en" ? "ltr" : "rtl";
      setupPopups();
      setupLanguageButtons();
      hydrateToolIcons();
      hydrateStaticSocialIcons();
      applyFooterCopy(window.currentSiteLanguage);
      return Promise.all([loadSiteSettings(window.currentSiteLanguage), loadPublicHeader(window.currentSiteLanguage)])
        .finally(() => document.body.classList.add("site-shell-ready"));
    }),
    loadSiteSettings,
    loadPublicHeader,
  };
})();
