import type { ChangeEvent } from "react";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RateCell } from "@/components/payments/RateCell";
import { formatNumber, inCurrency, type DisplayCurrency } from "@/lib/displayCurrency";
import type { IncomeFilters, IncomeRow } from "@/lib/incomeReportPage";

const fmt = (n: number | null) => (n === null ? "—" : formatNumber(n));

interface Column {
  label: string;
  className: string;
  /** Filter under the header; without it, the column has none. */
  filter?: { key: keyof IncomeFilters; placeholder: string; amount?: boolean };
}

const amountFilter = (key: keyof IncomeFilters) => ({ key, placeholder: "≥ monto", amount: true });

const columnsFor = (currency: DisplayCurrency): Column[] => [
  { label: "N°", className: "w-[60px]" },
  { label: "Fecha", className: "min-w-[100px]", filter: { key: "fecha", placeholder: "Fecha..." } },
  { label: "RIF", className: "min-w-[110px]", filter: { key: "rif", placeholder: "RIF..." } },
  { label: "Nombre / Razón Social", className: "min-w-[160px]", filter: { key: "nombre", placeholder: "Nombre..." } },
  { label: "N° Factura", className: "min-w-[110px]", filter: { key: "factura", placeholder: "N° factura..." } },
  { label: "N° Control", className: "min-w-[110px]", filter: { key: "control", placeholder: "N° control..." } },
  { label: `Total Ingresos (${currency})`, className: "min-w-[130px] text-right", filter: amountFilter("total") },
  { label: "Tasa BCV", className: "min-w-[110px] text-right" },
  { label: currency === "USD" ? "Total Bs" : "Total USD", className: "min-w-[120px] text-right" },
  { label: "Mensualidad", className: "min-w-[110px] text-right", filter: amountFilter("mensualidad") },
  { label: "Inscripción", className: "min-w-[110px] text-right", filter: amountFilter("inscripcion") },
  { label: "Seguro Escolar", className: "min-w-[120px] text-right", filter: amountFilter("seguro") },
  { label: "Otros", className: "min-w-[100px] text-right", filter: amountFilter("otros") },
];

interface Props {
  rows: IncomeRow[];
  filters: IncomeFilters;
  onFiltersChange: (filters: IncomeFilters) => void;
  currency: DisplayCurrency;
}

/** Table of the Ingresos report: one row per invoice, with the filters under each header. */
export function IncomeReportTable({ rows, filters, onFiltersChange, currency }: Props) {
  const columns = columnsFor(currency);
  // An amount of the row in the chosen currency (dollars at the rate of the invoice's day)
  const shown = (row: IncomeRow, ves: number) => fmt(inCurrency(ves, row.tasa, currency));
  const category = (row: IncomeRow, ves: number) => (ves > 0 ? shown(row, ves) : "—");

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((c) => <TableHead key={c.label} className={c.className}>{c.label}</TableHead>)}
          </TableRow>
          <TableRow className="bg-muted/30 hover:bg-muted/30">
            {columns.map(({ label, filter }) => (
              <TableHead key={label} className="py-1 font-normal">
                {filter && (
                  <Input
                    placeholder={filter.placeholder}
                    aria-label={`Filtrar por ${label}`}
                    type={filter.amount ? "number" : "text"}
                    className="h-7 text-xs"
                    value={filters[filter.key]}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => onFiltersChange({ ...filters, [filter.key]: e.target.value })}
                  />
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={columns.length} className="text-center text-muted-foreground py-12">
                No hay pagos registrados para este período
              </TableCell>
            </TableRow>
          )}
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="text-xs font-mono text-muted-foreground">{r.operacion}</TableCell>
              <TableCell className="text-xs whitespace-nowrap">
                {r.fecha ? new Date(r.fecha + "T12:00:00").toLocaleDateString("es-VE") : "—"}
              </TableCell>
              <TableCell className="text-xs font-mono">{r.rif || "—"}</TableCell>
              <TableCell className="text-sm">{r.nombre || "—"}</TableCell>
              <TableCell className="text-xs font-mono">{r.factura || "—"}</TableCell>
              <TableCell className="text-xs font-mono">{r.control || "—"}</TableCell>
              <TableCell className="text-sm text-right font-medium">{shown(r, r.total)}</TableCell>
              <TableCell className="text-xs text-right"><RateCell rate={r.tasa} estimated={r.tasaEstimada} /></TableCell>
              <TableCell className="text-xs text-right text-muted-foreground">{fmt(currency === "USD" ? r.total : r.totalUsd)}</TableCell>
              <TableCell className="text-xs text-right">{category(r, r.mensualidad)}</TableCell>
              <TableCell className="text-xs text-right">{category(r, r.inscripcion)}</TableCell>
              <TableCell className="text-xs text-right">{category(r, r.seguro)}</TableCell>
              <TableCell className="text-xs text-right">{category(r, r.otros)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
