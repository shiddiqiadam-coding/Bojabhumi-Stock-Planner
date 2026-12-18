import Joi from 'joi';
import { validationError } from '../../shared/httpError.js';

const MIN_FIELDS_WITH_REASON = 2;
const MIN_ITEMS = 1;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const produkQuery = Joi.object({
  jenis: Joi.string().valid('sachet', 'kiloan'),
});

export const produkBaru = Joi.object({
  id: Joi.string().trim().required(),
  nama: Joi.string().trim().required(),
  jenis: Joi.string().valid('sachet', 'kiloan').required(),
  harga: Joi.number().integer().min(0).required(),
  alasan: Joi.string().trim(),
});

export const produkPerubahan = Joi.object({
  nama: Joi.string().trim(),
  harga: Joi.number().integer().min(0),
  aktif: Joi.boolean(),
  alasan: Joi.string().trim().required(),
}).min(MIN_FIELDS_WITH_REASON);

export const pemesanBaru = Joi.object({
  kode: Joi.string().trim().required(),
  nama: Joi.string().trim().required(),
  area: Joi.string().trim().required(),
  tipe: Joi.string().trim().required(),
  alasan: Joi.string().trim(),
});

export const pemesanPerubahan = Joi.object({
  kode: Joi.string().trim(),
  nama: Joi.string().trim(),
  area: Joi.string().trim(),
  tipe: Joi.string().trim(),
  aktif: Joi.boolean(),
  alasan: Joi.string().trim().required(),
}).min(MIN_FIELDS_WITH_REASON);

export const resepPerubahan = Joi.object({
  bahan: Joi.array()
    .items(
      Joi.object({
        bahanId: Joi.string().pattern(UUID_PATTERN),
        nama: Joi.string().trim().min(MIN_ITEMS),
        cara: Joi.string().trim().valid('giling', 'luar'),
        jumlah: Joi.number().positive().required(),
      }).or('bahanId', 'nama'),
    )
    .min(MIN_ITEMS)
    .required(),
  alasan: Joi.string().trim().required(),
});

function validateWith(schema, payload) {
  const { value, error } = schema.validate(payload ?? {}, {
    abortEarly: false,
    convert: false,
  });
  if (error) {
    const fields = {};
    for (const issue of error.details) {
      const key = String(issue.path[0] ?? 'body');
      fields[key] = key === 'alasan' ? 'Alasan wajib diisi.' : 'Periksa isian.';
    }
    throw validationError(fields);
  }
  return value;
}

export const validateProdukQuery = (query) => validateWith(produkQuery, query);
export const validateProdukBaru = (body) => validateWith(produkBaru, body);
export const validateProdukPerubahan = (body) => validateWith(produkPerubahan, body);
export const validatePemesanBaru = (body) => validateWith(pemesanBaru, body);
export const validatePemesanPerubahan = (body) => validateWith(pemesanPerubahan, body);
export const validateResepPerubahan = (body) => validateWith(resepPerubahan, body);