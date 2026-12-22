import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import { installStaleOnWrite, queryClient } from "@/lib/queryClient";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { SidebarProvider } from "@/hooks/useSidebarState";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import Dashboard from "./pages/Dashboard";
import SchoolDashboard from "./pages/school/SchoolDashboard";
import SchoolYearsSections from "./pages/school/SchoolYearsSections";
import FormBuilder from "./pages/school/FormBuilder";
import FormFieldsEditor from "./pages/school/FormFieldsEditor";
import FamiliesList from "./pages/school/FamiliesList";
import EditFamily from "./pages/school/EditFamily";
import AddStudent from "./pages/school/AddStudent";
import AddRepresentative from "./pages/school/AddRepresentative";
import ConsultationCenter from "./pages/school/ConsultationCenter";
import SubjectsList from "./pages/school/SubjectsList";
import SubjectAssignments from "./pages/school/SubjectAssignments";
import TeachersList from "./pages/school/TeachersList";
import AddTeacher from "./pages/school/AddTeacher";
import EnrollmentsList from "./pages/school/EnrollmentsList";
import EnrollmentDisplayConfig from "./pages/school/EnrollmentDisplayConfig";
import UtilitiesSettings from "./pages/school/UtilitiesSettings";
import GradesSettings from "./pages/school/GradesSettings";
import GradesConsultation from "./pages/school/GradesConsultation";
import GradeSheets from "./pages/school/GradeSheets";
import EmailSender from "./pages/school/EmailSender";
import SchoolsList from "./pages/admin/SchoolsList";
import SchoolForm from "./pages/admin/SchoolForm";
import SchoolModules from "./pages/admin/SchoolModules";
import SendEmail from "./pages/admin/SendEmail";
import UsersList from "./pages/admin/UsersList";
import AdminUsersList from "./pages/admin/AdminUsersList";
import S3TestUpload from "./pages/admin/S3TestUpload";
import ImportData from "./pages/admin/ImportData";
import ImportGrades from "./pages/admin/ImportGrades";
import ClientsList from "./pages/admin/ClientsList";
import ClientDetail from "./pages/admin/ClientDetail";
import HelpQuestions from "./pages/admin/HelpQuestions";
import RepresentativeDashboard from "./pages/representative/RepresentativeDashboard";
import RepresentativesList from "./pages/representative/RepresentativesList";
import RepStudentsList from "./pages/representative/StudentsList";
import EditFamilyData from "./pages/representative/EditFamilyData";
import RepAddRepresentative from "./pages/representative/RepAddRepresentative";
import RepAddStudent from "./pages/representative/RepAddStudent";
import TeacherDashboard from "./pages/teacher/TeacherDashboard";
import TeacherSubjects from "./pages/teacher/TeacherSubjects";
import TeacherCarnet from "./pages/teacher/TeacherCarnet";
import TeacherGrades from "./pages/teacher/TeacherGrades";
import TeacherDiagnosis from "./pages/teacher/TeacherDiagnosis";
import TeacherAttendance from "./pages/teacher/TeacherAttendance";
import ClassroomList from "./pages/teacher/ClassroomList";
import ClassroomDetail from "./pages/teacher/ClassroomDetail";
import ChildClassroom from "./pages/representative/ChildClassroom";
import RepPayments from "./pages/representative/RepPayments";
import RepStudentGrades from "./pages/representative/StudentGrades";

import ClassroomSupervision from "./pages/school/ClassroomSupervision";
import AttendanceScan from "./pages/AttendanceScan";
import { ModuleRoute } from "@/components/modules/ModuleRoute";
import { TEACHING_MODULES } from "@/lib/modules/moduleRequirement";
import AttendanceScanner from "./pages/school/AttendanceScanner";
import AttendanceList from "./pages/school/AttendanceList";
import AttendanceDashboard from "./pages/school/AttendanceDashboard";
import PaymentDashboard from "./pages/school/PaymentDashboard";
import PaymentConfig from "./pages/school/PaymentConfig";
import PaymentRegistration from "./pages/school/PaymentRegistration";
import PayrollDashboard from "./pages/school/PayrollDashboard";
import PayrollRegistration from "./pages/school/PayrollRegistration";
import PayrollBeneficiaries from "./pages/school/PayrollBeneficiaries";
import PayrollConfig from "./pages/school/PayrollConfig";
import PayrollWithholdings from "./pages/school/PayrollWithholdings";
import PayrollEmailLog from "./pages/school/PayrollEmailLog";
import StudentLedger from "./pages/school/StudentLedger";
import DelinquentStudents from "./pages/school/DelinquentStudents";
import DelinquencyConfig from "./pages/school/DelinquencyConfig";
import IncomesReport from "./pages/school/IncomesReport";
import PaymentsReport from "./pages/school/PaymentsReport";
import FormatsConfig from "./pages/school/FormatsConfig";
import NotFound from "./pages/NotFound";
import SchoolUsersList from "./pages/school/SchoolUsersList";
import SchoolUserForm from "./pages/school/SchoolUserForm";
import PermissionProfileForm from "./pages/school/PermissionProfileForm";
import EmailTemplatesList from "./pages/school/EmailTemplatesList";
import EmailTemplateEditor from "./pages/school/EmailTemplateEditor";
import { InstallAppPrompt } from "@/components/InstallAppPrompt";

