/**
 * Pine Script v5/v6 Standard Library for Bar-by-Bar Execution
 * Implements na/nz/fixnan, color.*, math.*, str.*, array.*, input.*, constants, and stateful ta.*
 */

export const isNa = (v) => v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v));

export const nz = (v, rep = 0) => (isNa(v) ? rep : v);

export const toBool = (v) => !isNa(v) && Boolean(v);

export const PINE_COLORS = {
  green: '#10b981',
  red: '#f43f5e',
  blue: '#3b82f6',
  aqua: '#38bdf8',
  orange: '#f59e0b',
  yellow: '#eab308',
  purple: '#a855f7',
  white: '#f8fafc',
  gray: '#94a3b8',
  silver: '#cbd5e1',
  black: '#0f172a',
  teal: '#14b8a6',
  lime: '#22c55e',
  fuchsia: '#ec4899',
  maroon: '#991b1b',
  navy: '#1e3a8a',
  olive: '#84cc16'
};

function parseColorRgb(col) {
  if (isNa(col)) return null;
  const s = String(col).trim();
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      return { r, g, b, a };
    }
  }
  const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (m) {
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] !== undefined ? Number(m[4]) : 1 };
  }
  return null;
}

export function createColorNamespace() {
  return {
    ...PINE_COLORS,
    new(col, transp = 0) {
      if (isNa(col)) return null;
      const rgb = parseColorRgb(col);
      if (!rgb) return String(col);
      const t = Math.max(0, Math.min(100, Number(transp) || 0));
      const alpha = Number((1 - t / 100).toFixed(3));
      return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
    },
    rgb(r, g, b, transp = 0) {
      if (isNa(r) || isNa(g) || isNa(b)) return null;
      const t = Math.max(0, Math.min(100, Number(transp) || 0));
      const alpha = Number((1 - t / 100).toFixed(3));
      return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;
    },
    from_gradient(val, bottomVal, topVal, bottomColor, topColor) {
      if (isNa(val) || isNa(bottomVal) || isNa(topVal)) return null;
      const c1 = parseColorRgb(bottomColor) || { r: 244, g: 63, b: 94, a: 1 };
      const c2 = parseColorRgb(topColor) || { r: 16, g: 185, b: 129, a: 1 };
      const span = topVal - bottomVal;
      const ratio = span === 0 ? 0.5 : Math.max(0, Math.min(1, (val - bottomVal) / span));
      const r = Math.round(c1.r + (c2.r - c1.r) * ratio);
      const g = Math.round(c1.g + (c2.g - c1.g) * ratio);
      const b = Math.round(c1.b + (c2.b - c1.b) * ratio);
      const a = Number((c1.a + (c2.a - c1.a) * ratio).toFixed(3));
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    },
    r: (c) => (parseColorRgb(c)?.r ?? null),
    g: (c) => (parseColorRgb(c)?.g ?? null),
    b: (c) => (parseColorRgb(c)?.b ?? null),
    t: (c) => {
      const rgb = parseColorRgb(c);
      return rgb ? Math.round((1 - rgb.a) * 100) : null;
    }
  };
}

export function createMathNamespace() {
  const wrap1 = (fn) => (x) => (isNa(x) ? null : fn(Number(x)));
  return {
    pi: Math.PI,
    e: Math.E,
    phi: 1.618033988749895,
    rphi: 0.618033988749895,
    abs: wrap1(Math.abs),
    floor: wrap1(Math.floor),
    ceil: wrap1(Math.ceil),
    sqrt: (x) => (isNa(x) || x < 0 ? null : Math.sqrt(Number(x))),
    log: (x) => (isNa(x) || x <= 0 ? null : Math.log(Number(x))),
    log10: (x) => (isNa(x) || x <= 0 ? null : Math.log10(Number(x))),
    exp: wrap1(Math.exp),
    sin: wrap1(Math.sin),
    cos: wrap1(Math.cos),
    tan: wrap1(Math.tan),
    asin: wrap1(Math.asin),
    acos: wrap1(Math.acos),
    atan: wrap1(Math.atan),
    sign: wrap1(Math.sign),
    todegrees: wrap1((r) => (r * 180) / Math.PI),
    toradians: wrap1((d) => (d * Math.PI) / 180),
    round(x, precision) {
      if (isNa(x)) return null;
      if (isNa(precision) || precision <= 0) return Math.round(Number(x));
      const factor = Math.pow(10, Math.round(precision));
      return Math.round(Number(x) * factor) / factor;
    },
    round_to_mintick: (x) => (isNa(x) ? null : Number(x)),
    pow: (b, e) => (isNa(b) || isNa(e) ? null : Math.pow(Number(b), Number(e))),
    max(...args) {
      const valid = args.filter((v) => !isNa(v)).map(Number);
      return valid.length === args.length && valid.length > 0 ? Math.max(...valid) : null;
    },
    min(...args) {
      const valid = args.filter((v) => !isNa(v)).map(Number);
      return valid.length === args.length && valid.length > 0 ? Math.min(...valid) : null;
    },
    avg(...args) {
      const valid = args.filter((v) => !isNa(v)).map(Number);
      if (valid.length === 0) return null;
      return valid.reduce((a, b) => a + b, 0) / valid.length;
    },
    sum(...args) {
      const valid = args.filter((v) => !isNa(v)).map(Number);
      return valid.reduce((a, b) => a + b, 0);
    },
    random: (min = 0, max = 1) => Number(min) + Math.random() * (Number(max) - Number(min))
  };
}

export function createStrNamespace() {
  return {
    tostring(val, fmt) {
      if (isNa(val)) return 'NaN';
      if (typeof val === 'number' && typeof fmt === 'string' && fmt.includes('.')) {
        const dec = (fmt.split('.')[1] || '').length;
        return val.toFixed(dec);
      }
      return String(val);
    },
    tonumber: (s) => {
      const n = Number(s);
      return Number.isFinite(n) ? n : null;
    },
    length: (s) => (isNa(s) ? 0 : String(s).length),
    lower: (s) => (isNa(s) ? '' : String(s).toLowerCase()),
    upper: (s) => (isNa(s) ? '' : String(s).toUpperCase()),
    trim: (s) => (isNa(s) ? '' : String(s).trim()),
    contains: (s, sub) => !isNa(s) && !isNa(sub) && String(s).includes(String(sub)),
    startswith: (s, sub) => !isNa(s) && !isNa(sub) && String(s).startsWith(String(sub)),
    endswith: (s, sub) => !isNa(s) && !isNa(sub) && String(s).endsWith(String(sub)),
    pos: (s, sub) => (isNa(s) || isNa(sub) ? -1 : String(s).indexOf(String(sub))),
    substring: (s, begin, end) => (isNa(s) ? '' : String(s).slice(begin, end)),
    split: (s, sep) => (isNa(s) ? [] : String(s).split(String(sep ?? ''))),
    replace: (s, target, rep) => (isNa(s) ? '' : String(s).replace(String(target), String(rep))),
    replace_all: (s, target, rep) => (isNa(s) ? '' : String(s).split(String(target)).join(String(rep))),
    format(fmt, ...args) {
      if (isNa(fmt)) return '';
      return String(fmt).replace(/\{(\d+)(?:,[^}]*)?\}/g, (_, idx) => {
        const v = args[Number(idx)];
        return isNa(v) ? 'NaN' : String(v);
      });
    }
  };
}

