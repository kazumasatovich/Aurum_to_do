export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="surface max-w-sm p-6">
        <h1 className="font-display text-2xl font-bold">Ты офлайн</h1>
        <p className="mt-2 text-sm text-text-muted">Данные Aurum хранятся на устройстве — открой «Мой день» или «Календарь»: они работают без сети.</p>
        <a href="/today" className="mt-4 inline-block rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-fg">Мой день</a>
      </div>
    </main>
  );
}
