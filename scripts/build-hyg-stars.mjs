#!/usr/bin/env node
/**
 * Build compact binary and JSON star catalogue files from the HYG v4.4 database
 * (David Nash / astronexus, CC BY-SA 4.0) for Celestial Orrery.
 *
 * Usage:
 *   node scripts/build-hyg-stars.mjs                  # Downloads HYG v4.4 once from Codeberg
 *   node scripts/build-hyg-stars.mjs path/to/file.csv.gz  # Builds from a local .csv.gz or .csv file
 *
 * Outputs into public/data/stars/:
 *   - hyg-bright.bin      (apparent visual magnitude <= 6.5)
 *   - hyg-full.bin        (all non-Sun stars in HYG v4.4)
 *   - hyg-names.json      (proper names, Bayer/Flamsteed labels & bright HIP/spectral metadata)
 *   - README-LICENSE.txt  (CC BY-SA 4.0 attribution & share-alike notice)
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(REPO_ROOT, 'public', 'data', 'stars');

// Codeberg stores hyg_v44.csv.gz in Git LFS, so /media/ returns the real gzipped file.
const HYG_DOWNLOAD_URL =
  'https://codeberg.org/astronexus/hyg/media/branch/main/data/hyg/CURRENT/hyg_v44.csv.gz';
const HYG_FALLBACK_RAW_URL =
  'https://codeberg.org/astronexus/hyg/raw/branch/main/data/hyg/CURRENT/hyg_v44.csv.gz';

// Binary layout constants — must stay in sync with src/data/hygStars.ts
const HYG_BINARY_MAGIC = 'HYG1';
const HYG_BINARY_VERSION = 1;
const HYG_HEADER_BYTES = 16;
const HYG_RECORD_BYTES = 24;
const HYG_BRIGHT_MAG_LIMIT = 6.5;
const HYG_UNKNOWN_CI_SENTINEL = 32767;
// Per HYG README: dist >= 100000 parsecs marks missing or dubious parallax data.
const HYG_UNKNOWN_DIST_THRESHOLD_PC = 100000;

// J2000 mean obliquity of the ecliptic — matches src/data/celestialCoordinates.ts exactly.
const J2000_OBLIQUITY_RAD = (23.4392911 * Math.PI) / 180;
const COS_OBLIQUITY = Math.cos(J2000_OBLIQUITY_RAD);
const SIN_OBLIQUITY = Math.sin(J2000_OBLIQUITY_RAD);

// Canonical 88 IAU 3-letter constellation codes (1-indexed in packedMeta; 0 = unknown).
const IAU_CONSTELLATION_CODES = [
  'And', 'Ant', 'Aps', 'Aql', 'Aqr', 'Ara', 'Ari', 'Aur', 'Boo', 'Cae',
  'Cam', 'Cap', 'Car', 'Cas', 'Cen', 'Cep', 'Cet', 'Cha', 'Cir', 'CMa',
  'CMi', 'Cnc', 'Col', 'Com', 'CrA', 'CrB', 'Crt', 'Cru', 'Crv', 'CVn',
  'Cyg', 'Del', 'Dor', 'Dra', 'Equ', 'Eri', 'For', 'Gem', 'Gru', 'Her',
  'Hor', 'Hya', 'Hyi', 'Ind', 'Lac', 'Leo', 'Lep', 'Lib', 'LMi', 'Lup',
  'Lyn', 'Lyr', 'Men', 'Mic', 'Mon', 'Mus', 'Nor', 'Oct', 'Oph', 'Ori',
  'Pav', 'Peg', 'Per', 'Phe', 'Pic', 'PsA', 'Psc', 'Pup', 'Pyx', 'Ret',
  'Scl', 'Sco', 'Sct', 'Ser', 'Sex', 'Sge', 'Sgr', 'Tau', 'Tel', 'TrA',
  'Tri', 'Tuc', 'UMa', 'UMi', 'Vel', 'Vir', 'Vol', 'Vul',
];

const CONSTELLATION_INDEX_BY_LOWER = new Map(
  IAU_CONSTELLATION_CODES.map((code, idx) => [code.toLowerCase(), idx + 1])
);

const SPECTRAL_CLASS_CODES = {
  O: 1,
  B: 2,
  A: 3,
  F: 4,
  G: 5,
  K: 6,
  M: 7,
  C: 8,
  S: 9,
  D: 10,
  W: 11,
  L: 12,
  R: 13,
  N: 14,
};

const BAYER_GREEK_MAP = {
  alp: 'α',
  bet: 'β',
  gam: 'γ',
  del: 'δ',
  eps: 'ε',
  zet: 'ζ',
  eta: 'η',
  the: 'θ',
  iot: 'ι',
  kap: 'κ',
  lam: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  omi: 'ο',
  pi: 'π',
  rho: 'ρ',
  sig: 'σ',
  tau: 'τ',
  ups: 'υ',
  phi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  ome: 'ω',
};

/**
 * Matches `equatorialDegToSceneDir(raDeg, decDeg)` in src/data/celestialCoordinates.ts:
 * J2000 Equatorial (RA deg, Dec deg) -> Y-up Ecliptic scene unit vector.
 */
