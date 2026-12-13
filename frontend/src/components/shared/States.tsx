import type { ReactNode } from "react";
export const LoadingState = () => (
  <div className="state" role="status">
    <span className="spinner" />
    Loading…
  </div>
);
export const EmptyState = ({ children }: { children: ReactNode }) => (
  <div className="state">{children}</div>
);
export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return message ? (
    <div className="error" role="alert">
      {message}
      {retry && (
        <button type="button" className="link" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  ) : null;
}
