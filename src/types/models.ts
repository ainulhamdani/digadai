export type AdminLevel = "Super Admin" | "Pegawai";

export interface PengaturanMap {
  [key: string]: string;
}

export interface Instansi {
  id: number;
  nama: string;
  alamat: string;
  logo: string;
  branch: string;
}

export interface SessionUser {
  id: number;
  username: string;
  nama: string;
  level: AdminLevel;
  branch: string;
}

export interface SessionPayload {
  user: SessionUser;
  instansi: Instansi | null;
  pengaturan: PengaturanMap;
  isMigrated: boolean;
  maintenance: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    perPage: number;
    page: number;
    lastPage: number;
  };
}

export interface ApiError {
  error: string;
  details?: string;
}

export interface DashboardSummary {
  welcome: string;
}

export interface Transaksi {
  id: number;
  no_nota: number;
  kode: string;
  tgl_transaksi: string;
  nama_pemilik: string;
  no_ktp: string;
  scan_ktp: string;
  alamat: string;
  kontak: string;
  nama_barang: string;
  tipe: string;
  warna: string;
  jatuh_tempo: string;
  jml_pinjaman: number;
  jml_tebusan: number;
  user: string;
  status: number;
  deleted_at: string | null;
  branch: string;
}

export interface TransaksiDetail {
  id: number;
  no_nota: number;
  tgl_transaksi: string;
  jenis: "baru" | "tambah" | "perpanjang" | "lunas";
  jml_pinjaman: number;
  jml_tebusan: number;
  jatuh_tempo: string;
  by_user: string;
  branch: string;
}

export interface TransaksiView extends Transaksi {
  user_nama: string | null;
  total_pinjaman: number;
}

export interface TransaksiPayload {
  no_nota?: string;
  pemilik: string;
  no_ktp: string;
  alamat: string;
  no_tlp: string;
  kode: string;
  nama_barang: string;
  tipe_barang: string;
  warna: string;
  tgl_tempo: string;
  jml_pinjaman: string;
}

export interface Barang {
  id: number;
  no_nota: string;
  nama: string;
  tanggal_masuk: string;
  keterangan_masuk: string;
  user_masuk: string;
  tanggal_keluar: string | null;
  keterangan_keluar: string | null;
  user_keluar: string | null;
  deleted_at: string | null;
  branch: string;
}

export interface BarangPayload {
  no_nota: string;
  nama: string;
  tanggal_masuk: string;
  keterangan_masuk: string;
  barang_keluar?: boolean;
  tanggal_keluar?: string;
  keterangan_keluar?: string;
}

export interface Lelang {
  id: number;
  no_nota: string;
  nama: string;
  tanggal_lelang: string;
  harga: number;
  keterangan: string;
  user: string;
  deleted_at: string | null;
  branch: string;
}

export interface LelangPayload {
  no_nota: string;
  nama: string;
  tanggal_keluar: string;
  harga_lelang: string;
  keterangan: string;
}

export interface Pemasukan {
  id: number;
  tanggal: string;
  no_nota: string;
  jumlah: number;
  pengeluaran: number;
  keterangan: string;
  deleted_at: string | null;
  branch: string;
}

export interface PemasukanPayload {
  tanggal: string;
  no_nota: string;
  jumlah: string;
  pengeluaran: string;
  keterangan: string;
}

export interface Cashflow {
  id: number;
  tanggal: string;
  tipe: string;
  kategori: string;
  no_nota: string;
  jumlah: number;
  keterangan: string;
  deleted_at: string | null;
  branch: string;
}

export interface CashflowPayload {
  tanggal: string;
  tipe: string;
  kategori: string;
  no_nota: string;
  jumlah: string;
  keterangan: string;
}

export interface LogEntry {
  id: number;
  tgl: string;
  user: string;
  log: string;
  branch: string;
  user_nama: string | null;
}

export interface AdminUser {
  id: number;
  username: string;
  level: AdminLevel;
  nama: string;
  alamat: string;
  kontak: string;
  last_login: string;
  deleted_at: string | null;
  branch: string;
}

export interface AdminUserPayload {
  username: string;
  password?: string;
  nama: string;
  kontak: string;
  alamat: string;
  level: AdminLevel;
}

export interface OpenHourState {
  use_open_hour: boolean;
  hari_buka: Record<string, boolean>;
  jam_buka: Record<string, string>;
}

export interface ReportRow {
  [key: string]: string | number | null;
}
