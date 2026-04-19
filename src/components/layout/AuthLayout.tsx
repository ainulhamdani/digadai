import type { PropsWithChildren } from "react";

export function AuthLayout({ children }: PropsWithChildren) {
  return (
    <div className="auth-shell">
      <div className="topbar">
        <div className="container">
          <span className="brand-text">DIGADAI</span>
        </div>
      </div>
      <main className="container auth-container">{children}</main>
    </div>
  );
}
