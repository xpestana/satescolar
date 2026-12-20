import { useAuth } from "@/hooks/useAuth";
import { useSchoolData } from "@/hooks/useSchoolData";
import { useSidebarState } from "@/hooks/useSidebarState";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogOut, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import logo from "@/assets/logo.svg";
import { SIDEBAR_WIDTH } from "@/lib/layout-constants";
import { getInitials, getRoleLabel } from "@/lib/user-display";
import { useIsMobile } from "@/hooks/use-mobile";
import { TutorialButton } from "@/components/tutorials/TutorialButton";

export function TopBar() {
  const { user, signOut, userRole } = useAuth();
  const { school } = useSchoolData();
  const { collapsed, hovering, toggleCollapsed, setHovering } = useSidebarState();
  const isMobile = useIsMobile();
  const showHamburger = collapsed || (isMobile && !hovering);
  const handleHamburger = () => {
    if (isMobile) setHovering(true);
    else toggleCollapsed();
  };

  const displayLogo = userRole === "school" && school?.logo_url ? school.logo_url : logo;
  const isSchoolLogo = userRole === "school" && !!school?.logo_url;
  const reserveSidebar = !isMobile && !collapsed;

  return (
    <header
      className="fixed top-0 left-0 z-30 h-16 bg-transparent flex items-center justify-between px-4 md:px-6 transition-[right] duration-300 ease-in-out"
      style={{ right: reserveSidebar ? SIDEBAR_WIDTH : 0 }}
    >
      <div className="flex items-center gap-4">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-3 rounded-full focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-[#01051e]">
              <div className="h-10 w-10 rounded-full bg-white p-1 flex items-center justify-center overflow-hidden">
                <img src={displayLogo} alt={isSchoolLogo ? school?.name || "Colegio" : "SAT Escolar"} className={`${isSchoolLogo ? "h-full w-full object-cover rounded-full" : "h-8 w-8 object-contain"}`} />
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64 bg-white">
            <DropdownMenuLabel className="font-normal">
              <div className="flex items-center gap-3 py-2">
                <Avatar className="h-12 w-12">
                  <AvatarImage src="" />
                  <AvatarFallback className="bg-primary text-primary-foreground text-lg">
                    {getInitials(user?.email)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col">
                  <span className="font-semibold text-foreground">
                    {user?.email?.split("@")[0] || "Usuario"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {user?.email}
                  </span>
                  <span className="text-xs text-primary font-medium">
                    {getRoleLabel(userRole)}
                  </span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer" onClick={signOut}>
              <LogOut className="mr-2 h-4 w-4" />
              Cerrar Sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex items-center gap-2">
        <TutorialButton />
        {/* Hamburger toggle - visible when sidebar is collapsed */}
        {showHamburger && (
          <Button
            variant="outline"
            size="icon"
            onClick={handleHamburger}
            className="bg-white/90 hover:bg-white shadow-md"
            title="Abrir menú"
          >
            <Menu className="h-5 w-5" />
          </Button>
        )}
      </div>
    </header>
  );
}
