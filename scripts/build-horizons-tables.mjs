#!/usr/bin/env node
/**
 * Build precomputed NASA/JPL Horizons state-vector ephemeris tables for Celestial Orrery.
 *
 * Plain Node.js 22+ script (built-in fetch, zero external dependencies).
 * Queries https://ssd.jpl.nasa.gov/api/horizons.api strictly ONE request at a time
 * with >= 1.1 s spacing between requests (per JPL API usage guidelines) and at most
 * 2 retries per body on transient network/server errors.
 *
 * Outputs in public/data/ephemeris/:
 *   - horizons-2026-2028.bin (or --out <path>)
 *   - README.txt
 *
 * Usage:
 *   node scripts/build-horizons-tables.mjs
 *   node scripts/build-horizons-tables.mjs --start 2026-01-01 --stop 2029-01-01
 *   node scripts/build-horizons-tables.mjs --only earth --stop 2026-01-05 --dry-run
 *   node scripts/build-horizons-tables.mjs --shift-year   # advances existing table window by +1 year
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(REPO_ROOT, 'public', 'data', 'ephemeris');

const HORIZONS_API_URL = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const REQUEST_SPACING_MS = 1150; // >= 1 second between requests per JPL API rule
const MAX_RETRIES = 2;

// Binary format constants — must stay in sync with src/data/horizonsEphemeris.ts
const MAGIC = 'HZE1';
const VERSION = 1;
const FILE_HEADER_BYTES = 32;
const BODY_ENTRY_BYTES = 48;
const BODY_ID_MAX_BYTES = 24;
const FLOATS_PER_SAMPLE = 6; // x, y, z (AU), vx, vy, vz (AU/day)

const DEFAULT_START = '2026-01-01';
const DEFAULT_STOP = '2029-01-01';

/**
 * Canonical Horizons body list verified against the Horizons lookup API & docs:
 * - Planets 199..899 + Pluto 999 (heliocentric 500@10, 1 d)
 * - Small bodies 1 Ceres ('1;') and 4 Vesta ('4;') using Horizons semicolon syntax (500@10, 1 d)
 * - Spacecraft Voyager 1 (-31), Voyager 2 (-32), Parker Solar Probe (-96), Juno (-61), JWST (-170) (500@10, 1 d)
 * - Moon 301 (geocentric 500@399, 6 h)
 */
