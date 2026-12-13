import { Mark } from "@/components/shared/Icon";
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="auth">
      <section>
        <div className="flex justify-center mb-5">
          <Mark size={64} />
        </div>
        {children}
      </section>
      <footer>Demo only · Mock verification · No end-to-end encryption</footer>
    </main>
  );
}
