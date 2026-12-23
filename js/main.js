/* ==========================================================================
   Veloria Apparel Co., Limited — Global site script (SPEC [reuse-B]).
   The ONLY JavaScript file for the whole site. Every page loads it with:
   <script src="js/main.js" defer></script>
   Responsibilities:
     A) Shared header injection   [reuse-C]
     B) Shared footer injection   [reuse-D]
     C) SEO config + JSON-LD     [reuse-F]
     D) IntersectionObserver      [reuse-G]
     E) SVG sprite loading       [reuse-E]
     F) Nav toggle / anchors / back-to-top / news filter / form validation
     G) Active nav state by location.pathname
     H) No app-ads.txt logic in this file.
   ========================================================================== */
(function () {
  "use strict";

  /* ---------------------------------------------------------------------
     0. COMPANY FACTS (single source of truth)
     --------------------------------------------------------------------- */
  var COMPANY = {
    name: "Veloria Apparel Co., Limited",
    address: "ROOM 18 2/F, TUSPARK, 118 WAI YIP STREET, KWUN TONG, HONG KONG",
    website: "weiluoyafs.com",
    url: "https://weiluoyafs.com",
    emailSupport: "support@weiluoyafs.com",
    emailAccount: "baojiahao@weiluoyafs.com",
    phone: "+852 0000 0000",
    scope:
      "Wholesale, retail and import & export of garments, shoes, hats, leather goods, textiles and general merchandise; garment design and product development; brand operation planning; marketing consultation; supply chain management.",
    appStoreUrl: "https://apps.apple.com/us/search?term=Veloria",
    playUrl: "https://play.google.com/store/search?q=Veloria&c=apps"
  };

  var NAV_ITEMS = [
    { label: "Home", href: "./", key: "home" },
    { label: "Services", href: "services.html", key: "services" },
    { label: "Culture", href: "culture.html", key: "culture" },
    { label: "News", href: "news.html", key: "news" },
    { label: "Contact", href: "contact.html", key: "contact" }
  ];

  var reduceMotion = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

  /* ---------------------------------------------------------------------
     1. UTILITIES
     --------------------------------------------------------------------- */
  function el(tag, attrs, html) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === "class") {
          node.className = attrs[key];
        } else if (key === "text") {
          node.textContent = attrs[key];
        } else {
          node.setAttribute(key, attrs[key]);
        }
      });
    }
    if (html != null) {
      node.innerHTML = html;
    }
    return node;
  }

  function icon(name, className) {
    return (
      '<svg class="' +
      (className || "icon") +
      '" aria-hidden="true" focusable="false"><use href="#' +
      name +
      '"></use></svg>'
    );
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* Resolve the current page from its LAST path segment, so the same build
     works at the domain root ("/services.html") and under a sub-path
     ("/repo/services.html", e.g. GitHub Pages project sites). */
  function currentPageKey() {
    var path = window.location.pathname.replace(/\\/g, "/");
    var file = path.substring(path.lastIndexOf("/") + 1);
    if (!file || file === "index.html") {
      return "/";
    }
    return "/" + file;
  }

  /* ---------------------------------------------------------------------
     2. HEADER INJECTION  [reuse-C]
     --------------------------------------------------------------------- */
  function buildHeader() {
    var header = document.getElementById("site-header");
    if (!header) {
      return null;
    }

    var links = NAV_ITEMS.map(function (item) {
      return (
        '<li><a class="nav__link" href="' +
        item.href +
        '" data-nav-key="' +
        item.key +
        '">' +
        esc(item.label) +
        "</a></li>"
      );
    }).join("");

    header.className = "site-header";
    header.innerHTML =
      '<div class="site-header__inner">' +
      '<a class="brand" href="./" aria-label="' +
      esc(COMPANY.name) +
      ' — home">' +
      '<span class="brand__mark">' +
      icon("icon-logo") +
      "</span>" +
      '<span class="brand__text"><span class="brand__name">Veloria</span>' +
      '<span class="brand__tag">Apparel &amp; Trade</span></span>' +
      "</a>" +
      '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Open navigation">' +
      '<span class="nav-toggle__bar"></span>' +
      '<span class="nav-toggle__bar"></span>' +
      '<span class="nav-toggle__bar"></span>' +
      "</button>" +
      '<nav class="nav" id="site-nav" aria-label="Primary"><ul class="nav__list">' +
      links +
      "</ul>" +
      '<a class="header-cta" href="contact.html">' +
      icon("icon-mail") +
      "<span>Talk to us</span></a>" +
      "</nav>" +
      "</div>";

    return header;
  }

  /* ---------------------------------------------------------------------
     3. FOOTER INJECTION  [reuse-D]
     --------------------------------------------------------------------- */
  function buildFooter() {
    var footer = document.getElementById("site-footer");
    if (!footer) {
      return null;
    }

    var year = new Date().getFullYear();

    footer.className = "site-footer";
    footer.innerHTML =
      '<div class="container container--wide">' +
      '<div class="footer__grid">' +
      '<div class="footer__brand">' +
      '<a class="brand" href="./" aria-label="' +
      esc(COMPANY.name) +
      ' — home">' +
      '<span class="brand__mark">' +
      icon("icon-logo") +
      "</span>" +
      '<span class="brand__text"><span class="brand__name">Veloria</span>' +
      '<span class="brand__tag">Apparel &amp; Trade</span></span>' +
      "</a>" +
      "<p>" +
      esc(COMPANY.scope) +
      "</p>" +
      '<p style="margin-top:1rem"><span class="badge badge--outline">Hong Kong SAR</span></p>' +
      "</div>" +
      '<div class="footer__col">' +
      '<h2 class="footer__col-title">Company</h2>' +
      '<ul class="footer__list">' +
      "<li>" +
      esc(COMPANY.name) +
      "</li>" +
      "<li>" +
      esc(COMPANY.address) +
      "</li>" +
      '<li><a href="https://' +
      esc(COMPANY.website) +
      '" target="_blank" rel="noopener">' +
      esc(COMPANY.website) +
      "</a></li>" +
      "</ul>" +
      "</div>" +
      '<div class="footer__col">' +
      '<h2 class="footer__col-title">Get in touch</h2>' +
      '<div class="footer__contact-item">' +
      icon("icon-mail") +
      '<a href="mailto:' +
      esc(COMPANY.emailSupport) +
      '">' +
      esc(COMPANY.emailSupport) +
      "</a></div>" +
      '<div class="footer__contact-item">' +
      icon("icon-users") +
      '<a href="mailto:' +
      esc(COMPANY.emailAccount) +
      '">' +
      esc(COMPANY.emailAccount) +
      "</a></div>" +
      '<div class="footer__contact-item">' +
      icon("icon-map-pin") +
      "<span>Kwun Tong, Hong Kong</span></div>" +
      '<div class="footer__contact-item">' +
      icon("icon-mobile-app") +
      '<a href="' +
      esc(COMPANY.appStoreUrl) +
      '" target="_blank" rel="noopener">App Store</a>' +
      '<a href="' +
      esc(COMPANY.playUrl) +
      '" target="_blank" rel="noopener">Google Play</a></div>' +
      "</div>" +
      '<div class="footer__col">' +
      '<h2 class="footer__col-title">Explore</h2>' +
      '<ul class="footer__list">' +
      '<li><a href="services.html">Services</a></li>' +
      '<li><a href="services.html#app">Mobile Management App</a></li>' +
      '<li><a href="culture.html">Culture</a></li>' +
      '<li><a href="news.html">News</a></li>' +
      '<li><a href="contact.html">Contact</a></li>' +
      "</ul>" +
      "</div>" +
      "</div>" +
      '<div class="footer__legal">' +
      '<p class="footer__copy">&copy; ' +
      year +
      " " +
      esc(COMPANY.name) +
      ". All rights reserved.</p>" +
      '<ul class="footer__legal-links">' +
      '<li><a href="privacy.html">Privacy Policy</a></li>' +
      '<li><a href="terms.html">Terms of Service</a></li>' +
      '<li><a href="contact.html">Contact</a></li>' +
      "</ul>" +
      "</div>" +
      "</div>" +
      '<span class="footer__mascot mascot mascot--xl" data-mascot="rocket-cat" aria-hidden="true"></span>' +
      "</footer>";

    return footer;
  }

  /* ---------------------------------------------------------------------
     4. SEO CONFIG + JSON-LD  [reuse-F]
     --------------------------------------------------------------------- */
  var SEO = {
    "/": {
      title: "Veloria Apparel Co., Limited | Garment Wholesale, Retail, Import & Export",
      description:
        "Veloria Apparel Co., Limited is a Hong Kong trading house for wholesale, retail and import & export of garments, shoes, hats, leather goods, textiles and general merchandise, powered by a mobile management app.",
      canonical: "https://weiluoyafs.com/",
      og: "https://weiluoyafs.com/images/hero.png",
      twitter: "summary_large_image"
    },
    "/index.html": {
      title: "Veloria Apparel Co., Limited | Garment Wholesale, Retail, Import & Export",
      description:
        "Veloria Apparel Co., Limited is a Hong Kong trading house for wholesale, retail and import & export of garments, shoes, hats, leather goods, textiles and general merchandise, powered by a mobile management app.",
      canonical: "https://weiluoyafs.com/",
      og: "https://weiluoyafs.com/images/hero.png",
      twitter: "summary_large_image"
    },
    "/services.html": {
      title: "Services | Veloria Apparel Co., Limited",
      description:
        "Wholesale, retail, import & export, garment design and product development, brand operation planning, marketing consultation and supply chain management — plus the Veloria mobile management app.",
      canonical: "https://weiluoyafs.com/services.html",
      og: "https://weiluoyafs.com/images/app-1.png",
      twitter: "summary_large_image"
    },
    "/culture.html": {
      title: "Culture | Veloria Apparel Co., Limited",
      description:
        "The mission, vision, values and milestone timeline behind Veloria Apparel Co., Limited — a Hong Kong team built on craftsmanship, transparency and long-term supply chain partnerships.",
      canonical: "https://weiluoyafs.com/culture.html",
      og: "https://weiluoyafs.com/images/news-5.png",
      twitter: "summary_large_image"
    },
    "/news.html": {
      title: "News | Veloria Apparel Co., Limited",
      description:
        "Company announcements, market notes and product development updates from Veloria Apparel Co., Limited on garment trade, supply chain and brand operations.",
      canonical: "https://weiluoyafs.com/news.html",
      og: "https://weiluoyafs.com/images/news-1.png",
      twitter: "summary_large_image"
    },
    "/contact.html": {
      title: "Contact | Veloria Apparel Co., Limited",
      description:
        "Reach Veloria Apparel Co., Limited in Kwun Tong, Hong Kong for wholesale enquiries, import & export questions, brand operation planning and supply chain consulting.",
      canonical: "https://weiluoyafs.com/contact.html",
      og: "https://weiluoyafs.com/images/map.png",
      twitter: "summary_large_image"
    },
    "/privacy.html": {
      title: "Privacy Policy | Veloria Apparel Co., Limited",
      description:
        "How Veloria Apparel Co., Limited collects, uses, shares and protects personal data across weiluoyafs.com and our mobile management apps on the Apple App Store and Google Play.",
      canonical: "https://weiluoyafs.com/privacy.html",
      og: "https://weiluoyafs.com/images/map.png",
      twitter: "summary_large_image"
    },
    "/terms.html": {
      title: "Terms of Service | Veloria Apparel Co., Limited",
      description:
        "The terms governing use of the weiluoyafs.com website and the Veloria mobile management apps distributed on the Apple App Store and Google Play.",
      canonical: "https://weiluoyafs.com/terms.html",
      og: "https://weiluoyafs.com/images/map.png",
      twitter: "summary_large_image"
    }
  };

  function setMeta(selector, attr, value) {
    var node = document.head.querySelector(selector);
    if (!node) {
      node = el("meta");
      node.setAttribute(attr, value);
      document.head.appendChild(node);
      return node;
    }
    node.setAttribute("content", value);
    return node;
  }

  function applySeo() {
    var cfg = SEO[currentPageKey()] || SEO["/"];

    document.title = cfg.title;

    setMeta('meta[name="description"]', "name", cfg.description);
    setMeta('meta[property="og:title"]', "property", cfg.title);
    setMeta('meta[property="og:description"]', "property", cfg.description);
    setMeta('meta[property="og:url"]', "property", cfg.canonical);
    setMeta('meta[property="og:image"]', "property", cfg.og);
    setMeta('meta[name="twitter:card"]', "name", cfg.twitter);
    setMeta('meta[name="twitter:title"]', "name", cfg.title);
    setMeta('meta[name="twitter:description"]', "name", cfg.description);

    var canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = el("link", { rel: "canonical" });
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", cfg.canonical);

    var ogSite = document.head.querySelector('meta[property="og:site_name"]');
    if (!ogSite) {
      setMeta('meta[property="og:site_name"]', "property", COMPANY.name);
    }

    /* JSON-LD Organization */
    var existing = document.querySelector('script[type="application/ld+json"]');
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }

    var ld = {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: COMPANY.name,
      legalName: COMPANY.name,
      url: COMPANY.url + "/",
      logo: COMPANY.url + "/images/sprite.svg",
      description: COMPANY.scope,
      address: {
        "@type": "PostalAddress",
        streetAddress: "ROOM 18 2/F, TUSPARK, 118 WAI YIP STREET",
        addressLocality: "KWUN TONG",
        addressRegion: "HONG KONG",
        addressCountry: "HK"
      },
      email: COMPANY.emailSupport,
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "business support",
          email: COMPANY.emailSupport,
          areaServed: "Worldwide",
          availableLanguage: ["en", "zh"]
        },
        {
          "@type": "ContactPoint",
          contactType: "key accounts",
          email: COMPANY.emailAccount,
          areaServed: "Worldwide",
          availableLanguage: ["en", "zh"]
        }
      ],
      sameAs: [COMPANY.url + "/"]
    };

    var script = el("script", { type: "application/ld+json" });
    script.textContent = JSON.stringify(ld);
    document.head.appendChild(script);
  }

  /* ---------------------------------------------------------------------
     5. SPRITE LOADING + MASCOTS  [reuse-E]
     --------------------------------------------------------------------- */
  function loadSprite() {
    if (!("fetch" in window)) {
      return Promise.resolve();
    }
    return fetch("images/sprite.svg", { credentials: "same-origin" })
      .then(function (response) {
        if (!response.ok) {
          throw new Error("sprite http " + response.status);
        }
        return response.text();
      })
      .then(function (markup) {
        var holder = el("div", { class: "svg-sprite" });
        holder.setAttribute("aria-hidden", "true");
        holder.innerHTML = markup;
        document.body.insertBefore(holder, document.body.firstChild);
        replaceMascots();
      })
      .catch(function () {
        document.body.classList.add("no-sprite");
        var mascots = document.querySelectorAll("[data-mascot]");
        for (var i = 0; i < mascots.length; i += 1) {
          mascots[i].style.display = "none";
        }
      });
  }

  function replaceMascots() {
    var nodes = document.querySelectorAll("[data-mascot]");
    for (var i = 0; i < nodes.length; i += 1) {
      var node = nodes[i];
      var id = node.getAttribute("data-mascot");
      if (!id) {
        continue;
      }
      var classes = node.getAttribute("class") || "mascot";
      var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", classes);
      svg.setAttribute("viewBox", "0 0 64 64");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      var use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", "#" + id);
      svg.appendChild(use);
      node.parentNode.replaceChild(svg, node);
    }
  }

  /* ---------------------------------------------------------------------
     6. REVEAL OBSERVER  [reuse-G]
     --------------------------------------------------------------------- */
  function initReveal() {
    var targets = document.querySelectorAll(
      ".reveal, .fade-up, .fade-in, .slide-left, .slide-right, .zoom-in"
    );
    if (!targets.length) {
      return;
    }

    if (!("IntersectionObserver" in window) || reduceMotion) {
      for (var i = 0; i < targets.length; i += 1) {
        targets[i].classList.add("in");
      }
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );

    for (var j = 0; j < targets.length; j += 1) {
      observer.observe(targets[j]);
    }
  }

  /* ---------------------------------------------------------------------
     7. HEADER BEHAVIOUR + NAVIGATION
     --------------------------------------------------------------------- */
  function initHeader(header) {
    var toggle = header.querySelector(".nav-toggle");
    var nav = header.querySelector(".nav");

    function setOpen(open) {
      header.classList.toggle("is-open", open);
      document.body.classList.toggle("is-locked", open);
      if (toggle) {
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      }
    }

    if (toggle) {
      toggle.addEventListener("click", function () {
        setOpen(!header.classList.contains("is-open"));
      });
    }

    if (nav) {
      nav.addEventListener("click", function (event) {
        if (event.target.closest("a")) {
          setOpen(false);
        }
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && header.classList.contains("is-open")) {
        setOpen(false);
      }
    });

    var lastStuck = null;
    function onScroll() {
      var stuck = window.scrollY > 24;
      if (stuck !== lastStuck) {
        lastStuck = stuck;
        header.classList.toggle("is-stuck", stuck);
      }
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  function setActiveNav() {
    var key = currentPageKey();
    var current = key === "/" ? "home" : key.replace(/^\//, "").replace(/\.html$/, "");

    var links = document.querySelectorAll(".nav__link[data-nav-key]");
    for (var i = 0; i < links.length; i += 1) {
      var key = links[i].getAttribute("data-nav-key");
      var isActive = key === current;
      links[i].classList.toggle("is-active", isActive);
      if (isActive) {
        links[i].setAttribute("aria-current", "page");
      } else {
        links[i].removeAttribute("aria-current");
      }
    }
  }

  function initSmoothAnchors() {
    document.addEventListener("click", function (event) {
      var link = event.target.closest('a[href^="#"]');
      if (!link) {
        return;
      }
      var id = link.getAttribute("href");
      if (!id || id === "#") {
        return;
      }
      var target = document.querySelector(id);
      if (!target) {
        return;
      }
      event.preventDefault();
      target.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start"
      });
      if (history.replaceState) {
        history.replaceState(null, "", id);
      }
    });
  }

  /* ---------------------------------------------------------------------
     8. BACK TO TOP
     --------------------------------------------------------------------- */
  function initBackToTop() {
    var button = el("button", {
      class: "back-to-top",
      type: "button",
      "aria-label": "Back to top"
    });
    button.innerHTML = icon("icon-arrow-up");
    document.body.appendChild(button);

    button.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });

    function onScroll() {
      button.classList.toggle("is-visible", window.scrollY > 520);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------------------------------------------------------------------
     9. NEWS FILTER + PAGINATION
     --------------------------------------------------------------------- */
  function initNews() {
    var grid = document.querySelector("[data-news-grid]");
    var buttons = document.querySelectorAll("[data-filter]");
    var pagination = document.querySelector("[data-pagination]");
    if (!grid || !buttons.length) {
      return;
    }

    var cards = Array.prototype.slice.call(grid.querySelectorAll(".news-card"));
    var pageSize = parseInt(grid.getAttribute("data-page-size") || "4", 10);
    var activeFilter = "all";
    var activePage = 1;

    function visibleCards() {
      return cards.filter(function (card) {
        var cat = card.getAttribute("data-category") || "";
        if (activeFilter === "all") {
          return true;
        }
        return cat.split(",").indexOf(activeFilter) !== -1;
      });
    }

    function renderPagination(total, pages) {
      if (!pagination) {
        return;
      }
      pagination.innerHTML = "";
      if (pages <= 1) {
        return;
      }

      var prev = el("button", {
        class: "pagination__btn",
        type: "button",
        "aria-label": "Previous page"
      });
      prev.innerHTML = icon("icon-arrow-right");
      prev.style.transform = "rotate(180deg)";
      prev.addEventListener("click", function () {
        if (activePage > 1) {
          activePage -= 1;
          render();
        }
      });
      pagination.appendChild(prev);

      for (var i = 1; i <= pages; i += 1) {
        (function (page) {
          var btn = el("button", {
            class: "pagination__btn" + (page === activePage ? " is-current" : ""),
            type: "button"
          });
          btn.textContent = String(page);
          btn.setAttribute("aria-label", "Page " + page);
          btn.addEventListener("click", function () {
            activePage = page;
            render();
          });
          pagination.appendChild(btn);
        })(i);
      }

      var next = el("button", {
        class: "pagination__btn",
        type: "button",
        "aria-label": "Next page"
      });
      next.innerHTML = icon("icon-arrow-right");
      next.addEventListener("click", function () {
        if (activePage < pages) {
          activePage += 1;
          render();
        }
      });
      pagination.appendChild(next);
      pagination.setAttribute("data-total", String(total));
    }

    function render() {
      var list = visibleCards();
      var pages = Math.max(1, Math.ceil(list.length / pageSize));
      if (activePage > pages) {
        activePage = pages;
      }
      cards.forEach(function (card) {
        var cat = card.getAttribute("data-category") || "";
        var matches = activeFilter === "all" || cat.split(",").indexOf(activeFilter) !== -1;
        var position = list.indexOf(card);
        var onPage = matches && position !== -1 && Math.floor(position / pageSize) + 1 === activePage;
        card.classList.toggle("is-hidden", !onPage);
      });
      renderPagination(list.length, pages);
    }

    for (var i = 0; i < buttons.length; i += 1) {
      (function (button) {
        button.addEventListener("click", function () {
          activeFilter = button.getAttribute("data-filter") || "all";
          activePage = 1;
          for (var j = 0; j < buttons.length; j += 1) {
            buttons[j].classList.toggle("is-active", buttons[j] === button);
            buttons[j].setAttribute("aria-pressed", buttons[j] === button ? "true" : "false");
          }
          render();
        });
      })(buttons[i]);
    }

    render();
  }

  /* ---------------------------------------------------------------------
     10. CONTACT FORM VALIDATION
     --------------------------------------------------------------------- */
  function initForm() {
    var form = document.querySelector("[data-contact-form]");
    if (!form) {
      return;
    }

    var status = form.querySelector("[data-form-status]");

    function setError(field, message) {
      var wrap = field.closest(".field") || field.closest(".checkbox");
      if (!wrap) {
        return;
      }
      wrap.classList.toggle("has-error", Boolean(message));
      var slot = wrap.querySelector(".field__error");
      if (slot) {
        slot.textContent = message || "";
      }
    }

    function validateField(field) {
      var value = (field.value || "").trim();
      var name = field.getAttribute("name") || "";

      if (field.type === "checkbox") {
        if (field.required && !field.checked) {
          setError(field, "Please accept the privacy policy and terms of service.");
          return false;
        }
        setError(field, "");
        return true;
      }

      if (field.required && !value) {
        setError(field, "This field is required.");
        return false;
      }

      if (name === "email" && value) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
          setError(field, "Enter a valid email address.");
          return false;
        }
      }

      if (name === "message" && value && value.length < 10) {
        setError(field, "Please add a little more detail (10 characters or more).");
        return false;
      }

      setError(field, "");
      return true;
    }

    var fields = form.querySelectorAll("input, textarea");
    for (var i = 0; i < fields.length; i += 1) {
      (function (field) {
        field.addEventListener("blur", function () {
          validateField(field);
        });
        field.addEventListener("input", function () {
          var wrap = field.closest(".field") || field.closest(".checkbox");
          if (wrap && wrap.classList.contains("has-error")) {
            validateField(field);
          }
        });
      })(fields[i]);
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var ok = true;
      var firstInvalid = null;
      for (var j = 0; j < fields.length; j += 1) {
        if (!validateField(fields[j])) {
          ok = false;
          if (!firstInvalid) {
            firstInvalid = fields[j];
          }
        }
      }

      if (!ok) {
        if (status) {
          status.textContent = "Please correct the highlighted fields and try again.";
          status.classList.add("is-visible", "is-error");
        }
        if (firstInvalid && firstInvalid.focus) {
          firstInvalid.focus();
        }
        return;
      }

      if (status) {
        status.textContent =
          "Thank you — your message has been received. Our business support team replies within one business day.";
        status.classList.add("is-visible");
        status.classList.remove("is-error");
      }
      form.reset();
    });
  }

  /* ---------------------------------------------------------------------
     11. BOOT
     --------------------------------------------------------------------- */
  function boot() {
    document.documentElement.classList.remove("no-js");

    var header = buildHeader();
    var footer = buildFooter();

    if (header) {
      initHeader(header);
    }
    setActiveNav();

    applySeo();
    initReveal();
    initSmoothAnchors();
    initBackToTop();
    initNews();
    initForm();
    loadSprite();

    if (footer) {
      footer.setAttribute("data-mascot-ready", "true");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
