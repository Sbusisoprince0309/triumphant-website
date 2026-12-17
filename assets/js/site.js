/* Triumphant Geotechnical and Engineering — site interactions
   No dependencies. Respects prefers-reduced-motion. */
(function () {
  'use strict';

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var store = {
    get: function (k, s) { try { return (s ? sessionStorage : localStorage).getItem(k); } catch (e) { return null; } },
    set: function (k, v, s) { try { (s ? sessionStorage : localStorage).setItem(k, v); } catch (e) {} },
    del: function (k, s) { try { (s ? sessionStorage : localStorage).removeItem(k); } catch (e) {} }
  };

  /* Eased scrolling ------------------------------------------------------- */
  function easeInOutQuint(x) { return x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) / 2; }
  function scrollToY(y, done) {
    if (reduced) { window.scrollTo(0, y); if (done) done(); return; }
    var y0 = window.scrollY, dy = y - y0, dur = Math.min(1200, 600 + Math.abs(dy) * 0.4), t0 = performance.now();
    function step(now) {
      var p = Math.min(1, (now - t0) / dur);
      window.scrollTo(0, y0 + dy * easeInOutQuint(p));
      if (p < 1) requestAnimationFrame(step); else if (done) done();
    }
    requestAnimationFrame(step);
  }

  /* Header: scrolled state, mobile menu ----------------------------------- */
  var body = document.body;
  var menuBtn = document.querySelector('.menu-btn');
  var mobileNav = document.getElementById('mobile-nav');
  function setMenu(open) {
    if (!menuBtn || !mobileNav) return;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    mobileNav.classList.toggle('is-open', open);
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () { setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') { setMenu(false); menuBtn.focus(); }
    });
    window.addEventListener('resize', function () { if (window.innerWidth >= 760) setMenu(false); });
  }

  /* Parallax -------------------------------------------------------------- */
  var parallaxEls = (!reduced && window.innerWidth >= 900) ? Array.prototype.slice.call(document.querySelectorAll('[data-parallax]')) : [];
  function parallax() {
    var vh = window.innerHeight;
    parallaxEls.forEach(function (el) {
      var r = el.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var off = (r.top + r.height / 2 - vh / 2) * -0.06;
      el.style.transform = 'translate3d(0,' + off.toFixed(1) + 'px,0) scale(1.08)';
    });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      body.classList.toggle('is-scrolled', window.scrollY > 24);
      if (parallaxEls.length) parallax();
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Scroll reveals -------------------------------------------------------- */
  if (!reduced && 'IntersectionObserver' in window) {
    var all = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    var vh = window.innerHeight;
    var targets = all.filter(function (el) { return el.getBoundingClientRect().top > vh * 0.9; });
    var counts = new Map();
    targets.forEach(function (el) {
      var p = el.parentElement, i = counts.get(p) || 0; counts.set(p, i + 1);
      el.style.transitionDelay = Math.min(i, 5) * 90 + 'ms';
      el.setAttribute('data-rv', 'wait');
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        // Reveal when visible, or when it has already been scrolled past (jumps, back-button restores)
        if (!en.isIntersecting && en.boundingClientRect.top > 0) return;
        en.target.setAttribute('data-rv', 'in');
        io.unobserve(en.target);
        setTimeout(function () { en.target.style.transitionDelay = ''; }, 1600);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    targets.forEach(function (el) { io.observe(el); });
    // Backstop: anything jumped past without ever entering view still appears
    var pending = false;
    window.addEventListener('scroll', function () {
      if (pending) return; pending = true;
      requestAnimationFrame(function () {
        pending = false;
        targets = targets.filter(function (el) {
          if (el.getAttribute('data-rv') !== 'wait') return false;
          if (el.getBoundingClientRect().bottom < 0) { el.style.transitionDelay = ''; el.setAttribute('data-rv', 'in'); io.unobserve(el); return false; }
          return true;
        });
      });
    }, { passive: true });
  }

  /* Enquiry CTAs: remember intent, glide to form on Contact ---------------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[data-cta="enquiry"]') : null;
    if (a) store.set('tg-cta', '1', true);
  });
  var enquiry = document.getElementById('enquiry');
  function toForm() {
    if (!enquiry) return;
    var y = Math.max(0, enquiry.getBoundingClientRect().top + window.scrollY - 110);
    scrollToY(y, function () {
      var f = enquiry.querySelector('input[name="name"]');
      if (f) { try { f.focus({ preventScroll: true }); } catch (err) { f.focus(); } }
      if (!reduced) {
        enquiry.classList.remove('is-emph'); void enquiry.offsetWidth; enquiry.classList.add('is-emph');
        setTimeout(function () { enquiry.classList.remove('is-emph'); }, 1900);
      }
    });
  }
  if (enquiry) {
    if (store.get('tg-cta', true) === '1') { store.del('tg-cta', true); setTimeout(toForm, 450); }
    Array.prototype.forEach.call(document.querySelectorAll('[data-scroll-to="enquiry"]'), function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); toForm(); });
    });
  }

  /* Netlify form submit helper -------------------------------------------- */
  /* Busy state for submit buttons, built with DOM nodes (no HTML strings) */
  function setBusy(b, busy) {
    if (busy) {
      b._nodes = Array.prototype.slice.call(b.childNodes);
      var sp = document.createElement('span'); sp.className = 'spinner'; sp.setAttribute('aria-hidden', 'true');
      b.replaceChildren(sp, document.createTextNode('Sending\u2026'));
      b.disabled = true; b.setAttribute('aria-busy', 'true');
    } else {
      if (b._nodes) { b.replaceChildren.apply(b, b._nodes); b._nodes = null; }
      b.disabled = false; b.removeAttribute('aria-busy');
    }
  }

  function submitNetlify(form) {
    var data = new FormData(form);
    return fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(data).toString()
    }).then(function (r) { if (!r.ok) throw new Error('Form failed: ' + r.status); return r; });
  }

  /* Custom select (Service) ----------------------------------------------- */
  function initSelect(root) {
    var trigger = root.querySelector('.select-trigger');
    var valueEl = root.querySelector('.select-value');
    var hidden = root.querySelector('input[type="hidden"]');
    var list = root.querySelector('.listbox');
    var opts = Array.prototype.slice.call(list.querySelectorAll('.option'));
    var placeholder = valueEl.textContent;
    var selected = -1, active = 0, open = false;

    function render() {
      trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
      list.hidden = !open;
      opts.forEach(function (o, i) {
        o.classList.toggle('is-active', open && i === active);
        o.setAttribute('aria-selected', i === selected ? 'true' : 'false');
      });
      if (open) trigger.setAttribute('aria-activedescendant', opts[active].id); else trigger.removeAttribute('aria-activedescendant');
      valueEl.textContent = selected >= 0 ? opts[selected].dataset.value : placeholder;
      trigger.dataset.empty = selected >= 0 ? 'false' : 'true';
      hidden.value = selected >= 0 ? opts[selected].dataset.value : '';
    }
    function choose(i) { selected = i; active = i; open = false; render(); }
    root.reset = function () { selected = -1; active = 0; open = false; render(); };

    trigger.addEventListener('click', function () { open = !open; active = selected >= 0 ? selected : 0; render(); });
    trigger.addEventListener('keydown', function (e) {
      var k = e.key, n = opts.length;
      if (!open) {
        if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ') { e.preventDefault(); open = true; active = selected >= 0 ? selected : 0; render(); }
        return;
      }
      if (k === 'ArrowDown') { e.preventDefault(); active = Math.min(n - 1, active + 1); }
      else if (k === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); }
      else if (k === 'Home' || k === 'PageUp') { e.preventDefault(); active = 0; }
      else if (k === 'End' || k === 'PageDown') { e.preventDefault(); active = n - 1; }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(active); return; }
      else if (k === 'Escape') { e.preventDefault(); open = false; }
      else if (k === 'Tab') { open = false; }
      else if (k.length === 1 && /\S/.test(k)) {
        var c = k.toLowerCase();
        for (var j = 1; j <= n; j++) { var i = (active + j) % n; if (opts[i].dataset.value.toLowerCase().indexOf(c) === 0) { active = i; break; } }
      }
      render();
    });
    opts.forEach(function (o, i) {
      o.addEventListener('mousedown', function (e) { e.preventDefault(); });
      o.addEventListener('click', function () { choose(i); trigger.focus(); });
      o.addEventListener('mouseenter', function () { active = i; render(); });
    });
    root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) { open = false; render(); } });
    render();
  }

  /* Location suggestions --------------------------------------------------- */
  var LOCS = [['Phalaborwa','Limpopo'],['Polokwane','Limpopo'],['Tzaneen','Limpopo'],['Mokopane','Limpopo'],['Thabazimbi','Limpopo'],['Lephalale','Limpopo'],['Burgersfort','Limpopo'],['Steelpoort','Limpopo'],['Musina','Limpopo'],['Giyani','Limpopo'],['Hoedspruit','Limpopo'],['Gravelotte','Limpopo'],['Northam','Limpopo'],['Mbombela (Nelspruit)','Mpumalanga'],['eMalahleni (Witbank)','Mpumalanga'],['Middelburg','Mpumalanga'],['Secunda','Mpumalanga'],['Barberton','Mpumalanga'],['Lydenburg','Mpumalanga'],['Rustenburg','North West'],['Brits','North West'],['Klerksdorp','North West'],['Carletonville','Gauteng'],['Johannesburg','Gauteng'],['Pretoria','Gauteng'],['Welkom','Free State'],['Kathu','Northern Cape'],['Sishen','Northern Cape'],['Postmasburg','Northern Cape'],['Kimberley','Northern Cape'],['Richards Bay','KwaZulu-Natal']];
  function initSuggest(root) {
    var input = root.querySelector('input');
    var list = root.querySelector('.listbox');
    var matches = [], active = -1, open = false;
    function compute() {
      var q = input.value.trim().toLowerCase();
      if (!q) return [];
      return LOCS.map(function (l) { return { name: l[0], prov: l[1], at: l[0].toLowerCase().indexOf(q), pat: l[1].toLowerCase().indexOf(q), q: q }; })
        .filter(function (m) { return m.at >= 0 || m.pat >= 0; })
        .sort(function (a, b) { var r = function (m) { return m.at === 0 ? 0 : m.at > 0 ? 1 : 2; }; return r(a) - r(b) || a.name.localeCompare(b.name); })
        .slice(0, 6);
    }
    function render() {
      var q = input.value.trim().toLowerCase();
      var show = open && matches.length > 0 && !(matches.length === 1 && matches[0].name.toLowerCase() === q);
      list.hidden = !show;
      input.setAttribute('aria-expanded', show ? 'true' : 'false');
      if (show && active >= 0) input.setAttribute('aria-activedescendant', 'loc-opt-' + active); else input.removeAttribute('aria-activedescendant');
      if (!show) { list.replaceChildren(); return; }
      list.replaceChildren.apply(list, matches.map(function (m, i) {
        var at = m.at >= 0 ? m.at : 0, len = m.at >= 0 ? m.q.length : 0;
        var li = document.createElement('li');
        li.className = 'option' + (i === active ? ' is-active' : '');
        li.id = 'loc-opt-' + i; li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', String(i === active)); li.dataset.i = String(i);
        var label = document.createElement('span'), mark = document.createElement('mark');
        mark.textContent = m.name.slice(at, at + len);
        label.append(m.name.slice(0, at), mark, m.name.slice(at + len));
        var prov = document.createElement('span'); prov.className = 'prov'; prov.textContent = m.prov.toUpperCase();
        li.append(label, prov);
        return li;
      }));
    }
    function take(i) { var m = matches[i]; input.value = m.name + ', ' + m.prov; open = false; active = -1; matches = compute(); render(); }
    input.addEventListener('input', function () { matches = compute(); active = -1; open = true; render(); });
    input.addEventListener('focus', function () { matches = compute(); open = true; render(); });
    input.addEventListener('keydown', function (e) {
      var k = e.key, shown = !list.hidden;
      if (!shown) { if (k === 'ArrowDown' && matches.length) { e.preventDefault(); open = true; active = 0; render(); } return; }
      if (k === 'ArrowDown') { e.preventDefault(); active = Math.min(matches.length - 1, active + 1); render(); }
      else if (k === 'ArrowUp') { e.preventDefault(); active = Math.max(-1, active - 1); render(); }
      else if (k === 'Enter' && active >= 0) { e.preventDefault(); take(active); }
      else if (k === 'Escape') { e.preventDefault(); open = false; active = -1; render(); }
      else if (k === 'Tab') { open = false; render(); }
    });
    list.addEventListener('mousedown', function (e) { e.preventDefault(); });
    list.addEventListener('click', function (e) { var li = e.target.closest('.option'); if (li) take(+li.dataset.i); });
    list.addEventListener('mousemove', function (e) { var li = e.target.closest('.option'); if (li && +li.dataset.i !== active) { active = +li.dataset.i; render(); } });
    root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) { open = false; render(); } });
  }

  /* Enquiry form ----------------------------------------------------------- */
  var form = document.getElementById('enquiry-form');
  if (form) {
    var select = form.querySelector('[data-select]');
    if (select) initSelect(select);
    var suggest = form.querySelector('[data-suggest]');
    if (suggest) initSuggest(suggest);
    var success = document.getElementById('enquiry-success');
    var btn = form.querySelector('button[type="submit"]');
    var alertEl = form.querySelector('.form-alert');
    var rules = {
      name: function (v) { return v ? '' : 'Please enter your name.'; },
      email: function (v) { return !v ? 'Please enter your email address.' : (/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Please check your email address.'); },
      details: function (v) { return v ? '' : 'Please tell us a little about the site.'; }
    };
    function setError(name, msg) {
      var f = form.elements[name], e = document.getElementById('err-' + name);
      f.setAttribute('aria-invalid', msg ? 'true' : 'false');
      e.textContent = msg;
    }
    Object.keys(rules).forEach(function (n) {
      form.elements[n].addEventListener('input', function () { if (form.elements[n].getAttribute('aria-invalid') === 'true') setError(n, ''); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (btn.disabled) return;
      alertEl.textContent = '';
      var first = null;
      Object.keys(rules).forEach(function (n) {
        var msg = rules[n]((form.elements[n].value || '').trim());
        setError(n, msg);
        if (msg && !first) first = n;
      });
      if (first) { form.elements[first].focus(); return; }
      setBusy(btn, true);
      var name = form.elements.name.value.trim().split(/\s+/)[0];
      submitNetlify(form).then(function () {
        document.getElementById('success-name').textContent = name || 'there';
        form.hidden = true; success.hidden = false;
        success.querySelector('h2').focus();
      }).catch(function () {
        alertEl.textContent = 'Sorry, your enquiry could not be sent. Please try again, or email thokozani7@gmail.com.';
      }).then(function () {
        setBusy(btn, false);
      });
    });
    var again = document.getElementById('enquiry-again');
    if (again) again.addEventListener('click', function () {
      form.reset(); if (select && select.reset) select.reset();
      Object.keys(rules).forEach(function (n) { setError(n, ''); });
      success.hidden = true; form.hidden = false; form.elements.name.focus();
    });
  }

  /* Follow-up popup -------------------------------------------------------- */
  var backdrop = document.getElementById('invite');
  if (backdrop && !body.hasAttribute('data-no-invite') && store.get('tg-invite') !== 'done' && store.get('tg-invite-later', true) !== '1') {
    var dialog = backdrop.querySelector('.invite');
    var inviteForm = document.getElementById('invite-form');
    var inviteDone = document.getElementById('invite-done');
    var prevFocus = null, timer = null;
    function openInvite() {
      if (store.get('tg-invite') === 'done' || store.get('tg-invite-later', true) === '1') return;
      prevFocus = document.activeElement;
      backdrop.hidden = false; document.documentElement.style.overflow = 'hidden';
      var f = inviteForm.querySelector('input[type="email"]'); if (f) f.focus();
    }
    function closeInvite() {
      backdrop.hidden = true; document.documentElement.style.overflow = '';
      if (prevFocus && prevFocus.focus) prevFocus.focus();
    }
    function later() { store.set('tg-invite-later', '1', true); closeInvite(); }
    window.addEventListener('scroll', function first() {
      window.removeEventListener('scroll', first);
      timer = setTimeout(openInvite, 5000);
    }, { passive: true });
    Array.prototype.forEach.call(backdrop.querySelectorAll('[data-invite-close]'), function (b) { b.addEventListener('click', later); });
    backdrop.addEventListener('mousedown', function (e) { if (e.target === backdrop) later(); });
    dialog.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); later(); return; }
      if (e.key !== 'Tab') return;
      var f = Array.prototype.filter.call(dialog.querySelectorAll('button, input, a[href]'), function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    inviteForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = inviteForm.elements.email, consent = inviteForm.elements.consent, err = document.getElementById('err-invite');
      var v = email.value.trim(), msg = '';
      if (!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(v)) msg = 'Please enter a valid email address.';
      else if (!consent.checked) msg = 'Please tick the box so we may contact you.';
      err.textContent = msg; email.setAttribute('aria-invalid', msg && msg.indexOf('email') > -1 ? 'true' : 'false');
      if (msg) return;
      var b = inviteForm.querySelector('button[type="submit"]');
      setBusy(b, true);
      submitNetlify(inviteForm).then(function () {
        store.set('tg-invite', 'done');
        inviteForm.hidden = true; inviteDone.hidden = false;
        setTimeout(closeInvite, 4000);
      }).catch(function () {
        err.textContent = 'Sorry, that did not go through. Please try again.';
      }).then(function () { setBusy(b, false); });
    });
  }
})();
