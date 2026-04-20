import PDFDocument from "pdfkit";
import { queryMany, queryOne } from "../db/pool";
import type { SessionPayload } from "../../types/models";

const REPORT_HEADER_LABELS: Record<string, string> = {
  no_nota: "No. Nota",
  nama_pemilik: "Nama Pemilik",
  nama_barang: "Nama Barang",
  jenis: "Jenis",
  jml_pinjaman: "Jumlah Pinjaman",
  jml_tebusan: "Jumlah Tebusan",
  tgl_transaksi: "Tanggal Transaksi",
  jatuh_tempo: "Jatuh Tempo",
  by_user: "Oleh",
  tanggal: "Tanggal",
  tipe: "Tipe",
  kategori: "Kategori",
  jumlah: "Jumlah",
  pengeluaran: "Pengeluaran",
  keterangan: "Keterangan",
};

const DATE_KEYS = new Set(["tgl_transaksi", "jatuh_tempo", "tanggal"]);

function parseReportPeriod(scope: "daily" | "monthly", date: string) {
  if (scope === "daily") {
    const normalized = date.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
      throw new Error("Format tanggal harian tidak valid");
    }
    return { date: normalized };
  }

  const normalizedMonth = date.slice(0, 7);
  const match = normalizedMonth.match(/^(\d{4})-(\d{2})$/);
  if (!match) {
    throw new Error("Format bulan tidak valid");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    throw new Error("Bulan tidak valid");
  }

  return { year, month };
}

function normalizeHeaderLabel(header: string) {
  return REPORT_HEADER_LABELS[header] ?? header.replace(/_/g, " ").replace(/\b\w/g, char => char.toUpperCase());
}

function formatReportDate(value: unknown) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    return text.slice(0, 10);
  }
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    return text;
  }
  return parsed.toISOString().slice(0, 10);
}

function normalizeCellValue(header: string, value: unknown) {
  if (DATE_KEYS.has(header)) {
    return formatReportDate(value);
  }
  return String(value ?? "");
}

