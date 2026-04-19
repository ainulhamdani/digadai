import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../config";
import { execute, queryMany, queryOne } from "../db/pool";
import type {
  AdminUserPayload,
  Barang,
  BarangPayload,
  CashflowPayload,
  OpenHourState,
  PemasukanPayload,
  SessionPayload,
  TransaksiPayload,
} from "../../types/models";
import { loadPengaturan, validateActionToken } from "./auth";
import { sendTelegramMessage } from "./telegram";

function paginate(total: number, page: number, perPage = 10) {
  return {
    total,
    perPage,
    page,
    lastPage: Math.max(1, Math.ceil(total / perPage)),
  };
}

function dueDateFromSetting(value: string | undefined) {
  return datePlusSetting(new Date(), value);
}

function datePlusSetting(baseDate: Date | string, value: string | undefined) {
  const [amountRaw, unitRaw] = (value ?? "7 DAY").split(" ");
  const amount = Number(amountRaw || "7");
  const unit = unitRaw || "DAY";
  const date = new Date(baseDate);
  if (unit === "DAY") date.setDate(date.getDate() + amount);
  if (unit === "WEEK") date.setDate(date.getDate() + amount * 7);
  if (unit === "MONTH") date.setMonth(date.getMonth() + amount);
  if (unit === "YEAR") date.setFullYear(date.getFullYear() + amount);
  return date.toISOString().slice(0, 10);
}

function computeTebusan(jumlahPinjaman: number) {
  const biaya = jumlahPinjaman < 800000 ? jumlahPinjaman * 0.1 : jumlahPinjaman * 0.1 + 5000;
  return jumlahPinjaman + biaya;
}

async function storeUpload(file: FormDataEntryValue | undefined, destinationPath: string) {
  if (!(file instanceof File) || file.size === 0) return null;
  await fs.mkdir(path.dirname(destinationPath), { recursive: true });
  await fs.writeFile(destinationPath, Buffer.from(await file.arrayBuffer()));
  return path.basename(destinationPath);
}

export async function getDashboard(session: SessionPayload) {
  return { welcome: `Selamat datang ${session.user.nama}` };
}

export async function getTransaksiMeta(session: SessionPayload) {
  const current = await queryOne<{ nomor: number | null }>("SELECT MAX(no_nota) AS nomor FROM t_transaksi WHERE branch = ? AND deleted_at IS NULL", [session.user.branch]);
  const settings = await loadPengaturan(session.user.branch);
  return {
    nextNota: (current?.nomor ?? 0) + 1,
    defaultDueDate: dueDateFromSetting(settings.peminjaman),
  };
}

