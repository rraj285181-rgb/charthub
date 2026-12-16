    // =========================================================
    // COMPLETE 108 TRADINGVIEW INDICATORS ENGINE & REGISTRY
    // =========================================================
    (function initProIndicatorsLibrary() {
      const emaArr = (vals, p) => {
        const k = 2 / (p + 1), out = new Array(vals.length).fill(null);
        let prev = null;
        for (let i = 0; i < vals.length; i++) {
          const v = vals[i]; if (v === null || v === undefined || !Number.isFinite(v)) continue;
          prev = prev === null ? v : (v * k + prev * (1 - k));
          out[i] = prev;
        }
        return out;
      };
      const smaArr = (vals, p) => vals.map((_, i) => {
        if (i < p - 1) return null;
        let s = 0, cnt = 0;
        for (let j = i - p + 1; j <= i; j++) if (vals[j] !== null && Number.isFinite(vals[j])) { s += vals[j]; cnt++; }
        return cnt === p ? s / p : null;
      });
      const wmaArr = (vals, p) => vals.map((_, i) => {
        if (i < p - 1) return null;
        let num = 0, den = 0;
        for (let j = 0; j < p; j++) {
          const v = vals[i - p + 1 + j];
          if (v === null || !Number.isFinite(v)) return null;
          num += v * (j + 1); den += (j + 1);
        }
        return num / den;
      });
      const smmaArr = (vals, p) => {
        const out = new Array(vals.length).fill(null);
        let prev = null;
        for (let i = 0; i < vals.length; i++) {
          const v = vals[i]; if (v === null || !Number.isFinite(v)) continue;
          prev = prev === null ? v : ((prev * (p - 1) + v) / p);
          out[i] = prev;
        }
        return out;
      };
      const linRegArr = (vals, p, mode = 'val') => vals.map((_, i) => {
        if (i < p - 1) return null;
        let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
        for (let j = 0; j < p; j++) {
          const x = j, y = vals[i - p + 1 + j];
          if (!Number.isFinite(y)) return null;
          sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y;
        }
        const denom = (p * sxx - sx * sx) || 1e-9;
        const slope = (p * sxy - sx * sy) / denom;
        const intercept = (sy - slope * sx) / p;
        if (mode === 'slope') return slope;
        if (mode === 'corr') {
          const d2 = Math.sqrt(Math.max(1e-12, (p * sxx - sx * sx) * (p * syy - sy * sy)));
          return (p * sxy - sx * sy) / d2;
        }
        if (mode === 'stderr') {
          let sse = 0;
          for (let j = 0; j < p; j++) { const e = vals[i - p + 1 + j] - (intercept + slope * j); sse += e * e; }
          return Math.sqrt(sse / Math.max(1, p - 2));
        }
        return intercept + slope * (p - 1);
      });
      const stdArr = (vals, p) => vals.map((_, i) => {
        if (i < p - 1) return null;
        let s = 0; for (let j = i - p + 1; j <= i; j++) s += vals[j];
        const m = s / p; let v = 0;
        for (let j = i - p + 1; j <= i; j++) v += Math.pow(vals[j] - m, 2);
        return Math.sqrt(v / p);
      });
      const rocArr = (vals, p) => vals.map((v, i) => (i >= p && vals[i - p]) ? ((v - vals[i - p]) / vals[i - p]) * 100 : null);
      const rsiFromVals = (vals, p) => {
        const out = new Array(vals.length).fill(null);
        let ag = 0, al = 0;
        for (let i = 1; i < vals.length; i++) {
          const chg = vals[i] - vals[i - 1];
          const g = chg > 0 ? chg : 0, l = chg < 0 ? -chg : 0;
          if (i <= p) { ag += g; al += l; if (i === p) { ag /= p; al /= p; out[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al); } }
          else { ag = (ag * (p - 1) + g) / p; al = (al * (p - 1) + l) / p; out[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al); }
        }
        return out;
      };
      const trArr = (c) => c.map((x, i) => i === 0 ? (x[2] - x[3]) : Math.max(x[2] - x[3], Math.abs(x[2] - c[i - 1][4]), Math.abs(x[3] - c[i - 1][4])));

      const O = (c) => c.map(x => x[1]), H = (c) => c.map(x => x[2]), L = (c) => c.map(x => x[3]), C = (c) => c.map(x => x[4]), V = (c) => c.map(x => x[5] || 0);
      const HL2 = (c) => c.map(x => (x[2] + x[3]) / 2);

      // Build all 86 additional indicators matching every user request
      const DEFS = [
        // --- Overlays ---
        { id: 'wk52', name: '52 Week High/Low', pane: 'overlay', calc: (c) => {
          const hi = [], lo = [], w = Math.min(252, c.length);
          for (let i = 0; i < c.length; i++) {
            let mx = -Infinity, mn = Infinity;
            for (let j = Math.max(0, i - w + 1); j <= i; j++) { mx = Math.max(mx, c[j][2]); mn = Math.min(mn, c[j][3]); }
            hi.push(mx); lo.push(mn);
          }
          return { lines: [{ data: hi, color: '#10b981', width: 1.3 }, { data: lo, color: '#f43f5e', width: 1.3 }] };
        }},
        { id: 'alma', name: 'Arnaud Legoux Moving Average', pane: 'overlay', calc: (c) => {
          const cls = C(c), w = 9, off = 0.85, sig = 6, m = off * (w - 1), s = w / sig;
          const out = cls.map((_, i) => {
            if (i < w - 1) return null;
            let num = 0, den = 0;
            for (let j = 0; j < w; j++) { const wt = Math.exp(-Math.pow(j - m, 2) / (2 * s * s)); num += cls[i - w + 1 + j] * wt; den += wt; }
            return num / den;
          });
          return { lines: [{ data: out, color: '#38bdf8', width: 1.8 }] };
        }},
        { id: 'avgprice', name: 'Average Price', pane: 'overlay', calc: (c) => ({ lines: [{ data: c.map(x => (x[1] + x[2] + x[3] + x[4]) / 4), color: '#f59e0b', width: 1.4 }] }) },
        { id: 'ckstop', name: 'Chande Kroll Stop', pane: 'overlay', calc: (c) => {
          const atr = typeof calcATR === 'function' ? calcATR(c, 10) : smmaArr(trArr(c), 10);
          const lStop = [], sStop = [];
          for (let i = 0; i < c.length; i++) {
            if (i < 18 || atr[i] === null) { lStop.push(null); sStop.push(null); continue; }
            let hh = -Infinity, ll = Infinity;
            for (let j = i - 9; j <= i; j++) { hh = Math.max(hh, c[j][2]); ll = Math.min(ll, c[j][3]); }
            lStop.push(ll + atr[i]); sStop.push(hh - atr[i]);
          }
          return { lines: [{ data: lStop, color: '#10b981', width: 1.4 }, { data: sStop, color: '#f43f5e', width: 1.4 }] };
        }},
        { id: 'cpr', name: 'Daily Central Pivot Range (CPR)', pane: 'overlay', calc: (c) => {
          if (c.length < 2) return {};
          const pv = typeof calcPivots === 'function' ? calcPivots(c, 15) : null;
          if (!pv) return {};
          const bc = (pv.r1 + pv.s1) / 2 - (pv.r1 - pv.pp) * 0.5;
          const pp = pv.pp, tc = 2 * pp - bc;
          return { hlines: [{ val: tc, label: 'CPR TC', color: '#38bdf8' }, { val: pp, label: 'CPR PP', color: '#f59e0b' }, { val: bc, label: 'CPR BC', color: '#a855f7' }] };
        }},
        { id: 'dema', name: 'Double EMA', pane: 'overlay', calc: (c) => {
          const e1 = emaArr(C(c), 20), e2 = emaArr(e1, 20);
          return { lines: [{ data: e1.map((v, i) => (v !== null && e2[i] !== null) ? 2 * v - e2[i] : null), color: '#22d3ee', width: 1.7 }] };
        }},
        { id: 'emacross', name: 'EMA Cross', pane: 'overlay', calc: (c) => {
          const e9 = emaArr(C(c), 9), e21 = emaArr(C(c), 21), mk = [];
          for (let i = 1; i < c.length; i++) {
            if (e9[i - 1] <= e21[i - 1] && e9[i] > e21[i]) mk.push({ idx: i, price: c[i][3], text: '▲', color: '#10b981', up: true });
            if (e9[i - 1] >= e21[i - 1] && e9[i] < e21[i]) mk.push({ idx: i, price: c[i][2], text: '▼', color: '#f43f5e', up: false });
          }
          return { lines: [{ data: e9, color: '#38bdf8', width: 1.5 }, { data: e21, color: '#f59e0b', width: 1.5 }], markers: mk };
        }},
        { id: 'envelopes', name: 'Envelopes', pane: 'overlay', calc: (c) => {
          const m = smaArr(C(c), 20);
          return { lines: [{ data: m.map(v => v ? v * 1.025 : null), color: '#0ea5e9', width: 1.2 }, { data: m, color: '#94a3b8', width: 1 }, { data: m.map(v => v ? v * 0.975 : null), color: '#0ea5e9', width: 1.2 }] };
        }},
        { id: 'gmma', name: 'Guppy Multiple Moving Average', pane: 'overlay', calc: (c) => {
          const cls = C(c), s = [3, 5, 8, 10, 12, 15].map(p => ({ data: emaArr(cls, p), color: '#38bdf8', width: 1 }));
          const l = [30, 35, 40, 45, 50, 60].map(p => ({ data: emaArr(cls, p), color: '#f97316', width: 1 }));
          return { lines: [...s, ...l] };
        }},
        { id: 'hma', name: 'Hull Moving Average', pane: 'overlay', calc: (c) => {
          const cls = C(c), p = 16, w1 = wmaArr(cls, 8), w2 = wmaArr(cls, 16);
          const diff = w1.map((v, i) => (v !== null && w2[i] !== null) ? 2 * v - w2[i] : null);
          return { lines: [{ data: wmaArr(diff, 4), color: '#22c55e', width: 2 }] };
        }},
        { id: 'lsma', name: 'Least Squares Moving Average', pane: 'overlay', calc: (c) => ({ lines: [{ data: linRegArr(C(c), 25), color: '#e879f9', width: 1.7 }] }) },
        { id: 'linreg_curve', name: 'Linear Regression Curve', pane: 'overlay', calc: (c) => ({ lines: [{ data: linRegArr(C(c), 14), color: '#fbbf24', width: 1.7 }] }) },
        { id: 'macross', name: 'MA Cross', pane: 'overlay', calc: (c) => {
          const s9 = smaArr(C(c), 9), s21 = smaArr(C(c), 21), mk = [];
          for (let i = 1; i < c.length; i++) if (s9[i - 1] !== null && s21[i - 1] !== null) {
            if (s9[i - 1] <= s21[i - 1] && s9[i] > s21[i]) mk.push({ idx: i, price: c[i][3], text: '▲', color: '#10b981', up: true });
            if (s9[i - 1] >= s21[i - 1] && s9[i] < s21[i]) mk.push({ idx: i, price: c[i][2], text: '▼', color: '#f43f5e', up: false });
          }
          return { lines: [{ data: s9, color: '#22c55e', width: 1.5 }, { data: s21, color: '#ef4444', width: 1.5 }], markers: mk };
        }},
        { id: 'maemacross', name: 'MA with EMA Cross', pane: 'overlay', calc: (c) => {
          const s20 = smaArr(C(c), 20), e20 = emaArr(C(c), 20), mk = [];
          for (let i = 1; i < c.length; i++) if (s20[i - 1] !== null) {
            if (e20[i - 1] <= s20[i - 1] && e20[i] > s20[i]) mk.push({ idx: i, price: c[i][3], text: '▲', color: '#10b981', up: true });
            if (e20[i - 1] >= s20[i - 1] && e20[i] < s20[i]) mk.push({ idx: i, price: c[i][2], text: '▼', color: '#f43f5e', up: false });
          }
          return { lines: [{ data: s20, color: '#3b82f6', width: 1.5 }, { data: e20, color: '#f59e0b', width: 1.5 }], markers: mk };
        }},
        { id: 'mcginley', name: 'McGinley Dynamic', pane: 'overlay', calc: (c) => {
          const out = [c[0][4]];
          for (let i = 1; i < c.length; i++) {
            const p = out[i - 1] || c[i][4];
            const ratio = Math.max(0.2, Math.min(5, c[i][4] / (p || 1)));
            out.push(p + (c[i][4] - p) / (14 * Math.pow(ratio, 4)));
          }
          return { lines: [{ data: out, color: '#f472b6', width: 1.8 }] };
        }},
        { id: 'medprice', name: 'Median Price', pane: 'overlay', calc: (c) => ({ lines: [{ data: HL2(c), color: '#06b6d4', width: 1.4 }] }) },
        { id: 'kama', name: 'Moving Average Adaptive', pane: 'overlay', calc: (c) => {
          const cls = C(c), out = new Array(cls.length).fill(null); out[9] = cls[9];
          for (let i = 10; i < cls.length; i++) {
            const chg = Math.abs(cls[i] - cls[i - 10]); let vol = 0;
            for (let j = i - 9; j <= i; j++) vol += Math.abs(cls[j] - cls[j - 1]);
            const er = vol ? chg / vol : 0, sc = Math.pow(er * (2 / 3 - 2 / 31) + 2 / 31, 2);
            out[i] = out[i - 1] + sc * (cls[i] - out[i - 1]);
          }
          return { lines: [{ data: out, color: '#a78bfa', width: 1.8 }] };
        }},
        { id: 'machannel', name: 'Moving Average Channel', pane: 'overlay', calc: (c) => ({ lines: [{ data: smaArr(H(c), 20), color: '#10b981', width: 1.3 }, { data: smaArr(L(c), 20), color: '#f43f5e', width: 1.3 }] }) },
        { id: 'madouble', name: 'Moving Average Double', pane: 'overlay', calc: (c) => ({ lines: [{ data: smaArr(C(c), 10), color: '#38bdf8', width: 1.4 }, { data: smaArr(C(c), 30), color: '#f59e0b', width: 1.6 }] }) },
        { id: 'mahamming', name: 'Moving Average Hamming', pane: 'overlay', calc: (c) => {
          const cls = C(c), p = 20;
          const out = cls.map((_, i) => {
            if (i < p - 1) return null;
            let num = 0, den = 0;
            for (let j = 0; j < p; j++) { const w = 0.54 - 0.46 * Math.cos((2 * Math.PI * j) / (p - 1)); num += cls[i - p + 1 + j] * w; den += w; }
            return num / den;
          });
          return { lines: [{ data: out, color: '#2dd4bf', width: 1.7 }] };
        }},
        { id: 'mamultiple', name: 'Moving Average Multiple', pane: 'overlay', calc: (c) => {
          const cls = C(c), clrs = ['#38bdf8', '#22c55e', '#f59e0b', '#f97316', '#e11d48'];
          return { lines: [10, 20, 50, 100, 200].map((p, idx) => ({ data: emaArr(cls, p), color: clrs[idx], width: 1.3 })) };
        }},
        { id: 'matriple', name: 'Moving Average Triple', pane: 'overlay', calc: (c) => {
          const cls = C(c), clrs = ['#38bdf8', '#a855f7', '#f59e0b'];
          return { lines: [9, 21, 55].map((p, idx) => ({ data: emaArr(cls, p), color: clrs[idx], width: 1.5 })) };
        }},
        { id: 'wma', name: 'Moving Average Weighted', pane: 'overlay', calc: (c) => ({ lines: [{ data: wmaArr(C(c), 20), color: '#fb923c', width: 1.7 }] }) },
        { id: 'pricechan', name: 'Price Channel', pane: 'overlay', calc: (c) => {
          const p = 20, hi = c.map((_, i) => i < p ? null : Math.max(...c.slice(i - p, i).map(x => x[2]))), lo = c.map((_, i) => i < p ? null : Math.min(...c.slice(i - p, i).map(x => x[3])));
          return { lines: [{ data: hi, color: '#0ea5e9', width: 1.3 }, { data: lo, color: '#0ea5e9', width: 1.3 }] };
        }},
        { id: 'smma', name: 'Smoothed Moving Average', pane: 'overlay', calc: (c) => ({ lines: [{ data: smmaArr(C(c), 14), color: '#c084fc', width: 1.7 }] }) },
        { id: 'stderr_bands', name: 'Standard Error Bands', pane: 'overlay', calc: (c) => {
          const cls = C(c), lr = linRegArr(cls, 21), se = linRegArr(cls, 21, 'stderr');
          return { lines: [{ data: lr.map((v, i) => v !== null ? v + 2 * se[i] : null), color: '#38bdf8', width: 1.2 }, { data: lr, color: '#94a3b8', width: 1 }, { data: lr.map((v, i) => v !== null ? v - 2 * se[i] : null), color: '#38bdf8', width: 1.2 }] };
        }},
        { id: 'tema', name: 'Triple EMA', pane: 'overlay', calc: (c) => {
          const e1 = emaArr(C(c), 20), e2 = emaArr(e1, 20), e3 = emaArr(e2, 20);
          return { lines: [{ data: e1.map((v, i) => (v !== null && e2[i] !== null && e3[i] !== null) ? 3 * v - 3 * e2[i] + e3[i] : null), color: '#4ade80', width: 1.8 }] };
        }},
        { id: 'typprice', name: 'Typical Price', pane: 'overlay', calc: (c) => ({ lines: [{ data: c.map(x => (x[2] + x[3] + x[4]) / 3), color: '#facc15', width: 1.4 }] }) },
        { id: 'vwma', name: 'VWMA', pane: 'overlay', calc: (c) => {
          const p = 20;
          const out = c.map((_, i) => {
            if (i < p - 1) return null;
            let pv = 0, vv = 0;
            for (let j = i - p + 1; j <= i; j++) { const v = c[j][5] || 1; pv += c[j][4] * v; vv += v; }
            return pv / (vv || 1);
          });
          return { lines: [{ data: out, color: '#14b8a6', width: 1.8 }] };
        }},
        { id: 'vp_fixed', name: 'Volume Profile Fixed Range', pane: 'overlay', calc: (c) => {
          const s = Math.max(0, c.length - 120), e = c.length - 1;
          return { vpFixed: typeof calcVolumeProfile === 'function' ? calcVolumeProfile(c, s, e, 24) : null };
        }},
        { id: 'alligator', name: 'Williams Alligator', pane: 'overlay', calc: (c) => {
          const hl = HL2(c), shift = (arr, s) => arr.map((_, i) => i >= s ? arr[i - s] : null);
          return { lines: [{ data: shift(smmaArr(hl, 13), 8), color: '#3b82f6', width: 1.5 }, { data: shift(smmaArr(hl, 8), 5), color: '#ef4444', width: 1.5 }, { data: shift(smmaArr(hl, 5), 3), color: '#22c55e', width: 1.5 }] };
        }},
        { id: 'fractal', name: 'Williams Fractal', pane: 'overlay', calc: (c) => {
          const mk = [];
          for (let i = 2; i < c.length - 2; i++) {
            if (c[i][2] > c[i - 1][2] && c[i][2] > c[i - 2][2] && c[i][2] > c[i + 1][2] && c[i][2] > c[i + 2][2]) mk.push({ idx: i, price: c[i][2], text: '▼', color: '#f43f5e', up: false });
            if (c[i][3] < c[i - 1][3] && c[i][3] < c[i - 2][3] && c[i][3] < c[i + 1][3] && c[i][3] < c[i + 2][3]) mk.push({ idx: i, price: c[i][3], text: '▲', color: '#10b981', up: true });
          }
          return { markers: mk };
        }},
        { id: 'zigzag', name: 'Zig Zag', pane: 'overlay', calc: (c) => {
          if (c.length < 5) return {};
          const dev = 0.025, pts = [{ idx: 0, price: c[0][4] }];
          let dir = 0, extIdx = 0, extP = c[0][4];
          for (let i = 1; i < c.length; i++) {
            const hi = c[i][2], lo = c[i][3];
            if (dir >= 0) {
              if (hi >= extP) { extP = hi; extIdx = i; }
              else if ((extP - lo) / extP >= dev) { pts.push({ idx: extIdx, price: extP }); dir = -1; extP = lo; extIdx = i; }
            }
            if (dir <= 0) {
              if (lo <= extP) { extP = lo; extIdx = i; }
              else if ((hi - extP) / extP >= dev) { pts.push({ idx: extIdx, price: extP }); dir = 1; extP = hi; extIdx = i; }
            }
          }
          pts.push({ idx: extIdx, price: extP });
          return { zigzag: pts };
        }},

        // --- Sub-Panes ---
        { id: 'ao', name: 'Awesome Oscillator', pane: 'sub', zero: true, calc: (c) => {
          const hl = HL2(c), s5 = smaArr(hl, 5), s34 = smaArr(hl, 34);
          return { hist: s5.map((v, i) => (v !== null && s34[i] !== null) ? v - s34[i] : null), label: 'AO(5,34)' };
        }},
        { id: 'ac', name: 'Accelerator Oscillator', pane: 'sub', zero: true, calc: (c) => {
          const hl = HL2(c), s5 = smaArr(hl, 5), s34 = smaArr(hl, 34), ao = s5.map((v, i) => (v !== null && s34[i] !== null) ? v - s34[i] : null);
          const aoS = smaArr(ao, 5);
          return { hist: ao.map((v, i) => (v !== null && aoS[i] !== null) ? v - aoS[i] : null), label: 'AC(5,34)' };
        }},
        { id: 'adl', name: 'Accumulation/Distribution', pane: 'sub', calc: (c) => {
          let cur = 0;
          const arr = c.map(x => { const r = (x[2] - x[3]) || 1e-9; cur += (((x[4] - x[3]) - (x[2] - x[4])) / r) * (x[5] || 1); return cur; });
          return { lines: [{ data: arr, color: '#38bdf8' }], label: 'A/D' };
        }},
        { id: 'asi', name: 'Accumulative Swing Index', pane: 'sub', calc: (c) => {
          let asi = 0; const out = [0];
          for (let i = 1; i < c.length; i++) {
            const C1 = c[i - 1][4], O1 = c[i - 1][1], H2 = c[i][2], L2 = c[i][3], C2 = c[i][4], O2 = c[i][1];
            const K = Math.max(Math.abs(H2 - C1), Math.abs(L2 - C1));
            const R = (H2 - L2) + 0.5 * Math.abs(C1 - O1) + 0.25 * Math.abs(C2 - O2) || 1;
            const si = 50 * ((C2 - C1 + 0.5 * (C2 - O2) + 0.25 * (C1 - O1)) / R) * (K / Math.max(1e-6, H2 - L2));
            asi += si; out.push(asi);
          }
          return { lines: [{ data: out, color: '#a855f7' }], label: 'ASI' };
        }},
        { id: 'ad_line', name: 'Advance/Decline', pane: 'sub', zero: true, calc: (c) => {
          let cur = 0; return { lines: [{ data: c.map(x => { cur += x[4] >= x[1] ? 1 : -1; return cur; }), color: '#10b981' }], label: 'Advance/Decline' };
        }},
        { id: 'aroon', name: 'Aroon', pane: 'sub', bounds: [0, 100], guides: [30, 70], calc: (c) => {
          const p = 14, up = [], dn = [];
          for (let i = 0; i < c.length; i++) {
            if (i < p) { up.push(null); dn.push(null); continue; }
            let hiI = i, loI = i;
            for (let j = i - p; j <= i; j++) { if (c[j][2] > c[hiI][2]) hiI = j; if (c[j][3] < c[loI][3]) loI = j; }
            up.push(((p - (i - hiI)) / p) * 100); dn.push(((p - (i - loI)) / p) * 100);
          }
          return { lines: [{ data: up, color: '#10b981' }, { data: dn, color: '#f43f5e' }], label: 'Aroon(14)' };
        }},
        { id: 'bop', name: 'Balance of Power', pane: 'sub', bounds: [-1, 1], zero: true, calc: (c) => ({ hist: c.map(x => (x[4] - x[1]) / ((x[2] - x[3]) || 1e-9)), label: 'BOP' }) },
        { id: 'bb_pctb', name: 'Bollinger Bands %B', pane: 'sub', guides: [0, 1], calc: (c) => {
          const bb = calcBollinger(c, 20, 2);
          return { lines: [{ data: c.map((x, i) => bb.upper[i] !== null ? (x[4] - bb.lower[i]) / ((bb.upper[i] - bb.lower[i]) || 1e-9) : null), color: '#38bdf8' }], label: 'BB %B(20,2)' };
        }},
        { id: 'bb_width', name: 'Bollinger Bands Width', pane: 'sub', calc: (c) => {
          const bb = calcBollinger(c, 20, 2);
          return { lines: [{ data: bb.mid.map((m, i) => (m && bb.upper[i] !== null) ? ((bb.upper[i] - bb.lower[i]) / m) * 100 : null), color: '#f59e0b' }], label: 'BBW%' };
        }},
        { id: 'chaikin_osc', name: 'Chaikin Oscillator', pane: 'sub', zero: true, calc: (c) => {
          let cur = 0; const adl = c.map(x => { cur += (((x[4] - x[3]) - (x[2] - x[4])) / ((x[2] - x[3]) || 1e-9)) * (x[5] || 1); return cur; });
          const e3 = emaArr(adl, 3), e10 = emaArr(adl, 10);
          return { lines: [{ data: e3.map((v, i) => (v !== null && e10[i] !== null) ? v - e10[i] : null), color: '#22c55e' }], label: 'Chaikin Osc(3,10)' };
        }},
        { id: 'chaikin_vol', name: 'Chaikin Volatility', pane: 'sub', zero: true, calc: (c) => ({ lines: [{ data: rocArr(emaArr(c.map(x => x[2] - x[3]), 10), 10), color: '#f43f5e' }], label: 'Chaikin Vol%' }) },
        { id: 'cmo', name: 'Chande Momentum Oscillator', pane: 'sub', bounds: [-100, 100], guides: [-50, 50], calc: (c) => {
          const cls = C(c), p = 9;
          const out = cls.map((_, i) => {
            if (i < p) return null;
            let su = 0, sd = 0;
            for (let j = i - p + 1; j <= i; j++) { const d = cls[j] - cls[j - 1]; if (d > 0) su += d; else sd -= d; }
            return (su + sd) ? ((su - sd) / (su + sd)) * 100 : 0;
          });
          return { lines: [{ data: out, color: '#38bdf8' }], label: 'CMO(9)' };
        }},
        { id: 'chopzone', name: 'Chop Zone', pane: 'sub', bounds: [-1.2, 1.2], zero: true, calc: (c) => {
          const e34 = emaArr(C(c), 34);
          return { hist: e34.map((v, i) => (i > 0 && v && e34[i - 1]) ? Math.max(-1, Math.min(1, ((v - e34[i - 1]) / e34[i - 1]) * 400)) : 0), label: 'Chop Zone' };
        }},
        { id: 'chop', name: 'Choppiness Index', pane: 'sub', bounds: [0, 100], guides: [38.2, 61.8], calc: (c) => {
          const tr = trArr(c), p = 14;
          const out = c.map((_, i) => {
            if (i < p - 1) return null;
            let s = 0, hh = -Infinity, ll = Infinity;
            for (let j = i - p + 1; j <= i; j++) { s += tr[j]; hh = Math.max(hh, c[j][2]); ll = Math.min(ll, c[j][3]); }
            return hh > ll ? Math.min(100, Math.max(0, 100 * Math.log10(s / (hh - ll)) / Math.log10(p))) : 50;
          });
          return { lines: [{ data: out, color: '#eab308' }], label: 'CHOP(14)' };
        }},
        { id: 'crsi', name: 'Connors RSI', pane: 'sub', bounds: [0, 100], guides: [20, 80], calc: (c) => {
          const cls = C(c), r3 = rsiFromVals(cls, 3);
          const streak = [0]; for (let i = 1; i < cls.length; i++) streak.push(cls[i] > cls[i - 1] ? (streak[i - 1] > 0 ? streak[i - 1] + 1 : 1) : (cls[i] < cls[i - 1] ? (streak[i - 1] < 0 ? streak[i - 1] - 1 : -1) : 0));
          const sr = rsiFromVals(streak, 2);
          return { lines: [{ data: cls.map((_, i) => (r3[i] !== null && sr[i] !== null) ? (r3[i] + sr[i]) / 2 : null), color: '#ec4899' }], label: 'ConnorsRSI(3,2)' };
        }},
        { id: 'coppock', name: 'Coppock Curve', pane: 'sub', zero: true, calc: (c) => {
          const cls = C(c), r14 = rocArr(cls, 14), r11 = rocArr(cls, 11);
          const sum = cls.map((_, i) => (r14[i] !== null && r11[i] !== null) ? r14[i] + r11[i] : null);
          return { hist: wmaArr(sum, 10), label: 'Coppock(14,11,10)' };
        }},
        { id: 'corr_log', name: 'Correlation - Log', pane: 'sub', bounds: [-1, 1], zero: true, calc: (c) => {
          const lr = c.map((x, i) => (i > 0 && c[i - 1][4] > 0) ? Math.log(x[4] / c[i - 1][4]) : 0);
          return { lines: [{ data: linRegArr(lr, 20, 'corr'), color: '#38bdf8' }], label: 'Corr Log(20)' };
        }},
        { id: 'corr_coef', name: 'Correlation Coefficient', pane: 'sub', bounds: [-1, 1], zero: true, calc: (c) => ({ lines: [{ data: linRegArr(C(c), 20, 'corr'), color: '#a855f7' }], label: 'Corr Coef(20)' }) },
        { id: 'dpo', name: 'Detrended Price Oscillator', pane: 'sub', zero: true, calc: (c) => {
          const cls = C(c), sm = smaArr(cls, 20);
          return { lines: [{ data: cls.map((v, i) => (i >= 11 && sm[i] !== null) ? cls[i - 11] - sm[i] : null), color: '#14b8a6' }], label: 'DPO(20)' };
        }},
        { id: 'dmi', name: 'Directional Movement', pane: 'sub', bounds: [0, 65], calc: (c) => {
          const adx = calcADX(c, 14);
          return { lines: [{ data: adx.pdi, color: '#10b981' }, { data: adx.mdi, color: '#f43f5e' }, { data: adx.adx, color: '#e2e8f0' }], label: 'DMI(+DI/-DI/ADX)' };
        }},
        { id: 'eom', name: 'Ease Of Movement', pane: 'sub', zero: true, calc: (c) => {
          const raw = c.map((x, i) => {
            if (i === 0) return 0;
            const dm = ((x[2] + x[3]) - (c[i - 1][2] + c[i - 1][3])) / 2;
            const br = ((x[5] || 1) / 1e4) / ((x[2] - x[3]) || 1e-6);
            return dm / (br || 1);
          });
          return { lines: [{ data: smaArr(raw, 14), color: '#38bdf8' }], label: 'EOM(14)' };
        }},
        { id: 'efi', name: "Elder's Force Index", pane: 'sub', zero: true, calc: (c) => ({ lines: [{ data: emaArr(c.map((x, i) => i > 0 ? (x[4] - c[i - 1][4]) * (x[5] || 1) : 0), 13), color: '#f59e0b' }], label: 'EFI(13)' }) },
        { id: 'fisher', name: 'Fisher Transform', pane: 'sub', zero: true, calc: (c) => {
          const hl = HL2(c), f = [0], trig = [0]; let val = 0;
          for (let i = 1; i < c.length; i++) {
            let hh = -Infinity, ll = Infinity;
            for (let j = Math.max(0, i - 8); j <= i; j++) { hh = Math.max(hh, hl[j]); ll = Math.min(ll, hl[j]); }
            val = Math.max(-0.99, Math.min(0.99, 0.33 * 2 * (((hl[i] - ll) / ((hh - ll) || 1e-9)) - 0.5) + 0.67 * val));
            f.push(0.5 * Math.log((1 + val) / (1 - val)) + 0.5 * f[i - 1]); trig.push(f[i - 1]);
          }
          return { lines: [{ data: f, color: '#38bdf8' }, { data: trig, color: '#f43f5e' }], label: 'Fisher(9)' };
        }},
        { id: 'histvol', name: 'Historical Volatility', pane: 'sub', calc: (c) => {
          const lr = c.map((x, i) => (i > 0 && c[i - 1][4] > 0) ? Math.log(x[4] / c[i - 1][4]) : 0);
          return { lines: [{ data: stdArr(lr, 10).map(v => v !== null ? v * Math.sqrt(252) * 100 : null), color: '#fb7185' }], label: 'HV(10) %' };
        }},
        { id: 'kvo', name: 'Klinger Oscillator', pane: 'sub', zero: true, calc: (c) => {
          const vf = c.map((x, i) => (i > 0 ? ((x[2] + x[3] + x[4]) >= (c[i - 1][2] + c[i - 1][3] + c[i - 1][4]) ? 1 : -1) * (x[5] || 1) : 0));
          const kvo = emaArr(vf, 34).map((v, i) => v - emaArr(vf, 55)[i]);
          return { lines: [{ data: kvo, color: '#38bdf8' }, { data: emaArr(kvo, 13), color: '#f59e0b' }], label: 'KVO(34,55,13)' };
        }},
        { id: 'kst', name: 'Know Sure Thing', pane: 'sub', zero: true, calc: (c) => {
          const cls = C(c), r1 = smaArr(rocArr(cls, 10), 10), r2 = smaArr(rocArr(cls, 15), 10), r3 = smaArr(rocArr(cls, 20), 10), r4 = smaArr(rocArr(cls, 30), 15);
          const kst = cls.map((_, i) => (r1[i] !== null && r4[i] !== null) ? (r1[i] + 2 * r2[i] + 3 * r3[i] + 4 * r4[i]) : null);
          return { lines: [{ data: kst, color: '#22c55e' }, { data: smaArr(kst, 9), color: '#f43f5e' }], label: 'KST' };
        }},
        { id: 'lr_slope', name: 'Linear Regression Slope', pane: 'sub', zero: true, calc: (c) => ({ lines: [{ data: linRegArr(C(c), 14, 'slope'), color: '#fbbf24' }], label: 'LinReg Slope(14)' }) },
        { id: 'majrule', name: 'Majority Rule', pane: 'sub', bounds: [0, 100], guides: [50], calc: (c) => ({ lines: [{ data: smaArr(c.map((x, i) => (i > 0 && x[4] > c[i - 1][4]) ? 100 : 0), 14), color: '#38bdf8' }], label: 'Majority Rule(14)' }) },
        { id: 'mass', name: 'Mass Index', pane: 'sub', guides: [27], calc: (c) => {
          const e1 = emaArr(c.map(x => x[2] - x[3]), 9), e2 = emaArr(e1, 9);
          const ratio = e1.map((v, i) => (v && e2[i]) ? v / e2[i] : 1);
          return { lines: [{ data: smaArr(ratio, 25).map(v => v !== null ? v * 25 : null), color: '#f97316' }], label: 'Mass Index(25)' };
        }},
        { id: 'mom', name: 'Momentum', pane: 'sub', zero: true, calc: (c) => {
          const cls = C(c); return { lines: [{ data: cls.map((v, i) => i >= 10 ? v - cls[i - 10] : null), color: '#38bdf8' }], label: 'MOM(10)' };
        }},
        { id: 'mfi', name: 'Money Flow Index', pane: 'sub', bounds: [0, 100], guides: [20, 80], calc: (c) => {
          const tp = c.map(x => (x[2] + x[3] + x[4]) / 3), p = 14;
          const out = c.map((_, i) => {
            if (i < p) return null;
            let pos = 0, neg = 0;
            for (let j = i - p + 1; j <= i; j++) { const mf = tp[j] * (c[j][5] || 1); if (tp[j] >= tp[j - 1]) pos += mf; else neg += mf; }
            return neg === 0 ? 100 : 100 - 100 / (1 + pos / neg);
          });
          return { lines: [{ data: out, color: '#a855f7' }], label: 'MFI(14)' };
        }},
        { id: 'netvol', name: 'Net Volume', pane: 'sub', zero: true, calc: (c) => ({ hist: c.map(x => (x[4] >= x[1] ? 1 : -1) * (x[5] || 0)), label: 'Net Volume' }) },
        { id: 'ppo', name: 'Price Oscillator', pane: 'sub', zero: true, calc: (c) => {
          const e12 = emaArr(C(c), 12), e26 = emaArr(C(c), 26);
          const ppo = e12.map((v, i) => e26[i] ? ((v - e26[i]) / e26[i]) * 100 : null);
          return { lines: [{ data: ppo, color: '#38bdf8' }, { data: emaArr(ppo, 9), color: '#f59e0b' }], label: 'PPO(12,26,9)' };
        }},
        { id: 'pvt', name: 'Price Volume Trend', pane: 'sub', calc: (c) => {
          let pvt = 0; return { lines: [{ data: c.map((x, i) => { if (i > 0 && c[i - 1][4]) pvt += ((x[4] - c[i - 1][4]) / c[i - 1][4]) * (x[5] || 1); return pvt; }), color: '#2dd4bf' }], label: 'PVT' };
        }},
        { id: 'rci', name: 'Rank Correlation Index', pane: 'sub', bounds: [-100, 100], zero: true, calc: (c) => {
          const cls = C(c), p = 9;
          const out = cls.map((_, i) => {
            if (i < p - 1) return null;
            const win = cls.slice(i - p + 1, i + 1).map((v, idx) => ({ v, t: idx + 1 })).sort((a, b) => a.v - b.v);
            let d2 = 0; win.forEach((item, r) => d2 += Math.pow(item.t - (r + 1), 2));
            return (1 - (6 * d2) / (p * (p * p - 1))) * 100;
          });
          return { lines: [{ data: out, color: '#fbbf24' }], label: 'RCI(9)' };
        }},
        { id: 'roc', name: 'Rate Of Change', pane: 'sub', zero: true, calc: (c) => ({ lines: [{ data: rocArr(C(c), 9), color: '#38bdf8' }], label: 'ROC(9) %' }) },
        { id: 'ratio_ind', name: 'Ratio', pane: 'sub', guides: [1], calc: (c) => {
          const cls = C(c), sm = smaArr(cls, 20);
          return { lines: [{ data: cls.map((v, i) => sm[i] ? v / sm[i] : null), color: '#4ade80' }], label: 'Ratio C/SMA(20)' };
        }},
        { id: 'rvi_vigor', name: 'Relative Vigor Index', pane: 'sub', zero: true, calc: (c) => {
          const num = smaArr(c.map(x => (x[4] - x[1]) / ((x[2] - x[3]) || 1e-9)), 10);
          return { lines: [{ data: num, color: '#10b981' }, { data: smaArr(num, 4), color: '#f43f5e' }], label: 'RVI(10)' };
        }},
        { id: 'rvi_vol', name: 'Relative Volatility Index', pane: 'sub', bounds: [0, 100], guides: [30, 70], calc: (c) => {
          const cls = C(c), st = stdArr(cls, 10);
          const out = cls.map((_, i) => {
            if (i < 14 || st[i] === null) return null;
            let up = 0, dn = 0;
            for (let j = i - 13; j <= i; j++) if (st[j] !== null) { if (cls[j] >= cls[j - 1]) up += st[j]; else dn += st[j]; }
            return (up + dn) ? (up / (up + dn)) * 100 : 50;
          });
          return { lines: [{ data: out, color: '#a855f7' }], label: 'RVI Volatility(14)' };
        }},
        { id: 'smi', name: 'SMI Ergodic Indicator/Oscillator', pane: 'sub', zero: true, calc: (c) => {
          const cls = C(c), d = cls.map((v, i) => i > 0 ? v - cls[i - 1] : 0), ad = d.map(Math.abs);
          const ds = emaArr(emaArr(d, 20), 5), ads = emaArr(emaArr(ad, 20), 5);
          const smi = ds.map((v, i) => ads[i] ? v / ads[i] : 0), sig = emaArr(smi, 5);
          return { lines: [{ data: smi, color: '#38bdf8' }, { data: sig, color: '#f43f5e' }], hist: smi.map((v, i) => v - (sig[i] || 0)), label: 'SMI Ergodic' };
        }},
        { id: 'spread_ind', name: 'Spread', pane: 'sub', calc: (c) => ({ lines: [{ data: c.map(x => ((x[2] - x[3]) / (x[4] || 1)) * 100), color: '#f59e0b' }], label: 'Bar Range Spread %' }) },
        { id: 'stdev_ind', name: 'Standard Deviation', pane: 'sub', calc: (c) => ({ lines: [{ data: stdArr(C(c), 20), color: '#38bdf8' }], label: 'StdDev(20)' }) },
        { id: 'stderr_ind', name: 'Standard Error', pane: 'sub', calc: (c) => ({ lines: [{ data: linRegArr(C(c), 20, 'stderr'), color: '#ec4899' }], label: 'StdErr(20)' }) },
        { id: 'trix', name: 'TRIX', pane: 'sub', zero: true, calc: (c) => {
          const e3 = emaArr(emaArr(emaArr(C(c), 18), 18), 18);
          return { lines: [{ data: rocArr(e3, 1), color: '#22c55e' }], label: 'TRIX(18)' };
        }},
        { id: 'trend_si', name: 'Trend Strength Index', pane: 'sub', bounds: [-1, 1], zero: true, calc: (c) => ({ lines: [{ data: linRegArr(C(c), 14, 'corr'), color: '#10b981' }], label: 'Trend Strength Index' }) },
        { id: 'tsi', name: 'True Strength Index', pane: 'sub', bounds: [-100, 100], zero: true, calc: (c) => {
          const cls = C(c), pc = cls.map((v, i) => i > 0 ? v - cls[i - 1] : 0);
          const s1 = emaArr(emaArr(pc, 25), 13), s2 = emaArr(emaArr(pc.map(Math.abs), 25), 13);
          const tsi = s1.map((v, i) => s2[i] ? (v / s2[i]) * 100 : 0);
          return { lines: [{ data: tsi, color: '#38bdf8' }, { data: emaArr(tsi, 13), color: '#f43f5e' }], label: 'TSI(25,13)' };
        }},
        { id: 'uo', name: 'Ultimate Oscillator', pane: 'sub', bounds: [0, 100], guides: [30, 70], calc: (c) => {
          const bp = c.map((x, i) => i > 0 ? x[4] - Math.min(x[3], c[i - 1][4]) : (x[4] - x[3]));
          const tr = trArr(c);
          const avg = (p) => c.map((_, i) => { if (i < p - 1) return null; let sb = 0, st = 0; for (let j = i - p + 1; j <= i; j++) { sb += bp[j]; st += tr[j]; } return st ? sb / st : 0; });
          const a7 = avg(7), a14 = avg(14), a28 = avg(28);
          return { lines: [{ data: c.map((_, i) => a28[i] !== null ? 100 * (4 * a7[i] + 2 * a14[i] + a28[i]) / 7 : null), color: '#f59e0b' }], label: 'UO(7,14,28)' };
        }},
        { id: 'vol_c2c', name: 'Volatility Close-to-Close', pane: 'sub', calc: (c) => {
          const lr = c.map((x, i) => (i > 0 && c[i - 1][4] > 0) ? Math.log(x[4] / c[i - 1][4]) : 0);
          return { lines: [{ data: stdArr(lr, 20).map(v => v !== null ? v * Math.sqrt(252) * 100 : null), color: '#38bdf8' }], label: 'Vol C2C %' };
        }},
        { id: 'vol_index', name: 'Volatility Index', pane: 'sub', calc: (c) => {
          const atr = typeof calcATR === 'function' ? calcATR(c, 14) : smmaArr(trArr(c), 14);
          return { lines: [{ data: atr.map((v, i) => (v !== null && c[i][4]) ? (v / c[i][4]) * Math.sqrt(252) * 100 : null), color: '#ef4444' }], label: 'VIX Proxy %' };
        }},
        { id: 'vol_ohlc', name: 'Volatility O-H-L-C', pane: 'sub', calc: (c) => {
          const gk = c.map(x => { const hl = Math.log(Math.max(1e-9, x[2] / (x[3] || 1))), co = Math.log(Math.max(1e-9, x[4] / (x[1] || 1))); return 0.5 * hl * hl - (2 * Math.LN2 - 1) * co * co; });
          return { lines: [{ data: smaArr(gk, 20).map(v => v !== null ? Math.sqrt(Math.max(0, v) * 252) * 100 : null), color: '#a855f7' }], label: 'Vol OHLC %' };
        }},
        { id: 'vol_zt', name: 'Volatility Zero Trend Close-to-Close', pane: 'sub', calc: (c) => {
          const lr2 = c.map((x, i) => (i > 0 && c[i - 1][4] > 0) ? Math.pow(Math.log(x[4] / c[i - 1][4]), 2) : 0);
          return { lines: [{ data: smaArr(lr2, 20).map(v => v !== null ? Math.sqrt(v * 252) * 100 : null), color: '#2dd4bf' }], label: 'Vol ZeroTrend %' };
        }},
        { id: 'vol_osc', name: 'Volume Oscillator', pane: 'sub', zero: true, calc: (c) => {
          const v = V(c), e5 = emaArr(v, 5), e10 = emaArr(v, 10);
          return { lines: [{ data: e5.map((x, i) => e10[i] ? ((x - e10[i]) / e10[i]) * 100 : 0), color: '#38bdf8' }], label: 'Vol Osc(5,10)%' };
        }},
        { id: 'vortex', name: 'Vortex Indicator', pane: 'sub', guides: [1], calc: (c) => {
          const tr = trArr(c), p = 14, vip = new Array(c.length).fill(null), vim = new Array(c.length).fill(null);
          for (let i = p; i < c.length; i++) {
            let vp = 0, vm = 0, st = 0;
            for (let j = i - p + 1; j <= i; j++) { vp += Math.abs(c[j][2] - c[j - 1][3]); vm += Math.abs(c[j][3] - c[j - 1][2]); st += tr[j]; }
            vip[i] = st ? vp / st : 1; vim[i] = st ? vm / st : 1;
          }
          return { lines: [{ data: vip, color: '#10b981' }, { data: vim, color: '#f43f5e' }], label: 'Vortex(14)' };
        }},
        { id: 'footprint', name: 'Footprint / Candle Delta & POC', pane: 'overlay', calc: () => ({ footprint: true }) }
      ];

      window.PRO_IND_CATALOG = DEFS;
      window.PRO_IND_MAP = Object.fromEntries(DEFS.map(d => [d.id, d]));

      // Render Searchable List into #proIndicatorsMount
      const mount = document.getElementById('proIndicatorsMount');
      if (mount) {
        mount.innerHTML = DEFS.map(d => `<div class="ind-item"><label><input type="checkbox" class="pro-ind-chk" data-proid="${d.id}"><span>${d.name}</span></label></div>`).join('');
        mount.addEventListener('change', (e) => {
          const chk = e.target.closest('.pro-ind-chk');
          if (!chk) return;
          const ch = app.charts[app.activeChartIndex];
          if (!ch) return;
          if (!ch.proIndicators) ch.proIndicators = new Set();
          if (chk.checked) ch.proIndicators.add(chk.dataset.proid);
          else ch.proIndicators.delete(chk.dataset.proid);
          chk.closest('.ind-item')?.classList.toggle('is-active', chk.checked);
          scheduleChartsRender(false);
        });
      }

      window.syncProIndicatorsUI = (chart) => {
        if (!chart || !mount) return;
        const activeSet = chart.proIndicators || new Set();
        mount.querySelectorAll('.pro-ind-chk').forEach(chk => {
          const on = activeSet.has(chk.dataset.proid);
          chk.checked = on;
          chk.closest('.ind-item')?.classList.toggle('is-active', on);
        });
      };

      // Filter all indicators live
      const searchInp = document.getElementById('indSearchInput');
      if (searchInp) {
        searchInp.addEventListener('input', () => {
          const q = searchInp.value.trim().toLowerCase();
          document.querySelectorAll('#indicatorsModalBody .ind-item').forEach(row => {
            const txt = (row.textContent || '').toLowerCase();
            row.style.display = (!q || txt.includes(q)) ? 'flex' : 'none';
          });
        });
      }

      // Clear All Active Indicators button
      document.getElementById('btnClearAllInds')?.addEventListener('click', () => {
        const ch = app.charts[app.activeChartIndex];
        if (!ch) return;
        Object.keys(ch.indicators).forEach(k => {
          if (k !== 'ohlc' && k !== 'crosshair') ch.indicators[k] = false;
        });
        if (ch.proIndicators) ch.proIndicators.clear();
        syncIndicatorsModalFromChart(ch);
        scheduleChartsRender(false);
      });

      // Overlay Renderer on Main Chart Canvas
      window.renderProOverlayIndicators = (chart, ctx, candles, startIndex, endIndex, chartW, chartH, step) => {
        if (!chart.proIndicators || chart.proIndicators.size === 0) return;
        chart.proIndicators.forEach(pid => {
          const def = window.PRO_IND_MAP[pid];
          if (!def || def.pane !== 'overlay') return;
          const res = def.calc(candles, chart) || {};
          if (res.footprint && typeof window.renderFootprintOverlay === 'function') {
            window.renderFootprintOverlay(chart, ctx, candles, startIndex, endIndex, chartW, chartH, step);
          }
          if (Array.isArray(res.lines)) {
            res.lines.forEach(ln => chart.drawSeries(ln.data, startIndex, endIndex, chartW, step, ln.color || '#38bdf8', ln.width || 1.4));
          }
          if (Array.isArray(res.hlines)) {
            ctx.save(); ctx.font = 'bold 9.5px monospace';
            res.hlines.forEach(hl => {
              const y = Math.round(chart.priceToY(hl.val));
              if (y < 6 || y > chartH - 6) return;
              ctx.setLineDash([4, 4]); ctx.strokeStyle = hl.color || '#94a3b8';
              ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(chartW, y); ctx.stroke();
              ctx.setLineDash([]); ctx.fillStyle = hl.color || '#94a3b8'; ctx.textAlign = 'left';
              ctx.fillText(`${hl.label} ${formatPrice(hl.val, chart.symbol)}`, 8, y - 3);
            });
            ctx.restore();
          }
          if (Array.isArray(res.zigzag) && res.zigzag.length >= 2) {
            ctx.save(); ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.8; ctx.beginPath();
            let started = false;
            res.zigzag.forEach(pt => {
              const x = chartW - (endIndex - pt.idx + 0.5) * step;
              const y = chart.priceToY(pt.price);
              if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
            });
            if (started) ctx.stroke();
            ctx.restore();
          }
          if (Array.isArray(res.markers)) {
            ctx.save(); ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
            res.markers.forEach(m => {
              if (m.idx < startIndex || m.idx > endIndex) return;
              const x = chartW - (endIndex - m.idx + 0.5) * step;
              const y = m.up ? Math.min(chartH - 10, chart.priceToY(m.price) + 12) : Math.max(12, chart.priceToY(m.price) - 10);
              ctx.fillStyle = m.color || '#10b981'; ctx.fillText(m.text || '•', x, y);
            });
            ctx.restore();
          }
          if (res.vpFixed && res.vpFixed.maxBinVol > 0) {
            const vp = res.vpFixed, maxBarW = Math.min(140, chartW * 0.18);
            ctx.save();
            vp.bins.forEach(bin => {
              const yT = chart.priceToY(bin.priceHigh), yB = chart.priceToY(bin.priceLow);
              const bw = (bin.totalVol / vp.maxBinVol) * maxBarW;
              ctx.fillStyle = 'rgba(56,189,248,0.28)';
              ctx.fillRect(0, Math.min(yT, yB), bw, Math.max(1.5, Math.abs(yB - yT) - 0.5));
            });
            ctx.restore();
          }
        });
      };

      // Sub-Pane Renderer
      window.renderProSubPane = (pid, chart, ctx, candles, startIndex, endIndex, chartW, step, top, ph, valToY, drawPaneSeries) => {
        const def = window.PRO_IND_MAP[pid];
        if (!def) return null;
        const res = def.calc(candles, chart) || {};
        let mn = Infinity, mx = -Infinity;
        if (Array.isArray(def.bounds)) { mn = def.bounds[0]; mx = def.bounds[1]; }
        else {
          const scan = (arr) => {
            if (!Array.isArray(arr)) return;
            for (let i = startIndex; i <= endIndex; i++) {
              const v = arr[i];
              if (v !== null && v !== undefined && Number.isFinite(v)) { if (v < mn) mn = v; if (v > mx) mx = v; }
            }
          };
          (res.lines || []).forEach(l => scan(l.data));
          scan(res.hist);
          if (mn === Infinity) { mn = -1; mx = 1; }
          const pad = (mx - mn) * 0.1 || 1; mn -= pad; mx += pad;
        }
        if (def.zero && mn < 0 && mx > 0) {
          const y0 = Math.round(valToY(0, mn, mx));
          ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(148,163,184,0.3)';
          ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(chartW, y0); ctx.stroke(); ctx.setLineDash([]);
        }
        if (Array.isArray(def.guides)) {
          ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(148,163,184,0.28)';
          def.guides.forEach(g => { const yg = Math.round(valToY(g, mn, mx)); ctx.beginPath(); ctx.moveTo(0, yg); ctx.lineTo(chartW, yg); ctx.stroke(); });
          ctx.setLineDash([]);
        }
        let curVal = null;
        if (Array.isArray(res.hist)) {
          const y0 = valToY(Math.max(mn, Math.min(mx, 0)), mn, mx), bw = Math.max(1, Math.round(Math.max(1, chart.candleWidth * 0.6)));
          for (let i = startIndex; i <= endIndex; i++) {
            const v = res.hist[i]; if (v === null || v === undefined || !Number.isFinite(v)) continue;
            const bx = Math.round(chartW - (endIndex - i + 0.5) * step - bw / 2), by = valToY(v, mn, mx);
            ctx.fillStyle = v >= 0 ? 'rgba(8,153,129,0.58)' : 'rgba(242,54,69,0.58)';
            ctx.fillRect(bx, Math.min(by, y0), bw, Math.max(1, Math.abs(by - y0)));
          }
          curVal = res.hist[endIndex];
        }
        (res.lines || []).forEach(ln => {
          drawPaneSeries(ln.data, mn, mx, ln.color || '#38bdf8', ln.width || 1.4);
          if (curVal === null && ln.data) curVal = ln.data[endIndex];
        });
        const lbl = res.label || def.name;
        return {
          labelText: `${lbl}  ${curVal !== null && Number.isFinite(curVal) ? curVal.toFixed(2) : '--'}`,
          labelColor: (res.lines && res.lines[0]?.color) || '#38bdf8',
          badgeColor: '#0284c7',
          curVal,
          rightTop: mx.toFixed(2),
          rightBot: mn.toFixed(2)
        };
      };
    })();
