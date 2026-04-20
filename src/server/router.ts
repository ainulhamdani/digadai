import path from "node:path";
import { file } from "bun";
import { badRequest, forbidden, json, notFound, unauthorized } from "./http/response";
import { getQuery, parseBody } from "./http/request";
import { config } from "./config";
import {
  confirmAdminPassword,
  destroySession,
  getSessionFromRequest,
  isMaintenanceEnabled,
  isWorkingHour,
  login,
} from "./services/auth";
import {
  createBarang,
  deleteAdminUser,
  createLelangFromBarang,
  createTransaksi,
  deleteBarang,
  deleteCashflow,
  deleteLelang,
  deletePemasukan,
  deleteTransaksi,
  doneTransaksi,
  extendTransaksi,
  getAdminUser,
  getBarang,
  getCashflow,
  getDashboard,
  getInstansi,
  getLelang,
  getOpenHour,
  getPemasukan,
  getTransaksi,
  getTransaksiByNota,
  getTransaksiDetail,
  getTransaksiMeta,
  listAdminUsers,
  listBarang,
  listCashflow,
  listLelang,
  listLogs,
  listPemasukan,
  listTransaksi,
  saveAdminUser,
  saveCashflow,
  savePemasukan,
  tambahPinjaman,
  updateBarang,
  updateInstansi,
  updateLelang,
  updateOpenHour,
  updatePassword,
  updatePengaturan,
  updateTransaksi,
} from "./services/data";
import { renderReport, renderTransaksiPrint } from "./services/reports";

function segment(pathname: string) {
  return pathname.split("/").filter(Boolean);
}

