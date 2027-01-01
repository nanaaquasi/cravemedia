// Build-time release switch. The existing theme remains the default.
export const lateNight = process.env.NEXT_PUBLIC_LATE_NIGHT === "1";
export const askEdit = lateNight && process.env.NEXT_PUBLIC_ASK_EDIT === "1";
