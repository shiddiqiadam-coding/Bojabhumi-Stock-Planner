const HARI_PER_BULAN = 30;
const KELIPATAN_SACHET = 500;
const BATAS_HARI_SEGERA = 2;
const PERSEN_PEMBAGI = 100;

function ceil500(nilai) {
  return Math.ceil(nilai / KELIPATAN_SACHET) * KELIPATAN_SACHET;
}

function emptySaran(status, extra = {}) {
  return {
    status,
    perHari: null,
    cukupHari: null,
    target: null,
    batasSimpan: null,
    perlu: null,
    mulaiDalamHari: null,
    ...extra,
  };
}

function resolveStatus(perlu, mulaiDalamHari) {
  if (perlu <= 0) return "aman";
  return mulaiDalamHari <= BATAS_HARI_SEGERA ? "segera" : "perlu";
}

function hitungTarget(perkiraan30, pengaturan) {
  const { jarakProduksi, hariBikin, cadangan, masaSimpan } = pengaturan;
  const perHari = perkiraan30 / HARI_PER_BULAN;
  const batasSimpan = perHari * masaSimpan;
  const targetMentah =
    perHari * (jarakProduksi + hariBikin) * (1 + cadangan / PERSEN_PEMBAGI);
  const target = Math.round(Math.min(targetMentah, batasSimpan));

  return { perHari, batasSimpan, target };
}

export function calculateSaran({
  perkiraan30,
  isiGudang,
  dalamProses = 0,
  pengaturan,
}) {
  if (perkiraan30 == null) return emptySaran("belum");

  const { perHari, batasSimpan, target } = hitungTarget(
    perkiraan30,
    pengaturan,
  );

  if (isiGudang == null) {
    return emptySaran("belum-hitung", { perHari, target, batasSimpan });
  }

  const cukupHari = perHari > 0 ? isiGudang / perHari : Infinity;
  const mulaiDalamHari = Math.floor(cukupHari - pengaturan.hariBikin);

  if (cukupHari > pengaturan.masaSimpan) {
    return {
      status: "lebih",
      perHari,
      cukupHari,
      target,
      batasSimpan,
      perlu: 0,
      mulaiDalamHari,
    };
  }

  const perlu = ceil500(Math.max(0, target - isiGudang - dalamProses));
  const status = resolveStatus(perlu, mulaiDalamHari);

  return {
    status,
    perHari,
    cukupHari,
    target,
    batasSimpan,
    perlu,
    mulaiDalamHari,
  };
}
