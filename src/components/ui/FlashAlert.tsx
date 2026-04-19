interface FlashAlertProps {
  message?: string | null;
  tone?: "success" | "danger" | "info";
}

export function FlashAlert({ message, tone = "info" }: FlashAlertProps) {
  if (!message) return null;
  return <div className={`alert alert-${tone}`}>{message}</div>;
}
