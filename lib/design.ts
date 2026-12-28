import { z } from "zod";
const layer = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  size: z.number().min(5).max(200),
  angle: z.number().min(-180).max(180),
});
export const layout = z.object({
  image: layer,
  text: layer,
  font: z.enum(["Poppins", "Georgia", "monospace", "cursive"]),
  ink: z.string().regex(/^#[0-9a-f]{6}$/i),
  view: z.enum(["Front", "Back", "Left sleeve", "Right sleeve"]),
  caption: z.string().max(50),
  category: z.enum(["shirts", "mugs", "frames", "gifts"]),
  base: z.string().regex(/^[a-z0-9-]+$/),
});
export type Design = z.infer<typeof layout>;
export const blank: Design = {
  image: { x: 50, y: 45, size: 85, angle: 0 },
  text: { x: 50, y: 76, size: 16, angle: 0 },
  font: "Poppins",
  ink: "#111827",
  view: "Front",
  category: "shirts",
  caption: "",
  base: "front",
};
export function area(d: Design) {
  if (d.category === "shirts")
    return d.view.includes("sleeve")
      ? [30, 22, 40, 25, 3]
      : [29, 27, 42, 44, 10];
  return {
    mugs: [33, 23, 29, 57, 3],
    frames: [22, 10, 55, 70, 8],
    gifts: [30, 17, 40, 63, 12],
  }[d.category];
}
