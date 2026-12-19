import { useState } from 'react';
import { toApiError } from '../../shared/api/apiError.js';
import { FeatureSection } from '../../shared/ui/FeatureSection.jsx';
import { InlineError } from '../../shared/ui/InlineError.jsx';
import { Skeleton } from '../../shared/ui/Skeleton.jsx';
import { toast } from '../../shared/ui/Toaster.jsx';
import { MASTER_COPY } from './master.copy.js';
import { useCreatePemesan, usePemesanList } from './masterApi.js';

const EMPTY_FORM = { kode: '', nama: '', area: '', tipe: 'mitra' };

function PemesanTable({ rows }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Kode</th>
          <th>Nama</th>
          <th>Area</th>
          <th>Tipe</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <td>{row.kode}</td>
            <td>{row.nama}</td>
            <td>{row.area}</td>
            <td>{row.tipe}</td>
            <td>{row.aktif ? 'Aktif' : 'Nonaktif'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PemesanForm({ form, onChange, onSubmit, pending }) {
  return (
    <form className="settings-grid" onSubmit={onSubmit}>
      <input
        aria-label="Kode pemesan"
        placeholder="Kode"
        value={form.kode}
        onChange={(event) => onChange('kode', event.target.value)}
        required
      />
      <input
        aria-label="Nama pemesan"
        placeholder="Nama"
        value={form.nama}
        onChange={(event) => onChange('nama', event.target.value)}
        required
      />
      <input
        aria-label="Area pemesan"
        placeholder="Area"
        value={form.area}
        onChange={(event) => onChange('area', event.target.value)}
        required
      />
      <input
        aria-label="Tipe pemesan"
        placeholder="Tipe"
        value={form.tipe}
        onChange={(event) => onChange('tipe', event.target.value)}
        required
      />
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

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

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

  return (
    <FeatureSection title={MASTER_COPY.pemesans}>
      {isPending && <Skeleton />}
      {error && <InlineError message={toApiError(error).message} onRetry={refetch} />}
      {!isPending && !error && (
        <div className="card">
          <PemesanTable rows={pemesan} />
          <PemesanForm
            form={form}
            onChange={updateField}
            onSubmit={handleSubmit}
            pending={createPemesan.isPending}
          />
        </div>
      )}
    </FeatureSection>
  );
}