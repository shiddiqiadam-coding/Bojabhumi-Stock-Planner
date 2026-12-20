import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { resetTestDatabase } from '../../../test/dbTestSetup.js';
import { seedDemo } from '../../../scripts/seedDemo.js';
import { createApp } from '../../app.js';

const KILO_FIELD = 'kg';
const TEST_IDS = ['TS', 'TM', 'TK', 'TN', 'TO'];
const BAHAN_JAHE = '00000000-0000-4000-8000-000000000101';
const BAHAN_SECANG = '00000000-0000-4000-8000-000000000102';
const BAHAN_MANIS = '00000000-0000-4000-8000-000000000103';
const seedDir = fileURLToPath(new URL('../../../../ds/output/sintetis/seed_web', import.meta.url));
const config = {
  adminUsername: 'admin',
  jwtSecret: 'test-secret-with-at-least-32-characters',
  sessionVersion: 1,
  sessionTtlDays: 7,
  demoMode: false,
  isProduction: false,
};

let db;
let app;
let cookie;

async function setSetting(kunci, nilai) {
  await db.query('UPDATE pengaturan SET nilai = $2::jsonb WHERE kunci = $1', [kunci, JSON.stringify(nilai)]);
}

async function seedHitungFixtures() {
  await db.query(
    `INSERT INTO produk (id, nama, jenis, harga, aktif) VALUES
      ('TS', 'Sachet Uji', 'sachet', 2000, true),
      ('TM', 'Campur Uji', 'sachet', 2000, true),
      ('TK', 'Kilo Uji', 'kiloan', 50000, true),
      ('TN', 'Tanpa Resep', 'sachet', 2000, true),
      ('TO', 'Nonaktif Uji', 'sachet', 2000, false)
     ON CONFLICT (id) DO NOTHING`,
  );
  await db.query(
    `INSERT INTO bahan (id, nama, cara) VALUES
      ($1, 'Jahe Uji', 'giling'),
      ($2, 'Secang Uji', 'luar'),
      ($3, 'Manis Uji', 'luar')
     ON CONFLICT (id) DO NOTHING`,
    [BAHAN_JAHE, BAHAN_SECANG, BAHAN_MANIS],
  );
  await db.query('DELETE FROM resep_bahan WHERE produk_id = ANY($1::text[])', [TEST_IDS]);
  await db.query(
    `INSERT INTO resep_bahan (produk_id, bahan_id, jumlah) VALUES
      ('TS', $1, 5), ('TM', $1, 3), ('TM', $2, 2), ('TK', $1, 0.75), ('TK', $3, 0.25)`,
    [BAHAN_JAHE, BAHAN_SECANG, BAHAN_MANIS],
  );
  await setSetting('gilingKgPerHari', 30);
  await setSetting('kemasPerHari', 1500);
  await setSetting('susutGiling', 10);
  await setSetting('kirimHari', 14);
  await setSetting('hariKerja', [1, 2, 3, 4, 5, 6]);
  await setSetting('libur', []);
}

const postHitung = (body) => request(app).post('/api/v1/hitung-produksi').set('Cookie', cookie).send(body);

beforeAll(async () => {
  db = await resetTestDatabase();
  config.adminPasswordHash = await bcrypt.hash('sandi', 4);
  app = createApp({ config, db });
  const login = await request(app).post('/api/v1/auth/masuk').send({ username: 'admin', password: 'sandi' });
  cookie = login.headers['set-cookie'][0];
});

beforeEach(async () => {
  await seedDemo(db, seedDir);
  await seedHitungFixtures();
});

afterAll(async () => {
  await db?.end();
});