const TARGET_BODIES = [
  { id: 'mercury', label: 'Mercury', command: '199', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: false },
  { id: 'venus', label: 'Venus', command: '299', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: false },
  { id: 'earth', label: 'Earth', command: '399', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: false },
  { id: 'mars', label: 'Mars', command: '499', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: false },
  { id: 'jupiter', label: 'Jupiter', command: '599', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: false },
  { id: 'saturn', label: 'Saturn', command: '699', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: false },
  { id: 'uranus', label: 'Uranus', command: '799', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: false },
  { id: 'neptune', label: 'Neptune', command: '899', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: false },
  { id: 'pluto', label: 'Pluto', command: '999', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: true },
  { id: 'ceres', label: '1 Ceres', command: '1;', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: true },
  { id: 'vesta', label: '4 Vesta', command: '4;', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: true },
  { id: 'moon', label: 'Moon (Luna)', command: '301', center: '500@399', centerCode: 399, step: '6 h', stepDays: 0.25, optional: false },
  { id: 'voyager-1', label: 'Voyager 1', command: '-31', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: true },
  { id: 'voyager-2', label: 'Voyager 2', command: '-32', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: true },
  { id: 'parker-solar-probe', label: 'Parker Solar Probe', command: '-96', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: true },
  { id: 'juno', label: 'Juno', command: '-61', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: true },
  { id: 'jwst', label: 'JWST', command: '-170', center: '500@10', centerCode: 10, step: '1 d', stepDays: 1, optional: true },
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseArgs(argv) {
  const opts = {
    start: DEFAULT_START,
    stop: DEFAULT_STOP,
    only: null,
    dryRun: false,
    shiftYear: false,
    outFile: 'horizons-2026-2028.bin',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--start' && argv[i + 1]) {
      opts.start = argv[++i];
    } else if (arg === '--stop' && argv[i + 1]) {
      opts.stop = argv[++i];
    } else if (arg === '--only' && argv[i + 1]) {
      opts.only = new Set(argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    } else if (arg === '--out' && argv[i + 1]) {
      opts.outFile = argv[++i];
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--shift-year') {
      opts.shiftYear = true;
    }
  }
  return opts;
}

function jdToIsoDate(jd) {
  const ms = (jd - 2440587.5) * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

function readExistingBinaryRange(binPath) {
  if (!fs.existsSync(binPath)) return null;
  const buf = fs.readFileSync(binPath);
  if (buf.length < FILE_HEADER_BYTES) return null;
  const magic = buf.subarray(0, 4).toString('ascii');
  if (magic !== MAGIC) return null;
  const startJd = buf.readDoubleLE(8);
  const stopJd = buf.readDoubleLE(16);
  return { startDate: jdToIsoDate(startJd), stopDate: jdToIsoDate(stopJd) };
}

function addOneYearIso(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${String(y + 1).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function buildHorizonsQueryUrl(body, startTime, stopTime) {
  // Encode each parameter cleanly; semicolons in COMMAND='1;' are encoded as %3B per Horizons docs.
  const params = [
    ['format', 'json'],
    ['COMMAND', `'${body.command}'`],
    ['OBJ_DATA', `'NO'`],
    ['MAKE_EPHEM', `'YES'`],
    ['EPHEM_TYPE', `'VECTORS'`],
    ['CENTER', `'${body.center}'`],
    ['START_TIME', `'${startTime}'`],
    ['STOP_TIME', `'${stopTime}'`],
    ['STEP_SIZE', `'${body.step}'`],
    ['REF_PLANE', `'ECLIPTIC'`],
    ['REF_SYSTEM', `'ICRF'`],
    ['OUT_UNITS', `'AU-D'`],
    ['VEC_TABLE', `'2'`],
    ['CSV_FORMAT', `'YES'`],
  ];
  const qs = params
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  return `${HORIZONS_API_URL}?${qs}`;
}

/**
 * Extracts CSV vector rows between $$SOE and $$EOE from a Horizons JSON response.
 * Throws a clear error if Horizons returned an error field or missing/truncated markers.
 */
export function parseHorizonsVectorResponse(jsonPayload, bodyLabel) {
  if (jsonPayload && typeof jsonPayload.error === 'string' && jsonPayload.error.trim()) {
    throw new Error(`Horizons API error for ${bodyLabel}: ${jsonPayload.error.trim()}`);
  }
  const resultText = typeof jsonPayload?.result === 'string' ? jsonPayload.result : '';
  if (!resultText) {
    throw new Error(`Horizons returned an empty result for ${bodyLabel}.`);
  }

  const soeIdx = resultText.indexOf('$$SOE');
  const eoeIdx = resultText.indexOf('$$EOE');
  if (soeIdx === -1 || eoeIdx === -1 || eoeIdx <= soeIdx) {
    // Pull the most diagnostic lines from Horizons result text
    const diagLines = resultText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('*') && !l.startsWith('API VERSION'))
      .slice(-6)
      .join(' | ');
    throw new Error(
      `Horizons did not return ephemeris rows ($$SOE/$$EOE) for ${bodyLabel}: ${diagLines || 'unknown error'}`
    );
  }

  const block = resultText.slice(soeIdx + 5, eoeIdx);
  const lines = block.split('\n');
  const samples = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split(',');
    // Format for VEC_TABLE=2 with CSV_FORMAT=YES:
    // JDTDB, Calendar Date (TDB), X, Y, Z, VX, VY, VZ,
    if (parts.length < 8) {
      throw new Error(`Unexpected Horizons CSV row for ${bodyLabel}: "${line}"`);
    }
    const jd = Number.parseFloat(parts[0]);
    const x = Number.parseFloat(parts[2]);
    const y = Number.parseFloat(parts[3]);
    const z = Number.parseFloat(parts[4]);
    const vx = Number.parseFloat(parts[5]);
    const vy = Number.parseFloat(parts[6]);
    const vz = Number.parseFloat(parts[7]);

    if (
      !Number.isFinite(jd) ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(z) ||
      !Number.isFinite(vx) ||
      !Number.isFinite(vy) ||
      !Number.isFinite(vz)
    ) {
      throw new Error(`Non-numeric Horizons vector values for ${bodyLabel} at row "${line}"`);
    }
    samples.push({ jd, x, y, z, vx, vy, vz });
  }

  if (samples.length < 2) {
    throw new Error(`Horizons returned fewer than 2 samples for ${bodyLabel} (${samples.length}).`);
  }

  // Extract Horizons target line for audit logging
  const targetMatch = resultText.match(/Target body name:\s*([^\n]+)/);
  const targetLine = targetMatch ? targetMatch[1].trim() : bodyLabel;

  return { samples, targetLine };
}

async function fetchBodyWithRetry(body, startTime, stopTime) {
  const url = buildHorizonsQueryUrl(body, startTime, stopTime);
  let lastErr = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    if (attempt > 0) {
      console.warn(`  Retry ${attempt}/${MAX_RETRIES} for ${body.label}...`);
      await sleep(1600 * attempt);
    }
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'CelestialOrrery-Horizons-TableBuilder/1.0' },
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        const msg = `HTTP ${res.status} for ${body.label}${errBody ? `: ${errBody.slice(0, 180)}` : ''}`;
        if (res.status >= 500 || res.status === 429) {
          lastErr = new Error(msg);
          continue;
        }
        throw new Error(msg);
      }
      const json = await res.json();
      return parseHorizonsVectorResponse(json, body.label);
    } catch (err) {
      lastErr = err;
      // Do not retry deterministic Horizons domain errors (e.g., no ephemeris coverage)
      if (
        err instanceof Error &&
        (err.message.includes('No ephemeris') ||
          err.message.includes('did not return ephemeris rows') ||
          err.message.includes('Horizons API error'))
      ) {
        throw err;
      }
    }
  }

  throw lastErr ?? new Error(`Failed to fetch Horizons data for ${body.label}`);
}

