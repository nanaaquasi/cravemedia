// Build-time release switch. The existing theme remains the default.
export const lateNight = process.env.NEXT_PUBLIC_LATE_NIGHT === "1";
export const trackingEdit =
  lateNight && process.env.NEXT_PUBLIC_TRACKING_EDIT === "1";
export const discoveryEdit =
  lateNight && process.env.NEXT_PUBLIC_DISCOVERY_EDIT === "1";
export const shelfEdit = trackingEdit && discoveryEdit;
export const askEdit = lateNight && process.env.NEXT_PUBLIC_ASK_EDIT === "1";

export const accountEdit =
  lateNight && process.env.NEXT_PUBLIC_ACCOUNT_EDIT === "1";
