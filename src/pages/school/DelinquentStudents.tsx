import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows, fetchAllRowsIn } from "@/lib/fetch-all-rows";
import { formFieldColumns, STUDENT_NAME_FIELDS, withFormData, type PageOf } from "@/lib/schoolPeople";
import { DashboardSkeleton, TableSkeleton } from "@/components/ui/loading-skeletons";
import { useSchoolId } from "@/hooks/useSchoolId";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { CurrencySwitch } from "@/components/payments/CurrencySwitch";
import { useOwedInCurrency } from "@/hooks/payments/useOwedInCurrency";
import { formatNumber } from "@/lib/displayCurrency";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Search, AlertTriangle, Mail, Eye } from "lucide-react";
import { useBillingMode } from "@/hooks/useBillingMode";
import { DelinquentFamiliesView } from "@/components/payments/DelinquentFamiliesView";
import { SchoolYearSelect } from "@/components/payments/SchoolYearSelect";
import { useSchoolYearSelection } from "@/hooks/useSchoolYearSelection";
import { sectionDisplayName } from "@/lib/gradeLevels";

interface EnrolledStudentRow {
  student_id: string;
  students: ({ document_id: string | null; family_id: string } & Record<string, unknown>) | null;
  sections: { name: string; grade_level: string; is_technical: boolean | null } | null;
}

