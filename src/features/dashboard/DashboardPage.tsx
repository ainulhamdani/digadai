import { useCurrentSession } from "../../hooks/useCurrentSession";

export function DashboardPage() {
  const { session } = useCurrentSession();

  return (
    <section className="page-section">
      <div className="alert alert-success">
        Selamat datang <strong>{session?.user.nama}</strong>
      </div>
    </section>
  );
}