function normalizeRows(rows: Record<string, unknown>[]) {
  const headers = Object.keys(rows[0] ?? {});
  const labels = headers.map(normalizeHeaderLabel);
  const normalizedRows = rows.map(row => headers.map(header => normalizeCellValue(header, row[header])));
  return { headers, labels, rows: normalizedRows };
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function createHtml(title: string, heading: string, rows: Record<string, unknown>[]) {
  const normalized = normalizeRows(rows);
  const tableHead = normalized.labels.map(header => `<th>${escapeHtml(header)}</th>`).join("");
  const tableBody = normalized.rows
    .map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`)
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
        <tbody>${tableBody || `<tr><td colspan="${normalized.labels.length || 1}">Tidak ada data</td></tr>`}</tbody>
      </table>
    </body>
  </html>`;
}

async function pdfFromRows(title: string, rows: Record<string, unknown>[]) {
  const doc = new PDFDocument({ margin: 32 });
  const chunks: Buffer[] = [];
  const titleFontSize = 14;
  const headerFontSize = 8;
  const bodyFontSize = 8;

  const bufferPromise = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Uint8Array) => chunks.push(Buffer.from(chunk)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.fontSize(titleFontSize).text(title);
  doc.moveDown();

  const normalized = normalizeRows(rows);

  if (normalized.rows.length === 0) {
    doc.fontSize(bodyFontSize).text("Tidak ada data");
  } else {
    const startX = doc.page.margins.left;
    const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const rowHeight = 24;
    const bottomLimit = doc.page.height - doc.page.margins.bottom;
    const preferredColumnRatios: Record<string, number> = {
      Tanggal: 0.12,
      Tipe: 0.12,
      Kategori: 0.26,
      "No. Nota": 0.1,
      Jumlah: 0.15,
      Keterangan: 0.25,
    };
    const hasCustomWidthLayout =
      normalized.labels.length === Object.keys(preferredColumnRatios).length &&
      normalized.labels.every(label => preferredColumnRatios[label] !== undefined);
    const columnWidths = hasCustomWidthLayout
      ? normalized.labels.map(label => contentWidth * (preferredColumnRatios[label] ?? 0))
      : normalized.labels.map(() => contentWidth / normalized.labels.length);
    const columnOffsets = columnWidths.reduce<number[]>((offsets, width, index) => {
      offsets.push(index === 0 ? startX : (offsets[index - 1] ?? startX) + (columnWidths[index - 1] ?? 0));
      return offsets;
    }, []);

    const fitTextToWidth = (value: string, availableWidth: number) => {
      if (!value) {
        return "";
      }

      const ellipsis = "...";
      if (doc.widthOfString(value) <= availableWidth) {
        return value;
      }

      if (doc.widthOfString(ellipsis) > availableWidth) {
        return "";
      }

      let clipped = value;
      while (clipped.length > 0 && doc.widthOfString(`${clipped}${ellipsis}`) > availableWidth) {
        clipped = clipped.slice(0, -1);
      }

      return clipped ? `${clipped}${ellipsis}` : ellipsis;
    };

    const drawRow = (cells: string[], y: number, fillColor?: string, bold = false) => {
      if (fillColor) {
        doc.save();
        doc.fillColor(fillColor).rect(startX, y, contentWidth, rowHeight).fill();
        doc.restore();
      }

      doc.font(bold ? "Helvetica-Bold" : "Helvetica");
      doc.fontSize(bold ? headerFontSize : bodyFontSize);

      cells.forEach((cell, index) => {
        const x = columnOffsets[index] ?? startX;
        const width = columnWidths[index] ?? columnWidths[0] ?? contentWidth;
        const availableWidth = Math.max(0, width - 8);
        doc.rect(x, y, width, rowHeight).stroke("#333333");
        doc.text(fitTextToWidth(cell, availableWidth), x + 4, y + 8, {
          width: availableWidth,
          lineBreak: false,
        });
      });
    };

    let currentY = doc.y;
    drawRow(normalized.labels, currentY, "#e9ecef", true);
    currentY += rowHeight;

    normalized.rows.forEach(row => {
      if (currentY + rowHeight > bottomLimit) {
        doc.addPage();
        currentY = doc.page.margins.top;
        drawRow(normalized.labels, currentY, "#e9ecef", true);
        currentY += rowHeight;
      }
      drawRow(row, currentY);
      currentY += rowHeight;
    });
  }

  doc.end();
  return bufferPromise;
}

function excelFromRows(rows: Record<string, unknown>[]) {
  const normalized = normalizeRows(rows);
  const lines = [
    normalized.labels.join("\t"),
    ...normalized.rows.map(row => row.join("\t")),
  ];
  return lines.join("\n");
}

export async function getTransaksiReportRows(session: SessionPayload, scope: "daily" | "monthly", date: string) {
  const period = parseReportPeriod(scope, date);
  const condition =
    scope === "daily"
      ? "DATE(d.tgl_transaksi) = ?"
      : "YEAR(d.tgl_transaksi) = ? AND MONTH(d.tgl_transaksi) = ?";
  const params =
    scope === "daily"
      ? [period.date, session.user.branch, session.user.branch]
      : [period.year, period.month, session.user.branch, session.user.branch];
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
  const period = parseReportPeriod(scope, date);
  const condition = scope === "daily" ? "DATE(tanggal) = ?" : "YEAR(tanggal) = ? AND MONTH(tanggal) = ?";
  const params = scope === "daily" ? [period.date, session.user.branch] : [period.year, period.month, session.user.branch];
  return queryMany<Record<string, unknown>>(
    `SELECT tanggal, no_nota, jumlah, pengeluaran, keterangan FROM t_pemasukan WHERE ${condition} AND branch = ? ORDER BY id`,
    params,
  );
}

export async function getCashflowReportRows(session: SessionPayload, scope: "daily" | "monthly", date: string) {
  const period = parseReportPeriod(scope, date);
  const condition = scope === "daily" ? "DATE(tanggal) = ?" : "YEAR(tanggal) = ? AND MONTH(tanggal) = ?";
  const params = scope === "daily" ? [period.date, session.user.branch] : [period.year, period.month, session.user.branch];
  return queryMany<Record<string, unknown>>(
    `SELECT tanggal, tipe, kategori, no_nota, jumlah, keterangan FROM t_cashflow WHERE ${condition} AND deleted_at IS NULL AND branch = ? ORDER BY id`,
    params,
  );
}

export async function renderReport(
  session: SessionPayload,
  kind: "transaksi" | "pemasukan" | "cashflow",
  scope: "daily" | "monthly",
  date: string,
  format: string,
) {
  const rows =
    kind === "transaksi"
      ? await getTransaksiReportRows(session, scope, date)
      : kind === "pemasukan"
        ? await getPemasukanReportRows(session, scope, date)
        : await getCashflowReportRows(session, scope, date);

  const kindLabel = kind === "transaksi" ? "Transaksi" : kind === "pemasukan" ? "Pemasukan" : "Arus Kas";
  const title = `Laporan ${kindLabel}`;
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
