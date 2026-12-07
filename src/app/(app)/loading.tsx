/** Aparece na hora em que o aluno troca de página, enquanto os dados chegam. */
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando">
      <div className="skeleton h-9 w-56 rounded-xl" />
      <div className="skeleton h-40 w-full rounded-3xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28 rounded-2xl" />)}
      </div>
      <div className="skeleton h-64 w-full rounded-3xl" />
    </div>
  );
}
