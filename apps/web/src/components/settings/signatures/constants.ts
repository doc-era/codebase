export const AVAILABLE_FONTS = [
  "Arial",
  "Helvetica",
  "Times New Roman",
  "Courier New",
  "Verdana",
  "Georgia",
  "Palatino",
  "Garamond",
  "Bookman",
  "Comic Sans MS",
  "Trebuchet MS",
  "Arial Black",
  "Impact",
];

/** Segmented tab trigger used by the "create signature" tabs (settings and the public signing flow). */
export const signatureTabClass =
  "flex-1 gap-1.5 rounded-de-sm py-2 text-[13px] font-medium text-de-ink-muted data-[state=active]:bg-de-surface data-[state=active]:text-de-ink data-[state=active]:shadow-de-sm [&_svg]:size-4";

/** Bordered white box that shows a signature image or preview. */
export const signaturePreviewClass = "rounded-de-md border border-de-border bg-white p-3";
