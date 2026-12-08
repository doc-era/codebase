/**
 * Class names shared by the document panel, dates and search screens, on top
 * of the Doc Era primitives in components/de (same values as the Clients screens).
 */
import { buttonClass } from "@/components/de";
import { deInputClass } from "@/components/settings/SettingsSection";
import { cn } from "@/lib/utils";

export const inputClass = cn(deInputClass, "max-w-none");
export const smallInputClass = cn(inputClass, "h-8 rounded-de-sm px-2.5 text-[13px]");
export const textareaClass = cn(inputClass, "h-auto min-h-[76px] py-2");
/** Trigger of the shared DatePicker, shown as a Doc Era field. */
export const datePickerClass = cn(inputClass, "justify-start gap-2 font-normal shadow-none hover:bg-de-surface");
export const dialogClass = "font-de-sans text-de-ink";
export const dialogTitleClass = "font-de-display";
export const labelClass = "text-[13px] leading-[18px] font-medium text-de-ink";
/** Square ghost button for icon-only row actions. */
export const iconButtonClass = buttonClass({ variant: "ghost", size: "sm", className: "w-8 shrink-0 px-0" });
