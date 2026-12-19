import { useEffect, useMemo, useState } from 'react';
import { toApiError } from '../../shared/api/apiError.js';
import { FeatureSection } from '../../shared/ui/FeatureSection.jsx';
import { InlineError } from '../../shared/ui/InlineError.jsx';
import { ReasonDialog } from '../../shared/ui/ReasonDialog.jsx';
import { Skeleton } from '../../shared/ui/Skeleton.jsx';
import { toast } from '../../shared/ui/Toaster.jsx';
import { MASTER_COPY } from './master.copy.js';
import { useBahanList, useProdukList, useReplaceResep, useResep } from './masterApi.js';
import {
  resepActionsStyle, resepCardStyle, resepControlStyle, resepFooterStyle,
  resepHeaderRowStyle, resepHintStyle, resepListStyle, resepMetaStyle,
  resepRowStyle, resepTotalsStyle,
} from './master.styles.js';
import { PemesanSection } from './PemesanSection.jsx';
import { ProdukSection } from './ProdukSection.jsx';
import { buildBahanMap, normalizeResepRows, sumResepTotals } from './resepHelpers.js';

export function DaftarPanel() {
  return (<><PemesanSection /><ProdukSection /></>);
}

function ResepRowsSection({ bahanList, items, onBahan, onJumlah, onHapus }) {
  return (
    <>
      <div style={resepHeaderRowStyle} aria-hidden="true">
        <span>Bahan</span><span>Jumlah (g/sachet)</span><span>Aksi</span>
      </div>
      <div style={resepListStyle}>
        {items.map((row, rowIndex) => (
          <div key={`${row.bahanId}-${rowIndex}`} style={resepRowStyle}>
            <select aria-label={`Bahan ${rowIndex + 1}`} style={resepControlStyle} value={row.bahanId}
              onChange={(event) => onBahan(rowIndex, event.target.value)}>
              {bahanList.map((bahan) => <option key={bahan.id} value={bahan.id}>{bahan.nama}</option>)}
            </select>
            <input aria-label={`Jumlah gram/sachet bahan ${rowIndex + 1}`} type="number" step="any" min="0"
              style={resepControlStyle} value={row.jumlah}
              onChange={(event) => onJumlah(rowIndex, event.target.value)} />
            <button type="button" onClick={() => onHapus(rowIndex)}>Hapus</button>
          </div>
        ))}
      </div>
    </>
  );
}

function ResepEditorCard(props) {
  const { produkList, produkId, produkAktif, totals, isSaving, onSelect, onAdd, onOpenSave } = props;
  return (
    <div className="card" style={resepCardStyle}>
      <select aria-label="Pilih produk" style={resepControlStyle} value={produkId}
        onChange={(event) => onSelect(event.target.value)}>
        {produkList.map((produk) => <option key={produk.id} value={produk.id}>{produk.nama}</option>)}
      </select>
      <div style={resepMetaStyle}>
        <span>Produk aktif: {produkAktif ? produkAktif.nama : '-'}</span><span>Satuan: gram/sachet</span>
      </div>
      <p style={resepHintStyle}>
        Angka di kolom jumlah adalah takaran bahan per sachet (dalam gram). Gunakan titik untuk desimal (contoh: 1.5).
      </p>
      <ResepRowsSection {...props} />
      <div style={resepTotalsStyle}>Total giling: {totals.giling} g · Total luar: {totals.luar} g</div>
      <div style={resepFooterStyle}>
        <button type="button" onClick={onAdd}>Tambah bahan</button>
        <div style={resepActionsStyle}>
          <button className="button-primary" type="button" disabled={isSaving} onClick={onOpenSave}>
            {MASTER_COPY.save}
          </button>
        </div>
      </div>
    </div>
  );
}

