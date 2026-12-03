/** Platzhalter für einen Bereich, der noch keine Inhalte hat. */
export function EmptyPage({ title, hint }: { title: string; hint: string }) {
  return (
    <section className="page">
      <h1 className="page__title">{title}</h1>
      <p className="page__hint">{hint}</p>
    </section>
  );
}
