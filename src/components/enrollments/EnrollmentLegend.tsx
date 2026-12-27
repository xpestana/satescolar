const LEGEND = [
  { color: "border-green-300 bg-green-100", label: "Inscrito y datos completos" },
  { color: "border-amber-300 bg-amber-100", label: "Falta una acción (inscribir o completar datos)" },
  { color: "border-red-300 bg-red-100", label: "Pendiente y datos incompletos" },
];

/** Meaning of the row colors of the Inscripciones list. */
export function EnrollmentLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-3 px-3 py-2 rounded-md border bg-muted/30 text-xs">
      <span className="font-medium text-muted-foreground">Leyenda:</span>
      {LEGEND.map(({ color, label }) => (
        <div key={label} className="flex items-center gap-1.5">
          <span className={`inline-block h-3 w-3 rounded-sm border ${color}`} />
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}