export async function listTransaksi(session: SessionPayload, searchParams: URLSearchParams) {
  const page = Number(searchParams.get("page") ?? "1");
  const q = searchParams.get("q");
  const tgl = searchParams.get("tgl");
  const perPage = 10;
  const offset = (page - 1) * perPage;

  const filters = ["t.deleted_at IS NULL", "t.branch = ?"];
  const params: unknown[] = [session.user.branch];
  if (tgl) {
    filters.push("t.jatuh_tempo = ?");
    filters.push("t.status != 1");
    params.push(tgl);
  } else if (q) {
    filters.push("(CAST(t.no_nota AS CHAR) LIKE ? OR t.nama_pemilik LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }

  const whereClause = filters.join(" AND ");
  const totalRow = await queryOne<{ total: number }>(`SELECT COUNT(*) AS total FROM t_transaksi t WHERE ${whereClause}`, params);
  const rows = await queryMany<any>(
    `SELECT t.*, a.nama AS user_nama,
        (
          SELECT COALESCE(SUM(d.jml_pinjaman), 0)
          FROM t_transaksi_detail d
          WHERE d.no_nota = t.no_nota
            AND d.branch = t.branch
            AND d.jenis NOT IN ('perpanjang', 'lunas')
        ) AS total_pinjaman
      FROM t_transaksi t
      LEFT JOIN t_admin a ON a.username = t.user AND a.branch = t.branch
      WHERE ${whereClause}
      ORDER BY t.tgl_transaksi DESC, t.id DESC
      LIMIT ? OFFSET ?`,
    [...params, perPage, offset],
  );

  return { data: rows, pagination: paginate(totalRow?.total ?? 0, page, perPage) };
}

export async function getTransaksi(session: SessionPayload, id: string) {
  return queryOne<any>("SELECT * FROM t_transaksi WHERE id = ? AND branch = ? LIMIT 1", [id, session.user.branch]);
}

export async function getTransaksiByNota(session: SessionPayload, noNota: string) {
  return queryOne<any>("SELECT * FROM t_transaksi WHERE no_nota = ? AND branch = ? LIMIT 1", [noNota, session.user.branch]);
}

export async function getTransaksiDetail(session: SessionPayload, id: string) {
  const transaksi = await getTransaksi(session, id);
  if (!transaksi) return null;
  const details = await queryMany<any>(
    "SELECT * FROM t_transaksi_detail WHERE no_nota = ? AND branch = ? ORDER BY id ASC",
    [transaksi.no_nota, session.user.branch],
  );
  const total = await queryOne<{ jml: number }>(
    "SELECT COALESCE(SUM(jml_pinjaman), 0) AS jml FROM t_transaksi_detail WHERE no_nota = ? AND branch = ? AND jenis NOT IN ('perpanjang', 'lunas')",
    [transaksi.no_nota, session.user.branch],
  );
  return { transaksi, details, totalPinjaman: total?.jml ?? 0 };
}

export async function createTransaksi(session: SessionPayload, payload: Record<string, FormDataEntryValue>) {
  const current = await getTransaksiMeta(session);
  const jmlPinjaman = Number(payload.jml_pinjaman ?? 0);
  const jmlTebusan = computeTebusan(jmlPinjaman);
  const kode = String(payload.kode ?? crypto.randomUUID().slice(0, 8));
  const scanFile = await storeUpload(payload.scan_ktp, path.join(config.legacyScanRoot, `${kode}.jpg`));

  await execute(
    "INSERT INTO t_transaksi (no_nota, kode, tgl_transaksi, nama_pemilik, no_ktp, scan_ktp, alamat, kontak, nama_barang, tipe, warna, jatuh_tempo, jml_pinjaman, jml_tebusan, user, status, deleted_at, branch) VALUES (?, ?, CURDATE(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?)",
    [
      current.nextNota,
      kode,
      String(payload.pemilik ?? ""),
      String(payload.no_ktp ?? ""),
      scanFile ?? "",
      String(payload.alamat ?? ""),
      String(payload.no_tlp ?? ""),
      String(payload.nama_barang ?? ""),
      String(payload.tipe_barang ?? ""),
      String(payload.warna ?? ""),
      String(payload.tgl_tempo ?? current.defaultDueDate),
      jmlPinjaman,
      jmlTebusan,
      session.user.username,
      session.user.branch,
    ],
  );
  await execute(
    "INSERT INTO t_transaksi_detail (no_nota, tgl_transaksi, jenis, jml_pinjaman, jml_tebusan, jatuh_tempo, by_user, branch) VALUES (?, CURDATE(), 'baru', ?, ?, ?, ?, ?)",
    [current.nextNota, jmlPinjaman, jmlTebusan, String(payload.tgl_tempo ?? current.defaultDueDate), session.user.username, session.user.branch],
  );
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [
    session.user.username,
    `membuat transaksi baru ${current.nextNota}`,
    session.user.branch,
  ]);
  await sendTelegramMessage(`Transaksi dengan no nota ${current.nextNota} telah dibuat oleh ${session.user.username}.`);
}

export async function updateTransaksi(session: SessionPayload, id: string, payload: Record<string, FormDataEntryValue>) {
  if (!(await validateActionToken(session.user.branch, String(payload.token ?? "")))) {
    throw new Error("Token konfirmasi tidak valid");
  }
  const current = await getTransaksi(session, id);
  if (!current) throw new Error("Transaksi tidak ditemukan");
  const jmlPinjaman = Number(payload.jml_pinjaman ?? 0);
  const jmlTebusan = computeTebusan(jmlPinjaman);
  const kode = String(payload.kode ?? current.kode);
  const scanFile = await storeUpload(payload.scan_ktp, path.join(config.legacyScanRoot, `${kode}.jpg`));

  await execute(
    "UPDATE t_transaksi SET no_nota = ?, kode = ?, nama_pemilik = ?, no_ktp = ?, scan_ktp = ?, alamat = ?, kontak = ?, nama_barang = ?, tipe = ?, warna = ?, jatuh_tempo = ?, jml_pinjaman = ?, jml_tebusan = ? WHERE id = ? AND branch = ?",
    [
      Number(payload.no_nota ?? current.no_nota),
      kode,
      String(payload.pemilik ?? current.nama_pemilik),
      String(payload.no_ktp ?? current.no_ktp),
      scanFile ?? current.scan_ktp,
      String(payload.alamat ?? current.alamat),
      String(payload.no_tlp ?? current.kontak),
      String(payload.nama_barang ?? current.nama_barang),
      String(payload.tipe_barang ?? current.tipe),
      String(payload.warna ?? current.warna),
      String(payload.tgl_tempo ?? current.jatuh_tempo),
      jmlPinjaman,
      jmlTebusan,
      id,
      session.user.branch,
    ],
  );
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [
    session.user.username,
    `mengedit transaksi ${payload.no_nota ?? current.no_nota}`,
    session.user.branch,
  ]);
  await sendTelegramMessage(`Transaksi dengan no nota ${payload.no_nota ?? current.no_nota} telah diedit oleh ${session.user.username}.`);
}

