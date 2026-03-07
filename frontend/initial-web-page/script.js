document.addEventListener("DOMContentLoaded", () => {
  const root = document.documentElement;
  const themeToggle = document.getElementById("themeToggle");
  const themeIcon = document.getElementById("themeIcon");

  const config = window.APP_CONFIG || {};
  const authMode = config.authMode || "api";
  const client = (window.APP_CLIENT && window.APP_CLIENT.create)
    ? window.APP_CLIENT.create()
    : {
        apiFetch: (path, options = {}) => fetch(`${config.apiBase || "http://127.0.0.1:8000"}${path}`, options),
        getErrorMessage: async () => "Request failed",
        clearSession: () => {
          localStorage.removeItem("accessToken");
          localStorage.removeItem("refreshToken");
          localStorage.removeItem("currentUser");
        },
        getCurrentUser: () => null,
        setTokens: () => {},
        fetchProfile: async () => null,
        setCurrentUser: () => {},
        resolveRole: () => "UNKNOWN",
        ensureRouteAccess: async () => ({ ok: true }),
      };

  const BOOK_GENRE_SHELVES = [
    {
      title: "AI and Machine Learning Picks",
      books: [
        { title: "Hands-On Machine Learning", author: "Aurelien Geron", isbn: "9781492032649" },
        { title: "Deep Learning", author: "Goodfellow, Bengio, Courville", isbn: "9780262035613" },
        { title: "Pattern Recognition and ML", author: "Christopher Bishop", isbn: "9780387310732" },
        { title: "Machine Learning Engineering", author: "Andriy Burkov", isbn: "9781999579500" },
        { title: "Practical Statistics for DS", author: "Peter Bruce", isbn: "9781492072942" },
      ],
    },
    {
      title: "Software Engineering Essentials",
      books: [
        { title: "Clean Code", author: "Robert C. Martin", isbn: "9780132350884" },
        { title: "The Pragmatic Programmer", author: "Hunt and Thomas", isbn: "9780135957059" },
        { title: "Design Patterns", author: "Gamma et al.", isbn: "9780201633610" },
        { title: "Refactoring", author: "Martin Fowler", isbn: "9780134757599" },
        { title: "Domain-Driven Design", author: "Eric Evans", isbn: "9780321125217" },
      ],
    },
    {
      title: "Data and Database Shelf",
      books: [
        { title: "Database System Concepts", author: "Korth", isbn: "9780073523323" },
        { title: "Designing Data-Intensive Apps", author: "Martin Kleppmann", isbn: "9781449373320" },
        { title: "Data Warehouse Toolkit", author: "Kimball", isbn: "9781118530801" },
        { title: "SQL Performance Explained", author: "Markus Winand", isbn: "9783950307825" },
        { title: "Seven Databases in Seven Weeks", author: "Redmond and Wilson", isbn: "9781680502534" },
      ],
    },
    {
      title: "Cybersecurity and Networks",
      books: [
        { title: "Computer Security", author: "William Stallings", isbn: "9780134794105" },
        { title: "Network Security Essentials", author: "Stallings", isbn: "9780134527338" },
        { title: "Applied Cryptography", author: "Bruce Schneier", isbn: "9781119096726" },
        { title: "Computer Networking", author: "Kurose and Ross", isbn: "9780136681557" },
        { title: "The Web Application Hacker's Handbook", author: "Stuttard and Pinto", isbn: "9781118026472" },
      ],
    },
  ];

  function coverByIsbn(isbn) {
    const value = String(isbn || "").trim();
    if (!value) return "";
    return `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(value)}-L.jpg`;
  }

  function seededPhoto(seed, width = 960, height = 540) {
    const token = encodeURIComponent(String(seed || "library"));
    return `https://picsum.photos/seed/${token}/${width}/${height}`;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function queryParam(name) {
    const params = new URLSearchParams(window.location.search);
    return (params.get(name) || "").trim();
  }

  function hasAuthToken() {
    return Boolean(localStorage.getItem(config.storage?.accessToken || "accessToken"));
  }

  function resolveBookRef(book) {
    if (!book) return "";
    if (book.id !== undefined && book.id !== null && String(book.id).trim()) return String(book.id).trim();
    return String(book.book_id || book.bookId || "").trim();
  }

  function buildBookDetailsHref(book) {
    const params = new URLSearchParams();
    const id = resolveBookRef(book);
    const isbn = String(book?.isbn || "").trim();
    const title = String(book?.title || "").trim();
    if (id) params.set("id", id);
    if (isbn) params.set("isbn", isbn);
    if (title) params.set("title", title);
    const suffix = params.toString();
    return suffix ? `book-details.html?${suffix}` : "book-details.html";
  }

  function buildSearchHref(query, extra = {}) {
    const params = new URLSearchParams();
    if (query) params.set("q", String(query).trim());
    Object.entries(extra).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim()) {
        params.set(key, String(value).trim());
      }
    });
    const suffix = params.toString();
    return suffix ? `search.html?${suffix}` : "search.html";
  }

  function applyRoleAwareLinks(role) {
    const isAdmin = role === "ADMIN";
    document.querySelectorAll(".admin-only-link").forEach((link) => {
      link.classList.toggle("d-none", !isAdmin);
    });
  }

  async function resolveSessionProfile(access = null) {
    if (access?.profile) return access.profile;
    const current = client.getCurrentUser ? client.getCurrentUser() : null;
    if (current) return current;
    if (!hasAuthToken()) return null;
    return client.fetchProfile ? client.fetchProfile() : null;
  }

  function setThemeIcon(theme) {
    if (!themeIcon) return;

    if (themeIcon.tagName.toLowerCase() === "span") {
      themeIcon.textContent = theme === "dark" ? "sun" : "moon";
      return;
    }

    themeIcon.className = theme === "dark" ? "bi bi-sun-fill" : "bi bi-moon-fill";
  }

  const savedTheme = localStorage.getItem("theme") || "light";
  root.setAttribute("data-bs-theme", savedTheme);
  setThemeIcon(savedTheme);

  themeToggle?.addEventListener("click", () => {
    const current = root.getAttribute("data-bs-theme") || "light";
    const next = current === "dark" ? "light" : "dark";
    root.setAttribute("data-bs-theme", next);
    localStorage.setItem("theme", next);
    setThemeIcon(next);
  });

  function showAlert(id, msg, type) {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = `alert alert-${type}`;
    el.textContent = msg;
    el.classList.remove("d-none");
  }

  function setLoginPlaceholders() {
    const loginIdentity = document.getElementById("loginEmail");
    if (loginIdentity && authMode === "api") {
      loginIdentity.placeholder = "Username or email";
    }

    const adminIdentity = document.getElementById("adminEmail");
    if (adminIdentity && authMode === "api") {
      adminIdentity.placeholder = "Admin username or email";
    }
  }

  function currentPageName() {
    const parts = window.location.pathname.split("/").filter(Boolean);
    return parts.length ? parts[parts.length - 1] : "index.html";
  }

  async function applyRouteGuard() {
    const page = currentPageName();
    const rules = {
      "user-dashboard.html": {
        requireAuth: true,
        allowedRoles: ["STUDENT", "LIBRARIAN", "ADMIN"],
        redirectUnauthenticatedTo: "login.html",
        redirectForbiddenTo: "index.html",
      },
      "admin-dashboard.html": {
        requireAuth: true,
        allowedRoles: ["ADMIN"],
        redirectUnauthenticatedTo: "admin-login.html",
        redirectForbiddenTo: "index.html",
      },
      "settings.html": {
        requireAuth: true,
        allowedRoles: ["STUDENT", "LIBRARIAN", "ADMIN"],
        redirectUnauthenticatedTo: "login.html",
        redirectForbiddenTo: "index.html",
      },
      "admin-settings.html": {
        requireAuth: true,
        allowedRoles: ["ADMIN"],
        redirectUnauthenticatedTo: "admin-login.html",
        redirectForbiddenTo: "index.html",
      },
    };

    if (!rules[page]) return { ok: true };
    return client.ensureRouteAccess(rules[page]);
  }

  function bindLogoutButton(profile = null) {
    const logoutBtn = document.getElementById("logoutBtn");
    if (!logoutBtn) return;

    if (profile || (client.getCurrentUser && client.getCurrentUser())) {
      logoutBtn.classList.remove("d-none");
    }

    logoutBtn.addEventListener("click", () => {
      client.clearSession();
      const page = currentPageName();
      window.location.href = page.startsWith("admin-") ? "admin-login.html" : "login.html";
    });
  }

  async function handleSignup() {
    const form = document.getElementById("signupForm");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = (document.getElementById("signupName")?.value || "").trim();
      const email = (document.getElementById("signupEmail")?.value || "").trim().toLowerCase();
      const password = document.getElementById("signupPassword")?.value || "";
      const confirm = document.getElementById("signupConfirm")?.value || "";

      if (password.length < 6) {
        showAlert("signupAlert", "Password must be at least 6 characters.", "danger");
        return;
      }

      if (password !== confirm) {
        showAlert("signupAlert", "Passwords do not match.", "danger");
        return;
      }

      if (authMode !== "api") {
        showAlert("signupAlert", "API auth mode is required.", "warning");
        return;
      }

      const nameParts = name.split(" ").filter(Boolean);
      const firstName = nameParts.shift() || "";
      const lastName = nameParts.join(" ");

      const res = await client.apiFetch("/api/auth/register/", {
        method: "POST",
        body: JSON.stringify({
          username: email,
          email,
          password,
          first_name: firstName,
          last_name: lastName,
        }),
      });

      if (!res.ok) {
        showAlert("signupAlert", await client.getErrorMessage(res, "Signup failed."), "danger");
        return;
      }

      showAlert("signupAlert", "Account created. Redirecting to login...", "success");
      setTimeout(() => {
        window.location.href = "login.html";
      }, 900);
    });
  }

  function destinationByRole(role) {
    if (role === "LIBRARIAN") return "user-dashboard.html";
    if (role === "ADMIN") return "user-dashboard.html";
    return "user-dashboard.html";
  }

  async function fetchCatalogSearch(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim()) {
        query.set(key, String(value).trim());
      }
    });
    const path = `/api/v1/catalog/search/${query.toString() ? `?${query.toString()}` : ""}`;
    const res = await client.apiFetch(path, { method: "GET" });
    if (!res.ok) return [];
    const payload = await res.json().catch(() => ({}));
    return Array.isArray(payload.results) ? payload.results : [];
  }

  async function handleLogin() {
    const form = document.getElementById("loginForm");
    if (!form) return;

    setLoginPlaceholders();
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const identity = (document.getElementById("loginEmail")?.value || "").trim();
      const password = document.getElementById("loginPassword")?.value || "";

      if (!identity || !password) {
        showAlert("loginAlert", "Enter credentials.", "warning");
        return;
      }

      if (authMode !== "api") {
        showAlert("loginAlert", "API auth mode is required.", "warning");
        return;
      }

      const loginRes = await client.apiFetch("/api/auth/login/", {
        method: "POST",
        body: JSON.stringify({ username: identity, password }),
      });

      if (!loginRes.ok) {
        showAlert("loginAlert", await client.getErrorMessage(loginRes, "Invalid username or password."), "danger");
        return;
      }

      const tokens = await loginRes.json().catch(() => ({}));
      client.setTokens(tokens.access || "", tokens.refresh || "");

      const profile = await client.fetchProfile();
      if (!profile) {
        client.clearSession();
        showAlert("loginAlert", "Login succeeded but profile fetch failed.", "danger");
        return;
      }

      const role = client.resolveRole(profile);
      showAlert("loginAlert", `Welcome ${profile.username || "user"}. Redirecting...`, "success");
      setTimeout(() => {
        window.location.href = destinationByRole(role);
      }, 900);
    });
  }

  async function handleAdminLogin() {
    const form = document.getElementById("adminLoginForm");
    if (!form) return;

    setLoginPlaceholders();
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const identity = (document.getElementById("adminEmail")?.value || "").trim();
      const password = document.getElementById("adminPassword")?.value || "";

      if (!identity || !password) {
        showAlert("adminLoginAlert", "Enter admin credentials.", "warning");
        return;
      }

      const loginRes = await client.apiFetch("/api/auth/login/", {
        method: "POST",
        body: JSON.stringify({ username: identity, password }),
      });

      if (!loginRes.ok) {
        showAlert("adminLoginAlert", await client.getErrorMessage(loginRes, "Invalid admin credentials."), "danger");
        return;
      }

      const tokens = await loginRes.json().catch(() => ({}));
      client.setTokens(tokens.access || "", tokens.refresh || "");

      const profile = await client.fetchProfile();
      if (!profile) {
        client.clearSession();
        showAlert("adminLoginAlert", "Login succeeded but profile fetch failed.", "danger");
        return;
      }

      if (client.resolveRole(profile) !== "ADMIN") {
        client.clearSession();
        showAlert("adminLoginAlert", "Admin access denied.", "danger");
        return;
      }

      showAlert("adminLoginAlert", `Welcome ${profile.username || "admin"}. Redirecting...`, "success");
      setTimeout(() => {
        window.location.href = "admin-dashboard.html";
      }, 900);
    });
  }

  function renderBooks(container, books, emptyEl, maxItems = 6) {
    if (!container) return;
    container.innerHTML = "";

    if (!Array.isArray(books) || books.length === 0) {
      emptyEl?.classList.remove("d-none");
      return;
    }

    emptyEl?.classList.add("d-none");
    books.slice(0, maxItems).forEach((item) => {
      const book = item.book || item;
      const title = book.title || "Untitled";
      const author = book.author || "Unknown";
      const year = book.year ? ` (${book.year})` : "";
      const imageUrl = coverByIsbn(book.isbn) || seededPhoto(`grid-${title}`, 480, 640);
      const detailsHref = buildBookDetailsHref(book);
      const similarHref = buildSearchHref(title, { author: author !== "Unknown" ? author : "" });
      const card = document.createElement("div");
      card.className = "col-sm-6 col-lg-4 col-xxl-3";
      card.innerHTML = `
        <div class="soft-card bg-body p-3 h-100 media-result-card">
          <a class="book-result-thumb d-block mb-3" href="${detailsHref}" style="background-image:url('${imageUrl}')"></a>
          <div class="small text-body-secondary mb-2">Catalog</div>
          <a class="fw-semibold mb-1 d-inline-block text-decoration-none text-body" href="${detailsHref}">${escapeHtml(title)}${escapeHtml(year)}</a>
          <div class="text-body-secondary small mb-3">${escapeHtml(author)}</div>
          <div class="d-flex flex-wrap gap-2 book-result-actions">
            <a class="btn btn-sm btn-outline-primary" href="${detailsHref}">Details</a>
            <a class="btn btn-sm btn-outline-secondary" href="${similarHref}">Similar</a>
          </div>
        </div>
      `;
      container.appendChild(card);
    });
  }

  function renderMediaShelf(container, books, emptyEl, maxItems = 10) {
    if (!container) return;
    container.innerHTML = "";

    if (!Array.isArray(books) || books.length === 0) {
      emptyEl?.classList.remove("d-none");
      return;
    }

    emptyEl?.classList.add("d-none");
    books.slice(0, maxItems).forEach((item) => {
      const book = item.book || item;
      const title = book.title || "Untitled";
      const author = book.author || "Unknown";
      const year = book.year ? ` (${book.year})` : "";
      const imageUrl = coverByIsbn(book.isbn) || seededPhoto(`book-${title}`, 640, 940);
      const detailsHref = buildBookDetailsHref(book);
      const card = document.createElement("article");
      card.className = "media-shelf-card";
      card.innerHTML = `
        <a class="media-shelf-anchor text-decoration-none" href="${detailsHref}">
          <div class="media-shelf-poster" style="background-image:url('${imageUrl}')"></div>
          <div class="media-shelf-cover">
            <div class="media-shelf-tag">Book</div>
            <div class="media-shelf-title">${escapeHtml(title)}${escapeHtml(year)}</div>
            <div class="media-shelf-author">${escapeHtml(author)}</div>
            <div class="mt-2 d-flex gap-2">
              <span class="badge text-bg-light">Open</span>
              <span class="badge text-bg-secondary">More Like This</span>
            </div>
          </div>
        </a>
      `;
      container.appendChild(card);
    });
  }

  function renderCollectionGenreShelves() {
    const container = document.getElementById("collectionsGenreShelves");
    if (!container) return;
    container.innerHTML = "";

    BOOK_GENRE_SHELVES.forEach((shelf) => {
      const section = document.createElement("section");
      section.className = "genre-shelf-block";

      const title = document.createElement("h3");
      title.className = "h5 fw-semibold mb-2";
      title.textContent = shelf.title;
      section.appendChild(title);

      const row = document.createElement("div");
      row.className = "media-shelf-track";
      (shelf.books || []).forEach((book) => {
        const imageUrl = coverByIsbn(book.isbn) || seededPhoto(`genre-${book.title}`, 640, 940);
        const detailsHref = buildBookDetailsHref(book);
        const card = document.createElement("article");
        card.className = "media-shelf-card";
        card.innerHTML = `
          <a class="media-shelf-anchor text-decoration-none" href="${detailsHref}">
            <div class="media-shelf-poster" style="background-image:url('${imageUrl}')"></div>
            <div class="media-shelf-cover">
              <div class="media-shelf-tag">Featured</div>
              <div class="media-shelf-title">${escapeHtml(book.title || "Untitled")}</div>
              <div class="media-shelf-author">${escapeHtml(book.author || "Unknown")}</div>
              <div class="mt-2">
                <span class="badge text-bg-light">Search Shelf</span>
              </div>
            </div>
          </a>
        `;
        row.appendChild(card);
      });

      section.appendChild(row);
      container.appendChild(section);
    });
  }

  async function handleHomeData() {
    const searchForm = document.getElementById("homeSearchForm");
    const searchInput = document.getElementById("homeSearchInput");
    const searchResults = document.getElementById("homeSearchResults");
    const searchEmpty = document.getElementById("homeSearchEmpty");
    const newArrivalsList = document.getElementById("newArrivalsList");
    const newArrivalsEmpty = document.getElementById("newArrivalsEmpty");
    const trendingList = document.getElementById("trendingList");
    const trendingEmpty = document.getElementById("trendingEmpty");

    async function fetchFeed(path, target, emptyEl, maxItems = 6) {
      const res = await client.apiFetch(path, { method: "GET" });
      if (!res.ok) {
        emptyEl?.classList.remove("d-none");
        return;
      }
      const data = await res.json().catch(() => ({}));
      renderBooks(target, data.results || [], emptyEl, maxItems);
    }

    async function runSearch(query) {
      if (!searchResults) return;
      if (!query) {
        searchResults.innerHTML = "";
        searchEmpty?.classList.remove("d-none");
        return;
      }

      const res = await client.apiFetch(`/api/v1/catalog/search/?q=${encodeURIComponent(query)}`, { method: "GET" });
      if (!res.ok) {
        searchEmpty?.classList.remove("d-none");
        return;
      }

      const data = await res.json().catch(() => ({}));
      renderBooks(searchResults, data.results || [], searchEmpty, 6);
    }

    if (searchForm && searchInput && searchResults) {
      searchForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const q = searchInput.value.trim();
        runSearch(q);
        if (currentPageName() === "app-home.html" && q) {
          const helperBtn = document.getElementById("homeOpenSearchBtn");
          if (helperBtn) helperBtn.href = buildSearchHref(q);
        }
      });
    }

    if (newArrivalsList) {
      fetchFeed("/api/v1/catalog/feeds/new-arrivals/", newArrivalsList, newArrivalsEmpty, 6);
    }
    if (trendingList) {
      fetchFeed("/api/v1/catalog/feeds/trending/", trendingList, trendingEmpty, 6);
    }
  }

  async function handleCollectionsPage() {
    const form = document.getElementById("collectionsSearchForm");
    const results = document.getElementById("collectionsResults");
    const empty = document.getElementById("collectionsResultsEmpty");
    const arrivals = document.getElementById("collectionsNewArrivals");
    const arrivalsEmpty = document.getElementById("collectionsNewArrivalsEmpty");
    const trending = document.getElementById("collectionsTrendingShelf");
    const trendingEmpty = document.getElementById("collectionsTrendingEmpty");

    renderCollectionGenreShelves();

    async function runSearch() {
      if (!results) return;
      const q = document.getElementById("collectionsQuery")?.value.trim() || "";
      const author = document.getElementById("collectionsAuthor")?.value.trim() || "";
      const year = document.getElementById("collectionsYear")?.value.trim() || "";
      const subject = document.getElementById("collectionsSubject")?.value.trim() || "";
      const format = document.getElementById("collectionsFormat")?.value.trim() || "";
      const sort = document.getElementById("collectionsSort")?.value || "relevance";

      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (author) params.set("author", author);
      if (year) params.set("year", year);
      if (subject) params.set("subject", subject);
      if (format) params.set("format", format);
      if (sort) params.set("sort", sort);

      const res = await client.apiFetch(`/api/v1/catalog/search/?${params.toString()}`, { method: "GET" });
      if (!res.ok) {
        empty?.classList.remove("d-none");
        results.innerHTML = "";
        return;
      }

      const data = await res.json().catch(() => ({}));
      renderBooks(results, data.results || [], empty, 12);
    }

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        runSearch();
      });
    }

    const presetQuery = queryParam("q");
    if (presetQuery) {
      const queryField = document.getElementById("collectionsQuery");
      if (queryField) queryField.value = presetQuery;
      runSearch();
    }

    if (arrivals) {
      const res = await client.apiFetch("/api/v1/catalog/feeds/new-arrivals/", { method: "GET" });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        renderMediaShelf(arrivals, data.results || [], arrivalsEmpty, 12);
      } else {
        arrivalsEmpty?.classList.remove("d-none");
      }
    }

    if (trending) {
      const res = await client.apiFetch("/api/v1/catalog/feeds/trending/", { method: "GET" });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        renderMediaShelf(trending, data.results || [], trendingEmpty, 12);
      } else {
        trendingEmpty?.classList.remove("d-none");
      }
    }
  }

  async function handleEventsPage() {
    const eventsList = document.getElementById("eventsUpcomingList");
    const eventsEmpty = document.getElementById("eventsUpcomingEmpty");
    const leadStory = document.getElementById("eventsLeadStory");
    const newsGrid = document.getElementById("eventsNewsGrid");
    const newsEmpty = document.getElementById("eventsNewsEmpty");
    const photoStories = document.getElementById("eventsPhotoStories");
    const photoStoriesEmpty = document.getElementById("eventsPhotoStoriesEmpty");
    if (!eventsList && !newsGrid && !leadStory && !photoStories) return;

    const res = await client.apiFetch("/api/events-news/", { method: "GET" });
    if (!res.ok) {
      eventsEmpty?.classList.remove("d-none");
      newsEmpty?.classList.remove("d-none");
      photoStoriesEmpty?.classList.remove("d-none");
      return;
    }

    const payload = await res.json().catch(() => ({}));
    const events = Array.isArray(payload.upcomingEvents) ? payload.upcomingEvents : [];
    const news = Array.isArray(payload.news) ? payload.news : [];

    if (eventsList) {
      eventsList.innerHTML = "";
      if (events.length === 0) {
        eventsEmpty?.classList.remove("d-none");
      } else {
        eventsEmpty?.classList.add("d-none");
        events.forEach((event) => {
          const eventId = encodeURIComponent(event.id || "");
          const detailsHref = `event-details.html?id=${eventId}`;
          const item = document.createElement("a");
          item.className = "list-group-item list-group-item-action";
          item.href = detailsHref;
          item.innerHTML = `
            <div class="fw-semibold d-flex justify-content-between align-items-center">
              <span>${event.title || "Untitled Event"}</span>
              <span class="small">Details</span>
            </div>
            <div class="small text-body-secondary">
              ${event.date ? new Date(event.date).toLocaleDateString() : "TBA"}${event.location ? ` - ${event.location}` : ""}
            </div>
            <div class="small mt-1">${event.summary || ""}</div>
          `;
          eventsList.appendChild(item);
        });
      }
    }

    if (leadStory) {
      if (news.length === 0) {
        leadStory.classList.add("d-none");
      } else {
        const item = news[0];
        const imageUrl = seededPhoto(`news-lead-${item.id || item.title}`, 1280, 760);
        leadStory.classList.remove("d-none");
        leadStory.innerHTML = `
          <div class="news-lead-image" style="background-image:url('${imageUrl}')"></div>
          <div class="card-body">
            <div class="small text-uppercase text-body-secondary mb-1">Lead Story</div>
            <h2 class="h3 mb-2">${item.title || "Untitled News"}</h2>
            <p class="text-body-secondary mb-2">${item.publishedAt ? new Date(item.publishedAt).toLocaleDateString() : ""}</p>
            <p class="mb-0">${item.summary || ""}</p>
          </div>
        `;
      }
    }

    if (newsGrid) {
      newsGrid.innerHTML = "";
      const newsItems = leadStory ? news.slice(1) : news;
      if (newsItems.length === 0) {
        newsEmpty?.classList.remove("d-none");
      } else {
        newsEmpty?.classList.add("d-none");
        newsItems.forEach((item, index) => {
          const imageUrl = seededPhoto(`news-${item.id || item.title}`, 760, 460);
          const col = document.createElement("div");
          col.className = index === 0 ? "col-12" : "col-md-6";
          col.innerHTML = `
            <article class="card h-100">
              <div class="news-card-image" style="background-image:url('${imageUrl}')"></div>
              <div class="card-body">
                <h2 class="${index === 0 ? "h5" : "h6"}">${item.title || "Untitled News"}</h2>
                <p class="small text-body-secondary mb-2">${item.publishedAt ? new Date(item.publishedAt).toLocaleDateString() : ""}</p>
                <p class="mb-0">${item.summary || ""}</p>
              </div>
            </article>
          `;
          newsGrid.appendChild(col);
        });
      }
    }

    if (photoStories) {
      photoStories.innerHTML = "";
      const eventStories = events.slice(0, 6);
      if (eventStories.length === 0) {
        photoStoriesEmpty?.classList.remove("d-none");
      } else {
        photoStoriesEmpty?.classList.add("d-none");
        eventStories.forEach((event) => {
          const detailsHref = `event-details.html?id=${encodeURIComponent(event.id || "")}`;
          const imageUrl = seededPhoto(`event-${event.id || event.title}`, 900, 560);
          const col = document.createElement("div");
          col.className = "col-md-6 col-xxl-4";
          col.innerHTML = `
            <a class="card h-100 text-decoration-none event-photo-card" href="${detailsHref}">
              <div class="event-photo-image" style="background-image:url('${imageUrl}')"></div>
              <div class="card-body">
                <h3 class="h6 mb-1 text-body">${event.title || "Untitled Event"}</h3>
                <p class="small text-body-secondary mb-1">${event.date ? new Date(event.date).toLocaleDateString() : "TBA"}${event.location ? ` - ${event.location}` : ""}</p>
                <p class="small mb-0 text-body-secondary">${event.summary || ""}</p>
              </div>
            </a>
          `;
          photoStories.appendChild(col);
        });
      }
    }
  }

  function renderSearchPageResults(items) {
    const list = document.getElementById("searchResultsList");
    const empty = document.getElementById("searchResultsEmpty");
    const meta = document.getElementById("searchResultsMeta");
    if (!list) return;

    list.innerHTML = "";
    const books = Array.isArray(items) ? items : [];
    if (meta) meta.textContent = `${books.length} item${books.length === 1 ? "" : "s"}`;
    if (books.length === 0) {
      empty?.classList.remove("d-none");
      return;
    }
    empty?.classList.add("d-none");

    books.forEach((book) => {
      const detailsHref = buildBookDetailsHref(book);
      const subjects = Array.isArray(book.subjects) ? book.subjects.slice(0, 4).map((s) => s.name).join(", ") : "";
      const summary = String(book.summary || "No summary available.").trim();
      const thumb = coverByIsbn(book.isbn) || seededPhoto(`search-${book.id || book.title}`, 460, 300);
      const row = document.createElement("article");
      row.className = "search-result-row";
      row.innerHTML = `
        <a class="search-result-thumb" href="${detailsHref}" style="background-image:url('${thumb}')"></a>
        <div>
          <div class="small text-body-secondary mb-1">${escapeHtml(book.format || "Book")} ${book.year ? `- ${escapeHtml(book.year)}` : ""}</div>
          <a href="${detailsHref}" class="h5 text-decoration-none d-inline-block mb-1 text-body">${escapeHtml(book.title || "Untitled")}</a>
          <div class="small text-body-secondary mb-2">${escapeHtml(book.author || "Unknown")} ${subjects ? `- ${escapeHtml(subjects)}` : ""}</div>
          <p class="mb-2">${escapeHtml(summary.length > 220 ? `${summary.slice(0, 220)}...` : summary)}</p>
          <div class="d-flex flex-wrap gap-2">
            <a class="btn btn-sm btn-primary" href="${detailsHref}">Open Details</a>
            <a class="btn btn-sm btn-outline-secondary" href="${buildSearchHref(book.title || "", { author: book.author || "" })}">Find Similar</a>
          </div>
        </div>
      `;
      list.appendChild(row);
    });
  }

  async function handleSearchPage() {
    const form = document.getElementById("searchPageForm");
    if (!form) return;

    const qInput = document.getElementById("searchPageQuery");
    const authorInput = document.getElementById("searchPageAuthor");
    const yearInput = document.getElementById("searchPageYear");
    const subjectInput = document.getElementById("searchPageSubject");
    const sortInput = document.getElementById("searchPageSort");

    async function runSearch(override = {}) {
      const params = {
        q: override.q ?? qInput?.value ?? "",
        author: override.author ?? authorInput?.value ?? "",
        year: override.year ?? yearInput?.value ?? "",
        subject: override.subject ?? subjectInput?.value ?? "",
        sort: override.sort ?? sortInput?.value ?? "relevance",
      };

      const hasQuery = Boolean(params.q || params.author || params.year || params.subject);
      if (!hasQuery) {
        const [trending, arrivals] = await Promise.all([
          fetchCatalogSearch({ sort: "trending" }),
          fetchCatalogSearch({ sort: "newest" }),
        ]);
        const merged = [...trending, ...arrivals]
          .filter((item, idx, arr) => arr.findIndex((x) => String(x.id) === String(item.id)) === idx)
          .slice(0, 20);
        renderSearchPageResults(merged);
        return;
      }

      const books = await fetchCatalogSearch(params);
      renderSearchPageResults(books);
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      runSearch();
    });

    const initialQ = queryParam("q");
    const initialAuthor = queryParam("author");
    const initialYear = queryParam("year");
    const initialSubject = queryParam("subject");
    const initialSort = queryParam("sort");
    if (qInput && initialQ) qInput.value = initialQ;
    if (authorInput && initialAuthor) authorInput.value = initialAuthor;
    if (yearInput && initialYear) yearInput.value = initialYear;
    if (subjectInput && initialSubject) subjectInput.value = initialSubject;
    if (sortInput && initialSort) sortInput.value = initialSort;

    runSearch({
      q: initialQ,
      author: initialAuthor,
      year: initialYear,
      subject: initialSubject,
      sort: initialSort || undefined,
    });
  }

  async function fetchBookDetailById(bookId) {
    if (!bookId) return null;
    const primary = await client.apiFetch(`/api/v1/catalog/books/${encodeURIComponent(bookId)}/`, { method: "GET" });
    if (primary.ok) {
      return primary.json().catch(() => null);
    }

    const fallback = await client.apiFetch(`/api/books/${encodeURIComponent(bookId)}/`, { method: "GET" });
    if (fallback.ok) {
      const minimal = await fallback.json().catch(() => ({}));
      return {
        id: minimal.id,
        title: minimal.title,
        author: minimal.author,
        isbn: minimal.isbn || "",
        year: null,
        format: "Book",
        genre: "",
        summary: "Detailed metadata is unavailable for this item.",
        copies: [],
        similar_titles: [],
      };
    }
    return null;
  }

  async function handleBookDetailsPage() {
    const page = document.getElementById("bookDetailsPage");
    if (!page) return;

    const loading = document.getElementById("bookDetailsLoading");
    const content = document.getElementById("bookDetailsContent");
    const cover = document.getElementById("bookDetailsCover");
    const title = document.getElementById("bookDetailsTitle");
    const author = document.getElementById("bookDetailsAuthor");
    const isbn = document.getElementById("bookDetailsIsbn");
    const year = document.getElementById("bookDetailsYear");
    const format = document.getElementById("bookDetailsFormat");
    const genre = document.getElementById("bookDetailsGenre");
    const summary = document.getElementById("bookDetailsSummary");
    const copies = document.getElementById("bookDetailsCopies");
    const similar = document.getElementById("bookDetailsSimilar");
    const borrowBtn = document.getElementById("bookBorrowBtn");
    const holdBtn = document.getElementById("bookHoldBtn");

    try {
      let details = null;
      let bookId = queryParam("id");
      const initialTitle = queryParam("title");
      const initialIsbn = queryParam("isbn");

      if (!bookId && initialTitle) {
        const hits = await fetchCatalogSearch({ q: initialTitle });
        if (hits.length > 0) bookId = resolveBookRef(hits[0]);
      }

      details = await fetchBookDetailById(bookId);
      if (!details && initialIsbn) {
        const hits = await fetchCatalogSearch({ q: initialIsbn });
        if (hits.length > 0) {
          details = await fetchBookDetailById(resolveBookRef(hits[0]));
        }
      }

      if (!details) {
        showAlert("bookDetailsAlert", "Book details not found.", "warning");
        return;
      }

      const displayTitle = details.title || initialTitle || "Untitled";
      const displayAuthor = details.author || "Unknown";
      if (title) title.textContent = displayTitle;
      if (author) author.textContent = displayAuthor;
      if (isbn) isbn.textContent = details.isbn || initialIsbn || "-";
      if (year) year.textContent = details.year || "-";
      if (format) format.textContent = details.format || "Book";
      if (genre) genre.textContent = details.genre || "-";
      if (summary) summary.textContent = details.summary || "Summary not available.";

      if (cover) {
        const poster = coverByIsbn(details.isbn) || seededPhoto(`details-${details.id || displayTitle}`, 760, 1100);
        cover.style.backgroundImage = `url('${poster}')`;
      }

      if (copies) {
        const allCopies = Array.isArray(details.copies) ? details.copies : [];
        if (allCopies.length === 0) {
          copies.innerHTML = '<div class="text-body-secondary">No copy records available.</div>';
        } else {
          copies.innerHTML = "";
          allCopies.forEach((item) => {
            const row = document.createElement("div");
            row.className = "border rounded p-2";
            row.innerHTML = `
              <div class="fw-semibold">${escapeHtml(item.barcode || `Copy ${item.id || "-"}`)}</div>
              <div class="small text-body-secondary">Status: ${escapeHtml(item.status || "UNKNOWN")}</div>
            `;
            copies.appendChild(row);
          });
        }
      }

      if (similar) {
        const similarTitles = Array.isArray(details.similar_titles) ? details.similar_titles : [];
        if (similarTitles.length === 0) {
          similar.innerHTML = '<div class="text-body-secondary small">No similar titles returned by catalog.</div>';
        } else {
          similar.innerHTML = "";
          similarTitles.forEach((item) => {
            const node = document.createElement("a");
            node.className = "border rounded p-2 text-decoration-none text-body d-block";
            node.href = buildBookDetailsHref(item);
            node.innerHTML = `
              <div class="fw-semibold">${escapeHtml(item.title || "Untitled")}</div>
              <div class="small text-body-secondary">${escapeHtml(item.author || "Unknown")} ${item.year ? `- ${escapeHtml(item.year)}` : ""}</div>
            `;
            similar.appendChild(node);
          });
        }
      }

      const actionMessage = "Circulation actions are available from staff workflow. Use Admin Dashboard for live borrow and return operations.";
      borrowBtn?.addEventListener("click", () => showAlert("bookDetailsAlert", actionMessage, "info"));
      holdBtn?.addEventListener("click", () => showAlert("bookDetailsAlert", actionMessage, "info"));

      loading?.classList.add("d-none");
      content?.classList.remove("d-none");
    } catch {
      showAlert("bookDetailsAlert", "Unable to load details right now.", "danger");
    }
  }

  function appendAssistantMessage(kind, text, actionHref = "") {
    const log = document.getElementById("assistantChatLog");
    if (!log) return;
    const item = document.createElement("div");
    item.className = `assistant-bubble ${kind === "user" ? "user" : "bot"}`;
    item.innerHTML = `
      <div>${escapeHtml(text)}</div>
      ${actionHref ? `<a class="assistant-suggest mt-2" href="${actionHref}">Open suggested results</a>` : ""}
    `;
    log.appendChild(item);
    log.scrollTop = log.scrollHeight;
  }

  function assistantFallback(query) {
    const lower = query.toLowerCase();
    if (lower.includes("trending")) {
      return { reply: "You can see trending shelves now. Opening search with trending sort.", href: buildSearchHref("", { sort: "trending" }) };
    }
    if (lower.includes("new") || lower.includes("arrival")) {
      return { reply: "Showing latest catalog additions.", href: buildSearchHref("", { sort: "newest" }) };
    }
    const cleaned = query
      .replace(/(find|search|show|books|about|on|for)/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    const q = cleaned || query.trim();
    return { reply: `I prepared a search for "${q}".`, href: buildSearchHref(q) };
  }

  async function askAssistant(query, role) {
    const token = localStorage.getItem(config.storage?.accessToken || "accessToken") || "";
    const res = await client.apiFetch("/api/v1/ml/chat", {
      method: "POST",
      body: JSON.stringify({ text: query, user_role: role.toLowerCase(), auth_token: token }),
    });
    if (!res.ok) return assistantFallback(query);

    const payload = await res.json().catch(() => ({}));
    const reply = String(payload.reply || "I can help you search the catalog.").trim();
    const actionPath = String(payload?.data?.action?.path || "");
    const match = actionPath.match(/[?&]q=([^&]+)/i);
    const q = match ? decodeURIComponent(match[1]) : query;
    return { reply, href: buildSearchHref(q) };
  }

  async function handleAssistantPage(profile = null) {
    const page = document.getElementById("assistantPage");
    if (!page) return;
    const form = document.getElementById("assistantForm");
    const input = document.getElementById("assistantInput");
    const promptButtons = document.querySelectorAll(".js-assistant-prompt");
    if (!form || !input) return;

    const role = client.resolveRole(profile || client.getCurrentUser?.() || {});
    appendAssistantMessage("bot", "Ask for any topic and I will route you to a focused search page.");

    async function submitPrompt(raw) {
      const text = String(raw || "").trim();
      if (!text) return;
      appendAssistantMessage("user", text);
      input.value = "";
      const fallback = assistantFallback(text);
      try {
        const result = await askAssistant(text, role);
        appendAssistantMessage("bot", result.reply || fallback.reply, result.href || fallback.href);
      } catch {
        appendAssistantMessage("bot", fallback.reply, fallback.href);
      }
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      submitPrompt(input.value);
    });

    promptButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        submitPrompt(btn.textContent || "");
      });
    });
  }

  function loadPreferenceState(key) {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }

  async function handleSettingsPage(profile = null) {
    const page = document.getElementById("settingsPage");
    if (!page) return;
    const alertId = "settingsAlert";
    const user = profile || (await resolveSessionProfile()) || {};
    const role = client.resolveRole(user);

    const username = user.username || "user";
    const prefKey = `libmanage.preferences.${username}`;
    const prefs = loadPreferenceState(prefKey);

    const usernameEl = document.getElementById("settingsUsername");
    const nameEl = document.getElementById("settingsName");
    const emailEl = document.getElementById("settingsEmail");
    const roleEl = document.getElementById("settingsRole");
    const defaultSort = document.getElementById("prefDefaultSort");
    const themeField = document.getElementById("prefTheme");
    const compactMode = document.getElementById("prefCompactMode");
    const emailAlerts = document.getElementById("prefEmailAlerts");
    const form = document.getElementById("settingsPreferencesForm");

    if (usernameEl) usernameEl.textContent = user.username || "-";
    if (nameEl) nameEl.textContent = `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.username || "-";
    if (emailEl) emailEl.textContent = user.email || "-";
    if (roleEl) roleEl.textContent = role;

    if (defaultSort && prefs.defaultSort) defaultSort.value = prefs.defaultSort;
    if (themeField) themeField.value = prefs.theme || (root.getAttribute("data-bs-theme") || "light");
    if (compactMode) compactMode.checked = Boolean(prefs.compactMode);
    if (emailAlerts) emailAlerts.checked = prefs.emailAlerts !== false;

    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const next = {
        defaultSort: defaultSort?.value || "relevance",
        theme: themeField?.value || "light",
        compactMode: Boolean(compactMode?.checked),
        emailAlerts: Boolean(emailAlerts?.checked),
      };
      localStorage.setItem(prefKey, JSON.stringify(next));
      root.setAttribute("data-bs-theme", next.theme);
      localStorage.setItem("theme", next.theme);
      setThemeIcon(next.theme);
      showAlert(alertId, "Preferences saved.", "success");
    });
  }

  async function handleAdminSettingsPage() {
    const page = document.getElementById("adminSettingsPage");
    if (!page) return;
    const alertId = "adminSettingsAlert";
    const form = document.getElementById("adminSettingsForm");
    const policyForm = document.getElementById("adminPolicyForm");
    const libraryName = document.getElementById("adminLibraryName");
    const overdueLimit = document.getElementById("adminOverdueLimit");
    const borrowToggle = document.getElementById("adminPolicyBorrowBlock");
    const notifyToggle = document.getElementById("adminPolicyNotify");

    const policyKey = "libmanage.admin.policy";
    const policyState = loadPreferenceState(policyKey);
    if (borrowToggle) borrowToggle.checked = Boolean(policyState.strictBorrowBlock);
    if (notifyToggle) notifyToggle.checked = policyState.autoNotify !== false;

    const settingsRes = await client.apiFetch("/api/settings/", { method: "GET" });
    if (!settingsRes.ok) {
      showAlert(alertId, await client.getErrorMessage(settingsRes, "Unable to load system settings."), "danger");
    } else {
      const payload = await settingsRes.json().catch(() => ({}));
      if (libraryName) libraryName.value = payload.libraryName || "LibManage";
      if (overdueLimit) overdueLimit.value = payload.overdueDaysLimit || 14;
    }

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const res = await client.apiFetch("/api/settings/", {
        method: "PATCH",
        body: JSON.stringify({
          libraryName: libraryName?.value || "",
          overdueDaysLimit: Number(overdueLimit?.value || 14),
        }),
      });
      if (!res.ok) {
        showAlert(alertId, await client.getErrorMessage(res, "Unable to save system settings."), "danger");
        return;
      }
      showAlert(alertId, "System settings saved.", "success");
    });

    policyForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      localStorage.setItem(
        policyKey,
        JSON.stringify({
          strictBorrowBlock: Boolean(borrowToggle?.checked),
          autoNotify: Boolean(notifyToggle?.checked),
        }),
      );
      showAlert(alertId, "Policy toggles saved for demo mode.", "success");
    });
  }

  function renderAdminSummaryInUserDashboard(data, profile) {
    const roleEl = document.getElementById("profileRole");
    const nameEl = document.getElementById("profileName");
    const emailEl = document.getElementById("profileEmail");
    const usernameEl = document.getElementById("profileUsername");
    const statLoans = document.getElementById("statLoans");
    const statHolds = document.getElementById("statHolds");
    const statFines = document.getElementById("statFines");
    const loansBody = document.getElementById("loansBody");
    const holdsBody = document.getElementById("holdsBody");
    const finesBody = document.getElementById("finesBody");

    if (roleEl) roleEl.textContent = "ADMIN";
    if (nameEl) nameEl.textContent = `${profile.first_name || ""} ${profile.last_name || ""}`.trim() || profile.username || "-";
    if (emailEl) emailEl.textContent = profile.email || "-";
    if (usernameEl) usernameEl.textContent = profile.username || "-";
    if (statLoans) statLoans.textContent = String(data?.counts?.active_loans ?? 0);
    if (statHolds) statHolds.textContent = String(data?.counts?.holds ?? 0);
    if (statFines) statFines.textContent = String(data?.counts?.fines_unpaid ?? 0);
    if (loansBody) loansBody.innerHTML = '<tr><td colspan="3" class="text-body-secondary">Admin overview mode. Use Admin Dashboard for operations.</td></tr>';
    if (holdsBody) holdsBody.innerHTML = '<tr><td colspan="2" class="text-body-secondary">Holds are managed in Admin Dashboard.</td></tr>';
    if (finesBody) finesBody.innerHTML = '<tr><td colspan="3" class="text-body-secondary">Fines are managed in Admin Dashboard.</td></tr>';
  }

  function renderStudentDashboard(data, profile) {
    const profileName = document.getElementById("profileName");
    const profileEmail = document.getElementById("profileEmail");
    const profileUsername = document.getElementById("profileUsername");
    const profileRole = document.getElementById("profileRole");
    const statLoans = document.getElementById("statLoans");
    const statHolds = document.getElementById("statHolds");
    const statFines = document.getElementById("statFines");
    const loansBody = document.getElementById("loansBody");
    const holdsBody = document.getElementById("holdsBody");
    const finesBody = document.getElementById("finesBody");

    if (profileName) profileName.textContent = `${profile.first_name || ""} ${profile.last_name || ""}`.trim() || profile.username || "-";
    if (profileEmail) profileEmail.textContent = profile.email || "-";
    if (profileUsername) profileUsername.textContent = profile.username || "-";
    if (profileRole) profileRole.textContent = client.resolveRole(profile);

    const loans = data.loans || [];
    const holds = data.holds || [];
    const fines = data.fines?.items || [];

    if (statLoans) statLoans.textContent = String(loans.length);
    if (statHolds) statHolds.textContent = String(holds.length);
    if (statFines) statFines.textContent = `${Number(data.fines?.total || 0).toFixed(2)} AED`;

    if (loansBody) {
      loansBody.innerHTML = "";
      if (loans.length === 0) {
        loansBody.innerHTML = `<tr><td colspan="3" class="text-body-secondary">No active loans.</td></tr>`;
      } else {
        loans.forEach((loan) => {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${loan.title || "-"}</td>
            <td>${loan.due_date ? new Date(loan.due_date).toLocaleDateString() : "-"}</td>
            <td>${loan.status || "-"}</td>
          `;
          loansBody.appendChild(tr);
        });
      }
    }

    if (holdsBody) {
      holdsBody.innerHTML = "";
      if (holds.length === 0) {
        holdsBody.innerHTML = `<tr><td colspan="2" class="text-body-secondary">No holds.</td></tr>`;
      } else {
        holds.forEach((hold) => {
          const tr = document.createElement("tr");
          tr.innerHTML = `<td>${hold.title || "-"}</td><td>${hold.status || "-"}</td>`;
          holdsBody.appendChild(tr);
        });
      }
    }

    if (finesBody) {
      finesBody.innerHTML = "";
      if (fines.length === 0) {
        finesBody.innerHTML = `<tr><td colspan="3" class="text-body-secondary">No unpaid fines.</td></tr>`;
      } else {
        fines.forEach((fine) => {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${fine.reason || "-"}</td>
            <td>${Number(fine.amount || 0).toFixed(2)} AED</td>
            <td>${fine.paid ? "Paid" : "Unpaid"}</td>
          `;
          finesBody.appendChild(tr);
        });
      }
    }
  }

  function renderLibrarianDashboard(data, profile) {
    const profileName = document.getElementById("profileName");
    const profileEmail = document.getElementById("profileEmail");
    const profileUsername = document.getElementById("profileUsername");
    const profileRole = document.getElementById("profileRole");
    const statLoans = document.getElementById("statLoans");
    const statHolds = document.getElementById("statHolds");
    const statFines = document.getElementById("statFines");
    const librarianPanel = document.getElementById("librarianPanel");

    if (profileName) profileName.textContent = `${profile.first_name || ""} ${profile.last_name || ""}`.trim() || profile.username || "-";
    if (profileEmail) profileEmail.textContent = profile.email || "-";
    if (profileUsername) profileUsername.textContent = profile.username || "-";
    if (profileRole) profileRole.textContent = "LIBRARIAN";

    if (statLoans) statLoans.textContent = String(data.counts?.due_today ?? 0);
    if (statHolds) statHolds.textContent = String(data.counts?.holds_ready ?? 0);
    if (statFines) statFines.textContent = String(data.counts?.overdues ?? 0);

    if (librarianPanel) {
      librarianPanel.classList.remove("d-none");
      librarianPanel.innerHTML = `
        <div class="card shadow-sm mt-3">
          <div class="card-header bg-body fw-semibold">Librarian Metrics</div>
          <div class="card-body">
            <div class="row g-3">
              <div class="col-md-6"><div class="border rounded p-3"><div class="text-body-secondary small">Due Today</div><div class="fs-4 fw-semibold">${data.counts?.due_today ?? 0}</div></div></div>
              <div class="col-md-6"><div class="border rounded p-3"><div class="text-body-secondary small">Overdues</div><div class="fs-4 fw-semibold">${data.counts?.overdues ?? 0}</div></div></div>
              <div class="col-md-6"><div class="border rounded p-3"><div class="text-body-secondary small">Holds Ready</div><div class="fs-4 fw-semibold">${data.counts?.holds_ready ?? 0}</div></div></div>
              <div class="col-md-6"><div class="border rounded p-3"><div class="text-body-secondary small">On Shelf</div><div class="fs-4 fw-semibold">${data.counts?.on_shelf ?? 0}</div></div></div>
            </div>
          </div>
        </div>
      `;
    }
  }

  async function handleUserDashboard() {
    const container = document.getElementById("userDashboardPage");
    if (!container) return;

    const profile = await client.fetchProfile();
    if (!profile) {
      client.clearSession();
      window.location.href = "login.html";
      return;
    }

    const role = client.resolveRole(profile);
    if (role === "ADMIN") {
      const res = await client.apiFetch("/api/v1/dashboard/admin/", { method: "GET" });
      if (!res.ok) {
        showAlert("userDashAlert", await client.getErrorMessage(res, "Unable to load admin summary."), "danger");
        return;
      }
      const data = await res.json().catch(() => ({}));
      renderAdminSummaryInUserDashboard(data, profile);
      return;
    }

    if (role === "LIBRARIAN") {
      const res = await client.apiFetch("/api/v1/dashboard/librarian/", { method: "GET" });
      if (!res.ok) {
        showAlert("userDashAlert", await client.getErrorMessage(res, "Unable to load librarian dashboard."), "danger");
        return;
      }
      const data = await res.json().catch(() => ({}));
      renderLibrarianDashboard(data, profile);
      return;
    }

    const res = await client.apiFetch("/api/v1/dashboard/student/", { method: "GET" });
    if (!res.ok) {
      showAlert("userDashAlert", await client.getErrorMessage(res, "Unable to load student dashboard."), "danger");
      return;
    }

    const data = await res.json().catch(() => ({}));
    renderStudentDashboard(data, profile);
  }

  (async function init() {
    const access = await applyRouteGuard();
    if (!access.ok) return;

    const profile = await resolveSessionProfile(access);
    const role = client.resolveRole(profile || {});
    applyRoleAwareLinks(role);
    bindLogoutButton(profile);
    await handleSignup();
    await handleLogin();
    await handleAdminLogin();
    await handleHomeData();
    await handleCollectionsPage();
    await handleEventsPage();
    await handleSearchPage();
    await handleBookDetailsPage();
    await handleAssistantPage(profile);
    await handleSettingsPage(profile);
    await handleAdminSettingsPage();
    await handleUserDashboard();
  })();
});
