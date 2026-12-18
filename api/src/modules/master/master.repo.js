export async function findProdukList(db, jenis) {
  if (jenis) {
    const { rows } = await db.query(
      'SELECT id, nama, jenis, harga, aktif FROM produk WHERE jenis = $1 ORDER BY id',
      [jenis],
    );
    return rows;
  }
  const { rows } = await db.query(
    'SELECT id, nama, jenis, harga, aktif FROM produk ORDER BY id',
  );
  return rows;
}

export async function findProdukById(db, id) {
  const { rows } = await db.query(
    'SELECT id, nama, jenis, harga, aktif FROM produk WHERE id = $1',
    [id],
  );
  return rows[0] ?? null;
}

export async function findProdukByIdAndLock(tx, id) {
  const { rows } = await tx.query(
    'SELECT id, nama, jenis, harga, aktif FROM produk WHERE id = $1 FOR UPDATE',
    [id],
  );
  return rows[0] ?? null;
}

export async function insertProduk(tx, input) {
  const { rows } = await tx.query(
    `INSERT INTO produk (id, nama, jenis, harga, aktif)
     VALUES ($1, $2, $3, $4, true)
     RETURNING id, nama, jenis, harga, aktif`,
    [input.id, input.nama, input.jenis, input.harga],
  );
  return rows[0];
}

export async function updateProduk(tx, id, patch) {
  const { rows } = await tx.query(
    `UPDATE produk
     SET nama = COALESCE($2, nama),
         harga = COALESCE($3, harga),
         aktif = COALESCE($4, aktif)
     WHERE id = $1
     RETURNING id, nama, jenis, harga, aktif`,
    [id, patch.nama ?? null, patch.harga ?? null, patch.aktif ?? null],
  );
  return rows[0] ?? null;
}

export async function findPemesanList(db) {
  const { rows } = await db.query(
    'SELECT id, kode, nama, area, tipe, aktif FROM pemesan ORDER BY kode',
  );
  return rows;
}

export async function findPemesanByIdAndLock(tx, id) {
  const { rows } = await tx.query(
    'SELECT id, kode, nama, area, tipe, aktif FROM pemesan WHERE id = $1 FOR UPDATE',
    [id],
  );
  return rows[0] ?? null;
}

export async function insertPemesan(tx, input) {
  const { rows } = await tx.query(
    `INSERT INTO pemesan (kode, nama, area, tipe, aktif)
     VALUES ($1, $2, $3, $4, true)
     RETURNING id, kode, nama, area, tipe, aktif`,
    [input.kode, input.nama, input.area, input.tipe],
  );
  return rows[0];
}

export async function updatePemesan(tx, id, patch) {
  const { rows } = await tx.query(
    `UPDATE pemesan
     SET kode = COALESCE($2, kode),
         nama = COALESCE($3, nama),
         area = COALESCE($4, area),
         tipe = COALESCE($5, tipe),
         aktif = COALESCE($6, aktif)
     WHERE id = $1
     RETURNING id, kode, nama, area, tipe, aktif`,
    [
      id,
      patch.kode ?? null,
      patch.nama ?? null,
      patch.area ?? null,
      patch.tipe ?? null,
      patch.aktif ?? null,
    ],
  );
  return rows[0] ?? null;
}

export async function findBahanList(db) {
  const { rows } = await db.query('SELECT id, nama, cara FROM bahan ORDER BY nama');
  return rows;
}

export async function findBahanById(tx, id) {
  const { rows } = await tx.query('SELECT id, nama, cara FROM bahan WHERE id = $1', [id]);
  return rows[0] ?? null;
}

export async function findBahanByNama(tx, nama) {
  const { rows } = await tx.query(
    'SELECT id, nama, cara FROM bahan WHERE lower(nama) = lower($1) LIMIT 1',
    [nama],
  );
  return rows[0] ?? null;
}

export async function insertBahan(tx, input) {
  const { rows } = await tx.query(
    'INSERT INTO bahan (nama, cara) VALUES ($1, $2) RETURNING id, nama, cara',
    [input.nama, input.cara],
  );
  return rows[0];
}

export async function findResepRows(db, produkId) {
  const { rows } = await db.query(
    `SELECT r.bahan_id, b.nama, r.jumlah, b.cara
     FROM resep_bahan r
     JOIN bahan b ON b.id = r.bahan_id
     WHERE r.produk_id = $1
     ORDER BY b.cara, b.nama`,
    [produkId],
  );
  return rows;
}

export async function replaceResepRows(tx, produkId, daftarBahan) {
  await tx.query('DELETE FROM resep_bahan WHERE produk_id = $1', [produkId]);
  for (const baris of daftarBahan) {
    await tx.query(
      'INSERT INTO resep_bahan (produk_id, bahan_id, jumlah) VALUES ($1, $2, $3)',
      [produkId, baris.bahanId, baris.jumlah],
    );
  }
}