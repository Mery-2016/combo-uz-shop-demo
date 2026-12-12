"use client";

import { useActionState, type ReactNode } from "react";
import { saveAdmin } from "./actions";

export function AdminForm({ kind, id, children, submit = "Сохранить" }: {
  kind: string; id?: string; children: ReactNode; submit?: string;
}) {
  const [result, action, pending] = useActionState(saveAdmin, { message: "" });
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="kind" value={kind} />
      {id && <input type="hidden" name="id" value={id} />}
      <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {pending ? "Сохраняем…" : submit}
        </button>
        {result.message && <span role={result.error ? "alert" : "status"} className={result.error ? "text-sm text-red-700" : "text-sm text-emerald-800"}>{result.message}</span>}
      </div>
    </form>
  );
}