/**
 * Encodes fetched body state-vector series into the compact HZE1 binary format.
 */
export function encodeHorizonsBinary(bodySeriesList, rangeStartJd, rangeStopJd, defaultStepDays = 1) {
  const bodyCount = bodySeriesList.length;
  const headerTotalBytes = FILE_HEADER_BYTES + bodyCount * BODY_ENTRY_BYTES;

  let totalDataBytes = 0;
  for (const series of bodySeriesList) {
    totalDataBytes += series.samples.length * FLOATS_PER_SAMPLE * 4;
  }

  const buf = Buffer.alloc(headerTotalBytes + totalDataBytes);
  buf.write(MAGIC, 0, 4, 'ascii');
  buf.writeUInt16LE(VERSION, 4);
  buf.writeUInt16LE(bodyCount, 6);
  buf.writeDoubleLE(rangeStartJd, 8);
  buf.writeDoubleLE(rangeStopJd, 16);
  buf.writeFloatLE(defaultStepDays, 24);
  buf.writeUInt32LE(headerTotalBytes, 28);

  let dataOffset = headerTotalBytes;
  for (let i = 0; i < bodyCount; i += 1) {
    const series = bodySeriesList[i];
    const entryOffset = FILE_HEADER_BYTES + i * BODY_ENTRY_BYTES;
    const idBuf = Buffer.from(series.id, 'utf8');
    if (idBuf.length > BODY_ID_MAX_BYTES) {
      throw new Error(`Body ID "${series.id}" exceeds ${BODY_ID_MAX_BYTES} bytes.`);
    }
    idBuf.copy(buf, entryOffset);

    const startJd = series.samples[0].jd;
    const stepDays =
      series.samples.length >= 2
        ? Math.round((series.samples[1].jd - series.samples[0].jd) * 1e6) / 1e6
        : series.stepDays;

    buf.writeDoubleLE(startJd, entryOffset + 24);
    buf.writeFloatLE(stepDays, entryOffset + 32);
    buf.writeUInt32LE(series.samples.length, entryOffset + 36);
    buf.writeUInt32LE(series.centerCode, entryOffset + 40);
    buf.writeUInt32LE(dataOffset, entryOffset + 44);

    for (let s = 0; s < series.samples.length; s += 1) {
      const sample = series.samples[s];
      buf.writeFloatLE(sample.x, dataOffset);
      buf.writeFloatLE(sample.y, dataOffset + 4);
      buf.writeFloatLE(sample.z, dataOffset + 8);
      buf.writeFloatLE(sample.vx, dataOffset + 12);
      buf.writeFloatLE(sample.vy, dataOffset + 16);
      buf.writeFloatLE(sample.vz, dataOffset + 20);
      dataOffset += FLOATS_PER_SAMPLE * 4;
    }
  }

  return buf;
}

