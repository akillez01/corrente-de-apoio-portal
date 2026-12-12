// Indicador das telas internas: rótulo em frase, número em tinta com
// algarismos tabulares, nota curta. Superfície branca sem sombra.
export function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl bg-white px-5 py-4">
      <div className="text-[14px] text-[#55695D]">{label}</div>
      <div className="mt-1 text-[28px] font-semibold leading-tight tabular-nums text-[#173A2C]">{value}</div>
      {hint && <p className="mt-1.5 text-[13px] text-[#6A7D71]">{hint}</p>}
    </div>
  );
}
