import { useEffect, useMemo, useRef, useState } from 'react';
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
import { buildBahanMap, normalizeResepRows, sumResepTotals, validateResepItems } from './resepHelpers.js';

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
          <div key={row.rowKey} style={resepRowStyle}>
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
  const activeName = produkAktif ? produkAktif.nama : '-';
  return (
    <div className="card" style={resepCardStyle}>
      <select aria-label="Pilih produk" style={resepControlStyle} value={produkId}
        onChange={(event) => onSelect(event.target.value)}>
        {produkList.map((produk) => <option key={produk.id} value={produk.id}>{produk.nama}</option>)}
      </select>
      <div style={resepMetaStyle}>
        <span>Produk aktif: {activeName}</span><span>Satuan: gram/sachet</span>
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

function findNextBahan(bahanList, items) {
  const usedIds = new Set(items.map((row) => row.bahanId));
  return bahanList.find((bahan) => !usedIds.has(bahan.id));
}

function useResepEditorState({ produkList, bahanList, produkId, resepData, replaceResep }) {
  const [items, setItems] = useState([]);
  const [hydratedId, setHydratedId] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const nextKeyRef = useRef(0);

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

  const onBahan = (rowIndex, bahanId) => {
    const bahan = bahanMap.get(bahanId);
    const proses = bahan ? (bahan.proses ?? bahan.cara) : undefined;
    mapRows(rowIndex, { bahanId, proses });
  };
  const onJumlah = (rowIndex, jumlah) => mapRows(rowIndex, { jumlah });
  const onHapus = (rowIndex) =>
    setItems((prev) => [...prev.slice(0, rowIndex), ...prev.slice(rowIndex + 1)]);
  const onAdd = () => {
    const chosen = findNextBahan(bahanList, items);
    if (!chosen) {
      toast.error(bahanList.length ? 'Semua bahan sudah ada di resep.' : 'Data bahan belum tersedia.');
      return;
    }
    nextKeyRef.current += 1;
    const proses = chosen.proses ?? chosen.cara ?? 'giling';
    setHydratedId(produkId);
    setItems((prev) => [...prev, { rowKey: `added-${nextKeyRef.current}`, bahanId: chosen.id, proses, jumlah: 0 }]);
  };
  const onOpenSave = () => {
    const message = validateResepItems(items);
    if (message) {
      toast.error(message);
      return;
    }
    setDialogOpen(true);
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

  return {
    items, setHydratedId, dialogOpen, setDialogOpen, totals,
    onBahan, onJumlah, onHapus, onAdd, onOpenSave, onConfirmSave,
  };
}

function renderResepBody({ isPending, errorMessage, onRetry, hasProduk, cardProps }) {
  if (isPending) return <Skeleton />;
  if (errorMessage) return <InlineError message={errorMessage} onRetry={onRetry} />;
  if (!hasProduk) {
    return <div className="card"><p>Belum ada produk. Tambahkan produk di tab Daftar.</p></div>;
  }
  return <ResepEditorCard {...cardProps} />;
}

function ResepPanelContent({ view, state, onSelect, replaceResep }) {
  const { isPending, errorMessage, onRetry, produkList, produkId, bahanList, produkAktif } = view;
  const cardProps = {
    produkList, produkId, bahanList, items: state.items, totals: state.totals,
    produkAktif, isSaving: replaceResep.isPending, onSelect, onAdd: state.onAdd,
    onBahan: state.onBahan, onJumlah: state.onJumlah, onHapus: state.onHapus,
    onOpenSave: state.onOpenSave,
  };
  return (
    <>
      <FeatureSection title={MASTER_COPY.resep}>
        {renderResepBody({ isPending, errorMessage, onRetry, hasProduk: produkList.length > 0, cardProps })}
      </FeatureSection>
      <FeatureSection title={MASTER_COPY.alur}>
        <div className="card"><p>Perubahan resep berlaku untuk perhitungan berikutnya.</p></div>
      </FeatureSection>
      <ReasonDialog open={state.dialogOpen} title="Simpan resep" description="Alasan perubahan resep wajib diisi."
        onConfirm={state.onConfirmSave} onCancel={() => state.setDialogOpen(false)} pending={replaceResep.isPending} />
    </>
  );
}

function firstPanelError(produkQuery, bahanQuery, resepQuery, hasProduk) {
  const errors = [produkQuery.error, bahanQuery.error];
  if (hasProduk && resepQuery.error) errors.push(resepQuery.error);
  const firstError = errors.find(Boolean);
  return firstError ? toApiError(firstError).message : '';
}

function buildPanelView({ produkQuery, bahanQuery, resepQuery, produkId }) {
  const hasProduk = Boolean(produkId);
  const produkList = produkQuery.data ?? [];
  const bahanList = bahanQuery.data ?? [];
  const resepPending = hasProduk && resepQuery.isPending;
  return {
    isPending: produkQuery.isPending || bahanQuery.isPending || resepPending,
    errorMessage: firstPanelError(produkQuery, bahanQuery, resepQuery, hasProduk),
    onRetry: () => {
      produkQuery.refetch();
      bahanQuery.refetch();
      if (hasProduk) resepQuery.refetch();
    },
    produkList,
    bahanList,
    produkAktif: produkList.find((entry) => entry.id === produkId),
  };
}

export function ResepPanel() {
  const produkQuery = useProdukList();
  const bahanQuery = useBahanList();
  const replaceResep = useReplaceResep();
  const [selectedId, setSelectedId] = useState('');
  const firstProdukId = produkQuery.data?.[0]?.id ?? '';
  const activeId = selectedId || firstProdukId;
  const resepQuery = useResep(activeId);
  const view = buildPanelView({ produkQuery, bahanQuery, resepQuery, produkId: activeId });
  const state = useResepEditorState({
    produkList: view.produkList, bahanList: view.bahanList, produkId: activeId,
    resepData: resepQuery.data, replaceResep,
  });

  return (
    <ResepPanelContent
      view={{ ...view, produkId: activeId }}
      state={state}
      onSelect={(nextId) => { setSelectedId(nextId); state.setHydratedId(''); }}
      replaceResep={replaceResep}
    />
  );
}