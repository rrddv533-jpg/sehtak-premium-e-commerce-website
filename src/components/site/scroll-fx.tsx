"use client";
import { useEffect } from "react";

/** One observer for every reveal on the site. Elements are visible without JavaScript. */
export function ScrollFx() {
  useEffect(() => {
    const SEL = ".reveal, .fade-up, .unmask";
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    const scan = (root: ParentNode) => root.querySelectorAll?.(SEL).forEach((n) => { if (!n.classList.contains("in")) io.observe(n); });
    scan(document);
    const mo = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n instanceof HTMLElement) { if (n.matches(SEL)) io.observe(n); scan(n); } })));
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
  return null;
}
