import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { EnrollmentBySectionChart } from "@/components/dashboard/EnrollmentBySectionChart";
import { GrowthByYearChart } from "@/components/dashboard/GrowthByYearChart";
import { GradeLevelDistributionChart } from "@/components/dashboard/GradeLevelDistributionChart";
import { TeacherWorkloadChart } from "@/components/dashboard/TeacherWorkloadChart";
import { EnrollmentTypeChart } from "@/components/dashboard/EnrollmentTypeChart";
import { PendingItemsCard } from "@/components/dashboard/PendingItemsCard";
import { Users, UserCheck, GraduationCap, UsersRound, BookOpen, UserPlus, ClipboardList } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSchoolId } from "@/hooks/useSchoolId";
import { useSchoolData } from "@/hooks/useSchoolData";
import { useSchoolModules } from "@/hooks/useSchoolModules";
import { isRequirementMet, TEACHING_MODULES } from "@/lib/modules/moduleRequirement";
import { useQuery } from "@tanstack/react-query";
import { ModuleDemoNotice } from "@/components/modules/ModuleDemoNotice";

/** Sample teacher/área figures shown when the school has no module that uses teachers. */
const DEMO_METRICS = { activeTeachers: 24, totalTeachers: 26, subjects: 18, assignedSubjects: 42 };

