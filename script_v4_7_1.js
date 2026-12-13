/**
 * Parth Designs - Portfolio System Core Script
 * Completely Rebuilt for Maximum Performance, SPA Navigation,
 * and Viewport Media Scaling.
 */

document.addEventListener('DOMContentLoaded', () => {

  // Global routing and preloading cache
  const pageCache = {};
  let currentPath = window.location.pathname;

  // Safe storage wrappers to prevent DOMExceptions in file:// or private contexts
  function getSessionItem(key) {
    try { return sessionStorage.getItem(key); } catch (e) { return null; }
  }
  
  function setSessionItem(key, value) {
    try { sessionStorage.setItem(key, value); } catch (e) {}
  }

  function getLocalItem(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function setLocalItem(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }

  // Global animation loop ids for garbage collection
  let mascotRAFId = null;
  let gameLoopId = null;
  let flappyDragonRAFId = null;
  let customCursorQuickToX = null;
  let customCursorQuickToY = null;
  let videoObserver = null;

  /* ==========================================================================
     1. INITIAL LAUNCH & SESSION PRELOADER
     ========================================================================== */
  function isInternalReferrer() {
    const referrer = document.referrer;
    if (!referrer) return false;
    try {
      const refUrl = new URL(referrer);
      const curUrl = new URL(window.location.href);
      if (refUrl.hostname === curUrl.hostname && refUrl.protocol === curUrl.protocol) {
        if (curUrl.protocol === 'file:') {
          const refPath = refUrl.pathname.toLowerCase();
          return refPath.includes('index.html') || 
                 refPath.includes('projects.html') || 
                 refPath.includes('case-study/') ||
                 refPath.includes('nudge-portfolio') ||
                 refPath.includes('archive');
        }
        return true;
      }
    } catch (e) {
      const refLower = referrer.toLowerCase();
      return refLower.includes('index.html') || 
             refLower.includes('projects.html') || 
             refLower.includes('case-study/');
    }
    return false;
  }

  function initPreloader() {
    const preloader = document.getElementById('preloader');
    if (!preloader) return;

    // Check if user has already loaded the site in this session
    const preloaderCompleted = getSessionItem('preloader_completed');
    const isInternalNav = window.location.search.includes('internal_nav=true') || 
                          window.location.hash.includes('internal_nav=true') ||
                          isInternalReferrer();
    
    const isFile = window.location.protocol === 'file:';
    if (preloaderCompleted === 'true' || isInternalNav || isFile) {
      // Immediate reveal without blocking or delays
      preloader.classList.add('loaded');
      document.body.classList.remove('is-loading');
      setSessionItem('preloader_completed', 'true');
      if (preloader.parentNode) {
        preloader.parentNode.removeChild(preloader);
      }
      return;
    }

    // First visit: lock scrolling and show loader screen
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.classList.add('is-loading');

    const preloaderBar = preloader.querySelector('.preloader-bar');
    const preloaderPct = preloader.querySelector('.preloader-percentage');
    
    // Only track critical above-the-fold assets to prevent blocking initial load
    const criticalImages = Array.from(document.querySelectorAll('img.critical-asset'));
    const totalCritical = criticalImages.length;
    let loadedCount = 0;
    
    // Safety fallback timeout: hide preloader after 4 seconds max
    const fallbackTimeout = setTimeout(completePreload, 4000);

    function updateProgress() {
      if (totalCritical === 0) {
        completePreload();
        return;
      }
      
      const pct = Math.min(100, Math.round((loadedCount / totalCritical) * 100));
      if (preloaderBar) preloaderBar.style.width = `${pct}%`;
      if (preloaderPct) preloaderPct.textContent = `${pct}%`;

      const statusTextEl = preloader.querySelector('.preloader-status-text');
      if (statusTextEl) {
        if (pct < 25) {
          statusTextEl.textContent = 'Preparing the workspace...';
        } else if (pct < 50) {
          statusTextEl.textContent = 'Gathering sticker collection...';
        } else if (pct < 75) {
          statusTextEl.textContent = 'Tuning custom cursors...';
        } else if (pct < 99) {
          statusTextEl.textContent = 'Polishing illustrations...';
        } else {
          statusTextEl.textContent = 'Workspace ready!';
        }
      }

      if (loadedCount >= totalCritical) {
        completePreload();
      }
    }

    function completePreload() {
      clearTimeout(fallbackTimeout);
      if (!preloader.classList.contains('loaded')) {
        preloader.classList.add('loaded');
        document.body.classList.remove('is-loading');
        document.documentElement.style.overflow = '';
        document.body.style.overflow = '';
        
        setSessionItem('preloader_completed', 'true');
        
        // Force scroll-spy coordinates and timeline recalculations
        window.dispatchEvent(new Event('resize'));
        
        setTimeout(() => {
          if (preloader.parentNode) {
            preloader.parentNode.removeChild(preloader);
          }
        }, 800);
      }
    }

    if (totalCritical === 0) {
      updateProgress();
    } else {
      criticalImages.forEach(img => {
        if (img.complete) {
          loadedCount++;
          updateProgress();
        } else {
          // Attempt high-performance background decode
          if (typeof img.decode === 'function') {
            img.decode()
              .then(() => {
                loadedCount++;
                updateProgress();
              })
              .catch(() => {
                loadedCount++;
                updateProgress();
              });
          } else {
            img.addEventListener('load', () => { loadedCount++; updateProgress(); });
            img.addEventListener('error', () => { loadedCount++; updateProgress(); });
          }
        }
      });
    }
  }

  /* ==========================================================================
     2. VANILLA SPA ROUTER (AJAX CLIENT-SIDE NAVIGATION)
     ========================================================================== */
  function initRouter() {
    // Intercept navigation clicks
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a');
      if (!link) return;

      const href = link.getAttribute('href');
      
      // Filter for internal pages (no hashes, same origin, local .html references)
      if (
        href && 
        !href.startsWith('#') && 
        !href.includes('#') && 
        !href.startsWith('mailto:') && 
        !href.startsWith('tel:') && 
        link.target !== '_blank' &&
        link.hostname === window.location.hostname
      ) {
        e.preventDefault();
        navigate(link.href);
      }
    });

    // Handle hover prefetching to make transitions instant
    document.addEventListener('mouseover', (e) => {
      const link = e.target.closest('a');
      if (!link) return;

      const href = link.getAttribute('href');
      if (
        href && 
        !href.startsWith('#') && 
        !href.includes('#') && 
        !href.startsWith('mailto:') && 
        !href.startsWith('tel:') && 
        link.target !== '_blank' &&
        link.hostname === window.location.hostname
      ) {
        prefetchPage(link.href);
      }
    }, { passive: true });

    document.addEventListener('touchstart', (e) => {
      const link = e.target.closest('a');
      if (!link) return;

      const href = link.getAttribute('href');
      if (
        href && 
        !href.startsWith('#') && 
        !href.includes('#') && 
        link.target !== '_blank' &&
        link.hostname === window.location.hostname
      ) {
        prefetchPage(link.href);
      }
    }, { passive: true });

    // Handle browser back/forward buttons
    window.addEventListener('popstate', () => {
      navigate(window.location.href, false);
    });
  }

  function resolveRelativePaths(container, baseUrl) {
    if (!container) return;

    // Resolve images
    container.querySelectorAll('img').forEach(img => {
      const src = img.getAttribute('src');
      if (src && !src.startsWith('http') && !src.startsWith('data:') && !src.startsWith('/')) {
        img.src = new URL(src, baseUrl).href;
      }
    });

    // Resolve videos
    container.querySelectorAll('video').forEach(video => {
      const src = video.getAttribute('src');
      if (src && !src.startsWith('http') && !src.startsWith('/')) {
        video.src = new URL(src, baseUrl).href;
      }
      const dataSrc = video.getAttribute('data-src');
      if (dataSrc && !dataSrc.startsWith('http') && !dataSrc.startsWith('/')) {
        video.setAttribute('data-src', new URL(dataSrc, baseUrl).href);
      }
    });

    // Resolve internal links
    container.querySelectorAll('a').forEach(a => {
      const href = a.getAttribute('href');
      if (href && !href.startsWith('http') && !href.startsWith('mailto:') && !href.startsWith('tel:') && !href.startsWith('#') && !href.startsWith('/')) {
        a.href = new URL(href, baseUrl).href;
      }
    });
  }

  function prefetchPage(url) {
    if (pageCache[url]) return;

    fetch(url, { cache: 'no-store' })
      .then(res => res.text())
      .then(html => {
        pageCache[url] = html;
        
        // Parse prefetched page to cache its critical above-the-fold images in browser memory
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const container = doc.getElementById('app-container');
        if (container) {
          resolveRelativePaths(container, url);
          container.querySelectorAll('img.critical-asset').forEach(img => {
            const preloadImg = new Image();
            preloadImg.src = img.src;
          });
        }
      })
      .catch(err => console.warn("Page prefetch failed:", err));
  }

  function navigate(url, pushState = true) {
    // Fade out active page content
    document.body.classList.add('page-transitioning');

    const handlePageLoad = (html) => {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      
      const newAppContainer = doc.getElementById('app-container');
      const currentAppContainer = document.getElementById('app-container');

      if (newAppContainer && currentAppContainer) {
        // Resolve relative paths in the new container elements using destination URL as base
        resolveRelativePaths(newAppContainer, url);

        // Swap workspace elements in DOM
        currentAppContainer.innerHTML = newAppContainer.innerHTML;
        
        // Sync document titles
        document.title = doc.title;

        // Sync body classes safely (handles layout dark themes, etc.) without wiping transition states
        const newBodyClasses = Array.from(doc.body.classList);
        document.body.className = '';
        newBodyClasses.forEach(cls => {
          if (cls !== 'is-loading') {
            document.body.classList.add(cls);
          }
        });
        document.body.classList.add('page-transitioning');

        // Update URL state
        if (pushState) {
          history.pushState(null, '', url);
        }

        currentPath = window.location.pathname;

        // Clean up previous page animations and re-init new page states
        cleanupPage();
        initPage(currentPath);

        // Fade new page in
        setTimeout(() => {
          document.body.classList.remove('page-transitioning');
          window.scrollTo(0, 0);
          window.dispatchEvent(new Event('resize'));
          // Force GSAP ScrollTrigger to recalculate positioning offsets
          if (typeof ScrollTrigger !== 'undefined') {
            ScrollTrigger.refresh();
          }
        }, 50);
      } else {
        // Fallback: hard load if container not found
        const separator = url.includes('?') ? '&' : '?';
        window.location.href = url + separator + 'internal_nav=true';
      }
    };

    if (pageCache[url]) {
      // Load instantly from memory cache
      setTimeout(() => {
        handlePageLoad(pageCache[url]);
      }, 150); // Matches CSS transition delay
    } else {
      // Fetch on demand
      fetch(url, { cache: 'no-store' })
        .then(res => res.text())
        .then(html => {
          pageCache[url] = html;
          handlePageLoad(html);
        })
        .catch(() => {
          const separator = url.includes('?') ? '&' : '?';
          window.location.href = url + separator + 'internal_nav=true';
        });
    }
  }

  /* ==========================================================================
     3. COMPONENT LIFECYCLE MANAGEMENT
     ========================================================================== */
  const prefersReducedMotion = () =>
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isTouchDevice = () =>
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none) and (pointer: coarse)').matches;

  function getScaleFactor(el) {
    if (!el) return 1;
    const inner = el.closest('.scale-inner');
    if (inner && inner.dataset.scaleFactor) {
      const f = parseFloat(inner.dataset.scaleFactor);
      return Number.isFinite(f) && f > 0 ? f : 1;
    }
    return 1;
  }

  function ensureScaleStage(el) {
    if (!el || !el.parentNode) return null;
    if (el.parentNode.classList && el.parentNode.classList.contains('scale-inner')) {
      return {
        stage: el.parentNode.parentNode,
        inner: el.parentNode
      };
    }
    const stage = document.createElement('div');
    stage.className = 'scale-stage';
    const inner = document.createElement('div');
    inner.className = 'scale-inner';
    el.parentNode.insertBefore(stage, el);
    inner.appendChild(el);
    stage.appendChild(inner);
    return { stage, inner };
  }

  function getInnerWidth(container) {
    if (!container) return window.innerWidth;
    const cs = getComputedStyle(container);
    const padL = parseFloat(cs.paddingLeft) || 0;
    const padR = parseFloat(cs.paddingRight) || 0;
    return Math.max(0, container.clientWidth - padL - padR);
  }

  function setScaledElement(el, refWidth, { hostEl = null, hostClass = '', minWidth = 0, forceUnscaled = false } = {}) {
    if (!el) return 1;
    const pair = ensureScaleStage(el);
    if (!pair) return 1;
    const { stage, inner } = pair;
    const measureParent = stage.parentElement;
    const availW = getInnerWidth(measureParent);

    const shouldScale = !forceUnscaled && availW > 0 && availW < refWidth && (minWidth === 0 || window.innerWidth <= minWidth);

    if (!shouldScale) {
      stage.classList.remove('is-scaled-stage');
      stage.style.width = '';
      stage.style.height = '';
      inner.style.width = '';
      inner.style.transform = '';
      inner.style.transformOrigin = '';
      inner.dataset.scaleFactor = '1';
      el.classList.remove('is-scaled');
      if (hostEl && hostClass) hostEl.classList.remove(hostClass);
      return 1;
    }

    const scale = Math.min(1, availW / refWidth);
    el.classList.add('is-scaled');
    if (hostEl && hostClass) hostEl.classList.add(hostClass);
    stage.classList.add('is-scaled-stage');
    inner.style.width = `${refWidth}px`;
    inner.style.transformOrigin = 'top left';
    inner.style.transform = `scale(${scale})`;
    inner.dataset.scaleFactor = String(scale);

    // Measure unscaled height after width/class changes settle
    const naturalH = inner.offsetHeight;
    stage.style.width = `${Math.round(refWidth * scale)}px`;
    stage.style.height = `${Math.round(naturalH * scale)}px`;
    return scale;
  }

  function scaleArcadeLightbox() {
    const frame = document.querySelector('.arcade-cabinet-frame');
    if (!frame) return;
    frame.style.transform = '';
    const vw = window.innerWidth - 48;
    const vh = window.innerHeight - 56;
    const fw = frame.offsetWidth || 480;
    const fh = frame.offsetHeight || 680;
    const scale = Math.min(1, vw / fw, vh / fh);
    if (scale < 0.999) {
      frame.style.transform = `scale(${scale})`;
    }
  }

  let scalingListenerBound = false;
  function applyProportionalScaling() {
    // 1. Ruler Navigation (single-row 3-column desktop bar scaled cleanly below 1020px)
    const rulerNav = document.querySelector('.ruler-nav');
    const navContent = document.querySelector('.ruler-nav .nav-content');
    if (rulerNav && navContent) {
      const navScale = setScaledElement(navContent, 1020, { hostEl: rulerNav, hostClass: 'is-scaled-nav' });
      if (navScale < 0.999) {
        rulerNav.style.height = `${Math.max(44, Math.round(70 * navScale))}px`;
      } else {
        rulerNav.style.height = '';
      }
      document.documentElement.style.setProperty('--nav-height', `${rulerNav.offsetHeight}px`);
    }

    // 2. Hero composition (1380px reference width)
    const heroSection = document.getElementById('hero');
    const heroContainer = document.querySelector('.hero-container');
    if (heroSection && heroContainer) {
      setScaledElement(heroContainer, 1380, { hostEl: heroSection, hostClass: 'has-scaled-hero' });
    }

    // 3. About composition (940px reference width)
    const aboutSection = document.getElementById('about');
    const aboutContainer = document.querySelector('.about-container');
    if (aboutSection && aboutContainer) {
      setScaledElement(aboutContainer, 940, { hostEl: aboutSection, hostClass: 'has-scaled-about' });
    }

    // 4. Work header ("explore my work" + "Hardwork.")
    const workHeader = document.querySelector('.work-header-content');
    if (workHeader) {
      setScaledElement(workHeader, 1040);
    }

    // 5. Project folders: sticky stacking on >=1025px, proportionally scaled 2-col desktop folders on <=1024px
    const isFolderScaledView = window.innerWidth <= 1024;
    document.querySelectorAll('.project-folder').forEach(folder => {
      setScaledElement(folder, 1060, { forceUnscaled: !isFolderScaledView });
    });
    const workMoreBtn = document.querySelector('.work-more-btn-wrap');
    if (workMoreBtn) {
      setScaledElement(workMoreBtn, 760, { forceUnscaled: !isFolderScaledView });
    }

    // 6. Current Quests (4-column desktop sticky-note row)
    const questsSection = document.getElementById('quests');
    const questsContainer = document.querySelector('.quests-container');
    if (questsSection && questsContainer) {
      setScaledElement(questsContainer, 1140, { hostEl: questsSection, hostClass: 'has-scaled-quests' });
    }

    // 7. Cursor Dodge cabinet
    const gameSection = document.getElementById('game');
    const gameBox = document.querySelector('.game-box-wrapper');
    if (gameSection && gameBox) {
      setScaledElement(gameBox, 780, { hostEl: gameSection, hostClass: 'has-scaled-game' });
    }

    // 8. Projects Archive 2-col gallery + single-row list
    const archiveGallery = document.querySelector('.archive-gallery-section');
    if (archiveGallery) {
      setScaledElement(archiveGallery, 1020);
    }
    const playgroundArchive = document.querySelector('.playground-archive-section');
    if (playgroundArchive) {
      setScaledElement(playgroundArchive, 1020);
    }

    // 9. Case-study composed sections
    const nlHero = document.querySelector('.case-study-hero');
    if (nlHero && nlHero.querySelector('.notes-grid')) {
      setScaledElement(nlHero, 1040);
    }
    const csFooterNav = document.querySelector('.case-study-footer-nav');
    if (csFooterNav) {
      setScaledElement(csFooterNav, 760);
    }
    const arcadeSpecSheet = document.querySelector('.arcade-spec-sheet');
    if (arcadeSpecSheet) {
      setScaledElement(arcadeSpecSheet, 1080);
    }
    const manualClipboard = document.querySelector('.manual-clipboard');
    if (manualClipboard) {
      setScaledElement(manualClipboard, 1080);
    }
    const illWrapper = document.querySelector('.illustrations-visual-wrapper');
    if (illWrapper) {
      setScaledElement(illWrapper, 1060);
    }
    const posterGrid = document.getElementById('grid-posters');
    if (posterGrid) {
      setScaledElement(posterGrid, 1060);
    }

    // 10. Matchbox Contact section (shared across all pages)
    const contactSection = document.getElementById('contact');
    const matchboxContainer = document.querySelector('.matchbox-container');
    if (contactSection && matchboxContainer) {
      setScaledElement(matchboxContainer, 740, { hostEl: contactSection, hostClass: 'has-scaled-contact' });
    }

    // 11. Arcade modal if open
    const arcadeLightbox = document.getElementById('arcade-lightbox');
    if (arcadeLightbox && arcadeLightbox.classList.contains('active')) {
      scaleArcadeLightbox();
    }
  }

  function initProportionalScaling() {
    applyProportionalScaling();
    if (!scalingListenerBound) {
      scalingListenerBound = true;
      let resizeRaf = null;
      window.addEventListener('resize', () => {
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
          applyProportionalScaling();
          if (typeof ScrollTrigger !== 'undefined') {
            ScrollTrigger.refresh();
          }
        });
      }, { passive: true });

      window.addEventListener('load', () => {
        applyProportionalScaling();
        if (typeof ScrollTrigger !== 'undefined') {
          ScrollTrigger.refresh();
        }
      }, { once: true });

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          applyProportionalScaling();
          if (typeof ScrollTrigger !== 'undefined') {
            ScrollTrigger.refresh();
          }
        });
      }
    }
  }

  function initPage(path) {
    const isHome = path.endsWith('/') || path.endsWith('index.html') || (!path.includes('projects.html') && !path.includes('case-study/'));
    const isProjects = path.includes('projects.html');
    const isCaseStudy = path.includes('case-study/');

    // Apply proportional scaling before scroll-spy & GSAP calculate coordinates
    initProportionalScaling();

    // Custom hand-drawn cursor pointer move
    initCursor();

    // Viewport-bound lazy video observer
    initLazyVideos();

    // Context-dependent initializations
    if (isHome) {
      initDraggables();
      initScrollSpy();
      initGSAPReveals(true);
      initGame();
      initMascot();
      initMatchstick();
      initPosterLab();
    } else if (isProjects) {
      initScrollSpy();
      initGSAPReveals(false);
      initRatingDropdowns();
    } else if (isCaseStudy) {
      initScrollSpy();
      initGSAPReveals(false);
      initMatchstick(); // Striker present at case-study footers
      if (path.includes('illustrations.html')) {
        initIllustrationsDesk();
      } else if (path.includes('flappy-dragon.html')) {
        initFlappyDragonGame();
      }
    }

    // Re-sync heights once initial components mount
    applyProportionalScaling();
  }

  function cleanupPage() {
    // 1. Destroy all ScrollTrigger animations to prevent memory leaks
    if (typeof ScrollTrigger !== 'undefined') {
      ScrollTrigger.getAll().forEach(trigger => trigger.kill());
    }

    // 2. Kill mascot frame loops
    if (mascotRAFId) {
      cancelAnimationFrame(mascotRAFId);
      mascotRAFId = null;
    }

    // 3. Kill dodge game drawing loop
    if (gameLoopId) {
      cancelAnimationFrame(gameLoopId);
      gameLoopId = null;
    }

    // Kill flappy dragon arcade loop
    if (flappyDragonRAFId) {
      cancelAnimationFrame(flappyDragonRAFId);
      flappyDragonRAFId = null;
    }

    // 4. Disconnect viewport video observer
    if (videoObserver) {
      videoObserver.disconnect();
      videoObserver = null;
    }

    // 5. Clean up any active intervals/timers in dodge game
    const startBtn = document.getElementById('game-start-btn');
    if (startBtn) {
      // Clone game button to purge all inline event listeners bound on previous render
      const newBtn = startBtn.cloneNode(true);
      if (startBtn.parentNode) {
        startBtn.parentNode.replaceChild(newBtn, startBtn);
      }
    }
  }

  /* ==========================================================================
     4. COMPONENT MOUNT DEFINITIONS
     ========================================================================== */

  // CUSTOM CURSOR
  let customCursorInitialized = false;
  function initCursor() {
    const cursor = document.getElementById('custom-cursor');
    if (!cursor) return;

    if (isTouchDevice()) {
      cursor.style.display = 'none';
      return;
    }

    if (!customCursorInitialized) {
      customCursorInitialized = true;

      // Keep hidden until real mouse movement occurs so it never sits at (0,0)
      gsap.set(cursor, { x: -100, y: -100, opacity: 0 });

      // Snappy QuickTo hooks
      customCursorQuickToX = gsap.quickTo(cursor, "x", { duration: 0.02, ease: "power2.out" });
      customCursorQuickToY = gsap.quickTo(cursor, "y", { duration: 0.02, ease: "power2.out" });

      // Track mouse coordinates
      document.addEventListener('pointermove', (e) => {
        if (e.pointerType && e.pointerType !== 'mouse') {
          cursor.style.opacity = '0';
          return;
        }
        cursor.style.opacity = '1';
        customCursorQuickToX(e.clientX);
        customCursorQuickToY(e.clientY);
      });

      // Event delegation for hover states to prevent registering duplicate listeners or memory leaks on navigation
      document.addEventListener('mouseover', (e) => {
        if (isTouchDevice()) return;
        const hoverable = e.target.closest('a, button, .draggable-item, .stamp-pad-area, .btn, .custom-slider');
        if (hoverable) {
          gsap.to(cursor, { scale: 1.5, duration: 0.2, overwrite: "auto" });
        } else {
          gsap.to(cursor, { scale: 1, duration: 0.2, overwrite: "auto" });
        }
      });

      // 360 Degree spin rotation micro-animation on mouse clicks
      const cursorVisual = cursor.querySelector('.cursor-visual');
      document.addEventListener('pointerdown', (e) => {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        if (cursorVisual && !prefersReducedMotion()) {
          gsap.to(cursorVisual, { rotation: "+=360", duration: 0.3, ease: "power1.inOut", overwrite: "auto" });
        }
      });
    }
  }

  // VIEWPORT-BOUND LAZY VIDEOS
  function initLazyVideos() {
    const lazyVideos = document.querySelectorAll('video[data-src]');
    if (lazyVideos.length === 0) return;

    videoObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        const video = entry.target;
        const dataSrc = video.getAttribute('data-src');

        if (entry.isIntersecting) {
          if (!video.src || video.src === '') {
            video.src = dataSrc;
          }
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      });
    }, { threshold: 0.1 });

    lazyVideos.forEach(video => videoObserver.observe(video));
  }

  // DRAGGABLE DESKTOP ITEMS (STICKERS & NOTES)
  function initDraggables() {
    const draggables = document.querySelectorAll('.draggable-item');
    let topZIndex = 50;

    if (draggables.length && !document.body.dataset.starTapDismissBound) {
      document.body.dataset.starTapDismissBound = 'true';
      document.addEventListener('pointerdown', (e) => {
        if (!e.target.closest('.sticker-star')) {
          document.querySelectorAll('.sticker-star.is-tapped').forEach(s => s.classList.remove('is-tapped'));
        }
      });
    }

    draggables.forEach(item => {
      let randomRotation = (Math.random() - 0.5) * 8;
      if (item.classList.contains('note-pink')) {
        randomRotation = 8.5 + (Math.random() - 0.5) * 3;
      }
      item.style.transform = `rotate(${randomRotation}deg)`;

      let isDragging = false;
      let startX, startY;
      let initialLeft, initialTop;
      let activeScale = 1;
      let movedDistance = 0;

      // Stop pointer events from bubbling up and triggering drag behavior on interactive list items
      item.querySelectorAll('input[type="checkbox"], label').forEach(el => {
        el.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
        });
      });

      item.addEventListener('pointerdown', (e) => {
        if (e.target.tagName.toLowerCase() === 'input' && e.target.type === 'checkbox') return;
        if (e.target.tagName.toLowerCase() === 'label') return;

        topZIndex++;
        item.style.zIndex = topZIndex;
        isDragging = true;
        item.classList.add('dragging');

        startX = e.clientX;
        startY = e.clientY;
        initialLeft = item.offsetLeft;
        initialTop = item.offsetTop;
        activeScale = getScaleFactor(item);
        movedDistance = 0;

        document.addEventListener('pointermove', drag);
        document.addEventListener('pointerup', stopDrag);
        document.addEventListener('pointercancel', stopDrag);

        document.body.style.userSelect = 'none';
        document.body.style.cursor = 'grabbing';
      });

      function drag(e) {
        if (!isDragging) return;
        const rawDx = e.clientX - startX;
        const rawDy = e.clientY - startY;
        movedDistance = Math.max(movedDistance, Math.hypot(rawDx, rawDy));

        const dx = rawDx / activeScale;
        const dy = rawDy / activeScale;

        item.style.left = `${initialLeft + dx}px`;
        item.style.top = `${initialTop + dy}px`;
      }

      function stopDrag() {
        if (!isDragging) return;
        isDragging = false;
        item.classList.remove('dragging');

        document.removeEventListener('pointermove', drag);
        document.removeEventListener('pointerup', stopDrag);
        document.removeEventListener('pointercancel', stopDrag);

        document.body.style.userSelect = '';
        document.body.style.cursor = '';

        if (movedDistance < 6 && item.classList.contains('sticker-star')) {
          item.classList.toggle('is-tapped');
        }
      }
    });
  }

  function initPosterLab() {
    const posters = document.querySelectorAll('.studio-print-wall .poster-item:not(.placeholder-card)');
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxTitle = document.getElementById('lightbox-title');
    const lightboxDate = document.getElementById('lightbox-date');
    const lightboxClose = document.getElementById('lightbox-close-btn');
    if (!posters.length || !lightbox || !lightboxImg) return;

    posters.forEach(poster => {
      poster.style.cursor = 'pointer';
      poster.addEventListener('click', () => {
        const src = poster.getAttribute('data-src');
        const title = poster.getAttribute('data-title');
        const date = poster.getAttribute('data-date');
        if (src) {
          lightboxImg.src = src;
          if (lightboxTitle) lightboxTitle.textContent = title || 'Poster Design';
          if (lightboxDate) lightboxDate.textContent = date || '2026';
          lightbox.classList.add('active');
        }
      });
    });

    if (lightboxClose) {
      lightboxClose.addEventListener('click', () => {
        lightbox.classList.remove('active');
      });
    }

    lightbox.addEventListener('click', (e) => {
      lightbox.classList.remove('active');
    });
  }

  function initIllustrationsDesk() {
    const items = document.querySelectorAll('.desk-item.desk-art');
    const board = document.querySelector('.desk-board');
    if (!items.length || !board) return;

    // Database of 14 illustrations (scanned archive matching the physical objects)
    const illustrationData = [
      { id: 1, title: "Cyberpunk Nomad", date: "Jan 2026", src: "../assets/illustration1.webp" },
      { id: 2, title: "Illustration 2", date: "Dec 2025", src: "../assets/illustration2.webp" },
      { id: 3, title: "Illustration 3", date: "Feb 2026", src: "../assets/illustration3.webp" },
      { id: 4, title: "Frog Mascot Sticker", date: "Jan 2026", src: "../assets/avatar_sticker.webp" },
      { id: 5, title: "Illustration 4", date: "Feb 2026", src: "../assets/illustration4.webp" },
      { id: 6, title: "Illustration 6", date: "Sep 2025", src: "../assets/illustration6.webp" },
      { id: 7, title: "Illustration 7", date: "Feb 2026", src: "../assets/illustration7.webp" },
      { id: 8, title: "Illustration 8", date: "Jan 2026", src: "../assets/illustration8.webp" },
      { id: 9, title: "Illustration 9", date: "Feb 2025", src: "../assets/illustration9.webp" },
      { id: 10, title: "Illustration 10", date: "Nov 2025", src: "../assets/illustration10.webp" },
      { id: 11, title: "Illustration 11", date: "May 2025", src: "../assets/illustration11.webp" },
      { id: 12, title: "Illustration 12", date: "Mar 2026", src: "../assets/illustration12.webp" },
      { id: 13, title: "Illustration 13", date: "Feb 2025", src: "../assets/illustration13.webp" },
      { id: 14, title: "Illustration 14", date: "Apr 2025", src: "../assets/illustration14.webp" }
    ];

    items.forEach(item => {
      item.style.cursor = 'pointer';

      // Open Lightbox directly on Click
      item.addEventListener('click', () => {
        const artId = item.getAttribute('data-id');
        if (artId) {
          openArtLightbox(artId);
        }
      });
    });

    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxTitle = document.getElementById('lightbox-title');
    const lightboxDate = document.getElementById('lightbox-date');
    const lightboxClose = document.getElementById('lightbox-close-btn');

    function openArtLightbox(id) {
      const art = illustrationData.find(item => item.id === parseInt(id));
      if (art) {
        openLightbox(art.src, art.title, art.date);
      }
    }

    function openLightbox(src, title, date) {
      lightboxImg.src = src;
      lightboxTitle.textContent = title;
      lightboxDate.textContent = date;
      lightbox.classList.add('active');
    }

    if (lightboxClose) {
      lightboxClose.addEventListener('click', () => {
        lightbox.classList.remove('active');
      });
    }

    if (lightbox) {
      lightbox.addEventListener('click', (e) => {
        lightbox.classList.remove('active');
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (lightbox && lightbox.classList.contains('active')) {
          lightbox.classList.remove('active');
        }
      }
    });
  }

  // FLAPPY DRAGON retro arcade canvas game
  function initFlappyDragonGame() {
    const launchBtn = document.getElementById('launch-arcade-btn');
    const lightbox = document.getElementById('arcade-lightbox');
    const closeBtn = document.getElementById('arcade-close-btn');
    const flyBtn = document.getElementById('arcade-fly-btn');
    const canvas = document.getElementById('flappy-game-canvas');
    if (!launchBtn || !lightbox || !closeBtn || !canvas) return;

    const ctx = canvas.getContext('2d');
    const startOverlay = document.getElementById('game-start-overlay');
    const gameOverOverlay = document.getElementById('game-over-overlay');
    const finalScoreSpan = document.getElementById('final-score');

    // High score management
    let highscore = parseInt(getLocalItem('flappy_dragon_highscore') || '0');
    updateHighScoreDisplay(highscore);

    // Game state
    const STATE_START = 0;
    const STATE_PLAYING = 1;
    const STATE_GAMEOVER = 2;
    let gameState = STATE_START;

    // Game constants
    const CANVAS_WIDTH = 400;
    const CANVAS_HEIGHT = 500;
    const GRAVITY = 0.42;
    const JUMP_FORCE = -6.5;
    const PIPE_SPEED = 2.5;
    const PIPE_SPAWN_INTERVAL = 110; // frames
    const PIPE_GAP = 135;

    // Dragon object
    const dragon = {
      x: 80,
      y: 200,
      width: 38,
      height: 28,
      velocity: 0,
      rotation: 0,
      flapFrame: 0,

      update() {
        this.velocity += GRAVITY;
        this.y += this.velocity;

        // Ground collision
        const groundY = CANVAS_HEIGHT - 40;
        if (this.y + this.height / 2 >= groundY) {
          this.y = groundY - this.height / 2;
          this.velocity = 0;
          endGame();
        }

        // Ceiling collision
        if (this.y - this.height / 2 < 0) {
          this.y = this.height / 2;
          this.velocity = 0;
        }

        // Rotation based on velocity
        this.rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 8, this.velocity * 0.06));

        // wing bob flap frame
        if (frameCount % 6 === 0) {
          this.flapFrame = (this.flapFrame + 1) % 4;
        }
      },

      jump() {
        this.velocity = JUMP_FORCE;
      },

      draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);

        // Draw Cute 8-bit style Green Dragon using block paths
        ctx.fillStyle = '#4CAF50'; // main green body
        ctx.fillRect(-18, -12, 34, 24);

        // Underbelly yellow
        ctx.fillStyle = '#FFEB3B';
        ctx.fillRect(-10, 4, 18, 8);

        // Snout
        ctx.fillStyle = '#388E3C';
        ctx.fillRect(10, -4, 10, 16);

        // Eye
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(8, -8, 6, 6);
        ctx.fillStyle = '#000000';
        ctx.fillRect(12, -8, 2, 4);

        // Red spikes on back
        ctx.fillStyle = '#FF5722';
        ctx.fillRect(-22, -8, 4, 4);
        ctx.fillRect(-22, 0, 4, 4);
        ctx.fillRect(-18, -16, 4, 4);

        // Wing bob flap animation (orange wings)
        ctx.fillStyle = '#FF9800';
        if (this.flapFrame === 0 || this.flapFrame === 2) {
          // Wing Up
          ctx.fillRect(-14, -22, 12, 12);
        } else if (this.flapFrame === 1) {
          // Wing Neutral
          ctx.fillRect(-16, -14, 12, 10);
        } else {
          // Wing Down
          ctx.fillRect(-14, -4, 12, 12);
        }

        ctx.restore();
      },

      reset() {
        this.y = 200;
        this.velocity = 0;
        this.rotation = 0;
      }
    };

    // Obstacles (Pipes)
    let pipes = [];
    let frameCount = 0;
    let score = 0;

    function spawnPipe() {
      // Min pipe height
      const minHeight = 50;
      const maxHeight = CANVAS_HEIGHT - PIPE_GAP - 40 - minHeight;
      const topHeight = Math.floor(Math.random() * (maxHeight - minHeight)) + minHeight;
      const bottomHeight = CANVAS_HEIGHT - topHeight - PIPE_GAP - 40;

      pipes.push({
        x: CANVAS_WIDTH,
        topHeight: topHeight,
        bottomHeight: bottomHeight,
        width: 60,
        passed: false
      });
    }

    function updatePipes() {
      if (frameCount % PIPE_SPAWN_INTERVAL === 0) {
        spawnPipe();
      }

      for (let i = pipes.length - 1; i >= 0; i--) {
        const pipe = pipes[i];
        pipe.x -= PIPE_SPEED;

        // Collision Check
        if (
          dragon.x + dragon.width / 2 > pipe.x &&
          dragon.x - dragon.width / 2 < pipe.x + pipe.width
        ) {
          // Check top pipe collision
          if (dragon.y - dragon.height / 2 < pipe.topHeight) {
            endGame();
          }
          // Check bottom pipe collision
          const bottomPipeTopY = CANVAS_HEIGHT - 40 - pipe.bottomHeight;
          if (dragon.y + dragon.height / 2 > bottomPipeTopY) {
            endGame();
          }
        }

        // Score Check
        if (!pipe.passed && pipe.x + pipe.width / 2 < dragon.x) {
          pipe.passed = true;
          score++;
          if (score > highscore) {
            highscore = score;
            setLocalItem('flappy_dragon_highscore', highscore.toString());
            updateHighScoreDisplay(highscore);
          }
        }

        // Remove offscreen pipes
        if (pipe.x + pipe.width < 0) {
          pipes.splice(i, 1);
        }
      }
    }

    function drawPipes() {
      pipes.forEach(pipe => {
        ctx.fillStyle = '#2E7D32'; // dark green outline border
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#1A1A1A';

        // Draw top pipe
        ctx.fillRect(pipe.x, 0, pipe.width, pipe.topHeight);
        ctx.strokeRect(pipe.x, -4, pipe.width, pipe.topHeight + 4);
        // Lip
        ctx.fillStyle = '#4CAF50';
        ctx.fillRect(pipe.x - 4, pipe.topHeight - 24, pipe.width + 8, 24);
        ctx.strokeRect(pipe.x - 4, pipe.topHeight - 24, pipe.width + 8, 24);

        // Draw bottom pipe
        const bottomPipeTopY = CANVAS_HEIGHT - 40 - pipe.bottomHeight;
        ctx.fillStyle = '#2E7D32';
        ctx.fillRect(pipe.x, bottomPipeTopY, pipe.width, pipe.bottomHeight);
        ctx.strokeRect(pipe.x, bottomPipeTopY, pipe.width, pipe.bottomHeight + 4);
        // Lip
        ctx.fillStyle = '#4CAF50';
        ctx.fillRect(pipe.x - 4, bottomPipeTopY, pipe.width + 8, 24);
        ctx.strokeRect(pipe.x - 4, bottomPipeTopY, pipe.width + 8, 24);
      });
    }

    function drawBackground() {
      // Sky blue
      ctx.fillStyle = '#87CEEB';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Clouds (retro style)
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(40, 60, 50, 16);
      ctx.fillRect(60, 48, 40, 20);
      ctx.fillRect(240, 90, 70, 20);
      ctx.fillRect(260, 76, 50, 20);

      // City outline shadow
      ctx.fillStyle = '#7EC0EE';
      ctx.fillRect(0, CANVAS_HEIGHT - 90, CANVAS_WIDTH, 50);
      ctx.fillRect(30, CANVAS_HEIGHT - 130, 40, 40);
      ctx.fillRect(120, CANVAS_HEIGHT - 110, 50, 20);
      ctx.fillRect(280, CANVAS_HEIGHT - 140, 45, 50);

      // Floor ground
      const groundY = CANVAS_HEIGHT - 40;
      ctx.fillStyle = '#F3DCA3'; // sand ground
      ctx.fillRect(0, groundY, CANVAS_WIDTH, 40);
      
      // Grass strip
      ctx.fillStyle = '#8BC34A'; // light green
      ctx.fillRect(0, groundY, CANVAS_WIDTH, 12);
      ctx.fillStyle = '#4CAF50'; // dark green divider
      ctx.fillRect(0, groundY + 12, CANVAS_WIDTH, 4);

      // Neubrutalist black ground outline
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1A1A1A';
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(CANVAS_WIDTH, groundY);
      ctx.stroke();
    }

    function drawScore() {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 1.25rem "Space Grotesk"';
      ctx.shadowColor = '#000000';
      ctx.shadowBlur = 4;
      ctx.fillText(`SCORE: ${score}`, 20, 40);
      ctx.shadowBlur = 0; // reset
    }

    // Game loop
    function gameLoop() {
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      drawBackground();

      if (gameState === STATE_PLAYING) {
        frameCount++;
        dragon.update();
        updatePipes();
      }

      drawPipes();
      dragon.draw();

      if (gameState === STATE_PLAYING) {
        drawScore();
      }

      flappyDragonRAFId = requestAnimationFrame(gameLoop);
    }

    function startGame() {
      gameState = STATE_PLAYING;
      pipes = [];
      score = 0;
      frameCount = 0;
      dragon.reset();
      startOverlay.classList.add('hidden');
      gameOverOverlay.classList.add('hidden');
    }

    function endGame() {
      gameState = STATE_GAMEOVER;
      finalScoreSpan.textContent = score;
      gameOverOverlay.classList.remove('hidden');
    }

    function handleInput() {
      if (gameState === STATE_START) {
        startGame();
      } else if (gameState === STATE_PLAYING) {
        dragon.jump();
      } else if (gameState === STATE_GAMEOVER) {
        startGame();
      }
    }

    function updateHighScoreDisplay(hs) {
      const specsScorecard = document.querySelectorAll('.score-card-box .card-val');
      if (specsScorecard && specsScorecard.length >= 3) {
        specsScorecard[2].textContent = `${hs.toLocaleString()} PTS`;
      }
    }

    // Lightbox Control Panel Events
    launchBtn.addEventListener('click', () => {
      lightbox.classList.add('active');
      scaleArcadeLightbox();
      gameState = STATE_START;
      startOverlay.classList.remove('hidden');
      gameOverOverlay.classList.add('hidden');
      pipes = [];
      score = 0;
      dragon.reset();

      // Launch RAF loop
      if (!flappyDragonRAFId) {
        flappyDragonRAFId = requestAnimationFrame(gameLoop);
      }
    });

    closeBtn.addEventListener('click', () => {
      lightbox.classList.remove('active');
      if (flappyDragonRAFId) {
        cancelAnimationFrame(flappyDragonRAFId);
        flappyDragonRAFId = null;
      }
    });

    // Handle Keyboard keys
    const handleKeyDown = (e) => {
      if (lightbox.classList.contains('active')) {
        if (e.key === ' ' || e.key === 'ArrowUp') {
          e.preventDefault();
          handleInput();
        }
        if (e.key === 'Enter' && gameState !== STATE_PLAYING) {
          e.preventDefault();
          handleInput();
        }
      }
    };
    document.removeEventListener('keydown', handleKeyDown);
    document.addEventListener('keydown', handleKeyDown);

    // Handle Touch/Fly controls
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handleInput();
    });

    flyBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handleInput();
      
      // Control panel joystick animation tilt
      const stick = document.querySelector('.joystick-stick');
      if (stick) {
        gsap.to(stick, { rotation: 15, duration: 0.1, yoyo: true, repeat: 1 });
      }
    });
  }

  // RULER NAV SCROLL PROGRESS
  let sectionPositions = [];
  let cachedDocHeight = 0;

  function initScrollSpy() {
    const rulerMarker = document.getElementById('ruler-marker');
    const navItems = document.querySelectorAll('.nav-links .nav-item');
    const spySections = document.querySelectorAll('section[id]');
    
    if (!rulerMarker) return;

    function cacheLayoutBoundaries() {
      cachedDocHeight = document.documentElement.scrollHeight - window.innerHeight;
      sectionPositions = [];
      spySections.forEach(section => {
        sectionPositions.push({
          id: section.id,
          top: section.offsetTop,
          bottom: section.offsetTop + section.offsetHeight
        });
      });
    }

    function updateRulerMarker() {
      const scrollPercent = cachedDocHeight > 0 ? (window.scrollY / cachedDocHeight) : 0;
      const minPercent = 5;
      const maxPercent = 95;
      const mappedPercent = minPercent + scrollPercent * (maxPercent - minPercent);
      rulerMarker.style.left = `${mappedPercent}%`;
    }

    function updateActiveSection() {
      if (sectionPositions.length === 0) return;
      let currentSectionId = '';
      const scrollPos = window.scrollY + 120;
      const isAtBottom = (window.innerHeight + window.scrollY) >= (cachedDocHeight + window.innerHeight - 15);

      if (isAtBottom) {
        currentSectionId = 'contact';
      } else {
        for (let i = 0; i < sectionPositions.length; i++) {
          const pos = sectionPositions[i];
          if (scrollPos >= pos.top && scrollPos < pos.bottom) {
            currentSectionId = pos.id;
            break;
          }
        }
      }

      if (currentSectionId) {
        navItems.forEach(item => {
          const href = item.getAttribute('href');
          if (href && href.includes(currentSectionId)) {
            item.classList.add('active');
          } else {
            item.classList.remove('active');
          }
        });
      }
    }

    let scrollTicking = false;
    const onScrollOrResize = (e) => {
      if (e && e.type === 'resize') {
        cacheLayoutBoundaries();
      }
      if (!scrollTicking) {
        window.requestAnimationFrame(() => {
          updateRulerMarker();
          updateActiveSection();
          scrollTicking = false;
        });
        scrollTicking = true;
      }
    };

    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    
    cacheLayoutBoundaries();
    updateRulerMarker();
    updateActiveSection();
  }

  // GSAP & SCROLLTRIGGER REVEALS
  function initGSAPReveals(isHome) {
    if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    if (prefersReducedMotion()) return;
    gsap.registerPlugin(ScrollTrigger);

    // Disable ScrollTrigger.normalizeScroll entirely to prevent desktop trackpad lag issues
    ScrollTrigger.normalizeScroll(false);

    // Fade-in main layout sections
    const sections = document.querySelectorAll('section');
    sections.forEach(section => {
      if (section.id !== 'hero') {
        gsap.from(section, {
          scrollTrigger: {
            trigger: section,
            start: 'top 88%',
            toggleActions: 'play none none none'
          },
          opacity: 0,
          y: 40,
          duration: 0.6,
          ease: 'power2.out'
        });
      }
    });

    // Reveal and stack project folders using responsive matchMedia
    if (isHome) {
      const folders = document.querySelectorAll('.project-folder');
      const mm = gsap.matchMedia();

      // Desktop: Smooth sticky stacking with automatic offscreen culling of the folder body (keeping tabs visible)
      mm.add("(min-width: 1025px)", () => {
        folders.forEach((folder, idx) => {
          if (idx > 0) {
            const prevFolderBody = folders[idx - 1].querySelector('.folder-body');
            if (prevFolderBody) {
              gsap.to(prevFolderBody, {
                scrollTrigger: {
                  trigger: folder,
                  start: "top 170px",
                  end: "top 110px",
                  scrub: true,
                  invalidateOnRefresh: true
                },
                opacity: 0,
                visibility: 'hidden',
                ease: 'none'
              });
            }
          }
        });
      });

      // Tablet/Mobile: Light fade-up reveals as scaled folder stages enter viewport
      mm.add("(max-width: 1024px)", () => {
        folders.forEach(folder => {
          const animTarget = folder.closest('.scale-stage') || folder;
          gsap.from(animTarget, {
            scrollTrigger: {
              trigger: animTarget,
              start: 'top 88%',
              toggleActions: 'play none none none'
            },
            opacity: 0,
            y: 40,
            duration: 0.6,
            ease: 'power2.out'
          });
        });
      });
    }

    // Projects archive page mouse perspective tilt
    const projectRows = document.querySelectorAll('.project-row');
    projectRows.forEach(row => {
      const box = row.querySelector('.image-perspective-box');
      if (!box) return;

      let rect = null;

      row.addEventListener('mouseenter', () => {
        rect = row.getBoundingClientRect();
      });

      row.addEventListener('mousemove', (e) => {
        if (!rect) {
          rect = row.getBoundingClientRect();
        }
        const x = e.clientX - rect.left - rect.width / 2;
        const y = e.clientY - rect.top - rect.height / 2;
        
        const tiltX = (y / rect.height) * -12;
        const tiltY = (x / rect.width) * 12;

        gsap.to(box, {
          rotateX: tiltX,
          rotateY: tiltY,
          scale: 1.02,
          duration: 0.25,
          ease: 'power2.out',
          overwrite: 'auto'
        });
      });

      row.addEventListener('mouseleave', () => {
        rect = null;
        gsap.to(box, {
          rotateX: 0,
          rotateY: 0,
          scale: 1,
          duration: 0.4,
          ease: 'power2.out',
          overwrite: 'auto'
        });
      });
    });
  }

  // SCROLL-DRIVEN MASCOT SYSTEM
  function initMascot() {
    const mascotFrames = document.querySelectorAll('.mascot-frame');
    const mascotContainer = document.querySelector('.hero-mascot-container');
    
    if (mascotFrames.length === 0 || !mascotContainer) return;

    if (prefersReducedMotion()) {
      mascotFrames.forEach((frame, idx) => {
        frame.classList.toggle('active', idx === 0);
      });
      return;
    }

    let scrollProgress = 0;
    
    if (typeof ScrollTrigger !== 'undefined') {
      ScrollTrigger.create({
        trigger: document.body,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          scrollProgress = self.progress;
        }
      });
    }

    let lastActiveIndex = -1;
    let mascotVisible = true;

    function animateMascot() {
      if (!mascotVisible) return;

      // Base frame calculated from scroll progress: index 0 (largest) to 7 (smallest)
      const baseFrameIndex = scrollProgress * 7;

      // Sine wave breathing loop (slow & active, only changing 3-4 frames when at the top)
      const time = Date.now() * 0.0035; // Slow breathing speed
      const breathingOffset = Math.sin(time) * 2.5; // Oscillates +/- 2.5 frames (cycles frames 1 to 4 with a built-in pause on frame 1)

      // Active index combining scroll state and breathing pulse
      let activeIndex = Math.round(baseFrameIndex + breathingOffset);
      activeIndex = Math.max(0, Math.min(7, activeIndex)); // Clamp between 0 and 7

      if (activeIndex !== lastActiveIndex) {
        mascotFrames.forEach((frame, idx) => {
          if (idx === activeIndex) {
            frame.classList.add('active');
          } else {
            frame.classList.remove('active');
          }
        });
        lastActiveIndex = activeIndex;
      }

      mascotRAFId = requestAnimationFrame(animateMascot);
    }

    // Start animating immediately
    if (!mascotRAFId) {
      mascotRAFId = requestAnimationFrame(animateMascot);
    }

    // Observer with rootMargin to pause when scrolled far away
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        mascotVisible = entry.isIntersecting;
        if (mascotVisible && !mascotRAFId) {
          mascotRAFId = requestAnimationFrame(animateMascot);
        } else if (!mascotVisible && mascotRAFId) {
          cancelAnimationFrame(mascotRAFId);
          mascotRAFId = null;
        }
      });
    }, { rootMargin: "150px" });

    observer.observe(mascotContainer);
  }

  // CURSOR DODGE GAME
  function initGame() {
    const cabinet = document.getElementById('game-cabinet');
    const canvas = document.getElementById('game-canvas');
    const scoreVal = document.getElementById('game-score');
    const bestVal = document.getElementById('game-best');
    const overlay = document.getElementById('game-overlay');
    const overlayTitle = document.getElementById('overlay-title');
    const overlayInst = document.getElementById('overlay-instructions');
    const startBtn = document.getElementById('game-start-btn');

    if (!canvas || !startBtn) return;
    const ctx = canvas.getContext('2d');
    
    let gameState = 'START';
    let score = 0;
    let bestScore = parseInt(getLocalItem('cursor_dodge_best') || '0', 10);
    bestVal.textContent = bestScore;

    let playerX = 0;
    let playerY = 0;
    const playerRadius = 9;
    let projectiles = [];
    let spawnRate = 700;
    let lastSpawnTime = 0;
    let baseSpeed = 5.5; // Increased projectile speed for fast, challenging gameplay
    let speedMultiplier = 1.0;
    let lastScoreTime = 0;

    let canvasW = canvas.clientWidth || 740;
    let canvasH = canvas.clientHeight || 340;

    function resizeCanvas() {
      canvasW = canvas.clientWidth || 740;
      canvasH = canvas.clientHeight || 340;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvasW * dpr;
      canvas.height = canvasH * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // High-DPI Retina resolution support
    }
    resizeCanvas();

    class Projectile {
      constructor(w, h) {
        this.width = w;
        this.height = h;

        const side = Math.floor(Math.random() * 4);
        const margin = 40;

        if (side === 0) {
          this.x = Math.random() * w;
          this.y = -margin;
        } else if (side === 1) {
          this.x = w + margin;
          this.y = Math.random() * h;
        } else if (side === 2) {
          this.x = Math.random() * w;
          this.y = h + margin;
        } else {
          this.x = -margin;
          this.y = Math.random() * h;
        }

        const targetX = w * 0.2 + Math.random() * w * 0.6;
        const targetY = h * 0.2 + Math.random() * h * 0.6;
        const angle = Math.atan2(targetY - this.y, targetX - this.x);

        this.speed = (baseSpeed + Math.random() * 2.2) * speedMultiplier;
        this.vx = Math.cos(angle) * this.speed;
        this.vy = Math.sin(angle) * this.speed;

        // Replaced paper clips/matchsticks with main office equipment objects
        const types = ['pc', 'mug', 'chair', 'calculator'];
        this.type = types[Math.floor(Math.random() * types.length)];
        this.radius = 18; // Collision radius
        this.angle = Math.random() * Math.PI * 2;
        this.rotationSpeed = (Math.random() - 0.5) * 0.05;

        const colors = ['#E01C58', '#34C4F0', '#ECB02C', '#2CB47C'];
        this.color = colors[Math.floor(Math.random() * colors.length)];
      }

      update() {
        this.x += this.vx;
        this.y += this.vy;
        this.angle += this.rotationSpeed;
      }

      isOutOfBounds() {
        const margin = 50;
        return (
          this.x < -margin || this.x > this.width + margin ||
          this.y < -margin || this.y > this.height + margin
        );
      }

      draw(c) {
        c.save();
        c.translate(this.x, this.y);
        c.rotate(this.angle);
        c.lineWidth = 2.5;
        c.strokeStyle = '#1A1A1A';
        c.fillStyle = this.color;

        if (this.type === 'pc') {
          // Computer Monitor screen body
          c.fillRect(-15, -14, 30, 20);
          c.strokeRect(-15, -14, 30, 20);
          
          // Screen inner border
          c.fillStyle = '#FFFFFF';
          c.fillRect(-12, -11, 24, 14);
          c.strokeRect(-12, -11, 24, 14);
          
          // Screen code detail inside screen
          c.fillStyle = '#1A1A1A';
          c.fillRect(-9, -8, 10, 2);
          c.fillRect(-9, -4, 15, 2);
          c.fillRect(-9, 0, 8, 2);
          
          // Stand neck
          c.fillStyle = c.strokeStyle;
          c.fillRect(-2, 6, 4, 5);
          c.strokeRect(-2, 6, 4, 5);
          
          // Stand base
          c.fillRect(-8, 11, 16, 2);
        } else if (this.type === 'mug') {
          // Mug main body cup
          c.fillRect(-9, -10, 18, 20);
          c.strokeRect(-9, -10, 18, 20);
          
          // Mug handle
          c.beginPath();
          c.arc(-9, 0, 5, -Math.PI / 2, Math.PI / 2, true);
          c.stroke();
          
          // Coffee level steam lines rising up
          c.beginPath();
          c.moveTo(-4, -14);
          c.quadraticCurveTo(-6, -18, -4, -22);
          c.moveTo(2, -14);
          c.quadraticCurveTo(0, -18, 2, -22);
          c.strokeStyle = '#888';
          c.stroke();
        } else if (this.type === 'chair') {
          // Neubrutalist office chair
          // Backrest
          c.fillRect(-8, -14, 16, 10);
          c.strokeRect(-8, -14, 16, 10);
          
          // Post neck connecting backrest to seat
          c.fillRect(-2, -4, 4, 4);
          c.strokeRect(-2, -4, 4, 4);
          
          // Seat cushion
          c.fillRect(-10, 0, 20, 3);
          c.strokeRect(-10, 0, 20, 3);
          
          // Central shaft
          c.fillRect(-2, 3, 4, 8);
          c.strokeRect(-2, 3, 4, 8);
          
          // Caster base
          c.fillRect(-9, 11, 18, 2);
        } else if (this.type === 'calculator') {
          // Calculator body
          c.fillRect(-10, -13, 20, 26);
          c.strokeRect(-10, -13, 20, 26);
          
          // Display screen window
          c.fillStyle = '#FFFFFF';
          c.fillRect(-7, -10, 14, 6);
          c.strokeRect(-7, -10, 14, 6);
          
          // Math numbers on screen
          c.fillStyle = '#1A1A1A';
          c.fillRect(-5, -8, 6, 2);
          
          // Button matrix dots
          c.fillRect(-6, 0, 3, 3);
          c.fillRect(-1, 0, 3, 3);
          c.fillRect(4, 0, 3, 3);
          c.fillRect(-6, 5, 3, 3);
          c.fillRect(-1, 5, 3, 3);
          c.fillRect(4, 5, 3, 3);
        }
        c.restore();
      }
    }

    startBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (gameState === 'START' || gameState === 'GAMEOVER') {
        startGame();
      } else if (gameState === 'PAUSED') {
        resumeGame();
      }
    });

    let usingTouch = false;

    function getCanvasPoint(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvasW / (rect.width || canvasW);
      const scaleY = canvasH / (rect.height || canvasH);
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    }

    canvas.addEventListener('mousemove', (e) => {
      usingTouch = false;
      const pt = getCanvasPoint(e.clientX, e.clientY);
      playerX = pt.x;
      playerY = pt.y;
      
      // Pause if cursor exits box boundary
      if (
        playerX < 0 || playerX > canvasW ||
        playerY < 0 || playerY > canvasH
      ) {
        if (gameState === 'PLAYING') pauseGame();
      }
    });

    canvas.addEventListener('touchstart', (e) => {
      if (!e.touches.length) return;
      usingTouch = true;
      if (gameState === 'PLAYING') e.preventDefault();
      const pt = getCanvasPoint(e.touches[0].clientX, e.touches[0].clientY);
      playerX = Math.max(playerRadius, Math.min(canvasW - playerRadius, pt.x));
      playerY = Math.max(playerRadius, Math.min(canvasH - playerRadius, pt.y));
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      if (!e.touches.length) return;
      usingTouch = true;
      if (gameState === 'PLAYING') e.preventDefault();
      const pt = getCanvasPoint(e.touches[0].clientX, e.touches[0].clientY);
      playerX = Math.max(playerRadius, Math.min(canvasW - playerRadius, pt.x));
      playerY = Math.max(playerRadius, Math.min(canvasH - playerRadius, pt.y));
    }, { passive: false });

    canvas.addEventListener('mouseleave', () => {
      if (!usingTouch && gameState === 'PLAYING') pauseGame();
    });

    canvas.addEventListener('mouseenter', () => {
      if (!usingTouch && gameState === 'PAUSED') resumeGame();
    });

    window.addEventListener('resize', () => {
      if (gameState === 'START' || gameState === 'GAMEOVER') {
        resizeCanvas();
      }
    });

    function startGame() {
      resizeCanvas(); // Recalculate layout dimensions on game start for correct Retina sizing
      if (usingTouch || isTouchDevice() || (playerX === 0 && playerY === 0)) {
        playerX = canvasW / 2;
        playerY = canvasH / 2;
      }
      gameState = 'PLAYING';
      score = 0;
      scoreVal.textContent = score;
      projectiles = [];
      spawnRate = 950;
      speedMultiplier = 1.0;
      overlay.style.display = 'none';
      startBtn.style.display = 'none';
      const now = Date.now();
      lastSpawnTime = now;
      lastScoreTime = now;
      gameLoopId = requestAnimationFrame(updateGame);
    }

    function pauseGame() {
      gameState = 'PAUSED';
      overlay.style.display = 'flex';
      overlayTitle.textContent = 'PAUSED';
      overlayInst.textContent = usingTouch || isTouchDevice()
        ? 'Tap resume & drag inside screen!'
        : 'Move cursor over screen to resume!';
      startBtn.textContent = 'TAP TO RESUME';
      startBtn.style.display = 'block';
    }

    function resumeGame() {
      resizeCanvas(); // Recalculate layout dimensions on game resume
      gameState = 'PLAYING';
      overlay.style.display = 'none';
      startBtn.style.display = 'none';
      const now = Date.now();
      lastSpawnTime = now;
      lastScoreTime = now;
      gameLoopId = requestAnimationFrame(updateGame);
    }

    function gameOver() {
      gameState = 'GAMEOVER';
      cancelAnimationFrame(gameLoopId);
      cabinet.classList.add('shake-screen');
      setTimeout(() => cabinet.classList.remove('shake-screen'), 400);

      if (score > bestScore) {
        bestScore = score;
        bestVal.textContent = bestScore;
        setLocalItem('cursor_dodge_best', bestScore);
      }

      overlay.style.display = 'flex';
      overlayTitle.textContent = 'GAME OVER';
      if (score < 50) {
        overlayInst.textContent = `If you could've survived 50 seconds, hiring me would've been a no-brainer.`;
      } else {
        overlayInst.textContent = `You survived for ${score} seconds.`;
      }
      startBtn.textContent = 'PLAY AGAIN';
      startBtn.style.display = 'block';
    }

    function updateGame() {
      if (gameState !== 'PLAYING') return;
      const now = Date.now();
      ctx.clearRect(0, 0, canvasW, canvasH);

      ctx.beginPath();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.05)';
      ctx.lineWidth = 1;
      const spacing = 20;
      for (let x = 0; x < canvasW; x += spacing) {
        ctx.moveTo(x, 0); ctx.lineTo(x, canvasH);
      }
      for (let y = 0; y < canvasH; y += spacing) {
        ctx.moveTo(0, y); ctx.lineTo(canvasW, y);
      }
      ctx.stroke();

      if (usingTouch || isTouchDevice()) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(playerX, playerY, playerRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#0D0D0D';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FF552E';
        ctx.stroke();
        ctx.restore();
      }

      if (now - lastScoreTime >= 1000) {
        score += 1;
        scoreVal.textContent = score;
        lastScoreTime = now;
        if (score % 5 === 0) {
          speedMultiplier += 0.12;
          spawnRate = Math.max(220, spawnRate - 80);
        }
      }

      if (now - lastSpawnTime >= spawnRate) {
        projectiles.push(new Projectile(canvasW, canvasH));
        lastSpawnTime = now;
      }

      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.update();
        p.draw(ctx);

        const dist = Math.hypot(p.x - playerX, p.y - playerY);
        if (dist < playerRadius + p.radius) {
          gameOver();
          return;
        }

        if (p.isOutOfBounds()) {
          projectiles.splice(i, 1);
        }
      }

      gameLoopId = requestAnimationFrame(updateGame);
    }
  }

  // DRAGGABLE MATCHSTICK & IGNITION STRIKING
  function initMatchstick() {
    const matchstick = document.querySelector('.dot-matchstick-svg');
    if (!matchstick) return;

    let isDragging = false;
    let startX = 0, startY = 0;
    let baseX = 0, baseY = 0;
    let currentX = 0, currentY = 0;
    let activeScale = 1;
    const originalTransform = 'translate(-50%, 0) rotate(0deg)';
    
    matchstick.addEventListener('mousedown', startDrag);
    matchstick.addEventListener('touchstart', startDrag, { passive: false });
    
    function startDrag(e) {
      isDragging = true;
      matchstick.classList.add('dragging');
      matchstick.style.transition = 'none';
      activeScale = getScaleFactor(matchstick);
      
      const clientX = e.type.startsWith('touch') ? e.touches[0].clientX : e.clientX;
      const clientY = e.type.startsWith('touch') ? e.touches[0].clientY : e.clientY;
      
      startX = clientX;
      startY = clientY;
      baseX = currentX;
      baseY = currentY;
      
      document.addEventListener('mousemove', drag);
      document.addEventListener('touchmove', drag, { passive: false });
      document.addEventListener('mouseup', stopDrag);
      document.addEventListener('touchend', stopDrag);
      
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'grabbing';
    }
    
    function drag(e) {
      if (!isDragging) return;
      if (e.type === 'touchmove') e.preventDefault();
      
      const clientX = e.type.startsWith('touch') ? e.touches[0].clientX : e.clientX;
      const clientY = e.type.startsWith('touch') ? e.touches[0].clientY : e.clientY;
      
      currentX = baseX + (clientX - startX) / activeScale;
      currentY = baseY + (clientY - startY) / activeScale;
      
      matchstick.style.transform = `translate(calc(-50% + ${currentX}px), ${currentY}px) rotate(0deg)`;
      checkStrike(clientX, clientY);
    }
    
    function stopDrag() {
      if (!isDragging) return;
      isDragging = false;
      matchstick.classList.remove('dragging');
      
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      
      matchstick.style.transition = 'transform 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.3)';
      matchstick.style.transform = originalTransform;
      
      currentX = 0; currentY = 0;
      
      document.removeEventListener('mousemove', drag);
      document.removeEventListener('touchmove', drag);
      document.removeEventListener('mouseup', stopDrag);
      document.removeEventListener('touchend', stopDrag);
    }
    
    let lastSparkTime = 0;
    function checkStrike(clientX, clientY) {
      const emailBtn = document.querySelector('.btn-match-email');
      const sideLabels = document.querySelectorAll('.matchbox-side-label');
      
      if (!emailBtn) return;
      const emailRect = emailBtn.getBoundingClientRect();
      
      if (
        clientX >= emailRect.left && clientX <= emailRect.right &&
        clientY >= emailRect.top && clientY <= emailRect.bottom
      ) {
        const now = Date.now();
        if (now - lastSparkTime > 70) {
          lastSparkTime = now;
          emailBtn.classList.add('btn-ignited');
          setTimeout(() => emailBtn.classList.remove('btn-ignited'), 150);
        }
      }
      
      sideLabels.forEach(label => {
        const rect = label.getBoundingClientRect();
        if (
          clientX >= rect.left && clientX <= rect.right &&
          clientY >= rect.top && clientY <= rect.bottom
        ) {
          const now = Date.now();
          if (now - lastSparkTime > 75) {
            lastSparkTime = now;
            label.classList.add('active-spark');
            setTimeout(() => label.classList.remove('active-spark'), 150);
          }
        }
      });
    }
  }

  // PROJECTS RATING SYSTEM
  function initRatingDropdowns() {
    const ratingContainers = document.querySelectorAll('.archive-rating-wrap');

    ratingContainers.forEach(container => {
      const initialVal = '0';
      const initialMax = '/10?';
      const ratedClass = '';

      container.innerHTML = `
        <button class="archive-rating-btn ${ratedClass}">
          <span class="rating-val">${initialVal}</span><span class="rating-max">${initialMax}</span>
        </button>
        <div class="rating-tooltip">rate the project</div>
        <div class="rating-dropdown">
          <div class="rating-dropdown-title">rate this work</div>
          <div class="rating-options">
            ${Array.from({ length: 11 }, (_, i) => {
              return `<button class="rating-opt-btn" data-val="${i}">${i}</button>`;
            }).join('')}
          </div>
        </div>
      `;

      const btn = container.querySelector('.archive-rating-btn');
      const dropdown = container.querySelector('.rating-dropdown');
      const ratingValSpan = btn.querySelector('.rating-val');
      const ratingMaxSpan = btn.querySelector('.rating-max');
      const optionBtns = container.querySelectorAll('.rating-opt-btn');

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        document.querySelectorAll('.rating-dropdown.active').forEach(d => {
          if (d !== dropdown) d.classList.remove('active');
        });
        dropdown.classList.toggle('active');
      });

      optionBtns.forEach(opt => {
        opt.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();

          const ratingVal = opt.getAttribute('data-val');
          ratingValSpan.textContent = ratingVal;
          ratingMaxSpan.textContent = '/10';
          btn.classList.add('rated');

          optionBtns.forEach(ob => ob.classList.remove('selected'));
          opt.classList.add('selected');
          dropdown.classList.remove('active');
        });
      });
    });

    document.removeEventListener('click', closeDropdowns);
    document.addEventListener('click', closeDropdowns);

    function closeDropdowns() {
      document.querySelectorAll('.rating-dropdown.active').forEach(dropdown => {
        dropdown.classList.remove('active');
      });
    }
  }

  /* ==========================================================================
     5. ENGINE LAUNCH BOOTSTRAP
     ========================================================================== */
  // Initialize the preloader
  initPreloader();

  // Initialize client-side SPA routing
  // initRouter();

  // Run initial page setups based on landing path
  initPage(currentPath);

});
