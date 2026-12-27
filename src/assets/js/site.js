// Small, dependency-free behaviour for transylvaniantours.com.
(function () {
  "use strict";
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  // Interface strings for the two languages (the page's <html lang> picks one).
  const FR = document.documentElement.lang === "fr";
  const L = FR ? {
    less: "Voir moins", more: "Lire la suite", newestIn: "Dernier récit : ", newest: "Dernier récit", play: "Lire la vidéo : ",
    place: "lieu", places: "lieux", story: "histoire", stories: "histoires", video: "vidéo", videos: "vidéos", soon: "Histoires et vidéos bientôt",
    plan: "Organiser un voyage ici", all: "Tout : ", watch: "Vidéos", storiesH: "Histoires", showAll1: "Voir les ", showAll2: " histoires", showFewer: "Voir moins",
    none: "Rien d'ici pour le moment.", headStories: "Histoires et vidéos : ", pick: "Choisir un lieu", planUrl: "/fr/contact/", lbLabel: "Visionneuse de documents", lbClose: "Fermer"
  } : {
    less: "Show less", more: "Read more", newestIn: "Newest in ", newest: "Newest story", play: "Play video: ",
    place: "place", places: "places", story: "story", stories: "stories", video: "video", videos: "videos", soon: "Stories and videos coming soon",
    plan: "Plan a trip here", all: "All ", watch: "Watch", storiesH: "Stories", showAll1: "Show all ", showAll2: " stories", showFewer: "Show fewer",
    none: "Nothing from here yet.", headStories: "Stories and videos from ", pick: "Pick a place", planUrl: "/contact/", lbLabel: "Document viewer", lbClose: "Close"
  };

  // --- Mobile menu -------------------------------------------------------
  $$('[data-action="menu"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      const nav = document.getElementById("mobile-nav");
      if (!nav) return;
      const open = nav.hasAttribute("hidden");
      nav.toggleAttribute("hidden", !open);
      btn.setAttribute("aria-expanded", String(open));
    });
  });

  // --- "Read more" on review cards --------------------------------------
  $$('[data-action="more"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.getAttribute("aria-controls"));
      if (!target) return;
      const open = target.hasAttribute("hidden");
      target.toggleAttribute("hidden", !open);
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? L.less : L.more;
    });
  });

  // --- Cookie notice (remembered per browser) ---------------------------
  const bar = document.getElementById("cookie-bar");
  if (bar) {
    let decided = false;
    try { decided = !!localStorage.getItem("tt-cookies"); } catch (e) {}
    if (!decided) bar.removeAttribute("hidden");
    const choose = (granted) => {
      bar.setAttribute("hidden", "");
      try { localStorage.setItem("tt-cookies", granted ? "granted" : "denied"); } catch (e) {}
      if (typeof gtag === "function") gtag("consent", "update", { analytics_storage: granted ? "granted" : "denied" });
    };
    $$('[data-action="cookie-accept"]', bar).forEach((b) => b.addEventListener("click", () => choose(true)));
    $$('[data-action="cookie-decline"]', bar).forEach((b) => b.addEventListener("click", () => choose(false)));
  }

  // --- Filter chips (guest stories, blog) --------------------------------
  $$("[data-filter-group]").forEach((group) => {
    const chips = $$("[data-filter]", group);
    const items = $$("[data-tags]", group);
    const count = $("[data-filter-count]", group);
    const featured = $$("[data-featured]"); // the newest story of every tag; one is shown
    // keys: list of tag slugs; an item shows if it has any of them ("all" shows everything)
    function apply(keys) {
      chips.forEach((c) => c.setAttribute("aria-pressed", String(keys.includes(c.dataset.filter))));
      const hasKey = (el) => keys.includes("all") || keys.some((k) => el.dataset.tags.split(" ").includes(k));
      // the headline card is the newest story among the chosen tags
      let top = null;
      featured.forEach((f) => { f.hidden = true; if (hasKey(f) && (!top || +f.dataset.ts > +top.dataset.ts)) top = f; });
      if (top) {
        top.hidden = false;
        const names = chips.filter((c) => keys.includes(c.dataset.filter) && c.dataset.filter !== "all").map((c) => c.textContent);
        const label = $("[data-feat-label]", top);
        if (label) label.textContent = names.length ? L.newestIn + names.join(" · ") : L.newest;
      }
      let shown = 0;
      items.forEach((item) => {
        const match = hasKey(item) && !(top && item.dataset.url === top.dataset.url);
        item.classList.toggle("is-hidden", !match);
        if (match) shown++;
      });
      if (count) count.textContent = shown;
    }
    chips.forEach((chip) => chip.addEventListener("click", () => apply([chip.dataset.filter])));
    // a link like /blog/?topic=nature,hiking opens the page already filtered
    const topic = new URLSearchParams(location.search).get("topic");
    if (topic) {
      const keys = topic.split(",").filter((k) => chips.some((c) => c.dataset.filter === k));
      if (keys.length) { apply(keys); group.scrollIntoView(); }
    }
  });

  // --- Video strip: load the YouTube player only when a clip is tapped ---
  function resetVideo(card) {
    if (!card._thumb) return;
    if (card.parentElement) card.parentElement.classList.remove("is-playing");
    card.replaceWith(card._thumb);
  }
  // delegated, so thumbnails drawn later (the map card) work too
  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest(".vcard__play");
    if (btn) bindPlay(btn);
  });
  function bindPlay(btn) {
    // put any clip that is already playing back to its thumbnail
    $$(".vcard__frame").forEach(resetVideo);
    const frame = document.createElement("div");
    frame.className = "vcard__frame";
    frame._thumb = btn;
    const ifr = document.createElement("iframe");
    ifr.src = "https://www.youtube-nocookie.com/embed/" + btn.dataset.yt + "?autoplay=1&rel=0&playsinline=1";
    ifr.title = btn.getAttribute("aria-label").replace(L.play, "");
    ifr.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    ifr.allowFullscreen = true;
    frame.appendChild(ifr);
    const holder = btn.parentElement;
    btn.replaceWith(frame);
    // small map-card thumbnails grow while their clip plays
    if (holder && holder.classList.contains("vcard--sm")) holder.classList.add("is-playing");
  }

  // --- Romania map: regions, zoom, and content underneath ---------------
  const mapRoot = $("[data-map]");
  const dataEl = document.getElementById("map-data");
  const vidEl = document.getElementById("map-videos");
  const postEl = document.getElementById("map-posts");
  const allVideos = vidEl ? JSON.parse(vidEl.textContent) : [];
  const posts = postEl ? JSON.parse(postEl.textContent) : {};
  if (mapRoot && dataEl) {
    const data = JSON.parse(dataEl.textContent);
    const pinById = Object.fromEntries(data.pins.map((p) => [p.id, p]));
    const regionOfPin = {};
    data.regions.forEach((r) => r.pins.forEach((id) => (regionOfPin[id] = r.id)));
    const cityById = Object.fromEntries(data.cities.map((c) => [c.id, c]));
    const clipsOf = (c) => allVideos.filter((v) => (c.pin && v.pin === c.pin) || v.place === c.id);
    const storiesOf = (c) => (c.pin && pinById[c.pin] ? pinById[c.pin].links : []);
    // gather each region's places, stories and videos from its places
    data.regions.forEach((r) => {
      r.places = r.pins.map((id) => pinById[id]).filter(Boolean);
      const seen = new Set();
      r.stories = [];
      r.places.forEach((p) => p.links.forEach((l) => { if (!seen.has(l.href)) { seen.add(l.href); r.stories.push(l); } }));
      // a clip belongs where it was filmed; clips with no place follow their region tag
      r.videos = allVideos.filter((v) => (v.pin ? regionOfPin[v.pin] === r.id : r.videoTags.includes(v.tag)));
      // the named places on the map that have something to open
      r.spots = data.cities.filter((c) => c.region === r.id && (storiesOf(c).length || clipsOf(c).length));
    });
    const byId = Object.fromEntries(data.regions.map((r) => [r.id, r]));
    const frame = $("[data-map-frame]", mapRoot);
    const svg = $("svg", frame);
    const regionEls = $$(".rgn", svg);
    const cityEls = $$(".city", svg);
    const card = $("[data-map-card]", mapRoot);
    const intro = $("[data-map-intro]", mapRoot);
    const panel = $("[data-map-panel]", mapRoot);
    const backBtn = $("[data-map-back]", mapRoot);
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    // Site paths in the map data start with "/"; add the site's subfolder, if any.
    const url = (path) => String(path).replace(/^\/(?!\/)/, mapRoot.dataset.base || "/");
    let region = null, spot = null;

    // --- zoom: ease the SVG's viewBox between the whole country and one region
    const FULL = [0, 0, 1000, 724];
    let vb = FULL.slice(), anim = 0;
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    function setVB(v) {
      vb = v;
      svg.setAttribute("viewBox", v.join(" "));
      svg.style.setProperty("--z", String(1000 / v[2]));
    }
    function zoomTo(target) {
      cancelAnimationFrame(anim);
      if (reduce) return setVB(target.slice());
      const from = vb.slice(), t0 = performance.now(), ms = 650;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        setVB(from.map((f, i) => f + (target[i] - f) * e));
        if (k < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    }

    const link = (l) => '<a href="' + esc(url(l.href)) + '">' + esc(l.label) + "</a>";
    const storyCard = (l) => {
      const post = posts[l.href] || {};
      const img = post.i ? '<span class="scard__img"><img src="' + esc(url(post.i)) + '" alt="" loading="lazy"></span>' : "";
      return '<a class="scard' + (img ? "" : " scard--plain") + '" href="' + esc(url(l.href)) + '">' + img + '<span class="scard__t">' + esc(post.t || l.label) + "</span></a>";
    };
    const clipCard = (v) =>
      '<article class="vcard"><button type="button" class="vcard__play" data-yt="' + esc(v.id) + '" aria-label="' + esc(L.play + v.title) + '"><img src="https://i.ytimg.com/vi/' + esc(v.id) + '/oar2.jpg" alt="" loading="lazy" width="270" height="480"><span class="vcard__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span></button><p class="vcard__title">' + esc(v.title) + "</p></article>";

    function render() {
      const r = region && byId[region];
      regionEls.forEach((el) => el.setAttribute("aria-pressed", String(el.dataset.pin === region)));
      cityEls.forEach((el) => {
        el.classList.toggle("is-in", !!r && el.dataset.region === region);
        el.classList.toggle("is-active", !!spot && el.dataset.city === spot);
        if (el.classList.contains("city--link")) el.setAttribute("aria-pressed", String(el.dataset.city === spot));
      });
      frame.classList.toggle("is-zoomed", !!r);
      backBtn.toggleAttribute("hidden", !r);
      intro.toggleAttribute("hidden", !!r);
      card.toggleAttribute("hidden", !r);
      panel.toggleAttribute("hidden", !r);
      if (!r) return;

      // short region card beside the map
      const rep = r.imgPin ? pinById[r.imgPin] : null;
      const photo = r.img ? { img: r.img, alt: r.alt } : rep;
      const img = photo && photo.img ? '<img src="' + esc(url(photo.img)) + '" alt="' + esc(photo.alt) + '">' : "";
      const n = (k, one, many) => (k ? k + " " + (k === 1 ? one : many) : "");
      const counts = [n(r.places.length, L.place, L.places), n(r.stories.length, L.story, L.stories), n(r.videos.length, L.video, L.videos)].filter(Boolean).join(" · ") || L.soon;
      card.innerHTML = img + '<div class="map-card__body"><span class="map-card__kind">' + esc(counts) + "</span><h2>" + esc(r.name) + "</h2><p>" + esc(r.text) + '</p><a class="map-card__cta" href="' + esc(url(L.planUrl)) + '">' + L.plan + '</a></div>';

      // content underneath: everything in the region, or just the selected place
      const city = spot && cityById[spot];
      const stories = city ? storiesOf(city) : r.stories;
      const clips = city ? clipsOf(city) : r.videos;
      const label = city ? city.name : r.name;
      const chips = '<button type="button" class="chip" data-spot="" aria-pressed="' + String(!spot) + '">' + esc(L.all + r.name) + "</button>" +
        r.spots.map((c) => '<button type="button" class="chip" data-spot="' + esc(c.id) + '" aria-pressed="' + String(c.id === spot) + '">' + esc(c.name) + "</button>").join("");
      const vids = clips.length ? '<div class="mp__block"><h3>' + L.watch + ' <span>' + clips.length + '</span></h3><div class="vstrip hscroll">' + clips.map(clipCard).join("") + "</div></div>" : "";
      const LIM = 6;
      const sto = stories.length
        ? '<div class="mp__block"><h3>' + L.storiesH + ' <span>' + stories.length + '</span></h3><div class="sgrid">' + stories.map((l, i) => storyCard(l).replace("<a ", "<a " + (i >= LIM ? 'data-extra hidden ' : ""))).join("") + "</div>" +
          (stories.length > LIM ? '<button type="button" class="mp__more" data-more aria-expanded="false">' + L.showAll1 + stories.length + L.showAll2 + "</button>" : "") + "</div>"
        : "";
      const none = !vids && !sto ? '<p class="mp__empty">' + L.none + '</p>' : "";
      const introHtml = r.intro && !spot ? '<div class="mp__intro"><p class="mp__lead">' + esc(r.intro[0]) + "</p>" + r.intro.slice(1).map((t) => "<p>" + esc(t) + "</p>").join("") + "</div>" : "";
      panel.innerHTML = introHtml + '<div class="mp__head"><h2>' + esc(L.headStories + label) + '</h2><div class="mp__chips" role="group" aria-label="' + L.pick + '">' + chips + "</div></div>" + vids + sto + none;
    }

    function selectRegion(id, pin) {
      const changed = id !== region;
      region = id;
      spot = pin || null;
      if (changed) zoomTo(byId[id].view);
      render();
    }
    function backToCountry() {
      region = null; spot = null;
      zoomTo(FULL);
      render();
    }
    const pick = (id) => { // a place was chosen on the map or from the chips
      if (!id) { spot = null; return render(); }
      const c = cityById[id];
      if (c.region !== region) return selectRegion(c.region, id);
      spot = spot === id ? null : id;
      render();
    };

    regionEls.forEach((el) => {
      el.addEventListener("click", (e) => { if (e.detail) el.blur(); if (el.dataset.pin === region) backToCountry(); else selectRegion(el.dataset.pin); });
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.dispatchEvent(new Event("click")); } });
    });
    cityEls.forEach((el) => {
      if (!el.classList.contains("city--link")) return;
      el.addEventListener("click", (e) => { e.stopPropagation(); if (e.detail) el.blur(); pick(el.dataset.city); });
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); pick(el.dataset.city); } });
    });
    backBtn.addEventListener("click", backToCountry);
    // a click on empty map (sea, neighbouring countries, bare background) zooms back out
    frame.addEventListener("click", (e) => {
      if (region && !(e.target.closest && e.target.closest(".rgn, .city--link, [data-map-back]"))) backToCountry();
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && region) backToCountry(); });
    panel.addEventListener("click", (e) => {
      const chip = e.target.closest && e.target.closest("[data-spot]");
      if (chip) return pick(chip.dataset.spot);
      const more = e.target.closest && e.target.closest("[data-more]");
      if (more) {
        const open = more.getAttribute("aria-expanded") !== "true";
        $$("[data-extra]", panel).forEach((a) => a.toggleAttribute("hidden", !open));
        more.setAttribute("aria-expanded", String(open));
        more.textContent = open ? L.showFewer : L.showAll1 + $$(".scard", panel).length + L.showAll2;
      }
    });
    setVB(FULL.slice());
    render();
  }
})();

