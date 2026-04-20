import crypto from "node:crypto";
import { config } from "../config";
import { execute, queryMany, queryOne } from "../db/pool";
import { parseCookies, serializeCookie } from "../http/cookies";
import type { Instansi, PengaturanMap, SessionPayload, SessionUser } from "../../types/models";
import { sendTelegramMessage } from "./telegram";

interface AdminRow extends SessionUser {
  password: string;
  deleted_at: string | null;
  last_login: string;
}

interface SessionRow {
  session_id: string;
  admin_id: number;
  expires_at: string;
}

interface PengaturanRow {
  name: string;
  value: string;
}

function md5(value: string) {
  return crypto.createHash("md5").update(value).digest("hex");
}

export async function isMaintenanceEnabled() {
  const row = await queryOne<{ value: string }>("SELECT value FROM t_pengaturan WHERE name = 'disable' AND branch = 'all' LIMIT 1");
  return row?.value === "1";
}

export async function loadPengaturan(branch: string) {
  const rows = await queryMany<PengaturanRow>("SELECT name, value FROM t_pengaturan WHERE branch = ?", [branch]);
  return rows.reduce<PengaturanMap>((accumulator, row) => {
    accumulator[row.name] = row.value;
    return accumulator;
  }, {});
}

async function loadInstansi(branch: string) {
  return queryOne<Instansi>("SELECT * FROM t_instansi WHERE branch = ? LIMIT 1", [branch]);
}

function buildSessionPayload(user: SessionUser, instansi: Instansi | null, pengaturan: PengaturanMap): SessionPayload {
  return {
    user,
    instansi,
    pengaturan,
    isMigrated: pengaturan.is_migrated === "1",
    maintenance: false,
  };
}

export async function isWorkingHour(branch: string) {
  const pengaturan = await loadPengaturan(branch);
  if ((pengaturan.use_open_hour ?? "0") === "0") return true;

  const now = new Date();
  const weekday = String(now.getDay());
  const hour = now.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: config.timezone,
  });

  const hariBuka = JSON.parse(pengaturan.hari_buka ?? "{}") as Record<string, boolean>;
  const jamBuka = JSON.parse(pengaturan.jam_buka ?? "{}") as Record<string, string>;
  if (!hariBuka[`day_${weekday}`]) return false;

  const [start, end] = (jamBuka[`day_${weekday}`] ?? "08:00-17:00").split("-");
  return hour >= (start ?? "08:00") && hour <= (end ?? "17:00");
}

export async function createSessionCookie(adminId: number) {
  const sessionId = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + config.sessionDurationHours * 60 * 60 * 1000);
  await execute("INSERT INTO admin_sessions (session_id, admin_id, expires_at, created_at) VALUES (?, ?, ?, NOW())", [
    sessionId,
    adminId,
    expiresAt,
  ]);

  return serializeCookie(config.sessionCookieName, sessionId, {
    Path: "/",
    HttpOnly: true,
    SameSite: "Lax",
    "Max-Age": config.sessionDurationHours * 60 * 60,
  });
}

export async function destroySession(request: Request) {
  const cookies = parseCookies(request);
  const sessionId = cookies[config.sessionCookieName];
  if (sessionId) {
    await execute("DELETE FROM admin_sessions WHERE session_id = ?", [sessionId]);
  }

  return serializeCookie(config.sessionCookieName, "", {
    Path: "/",
    HttpOnly: true,
    SameSite: "Lax",
    "Max-Age": 0,
  });
}

export async function getSessionFromRequest(request: Request) {
  const cookies = parseCookies(request);
  const sessionId = cookies[config.sessionCookieName];
  if (!sessionId) return null;

  const sessionRow = await queryOne<SessionRow>("SELECT * FROM admin_sessions WHERE session_id = ? AND expires_at > NOW()", [sessionId]);
  if (!sessionRow) return null;

  const admin = await queryOne<AdminRow>("SELECT id, username, nama, level, branch, password, deleted_at, last_login FROM t_admin WHERE id = ? AND deleted_at IS NULL LIMIT 1", [sessionRow.admin_id]);
  if (!admin) return null;

  const user: SessionUser = {
    id: admin.id,
    username: admin.username,
    nama: admin.nama,
    level: admin.level,
    branch: admin.branch,
  };
  const pengaturan = await loadPengaturan(admin.branch);
  const instansi = await loadInstansi(admin.branch);

  return buildSessionPayload(user, instansi, pengaturan);
}

export async function login(username: string, password: string) {
  const admin = await queryOne<AdminRow>(
    "SELECT id, username, nama, level, branch, password, deleted_at, last_login FROM t_admin WHERE username = ? AND deleted_at IS NULL LIMIT 1",
    [username],
  );
  if (!admin || admin.password !== md5(password)) {
    throw new Error("Username atau password tidak valid");
  }

  if (admin.level === "Pegawai" && !(await isWorkingHour(admin.branch))) {
    await sendTelegramMessage(`Pegawai dengan username ${username} mencoba login diluar jam kerja.`);
    throw new Error("Tidak dapat login diluar jam kerja");
  }

  await execute("UPDATE t_admin SET last_login = CURRENT_TIMESTAMP WHERE id = ?", [admin.id]);
  if (admin.username !== "super") {
    await execute("INSERT INTO logs (tgl, user, log, branch) VALUES (NOW(), ?, 'login', ?)", [admin.username, admin.branch]);
    await sendTelegramMessage(`Admin dengan username ${admin.username} telah login.`);
  }

  const user: SessionUser = {
    id: admin.id,
    username: admin.username,
    nama: admin.nama,
    level: admin.level,
    branch: admin.branch,
  };
  const pengaturan = await loadPengaturan(admin.branch);
  const instansi = await loadInstansi(admin.branch);

  return {
    session: buildSessionPayload(user, instansi, pengaturan),
    cookie: await createSessionCookie(admin.id),
  };
}

export async function confirmAdminPassword(session: SessionPayload, password: string) {
  const hash = md5(password);
  const match = await queryOne<{ id: number }>(
    "SELECT id FROM t_pengaturan WHERE name = 'admin_pass' AND value = ? AND branch = ? LIMIT 1",
    [hash, session.user.branch],
  );
  if (!match) {
    throw new Error("Password admin tidak valid");
  }

  const token = crypto.randomBytes(18).toString("base64url");
  await execute("INSERT INTO admin_action_tokens (token, branch, created_by_admin_id, expires_at, created_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE), NOW())", [
    token,
    session.user.branch,
    session.user.id,
    ]);
  return token;
}

export async function validateActionToken(branch: string, token: string) {
  const match = await queryOne<{ token: string }>(
    "SELECT token FROM admin_action_tokens WHERE token = ? AND branch = ? AND expires_at > NOW() LIMIT 1",
    [token, branch],
  );
  return Boolean(match);
}
