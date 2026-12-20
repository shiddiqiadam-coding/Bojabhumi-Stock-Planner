import {
  assertRule,
  buildJadwal,
  buildWarnings,
  createRuleError,
  formatTeksWa,
  validateWorkdays,
} from './hitung.jadwal.rules.js';

const GRAMS_PER_KG = 1000;
const PERCENT_DIVISOR = 100;
const MAX_SUSUT = 100;
const CEIL_EPSILON = 1e-9;
const VALID_CARA = new Set(['giling', 'luar']);
const KEMASAN_PATTERN = /^kemasan\b/i;

const isPositive = (num) => Number.isFinite(num) && num > 0;
const isKemasanBahan = (bahan) => KEMASAN_PATTERN.test(bahan.nama.trim());

function validatePengaturan(pengaturan) {
  assertRule(pengaturan && typeof pengaturan === 'object', 'INVALID_SETTING', 'Pengaturan produksi wajib diisi.');
  const {
    gramPerSachet,
    kemasPerHari,
    gilingKgPerHari,
    susutGiling,
    kirimHari,
    hariKerja,
    libur = [],
  } = pengaturan;
  assertRule(isPositive(gramPerSachet), 'INVALID_SETTING', 'Berat per sachet harus lebih dari 0.');
  assertRule(isPositive(kemasPerHari), 'INVALID_SETTING', 'Kapasitas kemas per hari harus lebih dari 0.');
  assertRule(isPositive(gilingKgPerHari), 'INVALID_SETTING', 'Kapasitas giling per hari harus lebih dari 0.');
  assertRule(Number.isFinite(susutGiling) && susutGiling >= 0 && susutGiling < MAX_SUSUT, 'INVALID_SETTING', 'Susut giling harus di antara 0 dan kurang dari 100%.');
  assertRule(Number.isInteger(kirimHari) && kirimHari >= 0, 'INVALID_SETTING', 'Lama kirim harus bilangan bulat 0 atau lebih.');
  return { gilingKgPerHari, kemasPerHari, susutGiling, kirimHari, ...validateWorkdays(hariKerja, libur) };
}

function resolveNama(entry, produkId) {
  return typeof entry.nama === 'string' && entry.nama.trim() ? entry.nama.trim() : produkId;
}

const isValidAmount = (amount, requireInt) => isPositive(amount) && (!requireInt || Number.isInteger(amount));

function checkResep(product) {
  for (const bahan of product.resep) {
    assertRule(bahan && typeof bahan.nama === 'string' && bahan.nama.trim() !== '', 'INVALID_INPUT', `Nama bahan resep ${product.nama} wajib diisi.`);
    assertRule(VALID_CARA.has(bahan.cara), 'INVALID_INPUT', `Cara bahan ${bahan.nama} pada ${product.nama} harus giling atau luar.`);
    assertRule(Number.isFinite(bahan.jumlah) && bahan.jumlah >= 0, 'INVALID_INPUT', `Takaran ${bahan.nama} pada ${product.nama} tidak valid.`);
  }
}

function checkEntry(entry, spec) {
  const validId = Boolean(entry && typeof entry.produkId === 'string' && entry.produkId.trim());
  assertRule(validId, 'INVALID_INPUT', 'Setiap baris produk wajib memiliki produkId.');
  assertRule(entry.jenis === undefined || entry.jenis === spec.jenis, 'INVALID_INPUT', `Produk ${entry.produkId} bukan jenis ${spec.jenis}.`);
  assertRule(isValidAmount(entry[spec.field], spec.integer), 'INVALID_INPUT', `Jumlah ${spec.jenis} untuk ${entry.produkId} tidak valid.`);
  const produkId = entry.produkId.trim();
  const resep = Array.isArray(entry.resep) ? entry.resep : [];
  return { produkId, nama: resolveNama(entry, produkId), amount: entry[spec.field], resep };
}

function mergeEntry(merged, clean, fieldName) {
  const prev = merged.get(clean.produkId);
  if (!prev) {
    merged.set(clean.produkId, { produkId: clean.produkId, nama: clean.nama, [fieldName]: clean.amount, resep: clean.resep });
    return;
  }
  prev[fieldName] += clean.amount;
  if (prev.resep.length === 0) prev.resep = clean.resep;
}

function normalizeEntries(entries, spec, missingRecipes) {
  assertRule(Array.isArray(entries), 'INVALID_INPUT', `Daftar ${spec.jenis} harus berupa array.`);
  const merged = new Map();
  for (const entry of entries) mergeEntry(merged, checkEntry(entry, spec), spec.field);
  const products = Array.from(merged.values());
  for (const product of products) {
    if (product.resep.length === 0) missingRecipes.push(product);
    else checkResep(product);
  }
  return products;
}

function addEntryAmount(targetMap, bahan, extra) {
  if (extra.amount === 0) return;
  const cleanName = bahan.nama.trim();
  const mapKey = bahan.bahanId || cleanName.toLowerCase();
  const current = targetMap.get(mapKey);
  if (current) {
    current[extra.field] += extra.amount;
    return;
  }
  targetMap.set(mapKey, { nama: cleanName, [extra.field]: extra.amount });
}

