"use client";
export default function ErrorView() {
  return (
    <main>
      <h1>Unable to load this page</h1>
      <p>
        Please try again. If you just placed an order, check My orders before
        resubmitting.
      </p>
      <button onClick={() => location.reload()}>Retry</button>
    </main>
  );
}
