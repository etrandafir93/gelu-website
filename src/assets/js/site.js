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

  // --- Romania map: five regions --------------------------------------
  const mapRoot = $("[data-map]");
  const dataEl = document.getElementById("map-data");
  const vidEl = document.getElementById("map-videos");
  const allVideos = vidEl ? JSON.parse(vidEl.textContent) : [];
  if (mapRoot && dataEl) {
    const data = JSON.parse(dataEl.textContent);
    const pinById = Object.fromEntries(data.pins.map((p) => [p.id, p]));
    const regionOfPin = {};
    data.regions.forEach((r) => r.pins.forEach((id) => (regionOfPin[id] = r.id)));
    // gather each region's places, stories and videos from its places
    data.regions.forEach((r) => {
      r.places = r.pins.map((id) => pinById[id]).filter(Boolean);
      const seen = new Set();
      r.stories = [];
      r.places.forEach((p) => p.links.forEach((l) => { if (!seen.has(l.href)) { seen.add(l.href); r.stories.push(l); } }));
      // a clip belongs where it was filmed; clips with no place follow their region tag
      r.videos = allVideos.filter((v) => (v.pin ? regionOfPin[v.pin] === r.id : r.videoTags.includes(v.tag)));
    });
    const byId = Object.fromEntries(data.regions.map((r) => [r.id, r]));
    const pins = $$("[data-pin]", mapRoot);
    const card = $("[data-map-card]", mapRoot);
    const intro = $("[data-map-intro]", mapRoot);
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    let selected = null;
    // Site paths in the map data start with "/"; add the site's subfolder, if any.
    const url = (path) => String(path).replace(/^\/(?!\/)/, mapRoot.dataset.base || "/");

    const link = (l) => '<a href="' + esc(url(l.href)) + '">' + esc(l.label) + "</a>";

    function showRegion() {
      pins.forEach((el) => el.setAttribute("aria-pressed", String(el.dataset.pin === selected)));
      const r = selected && byId[selected];
      intro.toggleAttribute("hidden", !!r);
      card.toggleAttribute("hidden", !r);
      if (!r) return;
      const rep = pinById[r.imgPin];
      const img = rep && rep.img ? '<img src="' + esc(url(rep.img)) + '" alt="' + esc(rep.alt) + '">' : "";
      const counts = [r.places.length + " places", r.stories.length + " stories", r.videos.length + " videos"].filter((t) => !/^0 /.test(t)).join(" · ");
      const places = '<div><span class="map-card__label">Places we go</span><p class="map-card__places">' + r.places.map((p) => esc(p.name)).join(" · ") + "</p></div>";
      const head = r.stories.slice(0, 5), rest = r.stories.slice(5);
      const stories = r.stories.length
        ? '<div class="map-card__links"><span class="map-card__label">Read more</span>' + head.map(link).join("") + "</div>" +
          (rest.length ? '<details class="map-card__more"><summary>' + rest.length + ' more stories</summary><div class="map-card__links">' + rest.map(link).join("") + "</div></details>" : "") : "";
      const vids = r.videos.slice(0, 6);
      const tag = r.videoTags[0] || "all";
      const watch = vids.length
        ? '<div class="map-card__watch"><span class="map-card__label">Watch</span><div class="map-card__vgrid">' +
          vids.map((v) => '<div class="vcard vcard--sm"><button type="button" class="vcard__play" data-yt="' + esc(v.id) + '" aria-label="Play video: ' + esc(v.title) + '" title="' + esc(v.title) + '"><img src="https://i.ytimg.com/vi/' + esc(v.id) + '/oar2.jpg" alt="" loading="lazy" width="270" height="480"><span class="vcard__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span></button></div>').join("") +
          "</div>" + (r.videos.length > vids.length ? '<a class="map-card__allv" href="#videos" data-vfilter="' + esc(tag) + '">All ' + r.videos.length + " videos from here</a>" : "") + "</div>" : "";
      card.innerHTML = img + '<div class="map-card__body"><span class="map-card__kind">' + esc(counts) + "</span><h2>" + esc(r.name) + "</h2><p>" + esc(r.text) + "</p>" + places + stories + watch + '<a class="map-card__cta" href="' + esc(url("/plan-my-trip/")) + '">Plan a trip here</a></div>';
    }

    // "All videos from here" jumps to the video strip with that region selected
    card.addEventListener("click", (e) => {
      const a = e.target.closest && e.target.closest("[data-vfilter]");
      if (!a) return;
      const chip = document.querySelector('#videos [data-filter="' + a.dataset.vfilter + '"]');
      if (chip) chip.click();
    });

    pins.forEach((el) => el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.dispatchEvent(new Event("click")); }
    }));
    pins.forEach((el) => el.addEventListener("click", () => {
      selected = selected === el.dataset.pin ? null : el.dataset.pin;
      showRegion();
    }));
    showRegion();
  }
})();
