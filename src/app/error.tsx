"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="account-message my-auto p-6 text-center">
      <h1 role="alert" className="text-2xl font-bold">
        This page couldn’t load
      </h1>
      <button className="primary-action rounded-xl px-5 py-3" onClick={reset}>
        Try again
      </button>
      <Link href="/">Back home</Link>
    </main>
  );
}
