import { useState } from 'react';
import { toApiError } from '../../shared/api/apiError.js';
import { FeatureSection } from '../../shared/ui/FeatureSection.jsx';
import { InlineError } from '../../shared/ui/InlineError.jsx';
import { ReasonDialog } from '../../shared/ui/ReasonDialog.jsx';
import { Skeleton } from '../../shared/ui/Skeleton.jsx';
import { toast } from '../../shared/ui/Toaster.jsx';
import { MASTER_COPY } from './master.copy.js';
import {
  EMPTY_PRODUK,
  produkCellStyle,
  produkFormGridStyle,
  produkNumCellStyle,
  produkTableStyle,
  produkTableWrapStyle,
} from './master.styles.js';
import { useCreateProduk, useProdukList, useUpdateProduk } from './masterApi.js';

function ProdukTable({ rows, onEdit }) {
  const nameStyle = { ...produkCellStyle, whiteSpace: 'normal' };
  return (
    <div style={produkTableWrapStyle}>
      <table style={produkTableStyle}>
        <thead>
          <tr>
            <th style={produkCellStyle}>Kode</th>
            <th style={nameStyle}>Nama</th>
            <th style={produkCellStyle}>Jenis</th>
            <th style={produkNumCellStyle}>Harga</th>
            <th style={produkCellStyle}>Aksi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td style={produkCellStyle}>{row.id}</td>
              <td style={nameStyle}>{row.nama}</td>
              <td style={produkCellStyle}>{row.jenis}</td>
              <td style={produkNumCellStyle}>Rp {Number(row.harga).toLocaleString('id-ID')}</td>
              <td style={produkCellStyle}>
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
    </div>
  );
}

function ProdukInput({ cfg, value, onChange }) {
  return (
    <input
      aria-label={cfg.label}
      type={cfg.type ?? 'text'}
      min={cfg.type === 'number' ? '0' : undefined}
      placeholder={cfg.placeholder}
      value={value}
      onChange={(event) => onChange(cfg.key, event.target.value)}
      required
    />
  );
}

function ProdukForm({ form, onChange, onSubmit, pending }) {
  const fields = [
    { key: 'id', label: 'Kode produk', placeholder: 'Kode' },
    { key: 'nama', label: 'Nama produk', placeholder: 'Nama' },
    { key: 'harga', label: 'Harga produk', placeholder: 'Harga', type: 'number' },
  ];

  return (
    <form style={produkFormGridStyle} onSubmit={onSubmit}>
      <ProdukInput cfg={fields[0]} value={form.id} onChange={onChange} />
      <ProdukInput cfg={fields[1]} value={form.nama} onChange={onChange} />
      <select
        aria-label="Jenis produk"
        value={form.jenis}
        onChange={(event) => onChange('jenis', event.target.value)}
      >
        <option value="sachet">sachet</option>
        <option value="kiloan">kiloan</option>
      </select>
      <ProdukInput cfg={fields[2]} value={form.harga} onChange={onChange} />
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
        <div style={{ marginTop: '12px' }}>
          <input
            aria-label="Harga baru"
            type="number"
            min="0"
            value={editing.harga}
            onChange={(event) => onChangeHarga(event.target.value)}
          />
        </div>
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

  const updateField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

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