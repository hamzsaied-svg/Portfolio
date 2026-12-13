/* ==========================================================================
   Main Application Controller
   - Default language: English (with instant AR/EN toggle)
   - Animated 15-card portfolio rendering, 3D tilt, & click spring-shift motion
   - 3D raised frosted glass icons & 360° viewer integration
   ========================================================================== */

(function () {
  document.addEventListener('DOMContentLoaded', () => {
    const html = document.documentElement;
    const grid = document.getElementById('portfolio-grid');
    const filterButtons = Array.from(document.querySelectorAll('.filter-btn'));
    const langToggleBtn = document.getElementById('lang-toggle');
    const heroCard = document.getElementById('hero-showcase-card');
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileNav = document.getElementById('mobile-nav');

    // Open in English by default
    let currentLang = localStorage.getItem('hamza_portfolio_lang_v2') || 'en';
    let currentFilter = 'all';

    const viewer = new window.Viewer360();
    viewer.setWorks(window.PORTFOLIO_WORKS);

    const snowman = new window.SnowmanEngine();

    /* ---------- Tactile Click Spring-Move Animation on Any Card ---------- */
    function triggerCardMoveAnimation(cardEl) {
      if (!cardEl) return;
      cardEl.classList.remove('card-clicked');
      void cardEl.offsetWidth; // restart CSS keyframe animation reliably
      cardEl.classList.add('card-clicked');
      window.setTimeout(() => {
        cardEl.classList.remove('card-clicked');
      }, 560);
    }

    document.querySelectorAll('.interactive-card').forEach((cardEl) => {
      cardEl.addEventListener('click', () => {
        triggerCardMoveAnimation(cardEl);
      });
    });

    /* ---------- Scroll Reveal Observer ---------- */
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    document.querySelectorAll('.reveal-up').forEach((el) => revealObserver.observe(el));

    /* ---------- Language Switcher ---------- */
    function applyLanguage(lang) {
      currentLang = lang;
      localStorage.setItem('hamza_portfolio_lang_v2', lang);

      html.lang = lang;
      html.dir = lang === 'ar' ? 'rtl' : 'ltr';
      html.dataset.lang = lang;

      const dict = window.I18N[lang];
      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        if (dict[key]) {
          el.textContent = dict[key];
        }
      });

      const badge = langToggleBtn ? langToggleBtn.querySelector('.lang-badge') : null;
      if (badge) badge.textContent = dict.langBadge;

      viewer.setLang(lang);
      snowman.setLang(lang);
      renderCards();
    }

    if (langToggleBtn) {
      langToggleBtn.addEventListener('click', () => {
        applyLanguage(currentLang === 'ar' ? 'en' : 'ar');
      });
    }

    /* ---------- Portfolio Cards Rendering, 3D Tilt & Click Motion ---------- */
    function renderCards() {
      if (!grid) return;
      const dict = window.I18N[currentLang];
      const filtered =
        currentFilter === 'all'
          ? window.PORTFOLIO_WORKS
          : window.PORTFOLIO_WORKS.filter((w) => w.category === currentFilter);

      grid.innerHTML = '';

      filtered.forEach((work, index) => {
        const card = document.createElement('article');
        card.className = 'work-card interactive-card card-enter';
        card.style.setProperty('--stagger', `${Math.min(index * 45, 420)}ms`);
        card.setAttribute('tabindex', '0');
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `${work.title[currentLang]} - 360°`);

        const numLabel = String(work.id).padStart(2, '0');
        const catLabel = dict.categories[work.category] || work.category;

        card.innerHTML = `
          <div class="work-media">
            <img src="${work.src}" alt="${work.title[currentLang]}" loading="lazy" />
            <span class="badge-360 glass-3d">360°</span>
            <span class="badge-index glass-3d-subtle">#${numLabel}</span>
          </div>
          <div class="work-body">
            <span class="work-cat">${catLabel}</span>
            <h3 class="work-title">${work.title[currentLang]}</h3>
            <p class="work-desc">${work.desc[currentLang]}</p>
            <div class="work-footer">
              <span class="work-tool">${work.tool}</span>
              <span class="btn-view-360 glass-3d-subtle">${dict.cardCta} ↻</span>
            </div>
          </div>
        `;

        // Interactive 3D perspective tilt on hover
        card.addEventListener('pointermove', (e) => {
          if (e.pointerType !== 'mouse' || card.classList.contains('card-clicked')) return;
          const rect = card.getBoundingClientRect();
          const px = (e.clientX - rect.left) / rect.width - 0.5;
          const py = (e.clientY - rect.top) / rect.height - 0.5;
          const rotY = px * 8;
          const rotX = -py * 8;
          card.style.transform = `translateY(-5px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
        });

        card.addEventListener('pointerleave', () => {
          card.style.transform = '';
        });

        const launchWork = () => {
          card.style.transform = '';
          triggerCardMoveAnimation(card);
          window.setTimeout(() => viewer.openById(work.id), 190);
        };

        card.addEventListener('click', launchWork);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            launchWork();
          }
        });

        grid.appendChild(card);
      });
    }

    /* ---------- Filter Buttons ---------- */
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        filterButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter || 'all';
        renderCards();
      });
    });

    /* ---------- Hero Featured Card Opens Work #1 in 360° ---------- */
    if (heroCard) {
      const launchHero = () => {
        triggerCardMoveAnimation(heroCard);
        window.setTimeout(() => viewer.openById(1), 190);
      };
      heroCard.addEventListener('click', launchHero);
      heroCard.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          launchHero();
        }
      });
    }

    /* ---------- Mobile Menu ---------- */
    if (mobileMenuBtn && mobileNav) {
      mobileMenuBtn.addEventListener('click', () => {
        const isOpen = !mobileNav.hidden;
        mobileNav.hidden = isOpen;
        mobileMenuBtn.setAttribute('aria-expanded', String(!isOpen));
      });

      mobileNav.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
          mobileNav.hidden = true;
          mobileMenuBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }

    // Wire configurable links (Mind Fastar website & optional Facebook URL)
    const cfg = window.PORTFOLIO_CONFIG;
    if (cfg && cfg.developer && cfg.developer.website) {
      const webLink = document.getElementById('mindfastar-web-link');
      if (webLink) webLink.href = cfg.developer.website;
    }

    if (cfg && cfg.owner && cfg.owner.facebook) {
      const fbSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.04c-5.5 0-10 4.49-10 10.02 0 5 3.66 9.15 8.44 9.9v-7H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.23.19 2.23.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33v7a10 10 0 0 0 8.44-9.9c0-5.53-4.5-10.02-10-10.02z"/></svg>';
      document.querySelectorAll('.social-pills, .footer-social-row').forEach((wrap) => {
        const a = document.createElement('a');
        a.className = 'icon-btn glass-3d';
        a.href = cfg.owner.facebook;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.setAttribute('aria-label', 'Facebook');
        a.title = 'Facebook';
        a.innerHTML = fbSvg;
        wrap.appendChild(a);
      });
    }

    // Initialize default language (English) and UI
    applyLanguage(currentLang);
  });
})();
