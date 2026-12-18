import { withTransaction } from '../../shared/db.js';
import { recordCatatan } from '../../shared/catatanWriter.js';
import { conflict, notFound, validationError } from '../../shared/httpError.js';
import {
  findBahanById,
  findBahanByNama,
  findPemesanByIdAndLock,
  findProdukById,
  findProdukByIdAndLock,
  findResepRows,
  insertBahan,
  insertPemesan,
  insertProduk,
  replaceResepRows,
  updatePemesan,
  updateProduk,
} from './master.repo.js';
import { buildResepResponse, hasChanges, pickChangedFields } from './master.rules.js';

const UNIQUE_VIOLATION = '23505';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRODUK_EDIT_KEYS = ['nama', 'harga', 'aktif'];
const PEMESAN_EDIT_KEYS = ['kode', 'nama', 'area', 'tipe', 'aktif'];

export async function createProduk(pool, input, oleh) {
  try {
    return await withTransaction(pool, async (tx) => {
      const created = await insertProduk(tx, input);
      await recordCatatan(tx, {
        bagian: 'Master',
        aksi: 'Produk ditambahkan',
        objekId: created.id,
        sebelum: {},
        sesudah: created,
        alasan: input.alasan || 'Produk baru ditambahkan.',
        oleh,
      });
      return created;
    });
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) throw conflict('Kode produk sudah ada.');
    throw err;
  }
}

export async function editProduk(pool, { id, input, oleh }) {
  return withTransaction(pool, async (tx) => {
    const lama = await findProdukByIdAndLock(tx, id);
    if (!lama) throw notFound('Produk tidak ditemukan.');
    const { sebelum, sesudah } = pickChangedFields(lama, input, PRODUK_EDIT_KEYS);
    if (!hasChanges(sesudah)) return lama;
    const baru = await updateProduk(tx, id, sesudah);
    await recordCatatan(tx, {
      bagian: 'Master',
      aksi: 'Produk diubah',
      objekId: id,
      sebelum,
      sesudah,
      alasan: input.alasan,
      oleh,
    });
    return baru;
  });
}

export async function createPemesan(pool, input, oleh) {
  try {
    return await withTransaction(pool, async (tx) => {
      const created = await insertPemesan(tx, input);
      await recordCatatan(tx, {
        bagian: 'Master',
        aksi: 'Pemesan ditambahkan',
        objekId: created.id,
        sebelum: {},
        sesudah: created,
        alasan: input.alasan || 'Pemesan baru ditambahkan.',
        oleh,
      });
      return created;
    });
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) throw conflict('Kode pemesan sudah ada.');
    throw err;
  }
}

export async function editPemesan(pool, { id, input, oleh }) {
  if (!UUID_PATTERN.test(id)) throw notFound('Pemesan tidak ditemukan.');
  try {
    return await withTransaction(pool, async (tx) => {
      const lama = await findPemesanByIdAndLock(tx, id);
      if (!lama) throw notFound('Pemesan tidak ditemukan.');
      const { sebelum, sesudah } = pickChangedFields(lama, input, PEMESAN_EDIT_KEYS);
      if (!hasChanges(sesudah)) return lama;
      const baru = await updatePemesan(tx, id, sesudah);
      await recordCatatan(tx, {
        bagian: 'Master',
        aksi: 'Pemesan diubah',
        objekId: id,
        sebelum,
        sesudah,
        alasan: input.alasan,
        oleh,
      });
      return baru;
    });
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) throw conflict('Kode pemesan sudah ada.');
    throw err;
  }
}

export async function readResep(db, produkId) {
  const produk = await findProdukById(db, produkId);
  if (!produk) throw notFound('Produk tidak ditemukan.');
  const rows = await findResepRows(db, produkId);
  return buildResepResponse(produk, rows);
}

async function resolveSingleBahan(tx, baris) {
  if (baris.bahanId) {
    const existing = await findBahanById(tx, baris.bahanId);
    if (!existing) throw validationError({ bahan: 'Bahan tidak ditemukan.' });
    return { bahanId: existing.id, jumlah: baris.jumlah };
  }
  let existing = await findBahanByNama(tx, baris.nama);
  if (!existing) {
    if (!baris.cara) throw validationError({ bahan: 'Cara penanganan bahan baru wajib diisi.' });
    existing = await insertBahan(tx, { nama: baris.nama, cara: baris.cara });
  }
  return { bahanId: existing.id, jumlah: baris.jumlah };
}

async function resolveResepItems(tx, daftarBahan) {
  const resolved = [];
  for (const baris of daftarBahan) {
    resolved.push(await resolveSingleBahan(tx, baris));
  }
  return resolved;
}

export async function replaceResep(pool, { produkId, input, oleh }) {
  return withTransaction(pool, async (tx) => {
    const produk = await findProdukByIdAndLock(tx, produkId);
    if (!produk) throw notFound('Produk tidak ditemukan.');
    const sebelumRows = await findResepRows(tx, produkId);
    const sebelum = buildResepResponse(produk, sebelumRows);
    const resolvedItems = await resolveResepItems(tx, input.bahan);
    await replaceResepRows(tx, produkId, resolvedItems);
    const sesudahRows = await findResepRows(tx, produkId);
    const sesudah = buildResepResponse(produk, sesudahRows);
    await recordCatatan(tx, {
      bagian: 'Master',
      aksi: 'Resep diubah',
      objekId: produkId,
      sebelum,
      sesudah,
      alasan: input.alasan,
      oleh,
    });
    return sesudah;
  });
}