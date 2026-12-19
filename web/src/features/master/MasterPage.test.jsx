import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Toaster } from '../../shared/ui/Toaster.jsx';
import { masterMocks } from './master.mocks.js';
import { DaftarPanel, ResepPanel } from './MasterTabs.jsx';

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

describe('master', () => {
  it('displays pemesan and produk lists from the API', async () => {
    renderPanel(<DaftarPanel />);
    expect(await screen.findByText('Kedai Purnama')).toBeInTheDocument();
    expect(await screen.findByText('Rempah Pagi')).toBeInTheDocument();
  });

  it('asks for a reason when saving a recipe change', async () => {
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
    expect(await screen.findByText(/Satuan:\s*gram\/sachet/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Simpan resep' }));
    await user.type(await screen.findByRole('textbox'), 'Penyesuaian komposisi');
    await user.click(screen.getByRole('button', { name: 'Konfirmasi' }));
    await vi.waitFor(() => expect(savedBody?.alasan).toBe('Penyesuaian komposisi'));
  });

  it('shows inline error when loading produk fails', async () => {
    server.use(
      http.get('/api/v1/produk', () =>
        HttpResponse.json({ error: { message: 'Gagal memuat produk.' } }, { status: 500 }),
      ),
    );
    renderPanel(<DaftarPanel />);
    expect(await screen.findByText(/Gagal memuat produk|Permintaan gagal/i)).toBeInTheDocument();
  });
});