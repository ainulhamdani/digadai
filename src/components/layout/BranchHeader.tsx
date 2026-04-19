import type { Instansi } from "../../types/models";

interface BranchHeaderProps {
  instansi: Instansi | null;
}

export function BranchHeader({ instansi }: BranchHeaderProps) {
  if (!instansi) return null;

  const logoSrc = instansi.logo ? `/uploads/${instansi.logo}` : "";

  return (
    <section className="instansi-card">
      {logoSrc ? <img src={logoSrc} alt={instansi.nama} className="instansi-logo" /> : null}
      <div className="instansi-copy">
        <h2>{instansi.nama}</h2>
        <div className="instansi-address">
          <strong>Alamat : {instansi.alamat}</strong>
        </div>
      </div>
    </section>
  );
}