installStaleOnWrite(queryClient, import.meta.env.VITE_SUPABASE_URL as string);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <InstallAppPrompt />
      <BrowserRouter>
        <AuthProvider>
          <SidebarProvider>
            <ErrorBoundary>
              <Routes>
              <Route path="/" element={<Navigate to="/login" replace />} />
              <Route path="/login" element={<Login />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/school/dashboard"
                element={
                  <ProtectedRoute requiredRole="school">
                    <SchoolDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/school/configuraciones/anos-secciones"
                element={
                  <ProtectedRoute requiredRole="school">
                    <SchoolYearsSections />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/school/configuraciones/formularios"
                element={
                  <ProtectedRoute requiredRole="school">
                    <FormBuilder />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/school/configuraciones/formularios/:type"
                element={
                  <ProtectedRoute requiredRole="school">
                    <FormFieldsEditor />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/school/configuraciones/inscripcion-campos"
                element={
                  <ProtectedRoute requiredRole="school">
                    <EnrollmentDisplayConfig />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/school/configuraciones/utilidades"
                element={
                  <ProtectedRoute requiredRole="school">
                    <UtilitiesSettings />
                  </ProtectedRoute>
                }
              />
              <Route path="/school/configuraciones/correos" element={<ProtectedRoute requiredRole="school"><EmailTemplatesList /></ProtectedRoute>} />
              <Route path="/school/configuraciones/correos/:type" element={<ProtectedRoute requiredRole="school"><EmailTemplateEditor /></ProtectedRoute>} />
              <Route path="/school/configuraciones/usuarios" element={<ProtectedRoute requiredRole="school"><SchoolUsersList /></ProtectedRoute>} />
              <Route path="/school/configuraciones/usuarios/nuevo" element={<ProtectedRoute requiredRole="school"><SchoolUserForm /></ProtectedRoute>} />
              <Route path="/school/configuraciones/usuarios/:userId/editar" element={<ProtectedRoute requiredRole="school"><SchoolUserForm /></ProtectedRoute>} />
              <Route path="/school/configuraciones/usuarios/perfiles/nuevo" element={<ProtectedRoute requiredRole="school"><PermissionProfileForm /></ProtectedRoute>} />
              <Route path="/school/configuraciones/usuarios/perfiles/:profileId/editar" element={<ProtectedRoute requiredRole="school"><PermissionProfileForm /></ProtectedRoute>} />
              <Route
                path="/school/configuraciones/ajustes-notas"
                element={
                  <ProtectedRoute requiredRole="school">
                    <ModuleRoute module="grades">
                      <GradesSettings />
                    </ModuleRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notas/consulta"
                element={
                  <ProtectedRoute requiredRole="school">
                    <ModuleRoute module="grades">
                      <GradesConsultation />
                    </ModuleRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/planillas"
                element={
                  <ProtectedRoute requiredRole="school">
                    <GradeSheets />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/utilidades/correo"
                element={
                  <ProtectedRoute requiredRole="school">
                    <ModuleRoute module="messaging">
                      <EmailSender />
                    </ModuleRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/registros/familias"
                element={
                  <ProtectedRoute requiredRole="school">
                    <FamiliesList />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inscripciones"
                element={
                  <ProtectedRoute requiredRole="school">
                    <EnrollmentsList />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/registros/centro-consultas"
                element={
                  <ProtectedRoute requiredRole="school">
                    <ConsultationCenter />
                  </ProtectedRoute>
                }
              />
              <Route path="/registros/busqueda-avanzada" element={<Navigate to="/registros/centro-consultas" replace />} />
              <Route
                path="/registros/areas"
                element={
                  <ProtectedRoute requiredRole="school">
                    <ModuleRoute module={TEACHING_MODULES}>
                      <SubjectsList />
                    </ModuleRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/registros/asignacion-areas"
                element={
                  <ProtectedRoute requiredRole="school">
                    <ModuleRoute module={TEACHING_MODULES}>
                      <SubjectAssignments />
                    </ModuleRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/registros/docentes"
                element={
                  <ProtectedRoute requiredRole="school">
                    <ModuleRoute module={TEACHING_MODULES}>
                      <TeachersList />
                    </ModuleRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/registros/docentes/nuevo"
                element={
                  <ProtectedRoute requiredRole="school">
                    <ModuleRoute module={TEACHING_MODULES}>
                      <AddTeacher />
                    </ModuleRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/registros/docentes/:teacherId/editar"
                element={
                  <ProtectedRoute requiredRole="school">
                    <ModuleRoute module={TEACHING_MODULES}>
                      <AddTeacher />
                    </ModuleRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/registros/familias/:familyId/editar"
                element={
                  <ProtectedRoute requiredRole="school">
                    <EditFamily />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/registros/familias/:familyId/estudiante/nuevo"
                element={
                  <ProtectedRoute requiredRole="school">
                    <AddStudent />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/registros/familias/:familyId/estudiante/:studentId/editar"
                element={
                  <ProtectedRoute requiredRole="school">
                    <AddStudent />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/registros/familias/:familyId/representante/nuevo"
                element={
                  <ProtectedRoute requiredRole="school">
                    <AddRepresentative />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/registros/familias/:familyId/representante/:representativeId/editar"
                element={
                  <ProtectedRoute requiredRole="school">
                    <AddRepresentative />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/colegios"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <SchoolsList />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/colegios/crear"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <SchoolForm />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/colegios/:id/editar"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <SchoolForm />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/colegios/:id/modulos"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <SchoolModules />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/usuarios"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <UsersList />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/administradores"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminUsersList />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/prueba-s3"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <S3TestUpload />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/importar-datos"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <ImportData />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/importar-calificaciones"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <ImportGrades />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/ayuda/preguntas"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <HelpQuestions />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/clientes"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <ClientsList />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/clientes/:id"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <ClientDetail />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/enviar-email"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <SendEmail />
                  </ProtectedRoute>
                }
              />
              {/* Representative routes */}
              <Route path="/representative/dashboard" element={<ProtectedRoute requiredRole="representative"><RepresentativeDashboard /></ProtectedRoute>} />
              <Route path="/representative/representantes" element={<ProtectedRoute requiredRole="representative"><RepresentativesList /></ProtectedRoute>} />
              <Route path="/representative/estudiantes" element={<ProtectedRoute requiredRole="representative"><RepStudentsList /></ProtectedRoute>} />
              <Route path="/representative/datos-familia" element={<ProtectedRoute requiredRole="representative"><EditFamilyData /></ProtectedRoute>} />
              <Route path="/representative/representante/nuevo" element={<ProtectedRoute requiredRole="representative"><RepAddRepresentative /></ProtectedRoute>} />
              <Route path="/representative/representante/:representativeId/editar" element={<ProtectedRoute requiredRole="representative"><RepAddRepresentative /></ProtectedRoute>} />
              <Route path="/representative/estudiante/nuevo" element={<ProtectedRoute requiredRole="representative"><RepAddStudent /></ProtectedRoute>} />
              <Route path="/representative/estudiante/:studentId/editar" element={<ProtectedRoute requiredRole="representative"><RepAddStudent /></ProtectedRoute>} />
              <Route path="/representative/estudiante/:studentId/notas" element={<ProtectedRoute requiredRole="representative"><ModuleRoute module="grades"><RepStudentGrades /></ModuleRoute></ProtectedRoute>} />
              <Route path="/representative/aula-virtual/:studentId" element={<ProtectedRoute requiredRole="representative"><ModuleRoute module="virtual_classroom"><ChildClassroom /></ModuleRoute></ProtectedRoute>} />
              <Route path="/representative/pagos" element={<ProtectedRoute requiredRole="representative"><ModuleRoute module="payments"><RepPayments /></ModuleRoute></ProtectedRoute>} />
              {/* Teacher routes */}
              <Route path="/teacher/dashboard" element={<ProtectedRoute requiredRole="teacher"><TeacherDashboard /></ProtectedRoute>} />
              <Route path="/teacher/materias" element={<ProtectedRoute requiredRole="teacher"><TeacherSubjects /></ProtectedRoute>} />
              <Route path="/teacher/materias/:assignmentId/notas" element={<ProtectedRoute requiredRole="teacher"><ModuleRoute module="grades"><TeacherGrades /></ModuleRoute></ProtectedRoute>} />
              <Route path="/teacher/materias/:assignmentId/diagnostico" element={<ProtectedRoute requiredRole="teacher"><ModuleRoute module="grades"><TeacherDiagnosis /></ModuleRoute></ProtectedRoute>} />
              <Route path="/teacher/aula-virtual" element={<ProtectedRoute requiredRole="teacher"><ModuleRoute module="virtual_classroom"><ClassroomList /></ModuleRoute></ProtectedRoute>} />
              <Route path="/teacher/aula-virtual/:assignmentId" element={<ProtectedRoute requiredRole="teacher"><ModuleRoute module="virtual_classroom"><ClassroomDetail /></ModuleRoute></ProtectedRoute>} />
              <Route path="/teacher/carnet" element={<ProtectedRoute requiredRole="teacher"><TeacherCarnet /></ProtectedRoute>} />
              <Route path="/teacher/asistencias" element={<ProtectedRoute requiredRole="teacher"><ModuleRoute module="attendance"><TeacherAttendance /></ModuleRoute></ProtectedRoute>} />
              {/* Attendance routes */}
              <Route path="/attendance/scan/:token" element={<AttendanceScan />} />
              <Route path="/attendance/scan/:token/*" element={<AttendanceScan />} />
              <Route path="/utilidades/escaner-qr" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="attendance"><AttendanceScanner /></ModuleRoute></ProtectedRoute>} />
              <Route path="/utilidades/asistencias" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="attendance"><AttendanceList /></ModuleRoute></ProtectedRoute>} />
              <Route path="/utilidades/asistencias-dashboard" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="attendance"><AttendanceDashboard /></ModuleRoute></ProtectedRoute>} />
              {/* Payment routes */}
              <Route path="/pagos" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><PaymentDashboard /></ModuleRoute></ProtectedRoute>} />
              <Route path="/pagos/configuracion" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><PaymentConfig /></ModuleRoute></ProtectedRoute>} />
              <Route path="/pagos/registro" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><PaymentRegistration /></ModuleRoute></ProtectedRoute>} />
              <Route path="/pagos/estado-cuenta" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><StudentLedger /></ModuleRoute></ProtectedRoute>} />
              <Route path="/pagos/morosos" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><DelinquentStudents /></ModuleRoute></ProtectedRoute>} />
              <Route path="/pagos/morosidad" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><DelinquencyConfig /></ModuleRoute></ProtectedRoute>} />
              <Route path="/pagos/ingresos" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><IncomesReport /></ModuleRoute></ProtectedRoute>} />
              <Route path="/pagos/reporte" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><PaymentsReport /></ModuleRoute></ProtectedRoute>} />
              {/* Payroll (Pagos de Nóminas) routes */}
              <Route path="/pagos/nomina" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><PayrollDashboard /></ModuleRoute></ProtectedRoute>} />
              <Route path="/pagos/nomina/registro" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><PayrollRegistration /></ModuleRoute></ProtectedRoute>} />
              <Route path="/pagos/nomina/beneficiarios" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><PayrollBeneficiaries /></ModuleRoute></ProtectedRoute>} />
              <Route path="/pagos/nomina/retenciones" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><PayrollWithholdings /></ModuleRoute></ProtectedRoute>} />
              <Route path="/pagos/nomina/correos" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><PayrollEmailLog /></ModuleRoute></ProtectedRoute>} />
              <Route path="/pagos/nomina/configuracion" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="payments"><PayrollConfig /></ModuleRoute></ProtectedRoute>} />
              <Route path="/formatos" element={<ProtectedRoute requiredRole="school"><FormatsConfig /></ProtectedRoute>} />

              <Route path="/pagos/reportes" element={<Navigate to="/pagos/registro?tab=reportes" replace />} />
              <Route path="/school/aula-virtual/supervision" element={<ProtectedRoute requiredRole="school"><ModuleRoute module="virtual_classroom"><ClassroomSupervision /></ModuleRoute></ProtectedRoute>} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
              </Routes>
            </ErrorBoundary>
          </SidebarProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
