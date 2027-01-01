/* The picture at the top of My year: 365 little candies, one for each day, that fly in with goals on them and settle into "2027".
   Done days keep their color. It is only a drawing: the goals themselves are in plans.js and what has been done is in planner.js. */
const YEAR = (() => {
  const A = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', P = '00300400500f00g00h02102202302402502d02e02f02g02h04004104204304404b04c04d04e04f04g04h06006106206b06c06d06e06f06g06h08008108a08b08c08f08g08h0a00a10a90aa0ab0af0ag0ah0c00c10c20c30c70c80c90ca0cf0cg0ch0e00e10e20e30e40e50e60e70e80e90ea0ef0eg0eh0g20g30g40g50g60g70g80gf0gg0gh0i20i40i50i60if0ig0ih0q50q70q80q90qa0qb0qd0s30s40s50s60s70s80s90sa0sb0sc0sd0se0sf0u10u20u30u40u50u60u70u80u90ua0ub0uc0ud0ue0uf0ug0w00w10w20w40we0wf0wg0wh0y00y10y20yf0yg0yh0A00A10Ag0Ah0C00C10C20Cf0Cg0Ch0E00E10E20E30E50Eb0Ed0Ee0Ef0Eg0Eh0G10G20G30G40G50G60G70G80G90Ga0Gb0Gc0Gd0Ge0Gf0Gg0I20I30I40I50I60I70I80I90Ia0Ib0Ic0Id0Ie0K60K80Ka0Kc0S30S40S50Sf0Sg0Sh0U10U20U30U40U50Ud0Ue0Uf0Ug0Uh0W10W20W30W40W50Wc0Wd0We0Wf0Wg0Wh0Y00Y10Y20Yb0Yc0Yd0Ye0Yf0Yg0Yh10010110210a10b10c10f10g10h12012112912a12b12f12g12h14014114214914a14f14g14h16016116216316516716816916a16f16g16h18118218318418518618718818f18g18h1a21a31a41a51a61a71a81af1ag1ah1i11k01k11k21m01m11m21o01o11o21od1oe1of1og1oh1q01q11q21q91qb1qc1qd1qe1qf1qg1qh1s01s11s21s71s81s91sa1sb1sc1sd1se1sg1u01u11u21u51u61u71u81u91ua1uc1w01w11w21w51w61w71w81y01y11y21y31y41y51y61A01A11A21A31A41C01C11C2';   // three letters for each candy: across (two), down (one)
  const at = Array.from({ length: 365 }, (_, i) => [A.indexOf(P[i * 3]) * 62 + A.indexOf(P[i * 3 + 1]), A.indexOf(P[i * 3 + 2])]), GW = 100, GH = 17;
  const COL = ['#e0567f', '#e0a445', '#6f9be0', '#f0a3bd', '#55b48e', '#ac8ce0'], TUN = ['#c93f68', '#e0567f', '#ea7d9d', '#f0a3bd', '#e7b877', '#cf9a4f'];
  const WORDS = ['drink water', 'read 10 pages', 'film a clip', 'call mom', 'go outside', 'say thanks', 'tidy desk', 'study 10 min', 'stretch', 'save $2', 'journal', 'pitch a brand', 'sleep early', 'make bed', 'be kind', 'try again'];
  const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  let cv, cx, W = 0, H = 0, raf = 0, state = { done: [], now: -1 };
  const cache = {}, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (h, k, t) => `rgb(${rgb(h).map(v => Math.round(v + (t - v) * k)).join()})`;
  function candy(c, w) {                                  // one shiny candy, drawn once and reused
    const k = c + '|' + (w || ''); if (cache[k]) return cache[k];
    const n = w ? 132 : 64, o = document.createElement('canvas'); o.width = o.height = n;
    const g = o.getContext('2d'), r = n / 2 - 2, G = g.createRadialGradient(n * .38, n * .3, n * .04, n / 2, n / 2, r);
    G.addColorStop(0, mix(c, .62, 255)); G.addColorStop(.42, c); G.addColorStop(1, mix(c, .28, 40));
    g.fillStyle = G; g.beginPath(); g.arc(n / 2, n / 2, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(n * .37, n * .23, n * .13, n * .055, -.5, 0, 7); g.fill();
    if (w) {
      const l = w.split(' '), a = l.length > 2 ? [l[0], l.slice(1).join(' ')] : l;
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '600 23px Inter,system-ui,sans-serif';
      a.forEach((t, i) => g.fillText(t, n / 2, n / 2 + 8 + (i - (a.length - 1) / 2) * 25));
    }
    return cache[k] = o;
  }
  const spot = i => { const d = W / (GW / 2 + 4), top = (H - GH * d * .88) / 2; return [d * 2 + at[i][0] * d / 2, top + at[i][1] * d * .88, d * .96] };
  const put = (c, x, y, d, sx = 1, w = '') => { const q = d * Math.max(.1, Math.abs(sx)); cx.drawImage(candy(c, w), x - q / 2, y - d / 2, q, d) };
  const wait = (x, y, d) => { cx.fillStyle = 'rgba(253,241,239,.2)'; cx.beginPath(); cx.arc(x, y, d * .44, 0, 7); cx.fill() };
  const isDone = a => a != null && a >= 0;
  function rest() {                                       // the finished picture: done days shine, the others wait
    cx.clearRect(0, 0, W, H);
    for (let i = 0; i < 365; i++) {
      const [x, y, d] = spot(i), a = state.done[i];
      if (isDone(a)) put(COL[a], x, y, d); else wait(x, y, d);
      if (i === state.now) { cx.strokeStyle = '#fdf1ef'; cx.lineWidth = Math.max(1.5, d * .13); cx.beginPath(); cx.arc(x, y, d * .5, 0, 7); cx.stroke() }
    }
  }
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, clamp = t => Math.max(0, Math.min(1, t));
  function frame(t, say) {
    cx.clearRect(0, 0, W, H);
    const zoom = 3.4 - 2.4 * ease(clamp(t / 1500)), turn = t / 2600, fade = clamp((t - 3150) / 450);
    for (let i = 364; i >= 0; i--) {
      const a = i * 2.39996 + turn, far = Math.sqrt(i + 3), r = far * W * .0262 * zoom, d = (W * .036 + far * W * .0011) * zoom, x0 = W / 2 + Math.cos(a) * r, y0 = H / 2 + Math.sin(a) * r * .74;
      const k = ease(clamp((t - 1500 - i * 2.2) / 800)), [x1, y1, d1] = spot(i), x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * H * .12, D = d + (d1 - d) * k;
      if (x < -D || x > W + D || y < -D || y > H + D) continue;
      const c = TUN[Math.min(5, Math.floor(i / 61))];
      if (k < 1) { put(c, x, y, D, k > 0 ? Math.cos(k * Math.PI * 4) : 1, D > 25 && k < .2 ? WORDS[i * 7 % WORDS.length] : ''); continue }
      if (fade < 1) { cx.globalAlpha = 1 - fade; put(c, x, y, D) }
      if (fade) { cx.globalAlpha = fade; if (isDone(state.done[i])) put(COL[state.done[i]], x, y, D); else wait(x, y, D) }
      cx.globalAlpha = 1;
    }
    say?.(Math.round(365 * ease(clamp(t / 2300))));
  }
  return {
    COL,
    set(s) { state = s; if (cv && !raf) rest() },
    fit(el) {
      const w = el?.clientWidth; if (!w || el === cv && w === W) return;
      const s = Math.min(3, devicePixelRatio || 1); cancelAnimationFrame(raf); raf = 0; cv = el; W = w; H = Math.round(w * .42);
      cv.width = W * s; cv.height = H * s; cv.style.height = H + 'px'; cx = cv.getContext('2d'); cx.setTransform(s, 0, 0, s, 0, 0); rest();
    },
    play(say, end) {
      if (!cv || still()) return end?.();
      cancelAnimationFrame(raf); let t0 = 0;
      const go = t => { t0 ||= t; const q = t - t0; if (!cv.isConnected) return void (raf = 0); if (q > 3650) { raf = 0; rest(); return end?.() } frame(q, say); raf = requestAnimationFrame(go) };
      raf = requestAnimationFrame(go);
    },
  };
})();
