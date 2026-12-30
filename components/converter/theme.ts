export const THEME_KEY = "theme";

/** 저장한 선택이 없으면 시스템 밝기를 따른다. 첫 그리기 전에 실행해 깜빡임을 막는다. */
export const themeScript = `(function(){var t;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d)})()`;
