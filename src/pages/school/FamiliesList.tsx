import { useState, useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MetricCard } from "@/components/dashboard/MetricCard";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Pagination } from "@/components/ui/data-pagination";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Eye, Users, UserPlus, Info, Trash2, GraduationCap, UserCheck, KeyRound, Search, ChevronDown, X, UsersRound, Mail, Lock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { useSchoolId } from "@/hooks/useSchoolId";
import { useSchoolModules } from "@/hooks/useSchoolModules";
import { useToast } from "@/hooks/use-toast";
import { AddFamilyModal } from "@/components/families/AddFamilyModal";
import { ViewFamilyModal } from "@/components/families/ViewFamilyModal";
import { ChangePasswordModal } from "@/components/families/ChangePasswordModal";
import FamilyGradeAccessDialog from "@/components/families/FamilyGradeAccessDialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { invokeEdgeFunction } from "@/lib/invokeEdgeFunction";
import { useSchoolFamiliesEmails, useSchoolFamiliesList } from "@/hooks/useSchoolFamiliesList";
import {
  familyListName,
  filterFamilyRows,
  hasActiveFamilyFilters,
  type FamilyListFilters,
  type FamilyListRow,
  type FamilyStatusFilter,
} from "@/lib/families/familyListRows";

type FamilyWithEmail = FamilyListRow & { email: string };

const ITEMS_PER_PAGE = 10;
const EMPTY_FILTERS: FamilyListFilters = { name: "", email: "", status: "all" };