function equatorialDegToSceneDir(raDeg, decDeg) {
  const ra = (raDeg * Math.PI) / 180;
  const dec = (decDeg * Math.PI) / 180;
  const cosDec = Math.cos(dec);
  const xEq = cosDec * Math.cos(ra);
  const yEq = cosDec * Math.sin(ra);
  const zEq = Math.sin(dec);

  const xEcl = xEq;
  const yEcl = yEq * COS_OBLIQUITY + zEq * SIN_OBLIQUITY;
  const zEcl = -yEq * SIN_OBLIQUITY + zEq * COS_OBLIQUITY;

  // Scene uses Y-up Ecliptic: (xEcl, zEcl, yEcl)
  const len = Math.hypot(xEcl, zEcl, yEcl) || 1;
  return [xEcl / len, zEcl / len, yEcl / len];
}

/**
 * Parses a single RFC-4180 CSV line (handles quoted fields and escaped quotes).
 */
export function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current);
      current = '';
    } else if (ch === '\r') {
      // ignore CR
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

/**
 * Encodes primary spectral class + subclass digit into 8 bits:
 * low 4 bits = spectral class (0..15), high 4 bits = subclass digit (0..9, 15 = unknown).
 */
function encodeSpectralByte(spect) {
  if (!spect) return 0xf0;
  const trimmed = spect.trim();
  if (!trimmed) return 0xf0;
  // Handle white dwarfs like "DA2" or "DC" or normal types like "A1V", "sdB2", "gK0"
  let candidate = trimmed;
  if (candidate.startsWith('sd') || candidate.startsWith('esd')) {
    candidate = candidate.replace(/^e?sd/i, '');
  } else if (/^[a-z][OBAFGKMCSDWLRN]/.test(candidate)) {
    candidate = candidate.slice(1);
  }
  const letter = candidate[0]?.toUpperCase() ?? '';
  const classCode = SPECTRAL_CLASS_CODES[letter] ?? (letter ? 15 : 0);
  const subMatch = candidate.slice(1).match(/^([0-9])/);
  const subCode = subMatch ? Number(subMatch[1]) : 15;
  return (subCode << 4) | (classCode & 0x0f);
}

/**
 * Packs Hipparcos ID (17 bits), constellation index (7 bits), and coarse spectral byte (8 bits)
 * into a single unsigned 32-bit integer.
 */
function packStarMeta(hip, conCode, spect) {
  const safeHip = Number.isInteger(hip) && hip > 0 && hip <= 131071 ? hip : 0;
  const conIdx = conCode ? (CONSTELLATION_INDEX_BY_LOWER.get(conCode.trim().toLowerCase()) ?? 0) : 0;
  const spectByte = encodeSpectralByte(spect);
  return ((spectByte << 24) | ((conIdx & 0x7f) << 17) | (safeHip & 0x1ffff)) >>> 0;
}

/**
 * Formats a clean human-readable Bayer/Flamsteed designation from HYG columns.
 */
function formatBayerFlamsteed(bayerRaw, flamRaw, conRaw, bfRaw) {
  const bayer = (bayerRaw || '').trim();
  const flam = (flamRaw || '').trim();
  const con = (conRaw || '').trim();

  if (bayer) {
    const match = bayer.match(/^([A-Za-z]+)([0-9]*)$/);
    const greek = match ? BAYER_GREEK_MAP[match[1].toLowerCase()] : null;
    const bayerLabel = greek ? `${greek}${match[2] || ''}` : bayer;
    return con ? `${bayerLabel} ${con}` : bayerLabel;
  }
  if (flam) {
    return con ? `${flam} ${con}` : flam;
  }
  const bf = (bfRaw || '').trim();
  if (!bf) return '';
  return bf.replace(/\s+/g, ' ');
}

/**
 * Parses HYG CSV text using column names read dynamically from the header row.
 */
export function parseHygCsv(csvText) {
  const lines = csvText.split('\n');
  if (lines.length < 2) {
    throw new Error('HYG CSV input is empty or missing data rows.');
  }

  const headerFields = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const colIndex = new Map(headerFields.map((name, idx) => [name, idx]));

  const requiredCols = ['id', 'ra', 'dec', 'dist', 'mag', 'ci', 'proper', 'bf', 'hip', 'hd', 'spect', 'con'];
  for (const col of requiredCols) {
    if (!colIndex.has(col)) {
      throw new Error(`HYG CSV is missing expected column "${col}". Found headers: ${headerFields.join(', ')}`);
    }
  }

  const idxId = colIndex.get('id');
  const idxHip = colIndex.get('hip');
  const idxHd = colIndex.get('hd');
  const idxBf = colIndex.get('bf');
  const idxProper = colIndex.get('proper');
  const idxRa = colIndex.get('ra');
  const idxDec = colIndex.get('dec');
  const idxDist = colIndex.get('dist');
  const idxMag = colIndex.get('mag');
  const idxCi = colIndex.get('ci');
  const idxSpect = colIndex.get('spect');
  const idxBayer = colIndex.get('bayer');
  const idxFlam = colIndex.get('flam');
  const idxCon = colIndex.get('con');

  const stars = [];
  let skippedSun = 0;
  let skippedInvalid = 0;

  for (let i = 1; i < lines.length; i += 1) {
    const rawLine = lines[i];
    if (!rawLine || !rawLine.trim()) continue;
    const row = parseCsvLine(rawLine);
    if (row.length < headerFields.length - 2) {
      skippedInvalid += 1;
      continue;
    }

    const id = Number.parseInt(row[idxId], 10);
    const proper = (row[idxProper] || '').trim();
    const mag = Number.parseFloat(row[idxMag]);
    const raHours = Number.parseFloat(row[idxRa]);
    const decDeg = Number.parseFloat(row[idxDec]);

    // Skip the Sun row (id 0, proper "Sol", or apparent mag < -20)
    if (id === 0 || proper.toLowerCase() === 'sol' || (Number.isFinite(mag) && mag < -20)) {
      skippedSun += 1;
      continue;
    }

    if (!Number.isFinite(raHours) || !Number.isFinite(decDeg) || !Number.isFinite(mag)) {
      skippedInvalid += 1;
      continue;
    }

    const distRaw = Number.parseFloat(row[idxDist]);
    const distPc =
      Number.isFinite(distRaw) && distRaw > 0 && distRaw < HYG_UNKNOWN_DIST_THRESHOLD_PC
        ? distRaw
        : 0;

    const ciStr = (row[idxCi] || '').trim();
    const ciParsed = ciStr === '' ? Number.NaN : Number.parseFloat(ciStr);
    const ci = Number.isFinite(ciParsed) ? ciParsed : null;

    const hipParsed = Number.parseInt(row[idxHip], 10);
    const hip = Number.isInteger(hipParsed) && hipParsed > 0 ? hipParsed : 0;

    const hdParsed = Number.parseInt(row[idxHd], 10);
    const hd = Number.isInteger(hdParsed) && hdParsed > 0 ? hdParsed : 0;

    const spect = (row[idxSpect] || '').trim();
    const con = (row[idxCon] || '').trim();
    const bayer = idxBayer !== undefined ? (row[idxBayer] || '').trim() : '';
    const flam = idxFlam !== undefined ? (row[idxFlam] || '').trim() : '';
    const bf = formatBayerFlamsteed(bayer, flam, con, row[idxBf]);

    // In HYG, ra is in J2000 hours [0, 24); convert to degrees for equatorialDegToSceneDir.
    const [dx, dy, dz] = equatorialDegToSceneDir(raHours * 15, decDeg);

    stars.push({
      id: Number.isFinite(id) ? id : i,
      dx,
      dy,
      dz,
      distPc,
      mag,
      ci,
      hip,
      hd,
      proper,
      bf,
      spect,
      con,
    });
  }

  // Sort brightest-first so hyg-bright.bin indices 0..(brightCount-1) match hyg-full.bin indices identically!
  stars.sort((a, b) => {
    if (a.mag !== b.mag) return a.mag - b.mag;
    return a.id - b.id;
  });

  return { stars, skippedSun, skippedInvalid };
}

/**
 * Encodes an array of star records into the HYG1 binary Buffer.
 */
export function encodeStarsToBinary(stars, isBrightSubset) {
  const buf = Buffer.allocUnsafe(HYG_HEADER_BYTES + stars.length * HYG_RECORD_BYTES);
  buf.write(HYG_BINARY_MAGIC, 0, 4, 'ascii');
  buf.writeUInt16LE(HYG_BINARY_VERSION, 4);
  buf.writeUInt16LE(HYG_RECORD_BYTES, 6);
  buf.writeUInt32LE(stars.length, 8);
  buf.writeUInt32LE(isBrightSubset ? 1 : 0, 12);

  let offset = HYG_HEADER_BYTES;
  for (let i = 0; i < stars.length; i += 1) {
    const s = stars[i];
    buf.writeFloatLE(s.dx, offset);
    buf.writeFloatLE(s.dy, offset + 4);
    buf.writeFloatLE(s.dz, offset + 8);
    buf.writeFloatLE(s.distPc, offset + 12);

    const mag100 = Math.max(-32767, Math.min(32767, Math.round(s.mag * 100)));
    buf.writeInt16LE(mag100, offset + 16);

    const ci1000 =
      s.ci === null
        ? HYG_UNKNOWN_CI_SENTINEL
        : Math.max(-32766, Math.min(32766, Math.round(s.ci * 1000)));
    buf.writeInt16LE(ci1000, offset + 18);

    const packedMeta = packStarMeta(s.hip, s.con, s.spect);
    buf.writeUInt32LE(packedMeta, offset + 20);
    offset += HYG_RECORD_BYTES;
  }

  return buf;
}

/**
 * Builds the compact hyg-names.json payload for stars that have a proper name,
 * Bayer/Flamsteed label, or notable bright-star HIP/HD/spectral details.
 */
export function buildNamesPayload(stars, brightCount) {
  const entries = {};
  let namedCount = 0;

  for (let i = 0; i < stars.length; i += 1) {
    const s = stars[i];
    const isBright = i < brightCount;
    const hasNameOrBf = Boolean(s.proper || s.bf);
    // Keep all stars with a proper name or Bayer/Flamsteed designation, plus bright naked-eye stars with HIP/HD/spectral detail.
    if (!hasNameOrBf && !(isBright && (s.hip > 0 || s.hd > 0 || s.spect))) {
      continue;
    }

    const entry = {};
    if (s.proper) entry.n = s.proper;
    if (s.bf) entry.bf = s.bf;
    if (s.hip > 0) entry.h = s.hip;
    if (s.hd > 0 && (hasNameOrBf || isBright)) entry.hd = s.hd;
    if (s.spect) entry.s = s.spect;
    if (s.con) entry.c = s.con;

    if (Object.keys(entry).length > 0) {
      entries[String(i)] = entry;
      namedCount += 1;
    }
  }

  return {
    version: HYG_BINARY_VERSION,
    source: 'HYG Database v4.4 (David Nash / astronexus)',
    license: 'CC BY-SA 4.0',
    brightCount,
    totalCount: stars.length,
    namedCount,
    stars: entries,
  };
}

function buildLicenseText(brightCount, totalCount) {
  return [
    'HYG Star Catalogue Derived Data — Licence & Attribution',
    '=======================================================',
    '',
    'The binary and JSON star catalogue files in this directory:',
    '  - hyg-bright.bin (' + brightCount.toLocaleString('en-US') + ' stars, visual magnitude <= 6.5)',
    '  - hyg-full.bin (' + totalCount.toLocaleString('en-US') + ' stars, full non-Sun HYG v4.4 catalogue)',
    '  - hyg-names.json (proper names, Bayer/Flamsteed designations, and catalog metadata)',
    '',
    'are derived from the HYG Database v4.4 by David Nash (astronexus):',
    '  https://codeberg.org/astronexus/hyg',
    '  https://www.astronexus.com/hyg',
    '',
    'Original Database Licence:',
    '  Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)',
    '  https://creativecommons.org/licenses/by-sa/4.0/',
    '',
    'Share-Alike Notice:',
    '  These derived files are shared under the same CC BY-SA 4.0 licence.',
    '  They were generated by scripts/build-hyg-stars.mjs with J2000 equatorial',
    '  coordinates transformed into the app ecliptic scene direction frame.',
    '',
  ].join('\n');
}

function isGzipBuffer(buf) {
  return buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b;
}

async function loadInputCsvText(localPathArg) {
  if (localPathArg) {
    const resolved = path.resolve(process.cwd(), localPathArg);
    const raw = fs.readFileSync(resolved);
    if (isGzipBuffer(raw)) {
      return zlib.gunzipSync(raw).toString('utf8');
    }
    return raw.toString('utf8');
  }

  const urls = [HYG_DOWNLOAD_URL, HYG_FALLBACK_RAW_URL];
  let lastErr = null;
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'CelestialOrrery-HYG-Builder/1.0' },
        redirect: 'follow',
      });
      if (!res.ok) {
        lastErr = new Error(`HTTP ${res.status} fetching ${url}`);
        continue;
      }
      const arrBuf = await res.arrayBuffer();
      const raw = Buffer.from(arrBuf);
      if (isGzipBuffer(raw)) {
        return zlib.gunzipSync(raw).toString('utf8');
      }
      const text = raw.toString('utf8');
      if (text.startsWith('version https://git-lfs.github.com/spec/v1')) {
        lastErr = new Error(`URL returned a Git LFS pointer instead of gzip data: ${url}`);
        continue;
      }
      return text;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('Unable to download HYG v4.4 catalogue.');
}

