import PDFDocument from "pdfkit";
import { queryMany, queryOne } from "../db/pool";
import type { SessionPayload } from "../../types/models";

function createHtml(title: string, heading: string, rows: Record<string, unknown>[]) {
  const headers = Object.keys(rows[0] ?? {});
  const tableHead = headers.map(header => `<th>${header}</th>`).join("");
  const tableBody = rows
    .map(row => `<tr>${headers.map(header => `<td>${String(row[header] ?? "")}</td>`).join("")}</tr>`)
    .join("");

  return `<!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>${title}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 24px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #333; padding: 6px 8px; font-size: 12px; }
        h1 { margin-top: 0; }
      </style>
    </head>
    <body>
      <h1>${heading}</h1>
      <table>
        <thead><tr>${tableHead}</tr></thead>
        <tbody>${tableBody || `<tr><td colspan="${headers.length || 1}">Tidak ada data</td></tr>`}</tbody>
      </table>
    </body>
  </html>`;
}

async function pdfFromRows(title: string, rows: Record<string, unknown>[]) {
  const doc = new PDFDocument({ margin: 32 });
  const chunks: Buffer[] = [];

  const bufferPromise = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Uint8Array) => chunks.push(Buffer.from(chunk)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.fontSize(18).text(title);
  doc.moveDown();

  if (rows.length === 0) {
    doc.fontSize(12).text("Tidak ada data");
  } else {
    rows.forEach((row, index) => {
      doc.fontSize(12).text(`${index + 1}. ${Object.entries(row).map(([key, value]) => `${key}: ${String(value ?? "")}`).join(" | ")}`);
      doc.moveDown(0.3);
    });
  }

  doc.end();
  return bufferPromise;
}

function excelFromRows(rows: Record<string, unknown>[]) {
  const headers = Object.keys(rows[0] ?? {});
  const lines = [
    headers.join("\t"),
    ...rows.map(row => headers.map(header => String(row[header] ?? "")).join("\t")),
  ];
  return lines.join("\n");
}

export async function getTransaksiReportRows(session: SessionPayload, scope: "daily" | "monthly", date: string) {
  const condition =
    scope === "daily"
      ? "d.tgl_transaksi = ?"
      : "YEAR(d.tgl_transaksi) = YEAR(?) AND MONTH(d.tgl_transaksi) = MONTH(?)";
  const params = scope === "daily" ? [date, session.user.branch, session.user.branch] : [date, date, session.user.branch, session.user.branch];
  return queryMany<Record<string, unknown>>(
    `SELECT t.no_nota, t.nama_pemilik, t.nama_barang, d.jenis, d.jml_pinjaman, d.jml_tebusan, d.tgl_transaksi, d.jatuh_tempo, d.by_user
     FROM t_transaksi t
     JOIN t_transaksi_detail d ON d.no_nota = t.no_nota AND d.branch = t.branch
     WHERE ${condition}
       AND t.deleted_at IS NULL
       AND t.branch = ?
       AND d.branch = ?
     ORDER BY d.tgl_transaksi, d.id`,
    params,
  );
}

export async function getPemasukanReportRows(session: SessionPayload, scope: "daily" | "monthly", date: string) {
  const condition = scope === "daily" ? "tanggal = ?" : "YEAR(tanggal) = YEAR(?) AND MONTH(tanggal) = MONTH(?)";
  const params = scope === "daily" ? [date, session.user.branch] : [date, date, session.user.branch];
  return queryMany<Record<string, unknown>>(`SELECT tanggal, no_nota, jumlah, pengeluaran, keterangan FROM t_pemasukan WHERE ${condition} AND branch = ? ORDER BY id`, params);
}

export async function getCashflowReportRows(session: SessionPayload, scope: "daily" | "monthly", date: string) {
  const condition = scope === "daily" ? "tanggal = ?" : "YEAR(tanggal) = YEAR(?) AND MONTH(tanggal) = MONTH(?)";
  const params = scope === "daily" ? [date, session.user.branch] : [date, date, session.user.branch];
  return queryMany<Record<string, unknown>>(`SELECT tanggal, tipe, kategori, no_nota, jumlah, keterangan FROM t_cashflow WHERE ${condition} AND deleted_at IS NULL AND branch = ? ORDER BY id`, params);
}

export async function renderReport(session: SessionPayload, kind: "transaksi" | "pemasukan" | "cashflow", scope: "daily" | "monthly", date: string, format: string) {
  const rows =
    kind === "transaksi"
      ? await getTransaksiReportRows(session, scope, date)
      : kind === "pemasukan"
        ? await getPemasukanReportRows(session, scope, date)
        : await getCashflowReportRows(session, scope, date);

  const title = `Laporan ${kind}`;
  if (format === "excel") {
    return new Response(excelFromRows(rows), {
      headers: {
        "Content-Type": "application/vnd.ms-excel; charset=utf-8",
        "Content-Disposition": `attachment; filename="${kind}-${date}.xls"`,
      },
    });
  }

  if (format === "pdf") {
    const buffer = await pdfFromRows(title, rows);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${kind}-${date}.pdf"`,
      },
    });
  }

  return new Response(createHtml(title, title, rows), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}

export async function renderTransaksiPrint(session: SessionPayload, id: string, detailId?: string) {
  const transaksi = await queryOne<any>("SELECT * FROM t_transaksi WHERE id = ? AND branch = ? LIMIT 1", [id, session.user.branch]);
  if (!transaksi) {
    return new Response("Transaksi tidak ditemukan", { status: 404 });
  }

  const instansi = await queryOne<any>("SELECT * FROM t_instansi WHERE branch = ? LIMIT 1", [session.user.branch]);
  const details = detailId
    ? await queryMany<any>("SELECT * FROM t_transaksi_detail WHERE id = ? AND branch = ?", [detailId, session.user.branch])
    : await queryMany<any>("SELECT * FROM t_transaksi_detail WHERE no_nota = ? AND branch = ? ORDER BY id", [transaksi.no_nota, session.user.branch]);

  const rows = details.map(detail => ({
    Nota: transaksi.no_nota,
    Pemilik: transaksi.nama_pemilik,
    Barang: `${transaksi.nama_barang} ${transaksi.tipe} ${transaksi.warna}`,
    Jenis: detail.jenis,
    Pinjaman: detail.jml_pinjaman,
    Tebusan: detail.jml_tebusan,
    Tanggal: detail.tgl_transaksi,
    JatuhTempo: detail.jatuh_tempo,
    User: detail.by_user,
  }));

  return new Response(createHtml(instansi?.nama ?? "Digadai", `${instansi?.nama ?? "Digadai"} - Cetak Transaksi`, rows), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}