export function createArrayNamespace() {
  const newArr = (size = 0, initialVal = null) => {
    const n = Math.max(0, Math.round(nz(size, 0)));
    return new Array(n).fill(initialVal);
  };
  return {
    new_float: newArr,
    new_int: newArr,
    new_bool: (size = 0, init = false) => newArr(size, init),
    new_string: (size = 0, init = '') => newArr(size, init),
    new_color: newArr,
    new_line: newArr,
    new_box: newArr,
    new_label: newArr,
    new: newArr,
    from: (...items) => [...items],
    copy: (arr) => (Array.isArray(arr) ? [...arr] : []),
    size: (arr) => (Array.isArray(arr) ? arr.length : 0),
    push: (arr, val) => { if (Array.isArray(arr)) arr.push(val); return null; },
    pop: (arr) => (Array.isArray(arr) && arr.length ? arr.pop() : null),
    shift: (arr) => (Array.isArray(arr) && arr.length ? arr.shift() : null),
    unshift: (arr, val) => { if (Array.isArray(arr)) arr.unshift(val); return null; },
    get: (arr, idx) => (Array.isArray(arr) && idx >= 0 && idx < arr.length ? arr[Math.trunc(idx)] : null),
    set: (arr, idx, val) => { if (Array.isArray(arr) && idx >= 0 && idx < arr.length) arr[Math.trunc(idx)] = val; return null; },
    first: (arr) => (Array.isArray(arr) && arr.length ? arr[0] : null),
    last: (arr) => (Array.isArray(arr) && arr.length ? arr[arr.length - 1] : null),
    clear: (arr) => { if (Array.isArray(arr)) arr.length = 0; return null; },
    remove: (arr, idx) => (Array.isArray(arr) && idx >= 0 && idx < arr.length ? arr.splice(Math.trunc(idx), 1)[0] : null),
    insert: (arr, idx, val) => { if (Array.isArray(arr)) arr.splice(Math.max(0, Math.trunc(idx)), 0, val); return null; },
    fill: (arr, val, from = 0, to) => { if (Array.isArray(arr)) arr.fill(val, from, to); return null; },
    slice: (arr, from, to) => (Array.isArray(arr) ? arr.slice(from, to) : []),
    reverse: (arr) => { if (Array.isArray(arr)) arr.reverse(); return null; },
    sort: (arr, order = 'ascending') => {
      if (!Array.isArray(arr)) return null;
      arr.sort((a, b) => (order === 'descending' ? b - a : a - b));
      return null;
    },
    includes: (arr, val) => (Array.isArray(arr) ? arr.includes(val) : false),
    indexof: (arr, val, from = 0) => (Array.isArray(arr) ? arr.indexOf(val, from) : -1),
    lastindexof: (arr, val) => (Array.isArray(arr) ? arr.lastIndexOf(val) : -1),
    join: (arr, sep = ',') => (Array.isArray(arr) ? arr.join(sep) : ''),
    sum: (arr) => (Array.isArray(arr) ? arr.filter((v) => !isNa(v)).reduce((a, b) => a + Number(b), 0) : 0),
    avg: (arr) => {
      if (!Array.isArray(arr)) return null;
      const valid = arr.filter((v) => !isNa(v)).map(Number);
      return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
    },
    min: (arr) => {
      if (!Array.isArray(arr)) return null;
      const valid = arr.filter((v) => !isNa(v)).map(Number);
      return valid.length ? Math.min(...valid) : null;
    },
    max: (arr) => {
      if (!Array.isArray(arr)) return null;
      const valid = arr.filter((v) => !isNa(v)).map(Number);
      return valid.length ? Math.max(...valid) : null;
    },
    median: (arr) => {
      if (!Array.isArray(arr)) return null;
      const s = arr.filter((v) => !isNa(v)).map(Number).sort((a, b) => a - b);
      if (!s.length) return null;
      const mid = Math.floor(s.length / 2);
      return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
    },
    variance: (arr, biased = true) => {
      if (!Array.isArray(arr)) return null;
      const valid = arr.filter((v) => !isNa(v)).map(Number);
      const n = valid.length;
      if (n === 0 || (!biased && n < 2)) return null;
      const mean = valid.reduce((a, b) => a + b, 0) / n;
      const ss = valid.reduce((a, b) => a + (b - mean) ** 2, 0);
      return ss / (biased ? n : n - 1);
    },
    stdev(arr, biased = true) {
      const v = this.variance(arr, biased);
      return v === null ? null : Math.sqrt(v);
    }
  };
}

