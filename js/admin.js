(function () {
  var h = UI.h, img = UI.img, folder = UI.folder;
  var CATS = Store.CATEGORIES, SHADES = Store.SHADES;
  var app = document.getElementById('app');
  var C, view = 'projects', cat = 'graphic';
  function categoriesOf(p) { return Array.isArray(p.categories) ? p.categories : (p.category ? [p.category] : []); }
  function locationOf(p) { return p.location || p.category || CATS[0]; }
  var status = h('p', { class: 'toast', role: 'status' });

  function say(text, bad) {
    status.textContent = text;
    status.className = 'toast show' + (bad ? ' err' : '');
    clearTimeout(say.t);
    say.t = setTimeout(function () { status.className = 'toast'; }, 2600);
  }
  function persist(text) {
    return Store.save(C).then(function () { say(text || 'Saved'); }, function (e) {
      if (e && e.status === 401) { say('Your session ended. Sign in again.', true); start(); }
      else say("Couldn't save. Check your connection and try again.", true);
      throw e;
    });
  }
  function bar(title, onClose) {
    return h('div', { class: 'win-bar' }, title,
      onClose ? h('button', { class: 'ctl', type: 'button', 'aria-label': 'Close', text: '✕', onclick: onClose })
        : UI.controls());
  }
  function field(label, control) { return h('label', { class: 'field' }, label, control); }

  /* ---------- sign in ---------- */
  function auth(hasPassword) {
    var note = h('p', { class: 'note err', role: 'alert' });
    var pass = h('input', { type: 'password', autocomplete: hasPassword ? 'current-password' : 'new-password' });
    var again = h('input', { type: 'password', autocomplete: 'new-password' });
    var form = h('form', { class: 'win auth', novalidate: true, onsubmit: function (e) {
      e.preventDefault();
      note.textContent = '';
      if (hasPassword) {
        Store.signIn(pass.value).then(function (ok) {
          if (ok) boot(); else { note.textContent = "That password doesn't match. Try again."; pass.select(); }
        }).catch(function () { note.textContent = "Couldn't reach the server. Try again in a moment."; });
        return;
      }
      if (pass.value.length < 8) { note.textContent = 'Use at least 8 characters.'; pass.focus(); return; }
      if (pass.value !== again.value) { note.textContent = "The two passwords don't match."; again.focus(); return; }
      Store.setPassword(pass.value).then(function () { return Store.signIn(pass.value); }).then(boot);
    } },
      bar('Admin'),
      h('div', { class: 'form' },
        h('img', { class: 'flower', src: 'assets/flower.png', alt: '' }),
        h('h1', { text: hasPassword ? 'Sign in' : 'Create your admin password' }),
        hasPassword ? null : h('p', { class: 'note', text: 'First time here. Choose the password you will use to sign in.' }),
        field('Password', pass),
        hasPassword ? null : field('Repeat password', again),
        note,
        h('button', { class: 'btn', type: 'submit', text: hasPassword ? 'Sign in' : 'Create password' }),
        h('a', { class: 'back', href: 'index.html', text: 'Back to site' })));
    app.replaceChildren(form);
    pass.focus();
  }

  /* ---------- shell ---------- */
  var VIEWS = [['projects', 'Projects'], ['texts', 'Site texts'], ['skills', 'Skills'], ['look', 'Look & sound'], ['contact', 'Contact info'], ['messages', 'Messages'], ['chats', 'Chats'], ['backup', 'Backup']];
  var chatTimers = [];
  function render() {
    chatTimers.forEach(clearInterval); chatTimers = []; // leaving Chats stops it asking for new messages
    var body = ({ projects: projectsView, texts: textsView, skills: skillsView, look: lookView, contact: contactView, messages: messagesView, chats: chatsView, backup: backupView })[view]();
    app.replaceChildren(
      h('header', { class: 'top' },
        h('a', { class: 'brand', href: 'index.html' }, h('img', { src: 'assets/flower.png', alt: '' }), 'Admin'),
        h('div', null,
          h('a', { href: 'index.html', target: '_blank', rel: 'noopener', text: 'View site' }),
          h('button', { type: 'button', text: 'Sign out', onclick: function () { Store.signOut(); start(); } }))),
      h('div', { class: 'shell' },
        h('nav', { class: 'side', 'aria-label': 'Admin sections' }, VIEWS.map(function (v) {
          return h('button', { type: 'button', 'aria-current': view === v[0] ? 'page' : null, text: v[1], onclick: function () { view = v[0]; render(); } });
        })),
        h('section', { class: 'main' }, body)),
      status);
  }

  /* ---------- projects ---------- */
  function inCat() { return C.projects.filter(function (p) { return locationOf(p) === cat; }); }
  function move(p, dir) {
    var list = inCat(), i = list.indexOf(p), other = list[i + dir];
    if (!other) return;
    var a = C.projects.indexOf(p), b = C.projects.indexOf(other);
    C.projects[a] = other; C.projects[b] = p;
    persist('Order saved').then(render);
  }
  // Each project is shown as what it is on the site, in the colour it has there: an SD card for graphic
  // work, a disc in its case for video, a record in its sleeve for UI & UX, a folder for developer work.
  var SD_GREYS = ['#1c1c1c', '#474747', '#6f6f6f', '#8a8a8a', '#b0b0b0', '#d4d4d4'];
  function tintOf(p, i) { return p.color || (p.category === 'graphic' ? SD_GREYS[i % SD_GREYS.length] : SHADES[i % SHADES.length]); }
  function solidTint(col) { var m = /^linear-gradient\(\s*-?[0-9.]+deg\s*,\s*(#[0-9a-f]{6})\s*,\s*#[0-9a-f]{6}\s*\)$/i.exec(col || ''); return m ? m[1] : col; }
  function icon(p, i) {
    var col = tintOf(p, i), cover = p.images[0] ? img(p.images[0], '', '') : null, draft = p.published ? '' : ' draft';
    if (p.category === 'graphic') return h('span', { class: 'fwrap ic ic-sd' + draft }, h('span', { class: 'sdc', style: 'background:' + col }, h('i', { class: 'lab' }, cover)));
    if (p.category === 'video') return h('span', { class: 'fwrap ic ic-cd' + draft }, h('span', { class: 'case' }, h('i', { class: 'disc', style: 'background:' + col }, h('b'))));
    if (p.category === 'uiux') return h('span', { class: 'fwrap ic ic-rec' + draft }, h('i', { class: 'plate' }), h('span', { class: 'sleeve', style: 'background:' + col }, cover));
    return h('span', { class: 'fwrap' }, folder(solidTint(col), p.published ? {} : { dashed: true }), cover ? img(p.images[0], 'cover', '') : null);
  }
  function projectsView() {
    var list = inCat(), dragged = null;
    var tabs = h('div', { class: 'tabs', role: 'tablist' }, CATS.map(function (c, i) {
      return h('button', { type: 'button', role: 'tab', 'aria-selected': String(c === cat), onclick: function () { cat = c; render(); } },
        C.site.roles[i], h('span', { class: 'bar', style: 'background:' + SHADES[i % SHADES.length] }));
    }));
    var grid = h('div', { class: 'grid' });
    list.forEach(function (p, i) {
      var card = h('div', { class: 'card' + (p.published ? '' : ' draft'), draggable: 'true' },
        h('button', { type: 'button', class: 'open', 'aria-label': 'Edit ' + (p.title || 'project'), onclick: function () { editor(p); } },
          icon(p, i),
          h('span', { class: 'name', text: (p.title || 'Untitled') + (p.published ? '' : ' (draft)') })),
        h('div', { class: 'order' },
          h('button', { type: 'button', 'aria-label': 'Move earlier', disabled: i === 0, text: '◀', onclick: function () { move(p, -1); } }),
          h('button', { type: 'button', 'aria-label': 'Move later', disabled: i === list.length - 1, text: '▶', onclick: function () { move(p, 1); } })));
      card.addEventListener('dragstart', function () { dragged = p; });
      card.addEventListener('dragover', function (e) { e.preventDefault(); });
      card.addEventListener('drop', function (e) {
        e.preventDefault();
        if (!dragged || dragged === p) return;
        C.projects.splice(C.projects.indexOf(dragged), 1);
        C.projects.splice(C.projects.indexOf(p), 0, dragged);
        persist('Order saved').then(render);
      });
      grid.append(card);
    });
    grid.append(h('div', { class: 'card' },
      h('button', { type: 'button', class: 'open', onclick: function () { editor(null); } },
        h('span', { class: 'fwrap' }, folder('', { dashed: true, plus: true })),
        h('span', { class: 'name', text: 'New project' }))));
    return h('div', null, h('h1', { text: 'Projects' }), tabs, grid,
      h('p', { class: 'note', text: 'Click a folder to edit it. Drag folders, or use the arrows, to change their order on the site.' }));
  }

  function editor(original) {
    var isNew = !original;
    var p = original ? JSON.parse(JSON.stringify(original)) : { id: Store.uid(), category: cat, categories: [cat], location: cat, title: '', description: '', images: [], link: '', published: true };
    var added = [], opener = document.activeElement;
    var note = h('p', { class: 'note err', role: 'alert' });
    var thumbs = h('div', { class: 'thumbs' });
    var title = h('input', { type: 'text', value: p.title, placeholder: 'Brand identity for a local cafe' });
    var role = h('input', { type: 'text', value: p.role || '', placeholder: 'Front-end developer' });
    var oldGradient = /^linear-gradient\(\s*(-?[0-9.]+)deg\s*,\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)$/i.exec(p.color || '');
    var color = h('input', { type: 'color', value: oldGradient ? oldGradient[2] : (p.color && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : Store.shade(p.category)), 'aria-label': 'Project colour' });
    var colorEnd = h('input', { type: 'color', value: oldGradient ? oldGradient[3] : '#8a8a8a', 'aria-label': 'Gradient end colour' });
    var colorKind = h('select', null, h('option', { value: 'solid', text: 'Solid colour' }), h('option', { value: 'gradient', text: 'Gradient' }));
    colorKind.value = oldGradient ? 'gradient' : 'solid';
    var custom = h('input', { type: 'checkbox' });
    custom.checked = !!p.color;
    var gradientControls = h('div', { class: 'color-row project-gradient' }, h('label', { class: 'field' }, 'Second color', colorEnd));
    function syncColorKind() { color.hidden = false; gradientControls.hidden = colorKind.value !== 'gradient'; }
    colorKind.addEventListener('change', function () { custom.checked = true; syncColorKind(); });
    [color, colorEnd].forEach(function (input) { input.addEventListener('input', function () { custom.checked = true; }); });
    syncColorKind();
    var location = h('select', null, CATS.map(function (c, i) { return h('option', { value: c, selected: c === locationOf(p), text: C.site.roles[i] }); }));
    var category = h('select', { multiple: true, size: CATS.length }, CATS.map(function (c, i) { return h('option', { value: c, selected: categoriesOf(p).indexOf(c) >= 0, text: C.site.roles[i] }); }));
    var desc = h('textarea', { placeholder: 'What the project was and what you did' });
    desc.value = p.description;
    var linkLabel = h('span');
    var link = h('input', { type: 'text', inputmode: 'url', value: p.link, placeholder: 'https://' });
    var published = h('input', { type: 'checkbox' });
    published.checked = p.published;
    var colorLabel = h('span'), colorHint = h('span');
    function label() {
      linkLabel.textContent = category.value === 'video' ? 'Video link (YouTube, Vimeo or .mp4)' : 'Project link (optional)';
      var sd = category.value === 'graphic';
      colorLabel.textContent = ({ graphic: 'SD card colour', video: 'Disc colour', uiux: 'Record colour' })[category.value] || 'Folder colour';
      colorHint.textContent = 'Use this colour on the site (untick for the automatic grey)';
      if (!custom.checked) color.value = sd && /^#[0-9a-f]{6}$/i.test(C.site.sdColor || '') ? C.site.sdColor : Store.shade(category.value);
    }
    category.addEventListener('change', label); label();

    function drawThumbs() {
      thumbs.replaceChildren();
      p.images.forEach(function (ref, i) {
        thumbs.append(h('div', { class: 'thumb' + (i === 0 ? ' first' : '') }, img(ref, '', ''),
          h('button', { type: 'button', class: 'rm', 'aria-label': 'Remove image', text: '✕', onclick: function () { p.images.splice(i, 1); drawThumbs(); } }),
          h('button', { type: 'button', class: 'ed', text: 'Crop', 'aria-label': 'Crop or rotate image', onclick: function () {
            editImage(ref).then(function (fresh) {
              if (!fresh) return;
              if (added.indexOf(ref) >= 0) Store.deleteImage(ref); // an upload from this sitting that is being replaced
              added.push(fresh); p.images[i] = fresh; drawThumbs();
            });
          } }),
          i > 0 ? h('button', { type: 'button', class: 'mv', 'aria-label': 'Move image earlier', text: '◀', onclick: function () { p.images.splice(i - 1, 0, p.images.splice(i, 1)[0]); drawThumbs(); } }) : h('span', { class: 'tagc', text: 'cover' })));
      });
    }
    function addFiles(files) {
      var imgs = Array.prototype.filter.call(files, function (f) { return /^image\//.test(f.type); });
      if (!imgs.length) return;
      note.textContent = '';
      Promise.all(imgs.map(function (f) { return Store.putImage(f); })).then(function (refs) {
        refs.forEach(function (r) { p.images.push(r); added.push(r); });
        drawThumbs();
      }).catch(function () { note.textContent = "Couldn't save that image. Try a smaller file."; });
    }
    var file = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'sr-only', onchange: function () { addFiles(file.files); file.value = ''; } });
    var drop = h('label', { class: 'drop' }, file, h('span', { class: 'big', text: '+' }), 'Drop images here or click to upload');
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); addFiles(e.dataTransfer.files); });

    function close() {
      document.removeEventListener('keydown', key);
      overlay.remove();
      if (opener && opener.focus) opener.focus();
    }
    function cancel() {
      added.forEach(function (r) { Store.deleteImage(r); });
      close();
    }
    function key(e) { if (e.key === 'Escape' && !document.querySelector('.crop-over')) cancel(); }
    var del = h('button', { class: 'btn ghost', type: 'button', text: 'Delete project', onclick: function () {
      if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Confirm delete'; return; }
      original.images.concat(added).forEach(function (r) { Store.deleteImage(r); });
      C.projects.splice(C.projects.indexOf(original), 1);
      close();
      persist('Project deleted').then(render);
    } });
    var form = h('form', { class: 'win edit', novalidate: true, onsubmit: function (e) {
      e.preventDefault();
      if (!title.value.trim()) { note.textContent = 'Give the project a title.'; title.focus(); return; }
      if (link.value.trim() && !/^(https?:\/\/|assets\/)/i.test(link.value.trim())) { note.textContent = 'Links need to start with https://'; link.focus(); return; } // (a file that ships with the site, under assets/, is fine too)
      var selectedCategories = Array.prototype.map.call(category.selectedOptions, function (o) { return o.value; });
      if (!selectedCategories.length) { note.textContent = 'Choose at least one category.'; category.focus(); return; }
      p.title = title.value.trim(); p.role = role.value.trim();
      p.color = custom.checked ? (colorKind.value === 'gradient' ? 'linear-gradient(135deg, ' + color.value + ', ' + colorEnd.value + ')' : color.value) : '';
      p.location = location.value; p.categories = selectedCategories; p.category = selectedCategories.indexOf(p.category) >= 0 ? p.category : selectedCategories[0]; p.description = desc.value.trim();
      p.link = link.value.trim(); p.published = published.checked;
      if (isNew) C.projects.push(p);
      else {
        original.images.forEach(function (r) { if (p.images.indexOf(r) < 0) Store.deleteImage(r); });
        C.projects[C.projects.indexOf(original)] = p;
      }
      cat = p.category;
      close();
      persist('Project saved').then(render);
    } },
      bar(isNew ? 'New project' : 'Edit project', cancel),
      h('div', { class: 'cols' },
        h('div', null, drop, thumbs, h('p', { class: 'note', text: 'The first image is the cover. Use Crop on any image to trim it to a shape or turn it.' })),
        h('div', { class: 'form' },
          field('Title', title), field('Your role on it', role), field('Location (one section)', location), field('Categories (select all that apply)', category), field('Description', desc),
          h('div', { class: 'field' }, colorLabel, h('div', { class: 'color-row' }, color, colorKind, h('label', { class: 'check' }, custom, colorHint)), gradientControls),
          h('label', { class: 'field' }, linkLabel, link),
          h('label', { class: 'check' }, published, 'Published (visible on the site)'),
          note,
          h('div', { class: 'actions' }, isNew ? h('span') : del, h('button', { class: 'btn', type: 'submit', text: 'Save' })))));
    var overlay = h('div', { class: 'overlay-admin', role: 'dialog', 'aria-modal': 'true', 'aria-label': isNew ? 'New project' : 'Edit project' }, form);
    document.addEventListener('keydown', key);
    drawThumbs();
    document.body.appendChild(overlay);
    title.focus();
  }

  /* ---------- crop and rotate ---------- */
  // Opens a picture for cropping and turning. Resolves with the new picture (a file ready to save), or null
  // if it was cancelled. The crop box can be dragged and resized freely, or held to a shape (square, 4:3,
  // 16:9 and so on); the picture can be turned a quarter at a time.
  var SHAPES = [['Free', 0], ['Original', -1], ['1:1', 1], ['4:3', 4 / 3], ['3:4', 3 / 4], ['16:9', 16 / 9], ['9:16', 9 / 16], ['3:2', 3 / 2], ['2:3', 2 / 3]];
  function imageEditor(ref) {
    return Store.url(ref).then(function (u) {
      // the picture is fetched as a file first, so it can be redrawn and saved wherever it is stored
      return fetch(u).then(function (r) { if (!r.ok) throw new Error('load'); return r.blob(); });
    }).then(function (file) {
      return new Promise(function (resolve, reject) {
        var pic = new Image(), src = URL.createObjectURL(file);
        pic.onload = function () { resolve({ pic: pic, type: file.type, src: src }); };
        pic.onerror = function () { reject(new Error('load')); };
        pic.src = src;
      });
    }).then(function (got) {
      return new Promise(function (resolve) {
        var pic = got.pic, turn = 0, ratio = 0, DW = 0, DH = 0, box = { x: 0, y: 0, w: 0, h: 0 }, MIN = 28, opener = document.activeElement;
        var view = h('canvas'), frame = h('div', { class: 'crop-box' }), stage = h('div', { class: 'crop-stage' }, view, frame);
        var size = h('span', { class: 'note crop-size' });
        ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach(function (d) { frame.append(h('i', { class: 'crop-h ' + d, 'data-dir': d })); });
        function turned() { return turn % 2 ? { w: pic.naturalHeight, h: pic.naturalWidth } : { w: pic.naturalWidth, h: pic.naturalHeight }; }
        function drawTurned(ctx, w, hh) { // the whole picture, turned, filling w × hh
          ctx.save();
          ctx.translate(w / 2, hh / 2); ctx.rotate(turn * Math.PI / 2);
          var a = turn % 2 ? hh : w, b = turn % 2 ? w : hh;
          ctx.drawImage(pic, -a / 2, -b / 2, a, b);
          ctx.restore();
        }
        function place() {
          frame.style.left = box.x + 'px'; frame.style.top = box.y + 'px'; frame.style.width = box.w + 'px'; frame.style.height = box.h + 'px';
          var t = turned(), k = t.w / DW;
          size.textContent = Math.round(box.w * k) + ' × ' + Math.round(box.h * k) + ' px';
        }
        function fill(r) { // the biggest box of that shape, in the middle
          if (!r) { box = { x: 0, y: 0, w: DW, h: DH }; }
          else { var w = Math.min(DW, DH * r), hh = w / r; box = { x: (DW - w) / 2, y: (DH - hh) / 2, w: w, h: hh }; }
          place();
        }
        function layout() {
          var t = turned(), room = form.querySelector('.crop-room'), maxW = Math.max(160, room.clientWidth), maxH = Math.max(160, Math.min(window.innerHeight * 0.52, 560));
          var k = Math.min(maxW / t.w, maxH / t.h, 1), old = DW ? { x: box.x / DW, y: box.y / DH, w: box.w / DW, h: box.h / DH } : null;
          DW = Math.round(t.w * k); DH = Math.round(t.h * k);
          var dpr = Math.min(2, window.devicePixelRatio || 1);
          view.width = Math.round(DW * dpr); view.height = Math.round(DH * dpr);
          view.style.width = stage.style.width = DW + 'px'; view.style.height = stage.style.height = DH + 'px';
          drawTurned(view.getContext('2d'), view.width, view.height);
          if (old) { box = { x: old.x * DW, y: old.y * DH, w: old.w * DW, h: old.h * DH }; place(); }
        }
        function shape(r) { ratio = r === -1 ? turned().w / turned().h : r; fill(ratio); zoomIn.value = '100'; zoomOut.textContent = '100%'; }
        // Zoom: once the shape is chosen, zooming closes the crop in on the picture while keeping that shape,
        // about the middle of where the box is now. Drag the box to choose which part is kept.
        function zoomTo(pct) {
          var z = Math.max(1, Math.min(5, pct / 100)), a = ratio || (box.w / box.h) || 1;
          var w0 = Math.min(DW, DH * a), h0 = w0 / a, w = Math.max(MIN, w0 / z), hh = w / a;
          var cx = box.x + box.w / 2, cy = box.y + box.h / 2;
          box = { x: Math.max(0, Math.min(DW - w, cx - w / 2)), y: Math.max(0, Math.min(DH - hh, cy - hh / 2)), w: w, h: hh };
          zoomIn.value = String(Math.round(z * 100)); zoomOut.textContent = Math.round(z * 100) + '%';
          place();
        }
        var zoomOut = h('output', { text: '100%' });
        var zoomIn = h('input', { type: 'range', min: '100', max: '500', step: '5', value: '100', 'aria-label': 'Zoom', oninput: function () { zoomTo(+zoomIn.value); } });
        stage.addEventListener('wheel', function (e) { e.preventDefault(); zoomTo(+zoomIn.value + (e.deltaY < 0 ? 15 : -15)); }, { passive: false });
        function rotate(by) {
          turn = (turn + by + 4) % 4;
          DW = 0; layout();
          if (chosen === -1) ratio = turned().w / turned().h; // "Original" follows the picture; a chosen shape such as 16:9 stays as it is
          fill(ratio); zoomIn.value = '100'; zoomOut.textContent = '100%';
        }
        // dragging: the middle moves the box, a handle resizes it from the opposite side
        var drag = null;
        frame.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          var r = stage.getBoundingClientRect();
          drag = { dir: e.target.getAttribute('data-dir') || 'move', px: e.clientX - r.left, py: e.clientY - r.top, box: { x: box.x, y: box.y, w: box.w, h: box.h } };
          frame.setPointerCapture(e.pointerId);
        });
        frame.addEventListener('pointermove', function (e) {
          if (!drag) return;
          var r = stage.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, o = drag.box, d = drag.dir;
          if (d === 'move') {
            box.x = Math.max(0, Math.min(DW - o.w, o.x + px - drag.px)); box.y = Math.max(0, Math.min(DH - o.h, o.y + py - drag.py));
            return place();
          }
          var L = o.x, T = o.y, R = o.x + o.w, B = o.y + o.h;
          if (d.indexOf('w') >= 0) L = Math.max(0, Math.min(R - MIN, px));
          if (d.indexOf('e') >= 0) R = Math.min(DW, Math.max(L + MIN, px));
          if (d.indexOf('n') >= 0) T = Math.max(0, Math.min(B - MIN, py));
          if (d.indexOf('s') >= 0) B = Math.min(DH, Math.max(T + MIN, py));
          if (ratio) {
            var w = R - L, hh = B - T, cx = o.x + o.w / 2, cy = o.y + o.h / 2;
            if (d === 'n' || d === 's') { // a top or bottom handle: the width follows, staying centred
              w = Math.min(hh * ratio, 2 * Math.min(cx, DW - cx)); hh = w / ratio;
              L = cx - w / 2; R = cx + w / 2; if (d === 'n') T = B - hh; else B = T + hh;
            } else if (d === 'e' || d === 'w') {
              hh = Math.min(w / ratio, 2 * Math.min(cy, DH - cy)); w = hh * ratio;
              T = cy - hh / 2; B = cy + hh / 2; if (d === 'w') L = R - w; else R = L + w;
            } else { // a corner: held to the shape, pinned at the opposite corner
              hh = w / ratio;
              var room = d.indexOf('n') >= 0 ? o.y + o.h : DH - o.y;
              if (hh > room) { hh = room; w = hh * ratio; }
              if (d.indexOf('w') >= 0) L = R - w; else R = L + w;
              if (d.indexOf('n') >= 0) T = B - hh; else B = T + hh;
            }
          }
          box = { x: L, y: T, w: R - L, h: B - T };
          place();
        });
        var stop = function () { drag = null; };
        frame.addEventListener('pointerup', stop); frame.addEventListener('pointercancel', stop);

        var chosen = 0, chips = h('div', { class: 'crop-shapes', role: 'group', 'aria-label': 'Crop shape' }, SHAPES.map(function (sh) {
          return h('button', { type: 'button', text: sh[0], 'aria-pressed': String(sh[1] === 0), onclick: function () { chosen = sh[1]; shape(sh[1]); mark(); } });
        }));
        function mark() { Array.prototype.forEach.call(chips.children, function (b, i) { b.setAttribute('aria-pressed', String(SHAPES[i][1] === chosen)); }); }
        function done(result) {
          document.removeEventListener('keydown', key, true); window.removeEventListener('resize', layout);
          URL.revokeObjectURL(got.src);
          overlay.remove();
          if (opener && opener.focus) opener.focus();
          resolve(result);
        }
        function key(e) { if (e.key === 'Escape') { e.stopPropagation(); done(null); } }
        var form = h('form', { class: 'win crop', novalidate: true, onsubmit: function (e) {
          e.preventDefault();
          var t = turned(), k = t.w / DW, cw = Math.max(1, Math.round(box.w * k)), ch = Math.max(1, Math.round(box.h * k));
          var fit = Math.min(1, 2400 / Math.max(cw, ch)); // nothing bigger than 2400 px a side is kept
          var out = document.createElement('canvas'), ctx = out.getContext('2d');
          out.width = Math.round(cw * fit); out.height = Math.round(ch * fit);
          var png = got.type === 'image/png';
          if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, out.width, out.height); }
          ctx.scale(fit, fit); ctx.translate(-box.x * k, -box.y * k);
          drawTurned(ctx, t.w, t.h);
          out.toBlob(function (b) { done(b); }, png ? 'image/png' : 'image/jpeg', 0.92);
        } },
          bar('Crop and rotate', function () { done(null); }),
          h('div', { class: 'crop-body' },
            h('div', { class: 'crop-room' }, stage),
            chips,
            h('label', { class: 'crop-zoom' }, 'Zoom', zoomIn, zoomOut),
            h('div', { class: 'actions' },
              h('div', { class: 'crop-turn' },
                h('button', { type: 'button', class: 'btn ghost', text: '⟲ Rotate left', onclick: function () { rotate(-1); } }),
                h('button', { type: 'button', class: 'btn ghost', text: 'Rotate right ⟳', onclick: function () { rotate(1); } }),
                size),
              h('div', { class: 'crop-turn' },
                h('button', { type: 'button', class: 'btn ghost', text: 'Cancel', onclick: function () { done(null); } }),
                h('button', { type: 'submit', class: 'btn', text: 'Apply' })))));
        var overlay = h('div', { class: 'overlay-admin crop-over', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Crop and rotate' }, form);
        document.addEventListener('keydown', key, true);
        window.addEventListener('resize', layout);
        document.body.appendChild(overlay);
        layout(); fill(0);
      });
    });
  }
  // Runs the editor on a saved picture and saves the result, giving back the new picture's reference.
  function editImage(ref) {
    return imageEditor(ref).then(function (blob) {
      if (!blob) return null;
      return Store.putImage(blob);
    }, function () { say("Couldn't open that picture for editing. Upload it again and try once more.", true); return null; });
  }

  /* ---------- text forms ---------- */
  function textForm(heading, fields, extra) {
    var inputs = {};
    var form = h('form', { class: 'form wide', onsubmit: function (e) {
      e.preventDefault();
      fields.forEach(function (f) {
        if (f[0] === '#') return; // a heading, not a field
        var v = inputs[f[0]].value.trim();
        if (/^role\d$/.test(f[0])) C.site.roles[+f[0].slice(4)] = v; else C.site[f[0]] = v;
      });
      persist();
    } }, fields.map(function (f) {
      if (f[0] === '#') return h('div', { class: 'tgroup' }, h('h2', { text: f[1] }), f[2] ? h('p', { class: 'note', text: f[2] }) : null);
      var val = /^role\d$/.test(f[0]) ? C.site.roles[+f[0].slice(4)] : C.site[f[0]];
      var el = f[2] === 'long' ? h('textarea') : h('input', { type: f[2] || 'text' });
      el.value = val || '';
      inputs[f[0]] = el;
      return field(f[1], el);
    }), extra || null, h('div', { class: 'actions' }, h('span'), h('button', { class: 'btn', type: 'submit', text: 'Save' })));
    return h('div', null, h('h1', { text: heading }), form);
  }

  function textsView() {
    var box = h('div', { class: 'portrait-edit' });
    function draw() {
      var file = h('input', { type: 'file', accept: 'image/*', class: 'sr-only', onchange: function () {
        if (!file.files[0]) return;
        Store.putImage(file.files[0]).then(function (ref) {
          Store.deleteImage(C.site.portrait);
          C.site.portrait = ref;
          return persist('Portrait saved');
        }).then(draw);
      } });
      box.replaceChildren(
        h('div', { class: 'pic' }, C.site.portrait ? img(C.site.portrait, '', 'Portrait') : null),
        h('div', null,
          h('label', { class: 'btn ghost' }, file, C.site.portrait ? 'Replace portrait' : 'Upload portrait'),
          C.site.portrait ? h('button', { type: 'button', class: 'linkish', text: 'Crop / rotate', onclick: function () {
            var old = C.site.portrait;
            editImage(old).then(function (fresh) {
              if (!fresh) return;
              C.site.portrait = fresh;
              persist('Portrait saved').then(function () { Store.deleteImage(old); draw(); });
            });
          } }) : null,
          C.site.portrait ? h('button', { type: 'button', class: 'linkish', text: 'Remove', onclick: function () {
            Store.deleteImage(C.site.portrait); C.site.portrait = ''; persist('Portrait removed').then(draw);
          } }) : null,
          h('p', { class: 'note', text: 'Shown beside your bio on the cover and About pages.' })));
    }
    draw();
    return textForm('Site texts', [
      ['#', 'Cover and menu'],
      ['navAbout', 'Menu: About'], ['navProjects', 'Menu: Projects'], ['navContact', 'Menu: Contact'],
      ['clockLabel', 'Words before the clock'],
      ['role0', 'Role 1 (black)'], ['role1', 'Role 2 (dark gray)'], ['role2', 'Role 3 (mid gray)'], ['role3', 'Role 4 (light gray)'], ['role4', 'Custom category'],
      ['introWord', 'Intro word (the older intro)'], ['introHellos', 'Its greetings, separated by commas', 'long'],
      ['#', 'About'],
      ['marquee', 'Marquee text'],
      ['greeting', 'Greeting, line 1'], ['name', 'Your name inside that line (clicking it opens the admin; the chat also uses it)'], ['greetingLead', 'Greeting, line 2'], ['greetingRole', 'Greeting, bold role'],
      ['bio', 'Bio', 'long'], ['whatElse', '"What else" link'],
      ['#', 'Projects', 'The section headings are the roles above.'],
      ['projectsTitle', 'Projects cover title'], ['emptySection', 'Shown in a section with no work yet'],
      ['sdCardLabel', 'Graphic: words on each SD card'], ['sdCaseLabel', 'Graphic: label on the card case'],
      ['reelLabel', 'Video: shown while a disc has no picture'], ['cdEmpty', 'Video: a disc with no video'], ['cdIdle', 'Video: nothing in the player'],
      ['recIdle', 'UI & UX: no record on the stand'], ['zoomLabel', 'Zoom button'], ['viewProject', 'Link to a project'],
      ['#', 'Contact card and message form', 'The heading, card name and intro are under Contact info.'],
      ['cardMessageBtn', 'Button that turns the card over'],
      ['formName', 'Form: name label'], ['formNamePh', 'Form: name example'], ['formEmail', 'Form: email label'], ['formEmailPh', 'Form: email example'],
      ['formMessage', 'Form: message label'], ['formMessagePh', 'Form: message example'],
      ['formSend', 'Form: send button'], ['formBack', 'Form: back button'], ['formSent', 'Form: after sending'],
      ['#', 'Chat', 'Write {name} where your name should appear. The opening line is under Look & sound.'],
      ['chatTitle', 'Title'], ['chatPlaceholder', 'Words in the typing box'], ['chatSend', 'Send button'], ['chatBack', 'Back button'],
      ['chatChip1', 'Quick reply: what you do'], ['chatChip2', 'Quick reply: your work'], ['chatChip3', 'Quick reply: availability'], ['chatChip4', 'Quick reply: how to reach you'],
      ['chatTalk', 'Quick reply: talk to you'], ['chatEnd', 'Quick reply: end the chat'], ['chatNever', 'Quick reply: never mind'],
      ['chatConnected', 'Live chat: on connecting', 'long'], ['chatWaiting', 'Live chat: while waiting for you'], ['chatJoined', 'Live chat: when you join'], ['chatOnline', 'Live chat: you are online'],
      ['#', 'Footer and cookie notice'],
      ['copyright', 'Footer copyright'], ['privacyLabel', 'Link to the privacy page'], ['cookieText', 'Cookie notice', 'long'], ['cookieAccept', 'Cookie notice button']
    ], h('div', { class: 'field' }, 'Portrait', box));
  }

  function contactView() {
    return textForm('Contact info', [
      ['contactHeading', 'Contact page heading'], ['cardName', 'Name on the calling card'], ['contactBlurb', 'Contact page intro', 'long'],
      ['email', 'Email shown on the site', 'email'], ['notifyEmail', 'Email that gets a notice when someone writes or starts a chat (blank for none)', 'email'], ['handle', 'Handle'],
      ['linkedin', 'Linkedin link', 'url'], ['facebook', 'Facebook link', 'url'], ['instagram', 'Instagram link', 'url']
    ]);
  }

  /* ---------- skills ---------- */
  // The Skills section under About: a middle card, and the branches that spread out from it. Each branch is a
  // note with a title and a list, one skill to a line. Branches can be added, removed and put in order; on the
  // site they take turns left and right of the middle card in this order.
  function skillsView() {
    var s = C.site;
    var draft = (Array.isArray(s.skills) ? s.skills : []).map(function (b) { return { title: (b && b.title) || '', items: (Array.isArray(b && b.items) ? b.items : []).join('\n') }; });
    var on = h('input', { type: 'checkbox' }); on.checked = s.skillsOn !== false;
    var title = h('input', { type: 'text', placeholder: 'Skills' }); title.value = s.skillsTitle || '';
    var sub = h('input', { type: 'text', placeholder: 'my abilities' }); sub.value = s.skillsSub || '';
    var rows = h('div', { class: 'sk-rows' });
    function draw() {
      rows.replaceChildren.apply(rows, draft.map(function (b, i) {
        var t = h('input', { type: 'text', placeholder: 'Branch title, for example Tools', oninput: function () { b.title = t.value; } }); t.value = b.title;
        var list = h('textarea', { rows: '5', placeholder: 'One skill on each line', oninput: function () { b.items = list.value; } }); list.value = b.items;
        return h('div', { class: 'sk-row' },
          h('div', { class: 'sk-head' }, h('b', { text: 'Branch ' + (i + 1) + (i % 2 ? ' (right)' : ' (left)') }),
            h('span', { class: 'order' },
              h('button', { type: 'button', 'aria-label': 'Move earlier', disabled: i === 0, text: '▲', onclick: function () { draft.splice(i - 1, 0, draft.splice(i, 1)[0]); draw(); } }),
              h('button', { type: 'button', 'aria-label': 'Move later', disabled: i === draft.length - 1, text: '▼', onclick: function () { draft.splice(i + 1, 0, draft.splice(i, 1)[0]); draw(); } }),
              h('button', { type: 'button', class: 'linkish', text: 'Remove', onclick: function () { draft.splice(i, 1); draw(); } }))),
          field('Title', t), field('Skills, one on each line', list));
      }).concat(draft.length ? [] : [h('p', { class: 'note', text: 'No branches yet. Add one below; with none, the section is not shown.' })]));
    }
    draw();
    var form = h('form', { class: 'form wide', onsubmit: function (e) {
      e.preventDefault();
      s.skillsOn = on.checked; s.skillsTitle = title.value.trim(); s.skillsSub = sub.value.trim();
      s.skills = draft.map(function (b) {
        return { title: b.title.trim(), items: b.items.split('\n').map(function (x) { return x.trim(); }).filter(Boolean) };
      }).filter(function (b) { return b.title || b.items.length; });
      persist().then(function () { draft = s.skills.map(function (b) { return { title: b.title, items: b.items.join('\n') }; }); draw(); });
    } },
      h('label', { class: 'check' }, on, 'Show the Skills section under About'),
      field('Word on the middle card', title), field('Line under it', sub),
      h('h2', { text: 'Branches' }),
      h('p', { class: 'note', text: 'Each branch is a note that spreads out from the middle card. They take turns left and right in this order.' }),
      rows,
      h('div', { class: 'actions' },
        h('button', { class: 'btn ghost', type: 'button', text: '+ Add a branch', onclick: function () { draft.push({ title: '', items: '' }); draw(); var all = rows.querySelectorAll('.sk-row input'); if (all.length) all[all.length - 1].focus(); } }),
        h('button', { class: 'btn', type: 'submit', text: 'Save' })));
    return h('div', null, h('h1', { text: 'Skills' }), form);
  }

  /* ---------- look & sound ---------- */
  // What each setting is when nothing has been changed. "Reset" puts these back.
  var LOOK = { tubeName: '', showName: true, showTube: true, pourIn: 1.5, pourOut: 1.5, nameIn: 1.5, nameOut: 0.7, nameEarly: true,
    liquidOn: true, liquidSize: 1, liquidSpeed: 1, liquidTilt: true, liquidStyle: 'ink', introOn: true, introStyle: 'liquid', sdColor: '#c9c9c9', chatOn: true, chatHello: '', navSide: 'bottom', songVolume: 0.8, songBeat: 1 };
  function lookView() {
    var s = C.site, get = {};
    function tick(key, label) {
      var el = h('input', { type: 'checkbox' });
      el.checked = s[key] !== false;
      get[key] = function () { return el.checked; };
      return h('label', { class: 'check' }, el, label);
    }
    function secs(key, label) {
      var el = h('input', { type: 'number', min: '0.2', max: '8', step: '0.1' });
      el.value = s[key];
      get[key] = function () { var v = parseFloat(el.value); return v >= 0.2 && v <= 8 ? Math.round(v * 100) / 100 : LOOK[key]; };
      return h('label', { class: 'field secs' }, label, h('span', { class: 'unit' }, el, 'seconds'));
    }
    function slide(key, label, lo, hi, words) {
      var el = h('input', { type: 'range', min: String(lo * 100), max: String(hi * 100), step: '5' }), out = h('output');
      el.value = Math.round((typeof s[key] === 'number' ? s[key] : LOOK[key]) * 100);
      function show() { out.textContent = el.value + '%' + (words ? ' ' + words(el.value / 100) : ''); }
      el.addEventListener('input', show); show();
      get[key] = function () { return el.value / 100; };
      return h('label', { class: 'field slide' }, label, h('span', { class: 'unit' }, el, out));
    }
    var side = h('select', null,
      h('option', { value: 'bottom', text: 'Along the bottom' }),
      h('option', { value: 'right', text: 'Down the right side (one-handed)' }));
    side.value = s.navSide === 'right' ? 'right' : 'bottom';
    get.navSide = function () { return side.value; };
    var introKind = h('select', null,
      h('option', { value: 'liquid', text: 'A liquid loading circle' }),
      h('option', { value: 'word', text: 'A word to click (the older intro)' }));
    introKind.value = s.introStyle === 'word' ? 'word' : 'liquid';
    get.introStyle = function () { return introKind.value; };
    var sdCol = h('input', { type: 'color', 'aria-label': 'SD card colour' });
    sdCol.value = /^#[0-9a-f]{6}$/i.test(s.sdColor || '') ? s.sdColor : '#c9c9c9';
    var finish = h('select', null,
      h('option', { value: 'ink', text: 'Black ink' }),
      h('option', { value: 'chrome', text: 'Chrome (polished metal)' }));
    finish.value = s.liquidStyle === 'chrome' ? 'chrome' : 'ink';
    get.liquidStyle = function () { return finish.value; };
    var hello = h('input', { type: 'text', placeholder: 'Hi, I am ' + (s.name || s.cardName) + "'s assistant…" });
    hello.value = s.chatHello || '';
    get.chatHello = function () { return hello.value.trim(); };
    var name = h('input', { type: 'text', placeholder: s.cardName });
    name.value = s.tubeName || '';
    get.tubeName = function () { return name.value.trim(); };

    // the song
    var songBox = h('div', { class: 'song-edit' });
    function drawSong() {
      var note = h('p', { class: 'note', role: 'status' });
      var file = h('input', { type: 'file', accept: 'audio/*,video/mp4,.mp3,.m4a,.mp4,.wav,.ogg', class: 'sr-only', onchange: function () {
        var f = file.files[0];
        if (!f) return;
        if (!/^(audio\/|video\/mp4)/.test(f.type) && !/\.(mp3|m4a|mp4|wav|ogg|aac)$/i.test(f.name)) { note.className = 'note err'; note.textContent = 'Use a song file: MP4, M4A, MP3, WAV or OGG.'; return; }
        if (f.size > 60000000) { note.className = 'note err'; note.textContent = 'That file is over 60 MB. Use a shorter clip or a smaller file.'; return; }
        note.className = 'note'; note.textContent = 'Uploading… 0%';
        var old = s.song;
        Store.putSong(f, function (done) { note.textContent = 'Uploading… ' + Math.round(done * 100) + '%'; }).then(function (song) {
          s.song = song;
          return persist('Song saved').then(function () { if (old) Store.deleteSong(old); });
        }).then(drawSong, function () { note.className = 'note err'; note.textContent = "Couldn't upload that song. Check your connection and try again."; });
      } });
      var player = null;
      if (s.song) {
        player = h('audio', { controls: true, preload: 'none' });
        Store.songUrl(s.song).then(function (u) { if (u) player.src = u; });
      }
      songBox.replaceChildren.apply(songBox, [
        s.song ? h('p', { class: 'song-name' }, h('b', { text: s.song.name }), ' ', h('span', { class: 'note', text: '(' + (s.song.size / 1000000).toFixed(1) + ' MB)' })) : h('p', { class: 'note', text: 'No song yet. Without one, the sound button is not shown on the site.' }),
        player,
        h('div', { class: 'actions left' },
          h('label', { class: 'btn ghost' }, file, s.song ? 'Replace song' : 'Upload song'),
          s.song ? h('button', { type: 'button', class: 'linkish', text: 'Remove song', onclick: function () {
            var old = s.song; s.song = null;
            persist('Song removed').then(function () { Store.deleteSong(old); drawSong(); });
          } }) : null),
        note].filter(Boolean));
    }
    drawSong();

    var form = h('form', { class: 'form wide look', onsubmit: function (e) {
      e.preventDefault();
      for (var k in get) s[k] = get[k]();
      persist();
    } },
      h('h2', { text: 'Name at the top left' }),
      field('Name written in liquid (leave blank to use the calling card name)', name),
      tick('showName', 'Write the name in liquid when a visitor scrolls down'),
      tick('showTube', 'Show the glass tube round it'),
      h('h2', { text: 'Timings' }),
      h('div', { class: 'pair' }, secs('pourIn', 'Ink pouring into the name'), secs('pourOut', 'Ink pouring back to the cover')),
      h('div', { class: 'pair' }, secs('nameIn', 'Name forming'), secs('nameOut', 'Name melting away')),
      tick('nameEarly', 'Start spelling the name while the ink is still pouring'),
      h('h2', { text: 'Cover liquid' }),
      tick('liquidOn', 'Show the liquid on the cover'),
      field('Finish (the name at the top left follows it)', finish),
      slide('liquidSize', 'Size', 0.5, 1.5),
      slide('liquidSpeed', 'How lively it is', 0.4, 2, function (v) { return v < 0.8 ? '(calm)' : v > 1.3 ? '(restless)' : ''; }),
      tick('liquidTilt', 'On phones, let it follow the way the phone is tilted'),
      h('h2', { text: 'Menu on phones' }),
      field('Where the menu sits', side),
      h('p', { class: 'note', text: 'Down the right side, the icons stack in a column near the thumb. Computers always keep the menu along the top.' }),
      h('h2', { text: 'Chat' }),
      tick('chatOn', 'Show the chat card in Contact'),
      field('Its opening line (leave blank for the built-in one)', hello),
      h('p', { class: 'note', text: 'The chat answers from your roles, projects, tools, bio and contact details. When a visitor asks for you, their message arrives under Messages.' }),
      h('h2', { text: 'Intro' }),
      tick('introOn', 'Show an intro before the site opens'),
      field('Which intro', introKind),
      h('h2', { text: 'Song' }),
      h('p', { class: 'note', text: 'Upload a song and a sound button appears on the site. Visitors tap it to play or mute, and the cover liquid beats in time with it. Browsers do not allow sound before a tap, so it always starts muted.' }),
      songBox,
      slide('songVolume', 'Volume', 0.1, 1),
      slide('songBeat', 'How hard the liquid beats to it', 0, 2),
      h('div', { class: 'actions' },
        h('button', { class: 'linkish', type: 'button', text: 'Reset look and timings', onclick: function () {
          for (var k in LOOK) s[k] = LOOK[k];
          persist('Reset').then(render);
        } }),
        h('button', { class: 'btn', type: 'submit', text: 'Save' })));
    return h('div', null, h('h1', { text: 'Look & sound' }), form);
  }

  /* ---------- messages ---------- */
  function messagesView() {
    var list = h('div', { class: 'msgs' }, h('p', { class: 'note', text: 'Loading…' }));
    function draw() {
      Store.messages().then(function (msgs) {
        list.replaceChildren();
        if (!msgs.length) { list.append(h('p', { class: 'note', text: 'Messages from your contact form will show up here.' })); return; }
        msgs.forEach(function (m) {
          list.append(h('article', { class: 'msg' },
            h('header', null, h('b', { text: m.name }), ' ', h('a', { href: 'mailto:' + m.email, text: m.email }),
              h('time', { text: new Date(m.date).toLocaleString() })),
            h('p', { text: m.message }),
            h('button', { type: 'button', class: 'linkish', text: 'Delete', onclick: function () {
              Store.deleteMessage(m).then(draw);
            } })));
        });
      });
    }
    draw();
    return h('div', null, h('h1', { text: 'Messages' }), list);
  }

  /* ---------- chats ---------- */
  // Live conversations started from the chat card. The list and the open conversation both ask the server
  // for anything new every few seconds, which is also what tells the visitor that you are online.
  var openChat = '';
  function chatsView() {
    var list = h('div', { class: 'chat-list' }, h('p', { class: 'note', text: 'Loading…' }));
    var pane = h('div', { class: 'chat-pane' });
    var wrap = h('div', { class: 'chats' + (openChat ? ' reading' : '') }, list, pane);
    var known = {}, after = 0, log = null;
    function when(t) { var d = new Date(t), now = new Date(); return d.toDateString() === now.toDateString() ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString(); }
    function drawList(chats) {
      known = {};
      chats.forEach(function (c) { known[c.id] = c; });
      if (!chats.length) { list.replaceChildren(h('p', { class: 'note', text: 'No chats yet. When a visitor asks the chat card to talk to you, the conversation shows up here.' })); return; }
      list.replaceChildren.apply(list, chats.map(function (c) {
        return h('button', { type: 'button', class: 'chat-row' + (c.id === openChat ? ' on' : '') + (c.unread && c.lastWho === 'v' && c.id !== openChat ? ' unread' : ''), onclick: function () { open(c.id); } },
          h('span', { class: 'who' }, h('b', { text: c.name }), c.here ? h('i', { class: 'here', title: 'On the site now' }) : null, h('time', { text: when(c.last) })),
          h('span', { class: 'last', text: (c.lastWho === 'a' ? 'You: ' : '') + c.lastText }));
      }));
    }
    function refreshList() {
      Store.chat.list().then(function (j) { drawList(j.chats); }, function (e) {
        if (e && e.status === 401) { say('Your session ended. Sign in again.', true); start(); }
      });
    }
    function line(m) {
      if (m.w === 's') return h('details', { class: 'chat-ctx' }, h('summary', { text: 'What they asked the bot first' }), h('pre', { text: m.x }));
      return h('div', { class: 'chat-b ' + (m.w === 'a' ? 'you' : 'bot') }, h('span', { text: m.x }), h('time', { text: when(m.t) }));
    }
    function refreshThread() {
      if (!openChat || !log) return;
      var id = openChat;
      Store.chat.thread(id, after).then(function (j) {
        if (id !== openChat) return;
        if (j.gone) { openChat = ''; render(); return; }
        if (j.messages.length) { j.messages.forEach(function (m) { log.append(line(m)); }); log.scrollTop = log.scrollHeight; }
        after = j.next;
        var st = pane.querySelector('.chat-here');
        if (st) { st.textContent = j.online ? 'On the site now' : 'Not on the site right now'; st.classList.toggle('on', !!j.online); }
      }, function () {});
    }
    function open(id) {
      openChat = id; after = 0;
      wrap.classList.add('reading');
      var c = known[id] || { name: 'Visitor', email: '' };
      log = h('div', { class: 'chat-log', role: 'log', 'aria-live': 'polite' });
      var input = h('textarea', { rows: '2', placeholder: 'Write a reply', 'aria-label': 'Your reply' });
      var del = h('button', { type: 'button', class: 'linkish', text: 'Delete chat', onclick: function () {
        if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Confirm delete'; return; }
        Store.chat.remove(id).then(function () { openChat = ''; say('Chat deleted'); render(); });
      } });
      function send() {
        var text = input.value.trim();
        if (!text) return;
        input.value = '';
        Store.chat.reply(id, text).then(refreshThread, function () { input.value = text; say("Couldn't send. Try again.", true); });
      }
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
      pane.replaceChildren(
        h('div', { class: 'chat-head' },
          h('button', { type: 'button', class: 'linkish chat-up', text: '← All chats', onclick: function () { openChat = ''; wrap.classList.remove('reading'); pane.replaceChildren(); log = null; refreshList(); } }),
          h('div', null, h('b', { text: c.name }), ' ', c.email ? h('a', { href: 'mailto:' + c.email, text: c.email }) : null, h('span', { class: 'chat-here', text: '' })),
          del),
        log,
        h('form', { class: 'chat-reply', onsubmit: function (e) { e.preventDefault(); send(); } }, input, h('button', { class: 'btn', type: 'submit', text: 'Send' })),
        h('p', { class: 'note', text: 'Enter sends, Shift+Enter starts a new line. They only see your reply live while the site is open on their side; otherwise use their email.' }));
      refreshThread();
      refreshList();
      input.focus();
    }
    Store.chat.status().then(function (live) {
      if (!live) {
        wrap.replaceChildren(h('p', { class: 'lead', text: 'Live chat is not switched on yet. It needs a small free database (Upstash Redis) connected to this project in Vercel: Storage → Create → Upstash for Redis → connect it to the project, then redeploy. Until then, visitors who ask for you are sent to Messages instead.' }));
        return;
      }
      refreshList();
      if (openChat) open(openChat);
      chatTimers.push(setInterval(refreshList, 5000), setInterval(refreshThread, 3000));
    });
    return h('div', null, h('h1', { text: 'Chats' }), wrap);
  }

  /* ---------- backup ---------- */
  function backupView() {
    var note = h('p', { class: 'note err', role: 'alert' });
    var file = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr-only', onchange: function () {
      if (!file.files[0]) return;
      file.files[0].text().then(function (t) { return Store.importAll(JSON.parse(t)); })
        .then(function () { return Store.load(); })
        .then(function (c) { C = c; say('Backup restored'); })
        .catch(function () { say("That file isn't a portfolio backup.", true); });
    } });
    var p1 = h('input', { type: 'password', autocomplete: 'new-password' });
    var p2 = h('input', { type: 'password', autocomplete: 'new-password' });
    return h('div', null, h('h1', { text: 'Backup' }),
      h('p', { class: 'lead', text: Store.remote()
        ? 'Your projects, images and texts are saved online, so every visitor sees your changes. A backup file keeps a copy of the texts and project list.'
        : 'Right now your projects, images and texts are saved in this browser on this computer. Download a backup before clearing browser data or switching computers.' }),
      h('div', { class: 'actions left' },
        h('button', { class: 'btn', type: 'button', text: 'Download backup', onclick: function () {
          Store.exportAll().then(function (data) {
            var a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })), download: 'portfolio-backup.json' });
            document.body.appendChild(a); a.click(); a.remove();
          });
        } }),
        h('label', { class: 'btn ghost' }, file, 'Restore from backup')),
      Store.remote() ? h('h2', { text: 'Password' }) : h('h2', { text: 'Change password' }),
      Store.remote() ? h('p', { class: 'lead', text: 'The admin password is the ADMIN_PASSWORD setting in your Vercel project. Change it there, then redeploy.' }) :
      h('form', { class: 'form narrow', onsubmit: function (e) {
        e.preventDefault();
        note.textContent = '';
        if (p1.value.length < 8) { note.textContent = 'Use at least 8 characters.'; return; }
        if (p1.value !== p2.value) { note.textContent = "The two passwords don't match."; return; }
        Store.setPassword(p1.value).then(function () { e.target.reset(); say('Password changed'); });
      } }, field('New password', p1), field('Repeat new password', p2), note,
        h('div', { class: 'actions left' }, h('button', { class: 'btn', type: 'submit', text: 'Change password' }))));
  }

  // Until now the site drew its own placeholders (ten records, five discs, a test piece in every section)
  // that the admin could not see. The first time the admin opens after this change, they are written into
  // Projects as real ones, so each can be renamed, filled, reordered or deleted like any other. From then on
  // the site draws nothing of its own: what is in Projects is what shows.
  function seed() {
    if (C.site.seeded) return false;
    var LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.';
    function of(cat) { return C.projects.filter(function (p) { return categoriesOf(p).indexOf(cat) >= 0; }); }
    function shots(a, b) { var out = []; for (var n = a; n <= b; n++) out.push('assets/test/screen-' + ('0' + n).slice(-2) + '.png'); return out; }
    function make(cat, title, extra) {
      var p = { id: Store.uid(), category: cat, title: title, description: '', images: [], link: '', published: true };
      for (var k in extra || {}) p[k] = extra[k];
      return p;
    }
    var n;
    for (n = of('uiux').length; n < 10; n++) C.projects.push(make('uiux', 'Project ' + ('0' + (n + 1)).slice(-2), { role: 'UI & UX Design', description: LOREM }));
    for (n = of('video').length; n < 5; n++) C.projects.push(make('video', 'Video 0' + (n + 1)));
    // the test piece in each section goes first in that section
    [['graphic', { images: shots(1, 1) }], ['video', { link: 'assets/test/clip.webm' }], ['uiux', { images: shots(1, 10), role: 'Test piece' }], ['developer', { images: shots(5, 7), role: 'Test piece' }]].forEach(function (t) {
      if (of(t[0]).some(function (p) { return (p.title || '').toLowerCase() === 'test'; })) return;
      t[1].description = 'A test piece, here to try this section out. Edit it or delete it.';
      var piece = make(t[0], 'test', t[1]), at = -1;
      C.projects.forEach(function (p, i) { if (at < 0 && categoriesOf(p).indexOf(t[0]) >= 0) at = i; });
      if (at < 0) C.projects.push(piece); else C.projects.splice(at, 0, piece);
    });
    C.site.seeded = true;
    return true;
  }
  function boot() {
    Store.load().then(function (c) {
      C = c;
      var added = seed();
      render();
      if (added) persist('The placeholders are now in Projects, ready to edit').catch(function () { C.site.seeded = false; });
    });
  }
  function start() {
    Store.hasPassword().then(function (has) {
      if (has && Store.signedIn()) boot(); else auth(has);
    });
  }
  start();
})();
