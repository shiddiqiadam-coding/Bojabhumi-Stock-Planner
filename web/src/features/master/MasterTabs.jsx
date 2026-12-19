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
import { PemesanSection } from './PemesanSection.jsx';
import { ProdukSection } from './ProdukSection.jsx';

const resepCardStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
};

const resepMetaStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '12px',
  fontSize: '0.9rem',
  opacity: 0.85,
};

const resepHintStyle = {
  margin: 0,
  fontSize: '0.85rem',
  opacity: 0.8,
};

const resepHeaderRowStyle = {
  display: 'grid',
  gridTemplateColumns: 'minmax(180px, 1.8fr) minmax(110px, 140px) auto',
  gap: '10px',
  padding: '0 10px',
  fontSize: '0.8rem',
  fontWeight: 600,
  opacity: 0.75,
};

const resepListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
};

const resepRowStyle = {
  display: 'grid',
  gridTemplateColumns: 'minmax(180px, 1.8fr) minmax(110px, 140px) auto',
  gap: '10px',
  alignItems: 'center',
  padding: '8px 10px',
  borderRadius: '8px',
  border: '1px solid rgba(148, 163, 184, 0.22)',
};

const resepControlStyle = {
  width: '100%',
  minWidth: 0,
};

const resepTotalsStyle = {
  fontVariantNumeric: 'tabular-nums',
  fontWeight: 600,
  paddingTop: '4px',
};

const resepFooterStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
  marginTop: '4px',
};

const resepActionsStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '10px',
  marginLeft: 'auto',
};

function normalizeRows(resepData) {
  const raw = Array.isArray(resepData)
    ? resepData
    : Array.isArray(resepData?.bahan)
      ? resepData.bahan
      : Array.isArray(resepData?.items)
        ? resepData.items
        : null;

  if (!raw) return null;

  return raw.map((row) => ({
    bahanId: row.bahanId ?? row.bahan_id ?? row.id ?? '',
    proses: row.proses,
    jumlah: row.jumlah ?? row.gram ?? 0,
  }));
}

export function DaftarPanel() {
  return (
    <>
      <PemesanSection />
      <ProdukSection />
    </>
  );
}

