import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Toaster } from '../../shared/ui/Toaster.jsx';
import { masterMocks } from './master.mocks.js';
import { DaftarPanel, ResepPanel } from './MasterTabs.jsx';

const EXPECTED_GILING = 1.6;
const EXPECTED_LUAR = 1;
const UPDATED_HARGA = 2500;
const STATUS_ERROR = 500;

const server = setupServer(...masterMocks);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

function renderPanel(element) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      {element}
    </QueryClientProvider>,
  );
}

async function findReasonTextbox() {
  await screen.findByRole('button', { name: 'Konfirmasi' });
  const dialog = screen.queryByRole('dialog');
  if (dialog) return within(dialog).getByRole('textbox');
  const boxes = screen.getAllByRole('textbox');
  return boxes[boxes.length - 1];
}

describe('master', () => {
  it('displays pemesan and produk lists from the API', async () => {
    renderPanel(<DaftarPanel />);
    expect(await screen.findByText('Kedai Purnama')).toBeInTheDocument();
    expect(await screen.findByText('Rempah Pagi')).toBeInTheDocument();
  });

  it('shows accurate totals and sends bahan payload with reason on recipe save', async () => {
    let savedBody;
    server.use(
      http.put('/api/v1/produk/AL/resep', async ({ request }) => {
        savedBody = await request.json();
        return HttpResponse.json({
          data: { produkId: 'AL', satuan: 'gram/sachet', bahan: [], totalGiling: 0, totalLuar: 0 },
        });
      }),
    );
    const user = userEvent.setup();
    renderPanel(<ResepPanel />);
    expect(await screen.findByText(/Total giling:\s*1\.6 g\s*·\s*Total luar:\s*1 g/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Simpan resep' }));
    await user.type(await findReasonTextbox(), 'Penyesuaian komposisi');
    await user.click(screen.getByRole('button', { name: 'Konfirmasi' }));
    await vi.waitFor(() => {
      expect(savedBody?.alasan).toBe('Penyesuaian komposisi');
      expect(savedBody?.bahan).toEqual([
        { bahanId: '00000000-0000-4000-8000-000000000011', jumlah: EXPECTED_GILING },
        { bahanId: '00000000-0000-4000-8000-000000000012', jumlah: EXPECTED_LUAR },
      ]);
    });
  });

  it('shows empty state instead of loading forever when produk list is empty', async () => {
    server.use(http.get('/api/v1/produk', () => HttpResponse.json({ data: [] })));
    renderPanel(<ResepPanel />);
    expect(await screen.findByText(/Belum ada produk/i)).toBeInTheDocument();
  });

  it('updates produk price via two-step form and reason dialog', async () => {
    let patchBody;
    server.use(
      http.patch('/api/v1/produk/AL', async ({ request }) => {
        patchBody = await request.json();
        return HttpResponse.json({
          data: { id: 'AL', nama: 'Rempah Pagi', jenis: 'sachet', harga: UPDATED_HARGA, aktif: true },
        });
      }),
    );
    const user = userEvent.setup();
    renderPanel(<DaftarPanel />);
    await user.click(await screen.findByRole('button', { name: 'Ubah harga' }));
    const hargaInput = await screen.findByLabelText(/Harga baru/);
    await user.clear(hargaInput);
    await user.type(hargaInput, String(UPDATED_HARGA));
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));
    await user.type(await findReasonTextbox(), 'Kenaikan biaya bahan');
    await user.click(screen.getByRole('button', { name: 'Konfirmasi' }));
    await vi.waitFor(() =>
      expect(patchBody).toEqual({ harga: UPDATED_HARGA, alasan: 'Kenaikan biaya bahan' }),
    );
  });

  it('shows inline error when loading produk fails', async () => {
    server.use(
      http.get('/api/v1/produk', () =>
        HttpResponse.json({ error: { message: 'Gagal memuat produk.' } }, { status: STATUS_ERROR }),
      ),
    );
    renderPanel(<DaftarPanel />);
    expect(await screen.findByText(/Gagal memuat produk|Permintaan gagal/i)).toBeInTheDocument();
  });
});