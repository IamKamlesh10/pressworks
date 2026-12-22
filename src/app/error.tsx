"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="wrap py-24">
      <h1 className="text-5xl">This page did not load</h1>
      <p className="my-4 text-lg text-muted">
        Something went wrong on our side. Your orders and designs are safe.
      </p>
      <button className="btn btn-primary" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