function buildReadmeText({
  fetchedIso,
  startTime,
  stopTime,
  rangeStartJd,
  rangeStopJd,
  fetchedBodies,
  skippedBodies,
  binFilename,
  byteLength,
}) {
  const lines = [
    'NASA/JPL Horizons Precomputed Ephemeris Table — Celestial Orrery',
    '================================================================',
    '',
    'Source      : NASA/JPL-Caltech Solar System Dynamics, Horizons System',
    '              https://ssd.jpl.nasa.gov/horizons/',
    'API         : https://ssd.jpl.nasa.gov/api/horizons.api (EPHEM_TYPE=VECTORS, VEC_TABLE=2)',
    `Date fetched: ${fetchedIso}`,
    `Time span   : ${startTime} to ${stopTime} (TDB, JD ${rangeStartJd.toFixed(1)} to ${rangeStopJd.toFixed(1)})`,
    'Frame       : Ecliptic of J2000.0 (REF_PLANE=ECLIPTIC, REF_SYSTEM=ICRF)',
    'Units       : Position (X, Y, Z) in AU; Velocity (VX, VY, VZ) in AU/day (OUT_UNITS=AU-D)',
    'Centers     : Heliocentric Sun (500@10) for planets, small bodies & deep-space probes;',
    '              Geocentric Earth (500@399) for Moon (301)',
    'Interpolation: Cubic Hermite spline using stored positions and velocities',
    `Binary file : ${binFilename} (${byteLength.toLocaleString('en-US')} bytes)`,
    '',
    `Included bodies (${fetchedBodies.length}):`,
  ];

  for (const b of fetchedBodies) {
    lines.push(
      `  - ${b.id.padEnd(20)} | ${b.targetLine} | center=${b.center} | step=${b.step} | samples=${b.samples.length}`
    );
  }

  if (skippedBodies.length > 0) {
    lines.push('', `Skipped bodies (${skippedBodies.length}):`);
    for (const s of skippedBodies) {
      lines.push(`  - ${s.id.padEnd(20)} | ${s.label} (${s.command}): ${s.reason}`);
    }
  }

  lines.push(
    '',
    'Data Policy:',
    '  Generated offline by scripts/build-horizons-tables.mjs so user browsers never',
    '  call the JPL Horizons API directly. U.S. Government / NASA JPL public-domain data.',
    ''
  );
  return lines.join('\n');
}

const MONTH_MAP = {
  JAN: '01',
  FEB: '02',
  MAR: '03',
  APR: '04',
  MAY: '05',
  JUN: '06',
  JUL: '07',
  AUG: '08',
  SEP: '09',
  OCT: '10',
  NOV: '11',
  DEC: '12',
};

