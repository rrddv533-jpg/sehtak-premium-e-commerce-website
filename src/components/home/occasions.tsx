"use client";
import Image from "next/image";
import { useState } from "react";

export function Occasions({ items }: { items: { src: string; label: string; pos?: string }[] }) {
  const [on, set] = useState(0);
  return (
    <ul className="no-bar flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-(--gutter) lg:h-[min(44rem,82vh)]">
      {items.map((x, i) => (
        <li key={x.src} onPointerEnter={(e) => e.pointerType === "mouse" && set(i)} className={`relative h-[118vw] max-h-[36rem] w-[74vw] max-w-[24rem] shrink-0 snap-center overflow-clip rounded-frame transition-[flex-grow] duration-[900ms] ease-out-soft lg:h-full lg:max-h-none lg:w-auto lg:max-w-none lg:shrink lg:basis-0 ${i === on ? "lg:grow-[2.7]" : "lg:grow"}`}>
          <Image src={x.src} alt="" fill sizes="(min-width: 1024px) 40vw, 74vw" className="object-cover" style={{ objectPosition: x.pos }} />
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(to_top,rgb(0_0_0/.72),transparent)]" />
          <h3 className="absolute inset-x-5 bottom-4 text-[1.35rem] leading-tight font-bold tracking-[-0.03em] text-paper lg:text-2xl rtl:tracking-normal">{x.label}</h3>
        </li>
      ))}
    </ul>
  );
}
