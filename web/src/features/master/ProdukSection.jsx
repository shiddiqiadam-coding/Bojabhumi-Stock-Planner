import { useState } from 'react';
import { toApiError } from '../../shared/api/apiError.js';
import { FeatureSection } from '../../shared/ui/FeatureSection.jsx';
import { InlineError } from '../../shared/ui/InlineError.jsx';
import { ReasonDialog } from '../../shared/ui/ReasonDialog.jsx';
import { Skeleton } from '../../shared/ui/Skeleton.jsx';
import { toast } from '../../shared/ui/Toaster.jsx';
import { MASTER_COPY } from './master.copy.js';
import { useCreateProduk, useProdukList, useUpdateProduk } from './masterApi.js';

const EMPTY_PRODUK = { id: '', nama: '', jenis: 'sachet', harga: '' };

function ProdukTable({ rows, onEdit }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Kode</th>
          <th>Nama</th>
          <th>Jenis</th>
          <th>Harga</th>
          <th>Aksi</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <td>{row.id}</td>
            <td>{row.nama}</td>
            <td>{row.jenis}</td>
            <td>Rp {Number(row.harga).toLocaleString('id-ID')}</td>
            <td>
              <button
                type="button"
                onClick={() => onEdit({ id: row.id, nama: row.nama, harga: String(row.harga) })}
              >
                Ubah harga
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ProdukForm({ form, onChange, onSubmit, pending }) {
  return (
    <form className="settings-grid" onSubmit={onSubmit}>
      <input
        aria-label="Kode produk"
        placeholder="Kode"
        value={form.id}
        onChange={(event) => onChange('id', event.target.value)}
        required
      />
      <input
        aria-label="Nama produk"
        placeholder="Nama"
        value={form.nama}
        onChange={(event) => onChange('nama', event.target.value)}
        required
      />
      <select
        aria-label="Jenis produk"
        value={form.jenis}
        onChange={(event) => onChange('jenis', event.target.value)}
      >
        <option value="sachet">sachet</option>
        <option value="kiloan">kiloan</option>
      </select>
      <input
        aria-label="Harga produk"
        type="number"
        min="0"
        placeholder="Harga"
        value={form.harga}
        onChange={(event) => onChange('harga', event.target.value)}
        required
      />
      <button className="button-primary" type="submit" disabled={pending}>
        {MASTER_COPY.action}
      </button>
    </form>
  );
}

function EditHargaDialog({ editing, onChangeHarga, onConfirm, onCancel, pending }) {
  return (
    <>
      {editing && (
        <input
          aria-label="Harga baru"
          type="number"
          min="0"
          value={editing.harga}
          onChange={(event) => onChangeHarga(event.target.value)}
        />
      )}
      <ReasonDialog
        open={Boolean(editing)}
        title="Ubah harga produk"
        description="Alasan wajib diisi."
        onConfirm={onConfirm}
        onCancel={onCancel}
        pending={pending}
      />
    </>
  );
}

export function ProdukSection() {
  const { data: produk = [], error, isPending, refetch } = useProdukList();
  const createProduk = useCreateProduk();
  const updateProduk = useUpdateProduk();
  const [form, setForm] = useState(EMPTY_PRODUK);
  const [editing, setEditing] = useState(null);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleAdd(event) {
    event.preventDefault();
    try {
      await createProduk.mutateAsync({ ...form, harga: Number(form.harga) });
      setForm(EMPTY_PRODUK);
      toast.success('Produk ditambahkan.');
    } catch (err) {
      toast.error(toApiError(err).message);
    }
  }

  async function confirmHarga(alasan) {
    if (!editing) return;
    try {
      await updateProduk.mutateAsync({ id: editing.id, harga: Number(editing.harga), alasan });
      setEditing(null);
      toast.success('Harga produk diperbarui.');
    } catch (err) {
      toast.error(toApiError(err).message);
    }
  }

  return (
    <FeatureSection title={MASTER_COPY.produk}>
      {isPending && <Skeleton />}
      {error && <InlineError message={toApiError(error).message} onRetry={refetch} />}
      {!isPending && !error && (
        <div className="card">
          <ProdukTable rows={produk} onEdit={setEditing} />
          <ProdukForm
            form={form}
            onChange={updateField}
            onSubmit={handleAdd}
            pending={createProduk.isPending}
          />
          <EditHargaDialog
            editing={editing}
            onChangeHarga={(harga) => setEditing((current) => ({ ...current, harga }))}
            onConfirm={confirmHarga}
            onCancel={() => setEditing(null)}
            pending={updateProduk.isPending}
          />
        </div>
      )}
    </FeatureSection>
  );
}