/* Lightbox: any link with data-lightbox opens its image full screen */
(function () {
  var links = document.querySelectorAll("a[data-lightbox]");
  if (!links.length) return;
  var box = document.createElement("div");
  box.className = "lightbox";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", document.documentElement.lang === "fr" ? "Visionneuse de documents" : "Document viewer");
  box.innerHTML = '<button type="button" class="lightbox__close" aria-label="' + (document.documentElement.lang === "fr" ? "Fermer" : "Close") + '">&times;</button><img alt="">';
  document.body.appendChild(box);
  var img = box.querySelector("img");
  var closeBtn = box.querySelector("button");
  var last = null;
  function open(a) {
    last = a;
    var thumb = a.querySelector("img");
    img.src = a.getAttribute("href");
    img.alt = thumb ? thumb.alt : "";
    box.hidden = false;
    document.documentElement.style.overflow = "hidden";
    closeBtn.focus();
  }
  function close() {
    box.hidden = true;
    img.removeAttribute("src");
    document.documentElement.style.overflow = "";
    if (last) last.focus();
  }
  links.forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); open(a); });
  });
  box.addEventListener("click", function (e) { if (e.target !== img) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) close(); });
})();

/* Horizontal scrollers: add prev/next arrows that show only when there is more to scroll */
(function () {
  var IS_FR = document.documentElement.lang === "fr";
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  function enhance(row) {
    if (row.dataset.hs || !row.parentNode) return;
    row.dataset.hs = "1";
    var wrap = document.createElement("div");
    wrap.className = "hs";
    row.parentNode.insertBefore(wrap, row);
    wrap.appendChild(row);
    function btn(dir) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "hs__btn hs__btn--" + dir;
      b.setAttribute("aria-label", dir === "next" ? (IS_FR ? "Défiler vers la droite" : "Scroll right") : (IS_FR ? "Défiler vers la gauche" : "Scroll left"));
      b.innerHTML = ARROW;
      if (dir === "prev") b.firstChild.style.transform = "scaleX(-1)";
      b.addEventListener("click", function () {
        row.scrollBy({ left: (dir === "next" ? 1 : -1) * Math.max(240, row.clientWidth * 0.8), behavior: "smooth" });
      });
      wrap.appendChild(b);
      return b;
    }
    var prev = btn("prev"), next = btn("next");
    function update() {
      var max = row.scrollWidth - row.clientWidth;
      prev.hidden = row.scrollLeft < 8;
      next.hidden = max < 8 || row.scrollLeft > max - 8;
    }
    row.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    if (window.ResizeObserver) new ResizeObserver(update).observe(row);
    row.querySelectorAll("img").forEach(function (i) { i.addEventListener("load", update); });
    update();
  }
  function scan(root) { (root || document).querySelectorAll(".hscroll").forEach(enhance); }
  scan();
  new MutationObserver(function () { scan(); }).observe(document.body, { childList: true, subtree: true });
})();