export async function handleApi(request: Request) {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const requireParam = (value: string | undefined) => {
    if (!value) {
      throw new Error("Invalid route parameter");
    }
    return value;
  };

  try {

  if (await isMaintenanceEnabled()) {
    const allowPaths = ["/api/auth/login", "/api/auth/me", "/api/maintenance"];
    if (!allowPaths.includes(pathname)) {
      return json({ error: "Service under maintenance" }, { status: 503 });
    }
  }

  if (pathname === "/api/maintenance" && request.method === "GET") {
    return json({ disabled: await isMaintenanceEnabled() });
  }

  if (pathname === "/api/auth/login" && request.method === "POST") {
    try {
      const body = (await parseBody(request)) as Record<string, string>;
      const result = await login(String(body.username ?? ""), String(body.password ?? ""));
      return json(result.session, {
        headers: {
          "Set-Cookie": result.cookie,
        },
      });
    } catch (caught) {
      return unauthorized(caught instanceof Error ? caught.message : "Username atau password tidak valid");
    }
  }

  if (pathname === "/api/auth/logout" && request.method === "POST") {
    return new Response(null, {
      status: 204,
      headers: {
        "Set-Cookie": await destroySession(request),
      },
    });
  }

  const session = await getSessionFromRequest(request);
  if (!session) {
    return unauthorized();
  }

  if (session.user.level === "Pegawai" && !(await isWorkingHour(session.user.branch)) && pathname !== "/api/auth/logout") {
    return forbidden("Tidak dapat akses diluar jam kerja");
  }

  if (pathname === "/api/auth/me" && request.method === "GET") {
    return json(session);
  }

  if (pathname === "/api/auth/confirm-password" && request.method === "POST") {
    try {
      const body = (await parseBody(request)) as Record<string, string>;
      const token = await confirmAdminPassword(session, String(body.password ?? ""));
      return json({ token });
    } catch (caught) {
      return unauthorized(caught instanceof Error ? caught.message : "Invalid password");
    }
  }

  if (session.user.level === "Pegawai" && pathname.startsWith("/api/settings")) {
    return forbidden("Anda tidak memiliki akses");
  }

  if (pathname === "/api/dashboard" && request.method === "GET") {
    return json(await getDashboard(session));
  }

  if (pathname === "/api/transaksi/meta" && request.method === "GET") {
    return json(await getTransaksiMeta(session));
  }

  if (pathname === "/api/transaksi" && request.method === "GET") {
    return json(await listTransaksi(session, getQuery(request)));
  }

  if (pathname === "/api/transaksi" && request.method === "POST") {
    const body = (await parseBody(request)) as Record<string, FormDataEntryValue>;
    await createTransaksi(session, body);
    return json({ ok: true }, { status: 201 });
  }

  if (pathname === "/api/transaksi/search-by-nota" && request.method === "GET") {
    const noNota = getQuery(request).get("no_nota");
    if (!noNota) return badRequest("no_nota required");
    const transaksi = await getTransaksiByNota(session, noNota);
    return transaksi ? json(transaksi) : notFound("Data not found");
  }

  const transaksiMatch = pathname.match(/^\/api\/transaksi\/(\d+)$/);
  if (transaksiMatch && request.method === "GET") {
    const transaksi = await getTransaksi(session, requireParam(transaksiMatch[1]));
    return transaksi ? json(transaksi) : notFound("Transaksi tidak ditemukan");
  }
  if (transaksiMatch && request.method === "PUT") {
    await updateTransaksi(session, requireParam(transaksiMatch[1]), (await parseBody(request)) as Record<string, FormDataEntryValue>);
    return json({ ok: true });
  }
  if (transaksiMatch && request.method === "DELETE") {
    const token = getQuery(request).get("token");
    if (!token) return badRequest("token required");
    await deleteTransaksi(session, requireParam(transaksiMatch[1]), token);
    return json({ ok: true });
  }

  const transaksiDetailMatch = pathname.match(/^\/api\/transaksi\/(\d+)\/detail$/);
  if (transaksiDetailMatch && request.method === "GET") {
    const payload = await getTransaksiDetail(session, requireParam(transaksiDetailMatch[1]));
    return payload ? json(payload) : notFound("Transaksi tidak ditemukan");
  }

  const transaksiKtpMatch = pathname.match(/^\/api\/transaksi\/(\d+)\/ktp$/);
  if (transaksiKtpMatch && request.method === "GET") {
    const transaksi = await getTransaksi(session, requireParam(transaksiKtpMatch[1]));
    if (!transaksi?.scan_ktp) return notFound("Scan KTP tidak ditemukan");
    return new Response(file(path.join(config.legacyScanRoot, transaksi.scan_ktp)));
  }

  const transaksiDoneMatch = pathname.match(/^\/api\/transaksi\/(\d+)\/done$/);
  if (transaksiDoneMatch && request.method === "POST") {
    await doneTransaksi(session, requireParam(transaksiDoneMatch[1]));
    return json({ ok: true });
  }

  const transaksiExtendMatch = pathname.match(/^\/api\/transaksi\/(\d+)\/perpanjang$/);
  if (transaksiExtendMatch && request.method === "POST") {
    await extendTransaksi(session, requireParam(transaksiExtendMatch[1]));
    return json({ ok: true });
  }

  const transaksiTambahMatch = pathname.match(/^\/api\/transaksi\/(\d+)\/tambah$/);
  if (transaksiTambahMatch && request.method === "POST") {
    const body = (await parseBody(request)) as Record<string, string>;
    await tambahPinjaman(session, requireParam(transaksiTambahMatch[1]), Number(body.jumlah ?? "0"));
    return json({ ok: true });
  }

  if (pathname === "/api/barang" && request.method === "GET") {
    return json(await listBarang(session, getQuery(request)));
  }
  if (pathname === "/api/barang" && request.method === "POST") {
    await createBarang(session, (await parseBody(request)) as any);
    return json({ ok: true }, { status: 201 });
  }

  const barangMatch = pathname.match(/^\/api\/barang\/(\d+)$/);
  if (barangMatch && request.method === "GET") {
    const barang = await getBarang(session, requireParam(barangMatch[1]));
    return barang ? json(barang) : notFound("Barang tidak ditemukan");
  }
  if (barangMatch && request.method === "PUT") {
    await updateBarang(session, requireParam(barangMatch[1]), (await parseBody(request)) as any);
    return json({ ok: true });
  }
  if (barangMatch && request.method === "DELETE") {
    const token = getQuery(request).get("token");
    if (!token) return badRequest("token required");
    await deleteBarang(session, requireParam(barangMatch[1]), token);
    return json({ ok: true });
  }

  const barangLelangMatch = pathname.match(/^\/api\/barang\/(\d+)\/lelang$/);
  if (barangLelangMatch && request.method === "POST") {
    await createLelangFromBarang(session, requireParam(barangLelangMatch[1]), await parseBody(request));
    return json({ ok: true });
  }

  if (pathname === "/api/lelang" && request.method === "GET") {
    return json(await listLelang(session, getQuery(request)));
  }
  const lelangMatch = pathname.match(/^\/api\/lelang\/(\d+)$/);
  if (lelangMatch && request.method === "GET") {
    const lelang = await getLelang(session, requireParam(lelangMatch[1]));
    return lelang ? json(lelang) : notFound("Lelang tidak ditemukan");
  }
  if (lelangMatch && request.method === "PUT") {
    await updateLelang(session, requireParam(lelangMatch[1]), await parseBody(request));
    return json({ ok: true });
  }
  if (lelangMatch && request.method === "DELETE") {
    const token = getQuery(request).get("token");
    if (!token) return badRequest("token required");
    await deleteLelang(session, requireParam(lelangMatch[1]), token);
    return json({ ok: true });
  }

  if (pathname === "/api/pemasukan" && request.method === "GET") {
    return json(await listPemasukan(session, getQuery(request)));
  }
  if (pathname === "/api/pemasukan" && request.method === "POST") {
    await savePemasukan(session, (await parseBody(request)) as any);
    return json({ ok: true }, { status: 201 });
  }
  const pemasukanMatch = pathname.match(/^\/api\/pemasukan\/(\d+)$/);
  if (pemasukanMatch && request.method === "GET") {
    const pemasukan = await getPemasukan(session, requireParam(pemasukanMatch[1]));
    return pemasukan ? json(pemasukan) : notFound("Pemasukan tidak ditemukan");
  }
  if (pemasukanMatch && request.method === "PUT") {
    await savePemasukan(session, (await parseBody(request)) as any, requireParam(pemasukanMatch[1]));
    return json({ ok: true });
  }
  if (pemasukanMatch && request.method === "DELETE") {
    const token = getQuery(request).get("token");
    if (!token) return badRequest("token required");
    await deletePemasukan(session, requireParam(pemasukanMatch[1]), token);
    return json({ ok: true });
  }

  if (pathname === "/api/cashflow" && request.method === "GET") {
    return json(await listCashflow(session, getQuery(request)));
  }
  if (pathname === "/api/cashflow" && request.method === "POST") {
    await saveCashflow(session, (await parseBody(request)) as any);
    return json({ ok: true }, { status: 201 });
  }
  const cashflowMatch = pathname.match(/^\/api\/cashflow\/(\d+)$/);
  if (cashflowMatch && request.method === "GET") {
    const cashflow = await getCashflow(session, requireParam(cashflowMatch[1]));
    return cashflow ? json(cashflow) : notFound("Cashflow tidak ditemukan");
  }
  if (cashflowMatch && request.method === "PUT") {
    await saveCashflow(session, (await parseBody(request)) as any, requireParam(cashflowMatch[1]));
    return json({ ok: true });
  }
  if (cashflowMatch && request.method === "DELETE") {
    const token = getQuery(request).get("token");
    if (!token) return badRequest("token required");
    await deleteCashflow(session, requireParam(cashflowMatch[1]), token);
    return json({ ok: true });
  }

  if (pathname === "/api/settings/pengaturan" && request.method === "PUT") {
    await updatePengaturan(session, await parseBody(request));
    return json({ ok: true });
  }
  if (pathname === "/api/settings/open-hour" && request.method === "GET") {
    return json(await getOpenHour(session));
  }
  if (pathname === "/api/settings/open-hour" && request.method === "PUT") {
    await updateOpenHour(session, (await parseBody(request)) as any);
    return json({ ok: true });
  }
  if (pathname === "/api/settings/instansi" && request.method === "GET") {
    return json(await getInstansi(session));
  }
  if (pathname === "/api/settings/instansi" && request.method === "PUT") {
    await updateInstansi(session, (await parseBody(request)) as any);
    return json({ ok: true });
  }

  if (pathname === "/api/admin-users" && request.method === "GET") {
    return json(await listAdminUsers(session, getQuery(request)));
  }
  if (pathname === "/api/admin-users" && request.method === "POST") {
    await saveAdminUser(session, (await parseBody(request)) as any);
    return json({ ok: true }, { status: 201 });
  }
  const adminUserMatch = pathname.match(/^\/api\/admin-users\/(\d+)$/);
  if (adminUserMatch && request.method === "GET") {
    const user = await getAdminUser(session, requireParam(adminUserMatch[1]));
    return user ? json(user) : notFound("Admin tidak ditemukan");
  }
  if (adminUserMatch && request.method === "PUT") {
    await saveAdminUser(session, (await parseBody(request)) as any, requireParam(adminUserMatch[1]));
    return json({ ok: true });
  }
  if (adminUserMatch && request.method === "DELETE") {
    await deleteAdminUser(session, requireParam(adminUserMatch[1]));
    return json({ ok: true });
  }

  if (pathname === "/api/password" && request.method === "PUT") {
    try {
      await updatePassword(session, await parseBody(request));
      return json({ ok: true });
    } catch (caught) {
      return badRequest(caught instanceof Error ? caught.message : "Password tidak valid");
    }
  }

  if (pathname === "/api/logs" && request.method === "GET") {
    return json(await listLogs(session, getQuery(request)));
  }

  const reportMatch = pathname.match(/^\/api\/reports\/(transaksi|pemasukan|cashflow)$/);
  if (reportMatch && request.method === "GET") {
    const query = getQuery(request);
    const scope = (query.get("scope") === "monthly" ? "monthly" : "daily") as "daily" | "monthly";
    const date = query.get("date") ?? new Date().toISOString().slice(0, 10);
    const format = query.get("format") ?? "html";
    const kind = requireParam(reportMatch[1]) as "transaksi" | "pemasukan" | "cashflow";
    return renderReport(session, kind, scope, date, format);
  }

  const printMatch = pathname.match(/^\/api\/print\/transaksi\/(\d+)(?:\/(\d+))?$/);
  if (printMatch && request.method === "GET") {
    return renderTransaksiPrint(session, requireParam(printMatch[1]), printMatch[2]);
  }

    return notFound();
  } catch (caught) {
    return badRequest(caught instanceof Error ? caught.message : "Request gagal diproses");
  }
}
