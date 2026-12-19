import { useState } from 'react';
import { toApiError } from '../../shared/api/apiError.js';
import { FeatureSection } from '../../shared/ui/FeatureSection.jsx';
import { InlineError } from '../../shared/ui/InlineError.jsx';
import { Skeleton } from '../../shared/ui/Skeleton.jsx';
import { toast } from '../../shared/ui/Toaster.jsx';
import { MASTER_COPY } from './master.copy.js';
import { useCreatePemesan, usePemesanList } from './masterApi.js';

const EMPTY_FORM = { kode: '', nama: '', area: '', tipe: 'mitra' };

const tableWrapStyle = {
  width: '100%',
  overflowX: 'auto',
  maxHeight: '320px',
  overflowY: 'auto',
  marginBottom: '12px',
};

const tableStyle = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '0.9rem',
};

const cellStyle = {
  padding: '8px 12px',
  textAlign: 'left',
  borderBottom: '1px solid rgba(148, 163, 184, 0.25)',
  whiteSpace: 'nowrap',
};

const formGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
  gap: '10px',
  alignItems: 'center',
};

function PemesanTable({ rows }) {
  return (
    <div style={tableWrapStyle}>
      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={cellStyle}>Kode</th>
            <th style={{ ...cellStyle, whiteSpace: 'normal' }}>Nama</th>
            <th style={cellStyle}>Area</th>
            <th style={cellStyle}>Tipe</th>
            <th style={cellStyle}>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td style={cellStyle}>{row.kode}</td>
              <td style={{ ...cellStyle, whiteSpace: 'normal' }}>{row.nama}</td>
              <td style={cellStyle}>{row.area}</td>
              <td style={cellStyle}>{row.tipe}</td>
              <td style={cellStyle}>{row.aktif ? 'Aktif' : 'Nonaktif'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PemesanForm({ form, onChange, onSubmit, pending }) {
  return (
    <form style={formGridStyle} onSubmit={onSubmit}>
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