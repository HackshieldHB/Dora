"use client";

import { useState } from "react";

export function KpiToggle({ view, hide, children }: { view: string; hide: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button className="text-action" type="button" onClick={() => setOpen((value) => !value)}>{open ? hide : view}</button>
      </div>
      {open ? children : null}
    </div>
  );
}
