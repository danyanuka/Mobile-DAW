/* Beat Sketch analysis v8.
   This is the December 21 reference pipeline, ported to the browser:
   12-band Butterworth bandpass filterbank -> per-band log energy -> flux ->
   scipy-style peak picking -> per-hit band-shape features -> k-means++ ->
   lanes named by tone, then onset times refined on a band envelope. */
(function (global) {
  'use strict';

  var EDGES = [35, 85, 140, 220, 350, 550, 900, 1500, 2400, 3800, 6000, 9500, 15000];
  var NB = EDGES.length - 1;
  var REFINE_MID = [135, 1350];
  var REFINE_HI = [900, 9000];

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ---- filter design: butter(3, [lo,hi], 'bandpass') as 3 second-order sections ---- */
  function butterBandpassSOS(lo, hi, fs) {
    var N = 3;
    var nyq = fs / 2;
    if (hi >= nyq) hi = nyq * 0.94;
    var w1 = 2 * fs * Math.tan(Math.PI * lo / fs);
    var w2 = 2 * fs * Math.tan(Math.PI * hi / fs);
    var bw = w2 - w1, w0sq = w1 * w2;
    var poles = [];
    for (var k = 0; k < N; k++) {
      var ang = Math.PI * (2 * k + N + 1) / (2 * N);
      var pr = Math.cos(ang), pi = Math.sin(ang);
      var br = bw * pr, bi = bw * pi;
      var ar = br * br - bi * bi - 4 * w0sq, ai = 2 * br * bi;
      var m = Math.sqrt(Math.sqrt(ar * ar + ai * ai));
      var th = 0.5 * Math.atan2(ai, ar);
      var dr = m * Math.cos(th), di = m * Math.sin(th);
      poles.push({ re: (br + dr) / 2, im: (bi + di) / 2 });
      poles.push({ re: (br - dr) / 2, im: (bi - di) / 2 });
    }
    var twofs = 2 * fs;
    var zp = poles.map(function (p) {
      var nr = twofs + p.re, ni = p.im;
      var dr2 = twofs - p.re, di2 = -p.im;
      var den = dr2 * dr2 + di2 * di2;
      return { re: (nr * dr2 + ni * di2) / den, im: (ni * dr2 - nr * di2) / den };
    });
    zp.sort(function (a, b) { return b.im - a.im; });
    var sections = [];
    for (var i = 0; i < zp.length; i++) {
      if (zp[i].im <= 1e-12) continue;
      var z = zp[i];
      /* odd-order bandpass: N zeros at z=+1 and N at z=-1, so one of each per section */
      sections.push({ b0: 1, b1: 0, b2: -1, a1: -2 * z.re, a2: z.re * z.re + z.im * z.im });
      if (sections.length === N) break;
    }
    /* gain so the band passes unity at its centre */
    var f0 = Math.sqrt(lo * hi);
    var w = 2 * Math.PI * f0 / fs;
    var cw = Math.cos(w), sw = Math.sin(w);
    var mag = 1;
    for (var s = 0; s < sections.length; s++) {
      var sec = sections[s];
      var nr = sec.b0 + sec.b1 * cw + sec.b2 * Math.cos(2 * w);
      var ni = -(sec.b1 * sw + sec.b2 * Math.sin(2 * w));
      var dr3 = 1 + sec.a1 * cw + sec.a2 * Math.cos(2 * w);
      var di3 = -(sec.a1 * sw + sec.a2 * Math.sin(2 * w));
      mag *= Math.sqrt((nr * nr + ni * ni) / (dr3 * dr3 + di3 * di3));
    }
    if (sections.length && mag > 0) {
      sections[0].b0 /= mag; sections[0].b1 /= mag; sections[0].b2 /= mag;
    }
    return sections;
  }

  /* one pass of a cascade of biquads, in place on out (which starts as a copy) */
  function sosPass(x, sos, out) {
    var n = x.length;
    for (var i = 0; i < n; i++) out[i] = x[i];
    for (var s = 0; s < sos.length; s++) {
      var sec = sos[s], b0 = sec.b0, b1 = sec.b1, b2 = sec.b2, a1 = sec.a1, a2 = sec.a2;
      var x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (var j = 0; j < n; j++) {
        var xin = out[j];
        var y = b0 * xin + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = xin; y2 = y1; y1 = y; out[j] = y;
      }
    }
    return out;
  }

  /* zero-phase filtering, like scipy sosfiltfilt */
  function filtfilt(x, sos) {
    var pad = 32, n = x.length;
    if (n < 2 * pad + 8) return sosPass(x, sos, new Float64Array(n));
    var p = new Float64Array(n + 2 * pad);
    for (var i = 0; i < pad; i++) {
      p[i] = 2 * x[0] - x[pad - i];
      p[n + pad + i] = 2 * x[n - 1] - x[n - 1 - i];
    }
    for (var j = 0; j < n; j++) p[pad + j] = x[j];
    var fwd = sosPass(p, sos, new Float64Array(p.length));
    var rev = new Float64Array(fwd.length);
    for (var k = 0; k < fwd.length; k++) rev[k] = fwd[fwd.length - 1 - k];
    var back = sosPass(rev, sos, new Float64Array(rev.length));
    var out = new Float64Array(n);
    for (var m = 0; m < n; m++) out[m] = back[back.length - 1 - (m + pad)];
    return out;
  }

  function gaussSmooth(row) {
    var k = [Math.exp(-2), Math.exp(-0.5), 1, Math.exp(-0.5), Math.exp(-2)];
    var norm = k[0] + k[1] + k[2] + k[3] + k[4];
    var out = new Float64Array(row.length);
    for (var i = 0; i < row.length; i++) {
      var s = 0, wsum = 0;
      for (var d = -2; d <= 2; d++) {
        var j = i + d;
        if (j < 0 || j >= row.length) continue;
        var w = k[d + 2];
        s += row[j] * w; wsum += w;
      }
      out[i] = s / (wsum || norm);
    }
    return out;
  }

  function percentile(arr, q) {
    var a = Array.prototype.slice.call(arr).sort(function (p, r) { return p - r; });
    if (!a.length) return 0;
    var idx = Math.min(a.length - 1, Math.max(0, Math.round(q * (a.length - 1))));
    return a[idx];
  }

  /* moving RMS envelope with a 49-sample window, like uniform_filter1d(z**2, 49) */
  function envelope(x, win) {
    var n = x.length, out = new Float64Array(n);
    var half = (win - 1) / 2;
    var pre = new Float64Array(n + 1);
    for (var i = 0; i < n; i++) pre[i + 1] = pre[i] + x[i] * x[i];
    for (var k = 0; k < n; k++) {
      var lo = Math.max(0, k - half), hi = Math.min(n, k + half + 1);
      out[k] = Math.sqrt((pre[hi] - pre[lo]) / (hi - lo));
    }
    return out;
  }

  /* ---- scipy-style find_peaks ---- */
  function findPeaks(y, opts) {
    var n = y.length, i;
    var cands = [];
    for (i = 1; i < n - 1; i++) {
      if (y[i] >= y[i - 1] && y[i] > y[i + 1]) cands.push(i);
    }
    if (n > 1 && y[n - 1] > y[n - 2]) cands.push(n - 1);
    var height = opts.height, prom = opts.prominence;
    var keep = [];
    for (var c = 0; c < cands.length; c++) {
      var p = cands[c];
      if (height != null && y[p] < height) continue;
      if (prom != null) {
        var left = y[p], j = p - 1;
        while (j >= 0 && y[j] <= y[p]) { if (y[j] < left) left = y[j]; j--; }
        var right = y[p], k = p + 1;
        while (k < n && y[k] <= y[p]) { if (y[k] < right) right = y[k]; k++; }
        var pr = y[p] - Math.max(left, right);
        if (pr < prom) continue;
      }
      keep.push(p);
    }
    if (opts.distance && keep.length > 1) {
      var order = keep.slice().sort(function (a, b) { return y[b] - y[a]; });
      var chosen = [];
      for (var o = 0; o < order.length; o++) {
        var ok = true;
        for (var q = 0; q < chosen.length; q++) if (Math.abs(chosen[q] - order[o]) < opts.distance) { ok = false; break; }
        if (ok) chosen.push(order[o]);
      }
      chosen.sort(function (a, b) { return a - b; });
      keep = chosen;
    }
    return keep;
  }

  /* ---- k-means++ (best of several seeded runs, like the reference) ---- */
  function kmeans(rows, k, seeds) {
    var n = rows.length, dim = rows[0].length;
    if (k >= n) return rows.map(function (_, i) { return i; });
    function d2(a, b) { var s = 0; for (var i = 0; i < dim; i++) { var d = a[i] - b[i]; s += d * d; } return s; }
    var best = null;
    for (var s = 0; s < (seeds || 15); s++) {
      var rand = mulberry32(1000 + s * 7919);
      var cent = [rows[Math.floor(rand() * n)].slice()];
      while (cent.length < k) {
        var dists = new Array(n), sum = 0;
        for (var i = 0; i < n; i++) {
          var m = Infinity;
          for (var c = 0; c < cent.length; c++) { var dd = d2(rows[i], cent[c]); if (dd < m) m = dd; }
          dists[i] = m; sum += m;
        }
        if (sum <= 0) { cent.push(rows[Math.floor(rand() * n)].slice()); continue; }
        var pick = rand() * sum, acc = 0, idx = n - 1;
        for (var j = 0; j < n; j++) { acc += dists[j]; if (acc >= pick) { idx = j; break; } }
        cent.push(rows[idx].slice());
      }
      var assign = new Array(n).fill(-1);
      for (var it = 0; it < 80; it++) {
        var changed = false;
        for (var a = 0; a < n; a++) {
          var bi = 0, bd = Infinity;
          for (var c2 = 0; c2 < k; c2++) { var d3 = d2(rows[a], cent[c2]); if (d3 < bd) { bd = d3; bi = c2; } }
          if (assign[a] !== bi) { assign[a] = bi; changed = true; }
        }
        var sums = [], counts = [];
        for (var c3 = 0; c3 < k; c3++) { sums.push(new Array(dim).fill(0)); counts.push(0); }
        for (var a2 = 0; a2 < n; a2++) {
          var g = assign[a2]; counts[g]++;
          for (var d4 = 0; d4 < dim; d4++) sums[g][d4] += rows[a2][d4];
        }
        for (var c4 = 0; c4 < k; c4++) {
          if (!counts[c4]) { cent[c4] = rows[Math.floor(rand() * n)].slice(); continue; }
          for (var d5 = 0; d5 < dim; d5++) cent[c4][d5] = sums[c4][d5] / counts[c4];
        }
        if (!changed) break;
      }
      var inertia = 0;
      for (var a3 = 0; a3 < n; a3++) inertia += d2(rows[a3], cent[assign[a3]]);
      if (!best || inertia < best.inertia) best = { inertia: inertia, assign: assign.slice(), cent: cent.map(function (c) { return c.slice(); }) };
    }
    return best.assign;
  }

  function medianOf(values) {
    var a = values.slice().sort(function (p, q) { return p - q; });
    if (!a.length) return 0;
    var mid = a.length >> 1;
    return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
  }

  /* ---- main ---- */
  function analyze(x, sr, k, sens) {
    var t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    k = Math.max(1, Math.min(4, k || 3));
    var hop = Math.max(1, Math.round(sr / 545));
    var frames = Math.floor(x.length / hop);
    if (frames < 20) return { hits: [], bpm: 100, beat: 0.6, lanes: k, diag: { frames: frames } };

    var A = [], band;
    for (band = 0; band < NB; band++) {
      var sos = butterBandpassSOS(EDGES[band], EDGES[band + 1], sr);
      var f = filtfilt(x, sos);
      var row = new Float64Array(frames);
      for (var fi = 0; fi < frames; fi++) {
        var s = 0, off = fi * hop;
        for (var q = 0; q < hop; q++) { var v = f[off + q]; s += v * v; }
        row[fi] = s / hop;
      }
      A.push(row);
    }

    /* log energy, smoothed, floored just above each band's own noise */
    var L = [], noise = [];
    for (band = 0; band < NB; band++) {
      var lg = new Float64Array(frames);
      for (var i2 = 0; i2 < frames; i2++) lg[i2] = 10 * Math.log(A[band][i2] + 1e-12) / Math.LN10;
      var sm = gaussSmooth(lg);
      var nz = percentile(sm, 0.30) + 3;
      noise.push(nz);
      for (var i3 = 0; i3 < frames; i3++) sm[i3] = sm[i3] > nz ? sm[i3] : nz;
      L.push(sm);
    }
    /* flux: how far each band rose over the last ~10 ms */
    var F = new Float64Array(frames);
    for (var f2 = 0; f2 < frames; f2++) {
      var acc = 0;
      for (band = 0; band < NB; band++) {
        var prev = f2 >= 5 ? L[band][f2 - 5] : L[band][0];
        var d = L[band][f2] - prev;
        if (d > 0) acc += d;
      }
      F[f2] = acc / NB;
    }

    var sensHeight = sens >= 1.8 ? 4.2 : (sens <= 0.9 ? 2.0 : 3.0);
    var sensProm = sens >= 1.8 ? 1.4 : (sens <= 0.9 ? 0.8 : 1.1);
    var P = findPeaks(F, { height: sensHeight, prominence: sensProm, distance: 24 });
    if (P.length > 400) P = P.slice(0, 400);
    if (!P.length) return { hits: [], bpm: 100, beat: 0.6, lanes: k, diag: { frames: frames, peaks: 0 } };

    /* per-hit band shape over the first 24, 55 and 90 ms */
    var fet = [];
    for (var pi = 0; pi < P.length; pi++) {
      var p = P[pi], v36 = [];
      var wins = [[0, 12], [12, 30], [30, 50]];
      for (var wi = 0; wi < wins.length; wi++) {
        var a0 = p + wins[wi][0], a1 = Math.min(frames, p + wins[wi][1]);
        if (a1 <= a0) a1 = Math.min(frames, a0 + 1);
        var z = [], tot = 0;
        for (band = 0; band < NB; band++) {
          var m = 0, cnt = 0;
          for (var q2 = a0; q2 < a1; q2++) { m += A[band][q2]; cnt++; }
          m = cnt ? m / cnt : 0;
          z.push(m); tot += m;
        }
        for (band = 0; band < NB; band++) {
          v36.push(10 * Math.log((z[band] + 1e-12) / (tot + 1e-12)) / Math.LN10);
        }
      }
      fet.push(v36);
    }

    /* cluster on the shape of the first 24 ms, exactly like the reference */
    var dim = 12, rows = [];
    for (var ri = 0; ri < fet.length; ri++) {
      var r = [];
      for (var d = 0; d < dim; d++) r.push(Math.max(-55, fet[ri][d]));
      rows.push(r);
    }
    var mean = new Array(dim).fill(0);
    for (var ri2 = 0; ri2 < rows.length; ri2++) for (var d2 = 0; d2 < dim; d2++) mean[d2] += rows[ri2][d2] / rows.length;
    var centred = rows.map(function (row) { return row.map(function (v, d) { return v - mean[d]; }); });
    var kk = Math.min(k, rows.length);
    var assign = kmeans(centred, kk, 15);

    /* name each group by where its tone sits: a kick is low and nothing else,
       a snare has a noisy top over its body, a hat is mostly top */
    var meds = [];
    for (var c = 0; c < kk; c++) {
      var cols = [];
      for (var d3 = 0; d3 < dim; d3++) {
        var vals = [];
        for (var ri3 = 0; ri3 < fet.length; ri3++) if (assign[ri3] === c) vals.push(fet[ri3][d3]);
        cols.push(medianOf(vals));
      }
      meds.push(cols);
    }
    function meanBands(c, bands) { var t2 = 0; for (var i = 0; i < bands.length; i++) t2 += meds[c][bands[i]]; return t2 / bands.length; }
    var LOW = [0, 1, 2], MID = [4, 5, 6], HIGH = [9, 10, 11], REST = [5, 6, 7, 8, 9, 10, 11];

    /* a group that is a near copy of a bigger one is the same drum, not a new one */
    var sizes = new Array(kk).fill(0);
    for (var si2 = 0; si2 < assign.length; si2++) sizes[assign[si2]]++;
    var alive = [];
    for (var c6 = 0; c6 < kk; c6++) alive.push(sizes[c6] > 0);
    for (var c7 = 0; c7 < kk; c7++) {
      if (!alive[c7]) continue;
      for (var c8 = 0; c8 < kk; c8++) {
        if (c8 === c7 || !alive[c8]) continue;
        if (sizes[c7] > sizes[c8]) continue;
        var acc2 = 0;
        for (var d6 = 0; d6 < dim; d6++) acc2 += Math.pow(meds[c7][d6] - meds[c8][d6], 2);
        /* only fold a group that really is the same drum. 7.5 used to swallow
           two different low sounds 6.9 apart; distinct drums sit above 6. */
        if (Math.sqrt(acc2 / dim) < 5.5) { alive[c7] = false; break; }
      }
    }
    var live = [];
    for (var c9 = 0; c9 < kk; c9++) if (alive[c9]) live.push(c9);
    for (var a5 = 0; a5 < assign.length; a5++) {
      if (alive[assign[a5]]) continue;
      var bestC = live[0], bestD = Infinity;
      for (var l2 = 0; l2 < live.length; l2++) {
        var acc3 = 0;
        for (var d7 = 0; d7 < dim; d7++) acc3 += Math.pow(meds[assign[a5]][d7] - meds[live[l2]][d7], 2);
        if (acc3 < bestD) { bestD = acc3; bestC = live[l2]; }
      }
      assign[a5] = bestC;
    }
    kk = live.length;

    /* diagnostics: what each group's tone looks like, and how far each hit sat
       from the group it landed in versus the next closest one */
    var centroid = {};
    for (var cl = 0; cl < live.length; cl++) {
      var cid = live[cl], csum = new Array(dim).fill(0), ccnt = 0;
      for (var ch = 0; ch < assign.length; ch++) {
        if (assign[ch] !== cid) continue;
        for (var cd = 0; cd < dim; cd++) csum[cd] += centred[ch][cd];
        ccnt++;
      }
      centroid[cid] = csum.map(function (v) { return ccnt ? v / ccnt : 0; });
    }
    function distTo(a, b) {
      var acc = 0;
      for (var dd = 0; dd < dim; dd++) acc += Math.pow(a[dd] - b[dd], 2);
      return Math.sqrt(acc / dim);
    }

    var laneOf = {};
    function pick(scoreFn, exclude) {
      var bi = -1, bv = -Infinity;
      for (var i = 0; i < live.length; i++) {
        var c = live[i];
        if (exclude[c]) continue;
        var v = scoreFn(c);
        if (v > bv) { bv = v; bi = c; }
      }
      return bi;
    }
    var taken = {};
    var kickC = pick(function (c) { return meanBands(c, LOW) - meanBands(c, REST); }, taken);
    laneOf[kickC] = 0; taken[kickC] = true;
    if (kk === 2) {
      var other = pick(function () { return 0; }, taken);
      laneOf[other] = 1; taken[other] = true;
    } else if (kk === 3) {
      /* Dan's rule: kick and snare are the bone, the hat is whatever is left at
         the bright end, so the snare is picked before the hat */
      var snC = pick(function (c) { return meanBands(c, MID); }, taken);
      laneOf[snC] = 1; taken[snC] = true;
      var hatC = pick(function () { return 0; }, taken);
      laneOf[hatC] = 2; taken[hatC] = true;
    } else if (kk >= 4) {
      var snC2 = pick(function (c) { return meanBands(c, MID); }, taken);
      laneOf[snC2] = 1; taken[snC2] = true;
      var hatC2 = pick(function (c) { return meanBands(c, HIGH); }, taken);
      laneOf[hatC2] = 3; taken[hatC2] = true;
      var pc = pick(function () { return 0; }, taken);
      laneOf[pc] = 2; taken[pc] = true;
    }

    var LANE_LABEL = ['kick', 'snare', 'hat', 'perc'];
    /* a leftover group that is not bright is not a hi-hat: call it perc */
    function toneName(cid, laneIdx) {
      if (laneIdx === 0) return 'kick';
      if (laneIdx === 1) return 'snare';
      if (laneIdx === 3) return 'hat';
      var bright = meanBands(cid, HIGH) - meanBands(cid, LOW);
      return bright > 8 ? 'hat' : 'perc';
    }
    var clusters = live.map(function (cid) {
      var laneIdx = laneOf[cid], size = 0;
      for (var q9 = 0; q9 < assign.length; q9++) if (assign[q9] === cid) size++;
      return {
        cluster: cid,
        lane: laneIdx,
        laneName: toneName(cid, laneIdx) || ('lane ' + laneIdx),
        hits: size,
        tone: {
          low: +meanBands(cid, LOW).toFixed(2),
          mid: +meanBands(cid, MID).toFixed(2),
          high: +meanBands(cid, HIGH).toFixed(2),
          rest: +meanBands(cid, REST).toFixed(2)
        },
        shape: meds[cid].map(function (v) { return +v.toFixed(2); })
      };
    });
    clusters.sort(function (a, b) { return a.lane - b.lane; });

    /* onset times: the flux peak is a little late, so walk back along the attack */
    var midSOS = butterBandpassSOS(REFINE_MID[0], REFINE_MID[1], sr);
    var hiSOS = butterBandpassSOS(REFINE_HI[0], REFINE_HI[1], sr);
    var midEnv = envelope(filtfilt(x, midSOS), 49);
    var hiEnv = envelope(filtfilt(x, hiSOS), 49);
    var peakFlux = 0;
    for (var pf = 0; pf < P.length; pf++) peakFlux = Math.max(peakFlux, F[P[pf]]);
    var hits = [];
    var dropped = [];
    for (var hi2 = 0; hi2 < P.length; hi2++) {
      var frame = P[hi2];
      var lane = laneOf[assign[hi2]];
      var ownC = centroid[assign[hi2]];
      var dOwn = ownC ? distTo(centred[hi2], ownC) : null;
      var dNext = null, nextLane = null;
      for (var ni = 0; ni < live.length; ni++) {
        var otherC = live[ni];
        if (otherC === assign[hi2]) continue;
        var dOther = distTo(centred[hi2], centroid[otherC]);
        if (dNext === null || dOther < dNext) { dNext = dOther; nextLane = laneOf[otherC]; }
      }
      var bright = (lane === 2);
      var env = bright ? hiEnv : midEnv;
      var guess = (frame * hop + hop / 2) / sr;
      var c0 = Math.round(guess * sr);
      var lo = Math.max(0, c0 - Math.round(0.025 * sr));
      var hi3 = Math.min(env.length - 1, c0 + Math.round(0.025 * sr));
      var maxPos = lo, maxVal = 0;
      var searchEnd = Math.min(hi3, lo + Math.round(0.043 * sr));
      for (var e = lo; e <= searchEnd; e++) if (env[e] > maxVal) { maxVal = env[e]; maxPos = e; }
      var lowEnd = Math.min(env.length - 1, lo + Math.round(0.011 * sr));
      var lowArr = [];
      for (var le = lo; le <= lowEnd; le++) lowArr.push(env[le]);
      var thr = Math.max(maxVal * 0.08, percentile(lowArr, 0.70) * 2.8);
      var startAt = maxPos;
      var from = Math.max(lo, maxPos - Math.round(0.021 * sr));
      for (var s2 = from; s2 <= maxPos; s2++) if (env[s2] > thr) { startAt = s2; break; }
      var tOn = startAt / sr;
      /* how much sound is left 55-90 ms after the attack: a tap has died away,
         a word or a hum is still going */
      var eHead = 0, eTail = 0;
      var h0 = frame, h1 = Math.min(frames, frame + 12);
      var t0i = Math.min(frames - 1, frame + 30), t1 = Math.min(frames, frame + 50);
      for (var bi = 0; bi < NB; bi++) {
        var mh = 0, mt = 0;
        for (var q3 = h0; q3 < h1; q3++) mh += A[bi][q3];
        for (var q4 = t0i; q4 < t1; q4++) mt += A[bi][q4];
        eHead += mh / Math.max(1, h1 - h0);
        eTail += mt / Math.max(1, t1 - t0i);
      }
      var tail = eHead > 0 ? eTail / eHead : 0;
      hits.push({
        t: tOn,
        strength: peakFlux ? Math.min(1, F[frame] / peakFlux) : 0.5,
        lane: lane,
        f: { bands: fet[hi2].slice(0, 12), tail: tail, flux: F[frame] },
        why: {
          cluster: assign[hi2],
          dist: dOwn == null ? null : +dOwn.toFixed(2),
          nextLane: nextLane,
          nextDist: dNext == null ? null : +dNext.toFixed(2),
          margin: (dOwn == null || dNext == null) ? null : +(dNext - dOwn).toFixed(2)
        }
      });
    }
    hits.sort(function (a, b) { return a.t - b.t; });
    /* the microphone opening makes a click in the first few milliseconds */
    if (hits.length > 3 && hits[0].t < 0.05) {
      dropped.push({ t: +hits[0].t.toFixed(3), reason: 'mic click in the first 50 ms' });
      hits.shift();
    }
    /* one sound should not come back as two: keep the stronger of a pair that
       lands within 50 ms of each other */
    var merged = [];
    for (var mh = 0; mh < hits.length; mh++) {
      var prevHit = merged[merged.length - 1];
      if (prevHit && hits[mh].t - prevHit.t < 0.05) {
        var loser = hits[mh].strength > prevHit.strength ? prevHit : hits[mh];
        dropped.push({ t: +loser.t.toFixed(3), reason: 'two peaks under 50 ms apart, kept the stronger' });
        if (hits[mh].strength > prevHit.strength) merged[merged.length - 1] = hits[mh];
        continue;
      }
      merged.push(hits[mh]);
    }
    /* a quiet sound that is still going 90 ms later is a voice, not a tap */
    var kept = [];
    for (var kh = 0; kh < merged.length; kh++) {
      var hh = merged[kh];
      /* the tail of a tap can just be the next tap landing right after it */
      var nextIsHit = false;
      for (var nh = kh + 1; nh < merged.length; nh++) {
        var dt2 = merged[nh].t - hh.t;
        if (dt2 > 0.09) break;
        if (dt2 > 0.03) { nextIsHit = true; break; }
      }
      if (!nextIsHit && hh.f.tail > 4 && hh.strength < 0.35) {
        dropped.push({ t: +hh.t.toFixed(3), reason: 'tail ' + hh.f.tail.toFixed(1) + ' above 4 and strength ' + hh.strength.toFixed(2) + ' below 0.35, read as a voice rather than a tap' });
        continue;
      }
      kept.push(hh);
    }
    if (kept.length >= Math.max(2, kk)) hits = kept;
    else hits = merged;

    /* a tap on a table rings: a quiet repeat lands 40-130 ms after the hit.
       It is not another tap, so drop anything that is far quieter than a hit
       right before it. */
    for (var pi2 = 0; pi2 < hits.length; pi2++) {
      var o2 = Math.round(hits[pi2].t * sr);
      var end2 = Math.min(x.length, o2 + Math.round(0.05 * sr));
      var pk2 = 0;
      for (var q5 = o2; q5 < end2; q5++) { var av = Math.abs(x[q5]); if (av > pk2) pk2 = av; }
      hits[pi2].peak = pk2;
    }
    var noRing = [];
    for (var ri4 = 0; ri4 < hits.length; ri4++) {
      var drop = false;
      for (var rj = ri4 - 1; rj >= 0; rj--) {
        var gap2 = hits[ri4].t - hits[rj].t;
        if (gap2 > 0.13) break;
        if (gap2 >= 0.04 && hits[rj].peak > hits[ri4].peak * 5) {
          drop = true;
          dropped.push({ t: +hits[ri4].t.toFixed(3), reason: 'ring echo ' + gap2.toFixed(3) + ' s after a hit ' + (hits[rj].peak / Math.max(1e-9, hits[ri4].peak)).toFixed(1) + ' times louder' });
          break;
        }
      }
      if (!drop) noRing.push(hits[ri4]);
    }
    if (noRing.length >= Math.max(2, kk)) hits = noRing;

    var tempo = estimateTempo(hits);
    var ms = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
    var laneNames = [];
    for (var ln = 0; ln < kk; ln++) {
      var match = null;
      for (var cn = 0; cn < clusters.length; cn++) if (clusters[cn].lane === ln) { match = clusters[cn]; break; }
      laneNames.push(match ? match.laneName : ('lane ' + ln));
    }
    var thresholds = {
      sensitivity: sens,
      peakHeight: sensHeight,
      peakProminence: sensProm,
      peakMinDistanceFrames: 24,
      hopSeconds: +(hop / sr).toFixed(5),
      mergeWindowSeconds: 0.05,
      voiceTailAbove: 4,
      voiceStrengthBelow: 0.35,
      ringGapSeconds: [0.04, 0.13],
      ringQuieterBy: 5,
      clusterMergeDistance: 5.5,
      clusterDimensions: dim,
      bands: NB,
      bandEdgesHz: EDGES
    };
    return {
      hits: hits, bpm: tempo.bpm, beat: tempo.beat, lanes: kk, names: laneNames,
      diag: {
        frames: frames, peaks: P.length, merged: merged.length, noRing: noRing.length,
        hits: hits.length, ms: Math.round(ms), hop: hop, bands: NB,
        thresholds: thresholds, clusters: clusters, dropped: dropped
      }
    };
  }

  /* Tempo from the inter-onset pattern. Every candidate pulse from 55 to 400 BPM
     is scored by how well the gaps land on its grid; the winner is then folded
     into a readable range. Searching only near the median gap picks the wrong
     pulse on syncopated takes. */
  function estimateTempo(hits) {
    var times = hits.map(function (h) { return h.t; });
    var strengths = hits.map(function (h) { return h.strength || 0.5; });
    if (times.length < 4) return { bpm: 100, beat: 0.6 };
    var pairs = [];
    for (var i = 0; i < times.length; i++) {
      for (var j = i + 1; j < times.length; j++) {
        var dt = times[j] - times[i];
        if (dt > 6.6) break;
        pairs.push({ dt: dt, w: (0.5 + strengths[i]) * (0.5 + strengths[j]) });
      }
    }
    if (!pairs.length) return { bpm: 100, beat: 0.6 };
    var sigma = 0.022, best = 0.6, bestScore = -1;
    for (var p = 0.14; p <= 1.101; p += 0.002) {
      var score = 0;
      for (var k = 0; k < pairs.length; k++) {
        var dt2 = pairs[k].dt;
        if (dt2 > 8 * p + 0.1) continue;
        var r = Math.round(dt2 / p);
        if (r < 1) continue;
        var err = dt2 - r * p;
        score += pairs[k].w * Math.exp(-(err * err) / (2 * sigma * sigma)) / r;
      }
      if (score > bestScore) { bestScore = score; best = p; }
    }
    var bpm = 60 / best, beat = best;
    while (bpm < 65) { bpm *= 2; beat /= 2; }
    while (bpm > 145) { bpm /= 2; beat *= 2; }
    /* a pattern of four hits per cycle reads as fast 16ths, not as a very slow
       beat: prefer the octave that lands in a musical range */
    if (bpm < 90 && bpm * 2 <= 145) { bpm *= 2; beat /= 2; }
    return { bpm: Math.round(bpm), beat: beat };
  }

  /* A metronome click is the same sound every time and the app knows when it
     played, so it can be taken out of the recording instead of being heard as a
     hit. The click's recorded shape is the median of its own windows, which
     survives taps landing on top of some of them. */
  function removeClicks(x, sr, times) {
    var n = x.length;
    if (!times || times.length < 3) return x;
    var bp = filtfilt(x, butterBandpassSOS(1400, 1800, sr));
    var pre = Math.round(0.012 * sr), L = Math.round(0.12 * sr);
    var starts = [];
    for (var i = 0; i < times.length; i++) {
      var c = Math.round(times[i] * sr);
      var lo = Math.max(0, c - Math.round(0.06 * sr)), hi = Math.min(n - 1, c + Math.round(0.06 * sr));
      var best = c, bv = -1;
      for (var j = lo; j <= hi; j++) { var v = Math.abs(bp[j]); if (v > bv) { bv = v; best = j; } }
      var s0 = best - pre;
      if (s0 >= 0 && s0 + L <= n) starts.push(s0);
    }
    if (starts.length < 3) return x;
    var tmpl = new Float32Array(L);
    var col = new Float32Array(starts.length);
    for (var t = 0; t < L; t++) {
      for (var q = 0; q < starts.length; q++) col[q] = x[starts[q] + t];
      var arr = Array.prototype.slice.call(col).sort(function (a, b) { return a - b; });
      tmpl[t] = arr[arr.length >> 1];
    }
    var out = new Float32Array(x);
    var fade = Math.max(1, Math.round(0.004 * sr));
    for (var s2 = 0; s2 < starts.length; s2++) {
      var o = starts[s2];
      for (var t2 = 0; t2 < L; t2++) {
        var w = 1;
        if (t2 < fade) w = t2 / fade;
        else if (t2 > L - fade) w = (L - t2) / fade;
        out[o + t2] -= tmpl[t2] * w;
      }
    }
    return out;
  }

  var api = { analyze: analyze, estimateTempo: estimateTempo, findPeaks: findPeaks, butterBandpassSOS: butterBandpassSOS, filtfilt: filtfilt, removeClicks: removeClicks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.BeatDSP = api;
})(typeof window !== 'undefined' ? window : globalThis);


/* Monophonic melody tracking: decimate to 16 kHz, run YIN (pitchfinder) frame by
   frame, then segment the pitch track into notes. Designed to be dropped into
   dsp.js and to use the bundled window.Pitchfinder. */
(function (global) {
  'use strict';

  var TARGET_SR = 16000;

  /* simple anti-aliased decimation: moving average then take every Nth sample */
  function decimate(x, sr) {
    var factor = Math.max(1, Math.round(sr / TARGET_SR));
    if (factor === 1) return { data: x, rate: sr };
    var n = Math.floor(x.length / factor);
    var out = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var s = 0;
      for (var k = 0; k < factor; k++) s += x[i * factor + k];
      out[i] = s / factor;
    }
    return { data: out, rate: sr / factor };
  }

  function median(arr) {
    if (!arr.length) return 0;
    var a = arr.slice().sort(function (p, q) { return p - q; });
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  function freqToMidi(f) { return 69 + 12 * Math.log(f / 440) / Math.LN2; }
  function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* one pass of YIN over the decimated signal */
  function pitchTrack(x, sr, opts) {
    opts = opts || {};
    var win = opts.window || Math.round(sr * 0.043);
    var hop = opts.hop || Math.round(sr * 0.0107);
    var minF = opts.minFreq || 70;
    var maxF = opts.maxFreq || 1200;
    var yin = global.Pitchfinder.YIN({
      sampleRate: sr,
      threshold: opts.yinThreshold == null ? 0.12 : opts.yinThreshold,
      probabilityThreshold: opts.probabilityThreshold == null ? 0.1 : opts.probabilityThreshold,
      bufferSize: win
    });
    var frames = [];
    for (var start = 0; start + win <= x.length; start += hop) {
      var buf = x.subarray(start, start + win);
      var f = null;
      try { f = yin(buf); } catch (e) { f = null; }
      var rms = 0, hf = 0;
      for (var i = 0; i < buf.length; i += 4) rms += buf[i] * buf[i];
      rms = Math.sqrt(rms / (buf.length / 4));
      for (var i2 = 1; i2 < buf.length; i2++) {
        var d = buf[i2] - buf[i2 - 1];
        hf += d * d;
      }
      hf = Math.sqrt(hf / (buf.length - 1));
      var voiced = !!f && f >= minF && f <= maxF;
      frames.push({
        t: (start + win / 2) / sr,
        f: voiced ? f : null,
        midi: voiced ? freqToMidi(f) : null,
        rms: rms,
        hf: hf
      });
    }
    return { frames: frames, win: win, hop: hop, sr: sr };
  }

  /* kill single-frame spikes and octave slips before segmenting */
  function cleanTrack(frames, hopSec) {
    var n = frames.length;
    var out = frames.map(function (fr) { return { t: fr.t, midi: fr.midi, rms: fr.rms, hf: fr.hf, f: fr.f }; });
    for (var i = 0; i < n; i++) {
      if (out[i].midi == null) continue;
      var neigh = [];
      for (var k = -2; k <= 2; k++) {
        var j = i + k;
        if (j < 0 || j >= n || k === 0) continue;
        if (out[j].midi != null) neigh.push(out[j].midi);
      }
      if (neigh.length >= 2) {
        var med = median(neigh);
        /* octave error: our frame sits a whole octave from the local median */
        if (Math.abs(out[i].midi - med) > 10.5) {
          var cand = out[i].midi + (out[i].midi > med ? -12 : 12);
          if (Math.abs(cand - med) < Math.abs(out[i].midi - med)) out[i].midi = cand;
        }
        /* a lone spike against both neighbours is noise, not a note change */
        if (Math.abs(out[i].midi - med) > 6 && neigh.length === 4) {
          var prev = out[i - 1].midi, next = out[i + 1].midi;
          if (prev != null && next != null && Math.abs(prev - next) < 1.2) out[i].midi = med;
        }
      }
    }
    return out;
  }

  /* group frames into notes */
  function segment(track, opts) {
    opts = opts || {};
    var frames = track.frames, hopSec = track.hop / track.sr, winSec = track.win / track.sr;
    var minDur = opts.minNoteSeconds == null ? 0.07 : opts.minNoteSeconds;
    var gapBreak = opts.gapSeconds == null ? 0.045 : opts.gapSeconds;
    var semitoneBreak = opts.semitoneBreak == null ? 0.62 : opts.semitoneBreak;
    var notes = [];
    var cur = null;
    var lastVoicedT = null;
    var pendingJump = null;

    function close(endT) {
      if (!cur) return;
      var dur = endT - cur.t;
      if (dur >= minDur) {
        var midis = cur.midis;
        var m = median(midis);
        var semis = Math.round(m);
        var devs = midis.map(function (v) { return v - semis; });
        notes.push({
          t: +cur.t.toFixed(4),
          dur: +dur.toFixed(4),
          midi: semis,
          cents: +(median(devs) * 100).toFixed(1),
          strength: +(cur.rms / (cur.rmsMax || 1)).toFixed(3),
          frames: midis.length,
          span: { lo: +Math.min.apply(null, midis).toFixed(2), hi: +Math.max.apply(null, midis).toFixed(2) }
        });
      }
      cur = null;
    }

    var reartGap = opts.reartGapSeconds == null ? 0.018 : opts.reartGapSeconds;
    var reartCents = opts.reartSemitones == null ? 1.05 : opts.reartSemitones;
    var unvoicedRun = 0;
    var hfHist = [];
    var splitCount = 0;

    for (var i = 0; i < frames.length; i++) {
      var fr = frames[i];
      if (fr.midi == null) {
        unvoicedRun++;
        if (cur && lastVoicedT != null && fr.t - lastVoicedT > gapBreak) close(lastVoicedT + winSec / 2);
        continue;
      }
      /* a re-articulated note ("da-da") shows up as a short consonant gap or a
         burst of high-frequency energy between two stretches of the same pitch */
      if (cur && lastVoicedT != null) {
        var sinceVoiced = fr.t - lastVoicedT;
        var samePitch = Math.abs(fr.midi - median(cur.midis)) <= reartCents;
        var shortGap = unvoicedRun >= 2 && sinceVoiced >= reartGap && sinceVoiced <= gapBreak;
        var hfLocal = hfHist.length >= 5 ? median(hfHist.slice(-5)) : null;
        var dip = cur.rmsSeries.length >= 3 ? Math.min.apply(null, cur.rmsSeries.slice(-4)) < cur.rmsMax * 0.55 : false;
        var burst = hfLocal != null && fr.hf > hfLocal * 3.0 && dip;
        if (samePitch && burst && fr.t - cur.t > minDur * 1.15) {
          var at2 = Math.max(0, (lastVoicedT + hopSec / 2));
          close(at2);
          cur = { t: Math.max(0, fr.t - winSec / 2), midis: [fr.midi], rms: fr.rms, rmsMax: fr.rms, rmsSeries: [fr.rms] };
          splitCount++;
          lastVoicedT = fr.t;
          unvoicedRun = 0;
          hfHist.push(fr.hf);
          if (hfHist.length > 12) hfHist.shift();
          continue;
        }
      }
      unvoicedRun = 0;
      hfHist.push(fr.hf);
      if (hfHist.length > 12) hfHist.shift();
      if (!cur) {
        cur = { t: Math.max(0, fr.t - winSec / 2), midis: [fr.midi], rms: fr.rms, rmsMax: fr.rms, rmsSeries: [fr.rms] };
        lastVoicedT = fr.t;
        pendingJump = null;
        continue;
      }
      var ref = median(cur.midis);
      var jump = Math.abs(fr.midi - ref);
      if (jump > semitoneBreak) {
        /* require the new pitch to hold for two frames so a slide or a spike
           does not split a note */
        if (pendingJump == null) {
          pendingJump = { midi: fr.midi, count: 1, t: fr.t, rms: fr.rms };
        } else {
          pendingJump.count++;
          pendingJump.midi = (pendingJump.midi + fr.midi) / 2;
        }
        if (pendingJump.count >= 2 && Math.abs(pendingJump.midi - ref) > semitoneBreak) {
          var cutT = Math.max(0, pendingJump.t - winSec / 2);
          close(cutT);
          cur = { t: cutT, midis: [fr.midi], rms: fr.rms, rmsMax: fr.rms, rmsSeries: [fr.rms] };
          pendingJump = null;
        }
      } else {
        pendingJump = null;
        /* the same pitch played twice is still two notes: a dip and then a new
           attack inside a held note splits it */
        var rs = cur.rmsSeries;
        if (rs.length >= 6 && fr.t - cur.t > minDur * 1.4) {
          var recentMin = Math.min.apply(null, rs.slice(-6));
          var recentMax = Math.max.apply(null, rs.slice(-6));
          var isAttack = fr.rms > recentMin * 2.2 && fr.rms > cur.rmsMax * 0.8 && fr.rms > 0.02;
          var hadDip = recentMin < recentMax * 0.45;
          if (isAttack && hadDip) {
            var at = Math.max(0, fr.t - winSec / 2);
            close(at);
            cur = { t: at, midis: [fr.midi], rms: fr.rms, rmsMax: fr.rms, rmsSeries: [fr.rms] };
            lastVoicedT = fr.t;
            continue;
          }
        }
        cur.midis.push(fr.midi);
        cur.rms = Math.max(cur.rms, fr.rms);
        cur.rmsMax = Math.max(cur.rmsMax, fr.rms);
        cur.rmsSeries.push(fr.rms);
        if (cur.rmsSeries.length > 40) cur.rmsSeries.shift();
      }
      lastVoicedT = fr.t;
    }
    if (cur && lastVoicedT != null) close(lastVoicedT + winSec / 2);
    notes.splits = splitCount;
    return notes;
  }

  function analyze(samples, sr, opts) {
    opts = opts || {};
    var t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    var dec = decimate(samples, sr);
    var track = pitchTrack(dec.data, dec.rate, opts);
    var cleaned = cleanTrack(track.frames, track.hop / track.sr);
    var notes = segment({ frames: cleaned, hop: track.hop, win: track.win, sr: track.sr }, opts);
    var ms = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
    var voiced = cleaned.filter(function (f) { return f.midi != null; }).length;
    return {
      notes: notes,
      diag: {
        ms: Math.round(ms),
        frames: cleaned.length,
        voicedFrames: voiced,
        windowMs: +(track.win / track.sr * 1000).toFixed(1),
        hopMs: +(track.hop / track.sr * 1000).toFixed(1),
        analysisRate: track.sr,
        minNoteSeconds: opts.minNoteSeconds == null ? 0.07 : opts.minNoteSeconds,
        gapSeconds: opts.gapSeconds == null ? 0.045 : opts.gapSeconds,
        semitoneBreak: opts.semitoneBreak == null ? 0.62 : opts.semitoneBreak,
        yinThreshold: opts.yinThreshold == null ? 0.12 : opts.yinThreshold,
        minFreq: opts.minFreq || 70,
        maxFreq: opts.maxFreq || 1200,
        notes: notes.length,
        rearticulations: notes.splits || 0
      }
    };
  }

  var api = { analyze: analyze, freqToMidi: freqToMidi, midiToFreq: midiToFreq, decimate: decimate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.BeatMelody = api;
})(typeof window !== 'undefined' ? window : globalThis);
