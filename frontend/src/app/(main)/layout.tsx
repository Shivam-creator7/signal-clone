import { WebSocketProvider } from "@/contexts/WebSocketContext";
import { AppShell } from "@/components/layout/AppShell";
export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <WebSocketProvider>
      <AppShell>{children}</AppShell>
    </WebSocketProvider>
  );
}
