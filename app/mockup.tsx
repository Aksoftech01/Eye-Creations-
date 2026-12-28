"use client";
import { area, Design } from "../lib/design";
import { asset } from "../lib/pricing";
export function Mockup({
  d,
  src,
  move,
}: {
  d: Design;
  src: string;
  move?: (x: number, y: number) => void;
}) {
  const [x, y, w, h] = area(d);
  function style(l: Design["text"]) {
    return {
      left: l.x + "%",
      top: l.y + "%",
      transform: "translate(-50%,-50%) rotate(" + l.angle + "deg)",
    };
  }
  return (
    <figure className="mockup">
      <img
        src={asset(d.base)}
        alt={d.view + " product preview"}
        style={{
          transform: d.view === "Right sleeve" ? "scaleX(-1)" : undefined,
        }}
      />
      <div
        className={"printarea " + (move ? "editable" : "")}
        style={{
          left: x + "%",
          top: y + "%",
          width: w + "%",
          height: h + "%",
          background:
            d.category !== "shirts" && (src || d.caption)
              ? "white"
              : "transparent",
        }}
        onPointerDown={(e) => {
          if (move) e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!move || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const r = e.currentTarget.getBoundingClientRect();
          move(
            ((e.clientX - r.x) / r.width) * 100,
            ((e.clientY - r.y) / r.height) * 100,
          );
        }}
      >
        {src && (
          <img
            draggable={false}
            src={src}
            style={{ ...style(d.image), width: d.image.size + "%" }}
            alt="Artwork"
          />
        )}
        <span
          style={{
            ...style(d.text),
            fontFamily: d.font,
            color: d.ink,
            fontSize: d.text.size + "cqw",
          }}
        >
          {d.caption}
        </span>
      </div>
    </figure>
  );
}
