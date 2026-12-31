"use client";

import React from "react";

const PARTICLES: { tx: string; ty: string; rot: string; color: string; shape: "star" | "heart" | "dot"; delay: string }[] = [
  { tx: "-85px", ty: "-78px", rot: "-140deg", color: "#FFE066", shape: "star", delay: "0s" },
  { tx: "88px", ty: "-72px", rot: "160deg", color: "#FFFFFF", shape: "heart", delay: "0.04s" },
  { tx: "-105px", ty: "-12px", rot: "-95deg", color: "#FFB3C1", shape: "heart", delay: "0.06s" },
  { tx: "108px", ty: "-15px", rot: "115deg", color: "#FFE066", shape: "star", delay: "0.03s" },
  { tx: "-66px", ty: "68px", rot: "-180deg", color: "#FFFFFF", shape: "dot", delay: "0.08s" },
  { tx: "70px", ty: "62px", rot: "140deg", color: "#FFE066", shape: "dot", delay: "0.05s" },
  { tx: "-28px", ty: "-98px", rot: "-60deg", color: "#FFFFFF", shape: "star", delay: "0.02s" },
  { tx: "32px", ty: "-95px", rot: "75deg", color: "#FFB3C1", shape: "heart", delay: "0.07s" },
  { tx: "-96px", ty: "34px", rot: "-120deg", color: "#FFE066", shape: "star", delay: "0.09s" },
  { tx: "95px", ty: "38px", rot: "125deg", color: "#FFFFFF", shape: "heart", delay: "0.05s" },
];

export function ConfettiBurst() {
  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
      aria-hidden="true"
    >
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className="absolute animate-confetti"
          style={
            {
              "--tx": p.tx,
              "--ty": p.ty,
              "--rot": p.rot,
              color: p.color,
              animationDelay: p.delay,
            } as React.CSSProperties
          }
        >
          {p.shape === "star" ? (
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
              <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
            </svg>
          ) : p.shape === "heart" ? (
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          ) : (
            <span className="block w-2.5 h-2.5 rounded-full bg-current" />
          )}
        </span>
      ))}
    </div>
  );
}