export default function FamiliesList() {
  const { schoolId, isLoading: schoolLoading } = useSchoolId();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  
  const [currentPage, setCurrentPage] = useState(1);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectedFamilyId, setSelectedFamilyId] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [familyToDelete, setFamilyToDelete] = useState<FamilyWithEmail | null>(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordFamily, setPasswordFamily] = useState<FamilyWithEmail | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [filters, setFilters] = useState<FamilyListFilters>(EMPTY_FILTERS);
  const [resendDialogOpen, setResendDialogOpen] = useState(false);
  const [resendFamily, setResendFamily] = useState<FamilyWithEmail | null>(null);
  const [gradeAccessFamily, setGradeAccessFamily] = useState<FamilyWithEmail | null>(null);
  const { isActive: isModuleActive } = useSchoolModules();
  const hasGrades = isModuleActive("grades");

  // Every family of the school: the search covers all of them, not only the visible page.
  const { data: allFamilies, isLoading } = useSchoolFamiliesList(schoolId);
  const { data: emails = {}, isLoading: emailsLoading } = useSchoolFamiliesEmails(schoolId, allFamilies);

  const globalCounts = useMemo(() => {
    if (!allFamilies) return undefined;
    return {
      families: allFamilies.length,
      representatives: allFamilies.reduce((sum, f) => sum + f.repsCount, 0),
      students: allFamilies.reduce((sum, f) => sum + f.studentsCount, 0),
    };
  }, [allFamilies]);

  const filteredFamilies = useMemo(
    () => filterFamilyRows(allFamilies ?? [], filters, emails),
    [allFamilies, filters, emails],
  );

  const totalPages = Math.max(1, Math.ceil(filteredFamilies.length / ITEMS_PER_PAGE));
  const page = Math.min(currentPage, totalPages);
  const pageFamilies: FamilyWithEmail[] = useMemo(
    () =>
      filteredFamilies
        .slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE)
        .map((f) => ({ ...f, email: emails[f.user_id] || (emailsLoading ? "Cargando..." : "Sin correo") })),
    [filteredFamilies, page, emails, emailsLoading],
  );

  const hasActiveFilters = hasActiveFamilyFilters(filters);

  const updateFilters = (patch: Partial<FamilyListFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setCurrentPage(1);
  };

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setCurrentPage(1);
  };

  // Suspend/activate family mutation
  const toggleSuspendMutation = useMutation({
    mutationFn: async ({ familyId, suspend }: { familyId: string; suspend: boolean }) => {
      const { error } = await supabase
        .from("families")
        .update({ is_suspended: suspend })
        .eq("id", familyId);
      if (error) throw error;
    },
    onSuccess: (_, { suspend }) => {
      queryClient.invalidateQueries({ queryKey: ["families"] });
      toast({
        title: suspend ? "Familia suspendida" : "Familia activada",
        description: suspend 
          ? "La familia ya no podrá iniciar sesión" 
          : "La familia puede iniciar sesión nuevamente",
      });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "No se pudo actualizar el estado de la familia" });
    },
  });

  // Delete family mutation
  const deleteFamilyMutation = useMutation({
    mutationFn: async (familyId: string) => {
      await supabase.from("family_schools").delete().eq("family_id", familyId);
      const { error } = await supabase.from("families").delete().eq("id", familyId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["families"] });
      toast({ title: "Familia eliminada", description: "La familia ha sido eliminada exitosamente" });
      setDeleteDialogOpen(false);
      setFamilyToDelete(null);
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "No se pudo eliminar la familia" });
    },
  });

  const handleViewFamily = (familyId: string) => {
    setSelectedFamilyId(familyId);
    setViewModalOpen(true);
  };

  // Resend welcome email mutation
  const resendEmailMutation = useMutation({
    mutationFn: async (familyId: string) => {
      return invokeEdgeFunction<{ message: string; email_sent?: boolean }>(
        "resend-welcome-email",
        { family_id: familyId, target_type: "family" },
        "No se pudo reenviar el correo",
      );
    },
    onSuccess: (data) => {
      // When the email fails the password was still changed: the message carries the new one.
      const emailFailed = data.email_sent === false;
      toast({
        variant: emailFailed ? "destructive" : "default",
        title: emailFailed ? "Contraseña cambiada, correo no enviado" : "Correo enviado",
        description: data.message,
        duration: emailFailed ? 60000 : undefined,
      });
      setResendDialogOpen(false);
      setResendFamily(null);
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "No se pudo reenviar el correo",
      });
    },
  });

  if (schoolLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Cargando...</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <PageHeader
        title="Familia"
        breadcrumbs={[
          { label: "Dashboard", href: "/school/dashboard" },
          { label: "Familia" },
        ]}
      />

      {/* Global Counters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <MetricCard
          title="Familias Registradas"
          value={globalCounts?.families ?? "..."}
          icon={<UsersRound className="h-10 w-10" />}
          variant="orange"
        />
        <MetricCard
          title="Representantes Totales"
          value={globalCounts?.representatives ?? "..."}
          icon={<UserCheck className="h-10 w-10" />}
          variant="blue"
        />
        <MetricCard
          title="Estudiantes Totales"
          value={globalCounts?.students ?? "..."}
          icon={<GraduationCap className="h-10 w-10" />}
          variant="green"
        />
      </div>

      <div className="bg-card rounded-lg shadow-sm border p-6">
        <div className="flex items-center justify-between mb-6">
          <Button onClick={() => setAddModalOpen(true)}>
            <UserPlus className="h-4 w-4 mr-2" />
            Agregar Familia
          </Button>
          <h2 className="text-lg font-semibold">Familia</h2>
        </div>

        <Alert className="mb-6 border-primary/20 bg-primary/5">
          <Info className="h-4 w-4 text-primary" />
          <AlertDescription className="text-muted-foreground">
            Vamos a comenzar a agregar las familias que serán parte de la institución.
          </AlertDescription>
        </Alert>

        {/* Advanced Search */}
        <Collapsible open={searchOpen} onOpenChange={setSearchOpen} className="mb-4">
          <div className="flex items-center justify-between">
            <CollapsibleTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2">
                <Search className="h-4 w-4" />
                Búsqueda Avanzada
                <ChevronDown className={`h-4 w-4 transition-transform ${searchOpen ? "rotate-180" : ""}`} />
              </Button>
            </CollapsibleTrigger>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-muted-foreground">
                <X className="h-3 w-3" />
                Limpiar filtros
              </Button>
            )}
          </div>
          <CollapsibleContent className="mt-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg border">
              <div>
                <label className="text-sm font-medium text-muted-foreground mb-1.5 block">Nombre de familia</label>
                <Input
                  placeholder="Apellidos o nombre de un miembro..."
                  value={filters.name}
                  onChange={(e) => updateFilters({ name: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground mb-1.5 block">Correo electrónico</label>
                <Input
                  placeholder="Buscar por email..."
                  value={filters.email}
                  onChange={(e) => updateFilters({ email: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground mb-1.5 block">Estado</label>
                <Select value={filters.status} onValueChange={(v) => updateFilters({ status: v as FamilyStatusFilter })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="active">Activos</SelectItem>
                    <SelectItem value="suspended">Suspendidos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <p className="text-muted-foreground">Cargando familias...</p>
          </div>
        ) : filteredFamilies.length === 0 ? (
          <div className="text-center py-8">
            <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">
              {hasActiveFilters ? "No se encontraron familias con los filtros aplicados" : "No hay familias registradas"}
            </p>
            {!hasActiveFilters && (
              <Button className="mt-4" onClick={() => setAddModalOpen(true)}>
                <UserPlus className="h-4 w-4 mr-2" />
                Agregar primera familia
              </Button>
            )}
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Acciones</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Email</TableHead>
                   <TableHead>Representantes</TableHead>
                  <TableHead>Estudiantes</TableHead>
                  <TableHead>Miembros</TableHead>
                  <TableHead>Activo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageFamilies.map((family) => (
                  <TableRow key={family.id}>
                    <TableCell>
                      <TooltipProvider delayDuration={200}>
                        <div className="flex items-center gap-0.5">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleViewFamily(family.id)}>
                                <Eye className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Ver familia</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(`/registros/familias/${family.id}/representante/nuevo`)}>
                                <UserCheck className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Agregar Representante</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(`/registros/familias/${family.id}/estudiante/nuevo`)}>
                                <GraduationCap className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Agregar Estudiante</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setPasswordFamily(family); setPasswordModalOpen(true); }}>
                                <KeyRound className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Cambiar contraseña</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => { setResendFamily(family); setResendDialogOpen(true); }}
                              >
                                <Mail className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Reenviar correo de bienvenida</TooltipContent>
                          </Tooltip>
                          {family.studentsCount > 0 && hasGrades && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => setGradeAccessFamily(family)}
                                >
                                  <Lock className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Acceso a notas y boletas</TooltipContent>
                            </Tooltip>
                          )}
                          {!family.hasMembers && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                  onClick={() => {
                                    setFamilyToDelete(family);
                                    setDeleteDialogOpen(true);
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Eliminar familia</TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </TooltipProvider>
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate">
                      {familyListName(family)}
                    </TableCell>
                    <TableCell>{family.email}</TableCell>
                    <TableCell>
                      <div className="space-y-0.5">
                        {family.representativeNames && family.representativeNames.length > 0 ? (
                          family.representativeNames.map((name, i) => (
                            <p key={i} className="text-sm">{name}</p>
                          ))
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-0.5">
                        {family.studentNames && family.studentNames.length > 0 ? (
                          family.studentNames.map((name, i) => (
                            <p key={i} className="text-sm">{name}</p>
                          ))
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm text-muted-foreground whitespace-nowrap">
                        <span className="font-medium text-foreground">{family.repsCount}</span> {family.repsCount === 1 ? "rep." : "reps."} / <span className="font-medium text-foreground">{family.studentsCount}</span> {family.studentsCount === 1 ? "est." : "ests."}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={family.is_suspended ? "destructive" : "default"}
                        className={
                          family.is_suspended
                            ? "bg-destructive text-destructive-foreground"
                            : "bg-emerald-500 text-white hover:bg-emerald-600"
                        }
                      >
                        {family.is_suspended ? "Suspendido" : "Activo"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="mt-4 flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {`Mostrando ${(page - 1) * ITEMS_PER_PAGE + 1} a ${Math.min(page * ITEMS_PER_PAGE, filteredFamilies.length)} de ${filteredFamilies.length} ${hasActiveFilters ? "resultado(s)" : "familias"}`}
              </p>
              {totalPages > 1 && (
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                  totalItems={filteredFamilies.length}
                  itemsPerPage={ITEMS_PER_PAGE}
                />
              )}
            </div>
          </>
        )}
      </div>

      <AddFamilyModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        schoolId={schoolId || ""}
      />

      {selectedFamilyId && (
        <ViewFamilyModal
          open={viewModalOpen}
          onClose={() => {
            setViewModalOpen(false);
            setSelectedFamilyId(null);
          }}
          familyId={selectedFamilyId}
          schoolId={schoolId || ""}
          onSuspendToggle={(suspend) => 
            toggleSuspendMutation.mutate({ familyId: selectedFamilyId, suspend })
          }
        />
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar familia?</AlertDialogTitle>
            <AlertDialogDescription>
              Estás a punto de eliminar la familia <strong>{familyToDelete ? familyListName(familyToDelete) : ""}</strong>. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => familyToDelete && deleteFamilyMutation.mutate(familyToDelete.id)}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {gradeAccessFamily && (
        <FamilyGradeAccessDialog
          open={!!gradeAccessFamily}
          onOpenChange={(open) => !open && setGradeAccessFamily(null)}
          schoolId={schoolId}
          familyName={familyListName(gradeAccessFamily)}
          students={gradeAccessFamily.students || []}
        />
      )}

      {passwordFamily && (
        <ChangePasswordModal
          open={passwordModalOpen}
          onClose={() => { setPasswordModalOpen(false); setPasswordFamily(null); }}
          familyId={passwordFamily.id}
          familyName={familyListName(passwordFamily)}
        />
      )}

      <AlertDialog open={resendDialogOpen} onOpenChange={setResendDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Reenviar correo de bienvenida?</AlertDialogTitle>
            <AlertDialogDescription>
              Se generará una <strong>nueva contraseña</strong> para la familia <strong>{resendFamily ? familyListName(resendFamily) : ""}</strong> ({resendFamily?.email}) y se enviará un correo con las nuevas credenciales de acceso. La contraseña anterior dejará de funcionar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={resendEmailMutation.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => resendFamily && resendEmailMutation.mutate(resendFamily.id)}
              disabled={resendEmailMutation.isPending}
            >
              {resendEmailMutation.isPending ? "Enviando..." : "Enviar correo"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
