"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@timekeep/ui/components/select";
import { cn } from "@timekeep/ui/lib/utils";
import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export interface SettingsSectionLink {
  /** The id of the section's heading on this page. */
  id: string;
  label: string;
}

/**
 * How far under the top of the window a heading counts as "reached". A link
 * scrolls a heading to its scroll margin (128px under the select, 96px from
 * 1024px), so this is a little more than the larger.
 */
const REACHED = 136;

/**
 * The section whose heading was last scrolled past; the last one once the page
 * is at its end (a short final section never reaches the top by itself).
 */
function currentSection(ids: string[]): string | null {
  const page = document.documentElement;
  if (window.innerHeight + window.scrollY >= page.scrollHeight - 2) return ids.at(-1) ?? null;
  let current = ids[0] ?? null;
  for (const id of ids) {
    const heading = document.getElementById(id);
    if (heading && heading.getBoundingClientRect().top <= REACHED) current = id;
  }
  return current;
}

/**
 * The settings page's sections: a column of links beside the page from 1024px,
 * with the one in view marked as the sidebar marks a page (ink, a 2px primary
 * bar); a select at the top below that. `links` are the settings that live on
 * other pages.
 */
export function SettingsNav({
  sections,
  links,
}: {
  sections: SettingsSectionLink[];
  links: { href: string; label: string }[];
}) {
  const [active, setActive] = useState<string | null>(sections[0]?.id ?? null);
  // A section asked for by name stays the current one until the person scrolls:
  // one near the end of the page never reaches the top, and the scroll that
  // brings it into view must not hand the mark to its neighbour.
  const held = useRef(false);

  useEffect(() => {
    const ids = sections.map((s) => s.id);
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!held.current) setActive(currentSection(ids));
      });
    };
    const release = () => {
      held.current = false;
    };
    update();
    // Capture: whatever scrolls, the window or a container.
    document.addEventListener("scroll", update, { capture: true, passive: true });
    window.addEventListener("resize", update);
    // What a person scrolls with; the scroll that follows a link is not theirs.
    const gestures = ["wheel", "touchmove", "keydown", "pointerdown"] as const;
    for (const gesture of gestures) window.addEventListener(gesture, release, { passive: true });
    return () => {
      for (const gesture of gestures) window.removeEventListener(gesture, release);
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", update, { capture: true });
      window.removeEventListener("resize", update);
    };
  }, [sections]);

  function go(id: string) {
    const heading = document.getElementById(id);
    if (!heading) return;
    held.current = true;
    heading.scrollIntoView({ block: "start" });
    // The keyboard goes on from the section, as after a plain #link.
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    window.history.replaceState(null, "", `#${id}`);
    setActive(id);
  }

  return (
    <>
      <nav
        aria-label="Settings sections"
        className="sticky top-20 hidden max-h-[calc(100svh-6rem)] self-start overflow-y-auto lg:block"
      >
        <ul className="space-y-0.5">
          {sections.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={s.id === active ? "true" : undefined}
                className={cn(
                  "block border-l-2 py-1.5 pl-3 text-sm transition-colors",
                  s.id === active
                    ? "border-primary text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground border-transparent",
                )}
                onClick={(event) => {
                  event.preventDefault();
                  go(s.id);
                }}
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
        {links.length > 0 ? (
          <ul className="mt-4 space-y-0.5 border-t pt-4">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="text-muted-foreground hover:text-foreground flex items-center gap-1 border-l-2 border-transparent py-1.5 pl-3 text-sm"
                >
                  {l.label}
                  <ArrowUpRightIcon className="size-3.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </nav>
      <div className="bg-background sticky top-14 z-10 -mx-4 border-b px-4 py-2 md:-mx-8 md:px-8 lg:hidden">
        <Select value={active ?? undefined} onValueChange={go}>
          <SelectTrigger aria-label="Section" className="w-full sm:w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sections.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