export async function deleteTransaksi(session: SessionPayload, id: string, token: string) {
  const valid = await validateActionToken(session.user.branch, token);
  if (!valid) throw new Error("Token konfirmasi tidak valid");
  const transaksi = await getTransaksi(session, id);
  if (!transaksi) throw new Error("Transaksi tidak ditemukan");
  await execute("UPDATE t_transaksi SET deleted_at = NOW() WHERE id = ? AND branch = ?", [id, session.user.branch]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [
    session.user.username,
    `menghapus transaksi ${transaksi.no_nota}`,
    session.user.branch,
  ]);
  await sendTelegramMessage(`Transaksi dengan no nota ${transaksi.no_nota} telah dihapus oleh ${session.user.username}.`);
}

export async function doneTransaksi(session: SessionPayload, id: string) {
  const transaksi = await getTransaksi(session, id);
  if (!transaksi) throw new Error("Transaksi tidak ditemukan");
  await execute("INSERT INTO t_transaksi_detail (no_nota, tgl_transaksi, jenis, jml_pinjaman, jml_tebusan, jatuh_tempo, by_user, branch) VALUES (?, CURDATE(), 'lunas', ?, ?, ?, ?, ?)", [
    transaksi.no_nota,
    transaksi.jml_pinjaman,
    transaksi.jml_tebusan,
    transaksi.jatuh_tempo,
    session.user.username,
    session.user.branch,
  ]);
  await execute("UPDATE t_transaksi SET status = 1 WHERE id = ? AND branch = ?", [id, session.user.branch]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `melunaskan transaksi ${transaksi.no_nota}`, session.user.branch]);
  await sendTelegramMessage(`Transaksi dengan no nota ${transaksi.no_nota} telah dilunaskan oleh ${session.user.username}.`);
}

export async function extendTransaksi(session: SessionPayload, id: string) {
  const transaksi = await getTransaksi(session, id);
  if (!transaksi) throw new Error("Transaksi tidak ditemukan");
  const settings = await loadPengaturan(session.user.branch);
  const nextDate = datePlusSetting(transaksi.jatuh_tempo, settings.perpanjangan);
  await execute("UPDATE t_transaksi SET status = 2, jatuh_tempo = ? WHERE id = ? AND branch = ?", [nextDate, id, session.user.branch]);
  await execute("INSERT INTO t_transaksi_detail (no_nota, tgl_transaksi, jenis, jml_pinjaman, jml_tebusan, jatuh_tempo, by_user, branch) VALUES (?, CURDATE(), 'perpanjang', ?, ?, ?, ?, ?)", [
    transaksi.no_nota,
    transaksi.jml_pinjaman,
    transaksi.jml_tebusan,
    nextDate,
    session.user.username,
    session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `perpanjang transaksi ${transaksi.no_nota}`, session.user.branch]);
  await sendTelegramMessage(`Transaksi dengan no nota ${transaksi.no_nota} telah diperpanjang oleh ${session.user.username}.`);
}

