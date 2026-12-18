import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { resetTestDatabase } from '../../../test/dbTestSetup.js';
import { seedDemo } from '../../../scripts/seedDemo.js';
import { createApp } from '../../app.js';

const writer = vi.hoisted(() => ({ shouldFail: false }));
vi.mock('../../shared/catatanWriter.js', async (importOriginal) => {
  const original = await importOriginal();
  return {
    recordCatatan: (...args) =>
      writer.shouldFail ? Promise.reject(new Error('catatan gagal')) : original.recordCatatan(...args),
  };
});

const config = {
  adminUsername: 'admin',
  jwtSecret: 'test-secret-with-at-least-32-characters',
  sessionVersion: 1,
  sessionTtlDays: 7,
  demoMode: false,
  isProduction: false,
};
const seedDir = fileURLToPath(new URL('../../../../ds/output/sintetis/seed_web', import.meta.url));
const MISSING_UUID = '00000000-0000-4000-8000-000000000000';
let db, app, cookie;

beforeAll(async () => {
  db = await resetTestDatabase();
  config.adminPasswordHash = await bcrypt.hash('sandi', 4);
  app = createApp({ config, db });
  const login = await request(app).post('/api/v1/auth/masuk').send({ username: 'admin', password: 'sandi' });
  cookie = login.headers['set-cookie'][0];
});
beforeEach(async () => {
  writer.shouldFail = false;
  await seedDemo(db, seedDir);
});
afterAll(async () => { await db?.end(); });

const get = (path) => request(app).get(path).set('Cookie', cookie);
const post = (path, body) => request(app).post(path).set('Cookie', cookie).send(body);
const patch = (path, body) => request(app).patch(path).set('Cookie', cookie).send(body);
const put = (path, body) => request(app).put(path).set('Cookie', cookie).send(body);

