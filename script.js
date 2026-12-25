/* ═══════════════════════════════════════════════════════
   StayFocus — Story scroll animation + download tracking
   ═══════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.classList.add('js-enabled');

    // ─── Navbar scroll state ─────────────────────────
    const navbar = document.getElementById('navbar');

    // ─── Reveal on scroll (IntersectionObserver) ─────
    const revealObserver = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                revealObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

    document.querySelectorAll('.reveal').forEach(el => {
        if (revealObserver) revealObserver.observe(el);
        else el.classList.add('visible');
    });

    // ─── Conversion & APK Download Tracking Hook ─────
    // Dispatches a standardized event to any installed analytics tool
    // (GA4 gtag, GTM dataLayer, Plausible, Vercel Web Analytics) without
    // adding third-party trackers or cookies by default.
    function emitEvent(name, props) {
        try {
            window.dispatchEvent(new CustomEvent('stayfocus:event', { detail: { name, ...props } }));
            if (typeof window.gtag === 'function') window.gtag('event', name, props);
            if (Array.isArray(window.dataLayer)) window.dataLayer.push({ event: name, ...props });
            if (typeof window.plausible === 'function') window.plausible(name, { props });
            if (typeof window.va === 'function') window.va('event', { name, data: props });
        } catch (_) {
            // Never block navigation or download if an analytics hook fails
        }
    }

    let toastTimer = null;
    function showDownloadToast() {
        let toast = document.getElementById('dlToast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'dlToast';
            toast.className = 'dl-toast';
            toast.setAttribute('role', 'status');
            toast.setAttribute('aria-live', 'polite');
            toast.innerHTML = 'Starting StayFocus v1.0.1 APK download (12.5 MB, Android 8.0+). <a href="/install-and-faq.html">Installation guide</a>';
            document.body.appendChild(toast);
        }
        toast.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('show'), 5500);
    }

    document.querySelectorAll('a[href$=".apk"], a[data-track="apk-download"]').forEach(link => {
        link.addEventListener('click', () => {
            const location = link.dataset.downloadLocation || link.id || 'unknown';
            const payload = {
                file: 'app-debug.apk',
                app_version: '1.0.1',
                location,
                page_path: window.location.pathname || '/',
                referrer_host: (() => {
                    try { return document.referrer ? new URL(document.referrer).hostname : 'direct'; }
                    catch (_) { return 'unknown'; }
                })()
            };
            emitEvent('apk_download_click', payload);
            showDownloadToast();
        });
    });

    document.querySelectorAll('a[data-track-nav]').forEach(link => {
        link.addEventListener('click', () => {
            emitEvent('guide_navigation_click', {
                target: link.getAttribute('href') || '',
                label: link.dataset.trackNav,
                page_path: window.location.pathname || '/'
            });
        });
    });

    // ─── Helpers ─────────────────────────────────────
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function mapRange(val, inLo, inHi, outLo, outHi) {
        return outLo + ((clamp(val, inLo, inHi) - inLo) / (inHi - inLo)) * (outHi - outLo);
    }

    // ─── Story Section: Scroll-Driven Animation ──────
    const storySection = document.getElementById('story');
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const distractions = document.querySelectorAll('.distraction');
    const wastedText = document.getElementById('wastedText');
    const destroyX = document.getElementById('destroyX');
    const sfReveal = document.getElementById('sfReveal');

    const flyFrom = [
        { x: -300, y: -200 },
        { x: 300, y: -200 },
        { x: -350, y: 0 },
        { x: 350, y: 0 },
        { x: -300, y: 200 },
        { x: 300, y: 200 },
    ];

    const scatterTo = [
        { x: -600, y: -400, rot: -45 },
        { x: 600, y: -350, rot: 30 },
        { x: -500, y: 100, rot: -60 },
        { x: 550, y: 50, rot: 55 },
        { x: -400, y: 400, rot: -30 },
        { x: 500, y: 350, rot: 40 },
    ];

    function animateStory(progress) {
        distractions.forEach((d, i) => {
            const stagger = i * 0.025;
            const flyIn = mapRange(progress, 0.02 + stagger, 0.20 + stagger, 0, 1);

            if (progress < 0.42) {
                const tx = flyFrom[i].x * (1 - flyIn);
                const ty = flyFrom[i].y * (1 - flyIn);
                d.style.opacity = flyIn;
                d.style.transform = `translate(${tx}px, ${ty}px) scale(${0.5 + flyIn * 0.5})`;
                d.style.filter = `blur(${(1 - flyIn) * 6}px)`;
            } else if (progress < 0.60) {
                const scatter = mapRange(progress, 0.42, 0.58, 0, 1);
                const shake = scatter < 0.3 ? Math.sin(scatter * 60) * 8 : 0;
                const tx = scatterTo[i].x * scatter;
                const ty = scatterTo[i].y * scatter;
                const rot = scatterTo[i].rot * scatter;
                d.style.opacity = 1 - scatter;
                d.style.transform = `translate(${tx + shake}px, ${ty}px) rotate(${rot}deg) scale(${1 - scatter * 0.5})`;
                d.style.filter = `blur(${scatter * 10}px)`;
            } else {
                d.style.opacity = 0;
            }
        });

        if (wastedText) {
            const textIn = mapRange(progress, 0.22, 0.32, 0, 1);
            const textOut = mapRange(progress, 0.42, 0.50, 1, 0);
            const textOp = Math.min(textIn, textOut);
            const textY = mapRange(progress, 0.22, 0.32, 30, 0);
            wastedText.style.opacity = clamp(textOp, 0, 1);
            wastedText.style.transform = `translateY(${textY}px)`;
        }

        if (destroyX) {
            const xIn = mapRange(progress, 0.42, 0.48, 0, 1);
            const xOut = mapRange(progress, 0.55, 0.62, 1, 0);
            const xOp = Math.min(xIn, xOut);
            const xScale = mapRange(progress, 0.42, 0.48, 3, 1);
            const xRot = mapRange(progress, 0.42, 0.48, 45, 0);
            destroyX.style.opacity = clamp(xOp, 0, 1);
            destroyX.style.transform = `scale(${xScale}) rotate(${xRot}deg)`;
        }

        if (sfReveal) {
            const sfIn = mapRange(progress, 0.65, 0.82, 0, 1);
            const sfScale = mapRange(progress, 0.65, 0.82, 0.5, 1);
            const sfY = mapRange(progress, 0.65, 0.82, 40, 0);
            sfReveal.style.opacity = clamp(sfIn, 0, 1);
            sfReveal.style.transform = `translateY(${sfY}px) scale(${sfScale})`;
            const glowIntensity = clamp(sfIn, 0, 1);
            sfReveal.style.filter = `drop-shadow(0 0 ${glowIntensity * 40}px rgba(201,168,76,${glowIntensity * 0.4}))`;
        }
    }

    function update() {
        if (navbar) navbar.classList.toggle('scrolled', window.scrollY > 50);

        if (storySection && !prefersReducedMotion) {
            const rect = storySection.getBoundingClientRect();
            const h = storySection.offsetHeight;
            const vh = window.innerHeight;
            const progress = clamp(-rect.top / (h - vh), 0, 1);
            animateStory(progress);
        }
    }

    if (storySection && prefersReducedMotion) animateStory(1);

    let updatePending = false;
    function scheduleUpdate() {
        if (updatePending) return;
        updatePending = true;
        requestAnimationFrame(() => {
            updatePending = false;
            update();
        });
    }
    if (navbar || storySection) {
        window.addEventListener('scroll', scheduleUpdate, { passive: true });
        window.addEventListener('resize', scheduleUpdate);
        update();
    }

    // ─── Magnetic hover on gold buttons ──────────────
    document.querySelectorAll('.btn-gold').forEach(btn => {
        btn.addEventListener('mousemove', e => {
            const r = btn.getBoundingClientRect();
            const x = e.clientX - r.left - r.width / 2;
            const y = e.clientY - r.top - r.height / 2;
            btn.style.transform = `translate(${x * 0.12}px, ${y * 0.12}px) scale(1.03)`;
        });
        btn.addEventListener('mouseleave', () => { btn.style.transform = ''; });
    });

    // ─── Feature card cursor glow ────────────────────
    document.querySelectorAll('.feature-card').forEach(card => {
        card.addEventListener('mousemove', e => {
            const r = card.getBoundingClientRect();
            const x = e.clientX - r.left;
            const y = e.clientY - r.top;
            card.style.background = `
                radial-gradient(280px circle at ${x}px ${y}px, rgba(201,168,76,0.05), transparent 60%),
                var(--bg4)
            `;
        });
        card.addEventListener('mouseleave', () => { card.style.background = ''; });
    });
});