export async function tambahPinjaman(session: SessionPayload, id: string, jumlah: number) {
  const transaksi = await getTransaksi(session, id);
  if (!transaksi) throw new Error("Transaksi tidak ditemukan");
  const settings = await loadPengaturan(session.user.branch);
  const nextDate = datePlusSetting(transaksi.jatuh_tempo, settings.peminjaman);
  const tambahanTebusan = computeTebusan(jumlah);
  const totalPinjaman = transaksi.jml_pinjaman + jumlah;
  const totalTebusan = computeTebusan(totalPinjaman);
  await execute("UPDATE t_transaksi SET jml_pinjaman = ?, jml_tebusan = ?, status = 5, jatuh_tempo = ? WHERE id = ? AND branch = ?", [
    totalPinjaman,
    totalTebusan,
    nextDate,
    id,
    session.user.branch,
  ]);
  await execute("INSERT INTO t_transaksi_detail (no_nota, tgl_transaksi, jenis, jml_pinjaman, jml_tebusan, jatuh_tempo, by_user, branch) VALUES (?, CURDATE(), 'tambah', ?, ?, ?, ?, ?)", [
    transaksi.no_nota,
    jumlah,
    tambahanTebusan,
    nextDate,
    session.user.username,
    session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `menambah pinjaman transaksi ${transaksi.no_nota}`, session.user.branch]);
  await sendTelegramMessage(`Transaksi dengan no nota ${transaksi.no_nota} telah ditambah pinjam oleh ${session.user.username}.`);
}

export async function listBarang(session: SessionPayload, searchParams: URLSearchParams) {
  const page = Number(searchParams.get("page") ?? "1");
  const q = searchParams.get("q");
  const perPage = 10;
  const offset = (page - 1) * perPage;
  const filters = ["deleted_at IS NULL", "branch = ?"];
  const params: unknown[] = [session.user.branch];
  if (q) {
    filters.push("(nama LIKE ? OR no_nota LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }
  const whereClause = filters.join(" AND ");
  const totalRow = await queryOne<{ total: number }>(`SELECT COUNT(*) AS total FROM t_barang WHERE ${whereClause}`, params);
  const rows = await queryMany<Barang>(`SELECT * FROM t_barang WHERE ${whereClause} ORDER BY tanggal_masuk DESC, id DESC LIMIT ? OFFSET ?`, [...params, perPage, offset]);
  return { data: rows, pagination: paginate(totalRow?.total ?? 0, page, perPage) };
}

export async function getBarang(session: SessionPayload, id: string) {
  return queryOne<any>("SELECT * FROM t_barang WHERE id = ? AND branch = ? LIMIT 1", [id, session.user.branch]);
}

export async function createBarang(session: SessionPayload, payload: BarangPayload) {
  await execute("INSERT INTO t_barang (no_nota, nama, tanggal_masuk, keterangan_masuk, user_masuk, branch) VALUES (?, ?, ?, ?, ?, ?)", [
    payload.no_nota,
    payload.nama,
    payload.tanggal_masuk,
    payload.keterangan_masuk ?? "",
    session.user.username,
    session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `membuat barang baru ${payload.nama}`, session.user.branch]);
  await sendTelegramMessage(`Barang dengan nama ${payload.nama} telah dibuat oleh ${session.user.username}.`);
}

export async function updateBarang(session: SessionPayload, id: string, payload: BarangPayload) {
  const protectedPayload = payload as BarangPayload & { action_mode?: string; token?: string };
  if (protectedPayload.action_mode === "edit" && !(await validateActionToken(session.user.branch, String(protectedPayload.token ?? "")))) {
    throw new Error("Token konfirmasi tidak valid");
  }
  await execute("UPDATE t_barang SET no_nota = ?, nama = ?, tanggal_masuk = ?, keterangan_masuk = ?, tanggal_keluar = ?, keterangan_keluar = ?, user_keluar = ? WHERE id = ? AND branch = ?", [
    payload.no_nota,
    payload.nama,
    payload.tanggal_masuk,
    payload.keterangan_masuk ?? "",
    payload.barang_keluar ? payload.tanggal_keluar ?? null : null,
    payload.barang_keluar ? payload.keterangan_keluar ?? "" : null,
    payload.barang_keluar ? session.user.username : null,
    id,
    session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `mengedit barang ${payload.nama}`, session.user.branch]);
  await sendTelegramMessage(`Barang dengan nama ${payload.nama} telah diedit oleh ${session.user.username}.`);
}

export async function deleteBarang(session: SessionPayload, id: string, token: string) {
  if (!(await validateActionToken(session.user.branch, token))) throw new Error("Token konfirmasi tidak valid");
  const current = await getBarang(session, id);
  await execute("UPDATE t_barang SET deleted_at = NOW() WHERE id = ? AND branch = ?", [id, session.user.branch]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `menghapus barang ${current?.nama ?? id}`, session.user.branch]);
  await sendTelegramMessage(`Barang dengan nama ${current?.nama ?? id} telah dihapus oleh ${session.user.username}.`);
}

export async function createLelangFromBarang(session: SessionPayload, id: string, payload: any) {
  const barang = await getBarang(session, id);
  if (!barang) throw new Error("Barang tidak ditemukan");
  await execute("INSERT INTO t_lelang (no_nota, nama, tanggal_lelang, harga, keterangan, user, branch) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    barang.no_nota,
    barang.nama,
    payload.tanggal_keluar,
    Number(payload.harga_lelang),
    payload.keterangan ?? "",
    session.user.username,
    session.user.branch,
  ]);
  await execute("UPDATE t_barang SET tanggal_keluar = ?, keterangan_keluar = ?, user_keluar = ? WHERE id = ? AND branch = ?", [
    payload.tanggal_keluar,
    `Lelang\n ${payload.keterangan ?? ""}`,
    session.user.username,
    id,
    session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `melelang barang ${barang.nama}`, session.user.branch]);
  await sendTelegramMessage(`Barang dengan nama ${barang.nama} telah dilelang oleh ${session.user.username}.`);
}

