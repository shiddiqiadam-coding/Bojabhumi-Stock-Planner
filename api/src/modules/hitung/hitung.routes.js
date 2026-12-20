import { Router } from 'express';
import { validateRencanaProduksi } from './hitung.schema.js';
import { hitungProduksi } from './hitung.service.js';

export function hitungRoutes(db) {
  const router = Router();
  router.post('/', async (req, res) => {
    const rencana = validateRencanaProduksi(req.body);
    const hitungan = await hitungProduksi(db, rencana);
    res.json({ data: hitungan });
  });
  return router;
}