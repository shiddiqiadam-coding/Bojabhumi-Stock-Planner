import { http, HttpResponse } from 'msw';

const STATUS_201 = 201;
const HARGA_REMPAH_PAGI = 2000;
const TOTAL_GILING_MOCK = 1.6;
const TOTAL_LUAR_MOCK = 1;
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
    { bahanId: '00000000-0000-4000-8000-000000000011', nama: 'Pinang', jumlah: 1.6, cara: 'giling' },
    { bahanId: '00000000-0000-4000-8000-000000000012', nama: 'Kayu manis', jumlah: 1, cara: 'luar' },
  ],
  totalGiling: TOTAL_GILING_MOCK,
  totalLuar: TOTAL_LUAR_MOCK,
};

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
          tujuanOngkirId: 31555,
          aktif: true,
        },
      ],
    }),
  ),
  http.post('/api/v1/pemesan', async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({ data: { id: '00000000-0000-4000-8000-000000000002', ...body, aktif: true } }, { status: STATUS_201 });
  }),
  http.get('/api/v1/bahan', () =>
    HttpResponse.json({
      data: [
        { id: '00000000-0000-4000-8000-000000000011', nama: 'Pinang', cara: 'giling' },
        { id: '00000000-0000-4000-8000-000000000012', nama: 'Kayu manis', cara: 'luar' },
      ],
    }),
  ),
  http.get('/api/v1/produk/:id/resep', ({ params }) =>
    HttpResponse.json({ data: { ...BASE_RESEP, produkId: params.id } }),
  ),
  http.put('/api/v1/produk/:id/resep', ({ params }) =>
    HttpResponse.json({ data: { ...BASE_RESEP, produkId: params.id } }),
  ),
];