export async function listLelang(session: SessionPayload, searchParams: URLSearchParams) {
  const page = Number(searchParams.get("page") ?? "1");
  const q = searchParams.get("q");
  const perPage = 10;
  const offset = (page - 1) * perPage;
  const filters = ["deleted_at IS NULL", "branch = ?"];
  const params: unknown[] = [session.user.branch];
  if (q) {
    filters.push("(nama LIKE ? OR no_nota LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }
  const whereClause = filters.join(" AND ");
  const totalRow = await queryOne<{ total: number }>(`SELECT COUNT(*) AS total FROM t_lelang WHERE ${whereClause}`, params);
  const rows = await queryMany<any>(`SELECT * FROM t_lelang WHERE ${whereClause} ORDER BY tanggal_lelang DESC, id DESC LIMIT ? OFFSET ?`, [...params, perPage, offset]);
  return { data: rows, pagination: paginate(totalRow?.total ?? 0, page, perPage) };
}

export async function getLelang(session: SessionPayload, id: string) {
  return queryOne<any>("SELECT * FROM t_lelang WHERE id = ? AND branch = ? LIMIT 1", [id, session.user.branch]);
}

export async function updateLelang(session: SessionPayload, id: string, payload: any) {
  if (!(await validateActionToken(session.user.branch, String(payload.token ?? "")))) {
    throw new Error("Token konfirmasi tidak valid");
  }
  await execute("UPDATE t_lelang SET no_nota = ?, nama = ?, tanggal_lelang = ?, harga = ?, keterangan = ? WHERE id = ? AND branch = ?", [
    payload.no_nota,
    payload.nama,
    payload.tanggal_keluar,
    Number(payload.harga_lelang),
    payload.keterangan ?? "",
    id,
    session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `mengedit barang lelang ${payload.nama}`, session.user.branch]);
  await sendTelegramMessage(`Barang lelang dengan nama ${payload.nama} telah diedit oleh ${session.user.username}.`);
}

export async function deleteLelang(session: SessionPayload, id: string, token: string) {
  if (!(await validateActionToken(session.user.branch, token))) throw new Error("Token konfirmasi tidak valid");
  const current = await getLelang(session, id);
  await execute("UPDATE t_lelang SET deleted_at = NOW() WHERE id = ? AND branch = ?", [id, session.user.branch]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `menghapus barang lelang ${current?.nama ?? id}`, session.user.branch]);
  await sendTelegramMessage(`Barang lelang dengan nama ${current?.nama ?? id} telah dihapus oleh ${session.user.username}.`);
}

async function listSimpleTable(table: string, session: SessionPayload, searchParams: URLSearchParams, field = "no_nota") {
  const page = Number(searchParams.get("page") ?? "1");
  const perPage = 10;
  const offset = (page - 1) * perPage;
  const q = searchParams.get("q");
  const filters = ["deleted_at IS NULL", "branch = ?"];
  const params: unknown[] = [session.user.branch];
  if (q) {
    filters.push(`${field} LIKE ?`);
    params.push(`%${q}%`);
  }
  const whereClause = filters.join(" AND ");
  const totalRow = await queryOne<{ total: number }>(`SELECT COUNT(*) AS total FROM ${table} WHERE ${whereClause}`, params);
  const rows = await queryMany<any>(`SELECT * FROM ${table} WHERE ${whereClause} ORDER BY id DESC LIMIT ? OFFSET ?`, [...params, perPage, offset]);
  return { data: rows, pagination: paginate(totalRow?.total ?? 0, page, perPage) };
}

export async function listPemasukan(session: SessionPayload, searchParams: URLSearchParams) {
  return listSimpleTable("t_pemasukan", session, searchParams);
}

export async function getPemasukan(session: SessionPayload, id: string) {
  return queryOne<any>("SELECT * FROM t_pemasukan WHERE id = ? AND branch = ? LIMIT 1", [id, session.user.branch]);
}

export async function savePemasukan(session: SessionPayload, payload: PemasukanPayload, id?: string) {
  if (id) {
    await execute("UPDATE t_pemasukan SET tanggal = ?, no_nota = ?, jumlah = ?, pengeluaran = ?, keterangan = ? WHERE id = ? AND branch = ?", [
      payload.tanggal,
      payload.no_nota,
      Number(payload.jumlah),
      Number(payload.pengeluaran || "0"),
      payload.keterangan ?? "",
      id,
      session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `mengedit pemasukan ${id}`, session.user.branch]);
    await sendTelegramMessage(`Pemasukan dengan no nota ${payload.no_nota} telah diedit oleh ${session.user.username}.`);
    return;
  }

  await execute("INSERT INTO t_pemasukan (tanggal, no_nota, jumlah, pengeluaran, keterangan, deleted_at, branch) VALUES (?, ?, ?, ?, ?, NULL, ?)", [
    payload.tanggal,
    payload.no_nota,
    Number(payload.jumlah),
    Number(payload.pengeluaran || "0"),
    payload.keterangan ?? "",
    session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, "menambah pemasukan baru", session.user.branch]);
  await sendTelegramMessage(`Pemasukan dengan no nota ${payload.no_nota} telah dibuat oleh ${session.user.username}.`);
}

export async function deletePemasukan(session: SessionPayload, id: string, token: string) {
  if (!(await validateActionToken(session.user.branch, token))) throw new Error("Token konfirmasi tidak valid");
  const current = await getPemasukan(session, id);
  await execute("UPDATE t_pemasukan SET deleted_at = NOW() WHERE id = ? AND branch = ?", [id, session.user.branch]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `menghapus pemasukan ${current?.keterangan ?? id}`, session.user.branch]);
  await sendTelegramMessage(`Pemasukan dengan no nota ${current?.no_nota ?? id} telah dihapus oleh ${session.user.username}.`);
}