export function createMatrixNamespace() {
  const mk = (rows = 0, cols = 0, init = null) => {
    const r = Math.max(0, Math.round(nz(rows, 0)));
    const c = Math.max(0, Math.round(nz(cols, 0)));
    return {
      __kind: 'matrix',
      data: Array.from({ length: r }, () => new Array(c).fill(init))
    };
  };
  return {
    new: mk,
    rows: (m) => (m && m.__kind === 'matrix' ? m.data.length : 0),
    columns: (m) => (m && m.__kind === 'matrix' && m.data[0] ? m.data[0].length : 0),
    elements_count: (m) => (m && m.__kind === 'matrix' ? m.data.reduce((s, r) => s + r.length, 0) : 0),
    get: (m, r, c) => (m?.data?.[r]?.[c] ?? null),
    set: (m, r, c, v) => { if (m?.data?.[r] && c >= 0 && c < m.data[r].length) m.data[r][c] = v; return null; },
    fill: (m, v, fromRow = 0, toRow, fromCol = 0, toCol) => {
      if (!m?.data) return null;
      const rEnd = toRow ?? m.data.length;
      for (let r = fromRow; r < rEnd; r++) {
        if (!m.data[r]) continue;
        const cEnd = toCol ?? m.data[r].length;
        for (let c = fromCol; c < cEnd; c++) m.data[r][c] = v;
      }
      return null;
    },
    copy: (m) => (m?.data ? { __kind: 'matrix', data: m.data.map((r) => [...r]) } : mk(0, 0)),
    row: (m, r) => (m?.data?.[r] ? [...m.data[r]] : []),
    col: (m, c) => (m?.data ? m.data.map((r) => r[c] ?? null) : []),
    add_row: (m, rowIdx, arr) => {
      if (!m?.data) return null;
      const idx = rowIdx === undefined ? m.data.length : Math.max(0, Math.min(m.data.length, rowIdx));
      const cols = m.data[0]?.length ?? (Array.isArray(arr) ? arr.length : 0);
      const newR = Array.isArray(arr) ? arr.slice(0, cols) : new Array(cols).fill(null);
      while (newR.length < cols) newR.push(null);
      m.data.splice(idx, 0, newR);
      return null;
    },
    add_col: (m, colIdx, arr) => {
      if (!m?.data) return null;
      const cols = m.data[0]?.length ?? 0;
      const idx = colIdx === undefined ? cols : Math.max(0, Math.min(cols, colIdx));
      m.data.forEach((r, i) => r.splice(idx, 0, Array.isArray(arr) ? (arr[i] ?? null) : null));
      return null;
    },
    remove_row: (m, r = 0) => (m?.data && r >= 0 && r < m.data.length ? m.data.splice(r, 1)[0] : []),
    remove_col: (m, c = 0) => (m?.data ? m.data.map((r) => (c >= 0 && c < r.length ? r.splice(c, 1)[0] : null)) : []),
    transpose: (m) => {
      if (!m?.data || !m.data.length) return mk(0, 0);
      const rows = m.data.length, cols = m.data[0].length;
      const out = mk(cols, rows);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.data[c][r] = m.data[r][c];
      return out;
    },
    is_square: (m) => Boolean(m?.data && m.data.length > 0 && m.data.length === m.data[0]?.length),
    sum: (m) => (m?.data ? m.data.flat().filter((v) => !isNa(v)).reduce((a, b) => a + Number(b), 0) : 0),
    avg: (m) => {
      if (!m?.data) return null;
      const vals = m.data.flat().filter((v) => !isNa(v)).map(Number);
      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    },
    min: (m) => {
      if (!m?.data) return null;
      const vals = m.data.flat().filter((v) => !isNa(v)).map(Number);
      return vals.length ? Math.min(...vals) : null;
    },
    max: (m) => {
      if (!m?.data) return null;
      const vals = m.data.flat().filter((v) => !isNa(v)).map(Number);
      return vals.length ? Math.max(...vals) : null;
    },
    median: (m) => {
      if (!m?.data) return null;
      const vals = m.data.flat().filter((v) => !isNa(v)).map(Number).sort((a, b) => a - b);
      if (!vals.length) return null;
      const mid = Math.floor(vals.length / 2);
      return vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
    },
    stdev: (m) => {
      if (!m?.data) return null;
      const vals = m.data.flat().filter((v) => !isNa(v)).map(Number);
      if (!vals.length) return null;
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      return Math.sqrt(vals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / vals.length);
    },
    reverse: (m) => { if (m?.data) m.data.reverse(); return null; },
    swap_rows: (m, r1 = 0, r2 = 0) => {
      if (m?.data?.[r1] !== undefined && m.data[r2] !== undefined) {
        [m.data[r1], m.data[r2]] = [m.data[r2], m.data[r1]];
      }
      return null;
    },
    swap_columns: (m, c1 = 0, c2 = 0) => {
      if (m?.data) {
        for (const row of m.data) {
          if (c1 >= 0 && c1 < row.length && c2 >= 0 && c2 < row.length) {
            [row[c1], row[c2]] = [row[c2], row[c1]];
          }
        }
      }
      return null;
    },
    sort: (m, col = 0, ord = 'ascending') => {
      if (!m?.data) return null;
      const desc = String(ord || '').toLowerCase().includes('desc');
      m.data.sort((ra, rb) => {
        const a = Number(ra[col] ?? 0), b = Number(rb[col] ?? 0);
        return desc ? (b - a) : (a - b);
      });
      return null;
    },
    concat: (m1, m2) => {
      if (m1?.data && m2?.data) {
        m2.data.forEach(r => m1.data.push([...r]));
      }
      return m1 || null;
    },
    submatrix: (m, fromRow = 0, toRow, fromCol = 0, toCol) => {
      if (!m?.data) return mk(0, 0);
      const rE = toRow ?? m.data.length;
      const cE = toCol ?? (m.data[0]?.length ?? 0);
      return {
        __kind: 'matrix',
        data: m.data.slice(fromRow, rE).map(r => r.slice(fromCol, cE))
      };
    },
    reshape: (m, rows = 0, cols = 0) => {
      if (!m?.data) return null;
      const r = Math.max(0, Math.round(nz(rows, 0)));
      const c = Math.max(0, Math.round(nz(cols, 0)));
      const flat = m.data.flat();
      const next = [];
      for (let i = 0; i < r; i++) {
        const row = [];
        for (let j = 0; j < c; j++) row.push(flat[i * c + j] ?? null);
        next.push(row);
      }
      m.data = next;
      return null;
    },
    is_zero: (m) => Boolean(m?.data && m.data.length > 0 && m.data.every(r => r.every(v => Number(v) === 0))),
    is_diagonal: (m) => {
      if (!m?.data || !m.data.length || m.data.length !== m.data[0]?.length) return false;
      for (let r = 0; r < m.data.length; r++) {
        for (let c = 0; c < m.data[r].length; c++) {
          if (r !== c && Number(m.data[r][c]) !== 0) return false;
        }
      }
      return true;
    },
    is_identity: (m) => {
      if (!m?.data || !m.data.length || m.data.length !== m.data[0]?.length) return false;
      for (let r = 0; r < m.data.length; r++) {
        for (let c = 0; c < m.data[r].length; c++) {
          if (Number(m.data[r][c]) !== (r === c ? 1 : 0)) return false;
        }
      }
      return true;
    }
  };
}

export function createMapNamespace() {
  return {
    new: () => ({ __kind: 'map', store: new Map() }),
    put: (mp, k, v) => {
      if (!mp?.store) return null;
      const prev = mp.store.has(k) ? mp.store.get(k) : null;
      mp.store.set(k, v);
      return prev;
    },
    get: (mp, k) => (mp?.store && mp.store.has(k) ? mp.store.get(k) : null),
    contains: (mp, k) => Boolean(mp?.store && mp.store.has(k)),
    remove: (mp, k) => {
      if (!mp?.store || !mp.store.has(k)) return null;
      const prev = mp.store.get(k);
      mp.store.delete(k);
      return prev;
    },
    clear: (mp) => { if (mp?.store) mp.store.clear(); return null; },
    size: (mp) => (mp?.store ? mp.store.size : 0),
    keys: (mp) => (mp?.store ? Array.from(mp.store.keys()) : []),
    values: (mp) => (mp?.store ? Array.from(mp.store.values()) : []),
    copy: (mp) => ({ __kind: 'map', store: new Map(mp?.store ? mp.store.entries() : []) }),
    put_all: (mp, other) => {
      if (mp?.store && other?.store) {
        for (const [k, v] of other.store.entries()) mp.store.set(k, v);
      }
      return null;
    }
  };
}