function useResepEditorState({ produkList, bahanList, produkId, resepData, replaceResep }) {
  const [items, setItems] = useState([]);
  const [hydratedId, setHydratedId] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (!produkId && produkList.length) setHydratedId('');
  }, [produkId, produkList]);

  useEffect(() => {
    if (!produkId || hydratedId === produkId) return;
    const rows = normalizeResepRows(resepData);
    if (!rows) return;
    setItems(rows);
    setHydratedId(produkId);
  }, [produkId, resepData, hydratedId]);

  const bahanMap = useMemo(() => buildBahanMap(bahanList), [bahanList]);
  const totals = useMemo(() => sumResepTotals(items, bahanMap), [items, bahanMap]);
  const mapRows = (targetIndex, patch) =>
    setItems((prev) => prev.map((row, idx) => (idx === targetIndex ? { ...row, ...patch } : row)));

  const onBahan = (rowIndex, bahanId) =>
    mapRows(rowIndex, { bahanId, proses: bahanMap.get(bahanId)?.proses });
  const onJumlah = (rowIndex, jumlah) => mapRows(rowIndex, { jumlah });
  const onHapus = (rowIndex) => setItems((prev) => prev.filter((entry, rowIdx) => rowIdx !== rowIndex && entry));
  const onAdd = () => {
    const first = bahanList[0];
    setHydratedId(produkId);
    setItems((prev) => [...prev, { bahanId: first ? first.id : '', proses: first?.proses ?? 'giling', jumlah: 0 }]);
  };

  async function onConfirmSave(alasan) {
    try {
      const bahan = items.map((row) => ({ bahanId: row.bahanId, jumlah: Number(row.jumlah || 0) }));
      await replaceResep.mutateAsync({ produkId, bahan, alasan });
      setDialogOpen(false);
      toast.success('Resep disimpan.');
    } catch (err) {
      toast.error(toApiError(err).message);
    }
  }

  return { items, setHydratedId, dialogOpen, setDialogOpen, totals, onBahan, onJumlah, onHapus, onAdd, onConfirmSave };
}

function ResepPanelContent({ queries, activeId, setSelectedId, replaceResep }) {
  const { produkQuery, bahanQuery, resepQuery } = queries;
  const produkList = produkQuery.data || [];
  const bahanList = bahanQuery.data || [];
  const state = useResepEditorState({
    produkList, bahanList, produkId: activeId, resepData: resepQuery.data, replaceResep,
  });
  const isPending = produkQuery.isPending || bahanQuery.isPending || resepQuery.isPending;
  const queryError = produkQuery.error || bahanQuery.error || resepQuery.error;
  const retryAll = () => { produkQuery.refetch(); bahanQuery.refetch(); resepQuery.refetch(); };
  const produkAktif = produkList.find((entry) => entry.id === activeId);

  return (
    <>
      <FeatureSection title={MASTER_COPY.resep}>
        {isPending && <Skeleton />}
        {queryError && <InlineError message={toApiError(queryError).message} onRetry={retryAll} />}
        {!isPending && !queryError && (
          <ResepEditorCard produkList={produkList} produkId={activeId} bahanList={bahanList} items={state.items}
            totals={state.totals} produkAktif={produkAktif} isSaving={replaceResep.isPending}
            onSelect={(nextId) => { setSelectedId(nextId); state.setHydratedId(''); }}
            onAdd={state.onAdd} onBahan={state.onBahan} onJumlah={state.onJumlah} onHapus={state.onHapus}
            onOpenSave={() => state.setDialogOpen(true)} />
        )}
      </FeatureSection>
      <FeatureSection title={MASTER_COPY.alur}>
        <div className="card"><p>Perubahan resep berlaku untuk perhitungan berikutnya.</p></div>
      </FeatureSection>
      <ReasonDialog open={state.dialogOpen} title="Simpan resep" description="Alasan perubahan resep wajib diisi."
        onConfirm={state.onConfirmSave} onCancel={() => state.setDialogOpen(false)} pending={replaceResep.isPending} />
    </>
  );
}

export function ResepPanel() {
  const produkQuery = useProdukList();
  const bahanQuery = useBahanList();
  const replaceResep = useReplaceResep();
  const [selectedId, setSelectedId] = useState('');
  const firstProdukId = produkQuery.data?.[0]?.id || '';
  const activeId = selectedId || firstProdukId;
  const resepQuery = useResep(activeId);

  return (
    <ResepPanelContent
      queries={{ produkQuery, bahanQuery, resepQuery }}
      activeId={activeId}
      setSelectedId={setSelectedId}
      replaceResep={replaceResep}
    />
  );
}