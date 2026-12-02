export function ResselLoadError({ message, retry, retrying = false }: {
  message: string;
  retry: () => void;
  retrying?: boolean;
}) {
  return (
    <div role="alert" className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-foreground">
      {message}{" "}
      <button type="button" onClick={retry} disabled={retrying} className="underline disabled:opacity-60">
        {retrying ? "Nouvel essai…" : "Réessayer"}
      </button>
    </div>
  );
}
