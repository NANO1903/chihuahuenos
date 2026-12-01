"use client";
import { type ReactNode, useCallback, useEffect, useRef } from "react";

export function Masonry({
  as: Tag = "div",
  className,
  children,
}: {
  as?: "div" | "ul";
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const bind = useCallback((element: HTMLElement | null) => {
    ref.current = element;
  }, []);

  useEffect(() => {
    const grid = ref.current;
    if (
      !grid ||
      typeof ResizeObserver === "undefined" ||
      typeof MutationObserver === "undefined"
    )
      return;

    const observed = new Set<HTMLElement>();
    const apply = (sizes: [HTMLElement, number][]) => {
      if (!sizes.length) return;
      const style = getComputedStyle(grid);
      const row = parseFloat(style.getPropertyValue("--masonry-row"));
      const gap = parseFloat(style.columnGap);
      for (const [card, height] of sizes) {
        const span = String(Math.max(1, Math.ceil((height + gap) / row)));
        if (card.style.getPropertyValue("--masonry-span") !== span)
          card.style.setProperty("--masonry-span", span);
      }
    };

    const resize = new ResizeObserver((entries) => {
      apply(
        entries.flatMap(({ target, borderBoxSize }) =>
          target instanceof HTMLElement && observed.has(target)
            ? [[target, borderBoxSize?.[0]?.blockSize ?? target.offsetHeight]]
            : [],
        ),
      );
    });
    const sync = () => {
      for (const card of observed) {
        if (card.parentElement === grid) continue;
        resize.unobserve(card);
        observed.delete(card);
        card.style.removeProperty("--masonry-span");
      }
      const added: [HTMLElement, number][] = [];
      for (const card of Array.from(grid.children)) {
        if (!(card instanceof HTMLElement) || observed.has(card)) continue;
        observed.add(card);
        added.push([card, card.offsetHeight]);
        resize.observe(card, { box: "border-box" });
      }
      apply(added);
    };
    const changes = new MutationObserver(sync);
    sync();
    grid.dataset.packed = "";
    changes.observe(grid, { childList: true });
    return () => {
      changes.disconnect();
      resize.disconnect();
      delete grid.dataset.packed;
      for (const card of observed) card.style.removeProperty("--masonry-span");
    };
  }, []);

  return (
    <Tag
      ref={bind}
      role={Tag === "ul" ? "list" : undefined}
      className={className ? "masonry " + className : "masonry"}
    >
      {children}
    </Tag>
  );
}
