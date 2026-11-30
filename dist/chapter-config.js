// Chapters share mission definitions, but each can expose its own length.
// The Explorer, the Inventor (Mars) and the Code Master (ice) have 15 missions each.
export const chapterMissionCount = chapter => chapter <= 2 ? 15 : 30;
/** Chapters played on the 2D board (Explorer, Mars and the ice world). */
export const isBoardChapter = chapter => chapter === 0 || chapter === 1 || chapter === 2;
