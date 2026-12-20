const SELECT_PRODUK_RESEP_SQL = `
  SELECT
    produk.id AS produk_id,
    produk.nama AS produk_nama,
    produk.jenis AS produk_jenis,
    produk.aktif AS produk_aktif,
    bahan.id AS bahan_id,
    bahan.nama AS bahan_nama,
    bahan.cara AS bahan_cara,
    resep_bahan.jumlah AS jumlah
  FROM produk
  LEFT JOIN resep_bahan ON resep_bahan.produk_id = produk.id
  LEFT JOIN bahan ON bahan.id = resep_bahan.bahan_id
  WHERE produk.id = ANY($1::text[])
  ORDER BY produk.id, bahan.nama
`;

export async function findPengaturan(db) {
  const { rows } = await db.query('SELECT kunci, nilai FROM pengaturan ORDER BY kunci');
  return Object.fromEntries(rows.map(({ kunci, nilai }) => [kunci, nilai]));
}

function appendResepRow(product, row) {
  if (!row.bahan_id) {
    return;
  }
  product.resep.push({
    bahanId: row.bahan_id,
    nama: row.bahan_nama,
    cara: row.bahan_cara,
    jumlah: Number(row.jumlah),
  });
}

function mapProdukRows(rows) {
  const produkMap = new Map();
  for (const row of rows) {
    let product = produkMap.get(row.produk_id);
    if (!product) {
      product = {
        produkId: row.produk_id,
        nama: row.produk_nama,
        jenis: row.produk_jenis,
        aktif: row.produk_aktif,
        resep: [],
      };
      produkMap.set(row.produk_id, product);
    }
    appendResepRow(product, row);
  }
  return produkMap;
}

export async function findProdukWithResep(db, produkIds) {
  if (produkIds.length === 0) {
    return new Map();
  }
  const { rows } = await db.query(SELECT_PRODUK_RESEP_SQL, [produkIds]);
  return mapProdukRows(rows);
}