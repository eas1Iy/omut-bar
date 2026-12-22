(function () {
  "use strict";

  const docs = Array.isArray(window.OMUT_DOCS) ? window.OMUT_DOCS : [];
  const cfg = window.OMUT_CONFIG || {};

  if (!docs.length) return;

  // DOM Elements
  const tabsEl = document.getElementById("docTabs");
  const trackEl = document.getElementById("stageTrack");
  const viewportEl = document.getElementById("stageViewport");
  const dotsEl = document.getElementById("docDots");
  const feedEl = document.getElementById("feedView");
  const bookViewEl = document.getElementById("bookView");

  const docBadgeEl = document.getElementById("docBadge");
  const docTitleEl = document.getElementById("docTitle");
  const docSubtitleEl = document.getElementById("docSubtitle");
  const docCounterEl = document.getElementById("docCounter");

  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const openZoomBtn = document.getElementById("openZoomBtn");
  const downloadAllBtn = document.getElementById("downloadAllBtn");
  const copyDetailsBtn = document.getElementById("copyDetailsBtn");
  const viewSwitchBtns = document.querySelectorAll(".view-switch__btn");

  // Lightbox Elements
  const lightboxEl = document.getElementById("lightbox");
  const lbCounterEl = document.getElementById("lbCounter");
  const lbTitleEl = document.getElementById("lbTitle");
  const lbImageEl = document.getElementById("lbImage");
  const lbCanvasEl = document.getElementById("lbCanvas");
  const lbZoomValEl = document.getElementById("lbZoomVal");
  const lbZoomIn = document.getElementById("lbZoomIn");
  const lbZoomOut = document.getElementById("lbZoomOut");
  const lbReset = document.getElementById("lbReset");
  const lbClose = document.getElementById("lbClose");
  const lbPrev = document.getElementById("lbPrev");
  const lbNext = document.getElementById("lbNext");

  const toastEl = document.getElementById("toast");

  let currentIndex = 0;
  let currentZoom = 100;
  let toastTimer = null;

  if (cfg.mergedPdfUrl && downloadAllBtn) {
    downloadAllBtn.href = cfg.mergedPdfUrl;
    if (cfg.mergedPdfName) downloadAllBtn.download = cfg.mergedPdfName;
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 2400);
  }

  // Render Tabs, Slides, Dots, and Feed
  function initMarkup() {
    tabsEl.innerHTML = "";
    trackEl.innerHTML = "";
    dotsEl.innerHTML = "";
    feedEl.innerHTML = "";

    docs.forEach((doc, idx) => {
      // Tab button
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "tab-btn";
      tab.setAttribute("role", "tab");
      tab.dataset.index = String(idx);
      tab.innerHTML = `<span class="tab-btn__num">${idx + 1}</span><span>${doc.tabLabel}</span>`;
      tab.addEventListener("click", () => {
        goTo(idx);
        if (!feedEl.classList.contains("is-hidden")) {
          const card = feedEl.querySelector(`[data-feed-index="${idx}"]`);
          if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
      tabsEl.appendChild(tab);

      // Slide
      const slide = document.createElement("div");
      slide.className = "stage__slide";
      slide.innerHTML = `
        <div class="doc-paper" data-index="${idx}" title="Нажмите для увеличения">
          <img src="${doc.image}" alt="${doc.title}" loading="${idx === 0 ? "eager" : "lazy"}" />
        </div>
      `;
      slide.querySelector(".doc-paper").addEventListener("click", () => {
        if (!wasDragged) openLightbox(idx);
      });
      trackEl.appendChild(slide);

      // Dot
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "dot-btn";
      dot.setAttribute("aria-label", `Документ ${idx + 1}: ${doc.tabLabel}`);
      dot.addEventListener("click", () => goTo(idx));
      dotsEl.appendChild(dot);

      // Feed card
      const card = document.createElement("article");
      card.className = "feed-card";
      card.dataset.feedIndex = String(idx);
      card.innerHTML = `
        <div class="feed-card__head">
          <div>
            <h2 class="feed-card__title">${idx + 1}. ${doc.title}</h2>
            <p class="feed-card__sub">${doc.subtitle}</p>
          </div>
          <span class="doc-header__badge">${doc.badge}</span>
        </div>
        <div class="feed-card__img-wrap" title="Нажмите для увеличения">
          <img src="${doc.image}" alt="${doc.title}" loading="lazy" />
        </div>
      `;
      card.querySelector(".feed-card__img-wrap").addEventListener("click", () => openLightbox(idx));
      feedEl.appendChild(card);
    });
  }

  function updateUI() {
    const doc = docs[currentIndex];
    docBadgeEl.textContent = doc.badge;
    docTitleEl.textContent = doc.title;
    docSubtitleEl.textContent = doc.subtitle;
    docCounterEl.textContent = `${currentIndex + 1} / ${docs.length}`;

    trackEl.style.transform = `translate3d(-${currentIndex * 100}%, 0, 0)`;

    prevBtn.disabled = currentIndex === 0;
    nextBtn.disabled = currentIndex === docs.length - 1;

    tabsEl.querySelectorAll(".tab-btn").forEach((btn, idx) => {
      const active = idx === currentIndex;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
      if (active) {
        btn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    });

    dotsEl.querySelectorAll(".dot-btn").forEach((dot, idx) => {
      dot.classList.toggle("is-active", idx === currentIndex);
    });

    // Update URL hash quietly for direct links
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", `#${doc.id}`);
    }
  }

  function goTo(index) {
    const clamped = Math.max(0, Math.min(docs.length - 1, index));
    currentIndex = clamped;
    updateUI();
  }

  // View Switcher (Book vs Feed)
  viewSwitchBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.view;
      viewSwitchBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      const isFeed = mode === "feed";
      bookViewEl.classList.toggle("is-hidden", isFeed);
      feedEl.classList.toggle("is-hidden", !isFeed);
    });
  });

  // Navigation buttons & keyboard
  prevBtn.addEventListener("click", () => goTo(currentIndex - 1));
  nextBtn.addEventListener("click", () => goTo(currentIndex + 1));
  openZoomBtn.addEventListener("click", () => openLightbox(currentIndex));

  document.addEventListener("keydown", (e) => {
    if (lightboxEl.classList.contains("is-open")) {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") setLightboxDoc(currentIndex - 1);
      if (e.key === "ArrowRight") setLightboxDoc(currentIndex + 1);
      if (e.key === "+" || e.key === "=") setZoom(currentZoom + 25);
      if (e.key === "-") setZoom(currentZoom - 25);
      return;
    }
    if (e.key === "ArrowLeft") goTo(currentIndex - 1);
    if (e.key === "ArrowRight") goTo(currentIndex + 1);
  });

  // Touch & Mouse Swipe on Book Stage
  let startX = 0;
  let startY = 0;
  let deltaX = 0;
  let isDragging = false;
  let isHorizontalSwipe = null;
  let wasDragged = false;

  viewportEl.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    deltaX = 0;
    isDragging = true;
    isHorizontalSwipe = null;
    wasDragged = false;
    trackEl.classList.add("is-dragging");
  }, { passive: true });

  viewportEl.addEventListener("touchmove", (e) => {
    if (!isDragging || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;

    if (isHorizontalSwipe === null) {
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
        isHorizontalSwipe = Math.abs(dx) > Math.abs(dy);
      }
    }

    if (isHorizontalSwipe) {
      deltaX = dx;
      wasDragged = Math.abs(dx) > 10;
      const width = viewportEl.clientWidth || 1;
      const pct = (dx / width) * 100;
      const resistance =
        (currentIndex === 0 && dx > 0) || (currentIndex === docs.length - 1 && dx < 0)
          ? 0.3
          : 1;
      trackEl.style.transform = `translate3d(calc(-${currentIndex * 100}% + ${pct * resistance}%), 0, 0)`;
    }
  }, { passive: true });

  function endSwipe() {
    if (!isDragging) return;
    isDragging = false;
    trackEl.classList.remove("is-dragging");

    const threshold = Math.min(70, (viewportEl.clientWidth || 300) * 0.18);
    if (isHorizontalSwipe && Math.abs(deltaX) > threshold) {
      if (deltaX < 0 && currentIndex < docs.length - 1) {
        goTo(currentIndex + 1);
      } else if (deltaX > 0 && currentIndex > 0) {
        goTo(currentIndex - 1);
      } else {
        updateUI();
      }
    } else {
      updateUI();
    }
    setTimeout(() => { wasDragged = false; }, 50);
  }

  viewportEl.addEventListener("touchend", endSwipe);
  viewportEl.addEventListener("touchcancel", endSwipe);

  // Lightbox Zoom Viewer
  function setZoom(val) {
    currentZoom = Math.max(100, Math.min(300, val));
    lbZoomValEl.textContent = `${currentZoom}%`;
    if (currentZoom === 100) {
      lbImageEl.style.width = "";
      lbImageEl.style.maxWidth = "100%";
    } else {
      lbImageEl.style.maxWidth = "none";
      lbImageEl.style.width = `${currentZoom}%`;
    }
  }

  function setLightboxDoc(index) {
    if (index < 0 || index >= docs.length) return;
    goTo(index);
    const doc = docs[currentIndex];
    lbCounterEl.textContent = `${currentIndex + 1} / ${docs.length}`;
    lbTitleEl.textContent = doc.title;
    lbImageEl.src = doc.image;
    lbImageEl.alt = doc.title;
    lbPrev.disabled = currentIndex === 0;
    lbNext.disabled = currentIndex === docs.length - 1;
    setZoom(100);
    lbCanvasEl.scrollTo({ top: 0, left: 0 });
  }

  function openLightbox(index) {
    setLightboxDoc(index);
    lightboxEl.classList.add("is-open");
    lightboxEl.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lightboxEl.classList.remove("is-open");
    lightboxEl.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  lbZoomIn.addEventListener("click", () => setZoom(currentZoom + 40));
  lbZoomOut.addEventListener("click", () => setZoom(currentZoom - 40));
  lbReset.addEventListener("click", () => setZoom(100));
  lbClose.addEventListener("click", closeLightbox);
  lbPrev.addEventListener("click", () => setLightboxDoc(currentIndex - 1));
  lbNext.addEventListener("click", () => setLightboxDoc(currentIndex + 1));

  lbImageEl.addEventListener("dblclick", () => {
    setZoom(currentZoom > 100 ? 100 : 180);
  });

  lightboxEl.addEventListener("click", (e) => {
    if (e.target === lbCanvasEl) closeLightbox();
  });

  // Copy legal details
  copyDetailsBtn.addEventListener("click", async () => {
    const text = cfg.companySummaryText || "ООО «ДиВиСи», УНП 592038984";
    try {
      await navigator.clipboard.writeText(text);
      showToast("Реквизиты скопированы");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast("Реквизиты скопированы");
    }
  });

  // Init & check hash
  initMarkup();
  const initialHash = window.location.hash.replace("#", "");
  const hashIdx = docs.findIndex((d) => d.id === initialHash);
  goTo(hashIdx >= 0 ? hashIdx : 0);
})();
