export default function Loading() {
  return (
    <div className="container pb-24 pt-40" aria-busy="true" aria-label="Carregando">
      <div className="mx-auto h-10 w-2/3 max-w-xl animate-pulse rounded-xl bg-white/5" />
      <div className="mx-auto mt-4 h-5 w-1/2 max-w-md animate-pulse rounded-lg bg-white/5" />
      <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-48 animate-pulse rounded-2xl bg-white/[0.04]" />
        ))}
      </div>
    </div>
  );
}
