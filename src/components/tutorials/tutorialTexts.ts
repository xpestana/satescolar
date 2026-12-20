/** UI texts of the tutorials (Spanish, in one place). */
export const TUTORIAL_TEXTS = {
  badge: "Tutorial",
  introSubtitle: (steps: number) =>
    steps === 1 ? "1 video corto" : `${steps} videos cortos`,
  introSubtitleNoSteps: "Un repaso rápido de esta pantalla",
  stepOf: (n: number, total: number) => `Paso ${n} de ${total}`,
  whatYouWillSee: "Lo que vas a ver",
  hasVideo: "Tiene video",
  start: "Comenzar",
  next: "Siguiente",
  previous: "Anterior",
  complete: "Completado",
  skip: "Saltar tutorial",
  close: "Cerrar",
  doneTitle: "¡Listo!",
  doneSubtitle: "Tutorial completado",
  doneMessage:
    "Cuando quieras volver a verlo, usa el botón «Ver tutorial» que está arriba en esta pantalla.",
  openButton: "Ver tutorial",
} as const;
