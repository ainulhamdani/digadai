const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export function formatTanggal(value?: string | null) {
  if (!value) return "-";
  const date = value.slice(0, 10);
  const [year, month, day] = date.split("-");
  if (!year || !month || !day) return value;
  return `${day} ${MONTHS[Number(month) - 1] ?? month} ${year}`;
}

export function formatMonth(value?: string | null) {
  if (!value) return "-";
  const [year, month] = value.split("-");
  return `${MONTHS[Number(month) - 1] ?? month} ${year}`;
}

export function formatCurrency(value?: number | string | null) {
  if (value === undefined || value === null || value === "") return "-";
  return new Intl.NumberFormat("id-ID").format(Number(value));
}

export function transaksiStatusLabel(status: number) {
  if (status === 1) return "Lunas";
  if (status === 2) return "Perpanjangan, Belum Lunas";
  if (status === 3) return "Lewat Jatuh Tempo";
  if (status === 4) return "Jatuh Tempo, Belum Lunas";
  if (status === 5) return "Tambah Pinjaman, Belum Lunas";
  return "Belum Lunas";
}

export function transaksiStatusClass(status: number) {
  if (status === 1) return "status-lunas";
  if (status === 2 || status === 5) return "status-extended";
  if (status === 3) return "status-overdue";
  if (status === 4) return "status-due";
  return "status-open";
}

export function buildReportLabel(scope: "daily" | "monthly", date: string) {
  return scope === "daily" ? formatTanggal(date) : formatMonth(date);
}
