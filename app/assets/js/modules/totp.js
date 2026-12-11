// assets/js/modules/totp.js
// Motor 2FA TOTP RFC 6238 (Base32 + HMAC-SHA1) + Gerador de QR Code 100% Local (ISO/IEC 18004)
// Zero chamadas externas: o segredo otpauth:// nunca sai do navegador do administrador.
const TotpModule = (function() {
  const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

  // =========================================================================
  // 1. BASE32 & GERAÇÃO DE SEGREDOS / CÓDIGOS DE RECUPERAÇÃO
  // =========================================================================
  function getRandomBytes(length) {
    const out = new Uint8Array(length);
    if (typeof window !== 'undefined' && window.crypto && typeof window.crypto.getRandomValues === 'function') {
      window.crypto.getRandomValues(out);
    } else if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(out);
    } else {
      for (let i = 0; i < length; i++) {
        out[i] = Math.floor(Math.random() * 256);
      }
    }
    return out;
  }

  function base32Encode(bytes) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
    let bits = 0;
    let value = 0;
    let output = '';
    for (let i = 0; i < arr.length; i++) {
      value = (value << 8) | arr[i];
      bits += 8;
      while (bits >= 5) {
        output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) {
      output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
    }
    return output;
  }

  function base32Decode(str) {
    const clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
    let bits = 0;
    let value = 0;
    const bytes = [];
    for (let i = 0; i < clean.length; i++) {
      const idx = BASE32_ALPHABET.indexOf(clean[i]);
      if (idx === -1) continue;
      value = (value << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        bytes.push((value >>> (bits - 8)) & 0xFF);
        bits -= 8;
      }
    }
    return new Uint8Array(bytes);
  }

  function generateSecret(byteLength = 20) {
    return base32Encode(getRandomBytes(byteLength));
  }

  function formatSecret(secret) {
    const clean = String(secret || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
    return clean.replace(/(.{4})/g, '$1 ').trim();
  }

  function buildOtpAuthUri(secret, accountName = 'Admin', issuer = 'MS Solucoes') {
    const cleanSecret = String(secret || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
    const label = encodeURIComponent(`${issuer}:${accountName}`);
    return `otpauth://totp/${label}?secret=${cleanSecret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
  }

  function generateBackupCodes(count = 8) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const codes = [];
    for (let i = 0; i < count; i++) {
      const rnd = getRandomBytes(8);
      let part1 = '';
      let part2 = '';
      for (let j = 0; j < 4; j++) {
        part1 += chars[rnd[j] % chars.length];
        part2 += chars[rnd[j + 4] % chars.length];
      }
      codes.push(`${part1}-${part2}`);
    }
    return codes;
  }

  function normalizeBackupCode(code) {
    const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length !== 8) return '';
    return `${clean.slice(0, 4)}-${clean.slice(4, 8)}`;
  }

  // =========================================================================
  // 2. SHA-1 + HMAC-SHA1 PURO (RFC 3174 / RFC 2104) & TOTP (RFC 6238)
  // =========================================================================
  function rol32(n, bits) {
    return ((n << bits) | (n >>> (32 - bits))) >>> 0;
  }

  function sha1Bytes(input) {
    const msg = input instanceof Uint8Array ? input : new Uint8Array(input);
    const ml = msg.length * 8;
    const totalLen = ((msg.length + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(totalLen);
    buf.set(msg);
    buf[msg.length] = 0x80;

    const view = new DataView(buf.buffer);
    view.setUint32(totalLen - 8, Math.floor(ml / 0x100000000), false);
    view.setUint32(totalLen - 4, ml >>> 0, false);

    let h0 = 0x67452301;
    let h1 = 0xEFCDAB89;
    let h2 = 0x98BADCFE;
    let h3 = 0x10325476;
    let h4 = 0xC3D2E1F0;

    const w = new Uint32Array(80);
    for (let offset = 0; offset < totalLen; offset += 64) {
      for (let i = 0; i < 16; i++) {
        w[i] = view.getUint32(offset + i * 4, false);
      }
      for (let i = 16; i < 80; i++) {
        w[i] = rol32(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
      }

      let a = h0;
      let b = h1;
      let c = h2;
      let d = h3;
      let e = h4;

      for (let i = 0; i < 80; i++) {
        let f = 0;
        let k = 0;
        if (i < 20) {
          f = (b & c) | ((~b) & d);
          k = 0x5A827999;
        } else if (i < 40) {
          f = b ^ c ^ d;
          k = 0x6ED9EBA1;
        } else if (i < 60) {
          f = (b & c) | (b & d) | (c & d);
          k = 0x8F1BBCDC;
        } else {
          f = b ^ c ^ d;
          k = 0xCA62C1D6;
        }
        const temp = (rol32(a, 5) + f + e + k + w[i]) >>> 0;
        e = d;
        d = c;
        c = rol32(b, 30);
        b = a;
        a = temp;
      }

      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
    }

    const digest = new Uint8Array(20);
    const dv = new DataView(digest.buffer);
    dv.setUint32(0, h0, false);
    dv.setUint32(4, h1, false);
    dv.setUint32(8, h2, false);
    dv.setUint32(12, h3, false);
    dv.setUint32(16, h4, false);
    return digest;
  }

  function hmacSha1(keyBytes, msgBytes) {
    const blockSize = 64;
    let key = keyBytes instanceof Uint8Array ? keyBytes : new Uint8Array(keyBytes);
    if (key.length > blockSize) {
      key = sha1Bytes(key);
    }
    const paddedKey = new Uint8Array(blockSize);
    paddedKey.set(key);

    const oKeyPad = new Uint8Array(blockSize + 20);
    const iKeyPad = new Uint8Array(blockSize + msgBytes.length);
    for (let i = 0; i < blockSize; i++) {
      oKeyPad[i] = paddedKey[i] ^ 0x5C;
      iKeyPad[i] = paddedKey[i] ^ 0x36;
    }
    iKeyPad.set(msgBytes, blockSize);
    const innerHash = sha1Bytes(iKeyPad);
    oKeyPad.set(innerHash, blockSize);
    return sha1Bytes(oKeyPad);
  }

  function computeTotpCode(secretBase32, timeSlice = null, digits = 6) {
    const key = base32Decode(secretBase32);
    if (!key.length) return '';
    const slice = (timeSlice === null || timeSlice === undefined)
      ? Math.floor(Date.now() / 1000 / 30)
      : Math.floor(Number(timeSlice));

    const counter = new Uint8Array(8);
    const dv = new DataView(counter.buffer);
    const high = Math.floor(slice / 0x100000000);
    const low = slice >>> 0;
    dv.setUint32(0, high, false);
    dv.setUint32(4, low, false);

    const hmac = hmacSha1(key, counter);
    const offset = hmac[hmac.length - 1] & 0x0F;
    const binary = ((hmac[offset] & 0x7F) << 24)
      | ((hmac[offset + 1] & 0xFF) << 16)
      | ((hmac[offset + 2] & 0xFF) << 8)
      | (hmac[offset + 3] & 0xFF);

    const mod = Math.pow(10, digits);
    return String(binary % mod).padStart(digits, '0');
  }

  function verifyTotpCode(secretBase32, enteredCode, windowSlices = 1, nowEpochSec = null) {
    const clean = String(enteredCode || '').replace(/\D/g, '');
    if (clean.length !== 6 || !secretBase32) {
      return { valid: false, slice: null };
    }
    const baseSlice = Math.floor((nowEpochSec !== null ? nowEpochSec : Date.now() / 1000) / 30);
    for (let offset = -windowSlices; offset <= windowSlices; offset++) {
      const slice = baseSlice + offset;
      const expected = computeTotpCode(secretBase32, slice, 6);
      if (expected === clean) {
        return { valid: true, slice };
      }
    }
    return { valid: false, slice: null };
  }

  // =========================================================================
  // 3. GERADOR DE QR CODE 100% LOCAL (ISO/IEC 18004 — BYTE MODE — EC LEVEL M)
  // Suporta Versões 1 a 10 (até 213 bytes — ideal para URIs otpauth://totp/...)
  // =========================================================================
  const QR_M_SPECS = [
    null,
    // [totalDataCodewords, ecPerBlock, [[numBlocks, dataPerBlock], ...]]
    { dataBytes: 16,  ecLen: 10, blocks: [[1, 16]], align: [] },
    { dataBytes: 28,  ecLen: 16, blocks: [[1, 28]], align: [6, 18] },
    { dataBytes: 44,  ecLen: 26, blocks: [[1, 44]], align: [6, 22] },
    { dataBytes: 64,  ecLen: 18, blocks: [[2, 32]], align: [6, 26] },
    { dataBytes: 86,  ecLen: 24, blocks: [[2, 43]], align: [6, 30] },
    { dataBytes: 108, ecLen: 16, blocks: [[4, 27]], align: [6, 34] },
    { dataBytes: 124, ecLen: 18, blocks: [[4, 31]], align: [6, 22, 38] },
    { dataBytes: 154, ecLen: 22, blocks: [[2, 38], [2, 39]], align: [6, 24, 42] },
    { dataBytes: 182, ecLen: 22, blocks: [[3, 36], [2, 37]], align: [6, 26, 46] },
    { dataBytes: 216, ecLen: 26, blocks: [[4, 43], [1, 44]], align: [6, 28, 50] }
  ];

  // Tabelas GF(256) com polinômio primitivo 0x11D
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGalois() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      for (let j = 0; j < ecLen - 1; j++) {
        res[j] = res[j + 1] ^ gfMul(gen[j + 1], factor);
      }
      res[ecLen - 1] = gfMul(gen[ecLen], factor);
    }
    return res;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(String(str || ''));
    }
    const raw = unescape(encodeURIComponent(String(str || '')));
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  function buildQrMatrix(text) {
    const payload = utf8Bytes(text);
    let version = 0;
    for (let v = 1; v <= 10; v++) {
      const charCountBits = v <= 9 ? 8 : 16;
      const neededBits = 4 + charCountBits + payload.length * 8;
      if (neededBits <= QR_M_SPECS[v].dataBytes * 8) {
        version = v;
        break;
      }
    }
    if (!version) return null;

    const spec = QR_M_SPECS[version];
    const size = version * 4 + 17;

    // 1. Codifica stream de bits (Modo Byte 0100)
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    pushBits(0b0100, 4);
    pushBits(payload.length, version <= 9 ? 8 : 16);
    for (let i = 0; i < payload.length; i++) pushBits(payload[i], 8);

    const maxBits = spec.dataBytes * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCodewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataCodewords.push(b);
    }
    const padBytes = [0xEC, 0x11];
    let padIdx = 0;
    while (dataCodewords.length < spec.dataBytes) {
      dataCodewords.push(padBytes[padIdx++ % 2]);
    }

    // 2. Divide em blocos + calcula Reed-Solomon + intercala
    const dataBlocks = [];
    const ecBlocks = [];
    let cursor = 0;
    for (const [count, len] of spec.blocks) {
      for (let b = 0; b < count; b++) {
        const slice = dataCodewords.slice(cursor, cursor + len);
        cursor += len;
        dataBlocks.push(slice);
        ecBlocks.push(rsRemainder(slice, spec.ecLen));
      }
    }

    const finalBytes = [];
    const maxDataLen = Math.max(...dataBlocks.map(b => b.length));
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) {
        if (i < blk.length) finalBytes.push(blk[i]);
      }
    }
    for (let i = 0; i < spec.ecLen; i++) {
      for (const blk of ecBlocks) finalBytes.push(blk[i]);
    }

    // 3. Monta matriz base com padrões funcionais
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, dark) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      modules[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const drawFinder = (top, left) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const dark = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFunc(r, c, dark);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Alignment patterns
    for (const r of spec.align) {
      for (const c of spec.align) {
        if (isFunc[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFunc(r + dr, c + dc, dark);
          }
        }
      }
    }

    // Dark module + reserva áreas de formato
    setFunc(size - 8, 8, true);
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      isFunc[8][size - 1 - i] = 1;
      isFunc[size - 1 - i][8] = 1;
    }

    // Version information (para versões >= 7)
    if (version >= 7) {
      let rem = version;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      const vBits = (version << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const dark = ((vBits >>> i) & 1) === 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunc(a, b, dark);
        setFunc(b, a, dark);
      }
    }

    // 4. Coloca bits de dados em zigue-zague
    const finalBits = [];
    for (const b of finalBytes) {
      for (let i = 7; i >= 0; i--) finalBits.push((b >>> i) & 1);
    }
    let bitPos = 0;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!isFunc[r][c]) {
            modules[r][c] = bitPos < finalBits.length ? finalBits[bitPos++] : 0;
          }
        }
      }
      upward = !upward;
    }

    // 5. Aplica melhor máscara (0..7) + bits de formato (EC Level M = 00)
    const maskCond = [
      (r, c) => (r + c) % 2 === 0,
      (r, c) => r % 2 === 0,
      (r, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    ];

    const writeFormatBits = (grid, maskIdx) => {
      const data5 = (0b00 << 3) | maskIdx; // EC Level M = 00
      let rem = data5;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const fBits = ((data5 << 10) | rem) ^ 0x5412;

      for (let i = 0; i <= 5; i++) grid[i][8] = (fBits >>> i) & 1;
      grid[7][8] = (fBits >>> 6) & 1;
      grid[8][8] = (fBits >>> 7) & 1;
      grid[8][7] = (fBits >>> 8) & 1;
      for (let i = 9; i < 15; i++) grid[8][14 - i] = (fBits >>> i) & 1;

      for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = (fBits >>> i) & 1;
      for (let i = 8; i < 15; i++) grid[size - 15 + i][8] = (fBits >>> i) & 1;
    };

    const scoreGrid = (grid) => {
      let penalty = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (grid[r][c] === grid[r][c - 1]) run++;
          else {
            if (run >= 5) penalty += 3 + (run - 5);
            run = 1;
          }
        }
        if (run >= 5) penalty += 3 + (run - 5);
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (grid[r][c] === grid[r - 1][c]) run++;
          else {
            if (run >= 5) penalty += 3 + (run - 5);
            run = 1;
          }
        }
        if (run >= 5) penalty += 3 + (run - 5);
      }
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const v = grid[r][c];
          if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
            penalty += 3;
          }
        }
      }
      return penalty;
    };

    let bestGrid = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const candidate = modules.map((row, r) => {
        const copy = new Uint8Array(row);
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && maskCond[m](r, c)) {
            copy[c] ^= 1;
          }
        }
        return copy;
      });
      writeFormatBits(candidate, m);
      const sc = scoreGrid(candidate);
      if (sc < bestScore) {
        bestScore = sc;
        bestGrid = candidate;
      }
    }

    return bestGrid;
  }

  function renderQrToCanvas(canvas, text, pixelSize = 220) {
    if (!canvas) return false;
    const matrix = buildQrMatrix(text);
    if (!matrix) return false;

    const quiet = 4;
    const count = matrix.length;
    const totalModules = count + quiet * 2;
    const scale = Math.max(2, Math.floor(pixelSize / totalModules));
    const finalSize = totalModules * scale;

    canvas.width = finalSize;
    canvas.height = finalSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, finalSize, finalSize);

    ctx.fillStyle = '#040A12';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (matrix[r][c]) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }
    return true;
  }

  return {
    base32Encode,
    base32Decode,
    generateSecret,
    formatSecret,
    buildOtpAuthUri,
    generateBackupCodes,
    normalizeBackupCode,
    computeTotpCode,
    verifyTotpCode,
    buildQrMatrix,
    renderQrToCanvas
  };
})();

window.TotpModule = TotpModule;
