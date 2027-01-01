import Link from "next/link";
export default function NotFound() {
  return (
    <main className="account-message my-auto p-6 text-center">
      <p>404</p>
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p>This link may have changed or expired.</p>
      <Link
        className="primary-action inline-flex rounded-xl px-5 py-3"
        href="/discover"
      >
        Explore Discover
      </Link>
      <Link href="/">Back home</Link>
    </main>
  );
}
