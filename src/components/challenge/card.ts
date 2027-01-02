import { discoveryEdit } from "@/lib/theme";
import { getImageProps } from "next/image";
import type { Challenge, PickItem } from "@/lib/challenge";

export async function cover(item: Pick<PickItem, "poster">) {
  if (!item.poster) return null;
  try {
    const { props } = getImageProps({
      src: item.poster,
      alt: "",
      width: 256,
      height: 384,
    });
    const src = new URL(props.src, location.origin);
    if (src.origin !== location.origin) return null;
    const image = new Image();
    image.src = src.href;
    await Promise.race([
      image.decode(),
      new Promise((_, reject) => setTimeout(reject, 5500)),
    ]);
    return image;
  } catch {
    return null;
  }
}
// Compose in the browser. The player's checked titles never travel to an image service.
export async function drawCard(
  list: Challenge,
  selected: PickItem[],
  story: boolean,
) {
  const h = story ? 1920 : 1350;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const posters = (selected.length ? selected : list.items).slice(0, 5);
  const family =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--font-syne")
      .trim() || "sans-serif";
  const [images] = await Promise.all([
    Promise.all(posters.map(cover)),
    document.fonts.load("700 50px " + family).catch(() => null),
  ]);
  const background = ctx.createLinearGradient(0, 0, 940, h);
  background.addColorStop(0, discoveryEdit ? "#241b12" : "#361351");
  background.addColorStop(0.52, discoveryEdit ? "#08080e" : "#13091f");
  background.addColorStop(1, discoveryEdit ? "#181821" : "#35132a");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 1080, h);
  const top = story ? 205 : 45;
  ctx.translate(0, top);
  const glow = ctx.createRadialGradient(540, 550, 20, 540, 550, 700);
  glow.addColorStop(0, discoveryEdit ? "#ffb34750" : "#b337f78c");
  glow.addColorStop(1, discoveryEdit ? "#ffb34700" : "#5819a000");
  ctx.fillStyle = glow;
  ctx.fillRect(0, -top, 1080, h);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  function text(
    value: string,
    y: number,
    size: number,
    color: string | CanvasGradient = "#fff",
    width = 930,
  ) {
    ctx.fillStyle = color;
    ctx.font = "700 " + size + "px " + family;
    while (ctx.measureText(value).width > width && size > 30)
      ctx.font = "700 " + --size + "px " + family;
    while (ctx.measureText(value).width > width && value.length > 1)
      value = value.slice(0, -2) + "…";
    ctx.fillText(value, 540, y);
  }
  const gradient = ctx.createLinearGradient(200, 0, 900, 0);
  gradient.addColorStop(0, discoveryEdit ? "#ffe2ad" : "#d2a4ff");
  gradient.addColorStop(0.6, discoveryEdit ? "#ffb347" : "#ff92db");
  gradient.addColorStop(1, discoveryEdit ? "#ffcc85" : "#ffb896");
  text("craveo", 64, 62);
  text(
    "✦   C R A V E L I S T   C H A L L E N G E   ✦",
    137,
    24,
    discoveryEdit ? "#ffb347" : "#e6c6ff",
  );
  text(list.name, 246, 76);
  text("by @" + list.creator, 324, 34, discoveryEdit ? "#d0c9d6" : "#e5c9f2");
  const extra = story ? 120 : 0;
  const middle = (posters.length - 1) / 2;
  for (const n of posters
    .map((_, i) => i)
    .sort((a, b) => Math.abs(b - middle) - Math.abs(a - middle))) {
    const d = n - middle;
    ctx.save();
    ctx.translate(540 + d * 171, 551 + extra / 2 + Math.abs(d) * 26);
    ctx.rotate(d * 0.125);
    ctx.shadowColor = "#090310bf";
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 15;
    ctx.beginPath();
    ctx.roundRect(-128, -174, 256, 348, 20);
    ctx.fillStyle = discoveryEdit ? "#27252b" : "#412552";
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "#ffffff70";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.clip();
    const image = images[n];
    if (image) {
      const scale = Math.max(256 / image.width, 348 / image.height);
      ctx.drawImage(
        image,
        (-image.width * scale) / 2,
        (-image.height * scale) / 2,
        image.width * scale,
        image.height * scale,
      );
    } else {
      ctx.fillStyle = "#fff";
      ctx.font = "700 25px " + family;
      const words = posters[n].title.split(" ").slice(0, 6);
      words.forEach((word, i) =>
        ctx.fillText(word, 0, (i - (words.length - 1) / 2) * 31, 213),
      );
    }
    ctx.restore();
  }
  ctx.translate(0, extra);
  text(selected.length + " / " + list.items.length, 899, 183, gradient);
  const percent = Math.round((100 * selected.length) / list.items.length);
  text(
    percent +
      "%   •   " +
      (list.items.every((i) => i.type === "book") ? "READ" : "CHECKED OFF"),
    1010,
    30,
    discoveryEdit ? "#ffddb6" : "#f8d4fa",
  );
  ctx.fillStyle = "#ffffff24";
  ctx.beginPath();
  ctx.roundRect(144, 1062, 792, 13, 7);
  ctx.fill();
  if (selected.length) {
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.roundRect(
      144,
      1062,
      (792 * selected.length) / list.items.length,
      13,
      7,
    );
    ctx.fill();
  }
  text("Can you beat my score?", 1154, 49);
  text("craveo.app/challenge", 1230, 33, discoveryEdit ? "#ffb347" : "#dda2ff");
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error("Card unavailable"))),
      "image/png",
    ),
  );
}
