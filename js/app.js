(function () {
  "use strict";
  const docs = Array.isArray(window.OMUT_DOCS) ? window.OMUT_DOCS : [];
  const cfg = window.OMUT_CONFIG || {};
  if (!docs.length) return;
  const $ = (id) => document.getElementById(id);
  const tabsEl = $("docTabs");
  const trackEl = $("stageTrack");
  const viewportEl = $("stageViewport");
  const feedEl = $("feedView");
  const bookViewEl = $("bookView");
  const lightboxEl = $("lightbox");
  const lbImageEl = $("lbImage");
  const lbCanvasEl = $("lbCanvas");
  const viewSwitchBtns = document.querySelectorAll(".view-switch__btn");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const number = (value) => String(value).padStart(2, "0");
  const labels = { svidetelstvo: "Свидетельство", reestr: "Реестр", licenziya: "Лицензия", proverki: "Приказ" };
  let currentIndex = 0;
  let currentZoom = 100;
  let toastTimer;
  let returnFocus;
  let previousOverflow = "";
  let swipe = null;
  let wasDragged = false;
  let lastTap = null;
  let tapStart = null;
  let pinch = null;
  const maxZoom = 500;

  if (cfg.mergedPdfUrl) $("downloadAllBtn").href = cfg.mergedPdfUrl;
  if (cfg.mergedPdfName) $("downloadAllBtn").download = cfg.mergedPdfName;

  // MARK: Краткое уведомление о результате копирования
  function showToast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("is-visible"), 2800);
  }

  // MARK: Создание вкладок, страниц и ленты из исходного конфига
  function initMarkup() {
    docs.forEach((doc, index) => {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "tab-btn";
      tab.id = `tab-${doc.id}`;
      tab.setAttribute("role", "tab");
      tab.innerHTML = `<span class="tab-btn__num">${number(index + 1)}</span><span>${labels[doc.id] || doc.tabLabel}</span>`;
      tab.addEventListener("click", () => {
        goTo(index);
        if (!feedEl.classList.contains("is-hidden")) {
          feedEl.children[index].scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth", block: "start" });
        }
      });
      tabsEl.appendChild(tab);
      const slide = document.createElement("div");
      slide.className = "stage__slide";
      slide.id = `page-${doc.id}`;
      slide.setAttribute("role", "tabpanel");
      slide.setAttribute("aria-labelledby", tab.id);
      slide.innerHTML = `<button type="button" class="doc-paper" aria-label="Увеличить: ${doc.title}"><img src="${doc.image}" alt="${doc.title}" draggable="false" loading="${index ? "lazy" : "eager"}" /></button>`;
      slide.querySelector("button").addEventListener("click", () => { if (!wasDragged) openLightbox(index); });
      trackEl.appendChild(slide);
      const card = document.createElement("article");
      card.className = "feed-card";
      card.id = `feed-${doc.id}`;
      card.setAttribute("aria-labelledby", `feed-title-${doc.id}`);
      card.innerHTML = `<div class="feed-card__head"><h2 class="feed-card__title" id="feed-title-${doc.id}">${number(index + 1)} — ${doc.title}</h2><p class="feed-card__sub">${doc.subtitle}</p></div><button type="button" class="feed-card__img-wrap" aria-label="Увеличить: ${doc.title}"><img src="${doc.image}" alt="${doc.title}" loading="lazy" draggable="false" /></button><button type="button" class="feed-card__zoom">Увеличить [ + ]</button>`;
      card.querySelectorAll("button").forEach((button) => button.addEventListener("click", () => openLightbox(index)));
      feedEl.appendChild(card);
    });
  }

  // MARK: Синхронизация выбранного документа и навигации
  function updateUI() {
    const doc = docs[currentIndex];
    $("docBadge").textContent = doc.badge;
    $("docTitle").textContent = doc.title;
    $("docSubtitle").textContent = doc.subtitle;
    $("docCounter").innerHTML = `<span>${number(currentIndex + 1)}</span> / ${number(docs.length)}`;
    $("docProgress").style.width = `${(currentIndex + 1) / docs.length * 100}%`;
    trackEl.style.transform = `translate3d(-${currentIndex * 100}%, 0, 0)`;
    $("prevBtn").disabled = currentIndex === 0;
    $("nextBtn").disabled = currentIndex === docs.length - 1;
    const isFeed = !feedEl.classList.contains("is-hidden");
    Array.from(tabsEl.children).forEach((tab, index) => {
      const active = index === currentIndex;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.setAttribute("aria-controls", `${isFeed ? "feed" : "page"}-${docs[index].id}`);
      tab.tabIndex = active ? 0 : -1;
      trackEl.children[index].inert = !active;
      trackEl.children[index].setAttribute("aria-hidden", String(!active));
    });
    window.history.replaceState(null, "", `#${doc.id}`);
  }

  // MARK: Переход к документу с ограничением по краям списка
  function goTo(index) {
    currentIndex = Math.max(0, Math.min(docs.length - 1, index));
    updateUI();
  }

  viewSwitchBtns.forEach((button) => button.addEventListener("click", () => {
    const isFeed = button.dataset.view === "feed";
    viewSwitchBtns.forEach((item) => {
      item.classList.toggle("is-active", item === button);
      item.setAttribute("aria-pressed", String(item === button));
    });
    bookViewEl.classList.toggle("is-hidden", isFeed);
    feedEl.classList.toggle("is-hidden", !isFeed);
    updateUI();
  }));
  $("prevBtn").addEventListener("click", () => goTo(currentIndex - 1));
  $("nextBtn").addEventListener("click", () => goTo(currentIndex + 1));
  $("openZoomBtn").addEventListener("click", () => openLightbox(currentIndex));

  viewportEl.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) { endSwipe(true); return; }
    wasDragged = false;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, lastX: event.clientX, time: performance.now(), velocity: 0, horizontal: null };
  });
  viewportEl.addEventListener("pointermove", (event) => {
    if (!swipe || event.pointerId !== swipe.id) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (swipe.horizontal === null && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
      swipe.horizontal = Math.abs(dx) > Math.abs(dy);
      if (swipe.horizontal) viewportEl.setPointerCapture(event.pointerId);
    }
    if (!swipe.horizontal) return;
    wasDragged = true;
    const time = performance.now();
    swipe.velocity = (event.clientX - swipe.lastX) / Math.max(1, time - swipe.time);
    swipe.time = time;
    swipe.lastX = event.clientX;
    swipe.dx = dx;
    const resistance = (currentIndex === 0 && dx > 0) || (currentIndex === docs.length - 1 && dx < 0) ? .25 : 1;
    trackEl.classList.add("is-dragging");
    trackEl.style.transform = `translate3d(calc(-${currentIndex * 100}% + ${dx * resistance}px), 0, 0)`;
  });

  // MARK: Инерционное завершение свайпа или возврат при отмене жеста
  function endSwipe(cancelled = false) {
    if (!swipe) return;
    const gesture = swipe;
    swipe = null;
    trackEl.classList.remove("is-dragging");
    if (viewportEl.hasPointerCapture(gesture.id)) viewportEl.releasePointerCapture(gesture.id);
    const velocity = performance.now() - gesture.time < 100 ? gesture.velocity : 0;
    const projected = gesture.dx + velocity * 160;
    const threshold = Math.min(80, viewportEl.clientWidth * .2);
    if (!cancelled && gesture.horizontal && Math.abs(projected) > threshold) {
      goTo(currentIndex + (projected < 0 ? 1 : -1));
    } else updateUI();
  }
  viewportEl.addEventListener("pointerup", (event) => {
    const tapped = event.pointerType === "touch" && swipe?.horizontal === null
      && event.target.closest(".doc-paper");
    endSwipe();
    if (tapped) openLightbox(currentIndex);
  });
  viewportEl.addEventListener("pointercancel", () => endSwipe(true));
  viewportEl.addEventListener("lostpointercapture", (event) => {
    if (event.target === viewportEl) endSwipe(true);
  });
  viewportEl.addEventListener("click", (event) => {
    if (wasDragged) { event.preventDefault(); event.stopPropagation(); wasDragged = false; }
  }, true);

  // MARK: Координаты точки на скане в долях ширины и высоты
  function imagePoint(x, y) {
    const rect = lbImageEl.getBoundingClientRect();
    return { x: (x - rect.left) / rect.width, y: (y - rect.top) / rect.height };
  }

  // MARK: Сохранение выбранной точки под пальцами или курсором при увеличении
  function setZoom(value, x, y, anchor) {
    const canvas = lbCanvasEl.getBoundingClientRect();
    x ??= canvas.left + canvas.width / 2;
    y ??= canvas.top + canvas.height / 2;
    anchor ??= imagePoint(x, y);
    currentZoom = Math.max(100, Math.min(maxZoom, Math.round(value)));
    $("lbZoomVal").textContent = `${currentZoom}%`;
    const ratio = lbImageEl.naturalWidth / lbImageEl.naturalHeight || .707;
    const baseWidth = Math.min(lbCanvasEl.clientWidth - 32, (lbCanvasEl.clientHeight - 32) * ratio);
    lbImageEl.style.width = `${Math.max(1, baseWidth) * currentZoom / 100}px`;
    lbImageEl.style.cursor = currentZoom > 100 ? "zoom-out" : "zoom-in";
    $("lbZoomOut").disabled = currentZoom === 100;
    $("lbZoomIn").disabled = currentZoom === maxZoom;
    if (currentZoom === 100) {
      lbCanvasEl.scrollTo(0, 0);
    } else {
      const rect = lbImageEl.getBoundingClientRect();
      lbCanvasEl.scrollBy(rect.left + rect.width * anchor.x - x, rect.top + rect.height * anchor.y - y);
    }
  }

  // MARK: Центр и расстояние между пальцами
  function touchPair([a, b]) {
    const x = (a.clientX + b.clientX) / 2;
    const y = (a.clientY + b.clientY) / 2;
    return { x, y, distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) };
  }

  lbCanvasEl.addEventListener("touchstart", (event) => {
    pinch = null;
    if (event.touches.length !== 2) return;
    event.preventDefault();
    tapStart = lastTap = null;
    const { x, y, distance } = touchPair(event.touches);
    pinch = { scale: currentZoom / distance, anchor: imagePoint(x, y) };
  }, { passive: false });

  lbCanvasEl.addEventListener("touchmove", (event) => {
    if (!pinch || event.touches.length !== 2) return;
    event.preventDefault();
    const { x, y, distance } = touchPair(event.touches);
    setZoom(distance * pinch.scale, x, y, pinch.anchor);
  }, { passive: false });

  for (const type of ["touchend", "touchcancel"]) {
    lbCanvasEl.addEventListener(type, () => { pinch = null; });
  }

  lbCanvasEl.addEventListener("wheel", (event) => {
    if (!event.deltaY || event.shiftKey) return;
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode ? 16 : 1);
    setZoom(currentZoom * Math.exp(-delta * .002), event.clientX, event.clientY);
  }, { passive: false });

  // MARK: Загрузка выбранного листа в полноэкранный просмотр
  function setLightboxDoc(index) {
    if (index < 0 || index >= docs.length) return;
    goTo(index);
    const doc = docs[currentIndex];
    $("lbCounter").textContent = `${number(currentIndex + 1)} / ${number(docs.length)}`;
    $("lbTitle").textContent = doc.title;
    lbImageEl.src = doc.image;
    lbImageEl.alt = doc.title;
    $("lbPrev").disabled = currentIndex === 0;
    $("lbNext").disabled = currentIndex === docs.length - 1;
    lastTap = null;
    setZoom(100);
  }

  // MARK: Открытие модального просмотра и изоляция фонового интерфейса
  function openLightbox(index) {
    if (lightboxEl.classList.contains("is-open")) return;
    returnFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
    lightboxEl.inert = false;
    lightboxEl.classList.add("is-open");
    lightboxEl.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    setLightboxDoc(index);
    $("lbClose").focus();
    $("appShell").inert = true;
  }

  // MARK: Закрытие просмотра с восстановлением фокуса
  function closeLightbox() {
    $("appShell").inert = false;
    document.body.style.overflow = previousOverflow;
    if (returnFocus && returnFocus.isConnected && !returnFocus.closest("[inert]")) returnFocus.focus({ preventScroll: true });
    else $("openZoomBtn").focus({ preventScroll: true });
    lightboxEl.classList.remove("is-open");
    lightboxEl.setAttribute("aria-hidden", "true");
    lightboxEl.inert = true;
  }
  lbImageEl.addEventListener("load", () => setZoom(currentZoom));
  window.addEventListener("resize", () => { if (lightboxEl.classList.contains("is-open")) setZoom(currentZoom); });
  $("lbZoomIn").addEventListener("click", () => setZoom(currentZoom + 25));
  $("lbZoomOut").addEventListener("click", () => setZoom(currentZoom - 25));
  $("lbReset").addEventListener("click", () => setZoom(100));
  $("lbClose").addEventListener("click", closeLightbox);
  $("lbPrev").addEventListener("click", () => setLightboxDoc(currentIndex - 1));
  $("lbNext").addEventListener("click", () => setLightboxDoc(currentIndex + 1));
  lbImageEl.addEventListener("dblclick", (event) => {
    if (event.sourceCapabilities?.firesTouchEvents) return;
    setZoom(currentZoom > 100 ? 100 : 200, event.clientX, event.clientY);
  });
  lbImageEl.addEventListener("pointerdown", (event) => {
    tapStart = event.isPrimary && event.pointerType === "touch" ? { x: event.clientX, y: event.clientY, time: performance.now() } : null;
  });
  lbImageEl.addEventListener("pointercancel", () => { tapStart = null; lastTap = null; });
  lbImageEl.addEventListener("pointerup", (event) => {
    if (!tapStart || event.pointerType !== "touch") return;
    const now = performance.now();
    if (now - tapStart.time < 250 && Math.hypot(event.clientX - tapStart.x, event.clientY - tapStart.y) < 12) {
      if (lastTap && now - lastTap.time < 320 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 24) {
        event.preventDefault();
        setZoom(currentZoom > 100 ? 100 : 200, event.clientX, event.clientY);
        lastTap = null;
      } else lastTap = { x: event.clientX, y: event.clientY, time: now };
    } else lastTap = null;
    tapStart = null;
  });

  document.addEventListener("keydown", (event) => {
    if (lightboxEl.classList.contains("is-open")) {
      const actions = { Escape: closeLightbox, ArrowLeft: () => setLightboxDoc(currentIndex - 1), ArrowRight: () => setLightboxDoc(currentIndex + 1), "+": () => setZoom(currentZoom + 25), "=": () => setZoom(currentZoom + 25), "-": () => setZoom(currentZoom - 25), "0": () => setZoom(100) };
      if (actions[event.key]) { event.preventDefault(); actions[event.key](); }
      if (event.key === "Tab") {
        const focusable = Array.from(lightboxEl.querySelectorAll("button:not(:disabled), [tabindex='0']"));
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
      return;
    }
    if (tabsEl.contains(event.target) && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const index = event.key === "Home" ? 0 : event.key === "End" ? docs.length - 1 : (currentIndex + (event.key === "ArrowLeft" ? -1 : 1) + docs.length) % docs.length;
      tabsEl.children[index].click();
      tabsEl.children[index].focus({ preventScroll: true });
    } else if (bookViewEl.contains(event.target) && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
      goTo(currentIndex + (event.key === "ArrowLeft" ? -1 : 1));
    }
  });

  $("copyDetailsBtn").addEventListener("click", async () => {
    const text = cfg.companySummaryText || "ООО «ДиВиСи», УНП 592038984";
    let copied = false;
    try { await navigator.clipboard.writeText(text); copied = true; }
    catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0";
      textarea.readOnly = true;
      document.body.appendChild(textarea);
      textarea.select();
      try { copied = document.execCommand("copy"); } catch { copied = false; }
      textarea.remove();
      $("copyDetailsBtn").focus({ preventScroll: true });
    }
    showToast(copied ? "Реквизиты скопированы" : "Не удалось скопировать. Выделите реквизиты ниже.");
  });

  initMarkup();
  const hashIndex = docs.findIndex((doc) => doc.id === window.location.hash.slice(1));
  goTo(hashIndex >= 0 ? hashIndex : 0);
})();