export default function DelinquentStudents() {
  const { schoolId, isLoading: schoolLoading } = useSchoolId();
  const { billingMode, isLoading: billingModeLoading } = useBillingMode(schoolId);
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  // Anos escolares del colegio. La morosidad se puede consultar de cualquiera de ellos, no solo
  // del activo: los RPC (get_delinquent_students / get_delinquent_families) ya reciben el ano y
  // filtran student_concept_balances por school_year_id.
  const { schoolYears, selectedYearId, setSelectedYearId, selectedYear, isLoading: yearsLoading } =
    useSchoolYearSelection(schoolId);

  // Al cambiar de ano se cierra el historial abierto de un estudiante del ano anterior.
  useEffect(() => {
    setHistoryOpen(false);
    setSelectedStudentId(null);
    setSearch("");
    setGradeFilter("all");
  }, [selectedYearId]);

  const yearSelect = (
    <SchoolYearSelect
      years={schoolYears}
      value={selectedYearId}
      onChange={setSelectedYearId}
      isLoading={yearsLoading}
      inactiveWarning="Está viendo la morosidad del año {year}, que no es el año en curso"
    />
  );

  // Delinquent students from server-side RPC.
  // get_delinquent_students internally calls rebuild_student_concept_balances_for_active_year
  // before querying, so balances are always up-to-date.
  const { data: delinquentRows = [], isLoading, error: delinquentError } = useQuery({
    queryKey: ["delinquent-rpc", schoolId, selectedYear?.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_delinquent_students", {
        _school_id: schoolId!,
        _school_year_id: selectedYear!.id,
      });
      if (error) throw error;
      return (data || []) as Array<{ student_id: string; total_owed: number; concepts: any[] }>;
    },
    enabled: !!schoolId && !!selectedYear?.id && billingMode === "student",
  });

  // Get enrollments for student info
  const { data: enrollments = [] } = useQuery({
    queryKey: ["enrolled-students-delinquent", schoolId, selectedYear?.id],
    queryFn: async () => {
      const rows = await fetchAllRows<EnrolledStudentRow>((from, to) => supabase.from("enrollments")
        .select(`student_id, students(document_id, family_id, ${formFieldColumns(STUDENT_NAME_FIELDS)}), sections(name, grade_level, is_technical)`)
        .eq("school_id", schoolId!)
        .eq("school_year_id", selectedYear!.id)
        .order("id")
        .range(from, to) as unknown as PageOf<EnrolledStudentRow>);
      return rows.map((r) => ({ ...r, students: r.students && withFormData(r.students, STUDENT_NAME_FIELDS) }));
    },
    enabled: !!schoolId && !!selectedYear?.id,
  });

  // Families for email
  const studentIds = useMemo(() => delinquentRows.map((d) => d.student_id), [delinquentRows]);

  const { data: families = [] } = useQuery({
    queryKey: ["families-for-delinquent", studentIds],
    queryFn: async () => {
      const famIds = enrollments.filter((e: any) => studentIds.includes(e.student_id)).map((e: any) => e.students?.family_id).filter(Boolean);
      if (famIds.length === 0) return [];
      return fetchAllRowsIn<{ id: string; user_id: string }>(famIds, (chunk, from, to) =>
        supabase.from("families").select("id, user_id").in("id", chunk).order("id").range(from, to));
    },
    enabled: studentIds.length > 0 && enrollments.length > 0,
  });

  // Notification history
  const { data: notifications = [] } = useQuery({
    queryKey: ["delinquency-notifications", schoolId],
    queryFn: async () => {
      const { data } = await supabase.from("delinquency_notifications")
        .select("*")
        .eq("school_id", schoolId!)
        .order("sent_at", { ascending: false })
        .limit(100);
      return data || [];
    },
    enabled: !!schoolId,
  });

  // What each one owes, in real dollars or in Bs at today's rate (switch of the header).
  const { currency, owed } = useOwedInCurrency(schoolId, selectedYear?.id);

  // Aggregate delinquent students (already aggregated server-side)
  const delinquentStudents = useMemo(() => {
    return delinquentRows.map((d) => ({
      studentId: d.student_id,
      totalOwed: owed(d.student_id, d.concepts || []),
      concepts: (d.concepts || []).map((c: any) => ({
        ...c,
        // Shape for legacy table rendering
        payment_plan_concepts: { payment_concepts: { name: c.name } },
      })),
      oldestDue: null as string | null,
    }));
  }, [delinquentRows, owed]);

  const enrollmentMap = useMemo(() => {
    const m: Record<string, any> = {};
    enrollments.forEach((e: any) => { m[e.student_id] = e; });
    return m;
  }, [enrollments]);

  const notifMap = useMemo(() => {
    const m: Record<string, any> = {};
    notifications.forEach((n: any) => {
      if (!m[n.student_id] || new Date(n.sent_at) > new Date(m[n.student_id].sent_at)) m[n.student_id] = n;
    });
    return m;
  }, [notifications]);

  const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  const filtered = useMemo(() => {
    let result = delinquentStudents;
    if (gradeFilter !== "all") {
      result = result.filter((d) => enrollmentMap[d.studentId]?.sections?.grade_level === gradeFilter);
    }
    if (search.trim()) {
      const q = normalize(search);
      result = result.filter((d) => {
        const e = enrollmentMap[d.studentId];
        const fd = e?.students?.form_data as any;
        const name = [fd?.primer_nombre, fd?.primer_apellido].filter(Boolean).join(" ");
        return normalize(name).includes(q) || normalize(e?.students?.document_id || "").includes(q);
      });
    }
    return result.sort((a, b) => b.totalOwed - a.totalOwed);
  }, [delinquentStudents, gradeFilter, search, enrollmentMap]);

  const grades = useMemo(() => [...new Set(enrollments.map((e: any) => e.sections?.grade_level).filter(Boolean))], [enrollments]);

  const studentNotifs = useMemo(() => {
    if (!selectedStudentId) return [];
    return notifications.filter((n: any) => n.student_id === selectedStudentId);
  }, [selectedStudentId, notifications]);

  if (schoolLoading || !schoolId || billingModeLoading) return <DashboardLayout><DashboardSkeleton /></DashboardLayout>;

  // Modo familia: morosidad consolidada por familia
  if (billingMode === "family") {
    return (
      <DashboardLayout>
        <PageHeader title="Familias Morosas" breadcrumbs={[{ label: "Pagos", href: "/pagos" }, { label: "Morosos" }]} actions={<CurrencySwitch schoolId={schoolId} variant="header" />} />
        {yearSelect}
        {selectedYear?.id ? (
          // key: al cambiar de ano se remonta la vista, para no arrastrar filtros ni
          // familias seleccionadas del ano anterior.
          <DelinquentFamiliesView key={selectedYear.id} schoolId={schoolId} schoolYearId={selectedYear.id} />
        ) : yearsLoading ? (
          <div className="p-4"><Table><TableBody><TableSkeleton rows={5} columns={4} /></TableBody></Table></div>
        ) : (
          <Card><CardContent className="py-8 text-center text-muted-foreground">No hay años escolares configurados.</CardContent></Card>
        )}
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <PageHeader title="Estudiantes Morosos" breadcrumbs={[{ label: "Pagos", href: "/pagos" }, { label: "Morosos" }]} actions={<CurrencySwitch schoolId={schoolId} variant="header" />} />

      {yearSelect}

      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por nombre o cédula..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={gradeFilter} onValueChange={setGradeFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Grado" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los grados</SelectItem>
            {grades.map((g: any) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {delinquentError && (
        <div className="mb-4 rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Error al cargar morosos: {(delinquentError as any)?.message || "Error desconocido"}
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          {isLoading ? <div className="p-4"><Table><TableBody><TableSkeleton rows={5} columns={5} /></TableBody></Table></div> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Estudiante</TableHead>
                  <TableHead>Cédula</TableHead>
                  <TableHead>Grado</TableHead>
                  <TableHead>Sección</TableHead>
                  <TableHead>Conceptos Pendientes</TableHead>
                  <TableHead>Deuda Total ({currency})</TableHead>
                  <TableHead>Último Recordatorio</TableHead>
                  <TableHead className="w-20">Historial</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((d) => {
                  const e = enrollmentMap[d.studentId];
                  const fd = e?.students?.form_data as any;
                  const name = [fd?.primer_nombre, fd?.segundo_nombre, fd?.primer_apellido, fd?.segundo_apellido].filter(Boolean).join(" ");
                  const lastNotif = notifMap[d.studentId];
                  return (
                    <TableRow key={d.studentId}>
                      <TableCell className="font-medium">{name}</TableCell>
                      <TableCell>{e?.students?.document_id || "—"}</TableCell>
                      <TableCell>{e?.sections?.grade_level || "—"}</TableCell>
                      <TableCell>{sectionDisplayName(e?.sections) || "—"}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {d.concepts.slice(0, 3).map((c: any, i: number) => (
                            <Badge key={i} variant="outline" className="text-xs">{(c.payment_plan_concepts as any)?.payment_concepts?.name || "?"}</Badge>
                          ))}
                          {d.concepts.length > 3 && <Badge variant="secondary" className="text-xs">+{d.concepts.length - 3}</Badge>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-destructive font-bold flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" />{formatNumber(d.totalOwed)}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs">
                        {lastNotif ? (
                          <div>
                            <p>{new Date(lastNotif.sent_at).toLocaleDateString("es-VE")}</p>
                            <Badge variant={lastNotif.status === "sent" ? "default" : "destructive"} className="text-[10px]">{lastNotif.status === "sent" ? "Enviado" : "Fallido"}</Badge>
                          </div>
                        ) : <span className="text-muted-foreground">Nunca</span>}
                      </TableCell>
                      <TableCell>
                        <Button size="icon" variant="ghost" onClick={() => { setSelectedStudentId(d.studentId); setHistoryOpen(true); }}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {filtered.length === 0 && <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No hay estudiantes morosos</TableCell></TableRow>}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Notification History Dialog */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Mail className="h-5 w-5" />Historial de Recordatorios</DialogTitle></DialogHeader>
          {studentNotifs.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No se han enviado recordatorios para este estudiante.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {studentNotifs.map((n: any) => (
                <div key={n.id} className="border rounded-lg p-3 text-sm">
                  <div className="flex justify-between">
                    <span className="font-medium">{new Date(n.sent_at).toLocaleString("es-VE")}</span>
                    <Badge variant={n.status === "sent" ? "default" : "destructive"}>{n.status === "sent" ? "Enviado" : "Fallido"}</Badge>
                  </div>
                  <p className="text-muted-foreground text-xs mt-1">A: {n.email_sent_to}</p>
                  <p className="text-xs mt-1">Deuda: {n.total_owed_ves?.toLocaleString("es-VE", { minimumFractionDigits: 2 })} VES</p>
                  {n.error_message && <p className="text-destructive text-xs mt-1">{n.error_message}</p>}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
