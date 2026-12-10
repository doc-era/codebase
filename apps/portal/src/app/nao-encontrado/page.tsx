export const metadata = { title: "Portal não encontrado" };

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-de-canvas px-4">
      <div className="max-w-sm text-center">
        <h1 className="text-2xl font-semibold text-de-ink">Portal não encontrado</h1>
        <p className="mt-2 text-sm text-de-ink-muted">
          Confira o endereço que você recebeu por e-mail. Se o problema continuar,
          fale com a empresa que enviou o convite.
        </p>
      </div>
    </main>
  );
}
