// Traditional Engagement Ceremonies: search, filters and file check. No server needed.
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const icon = p => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;

  // Menus: only one open at a time; close on Escape or an outside click.
  const menus = document.querySelectorAll('.top details');
  addEventListener('click', ev => menus.forEach(m => { if (!m.contains(ev.target) || ev.target.closest('.top details a')) m.open = false; }));
  addEventListener('keydown', ev => { if (ev.key === 'Escape') menus.forEach(m => m.open = false); });

  // Join the exported tables by primary and foreign key.
  const by = (t, k) => new Map(DB[t].map(r => [r[k], r]));
  const pub = by('publisher', 'publisher_id'), place = by('place', 'place_id'), stage = by('stage', 'stage_id'), subject = by('subject', 'subject_id');
  const items = DB.item.map(i => ({
    id: i.item_id, title: i.title, creator: i.creator, desc: i.description, date: i.date_text, iso: i.date_iso || '',
    year: i.date_iso ? +i.date_iso.slice(0, 4) : null,
    publisher: pub.get(i.publisher_id).name, place: place.get(i.place_id).name,
    Stage: DB.item_stage.filter(x => x.item_id === i.item_id).map(x => stage.get(x.stage_id).name),
    Country: [place.get(i.place_id).country], 'Source type': [i.source_type], Format: [i.original_format],
    subjects: DB.item_subject.filter(x => x.item_id === i.item_id).map(x => subject.get(x.subject_id).term)
  }));

  // Videos use the same fields, so the filters and search treat them like items.
  const videos = VIDEOS.map(v => ({ ...v, year: +v.iso.slice(0, 4), 'Source type': ['Video'], Format: ['Video'], subjects: ['video', 'audiovisual'] }));
  const all = items.concat(videos);

  const home = $('homesearch');
  if (home) home.addEventListener('submit', ev => { ev.preventDefault(); location.href = 'collection.html#q-' + encodeURIComponent($('hq').value.trim()); });

  // Home: choose a stage to see what it means and what is saved for it.
  const steps = $('steps');
  if (steps) {
    const show = a => {
      const s = stage.get(+a.dataset.s), list = all.filter(i => i.Stage.includes(s.name));
      [...steps.children].forEach(x => x.classList.toggle('on', x === a));
      $('stagebox').hidden = false;
      $('stagebox').innerHTML = `<div><b>${s.name}</b><p>${esc(s.description)}</p><a class="btn" href="collection.html#stage-${s.name.toLowerCase()}">See ${list.length} records</a></div><ul>${list.slice(0, 4).map(i => `<li><a href="${i.id.toLowerCase()}.html">${esc(i.title)}</a><span>${esc(i.publisher)}</span></li>`).join('')}</ul>`;
    };
    steps.addEventListener('click', ev => { const a = ev.target.closest('a'); if (a) { ev.preventDefault(); show(a); } });
    show(steps.children[0]);
  }

  const box = $('results');
  if (box) {
    const q = $('q'), y1 = $('y1'), y2 = $('y2'), sort = $('sort');
    const FACETS = ['Stage', 'Country', 'Source type', 'Format'];
    const on = Object.fromEntries(FACETS.map(f => [f, new Set()]));
    const values = f => f === 'Stage' ? DB.stage.map(s => s.name) : [...new Set(all.flatMap(i => i[f]))].sort();
    const years = [...new Set(all.map(i => i.year).filter(Boolean))].sort();
    y1.innerHTML = '<option value="">Any</option>' + years.map(y => `<option>${y}</option>`).join('');
    y2.innerHTML = y1.innerHTML;
    $('facets').innerHTML = FACETS.map((f, a) => `<fieldset><legend>${f}</legend>${values(f).map((v, b) => `<label><input type="checkbox" id="f${a}-${b}" data-f="${f}" value="${esc(v)}"><span>${esc(v)}</span><em></em></label>`).join('')}</fieldset>`).join('');
    const boxes = [...document.querySelectorAll('#facets input')];
    const words = () => q.value.toLowerCase().split(/\s+/).filter(Boolean);
    const text = i => [i.id, i.title, i.creator, i.publisher, i.date, i.place, i.desc, ...i['Source type'], ...i.subjects, ...i.Stage].join(' ').toLowerCase();

    // Choices in one group widen the result; different groups narrow it.
    const match = (i, skip) => {
      const t = text(i);
      return words().every(w => t.includes(w)) &&
        FACETS.every(f => f === skip || !on[f].size || i[f].some(v => on[f].has(v))) &&
        (!y1.value || (i.year && i.year >= +y1.value)) && (!y2.value || (i.year && i.year <= +y2.value));
    };
    const mark = s => {
      const w = words().filter(x => x.length > 1).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      return w.length ? String(s).split(new RegExp(`(${w.join('|')})`, 'gi')).map((p, n) => n % 2 ? `<mark>${esc(p)}</mark>` : esc(p)).join('') : esc(s);
    };
    const ORDER = {
      id: (a, b) => a.id.localeCompare(b.id), az: (a, b) => a.title.localeCompare(b.title),
      new: (a, b) => b.iso.localeCompare(a.iso), old: (a, b) => (a.iso || '9').localeCompare(b.iso || '9')
    };
    const draw = () => {
      const hit = all.filter(i => match(i)).sort(ORDER[sort.value]);
      box.innerHTML = hit.map(i => i.yt ? `<article class="card"><div class="vbox"><button type="button" data-v="${i.yt}" data-t="${esc(i.title)}" aria-label="Play ${esc(i.title)}"><img src="https://i.ytimg.com/vi/${i.yt}/hqdefault.jpg" alt="" loading="lazy"><svg class="play" viewBox="0 0 68 48" aria-hidden="true"><rect width="68" height="48" rx="12"/><path d="M27 14v20l18-10Z"/></svg><em>${i.dur}</em></button></div><span class="meta">${i.id} · Video</span><b>${mark(i.title)}</b><p>${mark(i.desc)}</p><span class="by">${mark(i.creator)} · ${mark(i.date)}<br>${mark(i.place)}</span><span class="tags">${i.Stage.map(s => `<i>${s}</i>`).join('')}</span></article>` : `<a class="card" href="${i.id.toLowerCase()}.html"><img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='397'/%3E" style="background:url(previews.webp) ${(+i.id.slice(3) - 1) % 5 * 25}% ${Math.floor((+i.id.slice(3) - 1) / 5) * 20}%/500% 600%" width="640" height="397" loading="lazy" alt=""><span class="meta">${i.id} · ${esc(i['Source type'][0])}</span><b>${mark(i.title)}</b><p>${mark(i.desc)}</p><span class="by">${mark(i.publisher)} · ${mark(i.date === 'n.d.' ? 'No date' : i.date)}<br>${mark(i.place)}</span><span class="tags">${i.Stage.map(s => `<i>${s}</i>`).join('')}</span></a>`).join('');
      $('count').textContent = `${hit.length} of ${all.length} records`;
      $('none').hidden = hit.length > 0;
      $('qx').hidden = !q.value;
      boxes.forEach(c => {
        const n = all.filter(i => match(i, c.dataset.f) && i[c.dataset.f].includes(c.value)).length;
        c.checked = on[c.dataset.f].has(c.value);
        c.closest('label').classList.toggle('zero', !n);
        c.parentElement.lastElementChild.textContent = n;
      });
      const act = FACETS.flatMap(f => [...on[f]].map(v => [f, v]));
      if (y1.value || y2.value) act.push(['year', `${y1.value || 'Any'} to ${y2.value || 'any'}`]);
      $('chips').innerHTML = act.map(([f, v]) => `<button type="button" data-f="${f}" data-v="${esc(v)}" aria-label="Remove ${esc(v)}">${esc(v)} ${icon('<path d="M6 6l12 12M18 6 6 18"/>')}</button>`).join('') + (act.length ? '<button type="button" data-f="all" class="all">Clear filters</button>' : '');
    };
    // Load the YouTube player only when a picture is chosen, so the page stays light.
    box.addEventListener('click', ev => {
      const b = ev.target.closest('.vbox button'); if (!b) return;
      b.parentElement.innerHTML = location.protocol === 'file:' ? '<p>YouTube does not play inside a page opened from a folder. Open the published site to watch this video.</p>'
        : `<iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.v}?autoplay=1&rel=0&playsinline=1" title="${esc(b.dataset.t)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    });
    box.addEventListener('error', ev => { if (ev.target.closest('.vbox')) ev.target.remove(); }, true);
    const clear = () => { FACETS.forEach(f => on[f].clear()); y1.value = y2.value = ''; };
    $('chips').addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.f === 'all') clear();
      else if (b.dataset.f === 'year') y1.value = y2.value = '';
      else on[b.dataset.f].delete(b.dataset.v);
      draw();
    });
    boxes.forEach(c => c.addEventListener('change', () => { on[c.dataset.f][c.checked ? 'add' : 'delete'](c.value); draw(); }));
    [q, y1, y2, sort].forEach(x => x.addEventListener('input', draw));
    $('sf').addEventListener('submit', ev => ev.preventDefault());
    $('qx').addEventListener('click', () => { q.value = ''; q.focus(); draw(); });
    const fromHash = () => {
      const h = decodeURIComponent(location.hash.slice(1));
      if (!/^(q|stage|type)-/.test(h)) return draw();
      clear(); q.value = '';
      if (h.startsWith('q-')) q.value = h.slice(2);
      const pick = (f, s) => values(f).filter(v => v.toLowerCase().startsWith(s)).forEach(v => on[f].add(v));
      if (h.startsWith('stage-')) pick('Stage', h.slice(6));
      if (h.startsWith('type-')) pick('Source type', h.slice(5));
      draw();
    };
    if (innerWidth < 860) $('fd').open = false;
    addEventListener('hashchange', fromHash);
    fromHash();
  }

  // Capture log filters.
  const log = $('log');
  if (log) {
    const lt = $('lt'), lr = $('lr'), tr = [...log.tBodies[0].rows];
    const run = () => {
      let n = 0;
      tr.forEach(r => { r.hidden = (lt.value && r.dataset.t !== lt.value) || (lr.value && r.dataset.r !== lr.value); if (!r.hidden) n++; });
      $('lc').textContent = `${n} attempts`;
    };
    lt.addEventListener('input', run); lr.addEventListener('input', run);
  }

  // Preservation page: compare a file's SHA-256 with the register.
  const fx = $('fx');
  if (fx) fx.addEventListener('change', async () => {
    const f = fx.files[0], out = $('fxout');
    if (!f) return;
    try {
      const d = await crypto.subtle.digest('SHA-256', await f.arrayBuffer());
      const sum = [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
      const m = DB.preserved_file.find(r => r.sha256 === sum);
      out.className = m ? 'good' : 'bad';
      out.textContent = m ? `Match. This is ${m.file_name} and it has not changed since deposit.` : `No match. ${f.name} is not in the register, or it has changed. Its checksum is ${sum}.`;
    } catch (err) {
      out.className = 'bad';
      out.textContent = 'This browser could not run the check. Open the site in a current version of Chrome, Edge or Firefox.';
    }
  });
}
