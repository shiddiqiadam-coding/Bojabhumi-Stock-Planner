const DECIMAL_FACTOR = 1000;

function roundJumlah(value) {
  return Math.round(value * DECIMAL_FACTOR) / DECIMAL_FACTOR;
}

export function pickChangedFields(current, patch, allowedKeys) {
  const sebelum = {};
  const sesudah = {};
  for (const key of allowedKeys) {
    if (patch[key] !== undefined && current[key] !== patch[key]) {
      sebelum[key] = current[key];
      sesudah[key] = patch[key];
    }
  }
  return { sebelum, sesudah };
}

export function hasChanges(sesudah) {
  return Object.keys(sesudah).length > 0;
}

export function buildResepResponse(produk, rows) {
  const bahan = rows.map((row) => ({
    bahanId: row.bahan_id,
    nama: row.nama,
    jumlah: Number(row.jumlah),
    cara: row.cara,
  }));
  const totalGiling = roundJumlah(
    bahan.filter((baris) => baris.cara === 'giling').reduce((sum, baris) => sum + baris.jumlah, 0),
  );
  const totalLuar = roundJumlah(
    bahan.filter((baris) => baris.cara === 'luar').reduce((sum, baris) => sum + baris.jumlah, 0),
  );
  return {
    produkId: produk.id,
    satuan: produk.jenis === 'sachet' ? 'gram/sachet' : 'gram/kg',
    bahan,
    totalGiling,
    totalLuar,
  };
}