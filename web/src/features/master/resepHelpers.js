const GRAM_SCALE = 10000;

function pickProses(source) {
  if (!source) return undefined;
  return source.proses ?? source.cara;
}

function resolveProses(row, bahanMap) {
  const fromRow = pickProses(row);
  if (fromRow) return fromRow;
  const bahanId = row ? row.bahanId : '';
  return pickProses(bahanMap.get(bahanId));
}

function roundGram(value) {
  return Math.round(value * GRAM_SCALE) / GRAM_SCALE;
}

function pickRawRows(resepData) {
  if (Array.isArray(resepData)) return resepData;
  if (Array.isArray(resepData?.bahan)) return resepData.bahan;
  if (Array.isArray(resepData?.items)) return resepData.items;
  return null;
}

function mapSingleRow(row, rowIndex) {
  return {
    rowKey: `row-${rowIndex}`,
    bahanId: row.bahanId ?? row.bahan_id ?? row.id ?? '',
    proses: pickProses(row),
    jumlah: row.jumlah ?? row.gram ?? 0,
  };
}

export function normalizeResepRows(resepData) {
  const raw = pickRawRows(resepData);
  if (!raw) return null;
  return raw.map((row, rowIndex) => mapSingleRow(row, rowIndex));
}

export function buildBahanMap(bahanList) {
  const map = new Map();
  for (const bahan of bahanList) {
    map.set(bahan.id, bahan);
  }
  return map;
}

export function sumResepTotals(items, bahanMap) {
  let giling = 0;
  let luar = 0;
  for (const row of items) {
    const proses = resolveProses(row, bahanMap);
    const jumlah = Number(row.jumlah || 0);
    if (proses === 'giling') {
      giling += jumlah;
    } else if (proses === 'luar') {
      luar += jumlah;
    }
  }
  return { giling: roundGram(giling), luar: roundGram(luar) };
}

function checkResepRow(row, seenIds) {
  if (!row.bahanId) return 'Pilih bahan untuk semua baris resep.';
  if (seenIds.has(row.bahanId)) return 'Ada bahan duplikat di resep.';
  const jumlah = Number(row.jumlah);
  if (!Number.isFinite(jumlah) || jumlah <= 0) return 'Jumlah setiap bahan harus lebih dari 0.';
  return '';
}

export function validateResepItems(items) {
  const seenIds = new Set();
  for (const row of items) {
    const message = checkResepRow(row, seenIds);
    if (message) return message;
    seenIds.add(row.bahanId);
  }
  return '';
}