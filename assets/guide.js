(() => {
  'use strict';
  const palettes = Object.freeze({
    graphite: ['Graphite', '#1c1d21', '#26272b', '#333439', '#e8e9ed', '#afcafc'],
    oled: ['OLED', '#000000', '#07080a', '#191b1e', '#f1f3f4', '#bed5ff'],
    slate: ['Slate', '#141b26', '#1d2634', '#283446', '#e2eaf7', '#a6c7ff'],
    forest: ['Forest', '#0f1e1c', '#192b27', '#243d36', '#e3f1ed', '#8addbc'],
    sepia: ['Sepia', '#231c18', '#302821', '#41362c', '#f5e7d5', '#fdc38c'],
  });
  const modes = ['light', 'dark', 'system', 'schedule'];
  const clock = (str) => Number(str.slice(0, 2)) * 60 + Number(str.slice(-2));
  function isDark(p, now = new Date(), system = matchMedia('(prefers-color-scheme: dark)').matches) {
    if (p.mode === 'system') return system;
    if (p.mode !== 'schedule') return p.mode === 'dark';
    const start = clock(p.darkFrom),
      end = clock(p.darkUntil);
    const t = now.getHours() * 60 + now.getMinutes();
    return start === end || (start < end ? t >= start && t < end : t >= start || t < end);
  }
  function colors(p) {
    const [, bg, surface, bar, text, accent] = palettes[p.palette];
    function tone(hex) {
      const channels = hex
        .slice(1)
        .match(/../g)
        .map((h) => parseInt(h, 16));
      return (
        'rgb(' +
        channels
          .map((v) =>
            Math.min(255, Math.max(0, Math.round((((v * p.brightness) / 100 - 70) * p.contrast) / 100 + 70))),
          )
          .join(',') +
        ')'
      );
    }
    return { bg: tone(bg), surface: tone(surface), bar: tone(bar), text, accent };
  }
  const equal = (a, b, epsilon = 0.1) => Math.abs(a - b) < epsilon;
  function preset(r) {
    const [tl, tr, br, bl] = r;
    if (r.every((v) => v < 0.05)) return 'rect';
    if (r.every((n) => equal(n, tl))) return 'all';
    if (tl === 0 && br === 0 && bl === 0) return 'one';
    if (equal(tl, tr) && equal(br, bl)) return 'rows';
    if (equal(tl, br) && equal(tr, bl)) return 'diagonal';
    return null;
  }
  const $ = (id) => document.getElementById(id);
  const all = (s, scope = document) => [...scope.querySelectorAll(s)];
  const setPressed = (b, value) => b.setAttribute('aria-pressed', String(value));
  const setText = (el, text) => {
    if (el.textContent !== text) el.textContent = text;
  };
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  function elem(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text) e.textContent = text;
    return e;
  }
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'ico');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#g-' + name);
    svg.append(use);
    return svg;
  }
  const art = { first: $('first-image'), dusk: $('dusk-image') };
  const scenes = [
    ['First light', 'Alpine color study 01', 'first'],
    ['At dusk', 'Alpine color study 02', 'dusk'],
    ['Palette', 'Alpine color study 03', null],
  ];
  function scene(slide, n) {
    const [name, caption, id] = scenes[n];
    const type = elem('span', 'slide-type');
    type.append(elem('strong', '', name), elem('small', '', caption));
    const image = id ? elem('img') : $('color-study').content.cloneNode(true);
    if (id) {
      image.src = art[id].src;
      image.alt = '';
      image.draggable = false;
    }
    slide.dataset.slide = n;
    slide.replaceChildren(type, image);
  }
  function thumbnails(container, active, changeSlide) {
    for (const [n, [name]] of scenes.entries()) {
      const btn = elem(changeSlide ? 'button' : 'span', 'thumb');
      if (changeSlide) {
        btn.setAttribute('aria-label', 'Go to slide ' + (n + 1) + ', ' + name);
        btn.title = name;
        setPressed(btn, n === active);
        btn.onclick = () => changeSlide(n);
      } else if (n === active) btn.setAttribute('aria-current', 'true');
      const slide = elem('span', 'slide');
      slide.setAttribute('aria-hidden', 'true');
      scene(slide, n);
      btn.append(slide);
      container.append(btn);
    }
  }
  all('.editor-tools').forEach((tools) => tools.append($('tools-template').content.cloneNode(true)));
  all('[data-slide]').forEach((s) => scene(s, Number(s.dataset.slide)));
  all('[data-still]').forEach((c) => thumbnails(c, Number(c.dataset.still)));
  // Offer a preview for browsers that open images instead of downloading them.
  const dialog = $('save-preview');
  function viewImage(el) {
    $('save-art').src = el.href;
    $('file-name').textContent = el.download;
    dialog.showModal();
  }
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });

  // The 224 × 148 illustration uses two sample pixels per SVG unit.
  function setupQuickPreview() {
    const slider = $('quick-radius'),
      frame = $('quick-frame'),
      crop = $('quick-crop');
    function update() {
      const pixels = slider.valueAsNumber,
        radius = pixels / 2;
      crop.setAttribute('rx', radius);
      // Keep the 12-unit rim concentric, tapering smoothly to square corners.
      frame.setAttribute('rx', Math.min(radius + 12, radius * 2));
      slider.style.setProperty('--fill', (pixels / slider.max) * 100 + '%');
      slider.setAttribute('aria-valuetext', pixels + (pixels === 1 ? ' pixel' : ' pixels'));
      $('quick-value').value = pixels + ' px';
    }
    slider.addEventListener('input', update);
    update();
  }

  // The space freed by the rail belongs to the canvas. Its height stays fixed.
  function setupCanvas() {
    const box = $('wide-editor'),
      toggle = $('hide-rail'),
      button = $('rail-button');
    function update() {
      const hide = toggle.checked;
      box.classList.toggle('folded', hide);
      button.setAttribute('aria-expanded', String(!hide));
      button.title = hide ? 'Show insertion toolbar' : 'Hide insertion toolbar';
      button.setAttribute('aria-label', button.title);
      $('fit-status').textContent = hide
        ? 'Toolbar hidden. Fit zoom uses the extra width.'
        : 'Toolbar visible. Hide it to see the slide expand.';
    }
    toggle.addEventListener('change', update);
    button.onclick = () => {
      toggle.checked = !toggle.checked;
      update();
    };
    update();
  }

  function setupCorners() {
    const picture = $('corner-art'),
      mask = $('corner-mask'),
      text = $('example-text');
    const color = $('text-color'),
      shape = $('corner-object'),
      stage = $('artboard');
    const kinds = all('[data-kind]', $('corners')).filter((b) => b.tagName === 'BUTTON');
    const link = $('link-corners'),
      values = [64, 64, 64, 64];
    const names = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];
    const width = 448,
      height = 336,
      limit = height / 2;
    let linked = true,
      percent = false,
      kind = 'picture';
    picture.src = art.first.src;
    const fmt = (n) => String(Math.round(n * 10) / 10);
    const unit = (px) => (percent ? (px * 100) / height : px);
    const toPixels = (n) => clamp(percent ? (n * height) / 100 : n, 0, limit);
    const edit = (i, n) => {
      if (linked) values.fill(toPixels(n));
      else values[i] = toPixels(n);
      draw();
    };
    const fields = names.map((name, i) => {
      const group = elem('div', 'field'),
        label = elem('label'),
        slider = elem('input'),
        frame = elem('div', 'numeric');
      const number = elem('input'),
        suffix = elem('span');
      number.type = 'number';
      number.inputMode = 'decimal';
      number.step = '0.1';
      slider.type = 'range';
      number.id = 'radius-' + i;
      label.htmlFor = number.id;
      suffix.setAttribute('aria-hidden', 'true');
      for (const input of [slider, number]) {
        input.min = 0;
        input.addEventListener('input', () => {
          if (Number.isFinite(input.valueAsNumber)) edit(i, input.valueAsNumber);
        });
      }
      number.addEventListener('blur', () => (number.value = fmt(unit(values[i]))));
      number.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') number.blur();
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          edit(i, unit(values[i]) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1));
          number.value = fmt(unit(values[i]));
        }
      });
      frame.append(number, suffix);
      group.append(label, slider, frame);
      $('corner-fields').append(group);
      return { group, label, slider, number, suffix };
    });
    function fill() {
      if (kind === 'picture') return 'transparent';
      if (kind === 'shape') return '#4a82c9';
      return color.value;
    }
    function draw() {
      const factor = shape.getBoundingClientRect().width / width;
      mask.style.borderRadius = values.map((n) => n * factor + 'px').join(' ');
      mask.style.backgroundColor = fill();
      stage.dataset.kind = kind;
      text.hidden = $('color-row').hidden = kind !== 'text';
      if (!text.hidden) {
        const rgb = color.value
          .slice(1)
          .match(/../g)
          .map((c) => parseInt(c, 16) / 255)
          .map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
        text.style.color = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722 > 0.18 ? '#081827' : '#fff';
      }
      kinds.forEach((b) => setPressed(b, b.dataset.kind === kind));
      setPressed(link, linked);
      setText($('link-title'), linked ? 'All corners' : 'Individual');
      link.title = linked ? 'Adjust corners individually' : 'Link all corners using the top-left radius';
      setPressed($('pixels'), !percent);
      setPressed($('percent'), percent);
      fields.forEach(({ group, label, slider, number, suffix }, i) => {
        group.hidden = linked && i !== 0;
        const desc = linked ? 'Radius' : names[i];
        const value = fmt(unit(values[i]));
        setText(label, desc);
        setText(suffix, percent ? '%' : 'px');
        const units = percent ? 'percent' : 'pixels';
        slider.setAttribute('aria-label', desc + ' slider in ' + units);
        number.setAttribute('aria-label', desc + ' in ' + units);
        number.max = slider.max = percent ? 50 : limit;
        slider.step = percent ? '.5' : '1';
        slider.value = value;
        slider.setAttribute('aria-valuetext', value + ' ' + units);
        if (document.activeElement !== number) number.value = value;
      });
      const cap = percent ? '50% is half the shorter side.' : 'This 448 × 336 px sample allows up to 168 px.';
      const tip =
        kind === 'text'
          ? 'Try editing the text. Save PNG downloads just the background.'
          : !preset(values)
            ? 'In Slides, use Insert PNG copy for this combination. The original stays in place.'
            : cap + ' ' + (linked ? 'Choose All corners to unlink.' : 'Choose Individual to link again.');
      setText($('corner-tip'), tip);
      $('save-corners').title =
        kind === 'text' ? 'Save this background without the text' : 'Download this rounded sample as a PNG';
    }
    function sizeText() {
      text.style.fontSize = '10cqw';
      if (!text.hidden && text.scrollWidth > text.clientWidth) {
        text.style.fontSize = (9.6 * text.clientWidth) / text.scrollWidth + 'cqw';
      }
    }
    text.addEventListener('input', sizeText);
    kinds.forEach(
      (b) =>
        (b.onclick = () => {
          kind = b.dataset.kind;
          draw();
          sizeText();
        }),
    );
    color.oninput = draw;
    link.onclick = () => {
      linked = !linked;
      if (linked) values.fill(values[0]);
      draw();
    };
    $('pixels').onclick = () => {
      percent = false;
      draw();
    };
    $('percent').onclick = () => {
      percent = true;
      draw();
    };
    $('reset-corners').onclick = () => {
      values.fill(0);
      linked = true;
      percent = false;
      draw();
    };
    const save = $('save-corners'),
      help = $('png-help');
    let prepared = '';
    function preparePNG() {
      const key = [kind, fill(), ...values].join('-');
      if (key === prepared) return true;
      if (kind === 'picture' && !art.first.naturalWidth) {
        $('corner-tip').textContent = 'The sample is still loading. Try Save PNG again in a moment.';
        return false;
      }
      try {
        const canvas = elem('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.beginPath();
        ctx.roundRect(0, 0, width, height, values);
        ctx.clip();
        if (kind === 'picture') ctx.drawImage(art.first, 0, 0, width, height);
        else {
          ctx.fillStyle = fill();
          ctx.fillRect(0, 0, width, height);
        }
        const id = { picture: 'first-light', shape: 'rectangle', text: 'background' }[kind];
        const file = 'slides-enhancer-' + id + '-rounded.png';
        save.href = canvas.toDataURL('image/png');
        save.download = file;
        prepared = key;
        return true;
      } catch {
        $('corner-tip').textContent =
          'This preview cannot export the sample here. Open this page in Chrome to save a PNG.';
        return false;
      }
    }
    // Refresh before the default action, including keyboard activation and
    // right-clicking, without re-encoding the image during slider drags.
    save.href = '#corners';
    save.addEventListener('contextmenu', preparePNG);
    save.addEventListener('focus', preparePNG);
    save.addEventListener('pointerenter', preparePNG);
    save.addEventListener('click', (e) => {
      if (!preparePNG()) {
        e.preventDefault();
        return;
      }
      help.hidden = false;
      $('png-status').textContent = 'Download requested. You can also save from the preview.';
    });
    help.querySelector('button').onclick = () => {
      if (preparePNG()) viewImage(save);
    };
    $('corners').addEventListener('input', () => {
      help.hidden = true;
    });
    for (const b of [...kinds, link, $('reset-corners')])
      b.addEventListener('click', () => {
        help.hidden = true;
      });
    new ResizeObserver(() => {
      draw();
      sizeText();
    }).observe(shape);
    draw();
    if (art.first.complete && art.first.naturalWidth) preparePNG();
    else art.first.addEventListener('load', preparePNG, { once: true });
  }

  function setupTheme() {
    const screen = $('theme-editor'),
      status = $('theme-status'),
      system = matchMedia('(prefers-color-scheme:dark)');
    const settings = {
      mode: 'dark',
      palette: 'slate',
      brightness: 100,
      contrast: 100,
      darkFrom: '19:00',
      darkUntil: '07:00',
    };
    const buttons = all('button[data-mode]');
    const swatches = $('theme').querySelector('.swatches');
    const tones = ['brightness', 'contrast'];
    for (const [key, [title, bg, , bar]] of Object.entries(palettes)) {
      const swatch = elem('button');
      swatch.title = title;
      swatch.setAttribute('aria-label', title);
      swatch.dataset.palette = key;
      swatch.style.backgroundColor = key === 'oled' ? bg : bar;
      swatch.append(icon('check'));
      swatch.onclick = () => {
        settings.palette = key;
        render();
      };
      swatches.append(swatch);
    }
    function render() {
      const now = new Date(),
        active = isDark(settings, now, system.matches);
      const p = colors(settings);
      for (const [v, k] of Object.entries({ eb: 'bg', es: 'surface', ebar: 'bar', et: 'text', ea: 'accent' })) {
        if (active) screen.style.setProperty('--' + v, p[k]);
        else screen.style.removeProperty('--' + v);
      }
      buttons.forEach((b) => setPressed(b, b.dataset.mode === settings.mode));
      $('schedule').hidden = settings.mode !== 'schedule';
      $('theme-options').hidden = settings.mode === 'light';
      all('button', swatches).forEach((b) => setPressed(b, b.dataset.palette === settings.palette));
      const title = palettes[settings.palette][0] + ' theme';
      setText($('palette-name'), title);
      for (const key of tones) {
        const input = $(key);
        input.value = settings[key];
        input.nextElementSibling.value = settings[key] + '%';
        input.setAttribute('aria-valuetext', settings[key] + ' percent');
      }
      const modeName = active ? title : 'Light theme';
      const time = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      const context =
        settings.mode === 'system'
          ? 'Your device is using ' + (active ? 'dark' : 'light') + ' mode.'
          : settings.mode === 'schedule'
            ? modeName +
              ' at ' +
              time +
              ' local time.' +
              (settings.darkFrom === settings.darkUntil ? ' Matching times keep dark mode on all day.' : '')
            : '';
      setText(
        status,
        context + (!active && settings.mode !== 'light' ? ' Choose Dark to preview the palette now.' : ''),
      );
      screen.setAttribute('aria-label', 'At dusk, in the ' + modeName.toLowerCase() + ' editor');
    }
    buttons.forEach(
      (b) =>
        (b.onclick = () => {
          settings.mode = b.dataset.mode;
          render();
        }),
    );
    for (const [id, key] of [
      ['from', 'darkFrom'],
      ['until', 'darkUntil'],
    ]) {
      const input = $(id);
      if (input.value) settings[key] = input.value;
      input.onchange = () => {
        if (input.value) settings[key] = input.value;
        else input.value = settings[key];
        render();
      };
    }
    for (const id of tones)
      $(id).oninput = () => {
        settings[id] = Number($(id).value);
        render();
      };
    $('reset-tones').onclick = () => {
      settings.brightness = settings.contrast = 100;
      render();
    };
    system.addEventListener('change', render);
    const tick = () => {
      if (settings.mode === 'schedule' && !document.hidden) render();
    };
    setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    render();
  }

  function setupWheel() {
    const protect = $('prevent'),
      target = $('wheel-target'),
      strip = $('choose-slide'),
      image = $('wheel-slide');
    const option = $('alt'),
      badge = $('lock-state'),
      note = $('scroll-note');
    let current = 1,
      active = false,
      held = false,
      simulated = false,
      lastWheel = -Infinity,
      total = 0;
    const locked = () => protect.checked && !held && !simulated;
    function updateLock() {
      const on = locked();
      const label = on ? 'Locked' : protect.checked ? 'Bypass on' : 'Unlocked';
      badge.replaceChildren(icon(on ? 'lock' : 'unlock'), elem('span', '', label));
      setPressed(option, simulated);
      option.classList.toggle('modifier', held);
    }
    function showNote(message) {
      setText(note, message + (active ? ' Press Esc to release the wheel.' : ''));
    }
    function select(n, lockedAttempt = false) {
      const previous = current;
      current = clamp(n, 0, scenes.length - 1);
      if (current !== previous) scene(image, current);
      setText($('slide-count'), 'Slide ' + (current + 1) + ' of ' + scenes.length);
      all('button', strip).forEach((b, i) => setPressed(b, i === current));
      image.classList.remove('nudge', 'enter');
      if (previous !== current || lockedAttempt) {
        // Restart the short feedback effect even on repeated scroll attempts.
        image.style.setProperty('--shift', n < previous ? '-5px' : '5px');
        void image.offsetWidth;
        image.classList.add(lockedAttempt ? 'nudge' : 'enter');
      }
    }
    thumbnails(strip, current, (n) => {
      select(n);
      showNote('Thumbnails always work. You chose slide ' + (n + 1) + '.');
    });
    function tryStep(direction, bypass) {
      const start = current;
      const blocked = locked() && !bypass;
      select(blocked ? start : start + direction, blocked);
      if (blocked) showNote('Stayed on slide ' + (current + 1) + '. Turn off the switch or try Option / Alt.');
      else if (start === current)
        showNote(direction > 0 ? 'Last slide. Try scrolling up.' : 'First slide. Try scrolling down.');
      else
        showNote(
          (protect.checked ? 'Bypassed the lock. ' : '') +
            'Moved to slide ' +
            (current + 1) +
            ', ' +
            scenes[current][0] +
            '.',
        );
    }
    function activate(on) {
      if (active === on) return;
      active = on;
      total = 0;
      lastWheel = -Infinity;
      setPressed(target, on);
      target.setAttribute(
        'aria-label',
        on ? 'Release wheel scrolling over the sample slide' : 'Activate wheel scrolling over this sample slide',
      );
      showNote(on ? 'Wheel active. Scroll over this slide.' : 'Wheel released. Scroll the page normally.');
    }
    protect.onchange = () => {
      simulated = false;
      updateLock();
      showNote(
        protect.checked
          ? 'Slide jumps are blocked. Try scrolling again.'
          : 'Slide jumps are allowed. Try a scroll button.',
      );
    };
    option.onclick = () => {
      simulated = !simulated;
      updateLock();
      showNote(
        simulated
          ? 'Option / Alt held. Use a scroll button to move between slides.'
          : 'Option / Alt released. Try a scroll button.',
      );
    };
    $('scroll-up').onclick = (e) => tryStep(-1, e.altKey);
    $('scroll-down').onclick = (e) => tryStep(1, e.altKey);
    target.onclick = () => {
      target.focus({ preventScroll: true });
      activate(!active);
    };
    target.onblur = () => activate(false);
    target.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') activate(false);
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        select(current + (e.key === 'ArrowUp' ? -1 : 1));
        showNote('Arrow keys work while locked. Slide ' + (current + 1) + ' is selected.');
      }
    });
    target.addEventListener(
      'wheel',
      (e) => {
        if (
          !active ||
          document.activeElement !== target ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey ||
          !e.deltaY ||
          Math.abs(e.deltaY) < Math.abs(e.deltaX)
        )
          return;
        if (e.cancelable) e.preventDefault();
        const now = performance.now(),
          dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 200 : 1);
        if (now - lastWheel > 450 || total * dy < 0) total = 0;
        if (now - lastWheel < 320) return;
        total += dy;
        if (Math.abs(total) < 10) return;
        lastWheel = now;
        total = 0;
        tryStep(Math.sign(dy), e.altKey);
      },
      { passive: false },
    );
    function modifier(e) {
      if (e.key !== 'Alt' || e.repeat) return;
      held = e.type === 'keydown';
      updateLock();
    }
    document.addEventListener('keydown', modifier);
    document.addEventListener('keyup', modifier);
    window.addEventListener('blur', () => {
      held = false;
      activate(false);
      updateLock();
    });
    updateLock();
  }

  function setupPrompt() {
    const check = $('hide-prompt'),
      prompt = $('suggestion'),
      restore = $('restore');
    let dismissed = false;
    function render() {
      prompt.hidden = check.checked || dismissed;
      restore.hidden = check.checked || !dismissed;
      $('prompt-note').textContent = check.checked
        ? 'Hidden across slides. Speaker notes stay visible.'
        : dismissed
          ? 'Dismissed for this sample slide.'
          : 'The suggestion is visible above the notes.';
    }
    check.onchange = () => {
      dismissed = false;
      render();
    };
    $('dismiss').onclick = () => {
      dismissed = true;
      render();
      restore.focus({ preventScroll: true });
    };
    restore.onclick = () => {
      dismissed = false;
      render();
      $('dismiss').focus({ preventScroll: true });
    };
    render();
  }

  function setupDownload() {
    const menu = $('image-menu'),
      opener = $('open-menu'),
      root = menu.parentElement;
    const choices = all('button[data-photo]'),
      status = $('save-note');
    const files = { first: ['First light', 'first-light.png'], dusk: ['At dusk', 'at-dusk.jpg'] };
    let chosen = 'first',
      back = opener;
    function select(id) {
      chosen = id;
      choices.forEach((b) => setPressed(b, b.dataset.photo === id));
      const img = art[id];
      setText(status, files[id][0] + ' selected · ' + img.width + ' × ' + img.height + ' px · ' + files[id][1]);
      for (const a of [$('download-sample'), $('menu-download')]) {
        a.href = img.src;
        a.download = files[id][1];
        a.title = 'Download ' + a.download;
      }
    }
    function closeMenu(focus = false) {
      const open = !menu.hidden;
      menu.hidden = true;
      opener.setAttribute('aria-expanded', 'false');
      if (open && focus) back.focus({ preventScroll: true });
    }
    function openMenu(source, evt) {
      back = source;
      const box = root.getBoundingClientRect(),
        anchor = source.getBoundingClientRect();
      menu.hidden = false;
      opener.setAttribute('aria-expanded', 'true');
      const position = evt && (evt.clientX || evt.clientY);
      const x = position ? evt.clientX - box.left : anchor.right - box.left - menu.offsetWidth;
      const y = position
        ? evt.clientY - box.top
        : source === opener
          ? anchor.bottom - box.top + 4
          : anchor.top - box.top + 20;
      menu.style.left = clamp(x, 8, box.width - menu.offsetWidth - 10) + 'px';
      menu.style.top = clamp(y, 8, box.height - menu.offsetHeight - 10) + 'px';
      $('menu-download').focus({ preventScroll: true });
    }
    function save() {
      closeMenu(true);
      const name = files[chosen][1];
      setText(status, 'Download requested for ' + name + '.');
    }
    $('image-help').querySelector('button').onclick = () => viewImage($('download-sample'));
    choices.forEach((b) => {
      const id = b.dataset.photo;
      b.querySelector('img').src = art[id].src;
      b.onclick = () => {
        closeMenu();
        select(id);
      };
      b.oncontextmenu = (e) => {
        e.preventDefault();
        select(id);
        openMenu(b, e);
      };
      b.onkeydown = (e) => {
        if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
          e.preventDefault();
          select(id);
          openMenu(b);
        }
      };
    });
    opener.onclick = () => (menu.hidden ? openMenu(opener) : closeMenu(true));
    opener.onkeydown = (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        openMenu(opener);
      }
    };
    $('download-sample').onclick = $('menu-download').onclick = save;
    $('menu-close').onclick = () => closeMenu(true);
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true);
      }
      if (e.key === ' ' && e.target === $('menu-download')) {
        e.preventDefault();
        e.target.click();
      }
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        const first = e.key === 'Home' || (e.key !== 'End' && e.target === $('menu-close'));
        $(first ? 'menu-download' : 'menu-close').focus({ preventScroll: true });
      }
    });
    function outside(e) {
      if (!menu.hidden && !menu.contains(e.target) && !opener.contains(e.target)) closeMenu();
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    window.addEventListener('resize', () => closeMenu());
    select(chosen);
  }

  function setupNavigation() {
    const links = all('#tools a');
    const pairs = links.map((a) => [a, $(a.hash.slice(1))]);
    // On narrow screens put the demo immediately after the instructions.
    // Move the help blocks too, so Tab follows the layout in every browser.
    const narrow = matchMedia('(max-width:875px)');
    const rows = all('.feature').map((section) => ({
      section,
      copy: section.querySelector('.copy'),
      help: all('.in-slides,.more-info', section),
    }));
    function placeHelp() {
      const focused = document.activeElement;
      for (const { section, copy, help } of rows) {
        const target = narrow.matches ? section : copy;
        if (help[0].parentElement !== target) target.append(...help);
      }
      if (focused && focused !== document.activeElement && focused.isConnected)
        focused.focus({ preventScroll: true });
    }
    narrow.addEventListener('change', placeHelp);
    placeHelp();
    let scheduled = false,
      last;
    function mark() {
      scheduled = false;
      const boundary = Math.min(innerHeight * 0.49, 460);
      let active = null;
      for (const [a, section] of pairs) if (section.getBoundingClientRect().top <= boundary) active = a;
      if ($('install').getBoundingClientRect().top <= boundary) active = null;
      if (last === active) return;
      links.forEach((a) => {
        if (a === active) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
      last = active;
    }
    const scheduleMark = () => {
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(mark);
      }
    };
    window.addEventListener('scroll', scheduleMark, { passive: true });
    window.addEventListener('resize', scheduleMark);
    new ResizeObserver(scheduleMark).observe(document.body);
    mark();
  }
  // Crops and highlights are expressed in each 1280 × 800 store screenshot's
  // coordinates. The browser displays the original file at the selected zoom.
  function setupScreens() {
    const dialog = $('screenshot'),
      views = $('shot-views'),
      img = $('shot-art');
    const frame = img.parentElement,
      ring = frame.querySelector('span');
    const settingsHint = 'Click the sliders icon at the right end of the toolbar. ';
    const library = {
      canvas: [
        [
          'Toolbar',
          'settings',
          'Click the split-window icon next to the sliders to hide or show the right toolbar.',
          [901, 96, 379, 211],
          [1198, 107, 29, 29],
        ],
        [
          'Settings',
          'settings',
          settingsHint + 'Use Hide right toolbar to give your slide more room.',
          [817, 303, 456, 287],
          [918, 427, 327, 49],
        ],
        [
          'Full view',
          'wide',
          'Here the right toolbar is hidden. The slide uses the available width at Fit zoom.',
          [0, 0, 1280, 800],
        ],
      ],
      corners: [
        [
          'Format options',
          'format',
          'Select a picture or rectangle and open Format options. Find Rounded corners just above Drop shadow.',
          [852, 113, 428, 518],
          [1108, 289, 166, 268],
        ],
        [
          'Toolbar',
          'radii',
          'The corner icon opens a floating panel. Choose All corners to switch to the individual controls shown here.',
          [757, 97, 523, 597],
          [1180, 102, 29, 29],
        ],
        [
          'Full view',
          'format',
          'The blue outline marks the selected picture. The corner controls are on the right.',
          [0, 0, 1280, 800],
          [1108, 289, 166, 268],
        ],
      ],
      theme: [
        [
          'Appearance',
          'settings',
          settingsHint + 'Choose a mode, then try a dark palette or open Brightness and contrast.',
          [782, 95, 498, 322],
          [917, 203, 331, 171],
        ],
        [
          'Full view',
          'settings',
          'The Slate palette darkens the editor while the picture keeps its original colors.',
          [0, 0, 1280, 800],
          [917, 203, 331, 171],
        ],
      ],
      scrolling: [
        [
          'Scroll switch',
          'settings',
          settingsHint + 'Under Slide editor, turn on Prevent slide jumps.',
          [833, 372, 447, 340],
          [919, 534, 326, 60],
        ],
        [
          'Full view',
          'settings',
          'Hold Option on Mac or Alt on Windows and Linux to scroll between slides temporarily.',
          [0, 0, 1280, 800],
          [919, 534, 326, 60],
        ],
      ],
      prompt: [
        [
          'Prompt switch',
          'settings',
          settingsHint + 'The Hide “Enhance this slide” switch is between the toolbar and scrolling controls.',
          [833, 372, 447, 340],
          [919, 483, 326, 47],
        ],
        [
          'Full view',
          'settings',
          'This switch hides the suggestion above speaker notes on every deck you edit in this browser.',
          [0, 0, 1280, 800],
          [919, 483, 326, 47],
        ],
      ],
      downloads: [
        [
          'Right-click',
          'download',
          'Right-click a picture. Download image is the first item in the menu.',
          [368, 342, 492, 324],
          [458, 459, 320, 34],
        ],
        [
          'Blue arrow',
          'format',
          'When you select a picture, look for the blue arrow in the top toolbar, just left of the rounded corner icon.',
          [860, 112, 420, 234],
          [1016, 117, 20, 21],
        ],
        [
          'Full view',
          'download',
          'Choose Download image to save the picture that Slides makes available.',
          [0, 0, 1280, 800],
          [458, 459, 320, 34],
        ],
      ],
    };
    function render(which, n) {
      const [label, key, hint, [x, y, w, h], box] = library[which][n];
      const pct = (v, size) => (100 * v) / size + '%';
      img.src = 'assets/screens/' + key + '.jpg';
      img.alt = $('shot-title').textContent + ' in Google Slides, ' + label.toLowerCase();
      img.style.width = pct(1280, w);
      img.style.left = pct(-x, w);
      img.style.top = pct(-y, h);
      frame.style.setProperty('--ratio', String(w / h));
      frame.style.setProperty('--cap', Math.round(w * 1.42) + 'px');
      ring.hidden = !box;
      if (box) {
        const [l, t, a, b] = box;
        Object.assign(ring.style, {
          left: pct(l - x, w),
          top: pct(t - y, h),
          width: pct(a, w),
          height: pct(b, h),
        });
      }
      $('shot-hint').textContent = hint;
      all('button', views).forEach((b, i) => setPressed(b, n === i));
    }
    for (const trigger of all('.find')) {
      trigger.onclick = () => {
        const key = trigger.dataset.shot;
        $('shot-title').textContent = $(key).querySelector('h2').textContent.trim();
        const controls = library[key].map(([label], i) => {
          const b = elem('button', '', label);
          b.onclick = () => render(key, i);
          return b;
        });
        views.replaceChildren(...controls);
        render(key, 0);
        dialog.showModal();
        dialog.scrollTop = 0;
      };
    }
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
  }

  // Carry the visit's utm_* tags onto store links so the Chrome Web Store
  // dashboard shows installs per channel. Untagged visits count as "site".
  function setupStoreLinks() {
    const incoming = new URLSearchParams(location.search);
    const tags = new URLSearchParams();
    for (const [key, value] of incoming) if (/^utm_[a-z]+$/.test(key) && value) tags.set(key, value.slice(0, 80));
    if (!tags.has('utm_source')) tags.set('utm_source', 'site');
    for (const a of all('a.store-link')) {
      const url = new URL(a.href);
      for (const [key, value] of tags) url.searchParams.set(key, value);
      a.href = url.href;
    }
  }
  // Phones can't install extensions, so offer to send the page to a computer.
  function setupSendLink() {
    const button = $('send-link'),
      status = $('send-status');
    if (!button || !matchMedia('(hover: none) and (pointer: coarse)').matches) return;
    const url = 'https://slidesenhancer.com/';
    if (!navigator.share && !(navigator.clipboard && navigator.clipboard.writeText)) return;
    if (!navigator.share) button.textContent = 'Copy link for your computer';
    button.hidden = false;
    button.onclick = async () => {
      try {
        if (navigator.share) {
          await navigator.share({ title: 'Slides Enhancer', text: 'Install on my computer:', url });
        } else {
          await navigator.clipboard.writeText(url);
          status.textContent = 'Link copied. Open it in Chrome on your computer.';
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        status.textContent = 'Open slidesenhancer.com in Chrome on your computer.';
      }
    };
  }

  setupStoreLinks();
  setupSendLink();
  setupQuickPreview();
  setupScreens();
  setupCanvas();
  setupCorners();
  setupTheme();
  setupWheel();
  setupPrompt();
  setupDownload();
  setupNavigation();
})();