export function createPineConstants(symbolInfo, candles) {
  const firstTs = candles.length ? candles[0][0] : Date.now();
  const tfSec = candles.length >= 2 ? Math.max(60, Math.round((candles[1][0] - candles[0][0]) / 1000)) : 3600;
  const tfStr = tfSec >= 86400 ? 'D' : String(Math.max(1, Math.round(tfSec / 60)));

  return {
    order: { ascending: 'ascending', descending: 'descending' },
    barmerge: {
      gaps_off: 'gaps_off',
      gaps_on: 'gaps_on',
      lookahead_off: 'lookahead_off',
      lookahead_on: 'lookahead_on'
    },
    location: {
      abovebar: 'abovebar',
      belowbar: 'belowbar',
      top: 'top',
      bottom: 'bottom',
      absolute: 'absolute'
    },
    shape: {
      triangleup: 'triangleup',
      triangledown: 'triangledown',
      arrowup: 'arrowup',
      arrowdown: 'arrowdown',
      circle: 'circle',
      cross: 'cross',
      xcross: 'xcross',
      diamond: 'diamond',
      square: 'square',
      flag: 'flag',
      labelup: 'labelup',
      labeldown: 'labeldown'
    },
    size: { auto: 'auto', tiny: 'tiny', small: 'small', normal: 'normal', large: 'large', huge: 'huge' },
    extend: { none: 'none', left: 'left', right: 'right', both: 'both' },
    xloc: { bar_index: 'bar_index', bar_time: 'bar_time' },
    yloc: { price: 'price', abovebar: 'abovebar', belowbar: 'belowbar' },
    format: { inherit: 'inherit', price: 'price', volume: 'volume', percent: 'percent' },
    display: { all: 'all', none: 'none', data_window: 'data_window', price_scale: 'price_scale', pane: 'pane' },
    currency: { USD: 'USD', INR: 'INR', EUR: 'EUR', BTC: 'BTC', NONE: 'NONE' },
    dayofweek: { sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6, saturday: 7 },
    plot_style: {
      line: 'line',
      linebr: 'linebr',
      stepline: 'stepline',
      steplinebr: 'steplinebr',
      histogram: 'histogram',
      columns: 'columns',
      circles: 'circles',
      cross: 'cross',
      area: 'area',
      areabr: 'areabr'
    },
    hline_style: { solid: 'solid', dotted: 'dotted', dashed: 'dashed' },
    line_style: {
      solid: 'solid', dotted: 'dotted', dashed: 'dashed',
      arrow_left: 'arrow_left', arrow_right: 'arrow_right', arrow_both: 'arrow_both'
    },
    label_style: {
      none: 'none', label_up: 'label_up', label_down: 'label_down',
      label_left: 'label_left', label_right: 'label_right', label_center: 'label_center',
      square: 'square', circle: 'circle', diamond: 'diamond', flag: 'flag'
    },
    position: {
      top_left: 'top_left', top_center: 'top_center', top_right: 'top_right',
      middle_left: 'middle_left', middle_center: 'middle_center', middle_right: 'middle_right',
      bottom_left: 'bottom_left', bottom_center: 'bottom_center', bottom_right: 'bottom_right'
    },
    text: {
      align_left: 'left', align_center: 'center', align_right: 'right',
      wrap_auto: 'auto', wrap_none: 'none'
    },
    chart: {
      bg_color: '#0a0e17',
      fg_color: '#cbd5e1',
      left_visible_bar_index: 0,
      right_visible_bar_index: Math.max(0, candles.length - 1)
    },
    syminfo: {
      ticker: symbolInfo?.ticker || 'BTCUSDT',
      tickerid: symbolInfo?.tickerid || symbolInfo?.ticker || 'BTCUSDT',
      prefix: symbolInfo?.exchange || 'BINANCE',
      mintick: symbolInfo?.mintick || 0.01,
      pointvalue: 1,
      currency: 'USD',
      basecurrency: 'BTC',
      type: symbolInfo?.type || 'crypto',
      timezone: 'UTC'
    },
    timeframe: {
      period: tfStr,
      multiplier: Math.max(1, Math.round(tfSec / 60)),
      isintraday: tfSec < 86400,
      isdaily: tfSec === 86400,
      isweekly: tfSec === 604800,
      ismonthly: tfSec >= 2419200,
      isminutes: tfSec < 86400,
      isseconds: false,
      in_seconds: () => tfSec
    },
    firstBarTime: firstTs
  };
}

/**
 * Creates a stateful bar-by-bar `ta` runtime bound to the current bar state `barCtx`.
 * Every `ta.*` call receives a unique `callId` from the evaluator so each call site keeps
 * independent rolling history and smoothing state across bars.
 */