describe('hitung endpoint', () => {
  it('requires auth and calculates 1500 sachet x 5g without mulai', async () => {
    expect((await request(app).post('/api/v1/hitung-produksi').send({ sachet: [{ produkId: 'TS', qty: 1500 }] })).status).toBe(401);
    const res = await postHitung({ sachet: [{ produkId: 'TS', qty: 1500 }] });
    expect(res.status).toBe(200);
    expect(res.body.data.totalSachet).toBe(1500);
    expect(res.body.data.bubukKg).toBeCloseTo(7.5, 6);
    expect(res.body.data.mentahKg).toBeCloseTo(7.5 / 0.9, 9);
    expect(res.body.data.jadwal).toMatchObject({ hariGiling: 1, hariKemas: 1, mulai: null, selesai: null });
    expect(res.body.data.kemasan).toEqual([{ nama: 'Sachet', jumlah: 1500 }]);
  });

  it('rejects empty plan, wrong fields, unknown, inactive, and mismatched produk', async () => {
    expect((await postHitung({ sachet: [], kiloan: [] })).status).toBe(400);
    expect((await postHitung({ sachet: [{ produkId: 'TS', [KILO_FIELD]: 5 }] })).status).toBe(400);
    expect((await postHitung({ kiloan: [{ produkId: 'TK', qty: 5 }] })).status).toBe(400);
    expect((await postHitung({ sachet: [{ produkId: 'TS', qty: 500.5 }] })).status).toBe(400);
    expect((await postHitung({ sachet: [{ produkId: 'TIDAK_ADA', qty: 500 }] })).status).toBe(400);
    expect((await postHitung({ sachet: [{ produkId: 'TK', qty: 500 }] })).status).toBe(400);
    expect((await postHitung({ sachet: [{ produkId: 'TO', qty: 500 }] })).status).toBe(400);
  });

  it('combines sachet and kiloan recipes and separates giling, luar, and kemasan', async () => {
    const res = await postHitung({
      mulai: '2026-12-17',
      sachet: [{ produkId: 'TM', qty: 1000 }, { produkId: 'TM', qty: 500 }],
      kiloan: [{ produkId: 'TK', [KILO_FIELD]: 4 }],
    });
    expect(res.status).toBe(200);
    expect(res.body.data.totalSachet).toBe(1500);
    expect(res.body.data.bubukKg).toBeCloseTo(7.5, 6);
    expect(res.body.data.giling).toHaveLength(1);
    expect(res.body.data.giling[0].bubukKg).toBeCloseTo(7.5, 6);
    expect(res.body.data.luar).toEqual([
      { nama: 'Secang Uji', [KILO_FIELD]: 3 },
      { nama: 'Manis Uji', [KILO_FIELD]: 1 },
    ]);
    expect(res.body.data.kemasan).toEqual([{ nama: 'Sachet', jumlah: 1500 }]);
  });

  it('skips Sunday and libur when computing schedule', async () => {
    await setSetting('libur', ['2026-12-21']);
    const res = await postHitung({ mulai: '2026-12-19', sachet: [{ produkId: 'TS', qty: 3000 }] });
    expect(res.status).toBe(200);
    expect(res.body.data.jadwal).toMatchObject({
      hariGiling: 1,
      hariKemas: 2,
      mulai: '2026-12-19',
      selesai: '2026-12-23',
      sampaiTujuan: '2027-01-06',
    });
  });

  it('returns non-blocking warnings and 409 for missing recipe', async () => {
    const warnRes = await postHitung({ mulai: '2026-12-20', sachet: [{ produkId: 'TS', qty: 1200 }] });
    expect(warnRes.status).toBe(200);
    expect(warnRes.body.data.peringatan.some((text) => text.includes('kelipatan 500'))).toBe(true);
    expect(warnRes.body.data.peringatan.some((text) => text.includes('digeser ke 2026-12-21'))).toBe(true);

    const missRes = await postHitung({ sachet: [{ produkId: 'TN', qty: 500 }] });
    expect(missRes.status).toBe(409);
    expect(missRes.body.error.code).toBe('CONFLICT');
    expect(missRes.body.error.detail).toEqual({ produkTanpaResep: ['TN'] });
    expect(missRes.body.error.message).toContain('Tanpa Resep');
  });

  it('returns deterministic teksWa from the same input', async () => {
    const payload = { mulai: '2026-12-17', sachet: [{ produkId: 'TS', qty: 1500 }] };
    const first = await postHitung(payload);
    const second = await postHitung(payload);
    expect(first.body.data.teksWa).toBe(second.body.data.teksWa);
    expect(first.body.data.teksWa).toContain('*Rencana produksi 17–18 Des*');
    expect(first.body.data.teksWa).toContain('1.500 sachet');
    expect(first.body.data.teksWa).toContain('7,5 kg bubuk');
  });

  it('rejects invalid kapasitas from pengaturan', async () => {
    await setSetting('gilingKgPerHari', 0);
    const res = await postHitung({ sachet: [{ produkId: 'TS', qty: 500 }] });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.pengaturan).toContain('giling per hari');
  });
});