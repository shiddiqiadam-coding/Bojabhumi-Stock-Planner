import { useEffect, useState } from 'react';
import { toApiError } from '../../shared/api/apiError.js';
import { FeatureSection } from '../../shared/ui/FeatureSection.jsx';
import { InlineError } from '../../shared/ui/InlineError.jsx';
import { ReasonDialog } from '../../shared/ui/ReasonDialog.jsx';
import { Skeleton } from '../../shared/ui/Skeleton.jsx';
import { toast } from '../../shared/ui/Toaster.jsx';
import { MASTER_COPY } from './master.copy.js';
import { useBahanList, useProdukList, useReplaceResep, useResep } from './masterApi.js';
import { PemesanSection } from './PemesanSection.jsx';
import { ProdukSection } from './ProdukSection.jsx';

export function DaftarPanel() {
  return (
    <>
      <PemesanSection />
      <ProdukSection />
    </>
  );
}

function ResepRows({ rows, bahanOptions, onUpdate, onRemove }) {
  return rows.map((bahanRow, idx) => (
    <div key={`${bahanRow.bahanId}-${idx}`} className="settings-grid">
      <select
        aria-label={`Bahan ${idx + 1}`}
        value={bahanRow.bahanId}
        onChange={(event) => onUpdate(idx, { bahanId: event.target.value })}
      >
        {bahanOptions.map((opt) => (
          <option key={opt.id} value={opt.id}>{opt.nama}</option>
        ))}
      </select>
      <input
        aria-label={`Jumlah bahan ${idx + 1}`}
        type="number"
        min="0.01"
        step="0.01"
        value={bahanRow.jumlah}
        onChange={(event) => onUpdate(idx, { jumlah: event.target.value })}
      />
      <button type="button" onClick={() => onRemove(idx)}>Hapus</button>
    </div>
  ));
}

function ResepEditor({ activeId, bahanOptions, resep }) {
  const replaceResep = useReplaceResep();
  const [rows, setRows] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    setRows((resep.bahan || []).map((bahanRow) => ({ bahanId: bahanRow.bahanId, jumlah: String(bahanRow.jumlah) })));
  }, [resep]);

  function updateRow(targetIdx, patch) {
    setRows((current) => current.map((row, idx) => (idx === targetIdx ? { ...row, ...patch } : row)));
  }

  async function confirmSave(alasan) {
    try {
      const bahan = rows.map((bahanRow) => ({ bahanId: bahanRow.bahanId, jumlah: Number(bahanRow.jumlah) }));
      await replaceResep.mutateAsync({ produkId: activeId, bahan, alasan });
      setDialogOpen(false);
      toast.success('Resep tersimpan.');
    } catch (err) {
      setDialogOpen(false);
      toast.error(toApiError(err).message);
    }
  }

  return (
    <>
      <p className="field-hint">Satuan: {resep.satuan}</p>
      <ResepRows
        rows={rows}
        bahanOptions={bahanOptions}
        onUpdate={updateRow}
        onRemove={(idx) => setRows((current) => current.filter((unusedRow, rowIdx) => rowIdx !== idx))}
      />
      <p>Total giling: {resep.totalGiling} · Total luar: {resep.totalLuar}</p>
      <button
        type="button"
        onClick={() =>
          bahanOptions[0] &&
          setRows((current) => [...current, { bahanId: bahanOptions[0].id, jumlah: '1' }])
        }
      >
        Tambah bahan
      </button>
      <button
        className="button-primary"
        type="button"
        disabled={!rows.length || replaceResep.isPending}
        onClick={() => setDialogOpen(true)}
      >
        {MASTER_COPY.save}
      </button>
      <ReasonDialog
        open={dialogOpen}
        title={MASTER_COPY.save}
        description="Alasan wajib diisi."
        onConfirm={confirmSave}
        onCancel={() => setDialogOpen(false)}
        pending={replaceResep.isPending}
      />
    </>
  );
}

function ResepContent({ activeId, bahanOptions, produk }) {
  const { data: resep, error, isPending, refetch } = useResep(activeId);
  if (isPending) return <Skeleton />;
  if (error) return <InlineError message={toApiError(error).message} onRetry={refetch} />;
  if (!resep) return null;
  return (
    <>
      <p className="field-hint">Produk aktif: {produk.find((row) => row.id === activeId)?.nama || activeId}</p>
      <ResepEditor activeId={activeId} bahanOptions={bahanOptions} resep={resep} />
    </>
  );
}

export function ResepPanel() {
  const { data: produk = [], isPending: loadingProduk } = useProdukList();
  const { data: bahanOptions = [] } = useBahanList();
  const [selectedId, setSelectedId] = useState('');
  const activeId = selectedId || produk[0]?.id || '';

  return (
    <>
      <FeatureSection title={MASTER_COPY.resep}>
        {loadingProduk ? <Skeleton /> : (
          <div className="card">
            <select aria-label="Pilih produk" value={activeId} onChange={(event) => setSelectedId(event.target.value)}>
              {produk.map((row) => <option key={row.id} value={row.id}>{row.nama}</option>)}
            </select>
            <ResepContent activeId={activeId} bahanOptions={bahanOptions} produk={produk} />
          </div>
        )}
      </FeatureSection>
      <FeatureSection title={MASTER_COPY.alur}>
        <p className="field-hint">Perubahan resep berlaku untuk perhitungan berikutnya.</p>
      </FeatureSection>
    </>
  );
}