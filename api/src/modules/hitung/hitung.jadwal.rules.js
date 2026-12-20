const MONTH_OFFSET = 1;
const PAD_DIGITS = 2;
const MAX_WEEKDAY = 6;
const SACHET_STEP = 500;
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const INT_FMT = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const KG_FMT = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

export function createRuleError(code, message, extra = {}) {
  const err = new Error(message);
  err.code = code;
  return Object.assign(err, extra);
}

export function assertRule(condition, code, message) {
  if (!condition) {
    throw createRuleError(code, message);
  }
}

export function parseIso(text) {
  const match = typeof text === 'string' && ISO_RE.exec(text);
  if (!match) {
    return null;
  }
  const [year, month, day] = match.slice(1).map(Number);
  const utc = new Date(Date.UTC(year, month - MONTH_OFFSET, day));
  const sameDate = utc.getUTCFullYear() === year
    && utc.getUTCMonth() === month - MONTH_OFFSET
    && utc.getUTCDate() === day;
  return sameDate ? utc : null;
}

function addDays(text, days) {
  const utc = parseIso(text);
  utc.setUTCDate(utc.getUTCDate() + days);
  const month = String(utc.getUTCMonth() + MONTH_OFFSET).padStart(PAD_DIGITS, '0');
  const day = String(utc.getUTCDate()).padStart(PAD_DIGITS, '0');
  return `${utc.getUTCFullYear()}-${month}-${day}`;
}

function shortDate(text) {
  const utc = parseIso(text);
  return `${utc.getUTCDate()} ${SHORT_MONTHS[utc.getUTCMonth()]}`;
}

function rangeLabel(mulai, selesai) {
  if (!mulai || !selesai) {
    return '';
  }
  if (mulai === selesai) {
    return shortDate(mulai);
  }
  const start = parseIso(mulai);
  const end = parseIso(selesai);
  const sameMonth = start.getUTCMonth() === end.getUTCMonth()
    && start.getUTCFullYear() === end.getUTCFullYear();
  return sameMonth
    ? `${start.getUTCDate()}–${shortDate(selesai)}`
    : `${shortDate(mulai)}–${shortDate(selesai)}`;
}

export function validateWorkdays(hariKerja, libur) {
  assertRule(Array.isArray(hariKerja) && hariKerja.length > 0, 'INVALID_SETTING', 'Hari kerja harus berisi minimal 1 hari.');
  const validDays = hariKerja.every((day) => Number.isInteger(day) && day >= 0 && day <= MAX_WEEKDAY);
  assertRule(validDays, 'INVALID_SETTING', 'Hari kerja harus bilangan bulat 0 sampai 6.');
  assertRule(Array.isArray(libur), 'INVALID_SETTING', 'Daftar hari libur harus berupa array tanggal.');
  const badHoliday = libur.find((day) => !parseIso(day));
  assertRule(!badHoliday, 'INVALID_SETTING', `Tanggal libur tidak valid: ${badHoliday}.`);
  return { hariKerjaSet: new Set(hariKerja), liburSet: new Set(libur) };
}

function nextWorkDay(dateText, config) {
  let cursor = dateText;
  while (!config.hariKerjaSet.has(parseIso(cursor).getUTCDay()) || config.liburSet.has(cursor)) {
    cursor = addDays(cursor, 1);
  }
  return cursor;
}

function resolveDayTasks(dayIndex, counts, kemasStart) {
  const kerja = [];
  if (dayIndex < counts.hariGiling) {
    kerja.push('giling');
  }
  if (dayIndex >= kemasStart && dayIndex < kemasStart + counts.hariKemas) {
    kerja.push('kemas');
  }
  return kerja;
}

function fillScheduleDays(effectiveStart, counts, config) {
  const kemasStart = counts.hariGiling > 0 ? 1 : 0;
  const totalDays = Math.max(
    counts.hariGiling,
    counts.hariKemas > 0 ? kemasStart + counts.hariKemas : 0,
  );
  const hari = [];
  let cursor = effectiveStart;
  for (let dayIndex = 0; dayIndex < totalDays; dayIndex += 1) {
    cursor = nextWorkDay(cursor, config);
    hari.push({ tanggal: cursor, kerja: resolveDayTasks(dayIndex, counts, kemasStart) });
    cursor = addDays(cursor, 1);
  }
  return hari;
}

