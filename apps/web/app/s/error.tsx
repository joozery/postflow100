"use client";

import { SharedMessage } from "@/features/shortlists/shared-message";

export default function Failed() {
  return <SharedMessage failed retry={() => window.location.reload()} />;
}
