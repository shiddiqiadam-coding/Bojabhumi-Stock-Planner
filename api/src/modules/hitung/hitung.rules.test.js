import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { calculateKebutuhanBahan } from './hitung.rules.js';

const fixtureText = readFileSync(new URL('../../../test/fixtures/uji_rumus.json', import.meta.url), 'utf8');
const fixture = JSON.parse(fixtureText);
const defaultPengaturan = fixture.pengaturan;
const contohKasus = fixture.kasus.find((kasus) => kasus.nama === 'hitung bahan contoh');
const KILO_FIELD = 'kg';
const AL_PRODUK_ID = 'AL';
const baseResep = [{ nama: 'Jahe merah', cara: 'giling', jumlah: 5 }];
const makeSachet = (qty, overrides = {}) => ({ produkId: AL_PRODUK_ID, nama: 'Rempah Pagi', jenis: 'sachet', qty, resep: baseResep, ...overrides });

describe('hitung.rules', () => {
  it('matches the uji_rumus.json example: 1.500 sachet x 5 g = 7,5 kg bubuk', () => {
    const gram = defaultPengaturan.gramPerSachet * contohKasus.porsiGiling;
    const output = calculateKebutuhanBahan({
      pengaturan: defaultPengaturan,
      sachet: [makeSachet(contohKasus.jumlah_sachet, { resep: [{ nama: 'Jahe Dummy', cara: 'giling', jumlah: gram }] })],
    });
    expect(output.totalSachet).toBe(1500);
    expect(output.bubukKg).toBeCloseTo(contohKasus.harapan.bubukKg, 6);
    expect(output.mentahKg).toBeCloseTo(contohKasus.harapan.mentahKg, 9);
    expect(output.jadwal.hariGiling).toBe(contohKasus.harapan.hariGiling);
    expect(output.jadwal.hariKemas).toBe(contohKasus.harapan.hariKemas);
    expect(output.jadwal.mulai).toBeNull();
    expect(output.jadwal.selesai).toBeNull();
    expect(output.kemasan).toEqual([{ nama: 'Sachet', jumlah: 1500 }]);
  });

  it('aggregates sachet and kiloan recipes, separating giling from luar and packaging', () => {
    const sachetResep = [
      { nama: 'Jahe merah', cara: 'giling', jumlah: 3 },
      { nama: 'Kayu secang', cara: 'luar', jumlah: 2 },
    ];
    const kiloanEntry = {
      produkId: 'KJ',
      nama: 'Bubuk Kopi Rempah',
      jenis: 'kiloan',
      [KILO_FIELD]: 4,
      resep: [
        { nama: 'Jahe merah', cara: 'giling', jumlah: 0.75 },
        { nama: 'Kayu manis', cara: 'luar', jumlah: 0.25 },
      ],
    };
    const output = calculateKebutuhanBahan({
      pengaturan: defaultPengaturan,
      sachet: [makeSachet(1000, { resep: sachetResep }), makeSachet(500, { resep: sachetResep })],
      kiloan: [kiloanEntry],
    });
    expect(output.totalSachet).toBe(1500);
    expect(output.bubukKg).toBeCloseTo(7.5, 6);
    expect(output.mentahKg).toBeCloseTo(7.5 / 0.9, 9);
    expect(output.giling).toHaveLength(1);
    expect(output.giling[0].bubukKg).toBeCloseTo(7.5, 6);
    expect(output.luar).toEqual([
      { nama: 'Kayu secang', [KILO_FIELD]: 3 },
      { nama: 'Kayu manis', [KILO_FIELD]: 1 },
    ]);
    expect(output.kemasan).toEqual([{ nama: 'Sachet', jumlah: 1500 }]);
    expect(output.peringatan).toEqual([]);
  });

  it('schedules kemas starting H+1 after first giling and skips non-working days and holidays', () => {
    const output = calculateKebutuhanBahan({
      pengaturan: { ...defaultPengaturan, libur: ['2026-12-21'] },
      mulai: '2026-12-19',
      sachet: [makeSachet(3000)],
    });
    expect(output.jadwal.hariGiling).toBe(1);
    expect(output.jadwal.hariKemas).toBe(2);
    expect(output.jadwal.mulai).toBe('2026-12-19');
    expect(output.jadwal.hari).toEqual([
      { tanggal: '2026-12-19', kerja: ['giling'] },
      { tanggal: '2026-12-22', kerja: ['kemas'] },
      { tanggal: '2026-12-23', kerja: ['kemas'] },
    ]);
    expect(output.jadwal.selesai).toBe('2026-12-23');
    expect(output.jadwal.sampaiTujuan).toBe('2027-01-06');
  });

  it('overlaps giling and kemas when hariGiling is more than 1 day', () => {
    const output = calculateKebutuhanBahan({
      pengaturan: { ...defaultPengaturan, gilingKgPerHari: 10 },
      mulai: '2026-12-17',
      sachet: [makeSachet(3000)],
    });
    expect(output.jadwal.hariGiling).toBe(2);
    expect(output.jadwal.hariKemas).toBe(2);
    expect(output.jadwal.hari).toEqual([
      { tanggal: '2026-12-17', kerja: ['giling'] },
      { tanggal: '2026-12-18', kerja: ['giling', 'kemas'] },
      { tanggal: '2026-12-19', kerja: ['kemas'] },
    ]);
    expect(output.jadwal.selesai).toBe('2026-12-19');
  });

  it('avoids adding an extra giling day from floating-point rounding drift', () => {
    const driftResep = [
      { nama: 'Bahan A', cara: 'giling', jumlah: 0.1 },
      { nama: 'Bahan B', cara: 'giling', jumlah: 0.2 },
    ];
    const output = calculateKebutuhanBahan({
      pengaturan: { ...defaultPengaturan, susutGiling: 0, gilingKgPerHari: 3 },
      sachet: [makeSachet(10000, { resep: driftResep })],
    });
    expect(output.mentahKg).toBeCloseTo(3, 9);
    expect(output.jadwal.hariGiling).toBe(1);
  });

  it('shifts start date on holiday and adds non-blocking warnings', () => {
    const output = calculateKebutuhanBahan({
      pengaturan: defaultPengaturan,
      mulai: '2026-12-20',
      sachet: [makeSachet(1200)],
      saranByProduk: { [AL_PRODUK_ID]: { perlu: 1000 } },
    });
    expect(output.jadwal.mulai).toBe('2026-12-21');
    expect(output.peringatan).toHaveLength(3);
    expect(output.peringatan.some((text) => text.includes('kelipatan 500'))).toBe(true);
    expect(output.peringatan.some((text) => text.includes('melebihi saran'))).toBe(true);
    expect(output.peringatan.some((text) => text.includes('digeser ke 2026-12-21'))).toBe(true);
  });

  it('returns deterministic WhatsApp text from the same input', () => {
    const params = { pengaturan: defaultPengaturan, mulai: '2026-12-17', sachet: [makeSachet(1500)] };
    const firstOutput = calculateKebutuhanBahan(params);
    const secondOutput = calculateKebutuhanBahan(params);
    expect(firstOutput.teksWa).toBe(secondOutput.teksWa);
    expect(firstOutput.teksWa).toContain('*Rencana produksi 17–18 Des*');
    expect(firstOutput.teksWa).toContain('• Rempah Pagi 1.500 sachet');
    expect(firstOutput.teksWa).toContain('7,5 kg bubuk');
    expect(firstOutput.teksWa).toContain('8,3 kg mentah');
  });

  it('throws MISSING_RECIPE with product ids when any recipe is missing', () => {
    try {
      calculateKebutuhanBahan({
        pengaturan: defaultPengaturan,
        sachet: [makeSachet(500, { produkId: 'RP', nama: 'Raga Prima', resep: [] })],
      });
      expect.unreachable('Expected MISSING_RECIPE error');
    } catch (error) {
      expect(error.code).toBe('MISSING_RECIPE');
      expect(error.produkTanpaResep).toEqual(['RP']);
      expect(error.message).toContain('Raga Prima');
    }
  });

  it('rejects empty plan, mismatched jenis, invalid quantities, and invalid dates', () => {
    expect(() => calculateKebutuhanBahan({ pengaturan: defaultPengaturan })).toThrow('Belum ada racikan yang diisi.');
    expect(() => calculateKebutuhanBahan({ pengaturan: defaultPengaturan, sachet: [makeSachet(500, { produkId: 'KJ', jenis: 'kiloan' })] })).toThrow('bukan jenis sachet');
    expect(() => calculateKebutuhanBahan({ pengaturan: defaultPengaturan, sachet: [makeSachet(500.5)] })).toThrow('tidak valid');
    expect(() => calculateKebutuhanBahan({ pengaturan: defaultPengaturan, mulai: '2026-02-30', sachet: [makeSachet(500)] })).toThrow('YYYY-MM-DD');
  });

  it('rejects invalid capacities, susut, and empty hariKerja', () => {
    const validSachet = [makeSachet(500)];
    expect(() => calculateKebutuhanBahan({ pengaturan: { ...defaultPengaturan, gilingKgPerHari: 0 }, sachet: validSachet })).toThrow('giling per hari');
    expect(() => calculateKebutuhanBahan({ pengaturan: { ...defaultPengaturan, kemasPerHari: -10 }, sachet: validSachet })).toThrow('kemas per hari');
    expect(() => calculateKebutuhanBahan({ pengaturan: { ...defaultPengaturan, susutGiling: 100 }, sachet: validSachet })).toThrow('Susut giling');
    expect(() => calculateKebutuhanBahan({ pengaturan: { ...defaultPengaturan, hariKerja: [] }, sachet: validSachet })).toThrow('Hari kerja');
  });

  it('routes Kemasan sachet to kemasan only instead of luar and avoids duplicate Sachet', () => {
    const kemasanResep = [
      { nama: 'Jahe merah', cara: 'giling', jumlah: 5 },
      { nama: 'Gula aren bubuk', cara: 'luar', jumlah: 2 },
      { nama: 'Kemasan sachet', cara: 'luar', jumlah: 1 },
    ];
    const output = calculateKebutuhanBahan({
      pengaturan: defaultPengaturan,
      sachet: [makeSachet(1500, { resep: kemasanResep })],
    });
    expect(output.luar).toEqual([{ nama: 'Gula aren bubuk', [KILO_FIELD]: 3 }]);
    expect(output.kemasan).toEqual([{ nama: 'Kemasan sachet', jumlah: 1500 }]);
    expect(output.teksWa).toContain('• Kemasan sachet: 1.500');
  });
});