export default function SchoolDashboard() {
  const { schoolId } = useSchoolId();
  const { school } = useSchoolData();
  const { isActive: isModuleActive, isResolved: modulesResolved } = useSchoolModules();
  const hasTeaching = isRequirementMet(TEACHING_MODULES, isModuleActive);
  // Without Notas, Aula Virtual or Asistencias the teacher blocks show sample data (a demo).
  // Only once the modules are known, never while loading or after a failed lookup.
  const showTeachingDemo = modulesResolved && !hasTeaching;
  const teachingDemoNotice = showTeachingDemo ? <ModuleDemoNotice module="grades" label="Desbloquear" /> : undefined;

  // Get active school year
  const { data: activeSchoolYear } = useQuery({
    queryKey: ["active-school-year", schoolId, "id"],
    queryFn: async () => {
      const { data } = await supabase
        .from("school_years")
        .select("id")
        .eq("school_id", schoolId!)
        .eq("is_active", true)
        .maybeSingle();
      return data;
    },
    enabled: !!schoolId,
  });

  // Enrolled students (in active school year)
  const freshOpts = {
    staleTime: 30_000,
    refetchOnMount: "always" as const,
  };

  const { data: enrolledStudents = 0, isLoading: l1 } = useQuery({
    queryKey: ["metric-enrolled", schoolId, activeSchoolYear?.id],
    queryFn: async () => {
      const { data, count } = await supabase
        .from("enrollments")
        .select("id", { count: "exact" })
        .eq("school_id", schoolId!)
        .eq("school_year_id", activeSchoolYear!.id);
      return count ?? data?.length ?? 0;
    },
    enabled: !!schoolId && !!activeSchoolYear?.id,
    ...freshOpts,
  });

  // Total students in system (via student_schools)
  const { data: totalStudents = 0, isLoading: l2 } = useQuery({
    queryKey: ["metric-total-students", schoolId],
    queryFn: async () => {
      const { data, count } = await supabase
        .from("student_schools")
        .select("student_id", { count: "exact" })
        .eq("school_id", schoolId!);
      return count ?? data?.length ?? 0;
    },
    enabled: !!schoolId,
    ...freshOpts,
  });

  // Active teachers (not suspended)
  const { data: activeTeachers = 0, isLoading: l3 } = useQuery({
    queryKey: ["metric-active-teachers", schoolId],
    queryFn: async () => {
      const { data, count } = await supabase
        .from("teachers")
        .select("id", { count: "exact" })
        .eq("school_id", schoolId!)
        .eq("is_suspended", false);
      return count ?? data?.length ?? 0;
    },
    enabled: !!schoolId && !showTeachingDemo,
    ...freshOpts,
  });

  // Total teachers
  const { data: totalTeachers = 0, isLoading: l4 } = useQuery({
    queryKey: ["metric-total-teachers", schoolId],
    queryFn: async () => {
      const { data, count } = await supabase
        .from("teachers")
        .select("id", { count: "exact" })
        .eq("school_id", schoolId!);
      return count ?? data?.length ?? 0;
    },
    enabled: !!schoolId && !showTeachingDemo,
    ...freshOpts,
  });

  // Families (only those whose user has the 'representative' role)
  const { data: familiesCount = 0, isLoading: l5 } = useQuery({
    queryKey: ["metric-families", schoolId],
    queryFn: async () => {
      // Get family_ids linked to this school
      const { data: fsRows } = await supabase
        .from("family_schools")
        .select("family_id")
        .eq("school_id", schoolId!);
      if (!fsRows || fsRows.length === 0) return 0;

      const familyIds = fsRows.map((r) => r.family_id);

      // Get user_ids for those families
      const { data: families } = await supabase
        .from("families")
        .select("user_id")
        .in("id", familyIds);
      if (!families || families.length === 0) return 0;

      const userIds = families.map((f) => f.user_id);

      // Filter only users with 'representative' role
      const { data: repRoles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "representative")
        .in("user_id", userIds);

      return repRoles?.length ?? 0;
    },
    enabled: !!schoolId,
    ...freshOpts,
  });

  // Subjects (not suspended)
  const { data: subjectsCount = 0, isLoading: l6 } = useQuery({
    queryKey: ["metric-subjects", schoolId],
    queryFn: async () => {
      const { data, count } = await supabase
        .from("school_subjects")
        .select("id", { count: "exact" })
        .eq("school_id", schoolId!)
        .eq("is_suspended", false);
      return count ?? data?.length ?? 0;
    },
    enabled: !!schoolId && !showTeachingDemo,
    ...freshOpts,
  });

  // Assigned subjects in active school year
  const { data: assignedSubjects = 0, isLoading: l7 } = useQuery({
    queryKey: ["metric-assigned-subjects", schoolId, activeSchoolYear?.id],
    queryFn: async () => {
      const { data, count } = await supabase
        .from("subject_teacher_assignments")
        .select("id", { count: "exact" })
        .eq("school_id", schoolId!)
        .eq("school_year_id", activeSchoolYear!.id)
        .eq("is_suspended", false);
      return count ?? data?.length ?? 0;
    },
    enabled: !!schoolId && !!activeSchoolYear?.id && !showTeachingDemo,
    ...freshOpts,
  });

  const loading = l1 || l2 || l5 || (!showTeachingDemo && (l3 || l4 || l6 || l7));
  const teachers = showTeachingDemo
    ? DEMO_METRICS
    : { activeTeachers, totalTeachers, subjects: subjectsCount, assignedSubjects };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="bg-card rounded-lg p-5 shadow-sm border border-border/60">
          <h1 className="text-2xl font-bold text-foreground">
            Panel de Control Institucional
          </h1>
          {school?.name && (
            <p className="text-primary font-medium mt-0.5">{school.name}</p>
          )}
          <p className="text-sm text-muted-foreground mt-2">
            Este panel centraliza los indicadores clave de su institución educativa. Consulte las métricas de inscripción,
            personal docente y distribución académica. Utilice el menú lateral para acceder a la gestión de familias,
            inscripciones, configuración curricular y demás módulos administrativos.
          </p>
        </div>

        {/* Metrics Grid - First Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Estudiantes Inscritos"
            value={loading ? "..." : enrolledStudents}
            icon={<GraduationCap className="h-10 w-10" />}
            variant="blue"
          />
          <MetricCard
            title="Docentes Activos"
            subtitle={`${teachers.totalTeachers} registrados`}
            value={loading ? "..." : teachers.activeTeachers}
            icon={<UserCheck className="h-10 w-10" />}
            variant="cyan"
            footer={teachingDemoNotice}
          />
          <MetricCard
            title="Familias"
            value={loading ? "..." : familiesCount}
            icon={<UsersRound className="h-10 w-10" />}
            variant="orange"
          />
          <MetricCard
            title="Áreas"
            value={loading ? "..." : teachers.subjects}
            icon={<BookOpen className="h-10 w-10" />}
            variant="purple"
            footer={teachingDemoNotice}
          />
        </div>

        {/* Second Row - Additional metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <MetricCard
            title="Alumnos en el Sistema"
            value={loading ? "..." : totalStudents}
            icon={<Users className="h-10 w-10" />}
            variant="green"
          />
          <MetricCard
            title="Docentes Registrados"
            value={loading ? "..." : teachers.totalTeachers}
            icon={<UserPlus className="h-10 w-10" />}
            variant="pink"
            footer={teachingDemoNotice}
          />
          <MetricCard
            title="Áreas Asignadas"
            value={loading ? "..." : teachers.assignedSubjects}
            icon={<ClipboardList className="h-10 w-10" />}
            variant="cyan"
            footer={teachingDemoNotice}
          />
        </div>

        {/* Pending Items */}
        <PendingItemsCard
          schoolId={schoolId}
          activeSchoolYearId={activeSchoolYear?.id ?? null}
          includeTeaching={hasTeaching}
        />

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <EnrollmentBySectionChart schoolId={schoolId} activeSchoolYearId={activeSchoolYear?.id ?? null} />
          <GrowthByYearChart schoolId={schoolId} />
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <GradeLevelDistributionChart schoolId={schoolId} activeSchoolYearId={activeSchoolYear?.id ?? null} />
          <EnrollmentTypeChart schoolId={schoolId} activeSchoolYearId={activeSchoolYear?.id ?? null} />
          <TeacherWorkloadChart
            schoolId={schoolId}
            activeSchoolYearId={activeSchoolYear?.id ?? null}
            demoNotice={
              showTeachingDemo ? (
                <ModuleDemoNotice module="grades" className="justify-start" />
              ) : undefined
            }
          />
        </div>

      </div>
    </DashboardLayout>
  );
}
