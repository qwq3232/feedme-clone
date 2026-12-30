"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useLayoutEffect } from "react";

import { Button } from "@/components/ui/button";

import { THEME_KEY } from "./theme";

export function ThemeToggle() {
  // 개발 모드의 재마운트가 <html>의 class를 지우므로 저장한 값을 다시 적용한다.
  useLayoutEffect(() => {
    const stored = readTheme();
    if (stored) document.documentElement.classList.toggle("dark", stored === "dark");
  }, []);

  function toggle() {
    const dark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
    } catch {
      // 저장소를 쓸 수 없으면 이번 방문에만 적용한다.
    }
  }

  return (
    <Button variant="ghost" size="icon" aria-label="다크모드 전환" title="다크모드 전환" onClick={toggle}>
      <MoonIcon className="dark:hidden" />
      <SunIcon className="hidden dark:block" />
    </Button>
  );
}

function readTheme() {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}
