export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 text-center">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">
        Ajaia Docs
      </h1>
      <p className="mt-3 text-slate-600">
        Project scaffold initialized. Run{" "}
        <code className="rounded bg-slate-200 px-1.5 py-0.5 text-sm">
          supabase/schema.sql
        </code>{" "}
        in Supabase to prepare your database.
      </p>
    </main>
  );
}
