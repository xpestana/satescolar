import { useState } from "react";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { FAMILY_PICKER_LIMIT, useFamilySearchOptions } from "@/hooks/useSchoolFamilyOptions";
import type { FamilyOption } from "@/lib/families/familyOptions";

interface FamilySearchSelectProps {
  id?: string;
  schoolId: string | null | undefined;
  /** Selected family, already resolved to its label. */
  selected: FamilyOption | null | undefined;
  currentFamilyId: string;
  onSelect: (option: FamilyOption) => void;
  disabled?: boolean;
}

/**
 * Family picker that searches in the database while typing (account email, surnames or member
 * names). Only the first matches are listed, so it works the same for any school size.
 */
export function FamilySearchSelect({
  id,
  schoolId,
  selected,
  currentFamilyId,
  onSelect,
  disabled,
}: FamilySearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const query = useDebouncedValue(search, 300);
  const { data: options = [], isFetching, isError } = useFamilySearchOptions(schoolId, query, open);

  const label = (option: FamilyOption) =>
    option.familyId === currentFamilyId ? `${option.label} (actual)` : option.label;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="w-full justify-between font-normal"
        >
          <span className="truncate">{selected ? label(selected) : "Seleccione una familia"}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
        {/* The database already filtered: cmdk must not filter again. */}
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Buscar por correo, apellidos o nombre..."
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {isFetching && options.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Buscando...
              </div>
            ) : (
              <CommandEmpty>
                {isError ? "No se pudieron cargar las familias." : "No se encontraron familias."}
              </CommandEmpty>
            )}
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.familyId}
                  value={option.familyId}
                  onSelect={() => {
                    onSelect(option);
                    setOpen(false);
                    setSearch("");
                  }}
                >
                  <Check
                    className={cn("mr-2 h-4 w-4", selected?.familyId === option.familyId ? "opacity-100" : "opacity-0")}
                  />
                  <span className="truncate">{label(option)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            {options.length === FAMILY_PICKER_LIMIT && (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                Se muestran las primeras {FAMILY_PICKER_LIMIT}. Escriba para afinar la búsqueda.
              </p>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
