import { conflict, validationError } from '../../shared/httpError.js';
import { findPengaturan, findProdukWithResep } from './hitung.repo.js';
import { calculateKebutuhanBahan } from './hitung.rules.js';

const VALIDATION_ERROR_FIELDS = new Map([
  ['INVALID_SETTING', 'pengaturan'],
  ['INVALID_INPUT', 'rencana'],
  ['EMPTY_PLAN', 'rencana'],
]);

function mapRuleError(err) {
  const code = err?.code;
  if (code === 'MISSING_RECIPE') {
    return conflict(err.message, { produkTanpaResep: err.produkTanpaResep });
  }
  const field = VALIDATION_ERROR_FIELDS.get(code);
  if (field) {
    return validationError({ [field]: err.message });
  }
  return err;
}

function resolveProductRow(entry, expectedJenis, produkMap) {
  const product = produkMap.get(entry.produkId);
  if (!product) {
    throw validationError({ [expectedJenis]: `Produk ${entry.produkId} tidak ditemukan.` });
  }
  if (!product.aktif) {
    throw validationError({ [expectedJenis]: `Produk ${product.nama} sudah tidak aktif.` });
  }
  if (product.jenis !== expectedJenis) {
    throw validationError({ [expectedJenis]: `Produk ${product.nama} bukan jenis ${expectedJenis}.` });
  }
  return { ...entry, nama: product.nama, jenis: product.jenis, resep: product.resep };
}

function collectProdukIds(rencana) {
  const uniqueIds = new Set();
  for (const row of rencana.sachet) {
    uniqueIds.add(row.produkId);
  }
  for (const row of rencana.kiloan) {
    uniqueIds.add(row.produkId);
  }
  return Array.from(uniqueIds);
}

export async function hitungProduksi(db, rencana) {
  const produkIds = collectProdukIds(rencana);
  const [pengaturan, produkMap] = await Promise.all([
    findPengaturan(db),
    findProdukWithResep(db, produkIds),
  ]);
  const sachet = rencana.sachet.map((row) => resolveProductRow(row, 'sachet', produkMap));
  const kiloan = rencana.kiloan.map((row) => resolveProductRow(row, 'kiloan', produkMap));
  try {
    return calculateKebutuhanBahan({
      sachet,
      kiloan,
      mulai: rencana.mulai,
      pengaturan,
    });
  } catch (err) {
    throw mapRuleError(err);
  }
}