export function createStatefulTa(barCtx) {
  const states = new Map();
  const getState = (callId, initFn) => {
    if (!states.has(callId)) states.set(callId, initFn());
    return states.get(callId);
  };

  const pushHist = (callId, val, maxLen = 500) => {
    const st = getState(callId, () => ({ buf: [] }));
    st.buf.push(val);
    if (st.buf.length > maxLen) st.buf.shift();
    return st.buf;
  };

  const emaStep = (callId, src, period) => {
    const p = Math.max(1, Math.round(nz(period, 14)));
    const st = getState(callId, () => ({ prev: null, count: 0, sum: 0 }));
    if (isNa(src)) return st.prev;
    const v = Number(src);
    if (st.prev === null) {
      st.sum += v;
      st.count++;
      if (st.count >= p) {
        st.prev = st.sum / p;
        return st.prev;
      }
      // Fallback before p bars so early bars still have smooth EMA if needed
      st.prev = v;
      return st.prev;
    }
    const k = 2 / (p + 1);
    st.prev = k * v + (1 - k) * st.prev;
    return st.prev;
  };

  const rmaStep = (callId, src, period) => {
    const p = Math.max(1, Math.round(nz(period, 14)));
    const st = getState(callId, () => ({ prev: null }));
    if (isNa(src)) return st.prev;
    const v = Number(src);
    if (st.prev === null) {
      st.prev = v;
      return st.prev;
    }
    const alpha = 1 / p;
    st.prev = alpha * v + (1 - alpha) * st.prev;
    return st.prev;
  };

  const smaStep = (callId, src, period) => {
    const p = Math.max(1, Math.round(nz(period, 14)));
    const buf = pushHist(callId, src, p);
    if (buf.length < p) return null;
    let sum = 0;
    for (let i = 0; i < p; i++) {
      if (isNa(buf[i])) return null;
      sum += Number(buf[i]);
    }
    return sum / p;
  };

  const wmaStep = (callId, src, period) => {
    const p = Math.max(1, Math.round(nz(period, 14)));
    const buf = pushHist(callId, src, p);
    if (buf.length < p) return null;
    let norm = 0;
    let sum = 0;
    for (let i = 0; i < p; i++) {
      if (isNa(buf[i])) return null;
      const w = i + 1;
      sum += Number(buf[i]) * w;
      norm += w;
    }
    return sum / norm;
  };

  const stdevStep = (callId, src, period, biased = true) => {
    const p = Math.max(1, Math.round(nz(period, 20)));
    const buf = pushHist(callId, src, p);
    if (buf.length < p) return null;
    const vals = [];
    for (let i = 0; i < p; i++) {
      if (isNa(buf[i])) return null;
      vals.push(Number(buf[i]));
    }
    const mean = vals.reduce((a, b) => a + b, 0) / p;
    const ss = vals.reduce((a, b) => a + (b - mean) ** 2, 0);
    return Math.sqrt(ss / (biased ? p : Math.max(1, p - 1)));
  };

  const trValue = () => {
    const h = barCtx.high();
    const l = barCtx.low();
    const pc = barCtx.prevClose();
    if (isNa(pc)) return h - l;
    return Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
  };

  return {
    fixnan(callId, src) {
      const st = getState(callId, () => ({ last: null }));
      if (!isNa(src)) st.last = src;
      return st.last;
    },
    sma: (callId, src, len = 14) => smaStep(callId, src, len),
    ema: (callId, src, len = 14) => emaStep(callId, src, len),
    rma: (callId, src, len = 14) => rmaStep(callId, src, len),
    wma: (callId, src, len = 14) => wmaStep(callId, src, len),
    swma(callId, src) {
      const buf = pushHist(callId, src, 4);
      if (buf.length < 4 || buf.some(isNa)) return null;
      return (Number(buf[0]) + 2 * Number(buf[1]) + 2 * Number(buf[2]) + Number(buf[3])) / 6;
    },
    vwma(callId, src, len = 14) {
      const p = Math.max(1, Math.round(nz(len, 14)));
      const st = getState(callId, () => ({ pv: [], v: [] }));
      const vol = nz(barCtx.volume(), 0);
      st.pv.push(isNa(src) ? null : Number(src) * vol);
      st.v.push(vol);
      if (st.pv.length > p) { st.pv.shift(); st.v.shift(); }
      if (st.pv.length < p) return null;
      let sumPV = 0, sumV = 0;
      for (let i = 0; i < p; i++) {
        if (st.pv[i] === null) return null;
        sumPV += st.pv[i];
        sumV += st.v[i];
      }
      return sumV === 0 ? null : sumPV / sumV;
    },
    hma(callId, src, len = 14) {
      const p = Math.max(2, Math.round(nz(len, 14)));
      const half = Math.max(1, Math.floor(p / 2));
      const sqrtP = Math.max(1, Math.round(Math.sqrt(p)));
      const w1 = wmaStep(`${callId}:w1`, src, half);
      const w2 = wmaStep(`${callId}:w2`, src, p);
      const diff = (w1 !== null && w2 !== null) ? 2 * w1 - w2 : null;
      return wmaStep(`${callId}:w3`, diff, sqrtP);
    },
    alma(callId, src, len = 9, offset = 0.85, sigma = 6) {
      const p = Math.max(1, Math.round(nz(len, 9)));
      const buf = pushHist(callId, src, p);
      if (buf.length < p || buf.some(isNa)) return null;
      const m = offset * (p - 1);
      const s = p / sigma;
      let norm = 0, sum = 0;
      for (let i = 0; i < p; i++) {
        const w = Math.exp(-((i - m) ** 2) / (2 * s * s));
        norm += w;
        sum += Number(buf[i]) * w;
      }
      return norm === 0 ? null : sum / norm;
    },
    linreg(callId, src, len = 14, offset = 0) {
      const p = Math.max(2, Math.round(nz(len, 14)));
      const buf = pushHist(callId, src, p);
      if (buf.length < p || buf.some(isNa)) return null;
      let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
      for (let x = 0; x < p; x++) {
        const y = Number(buf[x]);
        sumX += x;
        sumY += y;
        sumXY += x * y;
        sumX2 += x * x;
      }
      const denom = p * sumX2 - sumX * sumX;
      if (denom === 0) return sumY / p;
      const slope = (p * sumXY - sumX * sumY) / denom;
      const intercept = (sumY - slope * sumX) / p;
      return intercept + slope * (p - 1 - nz(offset, 0));
    },
    median(callId, src, len = 14) {
      const p = Math.max(1, Math.round(nz(len, 14)));
      const buf = pushHist(callId, src, p);
      if (buf.length < p || buf.some(isNa)) return null;
      const sorted = buf.map(Number).sort((a, b) => a - b);
      const mid = Math.floor(p / 2);
      return p % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    },
    tr: () => trValue(),
    atr(callId, len = 14) {
      return rmaStep(callId, trValue(), len);
    },
    rsi(callId, src, len = 14) {
      const p = Math.max(1, Math.round(nz(len, 14)));
      const st = getState(callId, () => ({ prevSrc: null }));
      const val = isNa(src) ? null : Number(src);
      let up = 0, down = 0;
      if (val !== null && st.prevSrc !== null) {
        const ch = val - st.prevSrc;
        up = ch > 0 ? ch : 0;
        down = ch < 0 ? -ch : 0;
      }
      if (val !== null) st.prevSrc = val;
      const avgUp = rmaStep(`${callId}:up`, up, p);
      const avgDn = rmaStep(`${callId}:dn`, down, p);
      if (avgUp === null || avgDn === null) return 50;
      if (avgDn === 0) return avgUp === 0 ? 50 : 100;
      const rs = avgUp / avgDn;
      return 100 - 100 / (1 + rs);
    },
    macd(callId, src, fastLen = 12, slowLen = 26, sigLen = 9) {
      const fast = emaStep(`${callId}:f`, src, fastLen);
      const slow = emaStep(`${callId}:s`, src, slowLen);
      const line = (fast !== null && slow !== null) ? fast - slow : null;
      const signal = emaStep(`${callId}:sig`, line, sigLen);
      const hist = (line !== null && signal !== null) ? line - signal : null;
      return [line, signal, hist];
    },
    bb(callId, src, len = 20, mult = 2.0) {
      const basis = smaStep(`${callId}:m`, src, len);
      const dev = stdevStep(`${callId}:d`, src, len, true);
      if (basis === null || dev === null) return [null, null, null];
      return [basis, basis + mult * dev, basis - mult * dev];
    },
    bbw(callId, src, len = 20, mult = 2.0) {
      const [basis, upper, lower] = this.bb(callId, src, len, mult);
      if (basis === null || basis === 0) return null;
      return (upper - lower) / basis;
    },
    kc(callId, src, len = 20, mult = 1.5, useTrueRange = true) {
      const mid = emaStep(`${callId}:m`, src, len);
      const rangeVal = useTrueRange ? trValue() : (barCtx.high() - barCtx.low());
      const rng = rmaStep(`${callId}:r`, rangeVal, len);
      if (mid === null || rng === null) return [null, null, null];
      return [mid, mid + mult * rng, mid - mult * rng];
    },
    kcw(callId, src, len = 20, mult = 1.5, useTrueRange = true) {
      const [mid, upper, lower] = this.kc(callId, src, len, mult, useTrueRange);
      if (mid === null || mid === 0) return null;
      return (upper - lower) / mid;
    },
    supertrend(callId, factor = 3.0, atrPeriod = 10) {
      const atrVal = nz(rmaStep(`${callId}:atr`, trValue(), atrPeriod), 0);
      const hl2 = (barCtx.high() + barCtx.low()) / 2;
      const closeVal = barCtx.close();
      const prevClose = barCtx.prevClose();
      const st = getState(callId, () => ({ upper: null, lower: null, dir: 1 }));
      const basicUpper = hl2 + factor * atrVal;
      const basicLower = hl2 - factor * atrVal;
      if (st.upper === null) {
        st.upper = basicUpper;
        st.lower = basicLower;
        st.dir = 1;
        return [st.upper, st.dir];
      }
      st.upper = (basicUpper < st.upper || (!isNa(prevClose) && prevClose > st.upper)) ? basicUpper : st.upper;
      st.lower = (basicLower > st.lower || (!isNa(prevClose) && prevClose < st.lower)) ? basicLower : st.lower;
      if (st.dir === 1) {
        if (closeVal > st.upper) { st.dir = -1; return [st.lower, -1]; }
        return [st.upper, 1];
      }
      if (closeVal < st.lower) { st.dir = 1; return [st.upper, 1]; }
      return [st.lower, -1];
    },
    dmi(callId, diLen = 14, adxSmooth = 14) {
      const st = getState(callId, () => ({ prevH: null, prevL: null }));
      const h = barCtx.high();
      const l = barCtx.low();
      let upMove = 0, dnMove = 0;
      if (st.prevH !== null && st.prevL !== null) {
        upMove = h - st.prevH;
        dnMove = st.prevL - l;
      }
      st.prevH = h;
      st.prevL = l;
      const plusDM = (upMove > dnMove && upMove > 0) ? upMove : 0;
      const minusDM = (dnMove > upMove && dnMove > 0) ? dnMove : 0;
      const trSm = rmaStep(`${callId}:tr`, trValue(), diLen);
      const pDmSm = rmaStep(`${callId}:pdm`, plusDM, diLen);
      const mDmSm = rmaStep(`${callId}:mdm`, minusDM, diLen);
      const plusDI = trSm ? (100 * pDmSm) / trSm : 0;
      const minusDI = trSm ? (100 * mDmSm) / trSm : 0;
      const sumDI = plusDI + minusDI;
      const dx = sumDI === 0 ? 0 : (100 * Math.abs(plusDI - minusDI)) / sumDI;
      const adx = rmaStep(`${callId}:adx`, dx, adxSmooth);
      return [plusDI, minusDI, adx];
    },
    sar(callId, start = 0.02, inc = 0.02, max = 0.2) {
      const h = barCtx.high();
      const l = barCtx.low();
      const st = getState(callId, () => ({ sar: null, ep: null, af: start, bull: true, prevH: h, prevL: l }));
      if (st.sar === null) {
        st.sar = l;
        st.ep = h;
        st.prevH = h;
        st.prevL = l;
        return st.sar;
      }
      let nextSar = st.sar + st.af * (st.ep - st.sar);
      if (st.bull) {
        nextSar = Math.min(nextSar, st.prevL, l);
        if (l < nextSar) {
          st.bull = false;
          nextSar = st.ep;
          st.ep = l;
          st.af = start;
        } else if (h > st.ep) {
          st.ep = h;
          st.af = Math.min(max, st.af + inc);
        }
      } else {
        nextSar = Math.max(nextSar, st.prevH, h);
        if (h > nextSar) {
          st.bull = true;
          nextSar = st.ep;
          st.ep = h;
          st.af = start;
        } else if (l < st.ep) {
          st.ep = l;
          st.af = Math.min(max, st.af + inc);
        }
      }
      st.sar = nextSar;
      st.prevH = h;
      st.prevL = l;
      return st.sar;
    },
    highest(callId, srcOrLen, maybeLen) {
      const len = maybeLen === undefined ? srcOrLen : maybeLen;
      const src = maybeLen === undefined ? barCtx.high() : srcOrLen;
      const p = Math.max(1, Math.round(nz(len, 14)));
      const buf = pushHist(callId, src, p);
      if (buf.length < p || buf.some(isNa)) return null;
      return Math.max(...buf.map(Number));
    },
    lowest(callId, srcOrLen, maybeLen) {
      const len = maybeLen === undefined ? srcOrLen : maybeLen;
      const src = maybeLen === undefined ? barCtx.low() : srcOrLen;
      const p = Math.max(1, Math.round(nz(len, 14)));
      const buf = pushHist(callId, src, p);
      if (buf.length < p || buf.some(isNa)) return null;
      return Math.min(...buf.map(Number));
    },
    highestbars(callId, srcOrLen, maybeLen) {
      const len = maybeLen === undefined ? srcOrLen : maybeLen;
      const src = maybeLen === undefined ? barCtx.high() : srcOrLen;
      const p = Math.max(1, Math.round(nz(len, 14)));
      const buf = pushHist(callId, src, p);
      if (buf.length < p || buf.some(isNa)) return null;
      let maxVal = -Infinity, maxIdx = p - 1;
      for (let i = 0; i < p; i++) {
        if (Number(buf[i]) >= maxVal) { maxVal = Number(buf[i]); maxIdx = i; }
      }
      return -(p - 1 - maxIdx);
    },
    lowestbars(callId, srcOrLen, maybeLen) {
      const len = maybeLen === undefined ? srcOrLen : maybeLen;
      const src = maybeLen === undefined ? barCtx.low() : srcOrLen;
      const p = Math.max(1, Math.round(nz(len, 14)));
      const buf = pushHist(callId, src, p);
      if (buf.length < p || buf.some(isNa)) return null;
      let minVal = Infinity, minIdx = p - 1;
      for (let i = 0; i < p; i++) {
        if (Number(buf[i]) <= minVal) { minVal = Number(buf[i]); minIdx = i; }
      }
      return -(p - 1 - minIdx);
    },
    pivothigh(callId, a, b, c) {
      let src, left, right;
      if (c === undefined) { src = barCtx.high(); left = a; right = b; }
      else { src = a; left = b; right = c; }
      const l = Math.max(1, Math.round(nz(left, 2)));
      const r = Math.max(1, Math.round(nz(right, 2)));
      const win = l + r + 1;
      const buf = pushHist(callId, src, win);
      if (buf.length < win || buf.some(isNa)) return null;
      const cand = Number(buf[l]);
      for (let i = 0; i < l; i++) if (Number(buf[i]) > cand) return null;
      for (let i = l + 1; i < win; i++) if (Number(buf[i]) >= cand) return null;
      return cand;
    },
    pivotlow(callId, a, b, c) {
      let src, left, right;
      if (c === undefined) { src = barCtx.low(); left = a; right = b; }
      else { src = a; left = b; right = c; }
      const l = Math.max(1, Math.round(nz(left, 2)));
      const r = Math.max(1, Math.round(nz(right, 2)));
      const win = l + r + 1;
      const buf = pushHist(callId, src, win);
      if (buf.length < win || buf.some(isNa)) return null;
      const cand = Number(buf[l]);
      for (let i = 0; i < l; i++) if (Number(buf[i]) < cand) return null;
      for (let i = l + 1; i < win; i++) if (Number(buf[i]) <= cand) return null;
      return cand;
    },
    crossover(callId, a, b) {
      const st = getState(callId, () => ({ pa: null, pb: null }));
      const res = (!isNa(st.pa) && !isNa(st.pb) && !isNa(a) && !isNa(b))
        ? (st.pa <= st.pb && a > b)
        : false;
      st.pa = a;
      st.pb = b;
      return res;
    },
    crossunder(callId, a, b) {
      const st = getState(callId, () => ({ pa: null, pb: null }));
      const res = (!isNa(st.pa) && !isNa(st.pb) && !isNa(a) && !isNa(b))
        ? (st.pa >= st.pb && a < b)
        : false;
      st.pa = a;
      st.pb = b;
      return res;
    },
    cross(callId, a, b) {
      const st = getState(callId, () => ({ pa: null, pb: null }));
      const res = (!isNa(st.pa) && !isNa(st.pb) && !isNa(a) && !isNa(b))
        ? ((st.pa <= st.pb && a > b) || (st.pa >= st.pb && a < b))
        : false;
      st.pa = a;
      st.pb = b;
      return res;
    },
    change(callId, src, len = 1) {
      const l = Math.max(1, Math.round(nz(len, 1)));
      const buf = pushHist(callId, src, l + 1);
      if (buf.length <= l) return null;
      const cur = buf[buf.length - 1];
      const prev = buf[buf.length - 1 - l];
      return (isNa(cur) || isNa(prev)) ? null : Number(cur) - Number(prev);
    },
    mom(callId, src, len = 10) {
      return this.change(callId, src, len);
    },
    roc(callId, src, len = 9) {
      const l = Math.max(1, Math.round(nz(len, 9)));
      const buf = pushHist(callId, src, l + 1);
      if (buf.length <= l) return null;
      const cur = buf[buf.length - 1];
      const prev = buf[buf.length - 1 - l];
      if (isNa(cur) || isNa(prev) || prev === 0) return null;
      return ((Number(cur) - Number(prev)) / Number(prev)) * 100;
    },
    rising(callId, src, len = 1) {
      const l = Math.max(1, Math.round(nz(len, 1)));
      const buf = pushHist(callId, src, l + 1);
      if (buf.length <= l || buf.some(isNa)) return false;
      const cur = Number(buf[buf.length - 1]);
      for (let i = 0; i < buf.length - 1; i++) {
        if (cur <= Number(buf[i])) return false;
      }
      return true;
    },
    falling(callId, src, len = 1) {
      const l = Math.max(1, Math.round(nz(len, 1)));
      const buf = pushHist(callId, src, l + 1);
      if (buf.length <= l || buf.some(isNa)) return false;
      const cur = Number(buf[buf.length - 1]);
      for (let i = 0; i < buf.length - 1; i++) {
        if (cur >= Number(buf[i])) return false;
      }
      return true;
    },
    valuewhen(callId, cond, src, occurrence = 0) {
      const occ = Math.max(0, Math.round(nz(occurrence, 0)));
      const st = getState(callId, () => ({ hits: [] }));
      if (toBool(cond)) {
        st.hits.unshift(src);
        if (st.hits.length > 100) st.hits.pop();
      }
      return occ < st.hits.length ? st.hits[occ] : null;
    },
    barssince(callId, cond) {
      const st = getState(callId, () => ({ count: null }));
      if (toBool(cond)) {
        st.count = 0;
      } else if (st.count !== null) {
        st.count++;
      }
      return st.count;
    },
    stdev: (callId, src, len = 20, biased = true) => stdevStep(callId, src, len, biased),
    variance(callId, src, len = 20, biased = true) {
      const sd = stdevStep(callId, src, len, biased);
      return sd === null ? null : sd * sd;
    },
    dev(callId, src, len = 20) {
      const p = Math.max(1, Math.round(nz(len, 20)));
      const buf = pushHist(callId, src, p);
      if (buf.length < p || buf.some(isNa)) return null;
      const vals = buf.map(Number);
      const mean = vals.reduce((a, b) => a + b, 0) / p;
      return vals.reduce((a, b) => a + Math.abs(b - mean), 0) / p;
    },
    stoch(callId, src, highVal, lowVal, len = 14) {
      const hh = this.highest(`${callId}:h`, highVal, len);
      const ll = this.lowest(`${callId}:l`, lowVal, len);
      if (isNa(src) || hh === null || ll === null) return null;
      if (hh === ll) return 50;
      return ((Number(src) - ll) / (hh - ll)) * 100;
    },
    wpr(callId, len = 14) {
      const hh = this.highest(`${callId}:h`, barCtx.high(), len);
      const ll = this.lowest(`${callId}:l`, barCtx.low(), len);
      const c = barCtx.close();
      if (hh === null || ll === null || hh === ll) return -50;
      return ((hh - c) / (hh - ll)) * -100;
    },
    cci(callId, src, len = 20) {
      const m = smaStep(`${callId}:m`, src, len);
      const d = this.dev(`${callId}:d`, src, len);
      if (isNa(src) || m === null || d === null || d === 0) return 0;
      return (Number(src) - m) / (0.015 * d);
    },
    mfi(callId, src, len = 14) {
      const p = Math.max(1, Math.round(nz(len, 14)));
      const st = getState(callId, () => ({ prevSrc: null, pos: [], neg: [] }));
      const vol = nz(barCtx.volume(), 0);
      const cur = isNa(src) ? null : Number(src);
      let posMF = 0, negMF = 0;
      if (cur !== null && st.prevSrc !== null) {
        if (cur > st.prevSrc) posMF = cur * vol;
        else if (cur < st.prevSrc) negMF = cur * vol;
      }
      if (cur !== null) st.prevSrc = cur;
      st.pos.push(posMF);
      st.neg.push(negMF);
      if (st.pos.length > p) { st.pos.shift(); st.neg.shift(); }
      if (st.pos.length < p) return 50;
      const sumPos = st.pos.reduce((a, b) => a + b, 0);
      const sumNeg = st.neg.reduce((a, b) => a + b, 0);
      if (sumNeg === 0) return sumPos === 0 ? 50 : 100;
      return 100 - 100 / (1 + sumPos / sumNeg);
    },
    cmo(callId, src, len = 14) {
      const p = Math.max(1, Math.round(nz(len, 14)));
      const st = getState(callId, () => ({ prevSrc: null, up: [], dn: [] }));
      const cur = isNa(src) ? null : Number(src);
      let u = 0, d = 0;
      if (cur !== null && st.prevSrc !== null) {
        const diff = cur - st.prevSrc;
        if (diff > 0) u = diff; else d = -diff;
      }
      if (cur !== null) st.prevSrc = cur;
      st.up.push(u);
      st.dn.push(d);
      if (st.up.length > p) { st.up.shift(); st.dn.shift(); }
      if (st.up.length < p) return 0;
      const su = st.up.reduce((a, b) => a + b, 0);
      const sd = st.dn.reduce((a, b) => a + b, 0);
      return (su + sd) === 0 ? 0 : (100 * (su - sd)) / (su + sd);
    },
    tsi(callId, src, shortLen = 13, longLen = 25) {
      const pc = this.change(`${callId}:ch`, src, 1);
      const absPc = pc === null ? null : Math.abs(pc);
      const dsPc = emaStep(`${callId}:s1`, emaStep(`${callId}:l1`, pc, longLen), shortLen);
      const dsAbs = emaStep(`${callId}:s2`, emaStep(`${callId}:l2`, absPc, longLen), shortLen);
      if (dsPc === null || dsAbs === null || dsAbs === 0) return 0;
      return 100 * (dsPc / dsAbs);
    },
    cog(callId, src, len = 10) {
      const p = Math.max(1, Math.round(nz(len, 10)));
      const buf = pushHist(callId, src, p);
      if (buf.length < p || buf.some(isNa)) return null;
      let num = 0, den = 0;
      for (let i = 0; i < p; i++) {
        const price = Number(buf[p - 1 - i]);
        num += price * (i + 1);
        den += price;
      }
      return den === 0 ? null : -num / den;
    },
    cum(callId, src) {
      const st = getState(callId, () => ({ total: 0 }));
      if (!isNa(src)) st.total += Number(src);
      return st.total;
    },
    obv(callId) {
      const st = getState(callId, () => ({ total: 0, prevC: null }));
      const c = barCtx.close();
      const v = nz(barCtx.volume(), 0);
      if (st.prevC !== null) {
        if (c > st.prevC) st.total += v;
        else if (c < st.prevC) st.total -= v;
      }
      st.prevC = c;
      return st.total;
    },
    vwap(callId, src) {
      const st = getState(callId, () => ({ cumPV: 0, cumV: 0, lastDay: null }));
      const ts = barCtx.time();
      const dayKey = ts ? (ts > 1e11 ? Math.floor(ts / 86400000) : Math.floor(ts / 86400)) : null;
      if (dayKey !== null && st.lastDay !== null && dayKey !== st.lastDay) {
        st.cumPV = 0;
        st.cumV = 0;
      }
      st.lastDay = dayKey;
      const px = isNa(src) ? ((barCtx.high() + barCtx.low() + barCtx.close()) / 3) : Number(src);
      const v = nz(barCtx.volume(), 0);
      const weight = v > 0 ? v : 1;
      st.cumPV += px * weight;
      st.cumV += weight;
      return st.cumV > 0 ? st.cumPV / st.cumV : px;
    },
    correlation(callId, s1, s2, len = 20) {
      const p = Math.max(2, Math.round(nz(len, 20)));
      const st = getState(callId, () => ({ a: [], b: [] }));
      st.a.push(s1);
      st.b.push(s2);
      if (st.a.length > p) { st.a.shift(); st.b.shift(); }
      if (st.a.length < p || st.a.some(isNa) || st.b.some(isNa)) return null;
      const xs = st.a.map(Number), ys = st.b.map(Number);
      const mx = xs.reduce((u, v) => u + v, 0) / p;
      const my = ys.reduce((u, v) => u + v, 0) / p;
      let num = 0, dx = 0, dy = 0;
      for (let i = 0; i < p; i++) {
        const vx = xs[i] - mx, vy = ys[i] - my;
        num += vx * vy;
        dx += vx * vx;
        dy += vy * vy;
      }
      const den = Math.sqrt(dx * dy);
      return den === 0 ? 0 : num / den;
    },
    percentrank(callId, src, len = 20) {
      const p = Math.max(1, Math.round(nz(len, 20)));
      const buf = pushHist(callId, src, p + 1);
      if (buf.length < p + 1 || isNa(src)) return null;
      const cur = Number(src);
      let count = 0;
      for (let i = 0; i < p; i++) {
        if (!isNa(buf[i]) && Number(buf[i]) <= cur) count++;
      }
      return (count / p) * 100;
    },
    range(callId, src, len) {
      if (len === undefined) return barCtx.high() - barCtx.low();
      const hh = this.highest(`${callId}:h`, src, len);
      const ll = this.lowest(`${callId}:l`, src, len);
      return (hh === null || ll === null) ? null : hh - ll;
    },
    mode(callId, src, len = 14) {
      const p = Math.max(1, Math.round(nz(len, 14)));
      const buf = pushHist(callId, src, p);
      if (buf.length < p || buf.some(isNa)) return null;
      const counts = new Map();
      let bestVal = Number(buf[0]), bestCnt = 0;
      for (const raw of buf) {
        const v = Number(raw);
        const c = (counts.get(v) || 0) + 1;
        counts.set(v, c);
        if (c > bestCnt || (c === bestCnt && v > bestVal)) { bestCnt = c; bestVal = v; }
      }
      return bestVal;
    },
    percentile_linear_interpolation(callId, src, len = 14, pct = 50) {
      const p = Math.max(1, Math.round(nz(len, 14)));
      const buf = pushHist(callId, src, p);
      if (buf.length < p || buf.some(isNa)) return null;
      const sorted = buf.map(Number).sort((a, b) => a - b);
      const q = Math.max(0, Math.min(100, Number(pct))) / 100;
      const idx = q * (sorted.length - 1);
      const lo = Math.floor(idx), hi = Math.ceil(idx);
      return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
    },
    percentile_nearest_rank(callId, src, len = 14, pct = 50) {
      const p = Math.max(1, Math.round(nz(len, 14)));
      const buf = pushHist(callId, src, p);
      if (buf.length < p || buf.some(isNa)) return null;
      const sorted = buf.map(Number).sort((a, b) => a - b);
      const q = Math.max(0, Math.min(100, Number(pct))) / 100;
      const rank = Math.max(1, Math.ceil(q * sorted.length));
      return sorted[rank - 1];
    }
  };
}
