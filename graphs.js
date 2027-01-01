/* Draws the graphs on the Progress page. Each function gets numbers and gives back a picture as text; where the numbers come from is in planner.js.
   Tapping a shape shows its words under the graph (data-tip, data-t). */
const G = (() => {
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), f = n => +n.toFixed(1);
  const svg = (w, h, inner, label) => `<svg class="gr" viewBox="0 0 ${f(w)} ${f(h)}" width="${f(w)}" height="${f(h)}" role="img" aria-label="${e(label)}">${inner}</svg>`;
  const tap = (id, t) => `data-tip="${id}" data-t="${e(t)}"`;
  const top = v => { if (v <= 5) return Math.max(1, Math.ceil(v)); const p = 10 ** Math.floor(Math.log10(v)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(x => x * p).find(x => x >= v) };
  const pt = (cx, cy, r, a) => [f(cx + r * Math.sin(a)), f(cy - r * Math.cos(a))];
  const arc = (cx, cy, r, a, b) => { const [x, y] = pt(cx, cy, r, a), [u, v] = pt(cx, cy, r, b); return `M${x} ${y}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${u} ${v}` };
  return {
    /* pie with a hole: l = [{n, v, c}] */
    donut(id, l, mid) {
      const sum = l.reduce((s, x) => s + x.v, 0), on = l.filter(x => x.v), gap = on.length > 1 ? .035 : 0; let a = 0, s = '';
      for (const x of on) { const b = a + x.v / sum * Math.PI * 2; s += `<path d="${on.length > 1 ? arc(95, 95, 72, a + gap / 2, Math.max(a + gap / 2 + .02, b - gap / 2)) : 'M95 23A72 72 0 1 1 94.900 23'}" fill="none" stroke="${x.c}" stroke-width="32" ${tap(id, `${x.n}: ${x.v}, ${Math.round(x.v / sum * 100)}% of everything`)}/>`; a = b }
      return svg(190, 190, s + `<text x="95" y="98" class="b" text-anchor="middle">${sum}</text><text x="95" y="118" text-anchor="middle">${e(mid)}</text>`, `Pie chart: ${on.map(x => x.n + ' ' + x.v).join(', ')}`);
    },
    /* half circle */
    gauge(id, v, max, mid) {
      const p = max ? Math.min(1, v / max) : 0, H = Math.PI / 2;
      return svg(200, 122, `<path d="${arc(100, 104, 82, -H, H)}" fill="none" stroke="var(--panel)" stroke-width="22"/>${p > 0 ? `<path d="${arc(100, 104, 82, -H, -H + Math.PI * p)}" fill="none" stroke="var(--g1)" stroke-width="22" ${tap(id, `${v} of ${max}`)}/>` : ''}<text x="100" y="92" class="b" text-anchor="middle">${Math.round(p * 100)}%</text><text x="100" y="114" text-anchor="middle">${e(mid)}</text>`, `${v} of ${max} done`);
    },
    /* rings inside rings: l = [{n, p (0 to 1), c, t}] */
    rings(id, l) {
      return svg(190, 190, l.map((x, i) => { const r = 82 - i * 19; return `<circle cx="95" cy="95" r="${r}" fill="none" stroke="var(--panel)" stroke-width="14"/>${x.p > 0 ? `<circle cx="95" cy="95" r="${r}" fill="none" stroke="${x.c}" stroke-width="14" stroke-linecap="round" pathLength="100" stroke-dasharray="${f(Math.max(.5, Math.min(1, x.p) * 100))} 101" transform="rotate(-90 95 95)" ${tap(id, x.n + ': ' + x.t)}/>` : ''}` }).join(''), l.map(x => x.n + ' ' + x.t).join(', '));
    },
    /* standing bars: l = [{l (label), v, t (words)}] */
    bars(id, W, l, { goal = 0, c = 'var(--g1)' } = {}) {
      const H = 184, L = 30, b = 24, m = top(Math.max(goal, ...l.map(x => x.v || 0))), y = v => H - b - (H - b - 20) * v / m, st = (W - L) / l.length, w = Math.min(30, st * .7), r = Math.min(4, w / 2), hi = Math.max(...l.map(x => x.v || 0)), ev = l.length > 14 ? 7 : 1;
      let s = [0, m / 2, m].map(v => `<line x1="${L}" x2="${W}" y1="${f(y(v))}" y2="${f(y(v))}" stroke="var(--line)"/>` + (v === m / 2 && v % 1 ? '' : `<text x="${L - 7}" y="${f(y(v) + 4)}" text-anchor="end">${v >= 1000 ? v / 1000 + 'k' : v}</text>`)).join('');
      if (goal) s += `<line x1="${L}" x2="${W}" y1="${f(y(goal))}" y2="${f(y(goal))}" stroke="var(--mute)" stroke-dasharray="3 5"/>`;
      let said = false;
      l.forEach((x, i) => {
        const X = L + st * (i + .5);
        if (x.v) s += `<path d="M${f(X - w / 2)} ${H - b}V${f(Math.min(y(x.v) + r, H - b))}q0-${f(r)} ${f(r)}-${f(r)}h${f(w - 2 * r)}q${f(r)} 0 ${f(r)} ${f(r)}V${H - b}Z" fill="${c}"/>`;
        if (x.v === hi && hi && !said) { said = true; s += `<text x="${f(X)}" y="${f(y(x.v) - 6)}" text-anchor="middle" class="v">${f(x.v)}</text>` }
        if (i % ev === 0) s += `<text x="${f(X)}" y="${H - 6}" text-anchor="middle">${e(x.l)}</text>`;
        s += `<rect class="hit" x="${f(X - st / 2)}" y="0" width="${f(st)}" height="${H}" ${tap(id, x.t)}/>`;
      });
      return svg(W, H, s, `Bar graph: ${l.filter(x => x.v).map(x => x.t).join('. ') || 'empty'}`);
    },
    /* a line through time: p = [{x (number), v, t, l}] */
    line(id, W, p, { goal = 0, min = 0, max = 0, fill = false, c = 'var(--g1)' } = {}) {
      const H = 190, L = 38, b = 24, hi = Math.max(...p.map(q => q.v)), m = max || top(Math.max(hi * 1.1, goal && goal < hi * 2.5 ? goal : 0)), a = p[0].x, z = p.at(-1).x, x = v => z > a ? L + 8 + (W - L - 22) * (v - a) / (z - a) : (W + L) / 2, y = v => H - b - (H - b - 18) * (v - min) / (m - min);
      let s = [min, (m + min) / 2, m].map(v => `<line x1="${L}" x2="${W}" y1="${f(y(v))}" y2="${f(y(v))}" stroke="var(--line)"/><text x="${L - 7}" y="${f(y(v) + 4)}" text-anchor="end">${v >= 1000 ? f(v / 1000) + 'k' : f(v)}</text>`).join('');
      if (goal && goal <= m) s += `<line x1="${L}" x2="${W}" y1="${f(y(goal))}" y2="${f(y(goal))}" stroke="var(--mute)" stroke-dasharray="3 5"/>`;
      const d = p.map((q, i) => (i ? 'L' : 'M') + f(x(q.x)) + ' ' + f(y(q.v))).join('');
      if (fill && p.length > 1) s += `<path d="${d}L${f(x(z))} ${H - b}L${f(x(a))} ${H - b}Z" fill="${c}" opacity=".16"/>`;
      s += `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/>` + p.map((q, i) => p.length < 32 || i === p.length - 1 ? `<circle cx="${f(x(q.x))}" cy="${f(y(q.v))}" r="4.500" fill="${c}" stroke="var(--row)" stroke-width="2"/>` : '').join('');
      s += `<text x="${p.length > 1 ? L : f(x(a))}" y="${H - 5}" ${p.length > 1 ? '' : 'text-anchor="middle"'}>${e(p[0].l)}</text>` + (p.length > 1 ? `<text x="${W}" y="${H - 5}" text-anchor="end">${e(p.at(-1).l)}</text>` : '');
      s += p.map((q, i) => { const A = i ? (x(p[i - 1].x) + x(q.x)) / 2 : L, B = i < p.length - 1 ? (x(p[i + 1].x) + x(q.x)) / 2 : W; return `<rect class="hit" x="${f(A)}" y="0" width="${f(Math.max(1, B - A))}" height="${H}" ${tap(id, q.t)}/>` }).join('');
      return svg(W, H, s, `Line graph from ${p[0].t} to ${p.at(-1).t}`);
    },
    /* the whole year, one square a day: at(month, day) gives {v, t} or null */
    year(id, W, at, months) {
      const L = 22, cw = (W - L) / 12, rh = 13, T = 20; let s = months.map((m, i) => `<text x="${f(L + cw * (i + .5))}" y="12" text-anchor="middle">${m}</text>`).join('') + [1, 5, 10, 15, 20, 25, 30].map(d => `<text x="${L - 6}" y="${T + rh * d - 3}" text-anchor="end">${d}</text>`).join('');
      for (let m = 0; m < 12; m++) for (let d = 1; d < 32; d++) { const q = at(m, d); if (q) s += `<rect x="${f(L + cw * m + 1)}" y="${T + rh * (d - 1) + 1}" width="${f(cw - 2)}" height="${rh - 2}" rx="3" fill="var(--h${q.v ? q.v < 3 ? 1 : q.v < 6 ? 2 : q.v < 10 ? 3 : 4 : 0})" ${q.now ? 'stroke="var(--ink)" stroke-width="1.500"' : ''} ${tap(id, q.t)}/>` }
      return svg(W, T + rh * 31 + 2, s, 'My year, one square for each day. Darker means more done.');
    },
    /* balance wheel: l = [{n, v (0 to 1), t}] */
    radar(id, W, l) {
      const w = Math.min(W, 330), cx = w / 2, cy = 126, R = Math.min(84, w / 2 - 62), n = l.length, A = i => i / n * Math.PI * 2, poly = k => l.map((_, i) => pt(cx, cy, R * k, A(i)).join(' ')).join('L');
      let s = [1 / 3, 2 / 3, 1].map(k => `<path d="M${poly(k)}Z" fill="none" stroke="var(--line)"/>`).join('') + l.map((_, i) => `<path d="M${cx} ${cy}L${pt(cx, cy, R, A(i)).join(' ')}" stroke="var(--line)"/>`).join('');
      s += `<path d="M${l.map((x, i) => pt(cx, cy, R * Math.max(.02, x.v), A(i)).join(' ')).join('L')}Z" fill="var(--g1)" fill-opacity=".22" stroke="var(--g1)" stroke-width="2.500" stroke-linejoin="round"/>`;
      s += l.map((x, i) => { const [px, py] = pt(cx, cy, R * Math.max(.02, x.v), A(i)), [tx, ty] = pt(cx, cy, R + 15, A(i)), sx = Math.sin(A(i)), an = Math.abs(sx) < .2 ? 'middle' : sx > 0 ? 'start' : 'end'; return `<circle cx="${px}" cy="${py}" r="4.500" fill="var(--g1)" stroke="var(--row)" stroke-width="2"/><text x="${tx}" y="${f(ty + 4)}" text-anchor="${an}">${e(x.n)}</text><circle class="hit" cx="${px}" cy="${py}" r="18" ${tap(id, x.t)}/>` }).join('');
      return svg(w, 250, s, 'Balance wheel: ' + l.map(x => x.t).join(', '));
    },
    /* dots: p = [{x, y, t}] */
    dots(id, W, p, xs, ys) {
      const H = 210, L = 52, b = 40, x0 = xs[0], x1 = xs.at(-1), x = v => L + 12 + (W - L - 24) * (v - x0) / (x1 - x0), y = v => H - b - 10 - (H - b - 24) * (v - 1) / (ys.length - 1);
      let s = ys.map((t, i) => `<line x1="${L}" x2="${W}" y1="${f(y(i + 1))}" y2="${f(y(i + 1))}" stroke="var(--line)"/><text x="${L - 7}" y="${f(y(i + 1) + 4)}" text-anchor="end">${t}</text>`).join('') + xs.map(v => `<text x="${f(x(v))}" y="${H - 22}" text-anchor="middle">${v}</text>`).join('') + `<text x="${f((W + L) / 2)}" y="${H - 3}" text-anchor="middle">hours of sleep</text>`;
      return svg(W, H, s + p.map(q => `<circle cx="${f(x(Math.max(x0, Math.min(x1, q.x))))}" cy="${f(y(q.y))}" r="7" fill="var(--g1)" fill-opacity=".55" stroke="var(--g1)" ${tap(id, q.t)}/>`).join(''), 'Dot graph of sleep and mood');
    },
    /* lying bars: l = [{n, v, max, t, c}] */
    rows: (id, l) => `<ul class="lb">${l.map(x => `<li ${tap(id, x.n + ': ' + x.t)}><span>${e(x.n)}</span><b>${e(x.t)}</b><i><i style="width:${f(x.max ? Math.min(100, x.v / x.max * 100) : 0)}%;background:${x.c || 'var(--g1)'}"></i></i></li>`).join('')}</ul>`,
    /* steps that get smaller: l = [{n, v}] */
    funnel: (id, l) => `<ul class="fu">${l.map((x, i) => `<li ${tap(id, x.n + ': ' + x.v)}><i style="width:${f(l[0].v ? Math.max(16, x.v / l[0].v * 100) : 16)}%;opacity:${1 - i * .17}"><b>${x.v}</b></i><span>${e(x.n)}</span></li>`).join('')}</ul>`,
    /* little gifts, one for each package */
    gifts(id, n, goal) {
      const each = Math.max(1, Math.ceil(Math.max(goal, n) / 30)), k = Math.ceil(Math.max(goal, n) / each), on = Math.round(n / each);
      return `<div class="gf" role="img" aria-label="${n} of ${goal} PR packages">${Array.from({ length: k }, (_, i) => `<svg viewBox="0 0 32 32" class="${i < on ? 'y' : ''}" ${tap(id, i < on ? 'Package ' + (i + 1) + ' is here' : 'Waiting for package ' + (i + 1))}><path class="bx" d="M5 14h22v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z"/><path class="bx" d="M3 9h26v5H3Z"/><path class="rb" d="M16 9v20M16 9C13 3 7 3 8 6.500 8.700 9 13 9 16 9ZM16 9c3-6 9-6 8-2.500C23.300 9 19 9 16 9Z"/></svg>`).join('')}</div>${each > 1 ? `<p class="hint">Each gift is ${each} packages.</p>` : ''}`;
    },
    /* layers that grow through the year: cum[day] = [six totals so far]; now = today's place in the year */
    stack(W, cum, now, col) {
      const H = 210, L = 32, b = 24, T = 12, x = d => L + (W - L - 4) * d / 364, y = v => H - b - (H - b - T) * v / 365, last = cum.length - 1, ds = [...new Set([...Array.from({ length: Math.ceil((last + 1) / 7) }, (_, i) => i * 7), now, last])].filter(d => d <= last).sort((p, q) => p - q), low = (d, k) => cum[d].slice(0, k).reduce((p, q) => p + q, 0);
      let s = [0, 100, 200, 300, 365].map(v => `<line x1="${L}" x2="${W}" y1="${f(y(v))}" y2="${f(y(v))}" stroke="var(--line)"/><text x="${L - 7}" y="${f(y(v) + 4)}" text-anchor="end">${v}</text>`).join('') + 'JFMAMJJASOND'.split('').map((m, i) => `<text x="${f(x((i + .5) * 30.4))}" y="${H - 6}" text-anchor="middle">${m}</text>`).join('');
      col.forEach((c, k) => { if (cum[last][k]) s += `<path d="M${ds.map(d => f(x(d)) + ' ' + f(y(low(d, k + 1)))).join('L')}L${ds.slice().reverse().map(d => f(x(d)) + ' ' + f(y(low(d, k)))).join('L')}Z" fill="${c}" stroke="var(--row)" stroke-width="1"/>` });
      const t = low(last, 6); s += `<line x1="${f(x(now))}" x2="${f(x(now))}" y1="${T}" y2="${H - b}" stroke="var(--mute)" stroke-dasharray="3 5"/><circle cx="${f(x(last))}" cy="${f(y(t))}" r="5.500" fill="var(--row)" stroke="var(--g1)" stroke-width="2.500"/>`;
      return svg(W, H, s, `Little goals adding up through the year: ${t}`);
    },
    /* the way to a big goal: n steps, done(i) says if step i is finished, next is the one to do now */
    path(n, done, next) {
      if (n < 2) return '';
      const X = i => 18 + 264 * i / (n - 1), Y = i => 30 + 11 * Math.sin(i * 1.9 + .6), r = n > 8 ? 9 : 12, d = k => Array.from({ length: k }, (_, i) => i ? `C${f((X(i - 1) + X(i)) / 2)} ${f(Y(i - 1))} ${f((X(i - 1) + X(i)) / 2)} ${f(Y(i))} ${f(X(i))} ${f(Y(i))}` : `M${f(X(0))} ${f(Y(0))}`).join(''), till = next < 0 ? n : next + 1;
      return `<svg class="gr way" viewBox="0 0 300 60" role="img" aria-label="${next < 0 ? n : next} of ${n} steps done"><path d="${d(n)}" fill="none" stroke="var(--line)" stroke-width="3"/><path d="${d(till)}" fill="none" stroke="var(--g1)" stroke-width="3"/>${Array.from({ length: n }, (_, i) => `<circle cx="${f(X(i))}" cy="${f(Y(i))}" r="${r}" fill="${done(i) ? 'var(--g1)' : 'var(--row)'}" stroke="${done(i) || i === next ? 'var(--g1)' : 'var(--line)'}" stroke-width="2.500"/>` + (done(i) ? `<path d="M${f(X(i) - 4.5)} ${f(Y(i) + .5)}l3 3.200 6-6.500" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>` : `<text x="${f(X(i))}" y="${f(Y(i) + 4)}" text-anchor="middle">${i + 1}</text>`)).join('')}</svg>`;
    },
    key: l => `<ul class="ky">${l.map(x => `<li><i style="background:${x.c}"></i><span>${e(x.n)}</span><b>${e(x.t)}</b></li>`).join('')}</ul>`,
  };
})();