async function main() {
  const localPathArg = process.argv[2] || null;
  console.log(
    localPathArg
      ? `Reading HYG catalogue from local path: ${localPathArg}`
      : `Downloading HYG v4.4 from ${HYG_DOWNLOAD_URL}...`
  );

  const csvText = await loadInputCsvText(localPathArg);
  const { stars, skippedSun, skippedInvalid } = parseHygCsv(csvText);

  const brightStars = stars.filter((s) => s.mag <= HYG_BRIGHT_MAG_LIMIT);
  const brightBuf = encodeStarsToBinary(brightStars, true);
  const fullBuf = encodeStarsToBinary(stars, false);
  const namesPayload = buildNamesPayload(stars, brightStars.length);
  const namesJson = JSON.stringify(namesPayload);
  const licenseTxt = buildLicenseText(brightStars.length, stars.length);

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const brightPath = path.join(OUTPUT_DIR, 'hyg-bright.bin');
  const fullPath = path.join(OUTPUT_DIR, 'hyg-full.bin');
  const namesPath = path.join(OUTPUT_DIR, 'hyg-names.json');
  const licensePath = path.join(OUTPUT_DIR, 'README-LICENSE.txt');

  fs.writeFileSync(brightPath, brightBuf);
  fs.writeFileSync(fullPath, fullBuf);
  fs.writeFileSync(namesPath, namesJson, 'utf8');
  fs.writeFileSync(licensePath, licenseTxt, 'utf8');

  console.log(`Parsed ${stars.length.toLocaleString('en-US')} stars (skipped Sun: ${skippedSun}, invalid: ${skippedInvalid}).`);
  console.log(`  hyg-bright.bin : ${brightStars.length.toLocaleString('en-US')} stars (${brightBuf.length.toLocaleString('en-US')} bytes)`);
  console.log(`  hyg-full.bin   : ${stars.length.toLocaleString('en-US')} stars (${fullBuf.length.toLocaleString('en-US')} bytes)`);
  console.log(`  hyg-names.json : ${namesPayload.namedCount.toLocaleString('en-US')} entries (${Buffer.byteLength(namesJson, 'utf8').toLocaleString('en-US')} bytes)`);
  console.log(`  README-LICENSE.txt written to ${licensePath}`);
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMainModule) {
  main().catch((err) => {
    console.error('Failed to build HYG star files:', err);
    process.exit(1);
  });
}
