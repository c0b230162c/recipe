"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export type LogEventType =
  | "click"
  | "scroll"
  | "page_view"
  | "tab_focus"
  | "offscreen_focus"
  | "dom_visual_gap"
  | "search"
  | "recipe_add"
  | "recipe_remove"
  | "profile_change";

export interface LogPayload {
  eventType: LogEventType;
  componentName?: string;
  xCoord?: number;
  yCoord?: number;
  scrollY?: number;
  metadata?: Record<string, unknown>;
}

function makeSessionId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function useLogger(enabled: boolean) {
  const pathname = usePathname();
  const sessionId = useRef(makeSessionId());

  const send = useCallback(
    async (payload: LogPayload) => {
      if (!enabled) return;
      try {
        await fetch("/api/logs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...payload,
            pagePath: pathname,
            sessionId: sessionId.current,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
          }),
        });
      } catch {
        // ログ失敗は無視（本体機能に影響させない）
      }
    },
    [enabled, pathname]
  );

  // ページ表示ログ
  useEffect(() => {
    send({ eventType: "page_view" });
  }, [pathname, send]);

  // クリックログ（全体）
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const componentName =
        target.dataset.logName ??
        target.getAttribute("aria-label") ??
        target.closest("[data-log-name]")?.getAttribute("data-log-name") ??
        target.tagName.toLowerCase();

      send({
        eventType: "click",
        componentName,
        xCoord: e.clientX,
        yCoord: e.clientY,
      });
    };
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [enabled, send]);

  // スクロールログ（200ms デバウンス）
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    const handler = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        send({ eventType: "scroll", scrollY: window.scrollY });
      }, 200);
    };
    window.addEventListener("scroll", handler, { passive: true });
    return () => {
      window.removeEventListener("scroll", handler);
      clearTimeout(timer);
    };
  }, [enabled, send]);

  // Tab キーによるフォーカス移動ログ
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const target = document.activeElement as HTMLElement | null;
      if (!target) return;
      const componentName =
        target.dataset.logName ??
        target.getAttribute("aria-label") ??
        target.id ??
        target.tagName.toLowerCase();
      send({
        eventType: "tab_focus",
        componentName,
        metadata: { shift: e.shiftKey },
      });
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [enabled, send]);

  // フォーカス着地点の乖離検知（focusin: Tab/click 問わず）
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      const rect = target.getBoundingClientRect();

      // オフスクリーン判定: 幅・高さが 0 または画面外
      const isOffscreen =
        rect.width === 0 ||
        rect.height === 0 ||
        rect.bottom < 0 ||
        rect.top > window.innerHeight ||
        rect.right < 0 ||
        rect.left > window.innerWidth;

      const componentName =
        target.dataset.logName ??
        target.getAttribute("aria-label") ??
        target.id ??
        target.tagName.toLowerCase();

      if (isOffscreen) {
        send({
          eventType: "offscreen_focus",
          componentName,
          metadata: {
            rect: { top: rect.top, left: rect.left, w: rect.width, h: rect.height },
          },
        });
      }

      // DOM 位置と視覚位置の乖離検知
      const domIndex =
        target.dataset.domIndex !== undefined ? Number(target.dataset.domIndex) : null;
      const visualIndex =
        target.dataset.visualIndex !== undefined ? Number(target.dataset.visualIndex) : null;
      if (domIndex !== null && visualIndex !== null && domIndex !== visualIndex) {
        send({
          eventType: "dom_visual_gap",
          componentName,
          metadata: { domIndex, visualIndex, gap: Math.abs(domIndex - visualIndex) },
        });
      }
    };
    document.addEventListener("focusin", handler);
    return () => document.removeEventListener("focusin", handler);
  }, [enabled, send]);

  return { log: send };
}