describe('master', () => {
  it('requires a session on master endpoints', async () => {
    expect((await request(app).get('/api/v1/produk')).status).toBe(401);
    expect((await request(app).get('/api/v1/pemesan')).status).toBe(401);
    expect((await request(app).get('/api/v1/bahan')).status).toBe(401);
    expect((await request(app).get('/api/v1/produk/ZZ/resep')).status).toBe(401);
  });

  it('lists produk and filters by jenis', async () => {
    const all = await get('/api/v1/produk');
    expect(all.status).toBe(200);
    expect(all.body.data.length).toBeGreaterThan(0);
    const sachet = await get('/api/v1/produk?jenis=sachet');
    expect(sachet.status).toBe(200);
    expect(sachet.body.data.length).toBeGreaterThan(0);
    expect(sachet.body.data.every((produk) => produk.jenis === 'sachet')).toBe(true);
  });

  it('creates a produk, rejects duplicate id and invalid price', async () => {
    const created = await post('/api/v1/produk', { id: 'ZZ1', nama: 'Uji Produk', jenis: 'sachet', harga: 3500 });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ id: 'ZZ1' });
    const fetched = await get('/api/v1/produk');
    expect(fetched.body.data.find((produk) => produk.id === 'ZZ1')).toMatchObject({
      id: 'ZZ1', nama: 'Uji Produk', jenis: 'sachet', harga: 3500, aktif: true,
    });
    const { rows } = await db.query('SELECT bagian, objek_id, sebelum, oleh FROM catatan ORDER BY id DESC LIMIT 1');
    expect(rows[0]).toMatchObject({ bagian: 'Master', objek_id: 'ZZ1', sebelum: {}, oleh: 'admin' });
    expect((await post('/api/v1/produk', { id: 'ZZ1', nama: 'Duplikat', jenis: 'sachet', harga: 3500 })).status).toBe(409);
    expect((await post('/api/v1/produk', { id: 'ZZ2', nama: 'Minus', jenis: 'sachet', harga: -100 })).status).toBe(400);
  });

  it('updates a produk without changing old invoice harga and logs catatan', async () => {
    const { rows: oldRows } = await db.query('SELECT pesanan_id, produk_id, harga FROM pesanan_baris LIMIT 1');
    const { pesanan_id: pesananId, produk_id: produkId, harga: hargaNotaLama } = oldRows[0];
    expect((await patch('/api/v1/produk/TIDAK_ADA', { harga: 5000, alasan: 'Cek 404' })).status).toBe(404);
    expect((await patch(`/api/v1/produk/${produkId}`, { harga: hargaNotaLama + 500 })).status).toBe(400);
    const updated = await patch(`/api/v1/produk/${produkId}`, { harga: hargaNotaLama + 500, alasan: 'Harga baru' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.harga).toBe(hargaNotaLama + 500);
    const { rows: afterOrderRows } = await db.query(
      'SELECT harga FROM pesanan_baris WHERE pesanan_id = $1 AND produk_id = $2',
      [pesananId, produkId],
    );
    expect(afterOrderRows[0].harga).toBe(hargaNotaLama);
    const { rows: catatanRows } = await db.query('SELECT bagian, objek_id, alasan, oleh FROM catatan ORDER BY id DESC LIMIT 1');
    expect(catatanRows[0]).toMatchObject({ bagian: 'Master', objek_id: produkId, alasan: 'Harga baru', oleh: 'admin' });
  });

  it('rolls back produk update if recordCatatan fails', async () => {
    const { rows: beforeRows } = await db.query('SELECT id, harga FROM produk LIMIT 1');
    const target = beforeRows[0];
    writer.shouldFail = true;
    const res = await patch(`/api/v1/produk/${target.id}`, { harga: target.harga + 1000, alasan: 'Harus rollback' });
    expect(res.status).toBe(500);
    const { rows: afterRows } = await db.query('SELECT harga FROM produk WHERE id = $1', [target.id]);
    expect(afterRows[0].harga).toBe(target.harga);
  });

  it('lists, creates, and updates pemesan', async () => {
    const list = await get('/api/v1/pemesan');
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBeGreaterThan(0);
    const created = await post('/api/v1/pemesan', { kode: '9999', nama: 'Kedai Uji', area: 'Surabaya', tipe: 'mitra' });
    expect(created.status).toBe(201);
    const pemesanId = created.body.data.id;
    expect((await post('/api/v1/pemesan', { kode: '9999', nama: 'Kedai Dobel', area: 'Jakarta', tipe: 'mitra' })).status).toBe(409);
    expect((await patch(`/api/v1/pemesan/${MISSING_UUID}`, { area: 'Malang', alasan: 'Tes 404' })).status).toBe(404);
    const updated = await patch(`/api/v1/pemesan/${pemesanId}`, { area: 'Sidoarjo', aktif: false, alasan: 'Pindah area' });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ id: pemesanId, area: 'Sidoarjo', aktif: false });
  });

  it('lists bahan with cara penanganan', async () => {
    const res = await get('/api/v1/bahan');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0]).toMatchObject({ id: expect.any(String), nama: expect.any(String), cara: expect.any(String) });
  });

  it('reads and replaces resep and validates invalid payloads', async () => {
    const { rows: produkRows } = await db.query(
      "SELECT prod.id FROM produk prod JOIN resep_bahan res ON res.produk_id = prod.id WHERE prod.jenis = 'sachet' LIMIT 1",
    );
    const produkId = produkRows[0].id;
    const { rows: bahanRows } = await db.query("SELECT id, nama, cara FROM bahan WHERE cara = 'giling' LIMIT 1");
    const bahanGiling = bahanRows[0];
    const readRes = await get(`/api/v1/produk/${produkId}/resep`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data).toMatchObject({
      produkId, satuan: 'gram/sachet', totalGiling: expect.any(Number), totalLuar: expect.any(Number),
    });
    expect(readRes.body.data.bahan.length).toBeGreaterThan(0);
    expect((await put(`/api/v1/produk/${produkId}/resep`, { bahan: [], alasan: 'Kosong' })).status).toBe(400);
    expect((await put(`/api/v1/produk/${produkId}/resep`, { bahan: [{ bahanId: MISSING_UUID, jumlah: 1.5 }], alasan: 'Gaib' })).status).toBe(400);
    expect((await put(`/api/v1/produk/${produkId}/resep`, { bahan: [{ bahanId: bahanGiling.id, jumlah: 0 }], alasan: 'Nol' })).status).toBe(400);
    expect((await put(`/api/v1/produk/${produkId}/resep`, { bahan: [{ bahanId: bahanGiling.id, jumlah: 2.5 }] })).status).toBe(400);
    expect((await put('/api/v1/produk/TIDAK_ADA/resep', { bahan: [{ bahanId: bahanGiling.id, jumlah: 2.5 }], alasan: '404' })).status).toBe(404);
    const updated = await put(`/api/v1/produk/${produkId}/resep`, { bahan: [{ bahanId: bahanGiling.id, jumlah: 2.5 }], alasan: 'Ubah' });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      produkId,
      satuan: 'gram/sachet',
      bahan: [{ bahanId: bahanGiling.id, nama: bahanGiling.nama, jumlah: 2.5, cara: 'giling' }],
      totalGiling: 2.5,
      totalLuar: 0,
    });
  });
});