export async function listCashflow(session: SessionPayload, searchParams: URLSearchParams) {
  return listSimpleTable("t_cashflow", session, searchParams);
}

export async function getCashflow(session: SessionPayload, id: string) {
  return queryOne<any>("SELECT * FROM t_cashflow WHERE id = ? AND branch = ? LIMIT 1", [id, session.user.branch]);
}

export async function saveCashflow(session: SessionPayload, payload: CashflowPayload, id?: string) {
  if (id) {
    await execute("UPDATE t_cashflow SET tanggal = ?, tipe = ?, kategori = ?, no_nota = ?, jumlah = ?, keterangan = ? WHERE id = ? AND branch = ?", [
      payload.tanggal,
      payload.tipe,
      payload.kategori,
      payload.no_nota ?? "",
      Number(payload.jumlah),
      payload.keterangan ?? "",
      id,
      session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `mengedit cashflow ${id}`, session.user.branch]);
    await sendTelegramMessage(`${payload.tipe} dengan jumlah ${payload.jumlah} telah diedit oleh ${session.user.username}.`);
    return;
  }

  await execute("INSERT INTO t_cashflow (tanggal, tipe, kategori, no_nota, jumlah, keterangan, deleted_at, branch) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)", [
    payload.tanggal,
    payload.tipe,
    payload.kategori,
    payload.no_nota ?? "",
    Number(payload.jumlah),
    payload.keterangan ?? "",
    session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `menambah ${payload.tipe} baru`, session.user.branch]);
  await sendTelegramMessage(`${payload.tipe} dengan jumlah ${payload.jumlah} telah dibuat oleh ${session.user.username}.`);
}

