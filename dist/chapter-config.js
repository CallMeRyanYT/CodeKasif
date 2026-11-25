// Chapters share mission definitions, but each can expose its own length.
// The Explorer and the Inventor (Mars) have 15 missions each.
export const chapterMissionCount = chapter => chapter <= 1 ? 15 : 30;
/** Chapters played on the 2D board (Explorer and the Mars world). */
export const isBoardChapter = chapter => chapter === 0 || chapter === 1;
