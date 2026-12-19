import { useEffect, useMemo, useState } from 'react';
import { toApiError } from '../../shared/api/apiError.js';
import { FeatureSection } from '../../shared/ui/FeatureSection.jsx';
import { InlineError } from '../../shared/ui/InlineError.jsx';
import { ReasonDialog } from '../../shared/ui/ReasonDialog.jsx';
import { Skeleton } from '../../shared/ui/Skeleton.jsx';
import { toast } from '../../shared/ui/Toaster.jsx';
import { MASTER_COPY } from './master.copy.js';
import {
  useBahanList,
  useProdukList,
  useReplaceResep,
  useResep,
} from './masterApi.js';
import {
  resepActionsStyle,
  resepCardStyle,
  resepControlStyle,
  resepFooterStyle,
  resepHeaderRowStyle,
  resepHintStyle,
  resepListStyle,
  resepMetaStyle,
  resepRowStyle,
  resepTotalsStyle,
} from './master.styles.js';
import { PemesanSection } from './PemesanSection.jsx';
import { ProdukSection } from './ProdukSection.jsx';
import { buildBahanMap, normalizeResepRows, sumResepTotals } from './resepHelpers.js';

export function DaftarPanel() {
  return (
    <>
      <PemesanSection />
      <ProdukSection />
    </>
  );
}

function ResepRowsSection({ bahanList, items, onBahan, onJumlah, onHapus }) {
  return (
    <>
      <div style={resepHeaderRowStyle} aria-hidden="true">
        <span>Bahan</span>
        <span>Jumlah (g/sachet)</span>
        <span>Aksi</span>
      </div>
      <div style={resepListStyle}>
        {items.map((row, rowIndex) => (
          <div key={`${row.bahanId}-${rowIndex}`} style={resepRowStyle}>
            <select
              aria-label={`Bahan ${rowIndex + 1}`}
              style={resepControlStyle}
              value={row.bahanId}
              onChange={(event) => onBahan(rowIndex, event.target.value)}
            >
              {bahanList.map((bahan) => (
                <option key={bahan.id} value={bahan.id}>{bahan.nama}</option>
              ))}
            </select>
            <input
              aria-label={`Jumlah gram/sachet bahan ${rowIndex + 1}`}
              type="number"
              step="any"
              min="0"
              style={resepControlStyle}
              value={row.jumlah}
              onChange={(event) => onJumlah(rowIndex, event.target.value)}
            />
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
      <select
        aria-label="Pilih produk"
        style={resepControlStyle}
        value={produkId}
        onChange={(event) => onSelect(event.target.value)}
      >
        {produkList.map((produk) => (
          <option key={produk.id} value={produk.id}>{produk.nama}</option>
        ))}
      </select>
      <div style={resepMetaStyle}>
        <span>Produk aktif: {produkAktif?.nama ?? '-'}</span>
        <span>Satuan: gram/sachet</span>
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

export function ResepPanel() {
  const produkQuery = useProdukList();
  const bahanQuery = useBahanList();
  const [produkId, setProdukId] = useState('');
  const [items, setItems] = useState([]);
  const [hydratedId, setHydratedId] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (!produkId && produkQuery.data?.length) setProdukId(produkQuery.data[0].id);
  }, [produkId, produkQuery.data]);

  const resepQuery = useResep(produkId);
  const replaceResep = useReplaceResep();

  useEffect(() => {
    if (!produkId || hydratedId === produkId) return;
    const rows = normalizeResepRows(resepQuery.data);
    if (!rows) return;
    setItems(rows);
    setHydratedId(produkId);
  }, [produkId, resepQuery.data, hydratedId]);

  const bahanList = bahanQuery.data ?? [];
  const produkList = produkQuery.data ?? [];
  const bahanMap = useMemo(() => buildBahanMap(bahanList), [bahanList]);
  const totals = useMemo(() => sumResepTotals(items, bahanMap), [items, bahanMap]);
  const isPending = produkQuery.isPending || bahanQuery.isPending || resepQuery.isPending;
  const error = produkQuery.error || bahanQuery.error || resepQuery.error;

  const onBahan = (idx, bahanId) => setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, bahanId, proses: bahanMap.get(bahanId)?.proses ?? row.proses } : row)));
  const onJumlah = (idx, jumlah) => setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, jumlah } : row)));
  const onHapus = (idx) => setItems((prev) => prev.filter((_, i) => i !== idx));
  const onAdd = () => {
    const first = bahanList[0];
    setHydratedId(produkId);
    setItems((prev) => [...prev, { bahanId: first?.id ?? '', proses: first?.proses ?? 'giling', jumlah: 0 }]);
  };

  async function onConfirmSave(alasan) {
    try {
      await replaceResep.mutateAsync({
        produkId,
        bahan: items.map((row) => ({ bahanId: row.bahanId, jumlah: Number(row.jumlah || 0) })),
        alasan,
      });
      setDialogOpen(false);
      toast.success('Resep disimpan.');
    } catch (err) {
      toast.error(toApiError(err).message);
    }
  }

  return (
    <>
      <FeatureSection title={MASTER_COPY.resep}>
        {isPending && <Skeleton />}
        {error && (
          <InlineError
            message={toApiError(error).message}
            onRetry={() => {
              produkQuery.refetch();
              bahanQuery.refetch();
              resepQuery.refetch();
            }}
          />
        )}
        {!isPending && !error && (
          <ResepEditorCard
            produkList={produkList}
            produkId={produkId}
            bahanList={bahanList}
            items={items}
            totals={totals}
            produkAktif={produkList.find((entry) => entry.id === produkId)}
            isSaving={replaceResep.isPending}
            onSelect={(nextId) => {
              setProdukId(nextId);
              setHydratedId('');
            }}
            onAdd={onAdd}
            onBahan={onBahan}
            onJumlah={onJumlah}
            onHapus={onHapus}
            onOpenSave={() => setDialogOpen(true)}
          />
        )}
      </FeatureSection>
      <FeatureSection title={MASTER_COPY.alur}>
        <div className="card">
          <p>Perubahan resep berlaku untuk perhitungan berikutnya.</p>
        </div>
      </FeatureSection>
      <ReasonDialog
        open={dialogOpen}
        title="Simpan resep"
        description="Alasan perubahan resep wajib diisi."
        onConfirm={onConfirmSave}
        onCancel={() => setDialogOpen(false)}
        pending={replaceResep.isPending}
      />
    </>
  );
}