export async function deleteCashflow(session: SessionPayload, id: string, token: string) {
  if (!(await validateActionToken(session.user.branch, token))) throw new Error("Token konfirmasi tidak valid");
  await execute("UPDATE t_cashflow SET deleted_at = NOW() WHERE id = ? AND branch = ?", [id, session.user.branch]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `menghapus cashflow ${id}`, session.user.branch]);
  await sendTelegramMessage(`Cashflow dengan id ${id} telah dihapus oleh ${session.user.username}.`);
}

export async function updatePengaturan(session: SessionPayload, payload: any) {
  await execute("UPDATE t_pengaturan SET value = ? WHERE name = 'peminjaman' AND branch = ?", [`${payload.peminjaman_angka} ${payload.peminjaman_waktu}`, session.user.branch]);
  await execute("UPDATE t_pengaturan SET value = ? WHERE name = 'perpanjangan' AND branch = ?", [`${payload.perpanjang_angka} ${payload.perpanjang_waktu}`, session.user.branch]);
  await execute("UPDATE t_pengaturan SET value = ? WHERE name = 'jatuh_tempo' AND branch = ?", [`${payload.jatuh_tempo_angka} ${payload.jatuh_tempo_waktu}`, session.user.branch]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, 'mengubah pengaturan', ?)", [session.user.username, session.user.branch]);
  await sendTelegramMessage(`Pengaturan telah diubah oleh ${session.user.username}.`);
}

export async function getOpenHour(session: SessionPayload): Promise<OpenHourState> {
  const pengaturan = await loadPengaturan(session.user.branch);
  return {
    use_open_hour: (pengaturan.use_open_hour ?? "0") === "1",
    hari_buka: JSON.parse(pengaturan.hari_buka ?? "{}"),
    jam_buka: JSON.parse(pengaturan.jam_buka ?? "{}"),
  };
}

export async function updateOpenHour(session: SessionPayload, payload: OpenHourState) {
  await execute("UPDATE t_pengaturan SET value = ? WHERE name = 'use_open_hour' AND branch = ?", [payload.use_open_hour ? "1" : "0", session.user.branch]);
  await execute("UPDATE t_pengaturan SET value = ? WHERE name = 'hari_buka' AND branch = ?", [JSON.stringify(payload.hari_buka), session.user.branch]);
  await execute("UPDATE t_pengaturan SET value = ? WHERE name = 'jam_buka' AND branch = ?", [JSON.stringify(payload.jam_buka), session.user.branch]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, 'mengubah jam buka', ?)", [session.user.username, session.user.branch]);
}

export async function getInstansi(session: SessionPayload) {
  return queryOne<any>("SELECT * FROM t_instansi WHERE branch = ? LIMIT 1", [session.user.branch]);
}

