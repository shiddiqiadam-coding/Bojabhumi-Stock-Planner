import { Router } from 'express';
import { findBahanList, findPemesanList, findProdukList } from './master.repo.js';
import {
  validatePemesanBaru,
  validatePemesanPerubahan,
  validateProdukBaru,
  validateProdukPerubahan,
  validateProdukQuery,
  validateResepPerubahan,
} from './master.schema.js';
import {
  createPemesan,
  createProduk,
  editPemesan,
  editProduk,
  readResep,
  replaceResep,
} from './master.service.js';

const CREATED_STATUS = 201;

export function masterRoutes(db) {
  const router = Router();

  router.get('/produk', async (req, res) => {
    const query = validateProdukQuery(req.query);
    res.json({ data: await findProdukList(db, query.jenis) });
  });

  router.post('/produk', async (req, res) => {
    const input = validateProdukBaru(req.body);
    res.status(CREATED_STATUS).json({ data: await createProduk(db, input, req.user.sub) });
  });

  router.patch('/produk/:id', async (req, res) => {
    const input = validateProdukPerubahan(req.body);
    res.json({ data: await editProduk(db, { id: req.params.id, input, oleh: req.user.sub }) });
  });

  router.get('/pemesan', async (req, res) => {
    res.json({ data: await findPemesanList(db) });
  });

  router.post('/pemesan', async (req, res) => {
    const input = validatePemesanBaru(req.body);
    res.status(CREATED_STATUS).json({ data: await createPemesan(db, input, req.user.sub) });
  });

  router.patch('/pemesan/:id', async (req, res) => {
    const input = validatePemesanPerubahan(req.body);
    res.json({ data: await editPemesan(db, { id: req.params.id, input, oleh: req.user.sub }) });
  });

  router.get('/bahan', async (req, res) => {
    res.json({ data: await findBahanList(db) });
  });

  router.get('/produk/:id/resep', async (req, res) => {
    res.json({ data: await readResep(db, req.params.id) });
  });

  router.put('/produk/:id/resep', async (req, res) => {
    const input = validateResepPerubahan(req.body);
    res.json({ data: await replaceResep(db, { produkId: req.params.id, input, oleh: req.user.sub }) });
  });

  return router;
}