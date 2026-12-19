import { http, HttpResponse } from 'msw';

const STATUS_201 = 201;
const HARGA_REMPAH_PAGI = 2000;
const TUJUAN_ONGKIR_PALEMBANG = 31555;
const TOTAL_GILING_MOCK = 1.6;
const TOTAL_LUAR_MOCK = 1;
const GRAM_SCALE = 10000;
const BASE_BAHAN = [
  { id: '00000000-0000-4000-8000-000000000011', nama: 'Pinang', cara: 'giling' },
  { id: '00000000-0000-4000-8000-000000000012', nama: 'Kayu manis', cara: 'luar' },
];
const BASE_PRODUK = {
  id: 'AL',
  nama: 'Rempah Pagi',
  jenis: 'sachet',
  harga: HARGA_REMPAH_PAGI,
  aktif: true,
};
const BASE_RESEP = {
  produkId: 'AL',
  satuan: 'gram/sachet',
  bahan: [
    { bahanId: BASE_BAHAN[0].id, nama: BASE_BAHAN[0].nama, jumlah: TOTAL_GILING_MOCK, cara: 'giling' },
    { bahanId: BASE_BAHAN[1].id, nama: BASE_BAHAN[1].nama, jumlah: TOTAL_LUAR_MOCK, cara: 'luar' },
  ],
  totalGiling: TOTAL_GILING_MOCK,
  totalLuar: TOTAL_LUAR_MOCK,
};

function roundGram(value) {
  return Math.round(value * GRAM_SCALE) / GRAM_SCALE;
}

function buildSavedResep(produkId, body) {
  if (!Array.isArray(body?.bahan)) {
    return { ...BASE_RESEP, produkId };
  }
  const bahan = body.bahan.map((row) => {
    const ref = BASE_BAHAN.find((entry) => entry.id === row.bahanId);
    return {
      bahanId: row.bahanId,
      nama: ref ? ref.nama : '',
      jumlah: Number(row.jumlah || 0),
      cara: ref ? ref.cara : 'luar',
    };
  });
  const totalGiling = bahan.filter((row) => row.cara === 'giling').reduce((acc, row) => acc + row.jumlah, 0);
  const totalLuar = bahan.filter((row) => row.cara === 'luar').reduce((acc, row) => acc + row.jumlah, 0);
  return {
    produkId,
    satuan: 'gram/sachet',
    bahan,
    totalGiling: roundGram(totalGiling),
    totalLuar: roundGram(totalLuar),
  };
}

export const masterMocks = [
  http.get('/api/v1/produk', () => HttpResponse.json({ data: [BASE_PRODUK] })),
  http.post('/api/v1/produk', async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ data: { ...body, aktif: true } }, { status: STATUS_201 });
  }),
  http.patch('/api/v1/produk/:id', async ({ params, request }) => {
    const body = await request.json();
    return HttpResponse.json({ data: { ...BASE_PRODUK, id: params.id, ...body } });
  }),
  http.get('/api/v1/pemesan', () =>
    HttpResponse.json({
      data: [
        {
          id: '00000000-0000-4000-8000-000000000001',
          kode: '2052',
          nama: 'Kedai Purnama',
          area: 'Palembang',
          tipe: 'mitra',
          tujuanOngkirId: TUJUAN_ONGKIR_PALEMBANG,
          aktif: true,
        },
      ],
    }),
  ),
  http.post('/api/v1/pemesan', async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json(
      { data: { id: '00000000-0000-4000-8000-000000000002', ...body, aktif: true } },
      { status: STATUS_201 },
    );
  }),
  http.get('/api/v1/bahan', () => HttpResponse.json({ data: BASE_BAHAN })),
  http.get('/api/v1/produk/:id/resep', ({ params }) =>
    HttpResponse.json({ data: { ...BASE_RESEP, produkId: params.id } }),
  ),
  http.put('/api/v1/produk/:id/resep', async ({ params, request }) => {
    const body = await request.json();
    return HttpResponse.json({ data: buildSavedResep(params.id, body) });
  }),
];