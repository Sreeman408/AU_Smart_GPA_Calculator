/**
 * ocr-pipeline.js
 * Client-side Computer Vision preprocessing pipeline for Annamalai University marksheets.
 * Performs smart UI/margin cropping, dynamic bicubic upscaling, Rec.709 grayscale conversion,
 * projection-profile skew estimation & deskewing, noise-adaptive smoothing, unsharp masking,
 * table grid line detection & stroke-safe removal, and O(1) integral-image Sauvola normalization.
 */
(function (window) {
  'use strict';

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      if (typeof createImageBitmap === 'function') {
        createImageBitmap(file)
          .then(bmp => resolve({ source: bmp, width: bmp.width, height: bmp.height, isBitmap: true }))
          .catch(() => loadViaHtmlImage(file, resolve, reject));
      } else {
        loadViaHtmlImage(file, resolve, reject);
      }
    });
  }

  function loadViaHtmlImage(file, resolve, reject) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ source: img, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height, isBitmap: false });
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err || new Error('Failed to decode image file.'));
    };
    img.src = url;
  }

  /**
   * Renders initial source into a canvas applying optional 90-degree manual rotation turns.
   */
  function drawRotatedSource(loaded, quarterTurns = 0) {
    const turns = ((quarterTurns % 4) + 4) % 4;
    const swap = turns % 2 === 1;
    const w = swap ? loaded.height : loaded.width;
    const h = swap ? loaded.width : loaded.height;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    if (turns === 1) {
      ctx.translate(w, 0);
      ctx.rotate(Math.PI / 2);
    } else if (turns === 2) {
      ctx.translate(w, h);
      ctx.rotate(Math.PI);
    } else if (turns === 3) {
      ctx.translate(0, h);
      ctx.rotate(-Math.PI / 2);
    }
    ctx.drawImage(loaded.source, 0, 0);
    ctx.restore();

    if (loaded.isBitmap && typeof loaded.source.close === 'function') {
      loaded.source.close();
    }
    return canvas;
  }

  /**
   * Automatically trims mobile status bars, dark Chrome omniboxes, dark university footers,
   * sidebars, dark desk borders, and massive blank margins while preserving metadata & table.
   */
  function detectMarksheetBounds(srcCanvas) {
    const srcW = srcCanvas.width;
    const srcH = srcCanvas.height;
    const proxyScale = Math.min(1, 380 / srcW);
    const pw = Math.max(40, Math.round(srcW * proxyScale));
    const ph = Math.max(40, Math.round(srcH * proxyScale));

    const pCanvas = document.createElement('canvas');
    pCanvas.width = pw;
    pCanvas.height = ph;
    const pCtx = pCanvas.getContext('2d', { willReadFrequently: true });
    pCtx.drawImage(srcCanvas, 0, 0, pw, ph);
    const rgba = pCtx.getImageData(0, 0, pw, ph).data;

    const lum = new Uint8Array(pw * ph);
    for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
      lum[p] = (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]) | 0;
    }

    // Per-row stats: light pixel ratio + edge activity
    const rowLight = new Float32Array(ph);
    const rowEdge = new Float32Array(ph);
    for (let y = 0; y < ph; y++) {
      let light = 0;
      let edges = 0;
      const off = y * pw;
      for (let x = 0; x < pw; x++) {
        const v = lum[off + x];
        if (v >= 175) light++;
        if (x > 0 && Math.abs(v - lum[off + x - 1]) > 22) edges++;
      }
      rowLight[y] = light / pw;
      rowEdge[y] = edges / pw;
    }

    // Trim top dark bars (e.g. Android status bar + dark Chrome toolbar)
    let yTop = 0;
    while (yTop < ph * 0.4 && rowLight[yTop] < 0.45) {
      yTop++;
    }
    // Trim bottom dark footers (e.g. dark blue/black mobile footer)
    let yBot = ph - 1;
    while (yBot > yTop + ph * 0.25 && rowLight[yBot] < 0.45) {
      yBot--;
    }

    // Trim top pure blank whitespace
    while (yTop < yBot - 40 && rowLight[yTop] > 0.99 && rowEdge[yTop] < 0.01) {
      yTop++;
    }
    // Trim large empty bottom blank margins below "Print This Page"
    while (yBot > yTop + 40 && rowLight[yBot] > 0.99 && rowEdge[yBot] < 0.01) {
      yBot--;
    }

    // Compute per-column light ratio within [yTop, yBot] to trim dark left/right sidebars or desk edges
    const activeH = Math.max(1, yBot - yTop + 1);
    const colLight = new Float32Array(pw);
    const colEdge = new Float32Array(pw);
    for (let x = 0; x < pw; x++) {
      let light = 0;
      let edges = 0;
      for (let y = yTop; y <= yBot; y++) {
        const v = lum[y * pw + x];
        if (v >= 175) light++;
        if (y > yTop && Math.abs(v - lum[(y - 1) * pw + x]) > 22) edges++;
      }
      colLight[x] = light / activeH;
      colEdge[x] = edges / activeH;
    }

    let xLeft = 0;
    while (xLeft < pw * 0.3 && (colLight[xLeft] < 0.45 || (colLight[xLeft] > 0.99 && colEdge[xLeft] < 0.008))) {
      xLeft++;
    }
    let xRight = pw - 1;
    while (xRight > xLeft + pw * 0.3 && (colLight[xRight] < 0.45 || (colLight[xRight] > 0.99 && colEdge[xRight] < 0.008))) {
      xRight--;
    }

    // Add gentle padding back so outer borders / edge letters are never clipped
    const padX = Math.round(pw * 0.025);
    const padY = Math.round(ph * 0.02);
    xLeft = Math.max(0, xLeft - padX);
    xRight = Math.min(pw - 1, xRight + padX);
    yTop = Math.max(0, yTop - padY);
    yBot = Math.min(ph - 1, yBot + padY);

    const cropX = Math.round(xLeft / proxyScale);
    const cropY = Math.round(yTop / proxyScale);
    const cropW = Math.min(srcW - cropX, Math.round((xRight - xLeft + 1) / proxyScale));
    const cropH = Math.min(srcH - cropY, Math.round((yBot - yTop + 1) / proxyScale));

    // Guardrail: never collapse to tiny fragment
    if (cropW < srcW * 0.3 || cropH < srcH * 0.22) {
      return { x: 0, y: 0, w: srcW, h: srcH, applied: false };
    }
    const areaRatio = (cropW * cropH) / (srcW * srcH);
    return {
      x: cropX,
      y: cropY,
      w: cropW,
      h: cropH,
      applied: areaRatio < 0.96
    };
  }

  /**
   * Scales the cropped image to optimal OCR resolution (~2100px width, <= 2600x3800 safe cap)
   * using high-quality bicubic smoothing so small mobile table fonts reach ~30px glyph height.
   */
  function cropAndScaleCanvas(srcCanvas, bounds) {
    let targetWidth = bounds.w;
    let scale = 1.0;

    if (bounds.w < 2100) {
      scale = clamp(2100 / bounds.w, 1.0, 4.0);
    } else if (bounds.w > 2600) {
      scale = 2600 / bounds.w;
    }

    targetWidth = Math.round(bounds.w * scale);
    let targetHeight = Math.round(bounds.h * scale);

    // Memory guardrail for ultra-tall scroll captures
    if (targetHeight > 3800) {
      const cap = 3800 / bounds.h;
      scale = Math.min(scale, cap);
      targetWidth = Math.round(bounds.w * scale);
      targetHeight = Math.round(bounds.h * scale);
    }

    const out = document.createElement('canvas');
    out.width = Math.max(1, targetWidth);
    out.height = Math.max(1, targetHeight);
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(srcCanvas, bounds.x, bounds.y, bounds.w, bounds.h, 0, 0, out.width, out.height);

    return { canvas: out, scale: Math.round(scale * 100) / 100 };
  }

  /**
   * Converts canvas RGB pixels into Rec.709 grayscale Uint8Array.
   */
  function extractGrayscale(canvas) {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const data = ctx.getImageData(0, 0, w, h).data;
    const gray = new Uint8Array(w * h);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      gray[p] = clamp(Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]), 0, 255);
    }
    return { gray, w, h };
  }

  /**
   * Profiles illumination uniformity and pixel noise to automatically distinguish
   * digital portal screenshots from handheld camera photos / paper scans.
   */
  function analyzeModality(gray, w, h, forcedMode = 'auto') {
    const hist = new Uint32Array(256);
    const step = 4;
    let sampled = 0;
    for (let y = 0; y < h; y += step) {
      const off = y * w;
      for (let x = 0; x < w; x += step) {
        hist[gray[off + x]]++;
        sampled++;
      }
    }

    // Find brightest significant background mode above 140
    let bgPeak = 250;
    let bgCount = 0;
    for (let b = 255; b >= 140; b--) {
      if (hist[b] > bgCount) {
        bgCount = hist[b];
        bgPeak = b;
      }
    }

    let nearBg = 0;
    for (let b = Math.max(0, bgPeak - 10); b <= Math.min(255, bgPeak + 10); b++) {
      nearBg += hist[b];
    }
    const bgUniformity = sampled > 0 ? nearBg / sampled : 0;

    // Illumination drift across 3x3 blocks (compare median of upper 85th percentile brightness)
    const blockBright = [];
    for (let by = 0; by < 3; by++) {
      for (let bx = 0; bx < 3; bx++) {
        const y0 = Math.floor((by * h) / 3);
        const y1 = Math.floor(((by + 1) * h) / 3);
        const x0 = Math.floor((bx * w) / 3);
        const x1 = Math.floor(((bx + 1) * w) / 3);
        const bHist = new Uint32Array(256);
        let c = 0;
        for (let y = y0; y < y1; y += 6) {
          const off = y * w;
          for (let x = x0; x < x1; x += 6) {
            bHist[gray[off + x]]++;
            c++;
          }
        }
        let acc = 0;
        let p90 = 255;
        const target = c * 0.9;
        for (let b = 0; b < 256; b++) {
          acc += bHist[b];
          if (acc >= target) {
            p90 = b;
            break;
          }
        }
        blockBright.push(p90);
      }
    }
    const drift = Math.max(...blockBright) - Math.min(...blockBright);

    // High-frequency background grain estimate on light pixels
    let noiseSum = 0;
    let noiseCount = 0;
    for (let y = 4; y < h - 4; y += 8) {
      const off = y * w;
      for (let x = 4; x < w - 4; x += 8) {
        const v = gray[off + x];
        if (v > bgPeak - 25) {
          const lap = Math.abs(4 * v - gray[off + x - 1] - gray[off + x + 1] - gray[(y - 1) * w + x] - gray[(y + 1) * w + x]);
          if (lap < 40) {
            noiseSum += lap;
            noiseCount++;
          }
        }
      }
    }
    const noiseScore = noiseCount > 0 ? noiseSum / noiseCount : 0;

    let detected = 'screenshot';
    if (drift > 20 || noiseScore > 4.2 || bgUniformity < 0.45) {
      detected = 'camera';
    }

    const activeMode = forcedMode === 'screenshot' || forcedMode === 'camera' ? forcedMode : detected;
    return {
      mode: activeMode,
      detectedMode: detected,
      bgPeak,
      bgUniformity: Math.round(bgUniformity * 100),
      illuminationDrift: drift,
      noiseScore: Math.round(noiseScore * 10) / 10
    };
  }

  /**
   * Estimates skew angle via horizontal edge projection profile variance maximization
   * across [-12, +12] degrees and deskews grayscale canvas if |angle| > 0.35 deg.
   */
  function estimateSkewAngle(gray, w, h) {
    const pw = Math.min(360, w);
    const scale = pw / w;
    const ph = Math.max(40, Math.round(h * scale));

    const proxy = new Uint8Array(pw * ph);
    for (let py = 0; py < ph; py++) {
      const sy = Math.min(h - 1, Math.round(py / scale));
      const pOff = py * pw;
      const sOff = sy * w;
      for (let px = 0; px < pw; px++) {
        proxy[pOff + px] = gray[sOff + Math.min(w - 1, Math.round(px / scale))];
      }
    }

    // Collect sparse horizontal edge points (text baselines + table rules)
    const ptsX = [];
    const ptsY = [];
    const ptsW = [];
    const cx = pw / 2;
    const cy = ph / 2;

    for (let y = 1; y < ph - 1; y += 2) {
      const off = y * pw;
      for (let x = 1; x < pw - 1; x += 2) {
        const gy = Math.abs(proxy[(y + 1) * pw + x] - proxy[(y - 1) * pw + x]);
        if (gy > 22) {
          ptsX.push(x - cx);
          ptsY.push(y - cy);
          ptsW.push(gy);
        }
      }
    }

    if (ptsX.length < 150) return 0;

    const maxBins = Math.ceil(Math.hypot(pw, ph)) + 4;
    const hist = new Float32Array(maxBins);
    const halfBins = Math.floor(maxBins / 2);

    function scoreAngle(deg) {
      hist.fill(0);
      const rad = (deg * Math.PI) / 180;
      const sinA = Math.sin(rad);
      const cosA = Math.cos(rad);
      for (let i = 0; i < ptsX.length; i++) {
        const ry = Math.round(-ptsX[i] * sinA + ptsY[i] * cosA + halfBins);
        if (ry >= 0 && ry < maxBins) {
          hist[ry] += ptsW[i];
        }
      }
      let energy = 0;
      for (let b = 0; b < maxBins; b++) {
        const v = hist[b];
        energy += v * v;
      }
      return energy;
    }

    let bestDeg = 0;
    let bestScore = -1;
    for (let deg = -12; deg <= 12; deg += 0.6) {
      const s = scoreAngle(deg);
      if (s > bestScore) {
        bestScore = s;
        bestDeg = deg;
      }
    }

    const coarseCenter = bestDeg;
    for (let deg = coarseCenter - 0.8; deg <= coarseCenter + 0.8; deg += 0.1) {
      const s = scoreAngle(deg);
      if (s > bestScore) {
        bestScore = s;
        bestDeg = deg;
      }
    }

    return Math.round(bestDeg * 100) / 100;
  }

  function deskewGrayAndCanvas(canvas, angleDeg) {
    if (Math.abs(angleDeg) <= 0.35) {
      return { canvas, appliedAngle: 0 };
    }
    const w = canvas.width;
    const h = canvas.height;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(w / 2, h / 2);
    ctx.rotate((angleDeg * Math.PI) / 180);
    ctx.drawImage(canvas, -w / 2, -h / 2);
    return { canvas: out, appliedAngle: angleDeg };
  }

  /**
   * Selective edge-preserving 3x3 smoothing for camera noise (does not blur text strokes).
   */
  function denoiseSelective(gray, w, h, strength = 'light') {
    const out = new Uint8Array(gray.length);
    out.set(gray);
    const rangeThresh = strength === 'strong' ? 32 : 16;

    for (let y = 1; y < h - 1; y++) {
      const off = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = off + x;
        const center = gray[idx];
        let sum = center * 2;
        let weight = 2;

        const n1 = gray[idx - 1], n2 = gray[idx + 1];
        const n3 = gray[idx - w], n4 = gray[idx + w];

        if (Math.abs(n1 - center) < rangeThresh) { sum += n1; weight++; }
        if (Math.abs(n2 - center) < rangeThresh) { sum += n2; weight++; }
        if (Math.abs(n3 - center) < rangeThresh) { sum += n3; weight++; }
        if (Math.abs(n4 - center) < rangeThresh) { sum += n4; weight++; }

        out[idx] = Math.round(sum / weight);
      }
    }
    return out;
  }

  /**
   * Detects horizontal & vertical table grid rules (including faint light-gray HTML borders),
   * isolates the dense marks table body from top metadata rows, records exact row/column cell intervals,
   * and suppresses border lines safely ONLY where orthogonal glyph strokes do not cross them.
   */
  function detectAndSuppressGridLines(gray, w, h) {
    // 1. Estimate row-wise background brightness (88th percentile across row samples)
    const rowBg = new Uint8Array(h);
    const colSample = new Uint8Array(64);
    for (let y = 0; y < h; y++) {
      const off = y * w;
      for (let k = 0; k < 64; k++) {
        colSample[k] = gray[off + Math.min(w - 1, Math.floor((k * w) / 64))];
      }
      colSample.sort();
      rowBg[y] = colSample[56];
    }

    // 2. Detect horizontal table border rules comparing pixel gray against ABOVE/BELOW row backgrounds
    //    (Using adjacent row background avoids the border itself polluting rowBg[y] on full-width tables!)
    const rowLineScore = new Float32Array(h);
    const dy = 5;
    for (let y = dy; y < h - dy; y++) {
      const off = y * w;
      const offUp = (y - dy) * w;
      const offDn = (y + dy) * w;
      const adjBg = Math.max(rowBg[y - dy], rowBg[y + dy], 200);
      const bgThresh = Math.max(70, adjBg - 6);
      let hitCount = 0;
      let run = 0;
      let maxRun = 0;

      for (let x = 0; x < w; x++) {
        const px = gray[off + x];
        const valley = 0.5 * (gray[offUp + x] + gray[offDn + x]) - px;
        if ((px < bgThresh && valley >= 3) || px < adjBg - 22) {
          hitCount++;
          run++;
          if (run > maxRun) maxRun = run;
        } else {
          run = 0;
        }
      }

      const hitFrac = hitCount / w;
      const maxRunFrac = maxRun / w;
      if (hitFrac >= 0.45 && maxRunFrac >= 0.22) {
        rowLineScore[y] = hitFrac;
      }
    }

    const hLinesRaw = [];
    for (let y = 0; y < h; y++) {
      if (rowLineScore[y] > 0) {
        const start = y;
        while (y + 1 < h && rowLineScore[y + 1] > 0) y++;
        const end = y;
        if (end - start + 1 <= 14) {
          hLinesRaw.push({ start, end, mid: Math.round((start + end) / 2) });
        }
      }
    }

    // Prune isolated bottom footer borders separated by massive blank margins (> 3.2x median row height)
    let hLines = hLinesRaw;
    if (hLinesRaw.length >= 6) {
      const diffs = [];
      for (let i = 1; i < hLinesRaw.length; i++) {
        const d = hLinesRaw[i].mid - hLinesRaw[i - 1].mid;
        if (d >= 18) diffs.push(d);
      }
      diffs.sort((a, b) => a - b);
      const medRowGap = diffs.length ? diffs[Math.floor(diffs.length / 2)] : 70;
      const denseIdxEnd = (() => {
        for (let i = Math.floor(hLinesRaw.length * 0.5); i < hLinesRaw.length; i++) {
          if (hLinesRaw[i].mid - hLinesRaw[i - 1].mid > Math.max(240, medRowGap * 3.4)) {
            return i - 1;
          }
        }
        return hLinesRaw.length - 1;
      })();
      if (denseIdxEnd >= 3) {
        hLines = hLinesRaw.slice(0, denseIdxEnd + 1);
      }
    }

    const allTop = hLines.length >= 2 ? hLines[0].mid : Math.round(h * 0.15);
    const tableBot = hLines.length >= 2 ? hLines[hLines.length - 1].mid : Math.round(h * 0.92);

    // Search for vertical column borders in the lower dense marks-table body region
    // so upper 2-column metadata blocks (Name, Reg No, Programme, Faculty) don't penalize occupancy.
    const bodyStartIdx = hLines.length >= 6 ? Math.floor(hLines.length * 0.52) : 0;
    const bodySearchTop = hLines.length >= 2 ? hLines[bodyStartIdx].mid : Math.round(h * 0.35);
    const bodySearchH = Math.max(40, tableBot - bodySearchTop);

    const vLines = [];
    const dx = 5;
    if (bodySearchH > 60) {
      const colFlags = new Uint8Array(w);
      const totalChecked = Math.ceil((tableBot - bodySearchTop + 1) / 2);

      for (let x = dx; x < w - dx; x++) {
        let hitCount = 0;
        for (let y = bodySearchTop; y <= tableBot; y += 2) {
          const off = y * w;
          const px = gray[off + x];
          const valley = 0.5 * (gray[off + x - dx] + gray[off + x + dx]) - px;
          if ((px < Math.max(70, rowBg[y] - 7) && valley >= 3) || px < rowBg[y] - 25) {
            hitCount++;
          }
        }
        if (hitCount / Math.max(1, totalChecked) >= 0.58) {
          colFlags[x] = 1;
        }
      }

      for (let x = 0; x < w; x++) {
        if (colFlags[x]) {
          const start = x;
          while (x + 1 < w && colFlags[x + 1]) x++;
          const end = x;
          if (end - start + 1 <= 14) {
            vLines.push({ start, end, mid: Math.round((start + end) / 2) });
          }
        }
      }
    }

    // Refine marksTableTop by finding the highest hLine where most detected interior columns still exist
    let marksTableTop = allTop;
    if (vLines.length >= 5 && hLines.length >= 3) {
      for (let i = 0; i < hLines.length - 1; i++) {
        const y0 = hLines[i].mid;
        const y1 = hLines[i + 1].mid;
        if (y1 - y0 < 16) continue;
        const yMid = Math.round((y0 + y1) / 2);
        let activeColsAtRow = 0;
        for (const vl of vLines) {
          const px = gray[yMid * w + vl.mid];
          const valley = 0.5 * (gray[yMid * w + Math.max(0, vl.mid - dx)] + gray[yMid * w + Math.min(w - 1, vl.mid + dx)]) - px;
          if (px < rowBg[yMid] - 6 && valley >= 2) {
            activeColsAtRow++;
          }
        }
        if (activeColsAtRow >= Math.floor(vLines.length * 0.7)) {
          marksTableTop = y0;
          break;
        }
      }
    }

    const tableLeft = vLines.length >= 2 ? vLines[0].mid : 0;
    const tableRight = vLines.length >= 2 ? vLines[vLines.length - 1].mid : w - 1;

    // 4. Stroke-preserving grid line removal on a clean copy
    const cleaned = new Uint8Array(gray.length);
    cleaned.set(gray);

    hLines.forEach(line => {
      const aboveY = Math.max(0, line.start - 4);
      const belowY = Math.min(h - 1, line.end + 4);
      for (let x = tableLeft; x <= tableRight; x++) {
        const bgVal = Math.max(rowBg[aboveY], rowBg[belowY]);
        const strokeThresh = bgVal - 40;
        const upDark = gray[aboveY * w + x] < strokeThresh;
        const dnDark = gray[belowY * w + x] < strokeThresh;
        if (!(upDark && dnDark)) {
          const fillVal = Math.max(gray[aboveY * w + x], gray[belowY * w + x]);
          for (let y = Math.max(0, line.start - 1); y <= Math.min(h - 1, line.end + 1); y++) {
            const px = gray[y * w + x];
            if ((upDark || dnDark) && px < bgVal - 90) continue;
            cleaned[y * w + x] = Math.max(px, fillVal);
          }
        }
      }
    });

    vLines.forEach(line => {
      const leftX = Math.max(0, line.start - 4);
      const rightX = Math.min(w - 1, line.end + 4);
      for (let y = marksTableTop; y <= tableBot; y++) {
        const bgVal = rowBg[y];
        const strokeThresh = bgVal - 40;
        const lDark = gray[y * w + leftX] < strokeThresh;
        const rDark = gray[y * w + rightX] < strokeThresh;
        if (!(lDark && rDark)) {
          const fillVal = Math.max(gray[y * w + leftX], gray[y * w + rightX]);
          for (let x = Math.max(0, line.start - 1); x <= Math.min(w - 1, line.end + 1); x++) {
            const px = cleaned[y * w + x];
            if ((lDark || rDark) && px < bgVal - 90) continue;
            cleaned[y * w + x] = Math.max(px, fillVal);
          }
        }
      }
    });

    // Build rows ONLY within marksTableTop..tableBot when detected, plus preserve all rows if no top distinction
    const rows = [];
    for (let i = 0; i < hLines.length - 1; i++) {
      const y0 = hLines[i].mid;
      const y1 = hLines[i + 1].mid;
      if (y0 >= marksTableTop - 4 && y1 - y0 >= 18) {
        rows.push({ y0, y1 });
      }
    }
    const minColWidth = Math.max(36, Math.round(w * 0.025));
    const cols = [];
    for (let i = 0; i < vLines.length - 1; i++) {
      if (vLines[i + 1].mid - vLines[i].mid >= minColWidth) {
        cols.push({ x0: vLines[i].mid, x1: vLines[i + 1].mid });
      }
    }

    return {
      cleaned,
      grid: {
        hLines: hLines.map(l => l.mid),
        vLines: vLines.map(l => l.mid),
        rows,
        cols,
        marksTableTop,
        tableBox: { x0: tableLeft, y0: marksTableTop, x1: tableRight, y1: tableBot }
      }
    };
  }

  /**
   * Unsharp masking to crisp up subtle letter edges and decimal points before binarization.
   */
  function sharpenUnsharpMask(gray, w, h, amount = 0.65) {
    const out = new Uint8Array(gray.length);
    out.set(gray);
    for (let y = 1; y < h - 1; y++) {
      const off = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = off + x;
        const blur = (
          gray[idx - w - 1] + 2 * gray[idx - w] + gray[idx - w + 1] +
          2 * gray[idx - 1] + 4 * gray[idx] + 2 * gray[idx + 1] +
          gray[idx + w - 1] + 2 * gray[idx + w] + gray[idx + w + 1]
        ) / 16;
        const sharp = gray[idx] + amount * (gray[idx] - blur);
        out[idx] = clamp(Math.round(sharp), 0, 255);
      }
    }
    return out;
  }

  /**
   * Produces BOTH softCanvas & binaryCanvas:
   * - In 'screenshot' mode (uniform lighting), preserves thin anti-aliased strokes & tiny decimal dots
   *   via clean background-clamped linear contrast stretching without eroding tight digits.
   * - In 'camera' mode (uneven shadows), uses O(1) Integral-Image Sauvola Adaptive Thresholding.
   */
  function normalizeAndBinarize(gray, w, h, profile) {
    const stride = w + 1;
    const sum1 = new Float64Array(stride * (h + 1));
    const sum2 = new Float64Array(stride * (h + 1));

    for (let y = 0; y < h; y++) {
      let rowS1 = 0;
      let rowS2 = 0;
      const gOff = y * w;
      const sOff = (y + 1) * stride;
      const pOff = y * stride;
      for (let x = 0; x < w; x++) {
        const v = gray[gOff + x];
        rowS1 += v;
        rowS2 += v * v;
        sum1[sOff + x + 1] = sum1[pOff + x + 1] + rowS1;
        sum2[sOff + x + 1] = sum2[pOff + x + 1] + rowS2;
      }
    }

    const modality = profile.mode;
    const r = modality === 'camera' ? 22 : 16;
    const k = modality === 'camera' ? 0.24 : 0.18;
    const R = 128;

    const screenBlack = 72;
    const screenWhite = clamp(profile.bgPeak - 22, 200, 234);

    const softCanvas = document.createElement('canvas');
    softCanvas.width = w;
    softCanvas.height = h;
    const softCtx = softCanvas.getContext('2d', { willReadFrequently: true });
    const softImg = softCtx.createImageData(w, h);
    const softData = softImg.data;

    const binaryCanvas = document.createElement('canvas');
    binaryCanvas.width = w;
    binaryCanvas.height = h;
    const binCtx = binaryCanvas.getContext('2d', { willReadFrequently: true });
    const binImg = binCtx.createImageData(w, h);
    const binData = binImg.data;

    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r);
      const y1 = Math.min(h - 1, y + r);
      const off = y * w;
      const sTop = y0 * stride;
      const sBot = (y1 + 1) * stride;

      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r);
        const x1 = Math.min(w - 1, x + r);
        const area = (x1 - x0 + 1) * (y1 - y0 + 1);

        const s1 = sum1[sBot + x1 + 1] - sum1[sTop + x1 + 1] - sum1[sBot + x0] + sum1[sTop + x0];
        const s2 = sum2[sBot + x1 + 1] - sum2[sTop + x1 + 1] - sum2[sBot + x0] + sum2[sTop + x0];

        const mean = s1 / area;
        const variance = Math.max(0, s2 / area - mean * mean);
        const std = Math.sqrt(variance);

        const sauvolaT = mean * (1 + k * (std / R - 1));
        const val = gray[off + x];

        const binVal = val <= sauvolaT ? 0 : 255;

        let softVal = 255;
        if (modality === 'screenshot') {
          if (val <= screenBlack) {
            softVal = 0;
          } else if (val < screenWhite) {
            softVal = clamp(Math.round(((val - screenBlack) / Math.max(1, screenWhite - screenBlack)) * 255), 0, 255);
          }
        } else {
          const whiteCut = Math.min(255, Math.max(sauvolaT + 18, mean * 0.96));
          const blackCut = Math.max(0, sauvolaT - 28);
          if (val <= blackCut) {
            softVal = 0;
          } else if (val < whiteCut) {
            softVal = clamp(Math.round(((val - blackCut) / Math.max(1, whiteCut - blackCut)) * 255), 0, 255);
          }
        }

        const rgbaIdx = (off + x) * 4;
        softData[rgbaIdx] = softVal;
        softData[rgbaIdx + 1] = softVal;
        softData[rgbaIdx + 2] = softVal;
        softData[rgbaIdx + 3] = 255;

        binData[rgbaIdx] = binVal;
        binData[rgbaIdx + 1] = binVal;
        binData[rgbaIdx + 2] = binVal;
        binData[rgbaIdx + 3] = 255;
      }
    }

    softCtx.putImageData(softImg, 0, 0);
    binCtx.putImageData(binImg, 0, 0);

    return { softCanvas, binaryCanvas };
  }

  /**
   * Draws visual table grid & row detection overlay for user inspection.
   */
  function buildGridOverlayCanvas(baseCanvas, grid) {
    const w = baseCanvas.width;
    const h = baseCanvas.height;
    const overlay = document.createElement('canvas');
    overlay.width = w;
    overlay.height = h;
    const ctx = overlay.getContext('2d');
    ctx.drawImage(baseCanvas, 0, 0);

    ctx.save();
    ctx.lineWidth = Math.max(2, Math.round(w / 700));

    // Horizontal detected borders (emerald)
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.7)';
    grid.hLines.forEach(y => {
      ctx.beginPath();
      ctx.moveTo(grid.tableBox.x0, y);
      ctx.lineTo(grid.tableBox.x1, y);
      ctx.stroke();
    });

    // Vertical detected borders (amber/blue)
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.7)';
    grid.vLines.forEach(x => {
      ctx.beginPath();
      ctx.moveTo(x, grid.tableBox.y0);
      ctx.lineTo(x, grid.tableBox.y1);
      ctx.stroke();
    });

    ctx.restore();
    return overlay;
  }

  /**
   * Runs the full CV preprocessing pipeline on an uploaded image file.
   */
  async function preprocessMarksheet(file, options = {}, onProgress = null) {
    const report = (msg, pct) => {
      if (typeof onProgress === 'function') onProgress(msg, pct);
    };

    const quarterTurns = Number(options.quarterTurns) || 0;
    const enableSmartCrop = options.smartCrop !== false;
    const enableDeskew = options.deskew !== false;
    const enableGridSuppression = options.suppressGrid !== false;
    const forcedMode = options.mode || 'auto';

    report('Decoding marksheet image...', 5);
    const loaded = await loadImageFromFile(file);
    const originalCanvas = drawRotatedSource(loaded, quarterTurns);

    // 1. Smart Crop dark browser UI / desk margins
    report('Detecting marksheet boundaries & table zone...', 12);
    const bounds = enableSmartCrop
      ? detectMarksheetBounds(originalCanvas)
      : { x: 0, y: 0, w: originalCanvas.width, h: originalCanvas.height, applied: false };

    // 2. Dynamic Bicubic Upscale (~2100px working width)
    report('Upscaling text to optimal LSTM glyph height...', 20);
    const scaled = cropAndScaleCanvas(originalCanvas, bounds);
    let workingCanvas = scaled.canvas;

    // 3. Rec.709 Grayscale + Modality Detection
    let grayObj = extractGrayscale(workingCanvas);
    const profile = analyzeModality(grayObj.gray, grayObj.w, grayObj.h, forcedMode);

    // 4. Projection-Profile Skew Estimation & Deskewing
    let skewAngle = 0;
    if (enableDeskew) {
      report('Measuring page skew angle...', 28);
      const est = estimateSkewAngle(grayObj.gray, grayObj.w, grayObj.h);
      if (Math.abs(est) > 0.35) {
        report(`Deskewing page by ${(-est).toFixed(1)}°...`, 34);
        const deskewed = deskewGrayAndCanvas(workingCanvas, -est);
        workingCanvas = deskewed.canvas;
        skewAngle = est;
        grayObj = extractGrayscale(workingCanvas);
      }
    }

    const { w, h } = grayObj;
    let gray = grayObj.gray;

    // 5. Edge-preserving noise cleanup (stronger on camera photos)
    if (profile.mode === 'camera') {
      report('Denoising camera grain while preserving text edges...', 40);
      gray = denoiseSelective(gray, w, h, 'strong');
    }

    // 6. Table Grid Detection & Character-Safe Border Suppression
    report('Detecting table rows/columns & clearing border noise...', 48);
    const gridRes = detectAndSuppressGridLines(gray, w, h);
    if (enableGridSuppression) {
      gray = gridRes.cleaned;
    }

    // 7. Text Sharpening (gentle on screenshots to avoid ringing, stronger on camera scans)
    report('Sharpening characters & decimal points...', 56);
    gray = sharpenUnsharpMask(gray, w, h, profile.mode === 'camera' ? 0.78 : 0.32);

    // 8. Adaptive Normalization & Thresholding
    report('Applying background normalization & adaptive thresholding...', 64);
    const { softCanvas, binaryCanvas } = normalizeAndBinarize(gray, w, h, profile);

    // Build visual overlay on the aligned/cropped base canvas
    const overlayCanvas = buildGridOverlayCanvas(workingCanvas, gridRes.grid);

    return {
      originalCanvas,
      croppedAlignedCanvas: workingCanvas,
      preprocessedCanvas: softCanvas,
      binaryCanvas,
      overlayCanvas,
      grid: gridRes.grid,
      metrics: {
        originalSize: `${originalCanvas.width}×${originalCanvas.height}`,
        processedSize: `${w}×${h}`,
        scaleFactor: scaled.scale,
        smartCropApplied: bounds.applied,
        skewAngle,
        detectedMode: profile.detectedMode,
        activeMode: profile.mode,
        gridRows: gridRes.grid.rows.length,
        gridCols: gridRes.grid.cols.length
      }
    };
  }

  window.AUOcrPipeline = {
    preprocessMarksheet
  };
})(window);
