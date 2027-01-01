import { useEffect, useState } from "react";

export function usePromptTyping(prompts: readonly string[], active: boolean) {
  const [text, setText] = useState("");
  useEffect(() => {
    if (!active || !prompts.length) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setTimeout>;
    let index = 0;
    let length = 0;
    function tick() {
      const phrase = prompts[index];
      setText(phrase.slice(0, ++length));
      if (length < phrase.length) {
        timer = setTimeout(tick, 55);
      } else {
        length = 0;
        index = (index + 1) % Math.min(8, prompts.length);
        timer = setTimeout(tick, 2500);
      }
    }
    function sync() {
      clearTimeout(timer);
      if (motion.matches) setText("");
      else if (!document.hidden) tick();
    }
    sync();
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(timer);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [active, prompts]);
  return active ? text : "";
}