/* In-page anchor links (e.g. "Tours"): glide to the section with an eased animation instead of jumping */
(function () {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var raf = null;
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function glide(target) {
    var from = window.pageYOffset;
    var to = Math.max(0, Math.round(target.getBoundingClientRect().top + from));
    var dist = to - from;
    if (!dist) return;
    var dur = Math.min(1400, Math.max(700, Math.abs(dist) * 0.6));
    var t0 = null;
    if (raf) cancelAnimationFrame(raf);
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = null; } }
    window.addEventListener("wheel", stop, { once: true, passive: true });
    window.addEventListener("touchstart", stop, { once: true, passive: true });
    function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      window.scrollTo(0, from + dist * ease(p));
      if (p < 1) raf = requestAnimationFrame(step); else raf = null;
    }
    raf = requestAnimationFrame(step);
  }
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href*='#']");
    if (!a) return;
    var u;
    try { u = new URL(a.getAttribute("href"), location.href); } catch (_) { return; }
    if (u.origin !== location.origin || u.pathname !== location.pathname || !u.hash || u.hash.length < 2) return;
    var target = document.getElementById(decodeURIComponent(u.hash.slice(1)));
    if (!target) return;
    e.preventDefault();
    glide(target);
    if (history.pushState) history.pushState(null, "", u.hash);
  });
})();
