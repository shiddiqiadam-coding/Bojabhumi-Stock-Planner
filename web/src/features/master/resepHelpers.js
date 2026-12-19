function pickProses(source) {
  return source?.proses ?? source?.cara;
}

function resolveProses(row, bahanMap) {
  return pickProses(row) ?? pickProses(bahanMap.get(row?.bahanId));
}

export function normalizeResepRows(resepData) {
  let raw = null;
  if (Array.isArray(resepData)) {
    raw = resepData;
  } else if (Array.isArray(resepData?.bahan)) {
    raw = resepData.bahan;
  } else if (Array.isArray(resepData?.items)) {
    raw = resepData.items;
  }
  if (!raw) return null;
  return raw.map((row) => ({
    bahanId: row.bahanId ?? row.bahan_id ?? row.id ?? '',
    proses: pickProses(row),
    jumlah: row.jumlah ?? row.gram ?? 0,
  }));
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
    } else {
      luar += jumlah;
    }
  }
  return { giling, luar };
}