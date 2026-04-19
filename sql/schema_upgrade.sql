ALTER TABLE t_instansi
  MODIFY branch varchar(16) NOT NULL,
  ADD UNIQUE KEY uniq_t_instansi_branch (branch);

ALTER TABLE logs ENGINE=InnoDB;
ALTER TABLE t_pengaturan ENGINE=InnoDB;

ALTER TABLE t_admin
  ADD KEY idx_t_admin_branch_username (branch, username),
  ADD KEY idx_t_admin_branch_deleted (branch, deleted_at);

ALTER TABLE t_transaksi
  ADD KEY idx_t_transaksi_branch_status_due (branch, status, jatuh_tempo),
  ADD KEY idx_t_transaksi_branch_owner (branch, nama_pemilik),
  ADD KEY idx_t_transaksi_branch_created (branch, tgl_transaksi);

ALTER TABLE t_transaksi_detail
  ADD KEY idx_t_transaksi_detail_branch_nota (branch, no_nota),
  ADD KEY idx_t_transaksi_detail_branch_tgl (branch, tgl_transaksi);

ALTER TABLE t_barang
  ADD KEY idx_t_barang_branch_tanggal (branch, tanggal_masuk),
  ADD KEY idx_t_barang_branch_deleted (branch, deleted_at);

ALTER TABLE t_lelang
  ADD KEY idx_t_lelang_branch_deleted (branch, deleted_at),
  ADD KEY idx_t_lelang_branch_tanggal (branch, tanggal_lelang);

ALTER TABLE t_pemasukan
  ADD KEY idx_t_pemasukan_branch_tanggal (branch, tanggal),
  ADD KEY idx_t_pemasukan_branch_deleted (branch, deleted_at);

ALTER TABLE t_cashflow
  ADD KEY idx_t_cashflow_branch_tanggal (branch, tanggal),
  ADD KEY idx_t_cashflow_branch_deleted (branch, deleted_at);

CREATE TABLE IF NOT EXISTS admin_sessions (
  session_id varchar(64) NOT NULL,
  admin_id int(11) NOT NULL,
  created_at datetime NOT NULL,
  expires_at datetime NOT NULL,
  PRIMARY KEY (session_id),
  KEY idx_admin_sessions_admin_expires (admin_id, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS admin_action_tokens (
  token varchar(128) NOT NULL,
  branch varchar(16) NOT NULL,
  created_by_admin_id int(11) NOT NULL,
  created_at datetime NOT NULL,
  expires_at datetime NOT NULL,
  PRIMARY KEY (token),
  KEY idx_admin_action_tokens_branch_expires (branch, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