export function ResepPanel() {
  const {
    data: produkList = [],
    error: produkError,
    isPending: produkPending,
    refetch: refetchProduk,
  } = useProdukList();
  const {
    data: bahanList = [],
    error: bahanError,
    isPending: bahanPending,
    refetch: refetchBahan,
  } = useBahanList();

  const [produkId, setProdukId] = useState('');
  const [items, setItems] = useState([]);
  const [hydratedProdukId, setHydratedProdukId] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (!produkId && produkList.length > 0) {
      setProdukId(produkList[0].id);
    }
  }, [produkId, produkList]);

  const {
    data: resepData,
    error: resepError,
    isPending: resepPending,
    refetch: refetchResep,
  } = useResep(produkId);

  const replaceResep = useReplaceResep();

  useEffect(() => {
    if (!produkId || hydratedProdukId === produkId) return;
    const rows = normalizeRows(resepData);
    if (rows) {
      setItems(rows);
      setHydratedProdukId(produkId);
    }
  }, [produkId, resepData, hydratedProdukId]);

  const bahanMap = useMemo(() => {
    const map = new Map();
    for (const bahan of bahanList) {
      map.set(bahan.id, bahan);
    }
    return map;
  }, [bahanList]);

  const produkAktif = produkList.find((item) => item.id === produkId);

  const totalGiling = items.reduce((sum, row) => {
    const proses = row.proses ?? bahanMap.get(row.bahanId)?.proses;
    return proses === 'giling' ? sum + Number(row.jumlah || 0) : sum;
  }, 0);

  const totalLuar = items.reduce((sum, row) => {
    const proses = row.proses ?? bahanMap.get(row.bahanId)?.proses;
    return proses !== 'giling' ? sum + Number(row.jumlah || 0) : sum;
  }, 0);

  function handleSelectProduk(nextProdukId) {
    setProdukId(nextProdukId);
    setHydratedProdukId('');
  }

  function handleAddBahan() {
    const firstBahan = bahanList[0];
    setHydratedProdukId(produkId);
    setItems((prev) => [
      ...prev,
      {
        bahanId: firstBahan?.id ?? '',
        proses: firstBahan?.proses ?? 'giling',
        jumlah: 0,
      },
    ]);
  }

  function handleChangeBahan(index, nextBahanId) {
    const found = bahanMap.get(nextBahanId);
    setItems((prev) =>
      prev.map((row, idx) =>
        idx === index
          ? {
              ...row,
              bahanId: nextBahanId,
              proses: found?.proses ?? row.proses,
            }
          : row,
      ),
    );
  }

  function handleChangeJumlah(index, nextJumlah) {
    setItems((prev) =>
      prev.map((row, idx) =>
        idx === index ? { ...row, jumlah: nextJumlah } : row,
      ),
    );
  }

  function handleRemoveRow(index) {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleConfirmSave(alasan) {
    try {
      await replaceResep.mutateAsync({
        produkId,
        bahan: items.map((row) => ({
          bahanId: row.bahanId,
          jumlah: Number(row.jumlah || 0),
        })),
        alasan,
      });
      setDialogOpen(false);
      toast.success('Resep disimpan.');
    } catch (err) {
      toast.error(toApiError(err).message);
    }
  }

  const isPending = produkPending || bahanPending || resepPending;
  const error = produkError || bahanError || resepError;

  return (
    <>
      <FeatureSection title={MASTER_COPY.resep}>
        {isPending && <Skeleton />}
        {error && (
          <InlineError
            message={toApiError(error).message}
            onRetry={() => {
              refetchProduk();
              refetchBahan();
              refetchResep();
            }}
          />
        )}
        {!isPending && !error && (
          <div className="card" style={resepCardStyle}>
            <select
              aria-label="Pilih produk"
              style={resepControlStyle}
              value={produkId}
              onChange={(event) => handleSelectProduk(event.target.value)}
            >
              {produkList.map((produk) => (
                <option key={produk.id} value={produk.id}>
                  {produk.nama}
                </option>
              ))}
            </select>

            <div style={resepMetaStyle}>
              <span>Produk aktif: {produkAktif?.nama ?? '-'}</span>
              <span>Satuan: gram/sachet</span>
            </div>

            <p style={resepHintStyle}>
              Angka di kolom jumlah adalah takaran bahan per sachet (dalam gram). Gunakan titik untuk desimal (contoh: 1.5).
            </p>

            <div style={resepHeaderRowStyle} aria-hidden="true">
              <span>Bahan</span>
              <span>Jumlah (g/sachet)</span>
              <span>Aksi</span>
            </div>

            <div style={resepListStyle}>
              {items.map((row, index) => (
                <div key={`${row.bahanId}-${index}`} style={resepRowStyle}>
                  <select
                    aria-label={`Bahan ${index + 1}`}
                    style={resepControlStyle}
                    value={row.bahanId}
                    onChange={(event) => handleChangeBahan(index, event.target.value)}
                  >
                    {bahanList.map((bahan) => (
                      <option key={bahan.id} value={bahan.id}>
                        {bahan.nama}
                      </option>
                    ))}
                  </select>

                  <input
                    aria-label={`Jumlah gram/sachet bahan ${index + 1}`}
                    type="number"
                    step="any"
                    min="0"
                    style={resepControlStyle}
                    value={row.jumlah}
                    onChange={(event) => handleChangeJumlah(index, event.target.value)}
                  />

                  <button type="button" onClick={() => handleRemoveRow(index)}>
                    Hapus
                  </button>
                </div>
              ))}
            </div>

            <div style={resepTotalsStyle}>
              Total giling: {totalGiling} g · Total luar: {totalLuar} g
            </div>

            <div style={resepFooterStyle}>
              <button type="button" onClick={handleAddBahan}>
                Tambah bahan
              </button>

              <div style={resepActionsStyle}>
                <button
                  className="button-primary"
                  type="button"
                  disabled={replaceResep.isPending}
                  onClick={() => setDialogOpen(true)}
                >
                  {MASTER_COPY.save}
                </button>
              </div>
            </div>
          </div>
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
        onConfirm={handleConfirmSave}
        onCancel={() => setDialogOpen(false)}
        pending={replaceResep.isPending}
      />
    </>
  );
}