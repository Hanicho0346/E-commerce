export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="container mx-auto flex justify-center px-6 py-16">
      <div className="w-full max-w-md">
        <h1 className="text-center font-display text-4xl">{title}</h1>
        <p className="mb-8 mt-3 text-center text-sm text-muted-foreground">{subtitle}</p>
        <div className="rounded-2xl border border-border p-8">{children}</div>
      </div>
    </div>
  );
}
