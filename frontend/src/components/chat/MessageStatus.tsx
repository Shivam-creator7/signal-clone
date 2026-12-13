import type { Message } from "@/types/message";

export function MessageStatus({ message }: { message: Message }) {
  const { status, receipt_counts: c } = message;
  const description =
    c.total > 1
      ? `Delivered to ${c.delivered} of ${c.total} · Read by ${c.read}`
      : status[0] + status.slice(1).toLowerCase();
  const read = status === "READ";
  return (
    <span
      className="checks"
      title={description}
      aria-label={description}
      role="img"
    >
      <svg
        width={status === "SENT" ? 15 : 22}
        height="15"
        viewBox={status === "SENT" ? "0 0 15 15" : "0 0 22 15"}
        aria-hidden="true"
      >
        {status !== "SENT" && (
          <path
            d="M12 2.2a6 6 0 1 1 0 10.6"
            stroke="currentColor"
            fill={read ? "currentColor" : "none"}
          />
        )}
        <circle
          cx="7.5"
          cy="7.5"
          r="6"
          fill={read ? "currentColor" : "none"}
          stroke="currentColor"
        />
        <path
          d="m4.6 7.5 2 2 3.8-4.1"
          stroke={read ? "var(--check-ink)" : "currentColor"}
          fill="none"
          strokeWidth="1.4"
        />
        {status !== "SENT" && (
          <path
            d="m13 8 1.5 1.5 3.8-4.1"
            fill="none"
            stroke={read ? "var(--check-ink)" : "currentColor"}
            strokeWidth="1.4"
          />
        )}
      </svg>
    </span>
  );
}
