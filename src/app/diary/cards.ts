import { cover } from "@/components/challenge/card";
import { themes, type Identity } from "@/lib/identity";
export async function renderCard(data: Identity, name: string, four: boolean) {
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1350;
  const ctx = c.getContext("2d")!;
  const family =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--font-syne")
      .trim() || "sans-serif";
  const pins = four || data.visible.pins ? data.pins : [];
  const [images] = await Promise.all([
    Promise.all(
      pins.map((pin) => {
        const loaded = Array.from(
          document.querySelectorAll<HTMLImageElement>(".id-four img"),
        ).find(
          (img) =>
            img.dataset.pin === pin.key &&
            img.naturalWidth &&
            new URL(img.currentSrc).origin === location.origin,
        );
        return loaded || cover(pin);
      }),
    ),
    document.fonts.load("700 54px " + family).catch(() => null),
  ]);
  const g = ctx.createRadialGradient(970, 0, 0, 670, 250, 1050);
  g.addColorStop(0, themes[data.banner]);
  g.addColorStop(1, "#0c0b12");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1080, 1350);
  function line(
    text: string,
    x: number,
    y: number,
    size: number,
    max = 920,
    color = "#fff",
  ) {
    ctx.fillStyle = color;
    ctx.font = "700 " + size + "px " + family;
    while (ctx.measureText(text).width > max && text.length > 2)
      text = text.slice(0, -2) + "…";
    ctx.fillText(text, x, y);
  }
  line("✦  craveo", 72, 110, 58, 900, "#ffb347");
  line(four ? "Favorite Four" : "My Craveo", 72, 235, 88);
  line(name ? "@" + name : "Entertainment diary", 76, 305, 42);
  if (four) {
    pins.forEach((p, i) => {
      const x = 74 + 483 * (i % 2),
        y = 360 + 435 * Math.floor(i / 2);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, 446, 340, 30);
      ctx.clip();
      ctx.fillStyle = "#221c2a";
      ctx.fillRect(x, y, 446, 340);
      const img = images[i];
      if (img) {
        ctx.filter = "blur(22px) brightness(50%)";
        ctx.drawImage(img, x - 35, y - 50, 520, 480);
        ctx.filter = "none";
        ctx.drawImage(img, x + 110, y, 226, 340);
      } else line(String(i + 1), x + 170, y + 202, 100);
      ctx.restore();
      line(p.title, x, y + 390, 33, 440);
    });
  } else {
    const size = 210;
    images.forEach((img, i) => {
      if (img) ctx.drawImage(img, 76 + i * 240, 412, size, 315);
      else line(pins[i].title, 76 + i * 240, 560, 26, 208);
    });
    if (data.visible.totals) {
      const t = data.totals;
      [t.titles, t.episodes, t.books, t.days].forEach((n, i) => {
        const x = 76 + (i % 2) * 465,
          y = 895 + Math.floor(i / 2) * 190;
        line(String(n), x, y, 90, 420, "#ffb347");
        line(["Titles", "Episodes", "Books", "Active days"][i], x, y + 54, 38);
      });
    } else if (pins.length)
      pins.forEach((p, i) =>
        line(i + 1 + "   " + p.title, 76, 840 + 86 * i, 46),
      );
    else {
      line("What are you", 76, 680, 92);
      line("craving?", 76, 800, 110, 920, "#ffb347");
    }
  }
  line(
    "craveo.app" + (name && !four ? "/user/" + name : ""),
    76,
    1285,
    34,
    915,
    "#ffce89",
  );
  return new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject()), "image/png"),
  );
}