function parseHorizonsCutoffIsoDate(errorMessage) {
  const m = errorMessage.match(/after A\.D\.\s+(\d{4})-([A-Z]{3})-(\d{2})/i);
  if (!m) return null;
  const year = Number(m[1]);
  const month = MONTH_MAP[m[2].toUpperCase()];
  const day = Number(m[3]);
  if (!month || !Number.isFinite(year) || !Number.isFinite(day)) return null;
  // Step back 1 day from the fractional cutoff timestamp so the stop date is safely inside coverage
  const dt = new Date(Date.UTC(year, Number(month) - 1, day));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const outPath = path.join(OUTPUT_DIR, opts.outFile);

  let startTime = opts.start;
  let stopTime = opts.stop;

  if (opts.shiftYear) {
    const existing = readExistingBinaryRange(outPath);
    if (existing) {
      startTime = addOneYearIso(existing.startDate);
      stopTime = addOneYearIso(existing.stopDate);
      console.log(`Shifting existing table range (${existing.startDate}..${existing.stopDate}) forward by 1 year -> ${startTime}..${stopTime}`);
    } else {
      console.log(`No existing table at ${outPath}; using default range ${startTime}..${stopTime}`);
    }
  }

  const bodiesToFetch = opts.only
    ? TARGET_BODIES.filter((b) => opts.only.has(b.id))
    : TARGET_BODIES;

  if (bodiesToFetch.length === 0) {
    throw new Error('No matching bodies selected.');
  }

  console.log(
    `Fetching ${bodiesToFetch.length} body series from NASA/JPL Horizons (${startTime} to ${stopTime}, >= ${REQUEST_SPACING_MS}ms spacing)...`
  );

  const fetchedBodies = [];
  const skippedBodies = [];

  for (let i = 0; i < bodiesToFetch.length; i += 1) {
    const body = bodiesToFetch[i];
    if (i > 0) {
      await sleep(REQUEST_SPACING_MS);
    }
    process.stdout.write(`  [${i + 1}/${bodiesToFetch.length}] ${body.label} (COMMAND='${body.command}', CENTER='${body.center}', STEP='${body.step}')... `);
    try {
      const { samples, targetLine } = await fetchBodyWithRetry(body, startTime, stopTime);
      console.log(`OK (${samples.length} samples, JD ${samples[0].jd}..${samples[samples.length - 1].jd})`);
      fetchedBodies.push({
        ...body,
        samples,
        targetLine,
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      const cutoffDate = body.optional ? parseHorizonsCutoffIsoDate(reason) : null;
      if (cutoffDate && cutoffDate > startTime && cutoffDate < stopTime) {
        console.log(`partial coverage (ends before ${stopTime}); retrying through ${cutoffDate}...`);
        await sleep(REQUEST_SPACING_MS);
        try {
          const { samples, targetLine } = await fetchBodyWithRetry(body, startTime, cutoffDate);
          console.log(`    -> OK (${samples.length} samples, ${startTime}..${cutoffDate})`);
          fetchedBodies.push({
            ...body,
            samples,
            targetLine: `${targetLine} [coverage ${startTime}..${cutoffDate}]`,
          });
          continue;
        } catch (retryErr) {
          const retryReason = retryErr instanceof Error ? retryErr.message : String(retryErr);
          console.log(`    -> FAILED: ${retryReason}`);
          skippedBodies.push({ ...body, reason: retryReason });
          continue;
        }
      }
      console.log(`FAILED: ${reason}`);
      if (body.optional) {
        skippedBodies.push({ ...body, reason });
      } else {
        throw new Error(`Required body ${body.label} failed: ${reason}`);
      }
    }
  }

  if (fetchedBodies.length === 0) {
    throw new Error('No bodies were fetched successfully.');
  }

  const rangeStartJd = Math.min(...fetchedBodies.map((b) => b.samples[0].jd));
  const rangeStopJd = Math.max(...fetchedBodies.map((b) => b.samples[b.samples.length - 1].jd));

  const binaryBuf = encodeHorizonsBinary(fetchedBodies, rangeStartJd, rangeStopJd, 1);

  if (opts.dryRun) {
    console.log(
      `Dry run complete: ${fetchedBodies.length} fetched, ${skippedBodies.length} skipped, binary would be ${binaryBuf.length} bytes.`
    );
    return;
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(outPath, binaryBuf);

  const readmePath = path.join(OUTPUT_DIR, 'README.txt');
  const readmeText = buildReadmeText({
    fetchedIso: new Date().toISOString().slice(0, 10),
    startTime,
    stopTime,
    rangeStartJd,
    rangeStopJd,
    fetchedBodies,
    skippedBodies,
    binFilename: opts.outFile,
    byteLength: binaryBuf.length,
  });
  fs.writeFileSync(readmePath, readmeText, 'utf8');

  console.log(`\nWrote ${outPath} (${binaryBuf.length.toLocaleString('en-US')} bytes)`);
  console.log(`Wrote ${readmePath}`);
  if (skippedBodies.length > 0) {
    console.log(`Skipped ${skippedBodies.length} body(ies):`);
    for (const s of skippedBodies) {
      console.log(`  - ${s.id}: ${s.reason}`);
    }
  }
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMainModule) {
  main().catch((err) => {
    console.error('\nHorizons build script failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