export function buildJadwal(counts, mulai, config) {
  if (mulai === null || mulai === undefined || mulai === '') {
    return {
      jadwal: { ...counts, mulai: null, selesai: null, sampaiTujuan: null, hari: [] },
      shiftWarning: null,
    };
  }
  assertRule(Boolean(parseIso(mulai)), 'INVALID_INPUT', 'Tanggal mulai harus berformat YYYY-MM-DD yang sah.');
  const effectiveStart = nextWorkDay(mulai, config);
  const shiftWarning = effectiveStart !== mulai
    ? `Tanggal mulai ${mulai} jatuh di hari libur, digeser ke ${effectiveStart}.`
    : null;
  const hari = fillScheduleDays(effectiveStart, counts, config);
  const selesai = hari.length > 0 ? hari[hari.length - 1].tanggal : effectiveStart;
  const sampaiTujuan = addDays(selesai, config.kirimHari);
  return {
    jadwal: { ...counts, mulai: effectiveStart, selesai, sampaiTujuan, hari },
    shiftWarning,
  };
}

export function buildWarnings(sachetList, saranByProduk, shiftWarning) {
  const peringatan = [];
  for (const product of sachetList) {
    if (product.qty % SACHET_STEP !== 0) {
      peringatan.push(`${product.nama} ${INT_FMT.format(product.qty)} bukan kelipatan ${SACHET_STEP} sachet.`);
    }
    const saran = saranByProduk[product.produkId];
    if (saran && Number.isFinite(saran.perlu) && product.qty > saran.perlu) {
      peringatan.push(`${product.nama} ${INT_FMT.format(product.qty)} melebihi saran (${INT_FMT.format(saran.perlu)}); isi gudang bisa melewati masa simpan.`);
    }
  }
  if (shiftWarning) {
    peringatan.push(shiftWarning);
  }
  return peringatan;
}

function formatSection(title, lines) {
  return lines.length > 0 ? ['', title, ...lines] : [];
}

function formatScheduleLines(jadwal) {
  const lines = ['', `Jadwal: giling ${jadwal.hariGiling} hari, kemas ${jadwal.hariKemas} hari`];
  if (jadwal.selesai) {
    lines.push(`Selesai: ${shortDate(jadwal.selesai)}`);
  }
  if (jadwal.sampaiTujuan) {
    lines.push(`Perkiraan sampai tujuan: ${shortDate(jadwal.sampaiTujuan)}`);
  }
  return lines;
}

export function formatTeksWa(plan) {
  const range = rangeLabel(plan.jadwal.mulai, plan.jadwal.selesai);
  const header = range ? `*Rencana produksi ${range}*` : '*Rencana produksi*';
  const productLines = [
    ...plan.sachetList.map((row) => `• ${row.nama} ${INT_FMT.format(row.qty)} sachet`),
    ...plan.kiloanList.map((row) => `• ${row.nama} ${KG_FMT.format(row.kg)} kg`),
  ];
  const gilingLines = plan.gilingList.map((row) => `• ${row.nama}: ${KG_FMT.format(row.bubukKg)} kg bubuk (${KG_FMT.format(row.mentahKg)} kg mentah)`);
  const luarLines = plan.luarList.map((row) => `• ${row.nama}: ${KG_FMT.format(row.kg)} kg`);
  const kemasanLines = plan.kemasanList.map((row) => `• ${row.nama}: ${INT_FMT.format(row.jumlah)}`);
  const noteLines = plan.peringatan.map((text) => `• ${text}`);
  return [
    header,
    ...productLines,
    ...formatSection('Bahan giling:', gilingLines),
    ...formatSection('Bahan luar:', luarLines),
    ...formatSection('Kemasan:', kemasanLines),
    ...formatScheduleLines(plan.jadwal),
    ...formatSection('Catatan:', noteLines),
  ].join('\n');
}