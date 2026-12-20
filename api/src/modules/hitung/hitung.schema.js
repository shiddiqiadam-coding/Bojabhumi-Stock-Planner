import Joi from 'joi';
import { validationError } from '../../shared/httpError.js';

const KILO_FIELD = 'kg';
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const sachetRowSchema = Joi.object({
  produkId: Joi.string().trim().min(1).required(),
  qty: Joi.number().integer().positive().required(),
});

const kiloanRowSchema = Joi.object({
  produkId: Joi.string().trim().min(1).required(),
  [KILO_FIELD]: Joi.number().positive().required(),
});

export const rencanaProduksi = Joi.object({
  mulai: Joi.string().pattern(ISO_DATE_PATTERN).isoDate().allow(null),
  sachet: Joi.array().items(sachetRowSchema).default([]),
  kiloan: Joi.array().items(kiloanRowSchema).default([]),
});

function buildFieldErrors(details) {
  const fields = {};
  for (const issue of details) {
    const fieldKey = issue.path[0] ? String(issue.path[0]) : 'body';
    fields[fieldKey] = 'Periksa isian.';
  }
  return fields;
}

export function validateRencanaProduksi(body) {
  const { value: rencana, error } = rencanaProduksi.validate(body, {
    abortEarly: false,
    convert: false,
  });
  if (error) {
    throw validationError(buildFieldErrors(error.details));
  }
  if (rencana.sachet.length === 0 && rencana.kiloan.length === 0) {
    throw validationError({ produk: 'Isi minimal satu produk sachet atau kiloan.' });
  }
  return rencana;
}