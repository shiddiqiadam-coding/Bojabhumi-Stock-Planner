import { useState } from 'react';
import { toApiError } from '../../shared/api/apiError.js';
import { FeatureSection } from '../../shared/ui/FeatureSection.jsx';
import { InlineError } from '../../shared/ui/InlineError.jsx';
import { Skeleton } from '../../shared/ui/Skeleton.jsx';
import { toast } from '../../shared/ui/Toaster.jsx';
import { MASTER_COPY } from './master.copy.js';
import {
  produkCellStyle,
  produkFormGridStyle,
  produkTableStyle,
  produkTableWrapStyle,
} from './master.styles.js';
import { useCreatePemesan, usePemesanList } from './masterApi.js';

const EMPTY_FORM = { kode: '', nama: '', area: '', tipe: 'mitra' };

function PemesanTable({ rows }) {
  const nameStyle = { ...produkCellStyle, whiteSpace: 'normal' };
  return (
    <div style={produkTableWrapStyle}>
      <table style={produkTableStyle}>
        <thead>
          <tr>
            <th style={produkCellStyle}>Kode</th>
            <th style={nameStyle}>Nama</th>
            <th style={produkCellStyle}>Area</th>
            <th style={produkCellStyle}>Tipe</th>
            <th style={produkCellStyle}>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td style={produkCellStyle}>{row.kode}</td>
              <td style={nameStyle}>{row.nama}</td>
              <td style={produkCellStyle}>{row.area}</td>
              <td style={produkCellStyle}>{row.tipe}</td>
              <td style={produkCellStyle}>{row.aktif ? 'Aktif' : 'Nonaktif'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PemesanForm({ form, onChange, onSubmit, pending }) {
  return (
    <form style={produkFormGridStyle} onSubmit={onSubmit}>
      <input aria-label="Kode pemesan" placeholder="Kode" value={form.kode}
        onChange={(event) => onChange('kode', event.target.value)} required />
      <input aria-label="Nama pemesan" placeholder="Nama" value={form.nama}
        onChange={(event) => onChange('nama', event.target.value)} required />
      <input aria-label="Area pemesan" placeholder="Area" value={form.area}
        onChange={(event) => onChange('area', event.target.value)} required />
      <input aria-label="Tipe pemesan" placeholder="Tipe" value={form.tipe}
        onChange={(event) => onChange('tipe', event.target.value)} required />
      <button className="button-primary" type="submit" disabled={pending}>
        {MASTER_COPY.action}
      </button>
    </form>
  );
}

export function PemesanSection() {
  const { data: pemesan = [], error, isPending, refetch } = usePemesanList();
  const createPemesan = useCreatePemesan();
  const [form, setForm] = useState(EMPTY_FORM);
  const updateField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  async function handleSubmit(event) {
    event.preventDefault();
    try {
      await createPemesan.mutateAsync(form);
      setForm(EMPTY_FORM);
      toast.success('Pemesan ditambahkan.');
    } catch (err) {
      toast.error(toApiError(err).message);
    }
  }

  const showContent = !isPending && !error;
  return (
    <FeatureSection title={MASTER_COPY.pemesans}>
      {isPending && <Skeleton />}
      {error && <InlineError message={toApiError(error).message} onRetry={refetch} />}
      {showContent && (
        <div className="card">
          <PemesanTable rows={pemesan} />
          <PemesanForm form={form} onChange={updateField} onSubmit={handleSubmit}
            pending={createPemesan.isPending} />
        </div>
      )}
    </FeatureSection>
  );
}