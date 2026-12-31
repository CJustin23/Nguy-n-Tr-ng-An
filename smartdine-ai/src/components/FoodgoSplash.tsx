"use client";

import React, { useEffect, useState, useRef } from "react";
import { ConfettiBurst } from "./ConfettiBurst";

type SplashStage = "hidden" | "idle" | "yum" | "exit";

/** Cute Custom Vector Kawaii SmartDine Mascot Bowl (Blinking idle -> Jumping Yum Yum!) */
export function KawaiiYumMascot({
  excited = false,
  size = "lg",
}: {
  excited?: boolean;
  size?: "sm" | "lg";
}) {
  const dims = size === "sm" ? "w-12 h-12" : "w-36 h-36";
  return (
    <div
      className={`relative ${dims} mx-auto ${
        excited ? "animate-jelly-jump" : "animate-float-slow"
      }`}
    >
      {excited && size === "lg" && <ConfettiBurst />}

      {/* Soft warm glow halo behind big mascot */}
      {size === "lg" && (
        <div
          aria-hidden="true"
          className="absolute inset-2 rounded-full bg-pure-white/25 scale-110"
        />
      )}

      <svg viewBox="0 0 140 140" className="relative z-10 w-full h-full drop-shadow-xl" aria-hidden="true">
        {/* Aromatic Steam Curls */}
        <path
          d="M46 36 C42 26, 52 20, 48 10"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="animate-steam-1"
        />
        <path
          d="M70 32 C66 20, 76 16, 72 6"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="animate-steam-2"
        />
        <path
          d="M94 36 C90 26, 100 20, 96 10"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="animate-steam-3"
        />

        {/* Animated Cute Chopsticks */}
        <g className="animate-chopsticks">
          <line
            x1="88"
            y1="56"
            x2="124"
            y2="24"
            stroke="#3C2F2F"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <line
            x1="95"
            y1="62"
            x2="128"
            y2="36"
            stroke="#5C4438"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </g>

        {/* Delicious Broth, Noodles & Cute Garnishes */}
        <ellipse cx="70" cy="64" rx="46" ry="16" fill="#FFF4D9" />
        <path
          d="M36 62 Q52 49 68 62 Q84 49 102 62"
          fill="none"
          stroke="#F6C453"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <circle cx="52" cy="56" r="5" fill="#4ADE80" />
        <circle cx="84" cy="55" r="4.5" fill="#FF6B6B" />
        <circle cx="68" cy="52" r="3.5" fill="#FBBF24" />

        {/* Glossy Ceramic Bowl Body */}
        <path
          d="M20 64 C20 103, 42 120, 70 120 C98 120, 120 103, 120 64 Z"
          fill="#FFFFFF"
        />
        {/* Cute Bowl Highlight Shine */}
        <path
          d="M31 76 C31 88, 37 98, 44 104"
          fill="none"
          stroke="#FFF1F2"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Bowl Base & Rim */}
        <rect x="48" y="116" width="44" height="9" rx="4.5" fill="#FDE2E4" />
        <path d="M22 64 Q70 75 118 64" fill="none" stroke="#FFE4E6" strokeWidth="3.2" />

        {/* Kawaii Face */}
        {excited ? (
          <>
            <path
              d="M45 84 Q52 75 59 84"
              fill="none"
              stroke="#3C2F2F"
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            <path
              d="M81 84 Q88 75 95 84"
              fill="none"
              stroke="#3C2F2F"
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            <ellipse cx="41" cy="92" rx="8" ry="4.8" fill="#FF939B" opacity="0.9" />
            <ellipse cx="99" cy="92" rx="8" ry="4.8" fill="#FF939B" opacity="0.9" />
            <path d="M59 90 Q70 108 81 90 Z" fill="#3C2F2F" />
            <path d="M66 97 Q72 108 78 96" fill="#EF2A39" />
          </>
        ) : (
          <>
            <g className="animate-kawaii-blink">
              <circle cx="52" cy="84" r="5" fill="#3C2F2F" />
              <circle cx="50.3" cy="82.2" r="1.8" fill="#FFFFFF" />
              <circle cx="88" cy="84" r="5" fill="#3C2F2F" />
              <circle cx="86.3" cy="82.2" r="1.8" fill="#FFFFFF" />
            </g>
            <ellipse cx="41" cy="91" rx="6.5" ry="3.8" fill="#FF939B" opacity="0.75" />
            <ellipse cx="99" cy="91" rx="6.5" ry="3.8" fill="#FF939B" opacity="0.75" />
            <path
              d="M62 91 Q66 96.5 70 91 Q74 96.5 78 91"
              fill="none"
              stroke="#3C2F2F"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
      </svg>
    </div>
  );
}

export function FoodgoSplash({
  forceOpen = false,
  autoShowOnMount = false,
  contained = false,
  onDone,
}: {
  forceOpen?: boolean;
  autoShowOnMount?: boolean;
  contained?: boolean;
  onDone?: () => void;
}) {
  const [stage, setStage] = useState<SplashStage>(autoShowOnMount ? "idle" : "hidden");
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!forceOpen) return;
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setStage("idle");
  }, [forceOpen]);

  const triggerYumAndEnter = () => {
    if (stage !== "idle") return;
    setStage("yum");

    const t1 = window.setTimeout(() => {
      setStage("exit");
    }, 1050);

    const t2 = window.setTimeout(() => {
      setStage("hidden");
      onDone?.();
    }, 1520);

    timersRef.current.push(t1, t2);
  };

  if (stage === "hidden") return null;

  return (
    <div
      onClick={triggerYumAndEnter}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
          triggerYumAndEnter();
        }
      }}
      aria-label="Chạm để bật hoạt ảnh Yum Yum dễ thương và vào SmartDine"
      className={`${
        contained ? "absolute inset-0 h-full rounded-[inherit]" : "fixed inset-0 h-[100dvh]"
      } z-50 bg-foodgo-gradient flex flex-col items-center justify-between overflow-hidden cursor-pointer select-none transition-all duration-500 ease-in-out ${
        stage === "exit" ? "-translate-y-full opacity-0" : "translate-y-0 opacity-100"
      }`}
    >
      {/* Subtle floating cute background sparkles */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="animate-float-slow absolute top-14 left-8 w-3 h-3 rounded-full bg-pure-white/30" />
        <span className="animate-float-reverse absolute top-24 right-10 w-4 h-4 rounded-full bg-[#FFE066]/40" />
        <span className="animate-float-slow absolute bottom-44 left-12 w-2.5 h-2.5 rounded-full bg-pure-white/35" />
      </div>

      <div className="pt-5 shrink-0" />

      {/* Center Mascot + Interactive Yum Yum Celebration */}
      <div className="text-center px-6 space-y-3.5 z-10 w-full max-w-xs shrink-0">
        <KawaiiYumMascot excited={stage === "yum" || stage === "exit"} />

        {stage === "idle" ? (
          <div className="space-y-3">
            <h1 className="font-brand text-[52px] leading-none text-pure-white drop-shadow-sm tracking-wide">
              SmartDine
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-pure-white/90">
              Đặt món ngon · Giữ bàn nhanh · AI siêu tâm lý
            </p>
            <div className="pt-2">
              <span className="relative overflow-hidden inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-pure-white text-foodgo-red text-sm font-extrabold shadow-floating hover:scale-105 active:scale-95 transition-transform">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 w-10 bg-foodgo-pink/25 animate-shimmer"
                />
                <span className="relative z-10">Chạm vào · Yum Yum!</span>
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2 font-brand text-[54px] leading-none text-[#FFE066] drop-shadow-md">
              <span className="inline-block animate-yum-pop">Yum</span>
              <span
                className="inline-block animate-yum-pop text-pure-white"
                style={{ animationDelay: "0.14s" }}
              >
                Yum!
              </span>
            </div>
            <p
              className="text-sm font-bold text-pure-white animate-yum-pop"
              style={{ animationDelay: "0.22s" }}
            >
              Ngon xỉu luôn · Đang dọn bàn cho bạn nè!
            </p>
          </div>
        )}
      </div>

      {/* Bottom Floating Dish Plates */}
      <div className="relative w-full h-36 sm:h-40 pointer-events-none shrink-0">
        <img
          src="/images/dish-pho.jpg"
          alt="SmartDine Pho"
          className={`absolute -left-5 -bottom-7 w-40 h-40 object-cover drop-shadow-2xl rounded-full border-4 border-pure-white/95 transition-transform duration-500 ${
            stage === "yum" ? "scale-110 -translate-y-4" : "animate-float-slow"
          }`}
        />
        <img
          src="/images/dish-buncha.jpg"
          alt="SmartDine Bun Cha"
          className={`absolute -right-5 -bottom-9 w-36 h-36 object-cover drop-shadow-2xl rounded-full border-4 border-pure-white/95 transition-transform duration-500 ${
            stage === "yum" ? "scale-110 -translate-y-4" : "animate-float-reverse"
          }`}
        />
      </div>
    </div>
  );
}
