/*
This file shows the page for addresses that do not exist in the app.
Edit this file when the "page not found" text or its links change.
Do not copy this file. Keep one catch-all page for unknown addresses.
*/

import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <section className="mx-auto mt-6 max-w-md rounded-3xl border border-white/10 bg-slate-900/80 p-8 text-center">
      <h2 className="text-2xl font-semibold text-white">Page not found</h2>
      <p className="mt-2 text-slate-400">This address does not exist in the app.</p>
      <Link className="mt-6 inline-flex rounded-full bg-sky-400 px-5 py-3 font-semibold text-slate-950" to="/">
        Go to the simulator
      </Link>
    </section>
  );
}