export async function updateInstansi(session: SessionPayload, payload: Record<string, FormDataEntryValue>) {
  const current = await getInstansi(session);
  if (!current) throw new Error("Instansi tidak ditemukan");
  const logo = await storeUpload(payload.logo, path.join(config.legacyUploadsRoot, String((payload.logo as File)?.name ?? current.logo)));
  await execute("UPDATE t_instansi SET nama = ?, alamat = ?, logo = ? WHERE id = ? AND branch = ?", [
    String(payload.nama ?? current.nama),
    String(payload.alamat ?? current.alamat),
    logo ?? current.logo,
    current.id,
    session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, 'mengubah data instansi', ?)", [session.user.username, session.user.branch]);
  await sendTelegramMessage(`Data instansi telah diubah oleh ${session.user.username}.`);
}

export async function listAdminUsers(session: SessionPayload, searchParams: URLSearchParams) {
  const page = Number(searchParams.get("page") ?? "1");
  const perPage = 10;
  const offset = (page - 1) * perPage;
  const totalRow = await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM t_admin WHERE deleted_at IS NULL AND branch = ? AND level != 'Super Admin'", [session.user.branch]);
  const rows = await queryMany<any>(
    "SELECT * FROM t_admin WHERE deleted_at IS NULL AND branch = ? AND level != 'Super Admin' ORDER BY id DESC LIMIT ? OFFSET ?",
    [session.user.branch, perPage, offset],
  );
  return { data: rows, pagination: paginate(totalRow?.total ?? 0, page, perPage) };
}

export async function getAdminUser(session: SessionPayload, id: string) {
  return queryOne<any>("SELECT * FROM t_admin WHERE id = ? AND branch = ? LIMIT 1", [id, session.user.branch]);
}

export async function saveAdminUser(session: SessionPayload, payload: AdminUserPayload, id?: string) {
  const password = payload.password?.trim() ? crypto.createHash("md5").update(payload.password).digest("hex") : null;
  if (id) {
    if (password) {
      await execute("UPDATE t_admin SET username = ?, password = ?, level = ?, nama = ?, alamat = ?, kontak = ? WHERE id = ? AND branch = ?", [
        payload.username,
        password,
        payload.level,
        payload.nama,
        payload.alamat,
        payload.kontak,
        id,
        session.user.branch,
      ]);
    } else {
      await execute("UPDATE t_admin SET username = ?, level = ?, nama = ?, alamat = ?, kontak = ? WHERE id = ? AND branch = ?", [
        payload.username,
        payload.level,
        payload.nama,
        payload.alamat,
        payload.kontak,
        id,
        session.user.branch,
      ]);
    }
    await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `mengedit admin ${id}`, session.user.branch]);
    await sendTelegramMessage(`Admin dengan username ${payload.username} telah diedit oleh ${session.user.username}.`);
    return;
  }

  await execute("INSERT INTO t_admin (username, password, level, nama, alamat, kontak, branch) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    payload.username,
    password ?? crypto.createHash("md5").update("123456").digest("hex"),
    payload.level,
    payload.nama,
    payload.alamat,
    payload.kontak,
    session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, 'menambah admin baru', ?)", [session.user.username, session.user.branch]);
  await sendTelegramMessage(`Admin dengan username ${payload.username} telah dibuat oleh ${session.user.username}.`);
}

export async function deleteAdminUser(session: SessionPayload, id: string) {
  const current = await getAdminUser(session, id);
  if (!current) throw new Error("Admin tidak ditemukan");
  await execute("UPDATE t_admin SET deleted_at = NOW() WHERE id = ? AND branch = ?", [id, session.user.branch]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, ?, ?)", [session.user.username, `menghapus admin ${id}`, session.user.branch]);
  await sendTelegramMessage(`Admin dengan id ${id} telah dihapus oleh ${session.user.username}.`);
}

export async function listLogs(session: SessionPayload, searchParams: URLSearchParams) {
  const page = Number(searchParams.get("page") ?? "1");
  const perPage = 10;
  const offset = (page - 1) * perPage;
  const totalRow = await queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM logs WHERE branch = ?", [session.user.branch]);
  const rows = await queryMany<any>(
    "SELECT l.*, a.nama AS user_nama FROM logs l LEFT JOIN t_admin a ON a.username = l.user AND a.branch = l.branch WHERE l.branch = ? ORDER BY l.id DESC LIMIT ? OFFSET ?",
    [session.user.branch, perPage, offset],
  );
  return { data: rows, pagination: paginate(totalRow?.total ?? 0, page, perPage) };
}

export async function updatePassword(session: SessionPayload, payload: any) {
  const current = await queryOne<{ password: string }>("SELECT password FROM t_admin WHERE id = ? AND branch = ? LIMIT 1", [session.user.id, session.user.branch]);
  if (!current) throw new Error("Admin tidak ditemukan");
  if (current.password !== crypto.createHash("md5").update(String(payload.p1 ?? "")).digest("hex")) {
    throw new Error("Password lama tidak sama");
  }
  if (String(payload.p2 ?? "") !== String(payload.p3 ?? "")) {
    throw new Error("Password baru tidak cocok");
  }
  await execute("UPDATE t_admin SET password = ? WHERE id = ? AND branch = ?", [
    crypto.createHash("md5").update(String(payload.p3 ?? "")).digest("hex"),
    session.user.id,
    session.user.branch,
  ]);
  await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, 'mengubah password', ?)", [session.user.username, session.user.branch]);
}