function addProductBahan(maps, product, scale) {
  let hasKemasan = false;
  for (const bahan of product.resep) {
    if (isKemasanBahan(bahan)) {
      hasKemasan = true;
      addEntryAmount(maps.kemasanMap, bahan, { amount: scale.unit * bahan.jumlah, field: 'jumlah' });
    } else {
      const isGiling = bahan.cara === 'giling';
      const target = isGiling ? maps.gilingMap : maps.luarMap;
      addEntryAmount(target, bahan, { amount: scale.kgFactor * bahan.jumlah, field: isGiling ? 'bubukKg' : 'kg' });
    }
  }
  return hasKemasan;
}

function aggregateBahan(sachetList, kiloanList) {
  const maps = { gilingMap: new Map(), luarMap: new Map(), kemasanMap: new Map() };
  let totalSachet = 0;
  for (const product of sachetList) {
    totalSachet += product.qty;
    const hasKemasan = addProductBahan(maps, product, { unit: product.qty, kgFactor: product.qty / GRAMS_PER_KG });
    if (!hasKemasan) {
      addEntryAmount(maps.kemasanMap, { nama: 'Sachet' }, { amount: product.qty, field: 'jumlah' });
    }
  }
  for (const product of kiloanList) {
    addProductBahan(maps, product, { unit: product.kg, kgFactor: product.kg });
  }
  return { ...maps, totalSachet };
}

function buildGilingTotals(gilingMap, susutGiling) {
  const factor = 1 - susutGiling / PERCENT_DIVISOR;
  let bubukKg = 0;
  const gilingList = Array.from(gilingMap.values()).map((bahan) => {
    bubukKg += bahan.bubukKg;
    return { nama: bahan.nama, bubukKg: bahan.bubukKg, mentahKg: bahan.bubukKg / factor };
  });
  return { gilingList, bubukKg, mentahKg: bubukKg / factor };
}

function assertNoMissingRecipes(missingRecipes) {
  if (missingRecipes.length === 0) return;
  const names = missingRecipes.map((row) => row.nama).join(', ');
  const produkTanpaResep = missingRecipes.map((row) => row.produkId);
  throw createRuleError('MISSING_RECIPE', `Resep ${names} belum diisi, bahan tidak bisa dihitung.`, { produkTanpaResep });
}

function computeOutputs(lists, config) {
  const { gilingMap, luarMap, kemasanMap, totalSachet } = aggregateBahan(lists.sachetList, lists.kiloanList);
  const { gilingList, bubukKg, mentahKg } = buildGilingTotals(gilingMap, config.susutGiling);
  const hariGiling = mentahKg > 0 ? Math.ceil(mentahKg / config.gilingKgPerHari - CEIL_EPSILON) : 0;
  const hariKemas = totalSachet > 0 ? Math.ceil(totalSachet / config.kemasPerHari - CEIL_EPSILON) : 0;
  return {
    totalSachet,
    bubukKg,
    mentahKg,
    gilingList,
    luarList: Array.from(luarMap.values()),
    kemasanList: Array.from(kemasanMap.values()),
    hariGiling,
    hariKemas,
  };
}

function resolvePlanInputs(input = {}) {
  return {
    sachet: input.sachet === undefined ? [] : input.sachet,
    kiloan: input.kiloan === undefined ? [] : input.kiloan,
    mulai: input.mulai === undefined ? null : input.mulai,
    saranByProduk: input.saranByProduk === undefined ? {} : input.saranByProduk,
  };
}

export { formatTeksWa };

export function calculateKebutuhanBahan(input = {}) {
  const config = validatePengaturan(input.pengaturan);
  const planInput = resolvePlanInputs(input);
  const missingRecipes = [];
  const sachetList = normalizeEntries(planInput.sachet, { jenis: 'sachet', field: 'qty', integer: true }, missingRecipes);
  const kiloanList = normalizeEntries(planInput.kiloan, { jenis: 'kiloan', field: 'kg', integer: false }, missingRecipes);
  assertRule(sachetList.length > 0 || kiloanList.length > 0, 'EMPTY_PLAN', 'Belum ada racikan yang diisi.');
  assertNoMissingRecipes(missingRecipes);
  const totals = computeOutputs({ sachetList, kiloanList }, config);
  const { jadwal, shiftWarning } = buildJadwal({ hariGiling: totals.hariGiling, hariKemas: totals.hariKemas }, planInput.mulai, config);
  const peringatan = buildWarnings(sachetList, planInput.saranByProduk, shiftWarning);
  const teksWa = formatTeksWa({ sachetList, kiloanList, ...totals, jadwal, peringatan });
  return {
    totalSachet: totals.totalSachet,
    bubukKg: totals.bubukKg,
    mentahKg: totals.mentahKg,
    giling: totals.gilingList,
    luar: totals.luarList,
    kemasan: totals.kemasanList,
    jadwal,
    peringatan,
    teksWa,
  };
}