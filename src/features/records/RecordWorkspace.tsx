"use client";
import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { FolderOpen, MoreVertical, Plus, Search } from "lucide-react";

type Row = {
  id: string;
  title: string;
  payload: Record<string, unknown>;
  status: string;
  createdAt: string;
};

export default function RecordWorkspace({
  resource,
  title,
  description,
}: {
  resource: string;
  title: string;
  description: string;
}) {
  const { show: toast, confirm: confirmToast } = useToast();
  const [businessId, setBusinessId] = useState(""),
    [firmId, setFirmId] = useState(""),
    [rows, setRows] = useState<Row[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [show, setShow] = useState(false),
    [recordTitle, setRecordTitle] = useState(""),
    [details, setDetails] = useState(""),
    [query, setQuery] = useState(""),
    [selectedId, setSelectedId] = useState("");

  useEffect(() => {
    fetch("/api/v1/businesses")
      .then((r) => r.json())
      .then((j) => {
        const b = j.data?.[0];
        if (b) {
          setBusinessId(b.id);
          setFirmId(b.firms?.[0]?.id || "");
        }
      })
      .catch(() => setError("Could not load businesses"));
  }, []);

  async function load() {
    if (!businessId) return;
    setBusy(true);
    setError("");
    try {
      const q = new URLSearchParams({ businessId, ...(firmId ? { firmId } : {}) });
      const r = await fetch(`/api/v1/${resource}?${q}`);
      const j = await r.json();
      if (!r.ok) throw Error(j.error || "Load failed");
      const loadedRows = j.data || [];
      setRows(loadedRows);
      setSelectedId((current) => loadedRows.some((row: Row) => row.id === current) ? current : loadedRows[0]?.id || "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    load();
  }, [businessId, firmId, resource]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!businessId) return;
    setBusy(true);
    setError("");
    try {
      const payload = details.trim() ? JSON.parse(details) : {};
      const r = await fetch(`/api/v1/${resource}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId, firmId, title: recordTitle, payload }),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error || "Save failed");
      setShow(false);
      setRecordTitle("");
      setDetails("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function archive(id: string) {
    confirmToast("Archive this record?", "Archive", () => void archiveConfirmed(id));
  }
  async function archiveConfirmed(id: string) {
    const r = await fetch(`/api/v1/${resource}/${id}?businessId=${businessId}`, {
      method: "DELETE",
    });
    const j = await r.json();
    if (!r.ok) {
      setError(j.error || "Archive failed");
      return;
    }
    toast("Record archived.", "success");
    load();
  }

  const filteredRows = rows.filter((row) =>
    `${row.title} ${row.id} ${JSON.stringify(row.payload)}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const selectedRow = filteredRows.find((row) => row.id === selectedId) || filteredRows[0];

  if (resource === "item-categories") {
    return (
      <div className="flex h-full min-h-0 flex-col bg-[#f3f5f8] p-4 text-[#202b38] sm:p-5">
        {error && <div role="alert" className="mb-3 flex items-center justify-between rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}<button onClick={load} className="font-semibold underline">Retry</button></div>}
        <div className="grid min-h-[560px] flex-1 gap-4 lg:min-h-0 lg:grid-cols-[minmax(260px,28%)_1fr]">
          <aside className="flex min-h-[420px] flex-col overflow-hidden rounded-lg border border-[#dce2ea] bg-white lg:min-h-0">
            <div className="border-b border-slate-100 px-4 py-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#6285a8]">Inventory</p>
                  <h2 className="mt-1 text-base font-semibold text-slate-800">Categories</h2>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{rows.length}</span>
              </div>
              <label className="flex items-center gap-2 rounded-md border border-[#dce2ea] bg-white px-3 py-2.5 text-slate-400 focus-within:border-[#6285a8]">
                <Search size={15} />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search categories..." className="min-w-0 flex-1 border-0 text-sm text-slate-700 outline-none" />
              </label>
              <button onClick={() => setShow(true)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-[#47698c] px-3 py-2.5 text-sm font-semibold text-white hover:bg-[#3c5b7b]">
                <Plus size={16} /> Add Category
              </button>
            </div>
            <div className="grid grid-cols-[1fr_auto] border-b border-slate-200 bg-[#f3f5f8] px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              <span>Category</span><span>Status</span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {filteredRows.map((row) => (
                <div key={row.id} className={`flex items-center border-b border-slate-100 border-l-2 ${selectedRow?.id === row.id ? "border-l-[#6285a8] bg-[#f3f5f8]" : "border-l-transparent hover:bg-slate-50"}`}>
                  <button onClick={() => setSelectedId(row.id)} className="min-w-0 flex-1 px-4 py-3 text-left">
                    <span className="block truncate text-sm font-medium text-slate-800">{row.title}</span>
                    <span className="mt-1 block truncate text-[11px] text-slate-400">{row.id}</span>
                  </button>
                  <span className="mr-3 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">{row.status}</span>
                  <button onClick={() => void archive(row.id)} aria-label={`Archive ${row.title}`} className="mr-2 rounded p-1.5 text-slate-400 hover:bg-white hover:text-red-600"><MoreVertical size={16} /></button>
                </div>
              ))}
              {!filteredRows.length && <p className="px-4 py-12 text-center text-sm text-slate-400">{busy ? "Loading categories..." : query ? "No matching categories." : "No categories yet."}</p>}
            </div>
          </aside>
          <main className="flex min-h-[420px] min-w-0 flex-col overflow-hidden rounded-lg border border-[#dce2ea] bg-white lg:min-h-0">
            {selectedRow ? <>
              <header className="border-b border-slate-200 px-5 py-4 sm:px-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-[#47698c]"><FolderOpen size={19} /></span>
                    <div className="min-w-0"><h1 className="truncate text-lg font-semibold text-slate-800">{selectedRow.title}</h1><p className="mt-0.5 text-xs text-slate-500">Item category</p></div>
                  </div>
                  <button onClick={() => void archive(selectedRow.id)} className="rounded-md border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:border-red-200 hover:text-red-600">Archive</button>
                </div>
                <div className="mt-5 grid grid-cols-2 divide-x divide-slate-200 sm:grid-cols-3">
                  <div className="px-3 first:pl-0"><p className="text-xs text-slate-500">Status</p><p className="mt-1 text-sm font-semibold text-slate-800">{selectedRow.status}</p></div>
                  <div className="px-3"><p className="text-xs text-slate-500">Created</p><p className="mt-1 text-sm font-semibold text-slate-800">{new Date(selectedRow.createdAt).toLocaleDateString("en-IN")}</p></div>
                  <div className="hidden px-3 sm:block"><p className="text-xs text-slate-500">Category ID</p><p className="mt-1 truncate text-sm font-semibold text-slate-800">{selectedRow.id}</p></div>
                </div>
              </header>
              <section className="min-h-0 flex-1 overflow-auto p-5 sm:p-6">
                <h2 className="mb-3 text-sm font-semibold text-slate-700">Category Details</h2>
                <div className="overflow-hidden rounded-md border border-slate-200">
                  {Object.entries(selectedRow.payload || {}).length ? Object.entries(selectedRow.payload || {}).map(([key, value]) => (
                    <div key={key} className="grid grid-cols-[minmax(120px,0.7fr)_1.3fr] gap-4 border-b border-slate-100 px-4 py-3 text-sm last:border-b-0"><span className="text-slate-500">{key}</span><span className="break-words font-medium text-slate-800">{String(value)}</span></div>
                  )) : <p className="px-4 py-10 text-center text-sm text-slate-400">No additional details for this category.</p>}
                </div>
              </section>
            </> : <div className="grid flex-1 place-items-center p-6 text-center text-sm text-slate-400"><div><FolderOpen className="mx-auto mb-3 text-slate-300" size={28} />Select a category to see its details.</div></div>}
          </main>
        </div>
        {show && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#0d1b16]/60 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setShow(false); }}>
            <form className="w-full max-w-[500px] space-y-4 rounded-xl bg-white p-6 shadow-2xl" onSubmit={save}>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3"><h2 className="m-0 text-lg font-semibold text-slate-800">Add Item Category</h2><button type="button" className="grid h-8 w-8 place-items-center rounded-full text-xl text-slate-500 hover:bg-slate-100" onClick={() => setShow(false)}>×</button></div>
              <label className="block space-y-1.5 text-sm font-medium text-slate-600">Category name<input className="w-full rounded-md border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-[#6285a8] focus:ring-2 focus:ring-blue-100" required value={recordTitle} onChange={(event) => setRecordTitle(event.target.value)} placeholder="Enter category name" /></label>
              <label className="block space-y-1.5 text-sm font-medium text-slate-600">Additional details (JSON)<textarea className="w-full resize-y rounded-md border border-slate-200 px-3 py-2.5 font-mono text-sm font-normal outline-none focus:border-[#6285a8] focus:ring-2 focus:ring-blue-100" value={details} onChange={(event) => setDetails(event.target.value)} placeholder={'{\n  "description": ""\n}'} rows={4} /></label>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" className="rounded-md border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 hover:bg-slate-50" onClick={() => setShow(false)}>Cancel</button><button disabled={busy} className="rounded-md bg-[#47698c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3c5b7b] disabled:opacity-60">{busy ? "Saving..." : "Save Category"}</button></div>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] p-5 text-[#202b38]">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-[#dce5ef] pb-5">
        <div>
          <div className="mb-2 text-[11px] font-bold tracking-[0.12em] text-[#6285a8]">
            WORKSPACE / {resource.toUpperCase()}
          </div>
          <h1 className="m-0 text-2xl font-semibold">{title}</h1>
          <p className="mb-0 mt-2 text-sm text-[#6285a8]">{description}</p>
        </div>
        <button
          className="rounded-md bg-[#47698c] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0667c9]"
          onClick={() => setShow(true)}
        >
          ＋ Add {title.replace(/s$/, "")}
        </button>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-md border border-[#dce2ea] bg-white px-3 text-[#6285a8] shadow-sm sm:min-w-[230px]">
          <span aria-hidden="true">⌕</span>
          <input
            className="min-w-0 flex-1 border-0 bg-transparent text-sm text-[#202b38] outline-none placeholder:text-[#9aa6b8]"
            placeholder={`Search ${title.toLowerCase()}...`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button
          className="h-10 rounded-md border border-[#dce2ea] bg-white px-4 text-sm font-medium text-[#425574] transition-colors hover:bg-[#f7faff]"
          onClick={load}
        >
          ↻ Refresh
        </button>
        <span className="text-sm text-[#6285a8]">{rows.length} records</span>
      </div>
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      <div className="overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead className="bg-[#f7f9fc] text-[11px] font-semibold tracking-wide text-[#6285a8]">
              <tr>
                <th className="px-4 py-3">NAME / REFERENCE</th>
                <th className="px-4 py-3">DETAILS</th>
                <th className="px-4 py-3">STATUS</th>
                <th className="px-4 py-3">CREATED</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows
                .filter((row) =>
                  `${row.title} ${row.id} ${JSON.stringify(row.payload)}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .map((r) => (
                  <tr
                    key={r.id}
                    className="border-t border-[#e7edf4] align-top transition-colors hover:bg-[#fbfcfe]"
                  >
                    <td className="px-4 py-3">
                      <b className="block font-semibold text-[#202b38]">{r.title}</b>
                      <small className="mt-1 block text-xs text-[#6285a8]">{r.id}</small>
                    </td>
                    <td className="px-4 py-3">
                      {Object.entries(r.payload || {})
                        .slice(0, 3)
                        .map(([k, v]) => (
                          <span
                            className="mr-1.5 mb-1 inline-block rounded-full bg-[#f0f5fb] px-2.5 py-1 text-xs text-[#536581]"
                            key={k}
                          >
                            {k}: {String(v)}
                          </span>
                        ))}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-[#e8f7ef] px-2.5 py-1 text-xs font-medium text-[#218153]">
                        {resource === "cheques" ? String(r.payload.status || r.status) : r.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[#6285a8]">
                      {new Date(r.createdAt).toLocaleDateString("en-IN")}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        className="text-sm font-medium text-[#6285a8] hover:text-red-600"
                        onClick={() => archive(r.id)}
                      >
                        Archive
                      </button>
                    </td>
                  </tr>
                ))}
              {!rows.filter((row) =>
                `${row.title} ${row.id} ${JSON.stringify(row.payload)}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              ).length && (
                <tr>
                  <td colSpan={5} className="px-4 py-14 text-center text-sm text-[#6285a8]">
                    {busy
                      ? "Loading records..."
                      : query
                        ? "No matching records found."
                        : "No records yet. Add your first record to get started."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {show && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#0d1b16]/60 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShow(false);
          }}
        >
          <form
            className="w-full max-w-[500px] space-y-4 rounded-xl bg-white p-6 shadow-2xl"
            onSubmit={save}
          >
            <div className="flex items-center justify-between border-b border-[#e7edf4] pb-3">
              <h2 className="m-0 text-lg font-semibold text-[#202b38]">Add {title}</h2>
              <button
                type="button"
                className="grid h-8 w-8 place-items-center rounded-full text-xl text-[#6285a8] hover:bg-[#f1f5f9]"
                onClick={() => setShow(false)}
              >
                ×
              </button>
            </div>
            <label className="block space-y-1.5 text-sm font-medium text-[#425574]">
              Record name
              <input
                className="w-full rounded-md border border-[#dce2ea] px-3 py-2.5 font-normal outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                required
                value={recordTitle}
                onChange={(e) => setRecordTitle(e.target.value)}
                placeholder="Enter name or reference"
              />
            </label>
            <label className="block space-y-1.5 text-sm font-medium text-[#425574]">
              Additional details (JSON)
              <textarea
                className="w-full resize-y rounded-md border border-[#dce2ea] px-3 py-2.5 font-mono text-sm font-normal outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={'{\n  "phone": "",\n  "email": ""\n}'}
                rows={6}
              />
            </label>
            <div className="flex justify-end gap-2 border-t border-[#e7edf4] pt-4">
              <button
                type="button"
                className="rounded-md border border-[#dce2ea] bg-white px-4 py-2 text-sm text-[#425574] hover:bg-[#f7faff]"
                onClick={() => setShow(false)}
              >
                Cancel
              </button>
              <button
                disabled={busy}
                className="rounded-md bg-[#47698c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0667c9] disabled:opacity-60"
              >
                {busy ? "Saving..." : "Save record"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
