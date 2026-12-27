"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { menuContent } from "@/lib/menu.mjs";
import { initAccountMenu } from "@/public/scene-assets/navigation.mjs";

const content = { __html: menuContent(true) };

export default function AccountMenu() {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => initAccountMenu(ref.current!), [path]);
  return <details ref={ref} className="account-menu" id="account-menu-details" dangerouslySetInnerHTML={content} />;
}
