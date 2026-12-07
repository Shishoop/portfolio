(function () {
  var h = UI.h, img = UI.img, folder = UI.folder;
  var TOOLS = ['photoshop', 'canva', 'figma', 'excel', 'word', 'powerpoint', 'vscode', 'capcut', 'claude', 'gemini', 'jira', 'chatgpt', 'lightroom'];
  var CATS = Store.CATEGORIES.filter(function (c) { return c !== 'custom'; }), SHADES = Store.SHADES;
  function categoriesOf(p) { return Array.isArray(p.categories) ? p.categories : (p.category ? [p.category] : []); }
  function locationOf(p) { return p.location || p.category || CATS[0]; }
  var app = document.getElementById('app');
  var page = document.body.getAttribute('data-page');
  var C;

  // The nav floats over the page with no background. Each item looks at what is directly behind it
  // and switches between black and white, so it stays readable over folders, bars and the marquee.
  function contrastNav(el) {
    var items = el.querySelectorAll('a'), queued = false;
    function rgb(str) {
      var m = /rgba?\(([^)]+)\)/.exec(str || '');
      if (!m) return null;
      var p = m[1].split(/[,\s\/]+/).map(parseFloat);
      return p.length > 3 && p[3] < 0.5 ? null : p;
    }
    function behind(x, y) {
      var stack = document.elementsFromPoint(x, y);
      for (var i = 0; i < stack.length; i++) {
        var n = stack[i];
        if (el.contains(n)) continue;
        var tag = n.tagName.toLowerCase();
        if (tag === 'img' || tag === 'video' || tag === 'canvas' || tag === 'iframe') return 'image';
        var cs = getComputedStyle(n);
        if (n instanceof SVGElement) {
          var fill = tag === 'svg' ? null : rgb(cs.fill);
          if (fill) return fill;
          continue;
        }
        var bg = rgb(cs.backgroundColor);
        if (bg) return bg;
      }
      return [255, 255, 255];
    }
    function update() {
      queued = false;
      Array.prototype.forEach.call(items, function (a) {
        var r = a.getBoundingClientRect();
        if (!r.width) return;
        // Three points across the item, so one that straddles an edge follows the larger part.
        var image = 0, lum = 0, y = r.top + r.height / 2;
        [0.2, 0.5, 0.8].forEach(function (k) {
          var c = behind(r.left + r.width * k, y);
          if (c === 'image') { image++; return; }
          lum += (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000;
        });
        a.classList.toggle('on-image', image >= 2);
        a.classList.toggle('on-dark', image >= 2 || lum / Math.max(1, 3 - image) < 150);
      });
    }
    // Working out what is behind each menu item means asking the browser what is at nine points of the page.
    // On a computer that is done every frame of a scroll; on a phone a few times a second is plenty.
    var patient = window.matchMedia('(pointer: coarse)').matches;
    function queue() { if (!queued) { queued = true; if (patient) setTimeout(update, 130); else requestAnimationFrame(update); } }
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    setInterval(update, 700); // also catches things that move under it without scrolling
    setTimeout(update, 200);
  }

  // The address of a section of the home page, from wherever we are.
  function there(id) { return (page === 'home' ? '' : 'index.html') + '#' + id; }

  // A wording from Admin > Site texts. {name} in it becomes the owner's name.
  function T(key, name) {
    var v = C && C.site ? C.site[key] : '';
    v = typeof v === 'string' ? v : '';
    return name === undefined ? v : v.split('{name}').join(name);
  }

  function nav() {
    document.body.classList.toggle('nav-right', C.site.navSide === 'right'); // Admin > Look & sound: on phones, the menu down the right side
    // The whole portfolio is one page: cover, about, projects, contact, in that order. The menu does not
    // load anything; it glides to the section. From another page (privacy) it goes to that section of home.
    var items = [['about', there('about')], ['projects', there('projects')], ['contact', there('contact')]];
    // On a phone the menu is a floating glass bar of icons along the bottom, with Home as its first item.
    // On wider screens the icons are hidden and the words show instead. The icons are drawn in the
    // text colour, so they flip to white over dark parts of the page just as the words do.
    var ICONS = {
      about: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5v-1.2c0-3 3.2-5 7.5-5s7.5 2 7.5 5v1.2"/>',
      projects: '<path d="M2.5 5.5h6.8l2.4 2.6h9.8v11.4h-19z"/>',
      contact: '<path d="M2.5 5.5h19v13h-19z"/><path d="M2.8 6l9.2 7 9.2-7"/>'
    };
    function item(name, href, current) {
      var ico = h('span', { class: 'ico' + (name === 'home' ? ' flower' : ''), 'aria-hidden': 'true' });
      if (ICONS[name]) ico.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter" stroke-linecap="square">' + ICONS[name] + '</svg>';
      return h('li', { class: name === 'home' ? 'm-only' : null }, h('a', { href: href, 'aria-current': current ? 'page' : null }, ico, h('span', { class: 'lab', text: ({ about: T('navAbout'), projects: T('navProjects'), contact: T('navContact') })[name] || name })));
    }
    var glass = h('div', { class: 'glass' }, h('ul', null, item('home', 'index.html', page === 'home'), items.map(function (i) { return item(i[0], i[1], page === i[0]); })));
    var el = h('nav', { class: 'nav', 'aria-label': 'Main' },
      page === 'home' ? h('span') : h('a', { class: 'home', href: 'index.html', 'aria-label': 'Home' }, h('img', { src: 'assets/flower.png', alt: '' })),
      glass);
    contrastNav(el);
    waterDrop(glass);
    if (page === 'home') {
      // On the home page the menu follows you: it marks whichever section you have scrolled to, and a
      // click glides there instead of jumping.
      var links = { home: glass.querySelector('li.m-only a') }, now = null;
      var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      items.forEach(function (i) { links[i[0]] = glass.querySelector('a[href$="#' + i[0] + '"]'); });
      var spy = function () {
        var cur = 'home', line = window.innerHeight * 0.55;
        items.forEach(function (i) { var sec = document.getElementById(i[0]); if (sec && sec.getBoundingClientRect().top < line) cur = i[0]; });
        if (cur === now) return;
        now = cur;
        Object.keys(links).forEach(function (k) { if (k === cur) links[k].setAttribute('aria-current', 'true'); else links[k].removeAttribute('aria-current'); });
        glass.dispatchEvent(new Event('navchange'));
      };
      Object.keys(links).forEach(function (k) {
        links[k].addEventListener('click', function (e) {
          var sec = k === 'home' ? null : document.getElementById(k);
          if (k !== 'home' && !sec) return;
          e.preventDefault();
          if (sec) sec.scrollIntoView({ behavior: calm, block: 'start' }); else window.scrollTo({ top: 0, behavior: calm });
          try { history.replaceState(null, '', sec ? '#' + k : location.pathname); } catch (err) {}
        });
      });
      window.addEventListener('scroll', spy, { passive: true });
      setTimeout(spy, 0);
    }    return el;
  }

  // The links sit in a pill of glass. A drop of water rests on the current page and runs to whichever link is
  // pointed at: its front edge leaves first so it stretches, two droplets break off and catch up, and it
  // lands with a ripple. The goo filter is what makes the drop and droplets merge like liquid.
  function waterDrop(glass) {
    if (!document.getElementById('goo')) {
      var svg = h('div', { 'aria-hidden': 'true', style: 'position:absolute;width:0;height:0;overflow:hidden' });
      svg.innerHTML = '<svg width="0" height="0"><filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="4"/>' +
        '<feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"/></filter></svg>';
      document.body.appendChild(svg);
    }
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var drop = h('i', { class: 'drop' }), drops = h('span', { class: 'drops' }, drop);
    var wrap = h('span', { class: 'dropwrap', 'aria-hidden': 'true' }, drops);
    glass.insertBefore(wrap, glass.firstChild);
    var home = null, at = null, phone = window.matchMedia('(max-width: 760px)');
    function seen() { var marked = glass.querySelector('a[aria-current]'); home = marked && marked.offsetWidth ? marked : null; return home; } // the Home item only exists on a phone
    // Each edge of the drop is on its own spring, so it glides instead of snapping, can change its mind
    // mid-way without a jump, and the back edge trails the front one (that is the stretch).
    var cur = null, tgt = null, vl = 0, vr = 0, raf = 0, last = 0, busy = false;

    // With the menu standing down the right side of a phone, the drop runs up and down instead of along:
    // "l" and "r" are then its top and bottom edges.
    function upright() { return phone.matches && document.body.classList.contains('nav-right'); }
    function box(a) {
      var g = glass.getBoundingClientRect(), r = a.getBoundingClientRect(), pad = phone.matches ? 2 : r.height * 0.6;
      if (upright()) return { l: r.top - g.top - pad, r: g.bottom - r.bottom - pad };
      return { l: r.left - g.left - pad, r: g.right - r.right - pad };
    }
    function edges(el, a, b) {
      var up = upright();
      el.style.left = up ? '' : a; el.style.right = up ? '' : b; el.style.top = up ? a : ''; el.style.bottom = up ? b : '';
    }
    function paint() { edges(drop, cur.l.toFixed(2) + 'px', cur.r.toFixed(2) + 'px'); }
    function spring(x, v, to, w, dt) { // critically damped: no overshoot, no wobble
      var acc = w * w * (to - x) - 2 * w * v;
      v += acc * dt;
      return [x + v * dt, v];
    }
    function frame(now) {
      var dt = Math.min((now - last) / 1000, 0.034), right = tgt.l > cur.l, s;
      last = now;
      for (var i = 0; i < 2; i++) { // two half steps keep the spring steady on slow frames
        s = spring(cur.l, vl, tgt.l, right ? 11 : 19, dt / 2); cur.l = s[0]; vl = s[1];
        s = spring(cur.r, vr, tgt.r, right ? 19 : 11, dt / 2); cur.r = s[0]; vr = s[1];
      }
      if (Math.abs(tgt.l - cur.l) + Math.abs(tgt.r - cur.r) < 0.4 && Math.abs(vl) + Math.abs(vr) < 4) {
        cur = { l: tgt.l, r: tgt.r }; vl = vr = 0; raf = 0;
        paint();
        ripple();
        return;
      }
      paint();
      raf = requestAnimationFrame(frame);
    }
    // one droplet breaks off the back of the drop and catches up; never more than one at a time
    function droplet(fromMid, toMid) {
      if (busy || upright() || Math.abs(toMid - fromMid) < 30 || window.matchMedia('(pointer: coarse)').matches) return;
      busy = true;
      var size = glass.clientHeight * 0.34;
      var bead = h('i', { class: 'bead', style: 'width:' + size + 'px;height:' + size + 'px;margin:' + (-size / 2) + 'px 0 0 ' + (-size / 2) + 'px;left:' + fromMid + 'px' });
      var end = function () { bead.remove(); busy = false; };
      drops.appendChild(bead);
      bead.animate([{ transform: 'translateX(0) scale(1)' }, { transform: 'translateX(' + (toMid - fromMid) + 'px) scale(.6)' }],
        { duration: 620, delay: 90, easing: 'cubic-bezier(.45, 0, .2, 1)', fill: 'both' }).onfinish = end;
      setTimeout(end, 1200);
    }
    function ripple() {
      var ring = h('i', { class: 'ring' });
      edges(ring, cur.l + 'px', cur.r + 'px');
      wrap.parentNode.insertBefore(ring, wrap.nextSibling);
      ring.animate([{ transform: 'scale(1)', opacity: 0.55 }, { transform: 'scale(1.18, 1.35)', opacity: 0 }],
        { duration: 700, easing: 'cubic-bezier(.2, .6, .3, 1)', fill: 'both' }).onfinish = function () { ring.remove(); };
      setTimeout(function () { ring.remove(); }, 1400);
    }
    function go(a, instant) {
      if (!a) { wrap.classList.remove('show'); at = null; return; }
      if (a === at && !instant) return;
      var to = box(a), fresh = !at || !cur;
      at = a;
      wrap.classList.add('show');
      if (instant || still || fresh) {
        cancelAnimationFrame(raf); raf = 0;
        cur = to; tgt = to; vl = vr = 0;
        paint();
        if (fresh && !instant && !still) drop.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2, .8, .2, 1)' });
        return;
      }
      var w = glass.clientWidth;
      droplet((cur.l + w - cur.r) / 2, (to.l + w - to.r) / 2);
      tgt = to;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    Array.prototype.forEach.call(glass.querySelectorAll('a'), function (a) {
      a.addEventListener('pointerenter', function () { go(a); });
      a.addEventListener('focus', function () { go(a); });
      a.addEventListener('blur', function () { go(home); });
    });
    glass.addEventListener('pointerleave', function () { go(home); });
    function rest() { seen(); if (at && !at.offsetWidth) at = null; if (at || home) go(at || home, true); else go(null); }
    window.addEventListener('resize', rest);
    glass.addEventListener('navchange', function () { seen(); at = null; go(home); }); // the current page mark moved: let the drop flow to it
    setTimeout(rest, 0);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(rest);
  }

  function marquee() {
    var run = [];
    for (var i = 0; i < 40; i++) run.push(h('span', { text: C.site.marquee + ' —' }));
    return h('div', { class: 'marquee', 'aria-hidden': 'true' }, h('div', null, run));
  }

  // Types each role in turn after "and i'm a".
  function typed(roles) {
    var text = h('b', { text: roles[0] });
    var wrap = h('span', { class: 'typed', 'aria-hidden': 'true' }, text, h('span', { class: 'caret' }));
    if (roles.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return wrap;
    var i = 0, n = roles[0].length, deleting = true;
    function tick() {
      var wait;
      if (deleting) {
        if (n > 0) { n--; wait = 38; } else { deleting = false; i = (i + 1) % roles.length; wait = 260; }
      } else if (n < roles[i].length) { n++; wait = 75; } else { deleting = true; wait = 1700; }
      text.textContent = roles[i].slice(0, n);
      setTimeout(tick, wait);
    }
    setTimeout(tick, 1700);
    return wrap;
  }

  // The name inside the greeting is a quiet link to the admin sign in.
  function greeting(s) {
    var at = s.name ? s.greeting.indexOf(s.name) : -1;
    if (at < 0) return s.greeting;
    return [s.greeting.slice(0, at), h('a', { class: 'me', href: 'admin.html', 'aria-label': s.name + ', admin sign in', text: s.name }), s.greeting.slice(at + s.name.length)];
  }

  function aboutBlock(open) {
    var s = C.site;
    var roles = h('div', { class: 'roles', id: 'roles', hidden: !open }, s.roles.map(function (name, i) {
      return h('a', { class: 'role', href: there(CATS[i]) },
        h('span', { class: 'fwrap', style: 'display:block' }, folder(SHADES[i]), h('span', { class: 'num', text: '0' + (i + 1) })),
        name);
    }));
    var more = h('a', { class: 'more', href: '#roles', 'aria-expanded': String(!!open), text: s.whatElse, onclick: function (e) {
      e.preventDefault();
      roles.hidden = !roles.hidden;
      more.setAttribute('aria-expanded', String(!roles.hidden));
      bio.classList.toggle('open', !roles.hidden);
      rule.classList.toggle('open', !roles.hidden);
    } });
    var bio = h('p', { class: 'bio' + (open ? ' open' : '') }, s.bio, more);
    var rule = h('div', { class: 'rule' + (open ? ' open' : '') });
    // Only pointing at "what else?" itself swaps the shading.
    ['mouseenter', 'focus'].forEach(function (ev) { more.addEventListener(ev, function () { bio.classList.add('peek'); }); });
    ['mouseleave', 'blur'].forEach(function (ev) { more.addEventListener(ev, function () { bio.classList.remove('peek'); }); });
    return h('section', { class: 'about', id: 'about' },
      h('div', null,
        h('h2', { 'aria-label': s.greeting + ' ' + s.greetingLead + ' ' + s.roles.join(', ') }, greeting(s), h('br'), s.greetingLead + ' ', typed(s.roles)),
        bio,
        rule,
        roles),
      h('div', { class: 'portrait' }, s.portrait ? img(s.portrait, '', 'Portrait') : null));
  }

  // Each icon gets its own size, height and spacing so the row reads as scattered, then the whole band drifts sideways.
  var SCATTER = [
    [1.25, 0.08, 0.9], [0.7, 0.52, 0.5], [1.5, 0.3, 1.1], [0.85, 0.02, 0.6], [1.1, 0.5, 0.8], [0.6, 0.22, 0.45], [1.4, 0.04, 1.0],
    [0.9, 0.46, 0.7], [1.2, 0.2, 0.55], [0.65, 0.6, 0.9], [1.55, 0.26, 0.75], [0.8, 0.0, 0.5], [1.05, 0.42, 1.0]
  ];
  function tools() {
    function set(hidden) {
      return TOOLS.map(function (t, i) {
        var p = SCATTER[i % SCATTER.length];
        return h('img', { src: 'assets/tools/' + t + '.png', alt: hidden ? '' : t, 'aria-hidden': hidden ? 'true' : null,
          style: '--s:' + p[0] + ';--y:' + p[1] + ';--g:' + p[2] + ';--d:' + (i * -0.7).toFixed(1) + 's' });
      });
    }
    return h('div', { class: 'tools-flow', 'aria-label': 'Tools I use' }, h('div', { class: 'tools-track' }, set(false), set(true)));
  }
  // Drifting icons (on the Projects cover): each tool is ONE element, so it can never be on screen twice. Every pass it picks a new
  // height, size, speed and depth, sometimes crossing in front of the logo and sometimes behind it.
  function heroIcons() {
    var back = h('div', { class: 'hero-flow back', 'aria-hidden': 'true' });
    var front = h('div', { class: 'hero-flow front', 'aria-hidden': 'true' });
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var BANDS = 9, band = Math.floor(Math.random() * BANDS);
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function launch(el, progress) {
      var hero = back.parentNode;
      if (!hero) return;
      var W = hero.clientWidth, H = hero.clientHeight;
      var size = Math.max(34, Math.min(78, W * 0.041)) * rnd(0.6, 1.65);
      band = (band + 2 + Math.floor(Math.random() * 5)) % BANDS; // never the same height twice in a row
      var y = (band + rnd(0.05, 0.95)) / BANDS * (H - size * 1.3);
      back.appendChild(el); // icons always pass behind the logo and text
      el.style.width = size + 'px';
      if (still) { el.style.transform = 'translate(' + (progress || 0) * W + 'px,' + y + 'px)'; return; }
      var spin = rnd(-16, 16);
      var run = el.animate([
        { transform: 'translate(' + (W + size) + 'px,' + y + 'px) rotate(' + (-spin) + 'deg)' },
        { transform: 'translate(' + (-size * 1.6) + 'px,' + (y + rnd(-0.08, 0.08) * H) + 'px) rotate(' + spin + 'deg)' }
      ], { duration: rnd(18000, 40000), easing: 'linear', fill: 'both' });
      if (progress) run.currentTime = progress * run.effect.getComputedTiming().duration;
      run.onfinish = function () { launch(el, 0); };
    }
    var icons = TOOLS.map(function (t) { return h('img', { src: 'assets/tools/' + t + '.png', alt: '' }); });
    icons.sort(function () { return Math.random() - 0.5; });
    return {
      back: back, front: front,
      start: function () {
        icons.forEach(function (el, i) { launch(el, (i + rnd(0.1, 0.9)) / icons.length * 0.94); });
        back.classList.add('go'); front.classList.add('go');
      }
    };
  }
  function link(label, href) {
    return href ? h('a', { href: href, target: '_blank', rel: 'noopener', text: label }) : h('a', { text: label });
  }

  function footer() {
    var s = C.site;
    return h('footer', { class: 'footer' },
      h('div', { class: 'row' },
        h('a', { class: 'logo', href: 'index.html', 'aria-label': 'Home' }, h('img', { src: 'assets/footer-logo.png', alt: 'narsheessho' })),
        h('div', { class: 'links' },
          link('Linkedin', s.linkedin), link('Facebook', s.facebook), link('Instagram', s.instagram),
          h('a', { href: 'mailto:' + s.email, text: s.email }),
          h('a', { href: 'privacy.html', text: T('privacyLabel') || 'Privacy & cookies' }),
          h('div', { class: 'copy', text: s.copyright }))),
      h('div', { class: 'bars' }, CATS.map(function (c, i) {
        return h('a', { class: 'b' + (i + 1), href: there(c), 'aria-label': s.roles[i] + ' projects' });
      })));
  }

  function toTop() {
    var b = h('button', { class: 'totop', 'aria-label': 'Back to top', onclick: function () { window.scrollTo({ top: 0, behavior: 'smooth' }); } }, UI.arrow('up'));
    // Stays out of the way of the footer links at the very bottom of the page.
    var place = function () {
      var nearEnd = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 140;
      b.style.visibility = nearEnd || window.scrollY < 200 ? 'hidden' : '';
    };
    window.addEventListener('scroll', place, { passive: true });
    place();
    return b;
  }

  // Cover liquid: a blob of black magnetic fluid, like the ferrofluid in a visualiser speaker. It is a handful
  // of soft balls that merge wherever they touch. The big ones churn round each other and pulse; the small
  // ones lag behind, so the blob stretches, sheds droplets and swallows them again; and every second or so
  // it "beats", throwing out a ring of spikes the way real ferrofluid does near a magnet. It wanders on its
  // own, and while the mouse is over the cover it is drawn to the pointer. A click or tap on the cover
  // parks it in the middle, where it stays (still churning) until the next click sets it loose again.
  function ferro(hero, opt) {
    opt = opt || {};
    var bigness = opt.size || 1, pace60 = (opt.speed || 1) / 60, song = null, stretch = 0, axis = 0, chrome = !!opt.chrome; // set from Admin > Look & sound
    var canvas = h('canvas', { class: 'ferro', 'aria-hidden': 'true' }), ctx = null;
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W = 0, H = 0, S = 0, dpr = 1, G = 8, cols = 0, rows = 0, field = null, balls = [], raf = 0, born = 0, seen = true, topY = 0, navY = 0;
    var mid = { x: 0, y: 0, vx: 0, vy: 0 }, ptr = { x: 0, y: 0, on: false }, parked = false, floorY = 1e9, beat = 0, nextBeat = 0, lastT = 0, sim = 0, acc = 0, prev = 0, ink = 1, inkTo = 1, anchor = null, blank = false;
    var lite = window.matchMedia('(pointer: coarse)').matches, img = null, px = null, box = null;
    // On a phone the liquid is drawn by the graphics chip itself. A tiny program runs for every pixel of the
    // screen and asks "is this point inside the liquid?", so the edge is razor sharp at the phone's full
    // resolution and costs the processor almost nothing. If a phone cannot do that, it falls back to a small
    // stretched picture (drawLite), which is cheap but soft-edged. Computers trace the outline (draw).
    var gl = null, glu = null, glBuf = new Float32Array(26 * 3);
    function glSetup() {
      function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
      var vs = shader(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }');
      // Two finishes. Ink: flat black with one soft highlight. Chrome: the same shape, but each point is given
      // a slope from how fast the liquid thins out there, and that slope picks a shade the way polished metal
      // mirrors a bright sky over a dark horizon: pale across the top and middle, a dark band low on the
      // sides, a thin dark rim, and a little rainbow sheen along the edges.
      var fs = shader(gl.FRAGMENT_SHADER, !chrome
        ? 'precision highp float; uniform vec2 res; uniform vec3 ball[26]; uniform vec3 shine; uniform float time;' +
          'void main(){ vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y); float f = 0.0;' +
          'for (int i = 0; i < 26; i++) { vec2 d = p - ball[i].xy; f += ball[i].z * ball[i].z / (dot(d, d) + 0.01); }' +
          'float a = smoothstep(0.97, 1.03, f); float g = 0.2 * max(0.0, 1.0 - distance(p, shine.xy) / shine.z);' +
          'gl_FragColor = vec4(vec3(g) * a, a); }'
        : 'precision highp float; uniform vec2 res; uniform vec3 ball[26]; uniform vec3 shine; uniform float time;' +
          'void main(){ vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y); float f = 0.0; vec2 g = vec2(0.0);' +
          'for (int i = 0; i < 26; i++) { vec2 d = p - ball[i].xy; float q = dot(d, d) + 0.01; float w = ball[i].z * ball[i].z / q; f += w; g -= 2.0 * w * d / q; }' +
          'float a = smoothstep(0.97, 1.03, f);' +
          'float t = clamp((f - 1.0) / 1.6, 0.0, 1.0); float edge = 1.0 - smoothstep(0.0, 1.0, t);' +
          'vec2 nd = g / (length(g) + 0.000001); vec2 n = -nd * edge;' +
          'float v = clamp(0.5 - 0.5 * n.y + 0.06 * sin(n.x * 4.0 + time * 0.9), 0.0, 1.0);' +
          'float c = mix(0.55, 0.80, smoothstep(0.0, 0.25, v));' +
          'c = mix(c, 0.12, smoothstep(0.25, 0.36, v)); c = mix(c, 1.0, smoothstep(0.36, 0.44, v));' +
          'c = mix(c, 0.88, smoothstep(0.44, 0.70, v)); c = mix(c, 0.97, smoothstep(0.70, 1.0, v));' +
          'c *= mix(0.4, 1.0, smoothstep(0.0, 0.12, t));' +
          'vec3 hue = 0.5 + 0.5 * cos(6.2832 * (edge * 1.3 + atan(nd.y, nd.x + 0.00001) * 0.16 + vec3(0.0, 0.33, 0.67)) + time * 0.4);' +
          'vec3 col = mix(vec3(c), vec3(c) * 0.6 + hue * 0.45, edge * edge * 0.5);' +
          'col += 0.22 * max(0.0, 1.0 - distance(p, shine.xy) / shine.z);' +
          'gl_FragColor = vec4(min(col, vec3(1.0)) * a, a); }');
      if (!vs || !fs) return false;
      var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle that covers the screen
      var at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      glu = { res: gl.getUniformLocation(pr, 'res'), ball: gl.getUniformLocation(pr, 'ball'), shine: gl.getUniformLocation(pr, 'shine'), time: gl.getUniformLocation(pr, 'time') };
      gl.clearColor(0, 0, 0, 0);
      return true;
    }
    if (lite || chrome) { // (chrome is always drawn this way, on computers too: it needs a shade worked out for every point)
      try { gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); } catch (e) { gl = null; }
      if (gl && !glSetup()) { gl = null; canvas = h('canvas', { class: 'ferro', 'aria-hidden': 'true' }); } // a canvas that tried and failed cannot be reused
      if (gl) {
        canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
        canvas.addEventListener('webglcontextrestored', function () { glSetup(); if (W) gl.viewport(0, 0, canvas.width, canvas.height); });
      }
    }
    if (!gl) ctx = canvas.getContext('2d');
    function drawGL(t) {
      var grow = still ? 1 : Math.min(1, (t - born) / 1.6), n, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      grow = 1 - Math.pow(1 - grow, 3);
      ink += (inkTo - ink) * 0.2;
      for (n = 0; n < 26; n++) {
        var b = balls[n], rr = b ? b.r * S * grow * ink * (b.big ? 1 + 0.16 * Math.sin(t * 3.4 + b.p) + beat * 0.12 : 1) : 0;
        if (rr < 0.4) { glBuf[n * 3] = -1e5; glBuf[n * 3 + 1] = -1e5; glBuf[n * 3 + 2] = 0; continue; }
        glBuf[n * 3] = b.x * dpr; glBuf[n * 3 + 1] = b.y * dpr; glBuf[n * 3 + 2] = rr * dpr;
        var reach = rr * 4.6;
        if (b.x - reach < x0) x0 = b.x - reach; if (b.x + reach > x1) x1 = b.x + reach; if (b.y - reach < y0) y0 = b.y - reach; if (b.y + reach > y1) y1 = b.y + reach;
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (x1 < x0) return;
      // only the patch of screen the liquid could be in is worked out at all
      x0 = Math.max(0, Math.floor(x0 * dpr)); y0 = Math.max(0, Math.floor(y0 * dpr)); x1 = Math.min(canvas.width, Math.ceil(x1 * dpr)); y1 = Math.min(canvas.height, Math.ceil(y1 * dpr));
      if (x1 <= x0 || y1 <= y0) return;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, canvas.height - y1, x1 - x0, y1 - y0);
      gl.uniform2f(glu.res, canvas.width, canvas.height);
      gl.uniform3fv(glu.ball, glBuf);
      gl.uniform3f(glu.shine, (mid.x - S * 0.04) * dpr, (mid.y - S * 0.06) * dpr, S * 0.13 * dpr);
      if (glu.time) gl.uniform1f(glu.time, t % 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    hero.insertBefore(canvas, hero.firstChild);
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function size() {
      var r = hero.getBoundingClientRect();
      W = r.width; H = r.height; S = Math.min(W, H) * bigness;
      // On a phone the liquid is painted a different, much cheaper way (see drawLite): a small picture, one
      // dot for every 2 x 2 points of screen, that the phone's graphics chip stretches to full size.
      if (gl) {
        dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
        G = 8; cols = 1; rows = 1;
      } else if (lite) {
        G = 2; cols = Math.ceil(W / G); rows = Math.ceil(H / G);
        canvas.width = cols; canvas.height = rows;
        img = ctx.createImageData(cols, rows); px = new Uint32Array(img.data.buffer); box = null;
      } else {
        dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        G = Math.max(4, Math.round(S / 150));
        cols = Math.ceil(W / G) + 1; rows = Math.ceil(H / G) + 1;
      }
      field = new Float32Array(cols * rows);
      // keep the liquid clear of the menu, whether the menu sits along the top or (on a phone) the bottom
      var navEl = document.querySelector('.nav .glass'), nr = navEl ? navEl.getBoundingClientRect() : null;
      navY = 0; floorY = 1e9;
      if (nr && nr.width < W * 0.4) { /* a menu standing at the side leaves the liquid the whole cover */ } else if (nr && nr.top - r.top > H / 2) floorY = nr.top - r.top - 10; else if (nr) navY = nr.bottom - r.top + 10;
      topY = navY + S * 0.17;
      if (!balls.length) {
        mid.x = W * 0.5; mid.y = H * 0.55;
        for (var i = 0; i < 26; i++) {
          // six big balls make the body, ten droplets trail it, ten "spikes" wait inside for each beat
          var kind = i < 6 ? 0 : i < 16 ? 1 : 2;
          balls.push({ kind: kind, big: kind === 0,
            r: kind === 0 ? rnd(0.036, 0.062) : kind === 1 ? rnd(0.009, 0.024) : rnd(0.013, 0.022),
            reach: kind === 0 ? rnd(0.04, 0.13) : kind === 1 ? rnd(0.12, 0.3) : rnd(0.03, 0.06),
            k: kind === 0 ? rnd(0.03, 0.07) : kind === 1 ? rnd(0.006, 0.02) : rnd(0.06, 0.1),
            f: kind === 1 ? rnd(0.5, 1.6) : rnd(0.9, 2.3), g: kind === 1 ? rnd(0.5, 1.6) : rnd(0.9, 2.3), p: rnd(0, 6.3), q: rnd(0, 6.3),
            a: (i - 16) / 10 * 6.283 + rnd(-0.2, 0.2), x: mid.x, y: mid.y, vx: 0, vy: 0 });
        }
      }
    }
    function step(t) {
      // where the blob wants to be: the middle if it is parked, the pointer if that is over the cover,
      // otherwise a wandering path of its own
      // (on a phone, the way it is being tilted takes the place of the pointer: the liquid runs to the low side)
      var tx = parked ? W * 0.5 : ptr.on ? ptr.x : tilt.on ? W * (0.5 + tilt.x * 0.32) + S * 0.03 * Math.sin(t * 1.3) : W * (0.5 + 0.3 * Math.sin(t * 0.41) + 0.1 * Math.sin(t * 1.07 + 1));
      var ty = parked ? H * 0.5 : ptr.on ? ptr.y : tilt.on ? H * (0.5 + tilt.y * 0.34) + S * 0.03 * Math.cos(t * 1.1) : H * (0.52 + 0.2 * Math.sin(t * 0.53 + 2) + 0.07 * Math.cos(t * 0.93));
      if (anchor) { tx = anchor.x; ty = anchor.y; } // being refilled from the name tube: it stays where the ink is landing
      ty = Math.min(floorY - S * 0.17, Math.max(topY, ty));
      mid.vx = (mid.vx + (tx - mid.x) * 0.02) * 0.9; mid.vy = (mid.vy + (ty - mid.y) * 0.02) * 0.9;
      mid.x += mid.vx; mid.y += mid.vy;
      // the beat: at uneven intervals everything is kicked outward and the spikes shoot out, then it all settles
      var dt = Math.min(0.05, Math.max(0, t - lastT)), kick = false;
      lastT = t; beat *= Math.pow(0.02, dt);
      // With a song playing, the beat is the song's: every thump of its bass kicks the liquid, and it swells
      // with the loudness in between. Otherwise it keeps its own uneven time.
      var sb = song ? song() : null;
      if (sb) {
        nextBeat = t + 0.8;
        if (sb.hit) { beat = Math.max(beat, Math.min(1.6, sb.hit)); kick = true; }
        beat = Math.max(beat, Math.min(1.2, sb.level * 0.7));
      } else if (t > nextBeat) { nextBeat = t + rnd(0.7, 1.7); beat = 1; kick = true; }
      // What makes it look alive, like ferrofluid in front of a speaker: on every beat a few arms are flung out
      // of the body and drawn back, the whole body is pulled long in one direction and springs back, and it
      // lurches a little. With a song, all of that is harder the louder the music is.
      var loud = sb ? Math.min(1.5, sb.level) : 0;
      stretch *= Math.pow(0.03, dt);
      if (kick) {
        var force = sb ? Math.min(1.5, 0.6 + sb.hit * 0.6) : 0.75;
        for (var arm = 0; arm < (sb ? 4 : 2); arm++) balls[16 + Math.floor(Math.random() * 10)].jet = rnd(0.6, 1) * force;
        axis = rnd(0, 6.283); stretch = force;
        var lurch = S * 0.008 * force; mid.vx += Math.cos(axis) * lurch; mid.vy += Math.sin(axis) * lurch;
      }
      var axc = Math.cos(axis), axs = Math.sin(axis);
      var turn = t * 0.9; // the body slowly churns round its own middle
      for (var i = 0; i < balls.length; i++) {
        var b = balls[i], ax, ay;
        if (b.kind === 2) { // a spike: tucked inside the body, thrown outward on the beat
          b.jet = (b.jet || 0) * Math.pow(0.05, dt);
          if (!b.r0) b.r0 = b.r;
          b.r = b.r0 * (1 + b.jet * 1.1); // an arm is fat while it is out, so it stays joined to the body until the very tip
          var out = (b.reach + beat * 0.15 + b.jet * 0.17 + loud * 0.04 * (0.5 + 0.5 * Math.sin(t * 11 + b.a * 3))) * S, an = b.a + turn * 0.6;
          ax = mid.x + Math.cos(an) * out; ay = mid.y + Math.sin(an) * out;
        } else {
          var c = Math.cos(turn * (b.kind ? 0.4 : 1)), s = Math.sin(turn * (b.kind ? 0.4 : 1));
          var wide = b.kind ? 1 : 1 + loud * 0.35;
          var ox = Math.cos(t * b.f + b.p) * b.reach * S * wide, oy = Math.sin(t * b.g + b.q) * b.reach * S * wide;
          var rx = ox * c - oy * s, ry = ox * s + oy * c;
          if (!b.kind) { // pulled long along one line, and thinner across it
            var al = (rx * axc + ry * axs) * (1 + stretch * 0.9), ac = (ry * axc - rx * axs) * (1 - Math.min(0.5, stretch * 0.3));
            rx = axc * al - axs * ac; ry = axs * al + axc * ac;
          }
          ax = mid.x + rx; ay = mid.y + ry;
        }
        if (kick && b.kind !== 2) { var kx = b.x - mid.x, ky = b.y - mid.y, kl = Math.sqrt(kx * kx + ky * ky) || 1; b.vx += kx / kl * S * 0.012; b.vy += ky / kl * S * 0.012; }
        b.vx = (b.vx + (ax - b.x) * b.k) * 0.9; b.vy = (b.vy + (ay - b.y) * b.k) * 0.9;
        b.x += b.vx; b.y += b.vy;
        var rr = b.r * S * 1.2, roof = navY + rr, fl = floorY - rr; // droplets bounce off an invisible line beside the menu
        if (b.y < roof) { b.y = roof; b.vy = Math.abs(b.vy) * 0.3; }
        if (b.y > fl) { b.y = fl; b.vy = -Math.abs(b.vy) * 0.3; }
      }
    }
    // The phone version of draw(). It works out the same "how much liquid is here" number, but for each dot of
    // a small picture, and simply colours the dots that are inside. There are no outlines to trace, fill or
    // clip, which is what made the full version heavy when the blob was large. Only the part of the picture
    // the liquid touches (now, or a frame ago) is redone.
    function drawLite(t) {
      var grow = still ? 1 : Math.min(1, (t - born) / 1.6), i, j, n;
      grow = 1 - Math.pow(1 - grow, 3);
      ink += (inkTo - ink) * 0.2;
      var bi0 = cols, bi1 = -1, bj0 = rows, bj1 = -1;
      field.fill(0);
      for (n = 0; n < balls.length; n++) {
        var b = balls[n], rr = b.r * S * grow * ink * (b.big ? 1 + 0.16 * Math.sin(t * 3.4 + b.p) + beat * 0.12 : 1), r2 = rr * rr;
        if (rr < 0.4) continue;
        var reach = rr * 4.6, i0 = Math.max(0, Math.floor((b.x - reach) / G)), i1 = Math.min(cols - 1, Math.ceil((b.x + reach) / G));
        var j0 = Math.max(0, Math.floor((b.y - reach) / G)), j1 = Math.min(rows - 1, Math.ceil((b.y + reach) / G));
        if (i1 < i0 || j1 < j0) continue;
        if (i0 < bi0) bi0 = i0; if (i1 > bi1) bi1 = i1; if (j0 < bj0) bj0 = j0; if (j1 > bj1) bj1 = j1;
        for (j = j0; j <= j1; j++) {
          var dy = (j + 0.5) * G - b.y, dy2 = dy * dy + 0.01, row = j * cols;
          for (i = i0; i <= i1; i++) { var dx = (i + 0.5) * G - b.x; field[row + i] += r2 / (dx * dx + dy2); }
        }
      }
      var now = bi1 >= bi0 ? [bi0, bj0, bi1, bj1] : null, a0, a1, c0, c1;
      if (!now && !box) return;
      a0 = Math.min(now ? now[0] : cols, box ? box[0] : cols); c0 = Math.min(now ? now[1] : rows, box ? box[1] : rows);
      a1 = Math.max(now ? now[2] : -1, box ? box[2] : -1); c1 = Math.max(now ? now[3] : -1, box ? box[3] : -1);
      var hx = mid.x - S * 0.04, hy = mid.y - S * 0.06, hr2 = S * 0.13 * S * 0.13; // the soft sheen that makes it look wet
      for (j = c0; j <= c1; j++) {
        var rw = j * cols, py = (j + 0.5) * G - hy, py2 = py * py;
        for (i = a0; i <= a1; i++) {
          var f = field[rw + i];
          if (f < 0.88) { px[rw + i] = 0; continue; }
          var al = f >= 1.12 ? 255 : ((f - 0.88) / 0.24 * 255) | 0, qx = (i + 0.5) * G - hx, d2 = qx * qx + py2;
          var g = d2 < hr2 ? (51 * (1 - Math.sqrt(d2 / hr2))) | 0 : 0;
          px[rw + i] = (al << 24 | g << 16 | g << 8 | g) >>> 0;
        }
      }
      ctx.putImageData(img, 0, 0, a0, c0, a1 - a0 + 1, c1 - c0 + 1);
      box = now;
    }
    function draw(t) {
      if (gl) { drawGL(t); return; }
      if (lite) { drawLite(t); return; }
      var grow = still ? 1 : Math.min(1, (t - born) / 1.6), i, j, n;
      grow = 1 - Math.pow(1 - grow, 3);
      ink += (inkTo - ink) * 0.2; // how much of the liquid is still on the cover; the rest has gone to the name tube
      field.fill(0);
      for (n = 0; n < balls.length; n++) {
        var b = balls[n], rr = b.r * S * grow * ink * (b.big ? 1 + 0.16 * Math.sin(t * 3.4 + b.p) + beat * 0.12 : 1), r2 = rr * rr;
        // a ball only matters near itself, so only that patch of the grid is touched
        var reach = rr * 5, i0 = Math.max(0, Math.floor((b.x - reach) / G)), i1 = Math.min(cols - 1, Math.ceil((b.x + reach) / G));
        var j0 = Math.max(0, Math.floor((b.y - reach) / G)), j1 = Math.min(rows - 1, Math.ceil((b.y + reach) / G));
        for (j = j0; j <= j1; j++) for (i = i0; i <= i1; i++) {
          var dx = i * G - b.x, dy = j * G - b.y;
          field[j * cols + i] += r2 / (dx * dx + dy * dy + 0.01);
        }
      }
      // trace the edge of the liquid: everywhere the balls add up to 1 or more is inside
      var path = new Path2D();
      for (j = 0; j < rows - 1; j++) {
        var run = -1;
        for (i = 0; i < cols - 1; i++) {
          var a = field[j * cols + i], bb = field[j * cols + i + 1], c = field[(j + 1) * cols + i + 1], d = field[(j + 1) * cols + i];
          var A = a >= 1, B = bb >= 1, C = c >= 1, D = d >= 1;
          if (A && B && C && D) { if (run < 0) run = i; continue; }
          if (run >= 0) { path.rect(run * G, j * G, (i - run) * G, G); run = -1; }
          if (!A && !B && !C && !D) continue;
          var x0 = i * G, y0 = j * G, pts = [];
          if (A) pts.push(x0, y0);
          if (A !== B) pts.push(x0 + G * (1 - a) / (bb - a), y0);
          if (B) pts.push(x0 + G, y0);
          if (B !== C) pts.push(x0 + G, y0 + G * (1 - bb) / (c - bb));
          if (C) pts.push(x0 + G, y0 + G);
          if (C !== D) pts.push(x0 + G * (1 - d) / (c - d), y0 + G);
          if (D) pts.push(x0, y0 + G);
          if (D !== A) pts.push(x0, y0 + G * (1 - a) / (d - a));
          path.moveTo(pts[0], pts[1]);
          for (n = 2; n < pts.length; n += 2) path.lineTo(pts[n], pts[n + 1]);
          path.closePath();
        }
        if (run >= 0) path.rect(run * G, j * G, (cols - 1 - run) * G, G);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#000';
      ctx.fill(path);
      // a soft sheen, so it reads as wet rather than flat
      ctx.save(); ctx.clip(path);
      var sx = mid.x - S * 0.04, sy = mid.y - S * 0.06, glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, S * 0.13);
      glow.addColorStop(0, 'rgba(255,255,255,.2)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    function frame(now) {
      raf = 0;
      if (!seen || document.hidden) return;
      // The motion is worked out in fixed 1/60 second steps, however often the screen redraws, so the
      // liquid moves at the same speed on a slow laptop and on a 120 Hz phone.
      var t = now / 1000, guard = 0;
      acc += Math.min(0.2, prev ? t - prev : 0); prev = t;
      // While every drop of it is away in the name tube there is nothing to move or draw: wipe once and idle.
      if (inkTo <= 0 && ink < 0.01) { if (!blank) { if (gl) { gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); } else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); if (px) { px.fill(0); box = null; } } blank = true; } ink = 0; acc = 0; raf = requestAnimationFrame(frame); return; }
      blank = false;
      while (acc >= 1 / 60 && guard++ < 10) { sim += pace60; step(sim); acc -= 1 / 60; }
      draw(t);
      raf = requestAnimationFrame(frame);
    }
    function wake() { if (born && !raf && !still) { prev = 0; raf = requestAnimationFrame(frame); } }
    function point(e) {
      var r = hero.getBoundingClientRect();
      ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top;
      ptr.on = ptr.x >= 0 && ptr.y >= 0 && ptr.x <= r.width && ptr.y <= r.height;
    }
    window.addEventListener('pointermove', function (e) { if (!e.pointerType || e.pointerType === 'mouse') point(e); }, { passive: true });
    // One click or tap parks the liquid in the middle; the next sets it loose again, heading for where you clicked.
    // Tilt: a phone reports how it is being held. Leaning it left or right, or standing it up or laying it
    // back, slides the liquid that way. The angle it is held at when this starts counts as level. iPhones
    // only share this after asking, and only in answer to a tap, so the first tap anywhere does the asking.
    var tilt = { on: false, x: 0, y: 0, base: null }, asked = false, justAsked = false;
    function lean(e) {
      if (e.gamma === null || e.beta === null) return;
      if (tilt.base === null) tilt.base = e.beta;
      var gx = Math.max(-1, Math.min(1, e.gamma / 28)), gy = Math.max(-1, Math.min(1, (e.beta - tilt.base) / 28));
      tilt.x += (gx - tilt.x) * 0.2; tilt.y += (gy - tilt.y) * 0.2; // smoothed, so a shaky hand does not make it jitter
      tilt.on = true;
    }
    function listen() { window.addEventListener('deviceorientation', lean, { passive: true }); }
    var touchy = window.matchMedia('(hover: none) and (pointer: coarse)').matches, DOE = window.DeviceOrientationEvent;
    if (touchy && DOE && !still && opt.tilt !== false) {
      if (typeof DOE.requestPermission === 'function') {
        document.addEventListener('click', function ask() {
          if (asked) return;
          asked = true; justAsked = true; setTimeout(function () { justAsked = false; }, 0);
          document.removeEventListener('click', ask, true);
          try { DOE.requestPermission().then(function (ans) { if (ans === 'granted') listen(); }, function () {}); } catch (err) {}
        }, true);
      } else listen();
    }
    hero.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a, button, .nav')) return;
      if (justAsked) return; // that tap was spent on asking to use the tilt sensor
      parked = !parked;
      beat = 1; nextBeat = sim + 0.9;
      if (!parked) { point(e); if (e.pointerType && e.pointerType !== 'mouse') setTimeout(function () { ptr.on = false; }, 1600); } // after a tap it wanders off again
    });
    document.addEventListener('pointerleave', function () { ptr.on = false; });
    document.addEventListener('visibilitychange', wake);
    if (window.IntersectionObserver) new IntersectionObserver(function (en) { seen = en[0].isIntersecting; wake(); }).observe(hero);
    var timer;
    window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(function () { size(); if (still && born) draw(born + 9); }, 150); });
    return {
      // where the middle of the liquid is on screen right now, and how much of it should stay on the cover
      where: function () { if (!born) return null; var r = hero.getBoundingClientRect(); return { x: r.left + mid.x, y: r.top + mid.y }; },
      ink: function (v) { inkTo = Math.max(0, Math.min(1, v)); if (!raf) ink = inkTo; },
      // Start the liquid afresh at a point on the screen (where ink coming back from the tube lands) and keep
      // it there until released. Returns the spot actually used, which is kept inside the cover.
      spawn: function (vx, vy) {
        if (!born) return null;
        var r = hero.getBoundingClientRect(), m = S * 0.16;
        anchor = { x: Math.max(m, Math.min(W - m, vx - r.left)), y: Math.max(topY, Math.min(Math.min(H, floorY) - S * 0.2, vy - r.top)) };
        mid.x = anchor.x; mid.y = anchor.y; mid.vx = mid.vy = 0;
        balls.forEach(function (b) { b.x = anchor.x; b.y = anchor.y; b.vx = b.vy = 0; });
        parked = false; ptr.on = false;
        return { x: r.left + anchor.x, y: r.top + anchor.y };
      },
      release: function () { anchor = null; },
      beatFrom: function (fn) { song = fn; }, // fn() gives { level, hit } while a song is playing, or null
      start: function () {
        size();
        born = performance.now() / 1000;
        canvas.classList.add('go');
        if (still) { for (var i = 0; i < 400; i++) step(i / 30); draw(born + 9); return; }
        wake();
      }
    };
  }

  // The name tube: a small glass tube at the top left. When you scroll past the cover, the cover's own black
  // liquid leaves it: a stream of ink runs across the screen and in through the left end of the tube, pools
  // there, then flows along and gathers into the flower and the letters of the name. Scroll back up and it
  // all melts, runs back to the mouth, and pours out to the cover again.
  // It is the cover liquid in miniature: hundreds of tiny drops that merge where they touch, each knowing which
  // part of which shape it belongs to. Nothing in it sits still: the shapes ride a rolling wave, lean when the
  // page scrolls, drip, and every few seconds a ripple runs along and melts them for a moment. Under the
  // pointer it lets go completely and scatters.
  function nameTube(text, cover, opt) {
    opt = opt || {};
    var T_IN = opt.pourIn || 1.5, T_OUT = opt.pourOut || 1.5, N_IN = opt.nameIn || 1.5, N_OUT = opt.nameOut || 0.7, EARLY = opt.early !== false; // seconds, from Admin > Look & sound
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var canvas = h('canvas', { 'aria-hidden': 'true' }), ctx = canvas.getContext('2d');
    var CHROME = !!opt.chrome, metal = null, metalB = null, metalH = 0, split = 0, track = 0;
    // the same polished-metal shading as the cover, top to bottom: pale, a dark horizon, a bright line, grey
    function metalFill(c2, top, bottom, dark) {
      var g = c2.createLinearGradient(0, top, 0, bottom);
      // (three kinds. 'name': the small letters in the tube. They are the flower's silver, but the dark band is kept as thick as
      // it is on the flower, because squeezed to letter size it would be thinner than a pixel and the letters would wash out.
      // true: the flower in the tube. Otherwise: the stream that pours across the page.)
      (dark === 'name' ? [[0, '#ffffff'], [0.18, '#d3dbe5'], [0.4, '#8590a0'], [0.5, '#39414a'], [0.52, '#050505'], [0.68, '#141414'], [0.72, '#ffffff'], [0.84, '#bcbcbc'], [1, '#808080']]
        : dark ? [[0, '#ffffff'], [0.26, '#dde5ee'], [0.5, '#8793a0'], [0.585, '#4a525b'], [0.6, '#060606'], [0.67, '#161616'], [0.7, '#ffffff'], [0.8, '#c9c9c9'], [0.92, '#8c8c8c'], [1, '#f2f2f2']]
        : [[0, '#ffffff'], [0.3, '#d2d2d2'], [0.47, '#2e2e2e'], [0.54, '#fbfbfb'], [0.8, '#a4a4a4'], [1, '#ededed']]).forEach(function (st) { g.addColorStop(st[0], st[1]); });
      return g;
    }
    var tube = h('a', { class: 'nametube' + (opt.tube === false ? ' bare' : '') + (CHROME ? ' chrome' : ''), href: '#', 'aria-label': text + ', back to the top' }, canvas);
    var pour = h('canvas', { class: 'inkpour' + (opt.chrome ? ' chrome' : ''), 'aria-hidden': 'true' }), pctx = pour.getContext('2d');
    var W = 0, H = 0, dpr = 1, drops = [], shapes = [], drips = [], raf = 0, last = 0, ptr = null, face = '', size = 0, mouth = 0, fat = 1;
    var want = 0, fill = 0, prog = 0, loose = 0, slosh = 0, sloshV = 0, lastY = window.scrollY, nextDrip = 0, from = null, respawn = false, pouring = false;
    var light = window.matchMedia('(pointer: coarse)').matches; // a phone or tablet: do the same thing with less
    var pace = 0.016, seenFrames = 0, cheap = light; // phones start in the light mode; computers drop to it only if they struggle
    var PLAIN = CHROME ? 'drop-shadow(0 0 .6px rgba(0, 0, 0, .9))' : 'none'; // with no blur filter: nothing, or (for chrome) a fine dark edge
    if (cheap) canvas.style.filter = PLAIN;
    // The lettering. To use another typeface (for example a licensed liquid display font), add it to the
    // page with @font-face and put its name first in this list.
    var FAMILY = 'Jost, sans-serif', WEIGHT = 600;
    var flower = new Image();
    if (!document.getElementById('goo-fine')) {
      var svg = h('div', { 'aria-hidden': 'true', style: 'position:absolute;width:0;height:0;overflow:hidden' });
      svg.innerHTML = '<svg width="0" height="0"><filter id="goo-fine"><feGaussianBlur in="SourceGraphic" stdDeviation="1"/>' +
        '<feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 15 -5.5"/></filter>' +
        '</svg>';
      document.body.appendChild(svg);
    }
    document.body.append(pour, tube);
    function build() {
      var fs = Math.max(17, Math.min(21, window.innerWidth * 0.046)), pad = fs * 0.95, i;
      face = WEIGHT + ' ' + fs + 'px ' + FAMILY; size = fs; mouth = pad * 0.8;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.font = face;
      var fl = flower.naturalWidth ? fs * 1.2 : 0, gapF = fl ? fs * 0.42 : 0; // the flower sits first, then the name
      track = CHROME ? fs * 0.13 : 0; // chrome letters are pale, so they are set a little apart to stay readable; the black name keeps its closer spacing
      split = fl ? pad + fl + gapF * 0.5 : 0; // where the flower ends and the name begins
      H = Math.round(fs * 2.3); W = Math.ceil(fl + gapF + ctx.measureText(text).width + track * (text.length - 1) + pad * 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.font = face; // resizing a canvas wipes its settings, so the typeface has to be set again before measuring
      // every shape in the tube: the flower, then each letter, so each can move on its own
      shapes = [];
      if (fl) shapes.push({ img: true, x: pad, w: fl });
      for (i = 0; i < text.length; i++) shapes.push({ ch: text.charAt(i), x: pad + fl + gapF + ctx.measureText(text.slice(0, i)).width + track * i, w: ctx.measureText(text.charAt(i)).width });
      // draw them once on a hidden canvas, then read back where the ink is: those are the drops' places
      var k = 3, off = document.createElement('canvas'), o = off.getContext('2d', { willReadFrequently: true });
      off.width = W * k; off.height = H * k;
      o.scale(k, k); o.font = face; o.textBaseline = 'middle';
      shapes.forEach(function (s) { if (s.img) o.drawImage(flower, s.x, H / 2 - s.w / 2, s.w, s.w); else o.fillText(s.ch, s.x, H / 2 + fs * 0.04); });
      // (on a phone the drops are a little larger and fewer: about a third less to move and draw every frame)
      var d = o.getImageData(0, 0, off.width, off.height).data, gap = light ? 1.62 : 1.3;
      fat = gap / 1.3;
      drops = []; drips = [];
      for (var y = gap / 2; y < H; y += gap) for (var x = gap / 2; x < W; x += gap) {
        // (a spot past the edge of the hidden picture is not ink: reading there used to add a stray row of dots along the bottom on phones)
        var px3 = Math.round(x * k), py3 = Math.round(y * k);
        if (px3 >= off.width || py3 >= off.height || !(d[(py3 * off.width + px3) * 4 + 3] >= 120)) continue;
        var an = Math.random() * 6.283, r = Math.sqrt(Math.random()) * H * 0.3, si = 0;
        for (i = 0; i < shapes.length; i++) if (x >= shapes[i].x - 0.5) si = i;
        drops.push({ tx: x, ty: y, hx: mouth + Math.cos(an) * r, hy: H / 2 + Math.sin(an) * r * 0.8, wait: x / W * 0.62 + Math.random() * 0.1, ph: Math.random() * 6.283, ox: 0, oy: 0, vx: 0, vy: 0, si: si, low: y > H / 2 + fs * 0.12 });
      }
    }
    // How far shape i is riding up or down right now: a wave that keeps rolling along the tube.
    function ride(i, t) { return Math.sin(t * 2.4 - i * 0.62) * size * 0.11 + Math.sin(t * 1.5 + i * 1.9) * size * 0.045; }
    // A ripple that sweeps along the tube every few seconds and melts each shape as it passes.
    function melt(i, t) { var u = (t * 0.55) % 7.5; if (u > 3.4) return 0; var at = u / 3.4 * (shapes.length + 6) - 3; return Math.max(0, 1 - Math.abs(i - at) / 1.2) * 0.8; } // (it passes, then the name rests whole for a while: easier to read)
    // The ink crossing the screen between the cover and the mouth of the tube: a string of blobs, fat at the
    // cover end and thin where it enters the glass. `amount` runs 0 to 1 over the pour.
    function stream(amount, inward) {
      if (amount <= 0 || amount >= 1 || !from) { if (pouring) { pour.style.display = 'none'; pouring = false; } return; }
      var mx = tube.offsetLeft + mouth, my = tube.offsetTop + H / 2, sx = from.x, sy = from.y;
      var cx2 = mx + (sx - mx) * 0.55, cy2 = Math.min(sy, my) + Math.abs(sy - my) * 0.2 + 46; // the curve it follows
      // Drawn on a canvas only as big as the stream itself, as one smooth shape. (It used to be a row of
      // blobs blurred together across the whole screen, which was far too much work for a phone.)
      var pad = 30, x0 = Math.floor(Math.min(mx, sx, cx2) - pad), y0 = Math.floor(Math.min(my, sy, cy2) - pad);
      var cw = Math.ceil((Math.max(mx, sx, cx2) + pad - x0) / 48) * 48, chh = Math.ceil((Math.max(my, sy, cy2) + pad - y0) / 48) * 48, pd = Math.min(1.5, dpr);
      if (pour.width < Math.round(cw * pd) || pour.height < Math.round(chh * pd)) { // it only ever grows, so scrolling mid-pour never makes it be thrown away and rebuilt
        var gw = Math.max(cw, pour.width / pd), gh = Math.max(chh, pour.height / pd);
        pour.width = Math.round(gw * pd); pour.height = Math.round(gh * pd); pour.style.width = gw + 'px'; pour.style.height = gh + 'px';
      }
      pour.style.transform = 'translate(' + x0 + 'px,' + y0 + 'px)';
      if (!pouring) { pour.style.display = 'block'; pouring = true; }
      pctx.setTransform(1, 0, 0, 1, 0, 0); pctx.clearRect(0, 0, pour.width, pour.height);
      pctx.setTransform(pd, 0, 0, pd, -x0 * pd, -y0 * pd);
      // A real pour in three parts. The front of the stream runs across first; then, for most of the time, it
      // is one unbroken thread joined to the blob at one end and the glass at the other while the ink moves
      // through it; only at the very end does the back of it let go and follow the rest across.
      var q = inward ? amount : 1 - amount, head = Math.min(1, q / 0.22), tail = Math.max(0, (q - 0.8) / 0.2);
      head = head * head * (3 - 2 * head); tail = tail * tail * (3 - 2 * tail);
      var flow = performance.now() / 1000 * (inward ? 1 : -1);
      var N = 22, L = [], R = [], ends = [];
      for (var j = 0; j <= N; j++) {
        var u = tail + (head - tail) * j / N, w = inward ? u : 1 - u, m = 1 - w; // w runs from the cover (0) to the tube (1)
        var x = m * m * sx + 2 * m * w * cx2 + w * w * mx, y = m * m * sy + 2 * m * w * cy2 + w * w * my;
        var tx = 2 * m * (cx2 - sx) + 2 * w * (mx - cx2), ty = 2 * m * (cy2 - sy) + 2 * w * (my - cy2), tl = Math.sqrt(tx * tx + ty * ty) || 1;
        // Fat at the cover, thin at the glass, with swells that travel the way the ink is going. An end that is
        // still in mid-air narrows to a point; an end that has arrived stays full width, and at the cover it
        // flares out so it runs into the blob instead of just touching it.
        var e = j / N, loose = Math.min(tail > 0 ? Math.min(1, e / 0.3 + 0.12) : 1, head < 1 ? Math.min(1, (1 - e) / 0.3 + 0.12) : 1);
        var flare = w < 0.14 ? 11 * (1 - w / 0.14) * (1 - w / 0.14) : 0;
        var half = ((11 - 7.5 * w) * (0.8 + 0.2 * Math.sin(w * 15 - flow * 7)) + flare) * Math.sin(loose * 1.5708) + 1.5;
        L.push(x - ty / tl * half, y + tx / tl * half); R.push(x + ty / tl * half, y - tx / tl * half);
        if (j === 0 || j === N) ends.push(x, y, half);
      }
      pctx.fillStyle = '#000'; pctx.beginPath();
      pctx.moveTo(L[0], L[1]);
      for (j = 2; j < L.length; j += 2) pctx.lineTo(L[j], L[j + 1]);
      for (j = R.length - 2; j >= 0; j -= 2) pctx.lineTo(R[j], R[j + 1]);
      pctx.closePath();
      pctx.moveTo(ends[0] + ends[2], ends[1]); pctx.arc(ends[0], ends[1], ends[2], 0, 6.2832);       // rounded ends
      pctx.moveTo(ends[3] + ends[5], ends[4]); pctx.arc(ends[3], ends[4], ends[5], 0, 6.2832);
      pctx.fill();
      if (CHROME) {
        pctx.globalCompositeOperation = 'source-in';
        pctx.fillStyle = metalFill(pctx, y0, y0 + chh); pctx.fillRect(x0, y0, cw, chh);
        pctx.globalCompositeOperation = 'source-over';
      }
    }    function frame(now) {
      raf = 0;
      var dt = Math.min(0.05, (now - last) / 1000 || 0), t = now / 1000, i;
      // Keep an eye on how long frames are really taking. If this device cannot keep up (under about 40 a
      // second for a while), stop blurring the drops together: the name looks slightly grainier but moves smoothly.
      if (last && !cheap) {
        pace = pace * 0.92 + Math.min(0.1, (now - last) / 1000) * 0.08;
        if (++seenFrames > 50 && pace > 0.026) { cheap = true; canvas.style.filter = PLAIN; }
      }
      last = now;
      // The order of events. Going in: the ink pours into the tube and pools, and only then gathers into the
      // name. Going out: the name melts back to the pool first, and only then pours away.
      if (want) { fill = Math.min(1, fill + dt / T_IN); if (fill >= (EARLY ? 0.3 : 1)) prog = Math.min(1, prog + dt / N_IN); } // the name starts to spell itself as soon as the stream is running into the glass, not after it has finished
      else { if (prog > 0) prog = Math.max(0, prog - dt / N_OUT); else fill = Math.max(0, fill - dt / T_OUT); }
      if (cover) {
        // Coming back out: the liquid does not reappear where it used to be. It starts again as nothing at
        // the spot the stream is aimed at, down and to the right of the tube's mouth, and is held there.
        if (!want && prog <= 0 && respawn) {
          respawn = false;
          cover.spawn(tube.offsetLeft + mouth + window.innerWidth * 0.3, tube.offsetTop + H / 2 + window.innerHeight * 0.3);
        }
        // The stream always runs to wherever the cover liquid is at this moment, even as the page scrolls.
        var at = cover.where();
        if (at) from = { x: Math.max(20, Math.min(window.innerWidth - 20, at.x)), y: Math.max(-30, Math.min(window.innerHeight + 30, at.y)) };
        // How much is on the cover follows the stream, not a switch. Going in, the blob shrinks steadily as
        // ink leaves it and is gone by the time the tail of the stream sets off. Coming out, it stays
        // empty until the head of the stream arrives, then swells as the rest pours in.
        // Both are timed to the stream: the blob has run dry exactly as the back of the stream leaves it,
        // and on the way out it does not start to swell until the front of the stream has touched down.
        var lvl = want ? 1 - Math.min(1, fill / 0.8) : Math.max(0, (1 - fill - 0.2) / 0.8);
        cover.ink(lvl * lvl * (3 - 2 * lvl));
        if (!want && fill <= 0) cover.release(); // all back: it is free to wander again
      }
      stream(fill, !!want);
      // scrolling the page throws the liquid: it leans against the direction of travel, then swings back
      sloshV += (-slosh * 60 - sloshV * 7) * dt; slosh += sloshV * dt;
      var lean = Math.max(-0.5, Math.min(0.5, slosh));
      // While the pointer is over the tube it stops being shapes and is just liquid again.
      loose = Math.max(0, Math.min(1, loose + (ptr ? dt * 7 : -dt * 2.2)));
      // every so often a drop hangs off the bottom of a shape, stretches, and is drawn back up
      if (prog >= 1 && !loose && t > nextDrip && drops.length) {
        nextDrip = t + 0.2 + Math.random() * 0.7;
        for (var tries = 0; tries < 12; tries++) { var c = drops[Math.floor(Math.random() * drops.length)]; if (c.low && !c.fall) { drips.push({ d: c, t0: t, len: H * (0.18 + Math.random() * 0.18) }); break; } }
      }
      for (i = drips.length - 1; i >= 0; i--) if (t - drips[i].t0 > 1.4) { drips[i].d.fall = 0; drips.splice(i, 1); }
      drips.forEach(function (dr) { var u = (t - dr.t0) / 1.4; dr.d.fall = Math.sin(Math.PI * Math.pow(u, 0.7)) * dr.len; });

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#000';
      // Behind the front of the flow the shapes have set, so the name is readable. Each one rides the wave
      // and leans with the slosh on its own; where the ripple is passing, or under the pointer, it is unset.
      var front = (prog - 0.28) / 0.62 * W - size * 0.5, soft = [];
      ctx.font = face; ctx.textBaseline = 'middle';
      for (i = 0; i < shapes.length; i++) {
        var s = shapes[i];
        soft[i] = prog >= 1 ? Math.max(loose, melt(i, t)) : loose;
        if (s.x + s.w * 0.5 > front || s.ch === ' ' || soft[i] > 0.55) continue;
        var by = H / 2 + ride(i, t), squash = 1 + Math.sin(t * 2.4 - i * 0.62 + 1.2) * 0.09;
        ctx.setTransform(dpr * (2 - squash), 0, dpr * -lean * 0.5, dpr * squash, dpr * (s.x + s.w / 2 + lean * 3), dpr * by);
        if (s.img) ctx.drawImage(flower, -s.w / 2, -s.w / 2, s.w, s.w); else ctx.fillText(s.ch, -s.w / 2, size * 0.04);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.beginPath();
      var pool = Math.min(1, fill * 1.15);
      for (i = 0; i < drops.length; i++) {
        var p = drops[i], e = Math.max(0, Math.min(1, (prog - p.wait) / 0.28)), sf = soft[p.si] || 0;
        e = e * e * (3 - 2 * e);
        // on its way each drop runs along the middle of the tube, then rises or sinks into its place in a shape
        var x = p.hx + (p.tx - p.hx) * e, y = p.hy + (H / 2 - p.hy) * Math.sin(Math.PI * e) * 0.9 + (p.ty - p.hy) * e * e;
        var stir = (1.1 - 0.68 * e) * (1 + 2.6 * sf); // (set drops barely move, so the letters keep clean edges)
        x += Math.sin(t * 2.8 + p.ph) * stir - lean * (p.ty - H / 2) * 0.5 * e + lean * 3 * e;
        y += Math.cos(t * 2.3 + p.ph * 1.7) * stir + ride(p.si, t) * e + (p.fall || 0) + sf * e * Math.sin(t * 3 + p.ph) * 1.5;
        // Each drop can be knocked away from its place and is pulled back by a spring. Under the pointer the
        // push is hard and the spring is slack, so the liquid scatters and drifts; once the pointer has gone
        // the spring tightens and the drops run home.
        var ax = -p.ox * (ptr ? 5 : 70) - p.vx * (ptr ? 3.2 : 11), ay = -p.oy * (ptr ? 5 : 70) - p.vy * (ptr ? 3.2 : 11);
        if (ptr) {
          var dx = x + p.ox - ptr.x, dy = y + p.oy - ptr.y, dist = Math.sqrt(dx * dx + dy * dy) || 1, reach = size * 2.4;
          if (dist < reach) { var push = (1 - dist / reach) * 2600; ax += dx / dist * push; ay += dy / dist * push; }
          ax += Math.sin(t * 5 + p.ph * 3) * 60; ay += Math.cos(t * 4.3 + p.ph * 2) * 60; // and it never quite settles
        }
        p.vx += ax * dt; p.vy += ay * dt; p.ox += p.vx * dt; p.oy += p.vy * dt;
        var fx = x + p.ox, fy = y + p.oy;
        // the glass keeps it in: drops bounce off the inside of the tube
        if (fx < 3) { p.ox += 3 - fx; p.vx = Math.abs(p.vx) * 0.5; fx = 3; } else if (fx > W - 3) { p.ox -= fx - (W - 3); p.vx = -Math.abs(p.vx) * 0.5; fx = W - 3; }
        if (fy < 3) { p.oy += 3 - fy; p.vy = Math.abs(p.vy) * 0.5; fy = 3; } else if (fy > H - 3) { p.oy -= fy - (H - 3); p.vy = -Math.abs(p.vy) * 0.5; fy = H - 3; }
        // drops are fatter while pooled, and the pool is only as big as the ink that has arrived so far
        var rad = ((1.9 - 0.95 * e) * (p.fall ? 1.4 : 1) + 0.45 * sf * e) * (e > 0 ? 1 : pool) * fat;
        if (rad < 0.15) continue;
        ctx.moveTo(fx + rad, fy);
        ctx.arc(fx, fy, rad, 0, 6.2832);
      }
      ctx.fill();
      if (CHROME) { // everything just drawn in black is recoloured as metal, in one pass
        // The flower and the letters are the same metal. The flower is taller, so it shows the whole sweep from
        // white through the dark band to grey; the letters get that same sweep squeezed into their own height.
        if (!metal || metalH !== H) { metal = metalFill(ctx, H / 2 - size * 0.38, H / 2 + size * 0.4, true); metalB = metalFill(ctx, H / 2 - size * 0.14, H / 2 + size * 0.36, 'name'); metalH = H; }
        ctx.globalCompositeOperation = 'source-atop'; // (paints only where there is ink, and leaves the rest of the canvas alone, so the two halves can be filled one after the other)
        ctx.fillStyle = metal; ctx.fillRect(0, 0, split, H);
        ctx.fillStyle = metalB; ctx.fillRect(split, 0, W - split, H);
        // what makes it read as chrome and not grey: the cover's faint rainbow sheen drifting along it, and a
        // glint of light that sweeps across every few seconds. Both only touch the metal itself.
        ctx.globalCompositeOperation = 'source-atop';
        var drift = (t * 14) % W, sheen = ctx.createLinearGradient(drift - W, 0, drift + W, 0);
        [[0, '255,120,205'], [0.125, '120,220,255'], [0.25, '255,238,140'], [0.375, '175,140,255'], [0.5, '255,120,205'], [0.625, '120,220,255'], [0.75, '255,238,140'], [0.875, '175,140,255'], [1, '255,120,205']]
          .forEach(function (st) { sheen.addColorStop(st[0], 'rgba(' + st[1] + ',.2)'); });
        ctx.fillStyle = sheen; ctx.fillRect(0, 0, W, H);
        if (!still) {
          var gx = (((t * 0.3) % 1.9) - 0.35) * W, glint = ctx.createLinearGradient(gx - size * 0.7, 0, gx + size * 0.7, size * 0.55);
          glint.addColorStop(0, 'rgba(255,255,255,0)'); glint.addColorStop(0.5, 'rgba(255,255,255,.9)'); glint.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = glint; ctx.fillRect(0, 0, W, H);
        }
        ctx.globalCompositeOperation = 'source-over';
        // the set letters get only a hairline round them (the flower has none), so they stay the same pale metal
        ctx.strokeStyle = 'rgba(0, 0, 0, .45)'; ctx.lineWidth = 0.5; ctx.lineJoin = 'round';
        for (i = 0; i < shapes.length; i++) {
          var s2 = shapes[i];
          if (s2.img || s2.ch === ' ' || s2.x + s2.w * 0.5 > front || soft[i] > 0.55) continue;
          var sq2 = 1 + Math.sin(t * 2.4 - i * 0.62 + 1.2) * 0.09;
          ctx.setTransform(dpr * (2 - sq2), 0, dpr * -lean * 0.5, dpr * sq2, dpr * (s2.x + s2.w / 2 + lean * 3), dpr * (H / 2 + ride(i, t)));
          ctx.strokeText(s2.ch, -s2.w / 2, size * 0.04);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      if (!want && fill <= 0) { tube.classList.remove('on'); pour.style.display = 'none'; pouring = false; return; } // empty: stop until wanted again
      if (!document.hidden) raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf && (want || fill > 0)) { last = 0; raf = requestAnimationFrame(frame); } } // (0: the pause before this does not count as a slow frame)
    function check() {
      var y = window.scrollY, now = y > window.innerHeight * 0.5 ? 1 : 0;
      sloshV += Math.max(-40, Math.min(40, y - lastY)) * 0.06; lastY = y;
      if (now === want) return;
      want = now;
      if (!from) from = { x: window.innerWidth / 2, y: -30 };
      if (want) { tube.classList.add('on'); if (cover) cover.release(); }
      else respawn = fill >= 1; // only start afresh if all of it had gone into the tube
      if (still) { fill = prog = want; respawn = false; if (cover) { cover.release(); cover.ink(1 - fill); } if (!want) tube.classList.remove('on'); else { last = performance.now(); frame(last); cancelAnimationFrame(raf); raf = 0; } return; }
      wake();
    }
    function touch(e) {
      var r = canvas.getBoundingClientRect(), first = !ptr;
      ptr = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (first) drops.forEach(function (p) { // the moment it is touched, the name bursts apart from that spot
        var dx = p.tx - ptr.x, dy = p.ty - ptr.y, d = Math.sqrt(dx * dx + dy * dy) || 1, kick = Math.max(0, 1 - d / (W * 0.7)) * 190 + 40;
        p.vx += dx / d * kick + (Math.random() - 0.5) * 70; p.vy += dy / d * kick + (Math.random() - 0.5) * 70;
      });
      wake();
    }
    tube.addEventListener('click', function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); });
    tube.addEventListener('pointerenter', touch);
    tube.addEventListener('pointermove', touch);
    tube.addEventListener('pointerdown', touch);
    tube.addEventListener('pointerleave', function () { ptr = null; });
    tube.addEventListener('pointercancel', function () { ptr = null; });
    window.addEventListener('scroll', check, { passive: true });
    document.addEventListener('visibilitychange', wake);
    var timer;
    window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(function () { build(); wake(); }, 200); });
    var ready = function () { (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { build(); check(); }); };
    flower.onload = ready; flower.onerror = ready; // with or without the flower picture, the name still works
    flower.src = 'assets/flower.png';
  }
  // Liquid logo: the cover logo and its tags stay solid, but near the pointer they bend, stretch and wobble
  // like the surface of a liquid, then settle. The artwork is warped on a fine grid, never broken apart.
  function liquid(hero, mark) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return { assemble: function () {} };
    var canvas = h('canvas', { class: 'liquid', 'aria-hidden': 'true' });
    var ctx = canvas.getContext('2d');
    var tex = document.createElement('canvas');
    var G = 14, MAX = 30, R = 90;
    var pts = [], cells = [], cols = 0, rows = 0, w = 0, ht = 0, ox = 0, oy = 0, box = null, on = false, raf = 0, dpr = 1;
    var ptr = { x: -9999, y: -9999, vx: 0, vy: 0 };
    hero.appendChild(canvas);

    function build() {
      var image = mark.querySelector('img');
      var hr = hero.getBoundingClientRect(), mr = mark.getBoundingClientRect();
      if (!image.naturalWidth || !mr.width) return false;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(hr.width * dpr);
      canvas.height = Math.round(hr.height * dpr);
      var pad = 42;
      ox = mr.left - hr.left - pad; oy = mr.top - hr.top - pad;
      cols = Math.ceil((mr.width + pad * 2) / G); rows = Math.ceil((mr.height + pad * 2) / G);
      w = cols * G; ht = rows * G;
      tex.width = Math.round(w * dpr); tex.height = Math.round(ht * dpr);
      var c = tex.getContext('2d', { willReadFrequently: true });
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, ht);
      var ir = image.getBoundingClientRect();
      c.drawImage(image, ir.left - mr.left + pad, ir.top - mr.top + pad, ir.width, ir.height);
      c.fillStyle = '#000';
      c.textBaseline = 'top';
      Array.prototype.forEach.call(mark.querySelectorAll('.tag'), function (t) {
        var r = t.getBoundingClientRect(), cs = getComputedStyle(t);
        c.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
        c.fillText(t.textContent, r.left - mr.left + pad, r.top - mr.top + pad);
      });
      // Only grid squares that actually contain ink need drawing.
      var data = c.getImageData(0, 0, tex.width, tex.height).data, step = Math.max(1, Math.round(dpr));
      cells = [];
      for (var cy = 0; cy < rows; cy++) {
        for (var cx = 0; cx < cols; cx++) {
          var ink = false, x0 = Math.floor(cx * G * dpr), y0 = Math.floor(cy * G * dpr), x1 = Math.min(tex.width, Math.ceil((cx + 1) * G * dpr)), y1 = Math.min(tex.height, Math.ceil((cy + 1) * G * dpr));
          for (var y = y0; y < y1 && !ink; y += step) for (var x = x0; x < x1; x += step) if (data[(y * tex.width + x) * 4 + 3] > 8) { ink = true; break; }
          if (ink) cells.push(cy * (cols + 1) + cx);
        }
      }
      pts = [];
      for (var j = 0; j <= rows; j++) for (var i = 0; i <= cols; i++) pts.push({ u: i * G, v: j * G, x: i * G, y: j * G, vx: 0, vy: 0 });
      R = Math.max(60, Math.min(130, mr.width * 0.17));
      box = { l: ox - R, t: oy - R, r: ox + w + R, b: oy + ht + R };
      return cells.length > 0;
    }

    // Draws one triangle of the logo, mapped from its resting shape onto its current warped shape.
    function tri(a, b, c) {
      var cxm = (a.x + b.x + c.x) / 3, cym = (a.y + b.y + c.y) / 3, k = 1.06; // slightly oversized so no seams show
      ctx.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
      ctx.beginPath();
      ctx.moveTo(cxm + (a.x - cxm) * k, cym + (a.y - cym) * k);
      ctx.lineTo(cxm + (b.x - cxm) * k, cym + (b.y - cym) * k);
      ctx.lineTo(cxm + (c.x - cxm) * k, cym + (c.y - cym) * k);
      ctx.closePath();
      ctx.save();
      ctx.clip();
      var d = (b.u - a.u) * (c.v - a.v) - (c.u - a.u) * (b.v - a.v);
      var m11 = ((b.x - a.x) * (c.v - a.v) - (c.x - a.x) * (b.v - a.v)) / d;
      var m21 = ((c.x - a.x) * (b.u - a.u) - (b.x - a.x) * (c.u - a.u)) / d;
      var m12 = ((b.y - a.y) * (c.v - a.v) - (c.y - a.y) * (b.v - a.v)) / d;
      var m22 = ((c.y - a.y) * (b.u - a.u) - (b.y - a.y) * (c.u - a.u)) / d;
      var e = a.x - m11 * a.u - m21 * a.v, f = a.y - m12 * a.u - m22 * a.v;
      ctx.transform(m11, m12, m21, m22, e, f);
      ctx.drawImage(tex, 0, 0, w, ht);
      ctx.restore();
    }

    function frame() {
      raf = 0;
      var px = ptr.x - ox, py = ptr.y - oy, pvx = ptr.vx, pvy = ptr.vy, far = 0, i;
      ptr.vx *= 0.8; ptr.vy *= 0.8;
      for (i = 0; i < pts.length; i++) {
        var p = pts[i], dx = p.x - px, dy = p.y - py, d = dx * dx + dy * dy;
        if (d < R * R) {
          d = Math.sqrt(d) || 1;
          var fo = 1 - d / R; fo *= fo;
          p.vx += pvx * fo * 0.34 + dx / d * fo * 0.9; // carried along by the pointer, with a soft bulge around it
          p.vy += pvy * fo * 0.34 + dy / d * fo * 0.9;
        }
        p.vx = (p.vx + (p.u - p.x) * 0.07) * 0.88;
        p.vy = (p.vy + (p.v - p.y) * 0.07) * 0.88;
        p.x += p.vx; p.y += p.vy;
        var ex = p.x - p.u, ey = p.y - p.v, len = Math.sqrt(ex * ex + ey * ey);
        if (len > MAX) { p.x = p.u + ex / len * MAX; p.y = p.v + ey / len * MAX; }
        if (len > far) far = len;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (i = 0; i < cells.length; i++) {
        var n = cells[i], a = pts[n], b = pts[n + 1], c = pts[n + cols + 1], e2 = pts[n + cols + 2];
        tri(a, b, c);
        tri(b, e2, c);
      }
      var near = ptr.x > box.l && ptr.x < box.r && ptr.y > box.t && ptr.y < box.b;
      if (!near && far < 0.25) stop(); else raf = requestAnimationFrame(frame);
    }
    function start() {
      if (!cells.length) return;
      if (!on) { on = true; mark.classList.add('liquid-on'); canvas.style.opacity = 1; }
      if (!raf) raf = requestAnimationFrame(frame);
    }
    function stop() {
      on = false;
      mark.classList.remove('liquid-on');
      canvas.style.opacity = 0;
    }
    function ready(cb) {
      var image = mark.querySelector('img');
      var go = function () { (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(cb); };
      if (image.complete && image.naturalWidth) go(); else image.addEventListener('load', go);
    }

    window.addEventListener('pointermove', function (e) {
      if (!box) return;
      // Mouse only. A finger starting a scroll over the logo also counts as a pointer moving, and since a finger
      // never "moves away", it used to leave this whole full-screen warp redrawing forever on phones.
      if (e.pointerType && e.pointerType !== 'mouse') return;
      var hr = hero.getBoundingClientRect(), x = e.clientX - hr.left, y = e.clientY - hr.top;
      ptr.vx = Math.max(-28, Math.min(28, x - ptr.x));
      ptr.vy = Math.max(-28, Math.min(28, y - ptr.y));
      ptr.x = x; ptr.y = y;
      if (x > box.l && x < box.r && y > box.t && y < box.b) start();
    }, { passive: true });
    document.addEventListener('pointerleave', function () { ptr.x = -9999; ptr.y = -9999; });
    var timer;
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { if (box) build(); }, 200);
    });
    ready(function () { if (!box) build(); });

    return {
      // On arrival the logo ripples once, like a drop landing, then settles.
      assemble: function () {
        ready(function () {
          if (!build()) return;
          pts.forEach(function (p) {
            p.x = p.u + Math.sin(p.v * 0.09 + p.u * 0.012) * 8;
            p.y = p.v + Math.cos(p.u * 0.05) * 5;
          });
          start();
        });
      }
    };
  }
  /* ---------- home ---------- */
  // Sound effects are made in the browser, so there are no audio files to load. Browsers only allow
  // sound after the visitor has clicked or tapped once, which the intro click takes care of.
  var sfx = (function () {
    var ctx = null;
    function ac() {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      try {
        if (!ctx) ctx = new A();
        if (ctx.state === 'suspended') ctx.resume();
      } catch (e) { return null; }
      return ctx;
    }
    function tone(from, to, dur, vol, type) {
      var c = ac();
      if (!c) return;
      var o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
      o.type = type || 'sine';
      o.frequency.setValueAtTime(from, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    }
    // a tiny burst of hiss, which is what gives a click its "snap"
    function hiss(dur, vol) {
      var c = ac();
      if (!c) return;
      var n = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var src = c.createBufferSource(), g = c.createGain(), hp = c.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 2600;
      src.buffer = buf; g.gain.value = vol;
      src.connect(hp); hp.connect(g); g.connect(c.destination);
      src.start();
    }
    var NOTES = [392, 440, 494, 587, 659, 784, 880, 988, 1175, 1319];
    return {
      // an SD card snapping into its slot: a hard, bright snap with almost no tail
      snap: function () { hiss(0.022, 0.5); tone(3200, 1400, 0.014, 0.16, 'square'); setTimeout(function () { hiss(0.012, 0.22); tone(210, 120, 0.03, 0.1, 'square'); }, 34); },
      // a short pixel-style blip for links and buttons
      click: function () { tone(740, 430, 0.07, 0.05, 'square'); },
      // something seating in a slot: a sharp tick, then the lower clack of it locking
      slot: function () { tone(1500, 500, 0.03, 0.09, 'square'); setTimeout(function () { tone(260, 110, 0.07, 0.11, 'square'); }, 55); },
      // each hello is one note, climbing a scale
      hello: function (n) { tone(NOTES[n % NOTES.length], 0, 0.14, 0.08, 'triangle'); }
    };
  })();
  document.addEventListener('pointerdown', function (e) {
    var t = e.target;
    if (!t || !t.closest || t.closest('.intro')) return; // the intro has its own sounds
    if (t.closest('a, button, [role="button"], summary')) sfx.click();
  }, true);

  // The sound button. It is only made when a song has been uploaded in the admin. Browsers do not let a page
  // make sound until the visitor has tapped something, so it starts muted: one tap plays the song, the next
  // mutes it. While it plays, the song is also listened to, and the cover liquid is told how loud the bass is
  // and when each thump lands, so it beats in time.
  function soundButton(song, flow, volume, strength) {
    var NS = 'http://www.w3.org/2000/svg';
    // Pixel art, drawn from these grids like the arrows, so it stays crisp at any size: a speaker with sound
    // waves, and a speaker with a cross.
    function icon(rows) {
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 ' + rows[0].length + ' ' + rows.length); svg.setAttribute('shape-rendering', 'crispEdges'); svg.setAttribute('aria-hidden', 'true');
      rows.forEach(function (row, y) {
        for (var x = 0; x < row.length; x++) {
          if (row[x] !== '#') continue;
          var r = document.createElementNS(NS, 'rect');
          r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1); r.setAttribute('height', 1); r.setAttribute('fill', 'currentColor');
          svg.appendChild(r);
        }
      });
      return svg;
    }
    var onIcon = icon(['...#.......', '..##....#..', '####.#...#.', '####..#..#.', '####..#..#.', '####..#..#.', '####.#...#.', '..##....#..', '...#.......']);
    var offIcon = icon(['...#.......', '..##.......', '####.#...#.', '####..#.#..', '####...#...', '####..#.#..', '####.#...#.', '..##.......', '...#.......']);
    onIcon.setAttribute('class', 'on-ico'); offIcon.setAttribute('class', 'off-ico');
    var btn = h('button', { class: 'sound', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Play the song' }, onIcon, offIcon);
    var audio = null, ctx = null, an = null, data = null, ready = '', loading = null, on = false, avg = 0, lastHit = 0;
    function load() {
      if (!loading) loading = Store.songUrl(song).then(function (u) { ready = u; return u; }, function () { loading = null; return ''; });
      return loading;
    }
    function show() {
      btn.classList.toggle('playing', on);
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? 'Mute the song' : 'Play the song');
      if (!on) btn.style.removeProperty('--thump');
    }
    function play(u) {
      if (!u) { on = false; btn.classList.remove('wait'); show(); return; }
      btn.classList.remove('wait');
      if (audio.getAttribute('src') !== u) audio.src = u;
      if (!on) return;
      var p = audio.play();
      if (p && p.catch) p.catch(function () { on = false; show(); }); // the browser refused: the next tap tries again
    }
    btn.addEventListener('click', function () {
      on = !on; show();
      if (!on) { if (audio) audio.pause(); return; }
      if (!audio) {
        audio = new Audio(); audio.loop = true; audio.preload = 'auto'; audio.volume = volume;
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          ctx = new AC();
          an = ctx.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = 0.5;
          ctx.createMediaElementSource(audio).connect(an); an.connect(ctx.destination);
          data = new Uint8Array(an.frequencyBinCount);
        } catch (e) { an = null; } // no analyser: the song still plays, the liquid just keeps its own beat
      }
      if (ctx && ctx.state === 'suspended') ctx.resume();
      if (ready) play(ready); else { btn.classList.add('wait'); load().then(play); }
    });
    document.addEventListener('visibilitychange', function () { if (!audio || !on) return; if (document.hidden) audio.pause(); else play(ready); });
    if (strength > 0) flow.beatFrom(function () {
      if (!on || !an || !audio || audio.paused) return null;
      an.getByteFrequencyData(data);
      var bass = 0, n;
      for (n = 1; n < 8; n++) bass += data[n];
      bass /= 7 * 255;
      avg += (bass - avg) * 0.05;
      var now = performance.now(), hit = 0;
      if (bass > avg * 1.25 + 0.03 && bass > 0.2 && now - lastHit > 170) { lastHit = now; hit = 1; }
      btn.style.setProperty('--thump', (bass * 0.35).toFixed(3));
      return { level: bass * strength, hit: hit * strength };
    });
    document.body.appendChild(btn);
    setTimeout(load, 2500); // fetch the song quietly once the page has settled, so the first tap plays at once
  }

  // The zoom viewer. Clicking a picture in the work or the About section opens it over the page, as large as
  // the screen allows. From there: scroll or pinch to zoom, drag to move around, double click or double tap to
  // jump in and out, and the buttons do the same for anyone who prefers them. Esc, the cross, or a click on
  // the empty space closes it.
  function zoomView(src, alt) {
    var pic = h('img', { src: src, alt: alt || '', draggable: 'false' });
    var stage = h('div', { class: 'zoom-stage' }, pic);
    var scale = 1, x = 0, y = 0, MAX = 6, pts = {}, grip = null, moved = false, lastTap = 0, opener = document.activeElement;
    var pct = h('span', { class: 'zoom-pct', text: '100%' });
    function limit() {
      var r = stage.getBoundingClientRect(), w = pic.offsetWidth * scale, hh = pic.offsetHeight * scale;
      var mx = Math.max(0, (w - r.width) / 2), my = Math.max(0, (hh - r.height) / 2);
      x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
    }
    function paint(smooth) {
      limit();
      pic.style.transition = smooth ? 'transform .25s cubic-bezier(.2, .8, .2, 1)' : 'none';
      pic.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
      pct.textContent = Math.round(scale * 100) + '%';
      stage.classList.toggle('in', scale > 1.01);
    }
    function zoomTo(next, cx, cy, smooth) { // keeps the point under (cx, cy) where it is while the size changes
      next = Math.max(1, Math.min(MAX, next));
      var r = stage.getBoundingClientRect(), px = (cx === undefined ? r.left + r.width / 2 : cx) - (r.left + r.width / 2), py = (cy === undefined ? r.top + r.height / 2 : cy) - (r.top + r.height / 2);
      x = px - (px - x) * next / scale; y = py - (py - y) * next / scale;
      scale = next;
      if (scale === 1) x = y = 0;
      paint(smooth);
    }
    function close() {
      document.removeEventListener('keydown', key);
      box.remove();
      document.documentElement.classList.remove('zooming');
      if (opener && opener.focus) opener.focus({ preventScroll: true });
    }
    function key(e) {
      if (e.key === 'Escape') close();
      else if (e.key === '+' || e.key === '=') zoomTo(scale * 1.4, undefined, undefined, true);
      else if (e.key === '-') zoomTo(scale / 1.4, undefined, undefined, true);
      else if (e.key === '0') zoomTo(1, undefined, undefined, true);
    }
    var shut = h('button', { type: 'button', class: 'zoom-btn', 'aria-label': 'Close', onclick: close }, pixels(CROSS));
    var box = h('div', { class: 'zoom', role: 'dialog', 'aria-modal': 'true', 'aria-label': (alt || 'Picture') + ', zoom view' },
      stage,
      h('div', { class: 'zoom-bar' },
        h('button', { type: 'button', class: 'zoom-btn', 'aria-label': 'Zoom out', text: '−', onclick: function () { zoomTo(scale / 1.5, undefined, undefined, true); } }),
        pct,
        h('button', { type: 'button', class: 'zoom-btn', 'aria-label': 'Zoom in', text: '+', onclick: function () { zoomTo(scale * 1.5, undefined, undefined, true); } }),
        h('button', { type: 'button', class: 'zoom-btn wide', text: 'Fit', onclick: function () { zoomTo(1, undefined, undefined, true); } }),
        shut));
    stage.addEventListener('wheel', function (e) { e.preventDefault(); zoomTo(scale * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX, e.clientY); }, { passive: false });
    stage.addEventListener('pointerdown', function (e) {
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
      var ids = Object.keys(pts);
      moved = false;
      if (ids.length === 1) grip = { x: e.clientX - x, y: e.clientY - y };
      else if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; grip = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s: scale }; }
    });
    stage.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pts);
      if (ids.length === 2 && grip && grip.d) { // two fingers: pinch
        var a = pts[ids[0]], b = pts[ids[1]];
        moved = true;
        zoomTo(grip.s * Math.hypot(a.x - b.x, a.y - b.y) / grip.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
      } else if (ids.length === 1 && grip && grip.d === undefined) {
        if (Math.abs(e.clientX - x - grip.x) + Math.abs(e.clientY - y - grip.y) > 4) moved = true;
        if (scale > 1) { x = e.clientX - grip.x; y = e.clientY - grip.y; paint(); }
      }
    });
    function up(e) {
      var was = Object.keys(pts).length;
      delete pts[e.pointerId];
      var left = Object.keys(pts);
      if (left.length === 1) grip = { x: pts[left[0]].x - x, y: pts[left[0]].y - y }; else if (!left.length) grip = null;
      if (was !== 1 || moved || e.type === 'pointercancel') return;
      var now = Date.now();
      if (now - lastTap < 320) { lastTap = 0; zoomTo(scale > 1.01 ? 1 : 2.5, e.clientX, e.clientY, true); return; } // double tap or double click
      lastTap = now;
      if (e.target === stage && scale <= 1.01) setTimeout(function () { if (lastTap === now) close(); }, 330); // a single click on the empty space
    }
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    window.addEventListener('resize', function () { if (box.isConnected) paint(); });
    document.addEventListener('keydown', key);
    document.documentElement.classList.add('zooming');
    document.body.appendChild(box);
    shut.focus({ preventScroll: true });
  }
  // any picture in the work, the About section or an open project can be zoomed, unless it is itself a button or link
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'IMG' || !t.src || !t.closest) return;
    // (not inside an open folder: there a stray tap beside the arrows would open this by accident)
    if (!t.closest('.section, .about') || t.closest('button, a, .vnow, .tools-flow, .zoom, .overlay')) return;
    zoomView(t.currentSrc || t.src, t.alt);
  });

  // The loading circle: a ring of black liquid that keeps chasing itself round, shown while the site's
  // content is being fetched on a first visit. A big drop leads and smaller ones follow, merging where they
  // touch. It is put up the moment this script starts and taken down once the page has been built.
  var spinner = null, spinAt = 0;
  function showSpinner() {
    var ring = h('div', { class: 'spin', 'aria-hidden': 'true' }, [0, 1, 2, 3, 4, 5, 6].map(function (n) { return h('i', { style: '--n:' + n }); }));
    var svg = h('div', { style: 'position:absolute;width:0;height:0;overflow:hidden' });
    svg.innerHTML = '<svg width="0" height="0"><filter id="goo-spin"><feGaussianBlur in="SourceGraphic" stdDeviation="5"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10"/></filter></svg>';
    spinner = h('div', { class: 'loading-screen', role: 'status', 'aria-label': 'Loading' }, svg, ring);
    spinAt = performance.now();
    document.body.appendChild(spinner);
  }
  // Takes the circle down. `least` is how long it should have been on screen at minimum (so it is seen, not
  // flashed); `then` runs as it starts to fade.
  function endSpinner(least, then) {
    var el = spinner;
    spinner = null;
    if (!el) { if (then) then(); return; }
    setTimeout(function () {
      el.classList.add('gone');
      if (then) then();
      setTimeout(function () { el.remove(); }, 520);
    }, Math.max(0, least - (performance.now() - spinAt)));
  }

  // Skills, under About. One card in the middle says "Skills"; when the section comes into view the branches
  // spread out from behind it, each a pinned note with its own list, and a string runs from the middle card to
  // every note. Clicking the middle card gathers them back in, and again lets them out. The title, the line
  // under it and every branch are set in Admin > Skills.
  function skillsPart() {
    var s = C.site;
    var list = (Array.isArray(s.skills) ? s.skills : []).map(function (b) {
      return { title: String((b && b.title) || '').trim(), items: (Array.isArray(b && b.items) ? b.items : []).map(function (x) { return String(x).trim(); }).filter(Boolean) };
    }).filter(function (b) { return b.title || b.items.length; });
    if (s.skillsOn === false || !list.length) return null;
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'sk-strings'); svg.setAttribute('aria-hidden', 'true');
    var hub = h('button', { class: 'sk-hub', type: 'button', 'aria-expanded': 'false' }, h('i', { class: 'sk-pin' }), h('b', { text: T('skillsTitle') || 'Skills' }), T('skillsSub') ? h('span', { text: T('skillsSub') }) : null);
    var left = h('div', { class: 'sk-col left' }), right = h('div', { class: 'sk-col right' });
    var TILT = [-2.2, 1.6, 1.1, -1.4, 2, -0.8];
    var cards = list.map(function (b, i) {
      var card = h('article', { class: 'sk-card', style: '--i:' + i + ';--tilt:' + TILT[i % TILT.length] + 'deg;order:' + i },
        h('i', { class: 'sk-pin' }), b.title ? h('h3', { text: b.title }) : null,
        b.items.length ? h('ul', null, b.items.map(function (x) { return h('li', { text: x }); })) : null);
      (i % 2 ? right : left).appendChild(card); // branches take turns, left then right
      return card;
    });
    var paths = cards.map(function (c, i) { var p = document.createElementNS(NS, 'path'); p.setAttribute('pathLength', '1'); p.style.setProperty('--i', i); svg.appendChild(p); return p; });
    var box = h('div', { class: 'skills' }, svg, left, h('div', { class: 'sk-mid' }, hub), right);
    function centre(el) { // where its middle is inside the box, ignoring any tilt or travel it is showing
      var x = 0, y = 0, e = el;
      while (e && e !== box) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
      return { x: x + el.offsetWidth / 2, y: y + el.offsetHeight / 2 };
    }
    function measure() {
      if (!box.offsetWidth) return;
      svg.setAttribute('viewBox', '0 0 ' + box.offsetWidth + ' ' + box.offsetHeight);
      var c = centre(hub);
      cards.forEach(function (card, i) {
        var k = centre(card), sag = Math.min(60, Math.abs(k.x - c.x) * 0.16 + 12);
        card.style.setProperty('--dx', (c.x - k.x).toFixed(1) + 'px'); card.style.setProperty('--dy', (c.y - k.y).toFixed(1) + 'px'); // how far it is from the middle card: where it starts from
        paths[i].setAttribute('d', 'M' + c.x.toFixed(1) + ' ' + c.y.toFixed(1) + ' Q' + ((c.x + k.x) / 2).toFixed(1) + ' ' + ((c.y + k.y) / 2 + sag).toFixed(1) + ' ' + k.x.toFixed(1) + ' ' + k.y.toFixed(1)); // a string with a little sag
      });
    }
    function set(open) { box.classList.toggle('open', open); hub.setAttribute('aria-expanded', String(open)); }
    hub.addEventListener('click', function () { measure(); set(!box.classList.contains('open')); });
    if (window.ResizeObserver) new ResizeObserver(measure).observe(box); else window.addEventListener('resize', measure);
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(function () { measure(); set(true); }, 0);
    else new IntersectionObserver(function (seen, io) {
      if (!seen[0].isIntersecting) return;
      io.disconnect(); measure();
      setTimeout(function () { set(true); }, 250);
    }, { threshold: 0.15 }).observe(box);
    return h('section', { class: 'skills-sec', id: 'skills' }, box);
  }

  var HELLOS = ['Hello', 'Hola', 'Bonjour', 'こんにちは', 'Hallo', '안녕하세요', 'Olá', '你好', 'Kumusta', 'Mabuhay'];
  function home() {
    var s = C.site;
    var seen = sessionStorage.getItem('introSeen'), flow;
    if (s.introOn === false) { seen = '1'; sessionStorage.setItem('introSeen', '1'); }
    // which intro: the liquid loading circle shows by itself; the older one is a word to click
    var loader = !seen && s.introStyle !== 'word';
    if (loader) sessionStorage.setItem('introSeen', '1');
    if (!sessionStorage.getItem('introSeen')) {
      var intro = h('div', { class: 'intro', role: 'button', tabindex: '0', 'aria-label': 'Enter site' }, h('span', { text: s.introWord }));
      var leave = function (e) {
        if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
        if (e.clientX) { intro.style.setProperty('--x', e.clientX + 'px'); intro.style.setProperty('--y', e.clientY + 'px'); }
        if (intro.getAttribute('data-go')) return;
        intro.setAttribute('data-go', '1');
        sessionStorage.setItem('introSeen', '1');
        // One click runs through "hello" in other languages, then the site opens.
        var word = intro.firstChild, n = 0;
        var said = T('introHellos').split(',').map(function (w) { return w.trim(); }).filter(Boolean);
        var hellos = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? [] : said.length ? said : HELLOS;
        word.classList.add('cycling');
        (function next() {
          if (n < hellos.length) {
            sfx.hello(n);
            word.textContent = hellos[n++];
            setTimeout(next, n <= 2 ? 300 : n >= hellos.length ? 420 : 170);
            return;
          }
          flow.start();
          fluid.assemble();
          intro.classList.add('leave');
          setTimeout(function () { intro.remove(); }, 1150);
        })();
      };
      intro.addEventListener('click', leave);
      intro.addEventListener('keydown', leave);
      document.body.appendChild(intro);
      intro.focus();
    }
    var clock = h('span');
    var tick = function () { clock.textContent = (T('clockLabel') ? T('clockLabel') + ' ' : '') + new Date().toLocaleTimeString('en-GB'); };
    tick(); setInterval(tick, 1000);
    // The menu is put on the page itself, not inside the cover: the cover is its own sealed layer, and a menu
    // inside it ends up underneath every section that comes after.
    document.body.appendChild(nav());
    var hero = h('header', { class: 'hero' },
        h('div', { class: 'hero-mid' },
          h('div', { class: 'mark' },
            h('h1', { class: 'sr-only', text: 'Portfolio' }),
            h('img', { src: 'assets/portfolio-wordmark.png', alt: 'Portfolio' }),
            s.roles.map(function (r, i) { return h('span', { class: 'tag t' + (i + 1), text: '( ' + (i + 1) + ' )' + r }); }))),
        h('div', { class: 'hero-foot' }, clock));
    // One page, top to bottom: cover, about, projects, contact.
    [hero, marquee(), aboutBlock(false), skillsPart()].concat(projectsParts(), [contactPart(), footer(), toTop()]).filter(Boolean).forEach(function (part) { app.appendChild(part); });
    function num(v, d, lo, hi) { v = parseFloat(v); return v >= lo && v <= hi ? v : d; }
    // Everything here is set in Admin > Look & sound.
    flow = s.liquidOn === false
      ? { start: function () {}, where: function () { return null; }, ink: function () {}, spawn: function () { return null; }, release: function () {}, beatFrom: function () {} }
      : ferro(hero, { size: num(s.liquidSize, 1, 0.3, 2), speed: num(s.liquidSpeed, 1, 0.2, 3), tilt: s.liquidTilt !== false, chrome: s.liquidStyle === 'chrome' });
    hero.classList.toggle('chrome', s.liquidStyle === 'chrome');
    if (s.showName !== false) nameTube((s.tubeName || '').trim() || s.cardName, s.liquidOn === false ? null : flow, {
      tube: s.showTube !== false, early: s.nameEarly !== false, chrome: s.liquidStyle === 'chrome',
      pourIn: num(s.pourIn, 1.5, 0.2, 8), pourOut: num(s.pourOut, 1.5, 0.2, 8), nameIn: num(s.nameIn, 1.5, 0.2, 8), nameOut: num(s.nameOut, 0.7, 0.2, 8)
    });
    if (s.song && s.song.parts && s.song.parts.length) soundButton(s.song, flow, num(s.songVolume, 0.8, 0, 1), num(s.songBeat, 1, 0, 3));
    // arriving with a section in the address (from an old link, or the privacy page): go straight down to it
    if (location.hash.length > 1) setTimeout(function () { var sec = document.getElementById(location.hash.slice(1)); if (sec) sec.scrollIntoView(); }, 120);
    var fluid = liquid(hero, hero.querySelector('.mark'));
    if (loader) endSpinner(1500, function () { flow.start(); fluid.assemble(); });
    else { endSpinner(0); if (seen) { flow.start(); fluid.assemble(); } }
  }

  /* ---------- about ---------- */
  function about() {
    app.append(nav(), h('h1', { class: 'sr-only', text: 'About' }), marquee(), aboutBlock(true), footer(), toTop());
  }

  /* ---------- projects ---------- */
  function byCat(cat) {
    return C.projects.filter(function (p) { return locationOf(p) === cat && p.published; });
  }

  // a close cross in the same squares as the arrows
  var CROSS = ['#.....#', '##...##', '.##.##.', '..###..', '.##.##.', '##...##', '#.....#'];
  // Small pictures made of squares, like the arrows: rows of '#' and '.'.
  function pixels(rows, cls) {
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + rows[0].length + ' ' + rows.length); svg.setAttribute('shape-rendering', 'crispEdges'); svg.setAttribute('aria-hidden', 'true');
    if (cls) svg.setAttribute('class', cls);
    rows.forEach(function (row, y) {
      for (var x = 0; x < row.length; x++) if (row[x] === '#') {
        var r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1); r.setAttribute('height', 1); r.setAttribute('fill', 'currentColor');
        svg.appendChild(r);
      }
    });
    return svg;
  }
  // black or white, whichever reads better on a colour
  function firstTone(value) {
    var m = /^linear-gradient\(\s*-?[0-9.]+deg\s*,\s*(#[0-9a-f]{6})\s*,\s*#[0-9a-f]{6}\s*\)$/i.exec(value || '');
    return m ? m[1] : value;
  }
  function inkOn(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(firstTone(hex) || '');
    if (!m) return '#000';
    return (parseInt(m[1], 16) * 299 + parseInt(m[2], 16) * 587 + parseInt(m[3], 16) * 114) / 1000 > 140 ? '#000' : '#fff';
  }
  // Carries a copy of `el` across the screen from where it is to the box `to`, then calls `done`.
  function fly(el, to, ms, done, how) {
    how = how || {};
    var from = el.getBoundingClientRect(), ghost = el.cloneNode(true);
    ghost.removeAttribute('id');
    ghost.style.cssText = 'position:fixed;left:' + from.left + 'px;top:' + from.top + 'px;width:' + from.width + 'px;height:' + from.height + 'px;margin:0;z-index:47;pointer-events:none;visibility:visible;transform-origin:0 0';
    document.body.appendChild(ghost);
    var end = function () { ghost.remove(); if (done) done(); done = null; };
    if (!ghost.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return end();
    // it is lifted off, swings across in a shallow arc (turning, if asked to), and is set down
    var dx = to.left - from.left, dy = to.top - from.top, sx = to.width / from.width, sy = to.height / from.height, lift = how.lift === undefined ? 34 : how.lift, spin = how.spin || 0, tilt = how.tilt || 0;
    ghost.animate([
      { transform: 'translate(0px, 0px) scale(1, 1) rotate(0deg)' },
      { transform: 'translate(' + (dx * 0.5) + 'px,' + (dy * 0.5 - lift) + 'px) scale(' + ((1 + sx) / 2 * 1.07) + ',' + ((1 + sy) / 2 * 1.07) + ') rotate(' + (spin * 0.5 + tilt) + 'deg)', offset: 0.5 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ') rotate(' + spin + 'deg)' }],
      { duration: ms, easing: 'cubic-bezier(.45, .05, .25, 1)', fill: 'both' }).onfinish = end;
    setTimeout(end, ms + 400);
  }

  // Keeps a grid a full rectangle: whenever its last row would be short, blank places (made by `blank`) are
  // added to finish it. It checks again whenever the grid changes width, since that changes how many fit in a row.
  function squareUp(grid, blank) {
    function fit() {
      var cols = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
      var real = grid.querySelectorAll(':scope > li:not(.pad)').length, pads = grid.querySelectorAll(':scope > li.pad');
      var need = (cols - real % cols) % cols, i;
      for (i = pads.length; i < need; i++) grid.appendChild(blank());
      for (i = pads.length - 1; i >= need; i--) pads[i].remove();
    }
    if (window.ResizeObserver) new ResizeObserver(fit).observe(grid);
    else { window.addEventListener('resize', fit); setTimeout(fit, 0); }
  }

  // Graphic design is kept on SD cards. Each piece is a card with the design showing on its label. Pick one
  // and it is carried to the display, a black-framed screen, and pushed up into the slot under it until only
  // half the card is left showing; the screen then shows the design. The card's colour comes from the
  // project's own colour if it has one, otherwise from Admin > Look & sound.
  function graphic(list) {
    var GREYS = ['#1c1c1c', '#474747', '#6f6f6f', '#8a8a8a', '#b0b0b0', '#d4d4d4']; // each card takes the next grey, unless its project has a colour of its own
    var cur = -1, busy = false;
    function card(p, n, tag) {
      var col = p.color || GREYS[n % GREYS.length], ink = inkOn(col);
      return h(tag, { class: 'sd', style: '--sd:' + col + ';--sdi:' + ink, type: tag === 'button' ? 'button' : null, 'aria-label': tag === 'button' ? 'Show ' + (p.title || 'piece ' + (n + 1)) : null },
        h('span', { class: 'sd-top' }, h('b', { text: T('sdCardLabel') }), h('i', { text: (n < 9 ? '0' : '') + (n + 1) })),
        h('span', { class: 'sd-lock' }),
        h('span', { class: 'sd-label' }, p.images[0] ? img(p.images[0], '', '') : h('em', { text: p.title || '' })),
        h('span', { class: 'sd-grip' }));
    }
    var screen = h('div', { class: 'sd-screen' }), slot = h('div', { class: 'sd-slot' });
    var name = h('h3', { class: 'sd-name' }), note = h('p', { class: 'sd-note' });
    var tray = h('ul', { class: 'sd-tray' }, list.map(function (p, n) { return h('li', null, card(p, n, 'button')); }));
    var cards = Array.prototype.map.call(tray.children, function (li) { return li.firstChild; });
    squareUp(tray, function () { return h('li', { class: 'pad', 'aria-hidden': 'true' }); }); // spare slots, so the case is always a full block
    // The display is the back of a small digital camera, drawn in line: its screen, and a strip of controls
    // (a row of marks, two buttons, a lamp, a speaker grille and a dial). It is held upright for tall pictures
    // and turned on its side for wide ones, and the screen takes the picture's own shape either way.
    // Its back is laid out like a compact camera's: the screen with shooting details over the picture, and to
    // one side two round buttons, the control wheel, and a playback and a menu button. The wheel works: its
    // left and right (or up and down) step to the previous and next picture, turning the mouse wheel over it
    // does the same, and SET in the middle opens the picture in the zoom viewer.
    var count = h('span', { class: 'hud-n' }), hudTimer = 0;
    var hud = h('div', { class: 'cam-hud', 'aria-hidden': 'true' },
      h('div', { class: 'hud-row' }, h('span', { class: 'hud-av', text: 'Av' }), count, h('span', { class: 'hud-batt' }, h('i'), h('i'), h('i')), h('span', { class: 'hud-box', text: 'Q' })),
      h('div', { class: 'hud-row foot' }, h('span', { class: 'hud-box soft', text: 'F1.8' }), h('span', { class: 'hud-scale', text: '-3..2..1..0..1..2..+3' }), h('span', { class: 'hud-box', text: 'ISO AUTO' })));
    var camScreen = h('div', { class: 'cam-screen' }, screen, hud);
    function step(by) { return function () { show(cur + by); }; }
    var dial = h('div', { class: 'cam-dial', role: 'group', 'aria-label': 'Control wheel' },
      h('button', { type: 'button', class: 'dz up', 'aria-label': 'Previous picture', onclick: step(-1) }),
      h('button', { type: 'button', class: 'dz down', 'aria-label': 'Next picture', onclick: step(1) }),
      h('button', { type: 'button', class: 'dz left', 'aria-label': 'Previous picture', onclick: step(-1) }, UI.arrow('left')),
      h('button', { type: 'button', class: 'dz right', 'aria-label': 'Next picture', onclick: step(1) }, UI.arrow('right')),
      h('button', { type: 'button', class: 'dz set', 'aria-label': 'Open this picture larger', text: 'SET', onclick: function () { var pic = screen.querySelector('img'); if (pic && pic.src) zoomView(pic.src, pic.alt); } }));
    var wheelAt = 0;
    dial.addEventListener('wheel', function (e) { // rolling the mouse wheel over it turns it
      e.preventDefault();
      var t = Date.now();
      if (t - wheelAt < 320) return;
      wheelAt = t; show(cur + (e.deltaY > 0 || e.deltaX > 0 ? 1 : -1));
    }, { passive: false });
    var frame = h('div', { class: 'sd-frame cam port' }, camScreen,
      h('div', { class: 'cam-ctl' },
        h('span', { class: 'cam-keys', 'aria-hidden': 'true' }, h('i', { class: 'cam-key star', text: '✱' }), h('i', { class: 'cam-key rec' })),
        dial,
        h('span', { class: 'cam-keys' },
          h('button', { type: 'button', class: 'cam-key play', 'aria-label': 'Next picture', onclick: step(1) }, pixels(['#....', '##...', '###..', '####.', '###..', '##...', '#....'])),
          h('button', { type: 'button', class: 'cam-key menu', text: 'MENU', onclick: function () { var box = tray.closest('.sd-case'); if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }))));
    var wide = false, first = true;
    function shape(w, hh) {
      var r = Math.max(0.5, Math.min(2.2, w && hh ? w / hh : 0.75)), now = r >= 1.05;
      camScreen.style.aspectRatio = String(r);
      frame.style.setProperty('--r', r.toFixed(3));
      var holder = frame.closest ? frame.closest('.sd-view') : null;
      if (holder) { holder.style.setProperty('--r', r.toFixed(3)); holder.classList.toggle('wide', now); }
      else setTimeout(function () { var v = frame.closest('.sd-view'); if (v) { v.style.setProperty('--r', r.toFixed(3)); v.classList.toggle('wide', wide); } }, 0); // not on the page yet
      if (now !== wide) {
        wide = now;
        frame.classList.toggle('land', wide); frame.classList.toggle('port', !wide);
        if (!first && frame.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) // the camera is turned in the hand
          frame.animate([{ transform: 'rotate(' + (wide ? -90 : 90) + 'deg) scale(.72)' }, { transform: 'rotate(' + (wide ? 4 : -4) + 'deg) scale(1.01)', offset: 0.78 }, { transform: 'none' }], { duration: 640, easing: 'cubic-bezier(.3, .1, .2, 1)' });
      }
      first = false;
    }
    function display(n) {
      var p = list[n];
      if (p.images[0]) {
        var pic = img(p.images[0], 'sd-pic', p.title), ready = function () { shape(pic.naturalWidth, pic.naturalHeight); pic.classList.add('in'); };
        pic.loading = 'eager';
        pic.addEventListener('load', ready);
        screen.replaceChildren(pic);
        if (pic.complete && pic.naturalWidth) ready();
      } else { shape(3, 4); screen.replaceChildren(h('span', { class: 'sd-blank', text: p.title || '' })); }
      name.textContent = p.title || '';
      note.textContent = p.description || '';
      count.textContent = '[' + (n < 9 ? '0' : '') + (n + 1) + '/' + (list.length < 10 ? '0' : '') + list.length + ']';
      camScreen.classList.add('hud-on'); // the shooting details show for a moment, then clear off the picture
      clearTimeout(hudTimer); hudTimer = setTimeout(function () { camScreen.classList.remove('hud-on'); }, 2800);
    }
    function show(n, instant) {
      n = (n + list.length) % list.length;
      if (busy || n === cur) return;
      var p = list[n], was = cur, docked = card(p, n, 'span'), old = slot.firstChild;
      cur = n;
      if (was >= 0) cards[was].classList.remove('out');
      cards.forEach(function (c, k) { k === n ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current'); });
      var seat = function () { // the card is under the slot: push it up and in, then light the screen
        cards[n].classList.add('out');
        slot.replaceChildren(docked);
        busy = false;
        if (!instant) setTimeout(sfx.snap, 330); // as it snaps home
        if (!instant && docked.animate) docked.animate([{ transform: 'translateY(62%)' }, { transform: 'translateY(-3%)', offset: 0.72 }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3, .7, .3, 1)' }); // pushed in, a touch too far, and settling
        var showing = screen.firstChild;
        if (!instant && showing && showing.classList) showing.classList.remove('in'); // the last picture fades as the new card goes in
        setTimeout(function () { display(n); }, instant ? 0 : 330);
      };
      if (instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return seat();
      busy = true;
      if (old && old.animate) old.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(75%)', opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.5, 0, .8, .4)', fill: 'both' }); // the last card drops out
      var sr = slot.getBoundingClientRect();
      fly(cards[n], { left: sr.left, top: sr.top + sr.height * 0.62, width: sr.width, height: sr.height }, 620, seat, { lift: 46, tilt: -5 });
      cards[n].classList.add('out');
    }
    cards.forEach(function (c, n) { c.addEventListener('click', function () { show(n); }); });
    show(0, true);
    return h('div', { class: 'sdw' },
      h('div', { class: 'sd-view' },
        // on a computer the arrows stand either side of the frame; on a phone the pair under it is used instead
        h('div', { class: 'sd-stage' }, frame,
          h('button', { class: 'chev sd-side prev', type: 'button', 'aria-label': 'Previous', onclick: function () { show(cur - 1); } }, UI.arrow('left')),
          h('button', { class: 'chev sd-side next', type: 'button', 'aria-label': 'Next', onclick: function () { show(cur + 1); } }, UI.arrow('right'))),
        slot,
        h('div', { class: 'sd-cap' }, h('div', null, name, note),
          h('div', { class: 'sd-step' },
            h('button', { class: 'chev', type: 'button', 'aria-label': 'Previous', onclick: function () { show(cur - 1); } }, UI.arrow('left')),
            h('button', { class: 'chev', type: 'button', 'aria-label': 'Next', onclick: function () { show(cur + 1); } }, UI.arrow('right'))))),
      // the cards live in a case: a lid edge with its label, and a moulded slot for each card
      h('div', { class: 'sd-case' }, h('div', { class: 'sd-case-lid' }, h('span', { text: T('sdCaseLabel') }), h('span', { text: (list.length < 10 ? '0' : '') + list.length })), tray));
  }

  function embed(url) {
    var m;
    if ((m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/.exec(url))) return h('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + m[1], title: 'Video', allowfullscreen: true });
    if ((m = /vimeo\.com\/(\d+)/.exec(url))) return h('iframe', { src: 'https://player.vimeo.com/video/' + m[1], title: 'Video', allowfullscreen: true });
    if (/\.(mp4|webm|ogg)(\?|$)/i.test(url)) return h('video', { src: url, controls: true });
    return null;
  }

  // One video, behind the same few controls whatever it is: a file, YouTube or Vimeo. Their own buttons are
  // hidden so the player's pixel button is the only one. `state(playing)` is called whenever it starts or stops.
  var ytWaiting = null;
  function ytReady(fn) {
    if (window.YT && window.YT.Player) return fn();
    if (ytWaiting) return void ytWaiting.push(fn);
    ytWaiting = [fn];
    var before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () { if (before) before(); ytWaiting.splice(0).forEach(function (f) { f(); }); };
    document.head.appendChild(h('script', { src: 'https://www.youtube.com/iframe_api' }));
  }
  function media(url, state) {
    var m, shield = h('button', { class: 'cd-shield', type: 'button', 'aria-label': 'Play or pause' });
    if (/\.(mp4|webm|ogg)(\?|$)/i.test(url || '')) {
      var v = h('video', { src: url, playsinline: true, preload: 'metadata' });
      v.addEventListener('play', function () { state(true); }); v.addEventListener('pause', function () { state(false); }); v.addEventListener('ended', function () { state(false); });
      return { el: h('div', { class: 'cd-media' }, v, shield), shield: shield, shape: function (fn) { v.addEventListener('loadedmetadata', function () { if (v.videoWidth) fn(v.videoWidth / v.videoHeight); }); }, play: function () { var q = v.play(); if (q && q.catch) q.catch(function () {}); }, pause: function () { v.pause(); },
        time: function () { return v.currentTime || 0; }, length: function () { return v.duration || 0; }, seek: function (f) { if (v.duration) v.currentTime = v.duration * f; }, stop: function () { v.pause(); } };
    }
    if ((m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/.exec(url || ''))) {
      var spot = h('div'), yt = null, ready = false, want = false;
      ytReady(function () {
        yt = new window.YT.Player(spot, { host: 'https://www.youtube-nocookie.com', videoId: m[1], width: '100%', height: '100%',
          playerVars: { controls: 0, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0 },
          events: { onReady: function () { ready = true; if (want) yt.playVideo(); }, onStateChange: function (e) { state(e.data === 1 || e.data === 3); } } });
      });
      return { el: h('div', { class: 'cd-media' }, spot, shield), shield: shield, shape: function (fn) { fn(/\/shorts\//.test(url) ? 9 / 16 : 16 / 9); }, play: function () { want = true; if (ready) yt.playVideo(); }, pause: function () { want = false; if (ready) yt.pauseVideo(); },
        time: function () { return ready && yt.getCurrentTime ? yt.getCurrentTime() : 0; }, length: function () { return ready && yt.getDuration ? yt.getDuration() : 0; },
        seek: function (f) { if (ready) yt.seekTo(yt.getDuration() * f, true); }, stop: function () { want = false; try { if (yt && yt.destroy) yt.destroy(); } catch (e) {} } };
    }
    if ((m = /vimeo\.com\/(\d+)/.exec(url || ''))) {
      var frame = h('iframe', { src: 'https://player.vimeo.com/video/' + m[1] + '?controls=0&title=0&byline=0&portrait=0&playsinline=1', title: 'Video', allow: 'autoplay; fullscreen' }), on = false;
      var tell = function (method) { try { frame.contentWindow.postMessage(JSON.stringify({ method: method }), 'https://player.vimeo.com'); } catch (e) {} };
      return { el: h('div', { class: 'cd-media' }, frame, shield), shield: shield, shape: function (fn) { fn(16 / 9); }, play: function () { tell('play'); on = true; state(true); }, pause: function () { tell('pause'); on = false; state(false); },
        time: function () { return 0; }, length: function () { return 0; }, seek: function () {}, stop: function () { tell('pause'); } };
    }
    return null;
  }

  // Video work is kept on CDs. Each video is a disc in a clear case on the rack. Pick a case and its disc is
  // lifted out and carried to the player's tray, where it spins while the video plays on the screen above.
  // The player has one button, play or pause, drawn in pixels, and a line showing how far along it is.
  function video(list) {
    var items = list.slice(), cur = -1, now = null, playing = false, busy = false, tick = 0;
    for (var n = items.length; n < 5 && !C.site.seeded; n++) items.push({ title: 'Video 0' + (n + 1), description: '', images: [], link: '', blank: true }); // five on the rack, the rest waiting to be filled
    var PLAY = ['#....', '##...', '###..', '####.', '#####', '####.', '###..', '##...', '#....'], PAUSE = ['##.##', '##.##', '##.##', '##.##', '##.##', '##.##', '##.##', '##.##', '##.##'];
    var TONES = ['#000000', '#474747', '#8a8a8a', '#b0b0b0']; // the site's own four greys
    function disc(n) { return h('span', { class: 'cd-disc', style: '--tone:' + ((items[n] && items[n].color) || TONES[n % TONES.length]) }, h('i')); } // its own colour, or the next grey
    var screen = h('div', { class: 'cd-screen' }), tray = h('div', { class: 'cd-tray', title: 'Click the disc to take it out' });
    var title = h('b', { class: 'cd-title' }), cap = h('p', { class: 'cd-note' }), fill = h('i'), bar = h('div', { class: 'cd-bar', role: 'presentation' }, fill);
    var btn = h('button', { class: 'cd-btn', type: 'button', 'aria-label': 'Play', disabled: true }, pixels(PLAY, 'pl'), pixels(PAUSE, 'pa'));
    var deck = h('div', { class: 'cd-deck' }, screen, h('div', { class: 'cd-ctl' }, tray, btn, h('div', { class: 'cd-meta' }, title, bar)));
    function setState(on) {
      playing = !!on;
      deck.classList.toggle('playing', playing);
      btn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    }
    function toggle() { if (!now) return; if (playing) now.pause(); else now.play(); }
    btn.addEventListener('click', toggle);
    bar.addEventListener('click', function (e) { if (!now) return; var r = bar.getBoundingClientRect(); now.seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); });
    var rack = h('ul', { class: 'cd-rack' }, items.map(function (p, n) {
      return h('li', null, h('button', { class: 'cd-case', type: 'button', 'aria-label': 'Play ' + (p.title || 'video ' + (n + 1)) },
        h('span', { class: 'cd-spine' }), h('span', { class: 'cd-well' }, disc(n))), h('span', { class: 'cd-name', text: p.title || 'Video ' + (n + 1) }));
    }));
    var cases = Array.prototype.map.call(rack.children, function (li) { return li.firstChild; });
    squareUp(rack, function () { // an empty case or two, so the rack is always a full block
      return h('li', { class: 'pad', 'aria-hidden': 'true' }, h('span', { class: 'cd-case blank' }, h('span', { class: 'cd-spine' }), h('span', { class: 'cd-well' })), h('span', { class: 'cd-name', text: ' ' }));
    });
    function load(n, auto) {
      var p = items[n];
      if (now) now.stop();
      clearInterval(tick);
      now = p.link ? media(p.link, setState) : null;
      setState(false); fill.style.width = '0';
      title.textContent = p.title || 'Video ' + (n + 1);
      cap.textContent = p.description || '';
      btn.disabled = !now;
      var fitTo = function (r) { r = Math.max(0.5625, Math.min(2.4, r || 16 / 9)); screen.style.aspectRatio = String(r); deck.style.setProperty('--r', r.toFixed(3)); }; // the screen takes the video's own shape
      fitTo(16 / 9);
      if (now) {
        screen.replaceChildren(now.el);
        now.shape(fitTo);
        now.shield.addEventListener('click', toggle);
        tick = setInterval(function () { var len = now ? now.length() : 0; if (len) fill.style.width = Math.min(100, now.time() / len * 100).toFixed(1) + '%'; }, 250);
        if (auto) now.play();
      } else if (p.images[0]) {
        var still = img(p.images[0], '', p.title);
        still.addEventListener('load', function () { fitTo(still.naturalWidth / still.naturalHeight); });
        screen.replaceChildren(still);
      } else screen.replaceChildren(h('span', { class: 'cd-empty', text: p.link || p.images[0] ? C.site.reelLabel : T('cdEmpty') }));
    }
    // Taking the disc out of the player: it is carried back to its case, and the player is left empty.
    function eject() {
      if (busy || cur < 0) return;
      var n = cur, from = tray.firstChild;
      cur = -1;
      if (now) now.stop();
      now = null; clearInterval(tick); setState(false);
      fill.style.width = '0'; title.textContent = ''; cap.textContent = ''; btn.disabled = true;
      screen.style.aspectRatio = '';
      screen.replaceChildren(h('span', { class: 'cd-empty', text: T('cdIdle') }));
      cases.forEach(function (c) { c.removeAttribute('aria-current'); });
      var home = function () { cases[n].classList.remove('out'); busy = false; sfx.slot(); };
      if (!from || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { tray.replaceChildren(); return home(); }
      busy = true;
      var well = cases[n].querySelector('.cd-disc').getBoundingClientRect();
      fly(from, well, 680, home, { lift: 54, spin: -300 });
      tray.replaceChildren();
    }
    tray.addEventListener('click', eject);
    function pick(n, instant) {
      if (busy) return;
      if (n === cur) return eject(); // clicking the empty case calls its disc back
      var was = cur, p = items[n], seated = disc(n);
      cur = n;
      if (was >= 0) cases[was].classList.remove('out'); // the last disc goes back in its case
      cases.forEach(function (c, k) { k === n ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current'); });
      var seat = function () { cases[n].classList.add('out'); tray.replaceChildren(seated); busy = false; if (!instant) sfx.slot(); load(n, !instant); };
      if (instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return seat();
      busy = true;
      if (now) now.pause();
      tray.replaceChildren();
      var from = cases[n].querySelector('.cd-disc');
      fly(from, tray.getBoundingClientRect(), 720, seat, { lift: 54, spin: 300 });
      cases[n].classList.add('out');
    }
    cases.forEach(function (c, n) { c.addEventListener('click', function () { pick(n); deck.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }); });
    pick(0, true);
    return h('div', { class: 'cdw' }, h('div', null, deck, cap), rack);
  }
  // UI & UX projects are kept like records on a tall open shelf: black uprights, thin boards, and the records
  // standing spine-out in loose groups, a few leaning, some cubbies left empty. Each project is one spine.
  // Click a spine and it is lifted out of the shelf and carried to the stand above, where it opens out from
  // a thin spine into the picture at the picture's own shape (most are 16:9), with a disc sliding out beside it.
  function uiux(list) {
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var phone = window.matchMedia('(max-width: 760px)').matches, cols = phone ? 2 : 3;
    // Until there are ten real projects, placeholder records fill the shelf so it never looks empty. They are
    // only drawn here, never saved: each real project added in the admin takes the place of one.
    list = list.slice();
    for (var ph = list.length; ph < 10 && !C.site.seeded; ph++) {
      list.push({ title: 'Project ' + ('0' + (ph + 1)).slice(-2), role: 'UI & UX Design', images: [], link: '',
        description: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.' });
    }
    var skin = h('i', { class: 'vskin' }), art = h('div', { class: 'vart' });
    var sleeve = h('div', { class: 'vsleeve' }, art, skin), disc = h('div', { class: 'vdisc', 'aria-hidden': 'true' }, h('i')); // the disc and its label
    // The player's arm belongs to the stand, not to the record: it stays where it is and only lifts and lowers,
    // while the sleeve and its disc (carry) are what travel to and from the shelf.
    var player = h('div', { class: 'vplayer', 'aria-hidden': 'true' }, h('b', { class: 'varm' }));
    function turn(on) { disc.classList.toggle('on', on); player.classList.toggle('on', on); }
    var info = h('div', { class: 'vinfo', 'aria-live': 'polite' });
    // A record can hold several pictures (the screens of one project). Arrows on the sleeve step through them,
    // and a small counter says which one is showing.
    var si = 0, counter = h('span', { class: 'vcount' });
    function hush(e) { e.stopPropagation(); } // these sit on the sleeve, whose own click puts the record away
    var prevB = h('button', { class: 'vslide prev', type: 'button', 'aria-label': 'Previous picture', onclick: function (e) { hush(e); slide(si - 1); }, onkeydown: hush }, UI.arrow('left'));
    var nextB = h('button', { class: 'vslide next', type: 'button', 'aria-label': 'Next picture', onclick: function (e) { hush(e); slide(si + 1); }, onkeydown: hush }, UI.arrow('right'));
    sleeve.append(prevB, nextB, counter); // on the sleeve itself, so they sit on the picture whatever its shape
    var carry = h('div', { class: 'vcarry' }, disc, sleeve), now = h('div', { class: 'vnow' }, carry, player);
    var stage = h('div', { class: 'vstage' }, now, info);
    var recs = [], timer = 0, cur = -1, busy = false;
    function slide(k) {
      var p = list[cur];
      if (!p || p.images.length < 2) return;
      si = (k + p.images.length) % p.images.length;
      put(p, cur, p.images[si]);
      counter.textContent = (si + 1) + ' / ' + p.images.length;
      var more = info.querySelector('.vmore');
      if (more) Array.prototype.forEach.call(more.children, function (b, i) { b.setAttribute('aria-pressed', String(i === si)); });
    }
    function shade(n) { var p = list[n]; return (p && p.color) || SHADES[n % SHADES.length]; } // the project's own colour if it has one
    // Puts a picture on the sleeve and lets the sleeve take that picture's shape. With no picture it is 16:9.
    function put(p, n, ref) {
      sleeve.style.aspectRatio = '16 / 9'; now.style.setProperty('--r', '1.778'); now.classList.remove('tall');
      if (!ref) { art.replaceChildren(h('span', { class: 'vblank', style: 'background:' + shade(n), text: p.title || 'Project ' + (n + 1) })); return; }
      var pic = img(ref, '', p.title);
      pic.loading = 'eager'; // the picture on the stand is fetched at once, wherever the page is scrolled to
      var size = function () { if (!pic.naturalWidth) return; var r = Math.max(0.5, Math.min(2.4, pic.naturalWidth / pic.naturalHeight)); /* down to 1:2, so a 9:16 phone screen shows whole */ sleeve.style.aspectRatio = String(r); now.style.setProperty('--r', r.toFixed(3)); now.classList.toggle('tall', r < 1); /* an upright picture gets a taller stand and a disc sized to its width */ };
      pic.addEventListener('load', size); size();
      art.replaceChildren(pic);
    }
    function show(n, from) {
      if (busy) return;
      var p = list[n];
      cur = n; stage.classList.remove('idle');
      now.setAttribute('aria-label', (p.title || 'This record') + '. Put it back on the shelf');
      put(p, n, p.images[0]);
      si = 0; now.classList.toggle('multi', p.images.length > 1); counter.textContent = '1 / ' + p.images.length;
      info.replaceChildren.apply(info, [
        h('span', { class: 'vno', text: 'No. ' + ('0' + (n + 1)).slice(-2) + ' / ' + ('0' + list.length).slice(-2) }),
        h('h3', { text: p.title }),
        p.role ? h('p', { class: 'vrole', text: p.role }) : null,
        p.description ? h('p', { class: 'vtext', text: p.description }) : null,
        // more pictures of the same project: tap one to put it on the sleeve
        p.images.length > 1 ? h('div', { class: 'vmore' }, p.images.map(function (r, k) {
          return h('button', { type: 'button', 'aria-label': 'Picture ' + (k + 1) + ' of ' + p.images.length, 'aria-pressed': String(k === 0), onclick: function () { slide(k); } }, img(r, '', ''));
        })) : null,
        p.images[0] ? h('button', { class: 'btn ghost', type: 'button', text: T('zoomLabel') || 'Zoom', onclick: function () { var pic = art.querySelector('img'); if (pic && pic.src) zoomView(pic.src, p.title); } }) : null,
        p.link ? h('a', { class: 'btn', href: p.link, target: '_blank', rel: 'noopener', text: T('viewProject') || 'View project' }) : null].filter(Boolean));
      recs.forEach(function (b, k) { b.classList.toggle('out', k === n); k === n ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); });
      clearTimeout(timer);
      skin.style.background = shade(n);
      if (!from || still) { turn(true); return; }
      // lift the spine straight up out of the shelf, carry it to the stand, and let it open out into the picture.
      // The disc is inside the sleeve the whole way: it goes back in at once, travels with it, and only
      // slides out again after the sleeve has landed.
      disc.style.transition = 'none'; turn(false); void disc.offsetWidth; disc.style.transition = '';
      var r0 = stage.getBoundingClientRect();
      if (r0.top < 0 || r0.top > window.innerHeight * 0.55) stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
      var a = from.getBoundingClientRect(), b = sleeve.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      var thin = 'scale(' + (a.width / b.width) + ',' + (a.height / b.height) + ')';
      carry.animate([
        { transform: 'translate(' + dx + 'px,' + dy + 'px) ' + thin },
        { transform: 'translate(' + dx + 'px,' + (dy - a.height * 0.95) + 'px) ' + thin, offset: 0.3 },
        { transform: 'none' }
      ], { duration: 950, easing: 'cubic-bezier(.4, 0, .2, 1)' });
      skin.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: 950, easing: 'ease-in' }); // the plain spine gives way to the picture
      timer = setTimeout(function () { turn(true); }, 860);
    }
    // Clicking the record on the stand puts it away: the disc slides back into the sleeve, the sleeve closes
    // down to a spine again and drops into the gap it left in the shelf. The stand then waits, empty, for the
    // next pick.
    function putBack(then) {
      if (cur < 0 || busy) return;
      if (typeof then !== 'function') then = null; // (it is also called straight from a click)
      var slot = recs[cur], n = cur, settled = false;
      function rest() {
        if (settled) return; // the animation and its safety timer both end here; only the first one counts
        settled = true;
        slot.classList.remove('out'); slot.removeAttribute('aria-current');
        cur = -1; busy = false;
        stage.classList.add('idle'); now.classList.remove('multi');
        info.replaceChildren(h('p', { class: 'vhint', text: T('recIdle') }));
        now.setAttribute('aria-label', 'The stand is empty');
        if (then) then();
      }
      clearTimeout(timer);
      turn(false);
      if (still) { rest(); return; }
      busy = true;
      skin.style.background = shade(n);
      timer = setTimeout(function () { // once the disc is back inside
        var a = slot.getBoundingClientRect(), b = sleeve.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
        var thin = 'scale(' + (a.width / b.width) + ',' + (a.height / b.height) + ')';
        skin.animate([{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }], { duration: 900, easing: 'ease-out', fill: 'forwards' });
        carry.animate([
          { transform: 'none' },
          { transform: 'translate(' + dx + 'px,' + (dy - a.height * 0.95) + 'px) ' + thin, offset: 0.7 },
          { transform: 'translate(' + dx + 'px,' + dy + 'px) ' + thin }
        ], { duration: 900, easing: 'cubic-bezier(.4, 0, .2, 1)' }).onfinish = function () {
          skin.getAnimations().forEach(function (an) { an.cancel(); });
          rest();
        };
        setTimeout(function () { if (busy) rest(); }, 1500); // in case the tab is in the background
      }, 520);
    }
    now.setAttribute('role', 'button'); now.tabIndex = 0;
    now.addEventListener('click', putBack);
    now.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); putBack(); }
      else if (e.key === 'ArrowRight') slide(si + 1); else if (e.key === 'ArrowLeft') slide(si - 1);
    });
    // The record wall. One long shelf floats on the wall with every record standing on it spine-out, a few
    // plain white ones and the odd leaning one among them. Pointing at a spine lifts it out of the row and
    // shows its name; clicking carries it up to the wall above, where it opens into its picture and the disc
    // slides out beside it.
    var row = h('div', { class: 'vrow' });
    function plain(lean) { return h('span', { class: 'vrec plain' + (lean ? ' lean' : ''), 'aria-hidden': 'true' }); }
    row.appendChild(plain()); row.appendChild(plain());
    list.forEach(function (p, n) {
      var name = p.title || 'Project ' + (n + 1);
      // spines are not all alike: each is a little taller or shorter, thicker or thinner, by its place
      var b = h('button', { class: 'vrec', type: 'button', style: 'background:' + shade(n) + ';--h:' + (84 + (n * 37) % 16) + '%;--w:' + (0.82 + ((n * 53) % 45) / 100).toFixed(2),
        'aria-label': name + ', take it off the shelf',
        // if another record is out, it is put back in its place first, then this one is taken
        onclick: function () { if (busy) return; if (cur >= 0 && cur !== n && !still) putBack(function () { show(n, b); }); else show(n, b); } },
        h('span', { style: 'color:' + inkOn(shade(n)), text: name }), h('i', { class: 'vtag', 'aria-hidden': 'true', text: name }));
      recs[n] = b; row.appendChild(b);
      if (n % 3 === 1) row.appendChild(plain());
      if (n % 5 === 3) row.appendChild(plain(true));
    });
    row.appendChild(plain()); row.appendChild(plain(true));
    var unit = h('div', { class: 'vwall' }, row, h('i', { class: 'vboard', 'aria-hidden': 'true' }));
    show(0);
    return h('div', { class: 'vshelf wall' }, stage, unit);
  }  function developer(list) {
    var grid = h('div', { class: 'folders' });
    // Each folder is a back, a few sheets and a front flap. Hovering tips the flap forward so the sheets
    // show, with a note of how many pages are inside.
    var counters = [];
    list.forEach(function (p, n) {
      var col = p.color || SHADES[n % 4], pc = h('span', { class: 'fpages' });
      grid.append(h('button', { onclick: function (e) { popup(p, e.currentTarget, col); } },
        h('span', { class: 'fwrap fopen' + (tint(col).indexOf('#fff') > 0 ? ' dark' : ''), style: 'display:block;' + tint(col) }, folder(firstTone(col)),
          h('span', { class: 'fpaper' }, pc), h('span', { class: 'ffront' }, h('i'))),
        h('span', { class: 'name', text: p.title })));
      counters.push(function () {
        var k = popup(p, null, col, true);
        pc.textContent = k + (k === 1 ? ' page' : ' pages');
      });
    });
    // Pages are counted by laying each project out once, unseen, after the fonts have arrived.
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () {
      setTimeout(function () { counters.forEach(function (run) { try { run(); } catch (e) {} }); }, 400);
    });
    // Dotted folders fill the rest of the grid. Only a signed-in admin gets the "+" shortcut.
    var admin = Store.signedIn();
    var slots = Math.max(6, Math.ceil((list.length + (admin ? 1 : 0)) / 3) * 3);
    for (var k = list.length; k < slots; k++) {
      var empty = h('span', { class: 'fwrap', style: 'display:block' }, folder('', { dashed: true, plus: admin }));
      grid.append(admin ? h('a', { href: 'admin.html', 'aria-label': 'Add a project in the admin' }, empty) : h('div', { 'aria-hidden': 'true' }, empty));
    }
    return grid;
  }

  // Picks black or white lettering so it stays readable on whatever folder colour was chosen.
  function tint(color) {
    var paint = color || '';
    var base = firstTone(paint);
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(base || '');
    if (!m) return '';
    var background = /^linear-gradient\(\s*-?[0-9.]+deg\s*,\s*#[0-9a-f]{6}\s*,\s*#[0-9a-f]{6}\s*\)$/i.test(paint) ? paint : base;
    var lum = (parseInt(m[1], 16) * 299 + parseInt(m[2], 16) * 587 + parseInt(m[3], 16) * 114) / 1000;
    return '--fc:' + background + ';--fct:' + (lum > 150 ? '#000' : '#fff');
  }
  // One project opens as a folder lying flat with a sheet on each side, like an open book. Turning the
  // page curls the right-hand sheet over by its bottom corner and lays it down on the left. Nothing
  // scrolls: long writing runs on to the next sheet. Arrows, the mouse wheel, a swipe or the arrow keys
  // turn pages; the X closes.
  function popup(p, opener, color, probe) {
    var narrow = window.matchMedia('(max-width: 760px)').matches;
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var per = narrow ? 1 : 2; // phones show one sheet at a time
    var spread = h('div', { class: 'spread' + (narrow ? ' single' : '') });
    var count = h('div', { class: 'count', 'aria-live': 'polite' });
    var prev = h('button', { class: 'chev', 'aria-label': 'Previous page', onclick: function () { turn(-1); } }, UI.arrow('left'));
    var next = h('button', { class: 'chev', 'aria-label': 'Next page', onclick: function () { turn(1); } }, UI.arrow('right'));
    var close = h('button', { class: 'x', 'aria-label': 'Close', onclick: done }, pixels(CROSS)); // the only way out of an open folder (or Esc)
    var overlay = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': p.title || 'Project' },
      prev, h('div', { class: 'dossier', style: tint(color) }, h('div', { class: 'dtab', text: p.title }), close, spread, count), next);
    var pages = [], s = 0, busy = false, last = 0, L = null, R = null;

    function pic(ref) { return function () { return h('div', { class: 'sheet pic' }, img(ref, '', p.title)); }; }
    function paper(d) {
      return function () {
        return h('div', { class: 'sheet text' },
          d.head ? h('h3', { text: p.title }) : null,
          d.head && p.role ? h('p', { class: 'role-line', text: p.role }) : null,
          d.text ? h('p', { class: 'body', text: d.text }) : null,
          d.link ? h('a', { class: 'go', href: p.link, target: '_blank', rel: 'noopener', text: T('viewProject') || 'View project' }) : null,
          h('span', { class: 'pnum', text: String(d.n) }));
      };
    }
    function leaf(i, side) {
      return h('div', { class: 'leaf ' + side }, h('div', { class: 'pface' }, i >= 0 && i < pages.length ? pages[i]() : null));
    }
    // Fills one sheet with as many words as fit, then carries the rest over to the next sheet.
    function paginate() {
      var probe = h('div', { class: 'leaf right probe' }, h('div', { class: 'pface' }));
      spread.appendChild(probe);
      var face = probe.firstChild, cs = getComputedStyle(face);
      var room = face.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      function fits(d) { var sh = paper(d)(); sh.style.height = 'auto'; face.replaceChildren(sh); return sh.offsetHeight <= room; }
      var tokens = (p.description || '').split(/(\s+)/), out = [], i = 0, head = true;
      while (out.length < 160) {
        var n = tokens.length - i, d = { head: head, link: false, n: out.length + 1 };
        d.text = tokens.slice(i, i + n).join('').trim();
        if (!d.text && !head) break;
        if (!fits(d)) {
          var lo = 0, hi = n;
          while (lo < hi) {
            var mid = Math.ceil((lo + hi) / 2);
            d.text = tokens.slice(i, i + mid).join('').trim();
            if (fits(d)) lo = mid; else hi = mid - 1;
          }
          n = Math.max(lo, 1);
          d.text = tokens.slice(i, i + n).join('').trim();
        }
        out.push(d);
        i += n; head = false;
        if (i >= tokens.length) break;
      }
      if (p.link) {
        var tail = out[out.length - 1];
        tail.link = true;
        if (!fits(tail)) { tail.link = false; out.push({ head: false, text: '', link: true, n: out.length + 1 }); }
      }
      probe.remove();
      return out;
    }

    function update() {
      var to = Math.min(s + per, pages.length);
      count.textContent = pages.length > 1 ? (s + 1) + (to > s + 1 ? '-' + to : '') + ' / ' + pages.length : '';
      prev.style.visibility = s > 0 ? '' : 'hidden';
      next.style.visibility = s + per < pages.length ? '' : 'hidden';
    }
    // Lays the folder open at sheet t (and t + 1 beside it).
    function place(t) {
      spread.replaceChildren();
      if (!narrow) { L = leaf(t, 'left'); spread.appendChild(L); }
      R = leaf(narrow ? t : t + 1, 'right');
      spread.appendChild(R);
      s = t; busy = false; last = Date.now();
      update();
    }
    // The curl. "front" is the right-hand sheet being lifted; "back" is what is printed on its other side,
    // which ends up lying on the left. The bottom-right corner travels in an arc to the bottom-left; the
    // paper folds along the line halfway between where the corner was and where it is now. Everything on
    // the far side of that line is hidden and drawn again mirrored, as the underside rolling over.
    function curl(front, back, from, to, ms, end) {
      var w = spread.clientWidth / 2, ht = spread.clientHeight, W = 2 * w;
      var shade = h('div', { class: 'shade' }), wrap = h('div', { class: 'curlw' }, back, shade);
      spread.appendChild(wrap);
      function poly(pts) {
        if (pts.length < 3) return 'polygon(0 0, 0 0, 0 0)';
        return 'polygon(' + pts.map(function (q) { return q[0].toFixed(1) + 'px ' + q[1].toFixed(1) + 'px'; }).join(',') + ')';
      }
      function draw(e) {
        // The corner swings round the foot of the spine, so the sheet always stays attached along the fold of the folder.
        var cx = w + w * Math.cos(Math.PI * e), cy = ht - w * Math.sin(Math.PI * e);
        var vx = cx - W, vy = cy - ht, len = Math.sqrt(vx * vx + vy * vy);
        if (len < 1) { front.style.clipPath = ''; back.style.clipPath = shade.style.clipPath = poly([]); return; }
        var dx = vx / len, dy = vy / len, mx = (W + cx) / 2, my = (ht + cy) / 2;
        function side(q) { return (q[0] - mx) * dx + (q[1] - my) * dy; }
        function mirror(q) { var k = 2 * side(q); return [q[0] - k * dx, q[1] - k * dy]; }
        function cut(keep) {
          var pts = [[w, 0], [W, 0], [W, ht], [w, ht]], out = [];
          for (var i = 0; i < 4; i++) {
            var a = pts[i], b = pts[(i + 1) % 4], fa = side(a), fb = side(b);
            var ia = keep ? fa >= 0 : fa <= 0, ib = keep ? fb >= 0 : fb <= 0;
            if (ia) out.push(a);
            if (ia !== ib) { var k = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
          }
          return out;
        }
        var lifted = cut(false);
        front.style.clipPath = poly(cut(true).map(function (q) { return [q[0] - w, q[1]]; }));
        back.style.clipPath = poly(lifted.map(function (q) { return [W - q[0], q[1]]; }));
        // Where a point of the left-hand sheet sits right now: flipped across the spine, then across the fold.
        function at(x, y) { return mirror([W - x, y]); }
        var o = at(0, 0), ax = at(1, 0), ay = at(0, 1);
        back.style.transform = 'matrix(' + [ax[0] - o[0], ax[1] - o[1], ay[0] - o[0], ay[1] - o[1], o[0], o[1]].map(function (n) { return n.toFixed(5); }).join(',') + ')';
        // Shading that hugs the fold, so the paper reads as rounded rather than creased.
        var glen = Math.abs(W * dx) + Math.abs(ht * dy), g0 = (mx - W / 2) * dx + (my - ht / 2) * dy + glen / 2;
        shade.style.clipPath = poly(lifted.map(mirror));
        shade.style.background = 'linear-gradient(' + (Math.atan2(dx, -dy) * 180 / Math.PI).toFixed(2) + 'deg, rgba(0,0,0,.34) ' + g0.toFixed(1) + 'px, rgba(0,0,0,.12) ' + (g0 + 14).toFixed(1) + 'px, rgba(0,0,0,.03) ' + (g0 + 46).toFixed(1) + 'px, rgba(255,255,255,.5) ' + (g0 + 70).toFixed(1) + 'px, rgba(255,255,255,0) ' + (g0 + 150).toFixed(1) + 'px)';
      }
      var t0 = performance.now();
      draw(from);
      requestAnimationFrame(function frame(now) {
        var k = Math.min(Math.max((now - t0) / ms, 0), 1), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        draw(from + (to - from) * e);
        if (k < 1) return requestAnimationFrame(frame);
        end();
      });
    }
    function turn(dir) {
      var t = s + dir * per;
      if (busy || t < 0 || t >= pages.length) return;
      last = Date.now();
      if (still || narrow || document.hidden) { place(t); return; }
      busy = true;
      var front, back;
      if (dir > 0) {
        // The sheet after next is already lying underneath on the right. Curl the right-hand sheet over.
        var under = leaf(t + 1, 'right');
        spread.insertBefore(under, R);
        front = R; back = leaf(t, 'left');
        curl(front, back, 0, 1, 900, function () { place(t); });
      } else {
        // Going back: the left-hand sheet curls back over to the right.
        back = L;
        L = leaf(t, 'left');
        spread.insertBefore(L, spread.firstChild);
        front = leaf(t + 1, 'right');
        spread.appendChild(front);
        curl(front, back, 1, 0, 900, function () { place(t); });
      }
    }    // Scrolling never moves anything: one wheel gesture or swipe is one page.
    function wheel(e) {
      e.preventDefault();
      if (Math.abs(e.deltaY) < 6 || Date.now() - last < 420) return;
      turn(e.deltaY > 0 ? 1 : -1);
    }
    var touch = null;
    function touchStart(e) { touch = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }
    function touchMove(e) { if (e.cancelable) e.preventDefault(); }
    function touchEnd(e) {
      if (!touch) return;
      var dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
      touch = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) return;
      turn((Math.abs(dx) > Math.abs(dy) ? dx : dy) < 0 ? 1 : -1);
    }
    function key(e) {
      if (e.key === 'Escape') return done();
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); turn(1); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); turn(-1); }
    }
    function done() {
      document.removeEventListener('keydown', key);
      document.documentElement.classList.remove('locked');
      overlay.classList.add('out');
      setTimeout(function () { overlay.remove(); }, 220);
      if (opener) opener.focus();
    }

    if (probe) { overlay.style.visibility = 'hidden'; overlay.style.animation = 'none'; overlay.style.pointerEvents = 'none'; }
    document.body.appendChild(overlay);
    // Order of the sheets: first image, then the writing on as many sheets as it needs, then the other images.
    if (p.images[0]) pages.push(pic(p.images[0]));
    paginate().forEach(function (d) { pages.push(paper(d)); });
    p.images.slice(1).forEach(function (r) { pages.push(pic(r)); });
    if (probe) { overlay.remove(); return pages.length; } // only counting the pages

    document.addEventListener('keydown', key);
    overlay.addEventListener('wheel', wheel, { passive: false });
    spread.addEventListener('touchstart', touchStart, { passive: true });
    spread.addEventListener('touchmove', touchMove, { passive: false });
    spread.addEventListener('touchend', touchEnd);
    document.documentElement.classList.add('locked'); // the page behind stays still while a folder is open
    place(0);
    close.focus();

    // Opening: the folder that was clicked turns upright into portrait while it grows into place, closed.
    // Then it opens in half: the front cover lifts away from the right, and the left half folds down flat.
    var dossier = overlay.querySelector('.dossier'), from = opener && opener.querySelector('.fwrap');
    if (!still && !narrow && !document.hidden && from) {
      dossier.style.animation = 'none';
      var a = from.getBoundingClientRect(), b = dossier.getBoundingClientRect(), cw = b.width / 2;
      if (!a.width || !cw) return;
      var shut = h('div', { class: 'shut', style: tint(color) + ';left:' + (b.left + cw) + 'px;top:' + b.top + 'px;width:' + cw + 'px;height:' + b.height + 'px' }, h('i'), h('b'));
      var tidied = false;
      function tidy() {
        if (tidied) return;
        tidied = true;
        dossier.style.visibility = '';
        dossier.style.clipPath = '';
        Array.prototype.forEach.call(overlay.querySelectorAll('.shut, .twin'), function (el) { el.remove(); });
      }
      overlay.appendChild(shut);
      dossier.style.visibility = 'hidden';
      var dx = a.left + a.width / 2 - (b.left + cw * 1.5), dy = a.top + a.height / 2 - (b.top + b.height / 2);
      shut.animate([
        { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) rotate(-90deg) scale(' + (a.height / cw).toFixed(4) + ',' + (a.width / b.height).toFixed(4) + ')' },
        { transform: 'translate(0px,0px) rotate(0deg) scale(1,1)' }
      ], { duration: 620, easing: 'cubic-bezier(.4, 0, .2, 1)' }).onfinish = function () {
        if (tidied) return;
        // The pages wait underneath on the right; the left half is not there until the cover comes over.
        dossier.style.visibility = '';
        dossier.style.clipPath = 'inset(-60px -40px -20px 50%)';
        shut.style.transformOrigin = '0 50%';
        shut.animate([{ transform: 'perspective(2200px) rotateY(0deg)' }, { transform: 'perspective(2200px) rotateY(-90deg)' }],
          { duration: 340, easing: 'cubic-bezier(.5, 0, .9, .6)', fill: 'forwards' }).onfinish = function () {
          if (tidied) return;
          shut.remove();
          var twin = dossier.cloneNode(true);
          twin.classList.add('twin');
          twin.style.cssText = tint(color) + ';left:' + b.left + 'px;top:' + b.top + 'px;width:' + b.width + 'px;height:' + b.height + 'px';
          overlay.appendChild(twin);
          twin.animate([{ transform: 'perspective(2200px) rotateY(90deg)' }, { transform: 'perspective(2200px) rotateY(0deg)' }],
            { duration: 420, easing: 'cubic-bezier(.1, .5, .3, 1)' }).onfinish = tidy;
        };
      };
      setTimeout(tidy, 2600);
    }
  }
  // The projects part of the page: its own full-screen cover with the drifting tool icons and the four
  // category links, then one section per category.
  // TEST ONLY: every category gets one built-in piece called "test", so each showcase can be tried with real
  // content: ten pictures on a record, a wide picture on an SD card, a short clip on a disc, three pictures in
  // a folder. They are made here, not saved in the admin, and each steps aside if a real project called
  // "test" exists in its category. To remove them: delete this function, its one use below, and assets/test.
  function withTest(c, list) {
    if (C.site.seeded) return list; // the admin now holds them as real projects, to edit or delete
    if (list.some(function (p) { return (p.title || '').toLowerCase() === 'test'; })) return list;
    function shots(from, to) { var out = []; for (var n = from; n <= to; n++) out.push('assets/test/screen-' + ('0' + n).slice(-2) + '.png'); return out; }
    var piece = { id: 'builtin-test-' + c, category: c, title: 'test', published: true, link: '', role: 'Test piece',
      description: 'A test piece, here to try this section out. It is not a real project.' };
    if (c === 'uiux') { piece.images = shots(1, 10); piece.description = 'A test record holding ten pictures. Use the arrows on the sleeve, the thumbnails, or the left and right keys to step through them.'; }
    else if (c === 'graphic') piece.images = shots(1, 1); // a wide picture, so the camera turns on its side
    else if (c === 'video') { piece.images = []; piece.link = 'assets/test/clip.webm'; }
    else piece.images = shots(5, 7);
    return [piece].concat(list);
  }

  function projectsParts() {
    var s = C.site, parts = [];
    var render = { graphic: graphic, video: video, uiux: uiux, developer: developer, custom: developer };
    var flow = heroIcons(); // the tool icons drift across behind the title
    parts.push(h('header', { class: 'phero', id: 'projects' }, flow.back, h('div', { class: 'pmid' }, h('h2', { class: 'ptitle', text: s.projectsTitle })),
      h('nav', { class: 'catnav', 'aria-label': 'Project categories' }, CATS.map(function (c, i) {
        return h('a', { href: '#' + c }, s.roles[i], h('span', { class: 'arrow' }, UI.arrow('down')), h('span', { class: 'bar b' + (i + 1) }));
      }))));
    setTimeout(function () { flow.start(); }, 0); // once it is on the page and has a size
    CATS.forEach(function (c, i) {
      var list = withTest(c, byCat(c));
      var body;
      if (c === 'uiux') body = uiux(list);
      else if (c === 'video') body = video(list); // always shows its five cases, filled or not
      else if (!list.length && c !== 'developer') body = h('p', { class: 'empty', text: T('emptySection') });
      else body = render[c](list);
      parts.push(h('section', { class: 'section' + (c === 'developer' || c === 'custom' ? ' dev' : ''), id: c },
        h('h2', { text: s.roles[i] }), body));
    });
    return parts;
  }

  /* ---------- privacy and cookies ---------- */
  // What this page says has to stay true to what the site actually does. If the site starts collecting
  // anything new (analytics, a newsletter, adverts), this page must change with it.
  function privacy() {
    var s = C.site, mail = h('a', { href: 'mailto:' + s.email, text: s.email });
    function block(title) { return h('section', null, h('h2', { text: title }), Array.prototype.slice.call(arguments, 1)); }
    function p() { return h('p', null, Array.prototype.slice.call(arguments)); }
    function list(items) { return h('ul', null, items.map(function (i) { return h('li', null, i); })); }
    app.append(nav(), h('h1', { class: 'chead', text: 'Privacy & cookies' }),
      h('div', { class: 'policy' },
        p('This is the personal portfolio of ' + s.cardName + '. It is a small site and it collects very little. This page explains what it does collect, what it keeps on your device, and how to reach me about any of it.'),
        block('What I collect',
          p(h('b', { text: 'Messages you send me.' }), ' If you use the form on the Contact page, I receive the name, email address and message you type. I use them only to read and answer your message. I do not sell them, share them or add you to any mailing list. The same goes for the chat on that page: if you ask to talk to me, your name, email address and what you type there are kept so I can read and answer.'),
          p(h('b', { text: 'Nothing else about you.' }), ' The site has no analytics, no advertising and no tracking. I do not know who visits or what they look at.')),
        block('Cookies and what is kept on your device',
          p('This site does not set any advertising or tracking cookies. It does keep a few small notes in your own browser so that it works properly:'),
          list([
            'that you have already seen the opening greeting, so it does not replay on every page (cleared when you close the tab)',
            'that you have accepted the cookie notice, so it does not keep coming back'
          ]),
          p('These stay on your device. They are not sent to me or to anyone else, and you can remove them at any time by clearing this site’s data in your browser settings.')),

        block('Other companies involved',
          list([
            'Hosting: the site is served by Vercel, which keeps standard technical logs (such as IP address and browser type) to run and protect the service. Messages from the contact form are stored in private storage there. Chats are kept in a database connected to the site (Upstash) and removed after 30 days. When you send a message or start a chat, a copy may be passed to FormSubmit, an email forwarding service, so that it reaches my inbox.',
            'Fonts: the lettering is loaded from Google Fonts, so your browser contacts Google to fetch it.'
          ])),
        block('Your choices',
          p('You can ask me what I hold from a message you sent, ask me to correct it, or ask me to delete it. Write to ', mail, ' and I will deal with it.')),
        block('Changes',
          p('If the site starts doing anything new with personal information, this page will be updated first. Last updated ' + new Date(2026, 10, 28).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + '.'))),
      footer(), toTop());
  }
  // A short, one-time notice. There is nothing to accept or refuse, because the site sets no tracking
  // cookies; it only says so, links to the full page, and goes away for good once closed.
  function cookieNote() {
    try { if (localStorage.getItem('cookieNote') === '1') return; } catch (e) { return; }
    if (page === 'privacy') return;
    var bar = h('div', { class: 'cookie-note', role: 'region', 'aria-label': 'Cookie notice' },
      h('p', null, T('cookieText') + ' ', h('a', { href: 'privacy.html', text: T('privacyLabel') || 'Privacy & cookies' })),
      h('button', { class: 'btn', type: 'button', text: T('cookieAccept') || 'Accept', onclick: function () {
        try { localStorage.setItem('cookieNote', '1'); } catch (e) {}
        bar.classList.add('out'); setTimeout(function () { bar.remove(); }, 300);
      } }));
    document.body.appendChild(bar);
  }

  /* ---------- contact ---------- */
  // The calling card has two sides. The front is the card itself; "Message me" turns it over to a short
  // form on the back. Whatever is sent lands in the admin's Messages page.
  // The chat card: a second card in the deck behind the calling card. A small bot answers the usual questions
  // from what is already on the site (roles, projects, tools, bio, contact details). Anything it cannot
  // answer, or anyone who asks for a person, is handed over: it takes a name, an email and the message, and
  // sends them (with the chat so far) to the same inbox as the contact form, and offers the direct links.
  // An email to the owner when someone writes (Admin > Contact info sets the address; blank means none).
  // It is delivered by FormSubmit, a forwarding service: the first one it ever gets for an address is a
  // confirmation the owner has to click once.
  function notify(s, m) {
    var to = (s.notifyEmail || '').trim();
    if (!/^\S+@\S+\.\S+$/.test(to)) return;
    try {
      fetch('https://formsubmit.co/ajax/' + encodeURIComponent(to), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ _subject: m.subject, _template: 'table', _captcha: 'false', name: m.name, email: m.email, message: m.message, page: location.origin }) }).catch(function () {});
    } catch (e) {}
  }

  function chatCard(s, onBack) {
    var owner = s.name || s.cardName, log = h('div', { class: 'chat-log', role: 'log', 'aria-live': 'polite' });
    var chips = h('div', { class: 'chat-chips' });
    var input = h('input', { type: 'text', 'aria-label': 'Your message', placeholder: T('chatPlaceholder'), autocomplete: 'off', maxlength: '600' });
    var lines = [], stage = '', lead = {}, started = false;
    // Live chat with the owner. Once a visitor has been put through, what they type goes to the owner (who
    // answers from Admin > Chats) instead of to the bot, and this card asks every few seconds for replies.
    var live = false, liveId = '', seen = 0, mine = 0, timer = 0, joined = false, status = h('span', { class: 'chat-status' });
    Store.chat.status().then(function (ok) { live = ok; });
    function poll() {
      if (!liveId || document.hidden) return;
      Store.chat.poll(liveId, seen).then(function (j) {
        if (!liveId) return;
        if (j.gone) { endLive('This chat was closed. You can start a new one any time.'); return; }
        seen = j.next;
        var said = j.messages.some(function (m) { return m.w === 'a'; });
        if (!joined && (j.online || said)) { joined = true; bubble('bot', T('chatJoined', owner)); } // said once, when they first turn up
        j.messages.forEach(function (m) {
          if (m.w === 'a') bubble('human', m.x);
          else if (m.w === 'v') { if (mine > 0) mine--; else if (m.x !== 'Asked to talk to you.') bubble('you', m.x); }
        });
        status.textContent = j.online ? T('chatOnline', owner) : joined ? owner + ' stepped away. Your messages are kept and will be answered here.' : T('chatWaiting', owner);
        status.classList.toggle('on', !!j.online);
      }, function () {});
    }
    function connect(id, from) {
      liveId = id; seen = from; stage = '';
      try { sessionStorage.setItem('chatId', id); } catch (e) {}
      card.classList.add('is-live');
      setChips(['End chat']);
      clearInterval(timer); timer = setInterval(poll, 3000);
      poll();
    }
    function endLive(text) {
      liveId = ''; mine = 0; clearInterval(timer);
      try { sessionStorage.removeItem('chatId'); } catch (e) {}
      card.classList.remove('is-live'); status.textContent = '';
      bot(text);
    }
    var MAIN = ['What do you do?', 'Show me your work', 'Are you available?', 'How do I reach you?', 'Talk to ' + owner];
    // what each quick reply is called on the button (Admin > Site texts); underneath it still means the same thing
    var SHOWN = {};
    SHOWN[MAIN[0]] = T('chatChip1'); SHOWN[MAIN[1]] = T('chatChip2'); SHOWN[MAIN[2]] = T('chatChip3'); SHOWN[MAIN[3]] = T('chatChip4');
    SHOWN[MAIN[4]] = T('chatTalk', owner); SHOWN['End chat'] = T('chatEnd'); SHOWN['Never mind'] = T('chatNever');
    function count(cat) { return C.projects.filter(function (p) { return locationOf(p) === cat && p.published !== false; }).length; }
    function reach() {
      var out = [{ label: 'Email', href: 'mailto:' + s.email }];
      [['Instagram', s.instagram], ['Facebook', s.facebook], ['Linkedin', s.linkedin]].forEach(function (l) { if (l[1]) out.push({ label: l[0], href: l[1] }); });
      return out;
    }
    function bubble(who, text, extra) {
      var b = h('div', { class: 'chat-b ' + (who === 'human' ? 'bot human' : who) }, who === 'human' ? h('b', { class: 'chat-who', text: owner }) : null, h('span', { text: text }));
      if (extra && (extra.links || extra.go)) {
        var row = h('div', { class: 'chat-links' });
        (extra.links || []).forEach(function (l) { row.append(h('a', { class: 'chat-chip', href: l.href, target: /^http/.test(l.href) ? '_blank' : null, rel: 'noopener', text: l.label })); });
        if (extra.go) row.append(h('a', { class: 'chat-chip', href: '#' + extra.go[1], text: extra.go[0], onclick: function (e) {
          var sec = document.getElementById(extra.go[1]);
          if (sec) { e.preventDefault(); sec.scrollIntoView({ behavior: 'smooth' }); }
        } }));
        b.append(row);
      }
      log.append(b); log.scrollTop = log.scrollHeight;
      lines.push((who === 'you' ? 'Visitor: ' : who === 'human' ? owner + ': ' : 'Bot: ') + text);
    }
    function setChips(list) {
      chips.replaceChildren.apply(chips, list.map(function (c) { return h('button', { class: 'chat-chip', type: 'button', text: SHOWN[c] || c, onclick: function () { send(c, SHOWN[c] || c); } }); }));
    }
    function bot(text, extra) { // a short pause with three dots first, as if it were typing
      var dots = h('div', { class: 'chat-b bot typing', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
      log.append(dots); log.scrollTop = log.scrollHeight;
      setTimeout(function () { dots.remove(); bubble('bot', text, extra); setChips((extra && extra.chips) || MAIN); log.scrollTop = log.scrollHeight; }, 380 + Math.min(700, text.length * 6));
    }
    // Asking for the owner opens the live chat at once, with no questions first. The visitor can start typing
    // straight away and waits there until the owner joins from the admin. Only if live chat is not available
    // does it fall back to taking a name, an email and a message for the inbox.
    function ask() {
      stage = 'name'; lead = {};
      bot('Happy to connect you with ' + owner + '. What is your name?', { chips: ['Never mind'] });
    }
    function handOff() {
      if (!live) return ask();
      var story = lines.slice(-12).join('\n');
      setChips([]);
      notify(s, { name: 'A visitor', email: '', message: 'Someone on your portfolio asked to talk to you. Open Admin > Chats to join.', subject: 'Someone wants to talk on your portfolio' });
      Store.chat.start({ name: '', email: '', text: '', context: story }).then(function (j) {
        joined = false;
        bubble('bot', T('chatConnected', owner));
        connect(j.id, j.next);
      }, ask);
    }
    function answer(q) {
      var t = q.toLowerCase();
      // in the middle of being put through to a person
      if (stage) {
        if (/^(never ?mind|cancel|stop|no)\b/.test(t)) { stage = ''; return bot('No problem. Ask me anything else.'); }
        if (stage === 'name') { lead.name = q; stage = 'email'; return bot('Thanks, ' + q + '. What email should ' + owner + ' reply to?', { chips: ['Never mind'] }); }
        if (stage === 'email') {
          if (!/^\S+@\S+\.\S+$/.test(q)) return bot('That does not look like an email address. Could you type it again?', { chips: ['Never mind'] });
          lead.email = q; stage = 'msg';
          return bot('Got it. What would you like to say?', { chips: ['Never mind'] });
        }
        stage = '';
        var story = lines.slice(-14, -1).join('\n'), text = q + '\n\n— sent from the chat —\n' + story;
        var inbox = function () { // no live chat: it goes to the inbox, like the contact form
          return Store.addMessage({ name: lead.name, email: lead.email, message: text.slice(0, 3000) }).then(function () {
            bot('Sent. ' + owner + ' will reply to ' + lead.email + '. You can also reach out directly:', { links: reach() });
          }, function () {
            bot("I couldn't send that just now. You can reach " + owner + ' directly instead:', { links: reach() });
          });
        };
        notify(s, { name: lead.name, email: lead.email, message: q, subject: lead.name + ' wants to talk on your portfolio' });
        if (!live) return void inbox();
        return void Store.chat.start({ name: lead.name, email: lead.email, text: q, context: story }).then(function (j) {
          bubble('bot', 'You are connected. ' + owner + ' has been told and will answer right here. Keep typing if you have more to say.');
          connect(j.id, j.next);
        }, inbox);
      }
      if (/^(hi|hello|hey|yo|hola|ciao|kumusta|good (morning|afternoon|evening))\b/.test(t)) return bot('Hello! I can tell you about ' + owner + "'s work, or put you in touch. What would you like to know?");
      if (/(talk|speak|chat|connect|message).*(person|human|someone|you|him|her|directly|real)|human|agent|call me/.test(t) || t.indexOf('talk to') === 0) return handOff();
      if (/hire|availab|rate|price|pricing|cost|budget|quote|book|commission|freelance|how much/.test(t)) return bot('Availability and rates depend on the project, so that is best answered by ' + owner + ' personally. Want me to pass your details on?', { chips: ['Talk to ' + owner, 'Show me your work'] });
      if (/contact|email|reach|instagram|facebook|linkedin|social|dm\b/.test(t)) return bot('You can reach ' + owner + ' at ' + s.email + (s.handle ? ' or ' + s.handle : '') + '. Or I can pass a message on for you.', { links: reach(), chips: ['Talk to ' + owner, 'Show me your work'] });
      var CATW = [[/graphic|poster|logo|brand|print/, 0], [/video|reel|edit|motion/, 1], [/ui|ux|interface|app design|web design|figma|prototype/, 2], [/develop|code|coding|website|program|front.?end/, 3]];
      for (var n = 0; n < CATW.length; n++) if (CATW[n][0].test(t)) {
        var cat = CATS[CATW[n][1]], cn = count(cat), role = s.roles[CATW[n][1]];
        return bot('As a ' + role + ', ' + owner + (cn ? ' has ' + cn + ' piece' + (cn === 1 ? '' : 's') + ' in the portfolio.' : ' is adding work to the portfolio soon.'), { go: ['See ' + role + ' work', cat] });
      }
      if (/work|project|portfolio|sample|example|case|show/.test(t)) return bot('The portfolio has ' + (CATS.map(function (c, i) { return count(c) ? count(c) + ' in ' + s.roles[i] : ''; }).filter(Boolean).join(', ') || 'new work on the way') + '.', { go: ['Go to projects', 'projects'] });
      if (/what.*(do|offer)|service|skill|role|speciali/.test(t)) return bot(owner + ' works as a ' + s.roles.slice(0, -1).join(', ') + ' and ' + s.roles[s.roles.length - 1] + '.', { chips: ['Show me your work', 'Are you available?', 'Talk to ' + owner] });
      if (/tool|software|app|program|use\b/.test(t)) return bot('Day to day: ' + TOOLS.map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); }).join(', ') + '.');
      if (/who|about|yourself|background|bio|where|location|based|country/.test(t)) return bot(s.bio, { go: ['Read more', 'about'] });
      if (/thank|thanks|salamat/.test(t)) return bot('You are welcome. Anything else?');
      if (/bye|goodbye|see you/.test(t)) return bot('Thanks for stopping by.');
      bot("I'm not sure about that one. I can pass it to " + owner + ' so you get a proper answer.', { chips: ['Talk to ' + owner, 'What do you do?', 'Show me your work'] });
    }
    function send(text, shown) {
      text = String(text || '').trim();
      if (!text) return;
      shown = shown || text; // what is put in the bubble; 	ext is what it means
      input.value = '';
      if (liveId) { // talking to the owner now, not the bot
        if (text === 'End chat') return endLive('Chat ended. ' + owner + ' still has your messages and can reply by email. Anything else I can help with?');
        bubble('you', shown); mine++;
        Store.chat.send(liveId, shown).catch(function (e) {
          mine = Math.max(0, mine - 1);
          if (e && e.status === 404) endLive('This chat was closed. You can start a new one any time.');
          else bubble('bot', "That one didn't send. Check your connection and try again.");
        });
        return;
      }
      bubble('you', shown);
      setChips([]);
      answer(text);
    }
    var card = h('form', { class: 'ccard chatc', novalidate: true, onsubmit: function (e) { e.preventDefault(); send(input.value); } },
      h('div', { class: 'cb-head' },
        h('span', { class: 'cb-title', text: T('chatTitle') }),
        h('button', { class: 'btn ghost chat-back', type: 'button', text: T('chatBack') || 'Back to card', onclick: onBack })),
      status, log, chips,
      h('div', { class: 'chat-in' }, input, h('button', { class: 'btn', type: 'submit', text: T('chatSend') || 'Send' })));
    return { el: card, open: function () {
      var kept = '';
      try { kept = sessionStorage.getItem('chatId') || ''; } catch (e) {}
      if (!started && /^[a-f0-9]{24}$/.test(kept)) { // came back to a chat that is still going: pick it up where it was
        started = true;
        Store.chat.status().then(function (ok) { if (ok) connect(kept, 0); else bot('Hi again. Ask me anything.'); });
      }
      if (!started) { started = true; bot((s.chatHello || '').trim() || 'Hi, I am ' + owner + "'s assistant. Ask me about the work, or I can put you in touch with " + owner + '.'); }
      setTimeout(function () { if (window.matchMedia('(hover: hover)').matches) input.focus({ preventScroll: true }); }, 500); // on a phone, do not throw the keyboard up unasked
    } };
  }

  // A little robot's head, in pixel art like the arrows and the sound button: the chat button.
  function botIcon() {
    var rows = ['.....#.....', '.....#.....', '.#########.', '.#.......#.', '##.##.##.##', '##.##.##.##', '.#.......#.', '.#.#####.#.', '.#.......#.', '.#########.'];
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 11 10'); svg.setAttribute('shape-rendering', 'crispEdges'); svg.setAttribute('aria-hidden', 'true');
    rows.forEach(function (row, y) {
      for (var x = 0; x < row.length; x++) if (row[x] === '#') {
        var r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1); r.setAttribute('height', 1); r.setAttribute('fill', 'currentColor');
        svg.appendChild(r);
      }
    });
    return svg;
  }

  function callingCard(s) {
    var note = h('p', { class: 'note', role: 'status' });
    var name = h('input', { type: 'text', name: 'name', autocomplete: 'name', placeholder: T('formNamePh') });
    var email = h('input', { type: 'email', name: 'email', autocomplete: 'email', placeholder: T('formEmailPh') });
    var msg = h('textarea', { name: 'message', placeholder: T('formMessagePh') });
    var turnBtn = h('button', { class: 'btn cc-turn', type: 'button', text: T('cardMessageBtn') || 'Message me', onclick: function () { flip(true); } });

    var front = h('div', { class: 'ccard front' },
      h('div', { class: 'cc-logo' }, h('img', { src: 'assets/footer-logo.png', alt: 'narsheessho' })),
      h('div', { class: 'cc-body' },
        h('p', { class: 'cc-name', text: s.cardName }),
        h('p', { class: 'cc-roles', text: s.roles.join(' / ') }),
        h('div', { class: 'cc-lines' },
          h('a', { href: 'mailto:' + s.email, text: s.email }),
          h('a', { text: s.handle }),
          h('span', { class: 'cc-social' }, link('Linkedin', s.linkedin), link('Facebook', s.facebook), link('Instagram', s.instagram))),
        h('div', { class: 'cc-acts' }, turnBtn, s.chatOn === false ? null : h('button', { class: 'btn ghost cc-turn cc-bot', type: 'button', 'aria-label': 'Chat with my assistant', title: 'Chat', onclick: function () { shuffle(true); } }, botIcon()))),
      h('div', { class: 'cc-bars', 'aria-hidden': 'true' }, [1, 2, 3, 4].map(function (n) { return h('span', { class: 'b' + n }); })));

    var back = h('form', { class: 'ccard back', novalidate: true, onsubmit: function (e) {
      e.preventDefault();
      note.className = 'note err';
      if (!name.value.trim()) { note.textContent = 'Enter your name.'; name.focus(); return; }
      if (!/^\S+@\S+\.\S+$/.test(email.value.trim())) { note.textContent = 'Enter a valid email.'; email.focus(); return; }
      if (!msg.value.trim()) { note.textContent = 'Write a message first.'; msg.focus(); return; }
      var sent = { name: name.value.trim(), email: email.value.trim(), message: msg.value.trim(), subject: name.value.trim() + ' sent a message on your portfolio' };
      Store.addMessage({ name: sent.name, email: sent.email, message: sent.message }).then(function () {
        notify(s, sent);
        back.reset();
        note.className = 'note';
        note.textContent = T('formSent');
        setTimeout(function () { flip(false); note.textContent = ''; }, 1700);
      }, function () {
        note.textContent = "Couldn't send your message. Try again in a moment.";
      });
    } },
      h('div', { class: 'cb-head' }, h('span', { class: 'cb-title', text: s.contactBlurb }), h('img', { src: 'assets/flower.png', alt: '' })),
      h('div', { class: 'cb-row' }, h('label', { class: 'field' }, T('formName') || 'Name', name), h('label', { class: 'field' }, T('formEmail') || 'Email', email)),
      h('label', { class: 'field cb-msg' }, T('formMessage') || 'Message', msg),
      h('div', { class: 'cb-foot' }, note,
        h('button', { class: 'btn ghost', type: 'button', text: T('formBack') || 'Back', onclick: function () { flip(false); } }),
        h('button', { class: 'btn', type: 'submit', text: T('formSend') || 'Send' })));

    var flipper = h('div', { class: 'flipper' }, front, back);
    var flipped = false, turning = 0, chatting = false, wrap, shuffle = function () {};
    back.inert = true;
    if (s.chatOn === false) wrap = h('div', { class: 'card-wrap' }, h('div', { class: 'floaty' }, flipper));
    else {
      // The chat card takes the calling card's place. "Chat" plays a little scene from a design tool: a cursor
      // leaves the button, goes to the corner, pastes a small dashed box there, then takes hold of its
      // corner and drags it out to full size, and the chat appears inside it.
      var chat = chatCard(s, function () { shuffle(false); });
      var slotCard = h('div', { class: 'deck-slot' }, h('div', { class: 'floaty' }, flipper));
      var slotChat = h('div', { class: 'deck-slot chat-slot under' }, chat.el);
      var props = [], pasteTimer = 0;
      slotChat.inert = true;
      wrap = h('div', { class: 'card-wrap deck' }, slotChat, slotCard);
      var cursorArt = function () {
        var rows = ['#......', '##.....', '###....', '####...', '#####..', '######.', '#######', '####...', '#..##..', '...##..', '....##.'];
        var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', '0 0 7 11'); svg.setAttribute('shape-rendering', 'crispEdges'); svg.setAttribute('aria-hidden', 'true');
        rows.forEach(function (row, y) {
          for (var x = 0; x < row.length; x++) if (row[x] === '#') {
            var r = document.createElementNS(NS, 'rect');
            r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1); r.setAttribute('height', 1);
            svg.appendChild(r);
          }
        });
        return svg;
      };
      var tidy = function () { clearTimeout(pasteTimer); props.forEach(function (p) { p.remove(); }); props = []; slotChat.style.opacity = ''; };
      // Swapping the two cards. A thin pocket (a slot, seen edge-on as a line) opens at the left. The card on
      // show shrinks back and is posted through it, like a coin into a piggy bank. Then the other card is
      // pushed back out of the same slot and pops up to full size. The two cards are exactly the same size.
      shuffle = function (toChat) {
        if (toChat === chatting || props.length) return;
        chatting = toChat; turning = Date.now();
        flipper.style.transition = ''; flipper.style.transform = '';
        var out = toChat ? slotCard : slotChat, inc = toChat ? slotChat : slotCard;
        function swap() {
          out.classList.add('under'); inc.classList.remove('under');
          out.inert = true; inc.inert = false;
          wrap.classList.toggle('show-chat', toChat);
        }
        function done() {
          tidy();
          if (toChat) chat.open(); else turnBtn.focus({ preventScroll: true });
        }
        if (!wrap.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { swap(); done(); return; }
        var W = out.offsetWidth, H = out.offsetHeight, k = 0.58, mid = H / 2;
        var pocket = h('i', { class: 'pocket', 'aria-hidden': 'true', style: 'top:' + (mid - H * k / 2 - 8) + 'px;height:' + (H * k + 16) + 'px' });
        props = [pocket];
        wrap.append(pocket);
        out.inert = true;
        pocket.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 160, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'both' });
        // Like a coin into a piggy bank: the card stays facing you, shrinks back, and is fed sideways through
        // the slot. Whatever has passed the line is gone, so it disappears edge first, bit by bit. The cut
        // is worked out so it always falls exactly on the pocket line while the card moves.
        var soft = 'cubic-bezier(.4, 0, .2, 1)', through = -(W / 2 + W * k / 2) - 4;
        var open = 'inset(-40px -40px -40px ' + (W / 2 - W / (2 * k)).toFixed(1) + 'px)';
        var shut = 'inset(-40px -40px -40px ' + (W / 2 - (W / 2 + through) / k).toFixed(1) + 'px)';
        var small = 'scale(' + k + ')', gone = 'translateX(' + through.toFixed(1) + 'px) scale(' + k + ')';
        var go = out.animate([
          { transform: 'none', clipPath: open, offset: 0, easing: soft },
          { transform: small, clipPath: open, offset: 0.32, easing: 'cubic-bezier(.45, 0, .75, .5)' },
          { transform: gone, clipPath: shut, offset: 1 }
        ], { duration: 620, delay: 90, fill: 'both' });
        go.onfinish = function () {
          swap();
          go.cancel();
          var come = inc.animate([
            { transform: gone, clipPath: shut, offset: 0, easing: 'cubic-bezier(.25, .5, .3, 1)' },
            { transform: small, clipPath: open, offset: 0.62, easing: 'cubic-bezier(.2, 1.4, .35, 1)' },
            { transform: 'none', clipPath: open, offset: 1 }
          ], { duration: 620, fill: 'both' });
          pocket.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], { duration: 180, delay: 400, easing: 'ease-in', fill: 'both' });
          come.onfinish = function () { come.cancel(); done(); };
        };        pasteTimer = setTimeout(function () { if (props.length) { swap(); done(); } }, 4000); // a safety net if the browser drops an animation
      };
    }
    function flip(to) {
      flipped = to;
      turning = Date.now();
      flipper.style.transition = '';
      flipper.style.transform = '';
      flipper.classList.toggle('flipped', flipped);
      wrap.classList.toggle('is-flipped', flipped);
      front.inert = flipped;
      back.inert = !flipped;
      setTimeout(function () { (flipped ? name : turnBtn).focus({ preventScroll: true }); }, 450);
    }
    // The front leans toward the pointer, like turning a real card in your hand. The back stays still for typing.
    if (window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
      wrap.addEventListener('mousemove', function (e) {
        if (flipped || chatting || Date.now() - turning < 900) return;
        var r = wrap.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        flipper.style.transition = 'transform .12s linear';
        flipper.style.transform = 'rotateY(' + (x * 12).toFixed(2) + 'deg) rotateX(' + (-y * 12).toFixed(2) + 'deg)';
      });
      wrap.addEventListener('mouseleave', function () {
        if (flipped) return;
        flipper.style.transition = '';
        flipper.style.transform = '';
      });
    }
    return wrap;
  }

  function contactPart() {
    var s = C.site;
    return h('section', { class: 'contact-sec', id: 'contact' }, h('h2', { class: 'chead', text: s.contactHeading }),
      h('div', { class: 'contact-page' }, callingCard(s)));
  }
  // Elements ease into place as they scroll into view.
  function animate() {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        io.unobserve(el);
        el.classList.add('in');
        setTimeout(function () { el.classList.remove('reveal', 'in'); el.style.transitionDelay = ''; }, 1600);
      });
    }, { rootMargin: '0px 0px -6% 0px' });
    var counts = new Map();
    var pick = '.hero-foot, .about > *, .tools-flow, .ptitle, .section > h2, .gd > *, .section > div:not(.gd):not(.folders), .folders > *, .chead, .card-wrap, .contact-page > .blurb, .contact-page > .win, .footer .row';
    Array.prototype.forEach.call(document.querySelectorAll(pick), function (el) {
      var n = counts.get(el.parentNode) || 0;
      counts.set(el.parentNode, n + 1);
      el.classList.add('reveal');
      el.style.transitionDelay = Math.min(n * 70, 490) + 'ms';
      io.observe(el);
    });
  }

  if (page === 'home' && !sessionStorage.getItem('introSeen')) showSpinner();
  Store.load().then(function (content) {
    C = content;
    ({ home: home, about: about, privacy: privacy })[page]();
    cookieNote();
    animate();
    endSpinner(0); // (pages other than the home page never keep it)
  });
})();
