"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { type Identity, type Pin } from "@/lib/identity";
import { BookOpen, ArrowUpRight } from "lucide-react";
import "./identity.css";

export function Cover({ pin }: { pin: Pin }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="id-cover">
      {pin.poster && !failed ? (
        <Image
          data-pin={pin.key}
          src={pin.poster}
          alt=""
          fill
          sizes="(max-width:640px) 21vw, 155px"
          onError={() => setFailed(true)}
        />
      ) : (
        <b>{pin.title.slice(0, 1)}</b>
      )}
    </span>
  );
}
export function Totals({ value }: { value: Identity["totals"] }) {
  return (
    <dl className="id-totals">
      {(["titles", "episodes", "books", "days"] as const).map((key, i) => (
        <div key={key}>
          <dt>{["Titles", "Episodes", "Books", "Active days"][i]}</dt>
          <dd>{value[key]}</dd>
        </div>
      ))}
    </dl>
  );
}
export default function Showcase({
  data,
  owner = false,
  edit,
}: {
  data: Identity;
  owner?: boolean;
  edit?: (index: number) => void;
}) {
  const pins = owner || data.visible.pins ? data.pins : [];
  return (
    <section className="identity id-showcase">
      {owner && !edit && (
        <Link href="/diary" className="id-link">
          <BookOpen size={18} /> My diary & profile settings{" "}
          <ArrowUpRight size={17} />
        </Link>
      )}
      {(!!pins.length || !!edit) && (
        <>
          <h2>Favorite Four</h2>
          <div className="id-four">
            {Array.from({ length: edit ? 4 : pins.length }, (_, i) => {
              const pin = pins[i];
              const body = pin ? (
                <>
                  <Cover key={pin.key} pin={pin} />
                  <span>{pin.title}</span>
                </>
              ) : (
                <>
                  <span className="id-cover">+</span>
                  <span>Pin a title</span>
                </>
              );
              return edit ? (
                <button
                  key={i}
                  onClick={() => edit(i)}
                  aria-label={
                    pin ? "Change " + pin.title : "Pin a title " + (i + 1)
                  }
                >
                  {body}
                </button>
              ) : (
                <div key={i}>{body}</div>
              );
            })}
          </div>
        </>
      )}
      {!edit && data.visible.totals && (
        <>
          <h2>Lifetime snapshot</h2>
          <Totals value={data.totals} />
        </>
      )}
    </section>
  );
}
