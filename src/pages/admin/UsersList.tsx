import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Pencil, Trash2, Ban, CheckCircle, LogIn, X, KeyRound, Copy } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Pagination } from "@/components/ui/data-pagination";
import { supabase } from "@/integrations/supabase/client";
import { roleHomePath } from "@/lib/roleHome";
import { TableSkeleton } from "@/components/ui/loading-skeletons";
import { toast } from "sonner";
import { invokeEdgeFunction } from "@/lib/invokeEdgeFunction";
import {
  ROLE_LABELS,
  countActiveFilters,
  countBySchool,
  filterUsers,
  type ActivityFilter,
  type StatusFilter,
  type UserFilters,
  type UserRoleKey,
} from "@/lib/userFilters";
import { toAdminUserRow, type AdminUserEntry, type AdminUserRow } from "@/lib/adminUsersList";

/** The admin list functions are newer than the generated Supabase types. */
const adminRpc = supabase.rpc.bind(supabase) as unknown as <T>(
  fn: "admin_users_list",
  args: { _role: UserRoleKey },
) => PromiseLike<{ data: T | null; error: Error | null }>;

const ITEMS_PER_PAGE = 10;

const ALL_ROLES: UserRoleKey[] = ["school", "teacher", "representative"];
const ROLE_PLURAL: Record<UserRoleKey, string> = {
  school: "usuarios de colegio",
  teacher: "docentes",
  representative: "representantes",
};

type UserRole = UserRoleKey;
type SchoolUser = AdminUserRow;

interface School {
  id: string;
  name: string;
}

interface UserFormData {
  full_name: string;
  email: string;
  password: string;
  school_id: string;
}

