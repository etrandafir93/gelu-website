// Small, dependency-free behaviour for transylvaniantours.com.
(function () {
  "use strict";
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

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
      btn.textContent = open ? "Show less" : "Read more";
    });
  });

  // --- Cookie notice (remembered per browser) ---------------------------
  const bar = document.getElementById("cookie-bar");
  if (bar) {
    let dismissed = false;
    try { dismissed = localStorage.getItem("tt-cookies-ok") === "1"; } catch (e) {}
    if (!dismissed) bar.removeAttribute("hidden");
    $$('[data-action="cookie"]', bar).forEach((btn) => btn.addEventListener("click", () => {
      bar.setAttribute("hidden", "");
      try { localStorage.setItem("tt-cookies-ok", "1"); } catch (e) {}
    }));
  }

  // --- Filter chips (guest stories, blog) --------------------------------
  $$("[data-filter-group]").forEach((group) => {
    const chips = $$("[data-filter]", group);
    const items = $$("[data-tags]", group);
    const count = $("[data-filter-count]", group);
    chips.forEach((chip) => chip.addEventListener("click", () => {
      const key = chip.dataset.filter;
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
      let shown = 0;
      items.forEach((item) => {
        const match = key === "all" || item.dataset.tags.split(" ").includes(key);
        item.classList.toggle("is-hidden", !match);
        if (match) shown++;
      });
      if (count) count.textContent = shown;
    }));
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
    ifr.title = btn.getAttribute("aria-label").replace(/^Play video: /, "");
    ifr.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    ifr.allowFullscreen = true;
    frame.appendChild(ifr);
    const holder = btn.parentElement;
    btn.replaceWith(frame);
    // small map-card thumbnails grow while their clip plays
    if (holder && holder.classList.contains("vcard--sm")) holder.classList.add("is-playing");
  }

  // --- Romania map ------------------------------------------------------
  const mapRoot = $("[data-map]");
  const dataEl = document.getElementById("map-data");
  const vidEl = document.getElementById("map-videos");
  const pinVideos = vidEl ? JSON.parse(vidEl.textContent) : {};
  if (mapRoot && dataEl) {
    const data = JSON.parse(dataEl.textContent);
    const byId = Object.fromEntries(data.pins.map((p) => [p.id, p]));
    const pins = $$("[data-pin]", mapRoot);
    const routeLine = document.getElementById("map-route");
    const card = $("[data-map-card]", mapRoot);
    const intro = $("[data-map-intro]", mapRoot);
    const routeCard = $("[data-route-card]", mapRoot);
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    let route = data.defaultRoute || null;
    let selected = null;
    // Site paths in the map data start with "/"; add the site's subfolder, if any.
    const url = (path) => String(path).replace(/^\/(?!\/)/, mapRoot.dataset.base || "/");

    function drawRoute() {
      const ids = route ? data.routes[route] : null;
      routeLine.setAttribute("points", ids ? ids.map((id) => byId[id].x + "," + byId[id].y).join(" ") : "");
      pins.forEach((el) => el.classList.toggle("is-dim", !!ids && !ids.includes(el.dataset.pin)));
      $$("[data-route]", mapRoot).forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.route) === route)));
      if (route) {
        const info = data.routeInfo[route];
        $("[data-route-days]", routeCard).textContent = info.label;
        $("[data-route-title]", routeCard).textContent = info.title;
        $("[data-route-href]", routeCard).setAttribute("href", url(info.href));
      }
      routeCard.toggleAttribute("hidden", !route);
    }

    function showPin() {
      pins.forEach((el) => el.setAttribute("aria-pressed", String(el.dataset.pin === selected)));
      const p = selected && byId[selected];
      intro.toggleAttribute("hidden", !!p);
      card.toggleAttribute("hidden", !p);
      if (!p) return;
      const img = p.img
        ? `<img src="${esc(url(p.img))}" alt="${esc(p.alt)}">`
        : `<div class="img-placeholder">${esc(p.name)}</div>`;
      const trips = p.tripLinks.length
        ? `<div><span class="map-card__label">On these trips</span><div class="map-card__trips">${p.tripLinks.map((t) => `<a href="${esc(url(t.href))}">${esc(t.label)}</a>`).join("")}</div></div>` : "";
      const links = p.links.length
        ? `<div class="map-card__links"><span class="map-card__label">Read more</span>${p.links.map((l) => `<a href="${esc(url(l.href))}">${esc(l.label)}</a>`).join("")}</div>` : "";
      const vids = (pinVideos[p.id] || []).slice(0, 6);
      const watch = vids.length
        ? `<div class="map-card__watch"><span class="map-card__label">Watch</span><div class="map-card__vgrid">${vids.map((v) => `<div class="vcard vcard--sm"><button type="button" class="vcard__play" data-yt="${esc(v.id)}" aria-label="Play video: ${esc(v.title)}" title="${esc(v.title)}"><img src="https://i.ytimg.com/vi/${esc(v.id)}/oar2.jpg" alt="" loading="lazy" width="270" height="480"><span class="vcard__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span></button></div>`).join("")}</div></div>` : "";
      card.innerHTML = `${img}<div class="map-card__body"><span class="map-card__kind">${esc(p.kindLabel)} · ${esc(p.region)}</span><h2>${esc(p.name)}</h2><p>${esc(p.text)}</p>${trips}${links}${watch}<a class="map-card__cta" href="${esc(url("/plan-my-trip/"))}">Add this to my trip</a></div>`;
    }

    pins.forEach((el) => el.addEventListener("click", () => {
      selected = selected === el.dataset.pin ? null : el.dataset.pin;
      showPin();
    }));
    $$("[data-route]", mapRoot).forEach((b) => b.addEventListener("click", () => {
      const d = Number(b.dataset.route);
      route = route === d ? null : d;
      drawRoute();
    }));
    drawRoute();
    showPin();
  }
})();