export default function UsersList() {
  const navigate = useNavigate();
  const [schools, setSchools] = useState<School[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  // The list shows one role at a time: staff by default, no "all roles" option. Each role is
  // loaded once (the chosen one first, the others right after) so the selector can count every
  // role under the current filters and switching role is instant.
  const [roleFilter, setRoleFilter] = useState<UserRoleKey>("school");
  const [usersByRole, setUsersByRole] = useState<Record<UserRoleKey, SchoolUser[] | null>>({
    school: null,
    teacher: null,
    representative: null,
  });
  // A role's answer that arrives after a newer request for that same role is dropped.
  const loadGeneration = useRef<Record<UserRoleKey, number>>({ school: 0, teacher: 0, representative: 0 });
  const users = useMemo(() => usersByRole[roleFilter] ?? [], [usersByRole, roleFilter]);
  const loading = usersByRole[roleFilter] === null;
  const setUsers = (update: (rows: SchoolUser[]) => SchoolUser[]) =>
    setUsersByRole((prev) => ({
      school: prev.school && update(prev.school),
      teacher: prev.teacher && update(prev.teacher),
      representative: prev.representative && update(prev.representative),
    }));
  const [schoolFilter, setSchoolFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [formData, setFormData] = useState<UserFormData>({
    full_name: "",
    email: "",
    password: "",
    school_id: "",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isImpersonating, setIsImpersonating] = useState(false);
  const [resettingUserId, setResettingUserId] = useState<string | null>(null);
  const [resetResult, setResetResult] = useState<{
    email: string;
    password: string;
    email_sent: boolean;
    email_error: string | null;
  } | null>(null);

  const fetchRole = async (role: UserRoleKey) => {
    const generation = ++loadGeneration.current[role];
    try {
      // One call gathers accounts, profiles, emails, teacher records and families for the role
      // (admin only; supabase/migrations/20261215120000_admin_users_list.sql).
      const { data, error } = await adminRpc<AdminUserEntry[]>("admin_users_list", { _role: role });
      if (error) throw error;
      if (generation !== loadGeneration.current[role]) return;
      setUsersByRole((prev) => ({ ...prev, [role]: (data ?? []).map((entry) => toAdminUserRow(entry)) }));
    } catch (error) {
      if (generation !== loadGeneration.current[role]) return;
      console.error("Error fetching users:", error);
      toast.error(`Error al cargar ${ROLE_PLURAL[role]}`);
      setUsersByRole((prev) => ({ ...prev, [role]: prev[role] ?? [] }));
    }
  };

  /** Loads every role, the one on screen first. */
  const fetchUsers = () => {
    fetchRole(roleFilter);
    ALL_ROLES.filter((r) => r !== roleFilter).forEach((r) => fetchRole(r));
  };

  const fetchSchools = async () => {
    try {
      const { data, error } = await supabase
        .from("schools")
        .select("id, name")
        .order("name");

      if (error) throw error;
      setSchools(data || []);
    } catch (error) {
      console.error("Error fetching schools:", error);
    }
  };

  useEffect(() => {
    fetchSchools();
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on open
  }, []);

  const handleOpenDialog = (user?: SchoolUser) => {
    if (user) {
      setIsEditing(true);
      setEditingUserId(user.user_id);
      setFormData({
        full_name: user.full_name,
        email: user.email,
        password: "",
        school_id: user.school_id || "",
      });
    } else {
      setIsEditing(false);
      setEditingUserId(null);
      setFormData({
        full_name: "",
        email: "",
        password: "",
        school_id: "",
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setIsEditing(false);
    setEditingUserId(null);
    setFormData({
      full_name: "",
      email: "",
      password: "",
      school_id: "",
    });
  };

  const handleSubmit = async () => {
    if (!formData.full_name || !formData.email) {
      toast.error("Por favor complete todos los campos requeridos");
      return;
    }

    if (!isEditing && !formData.password) {
      toast.error("La contraseña es requerida para nuevos usuarios");
      return;
    }

    setIsSaving(true);
    try {
      if (isEditing && editingUserId) {
        // El nombre va por la función: la RLS de profiles no deja al admin escribir perfiles ajenos
        // (un update directo no daba error pero no cambiaba nada).
        await invokeEdgeFunction(
          "admin-user-actions",
          { action: "update_name", user_id: editingUserId, full_name: formData.full_name },
          "No se pudo guardar el nombre",
        );

        // Update school assignment
        const { error: roleError } = await supabase
          .from("user_roles")
          .update({ school_id: formData.school_id || null })
          .eq("user_id", editingUserId)
          .eq("role", "school");

        if (roleError) throw roleError;

        // Update password if provided
        if (formData.password) {
          await invokeEdgeFunction(
            "update-user-password",
            { user_id: editingUserId, new_password: formData.password },
            "No se pudo cambiar la contraseña",
          );
        }

        toast.success("Usuario actualizado correctamente");
      } else {
        // Create new user via edge function
        const data = await invokeEdgeFunction<{
          user?: { id?: string };
          email_sent?: boolean;
          email_error?: string | null;
        }>(
          "create-admin-user",
          {
            email: formData.email,
            password: formData.password,
            full_name: formData.full_name,
            role: "school",
            school_id: formData.school_id || null,
          },
          "No se pudo crear el usuario",
        );

        // Update the school assignment if provided
        if (formData.school_id && data?.user?.id) {
          await supabase
            .from("user_roles")
            .update({ school_id: formData.school_id })
            .eq("user_id", data.user.id);
        }

        if (data?.email_sent) {
          toast.success(`Usuario creado. Se envió el correo de bienvenida a ${formData.email}`);
        } else {
          toast.warning(
            `Usuario creado, pero no se pudo enviar el correo de bienvenida${data?.email_error ? `: ${data.email_error}` : ""}. Use el botón de la llave para reenviarlo.`
          );
        }
      }

      handleCloseDialog();
      fetchUsers();
    } catch (error: any) {
      console.error("Error saving user:", error);
      toast.error(error?.message ? `Error al guardar el usuario: ${error.message}` : "Error al guardar el usuario");
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetAndWelcome = async (userId: string) => {
    setResettingUserId(userId);
    try {
      const data = await invokeEdgeFunction<{
        email: string;
        password: string;
        email_sent?: boolean;
        email_error?: string | null;
      }>("admin-user-actions", { action: "reset_and_welcome", user_id: userId }, "Error al restablecer la contraseña");
      setResetResult({
        email: data.email,
        password: data.password,
        email_sent: !!data.email_sent,
        email_error: data.email_error ?? null,
      });
    } catch (error: any) {
      console.error("Error resetting password:", error);
      toast.error(error?.message || "Error al restablecer la contraseña");
    } finally {
      setResettingUserId(null);
    }
  };

  const handleDelete = async (userId: string) => {
    try {
      // Delete via edge function (requires admin privileges)
      const { error } = await supabase.functions.invoke("delete-user", {
        body: { user_id: userId },
      });

      if (error) throw error;

      setUsers((rows) => rows.filter((user) => user.user_id !== userId));
      toast.success("Usuario eliminado correctamente");
    } catch (error) {
      console.error("Error deleting user:", error);
      toast.error("Error al eliminar el usuario");
    }
  };

  const handleSuspendToggle = async (userId: string, currentlySuspended: boolean) => {
    try {
      const { data, error } = await supabase.functions.invoke("suspend-user", {
        body: { user_id: userId, suspend: !currentlySuspended },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setUsers((rows) => rows.map((user) =>
        user.user_id === userId
          ? { ...user, is_suspended: !currentlySuspended }
          : user
      ));
      
      toast.success(
        currentlySuspended
          ? "Usuario reactivado correctamente"
          : "Usuario suspendido correctamente"
      );
    } catch (error: any) {
      console.error("Error toggling suspension:", error);
      toast.error(error.message || "Error al cambiar el estado del usuario");
    }
  };

  const handleImpersonate = async (userId: string, userName: string, role: UserRole) => {
    if (isImpersonating) return;

    setIsImpersonating(true);
    toast.info(`Iniciando sesión como ${userName}...`);

    try {
      const data = await invokeEdgeFunction<{
        role?: string;
        session?: { access_token: string; refresh_token: string };
      }>("impersonate-user", { user_id: userId }, "Error al iniciar sesión como usuario");

      if (data?.session) {
        const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });

        if (sessionError) throw sessionError;
        if (!sessionData.session) throw new Error("No se pudo establecer la sesión");

        const targetRole = (data.role as UserRole) || role;
        const redirectTo = roleHomePath(targetRole === "school" || targetRole === "teacher" || targetRole === "representative" ? targetRole : null);

        toast.success(`Sesión iniciada como ${userName}`);
        setTimeout(() => {
          window.location.href = redirectTo;
        }, 100);
      } else {
        throw new Error("No se recibió la sesión del servidor");
      }
    } catch (error: any) {
      console.error("Error impersonating user:", error);
      toast.error(error.message || "Error al iniciar sesión como usuario");
      setIsImpersonating(false);
    }
  };

  const filters: UserFilters = useMemo(
    () => ({ search: searchTerm, role: roleFilter, school: schoolFilter, status: statusFilter, activity: activityFilter }),
    [searchTerm, roleFilter, schoolFilter, statusFilter, activityFilter],
  );

  const filteredUsers = useMemo(() => filterUsers(users, filters), [users, filters]);

  // The role is a required choice, not a filter: it does not count as an active filter.
  const activeFilterCount = countActiveFilters({ ...filters, role: "all" });

  // Counts follow the other filters: "Representante (2)" means 2 representatives under the
  // institution, status, activity and search chosen now.
  const roleCounts = useMemo(() => {
    const counts = {} as Record<UserRoleKey, number | null>;
    ALL_ROLES.forEach((role) => {
      const rows = usersByRole[role];
      counts[role] = rows ? filterUsers(rows, { ...filters, role }).length : null;
    });
    return counts;
  }, [usersByRole, filters]);
  const roleOption = (role: UserRoleKey) =>
    `${ROLE_LABELS[role]}${roleCounts[role] === null ? " (…)" : ` (${roleCounts[role]})`}`;

  // Institution counts follow the role and the other filters, not the institution chosen.
  const schoolCounts = useMemo(
    () => countBySchool(filterUsers(users, { ...filters, school: "all" })),
    [users, filters],
  );
  const schoolCount = (key: string) => (loading ? "" : ` (${schoolCounts[key] ?? 0})`);

  const clearFilters = () => {
    setSearchTerm("");
    setSchoolFilter("all");
    setStatusFilter("all");
    setActivityFilter("all");
  };

  // Reset to page 1 when any filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, roleFilter, schoolFilter, statusFilter, activityFilter]);

  // Calculate pagination
  const totalPages = Math.ceil(filteredUsers.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedUsers = filteredUsers.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  return (
    <DashboardLayout>
      <PageHeader
        title="Usuarios"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Usuarios" },
        ]}
      />

      <div className="bg-card rounded-xl shadow-sm border">
        {/* Toolbar */}
        <div className="p-5 border-b space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button onClick={() => handleOpenDialog()} className="shadow-sm">
              <Plus className="h-4 w-4 mr-2" />
              Agregar Usuario
            </Button>

            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nombre, email, colegio o rol..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-muted/50 border-0 focus-visible:bg-background focus-visible:ring-1"
              />
            </div>
          </div>

          {/* Filtros */}
          <div className="flex flex-wrap items-center gap-2">
            <Select value={roleFilter} onValueChange={(v) => setRoleFilter(v as UserRoleKey)}>
              <SelectTrigger className="w-[200px] h-9" aria-label="Rol"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="school">{roleOption("school")}</SelectItem>
                <SelectItem value="teacher">{roleOption("teacher")}</SelectItem>
                <SelectItem value="representative">{roleOption("representative")}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={schoolFilter} onValueChange={setSchoolFilter}>
              <SelectTrigger className="w-[220px] h-9" aria-label="Institución"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las instituciones{schoolCount("all")}</SelectItem>
                <SelectItem value="none">Sin institución{schoolCount("none")}</SelectItem>
                {schools.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}{schoolCount(s.id)}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
              <SelectTrigger className="w-[170px] h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Activos y suspendidos</SelectItem>
                <SelectItem value="active">Solo activos</SelectItem>
                <SelectItem value="suspended">Solo suspendidos</SelectItem>
              </SelectContent>
            </Select>

            <Select value={activityFilter} onValueChange={(v) => setActivityFilter(v as ActivityFilter)}>
              <SelectTrigger className="w-[220px] h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Cualquier actividad</SelectItem>
                <SelectItem value="never">Nunca ha ingresado</SelectItem>
                <SelectItem value="recent">Ingresó en los últimos 30 días</SelectItem>
                <SelectItem value="dormant">Sin ingresar hace más de 90 días</SelectItem>
              </SelectContent>
            </Select>

            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" className="h-9" onClick={clearFilters}>
                <X className="h-4 w-4 mr-1" />
                Limpiar filtros ({activeFilterCount})
              </Button>
            )}

            <span className="ml-auto text-sm text-muted-foreground">
              {loading
                ? "Cargando usuarios..."
                : activeFilterCount > 0
                  ? `${filteredUsers.length} de ${users.length} ${ROLE_PLURAL[roleFilter]}`
                  : `${users.length} ${ROLE_PLURAL[roleFilter]}`}
            </span>
          </div>
        </div>

        {/* Table */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Institución</TableHead>
              <TableHead className="text-center">Inicios de sesión</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableSkeleton rows={6} columns={6} />
            ) : paginatedUsers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  {activeFilterCount > 0 ? (
                    <div className="space-y-2">
                      <p>Ningún usuario coincide con los filtros aplicados</p>
                      <Button variant="outline" size="sm" onClick={clearFilters}>
                        <X className="h-4 w-4 mr-1" />
                        Limpiar filtros
                      </Button>
                    </div>
                  ) : (
                    "No hay usuarios registrados. ¡Crea el primero!"
                  )}
                </TableCell>
              </TableRow>
            ) : (
              paginatedUsers.map((user) => {
                const roleLabel = ROLE_LABELS[user.role];
                const roleBadgeClass =
                  user.role === "school"
                    ? "bg-primary/10 text-primary hover:bg-primary/20"
                    : user.role === "teacher"
                    ? "bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20"
                    : "bg-amber-500/10 text-amber-700 hover:bg-amber-500/20";
                return (
                <TableRow key={user.id} className={user.is_suspended ? "opacity-60 bg-muted/30" : ""}>
                  <TableCell className="font-medium max-w-xs truncate">
                    <div className="flex items-center gap-2">
                      {user.full_name}
                      {user.is_suspended && (
                        <Badge variant="destructive" className="text-xs">
                          Suspendido
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <Badge className={roleBadgeClass}>{roleLabel}</Badge>
                  </TableCell>
                  <TableCell>{user.school_name || "—"}</TableCell>
                  <TableCell className="text-center">
                    <span
                      className="font-medium tabular-nums"
                      title={user.last_login_at ? `Último: ${new Date(user.last_login_at).toLocaleString("es-VE")}` : "Sin inicios registrados"}
                    >
                      {user.login_count ?? 0}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Iniciar sesión como este usuario"
                        onClick={() => handleImpersonate(user.user_id, user.full_name, user.role)}
                        disabled={user.is_suspended || isImpersonating}
                      >
                        <LogIn className="h-4 w-4 text-primary" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title={user.is_suspended ? "Reactivar usuario" : "Suspender usuario"}
                        onClick={() => handleSuspendToggle(user.user_id, user.is_suspended)}
                      >
                        {user.is_suspended ? (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        ) : (
                          <Ban className="h-4 w-4 text-orange-500" />
                        )}
                      </Button>
                      {user.role === "school" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Editar"
                        onClick={() => handleOpenDialog(user)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      )}
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Nueva contraseña y reenviar bienvenida"
                            disabled={!user.email || resettingUserId === user.user_id}
                          >
                            <KeyRound className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>¿Restablecer contraseña y reenviar bienvenida?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Se generará una contraseña nueva para "{user.full_name}" y se enviará el
                              correo de bienvenida con las credenciales a {user.email}. La contraseña
                              actual dejará de funcionar.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleResetAndWelcome(user.user_id)}>
                              Restablecer y enviar
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" title="Eliminar">
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>¿Eliminar usuario?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Esta acción no se puede deshacer. Se eliminará permanentemente
                              el usuario "{user.full_name}" y todos sus datos asociados.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDelete(user.user_id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Eliminar
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </TableCell>
                </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        {/* Pagination */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          totalItems={filteredUsers.length}
          itemsPerPage={ITEMS_PER_PAGE}
        />
      </div>

      {/* User Form Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="bg-primary text-primary-foreground -m-6 mb-0 p-4 rounded-t-lg">
              {isEditing ? "Editar Usuario" : "Nuevo Usuario"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Nombre del usuario</Label>
                <Input
                  id="full_name"
                  placeholder="Nombre del usuario"
                  value={formData.full_name}
                  onChange={(e) =>
                    setFormData({ ...formData, full_name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Correo electrónico del usuario</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="Correo electrónico del usuario"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  disabled={isEditing}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="school_id">Institución</Label>
                <Select
                  value={formData.school_id || "__none__"}
                  onValueChange={(value) =>
                    setFormData({ ...formData, school_id: value === "__none__" ? "" : value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar institución" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Sin asignar</SelectItem>
                    {schools.map((school) => (
                      <SelectItem key={school.id} value={school.id}>
                        {school.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">
                  Contraseña {isEditing && "(dejar vacío para mantener)"}
                </Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Contraseña"
                  value={formData.password}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={handleCloseDialog}>
              Cancelar
            </Button>
            <Button onClick={handleSubmit} disabled={isSaving}>
              {isSaving ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Resultado de restablecer contraseña */}
      <Dialog open={!!resetResult} onOpenChange={(open) => !open && setResetResult(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Contraseña restablecida</DialogTitle>
          </DialogHeader>
          {resetResult && (
            <div className="space-y-4 py-2 text-sm">
              {resetResult.email_sent ? (
                <p>
                  Se envió el correo de bienvenida a <strong>{resetResult.email}</strong>.
                </p>
              ) : (
                <p className="text-destructive">
                  La contraseña se cambió, pero no se pudo enviar el correo
                  {resetResult.email_error ? ` (${resetResult.email_error})` : ""}. Compártala con el
                  usuario por otro medio.
                </p>
              )}
              <div className="rounded-lg bg-muted p-3 space-y-1">
                <p className="text-muted-foreground">Usuario</p>
                <p className="font-medium">{resetResult.email}</p>
                <p className="text-muted-foreground pt-2">Contraseña nueva</p>
                <div className="flex items-center gap-2">
                  <code className="font-mono font-semibold">{resetResult.password}</code>
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Copiar contraseña"
                    onClick={() => {
                      navigator.clipboard
                        .writeText(resetResult.password)
                        .then(() => toast.success("Contraseña copiada"))
                        .catch(() => toast.error("No se pudo copiar"));
                    }}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setResetResult(null)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
