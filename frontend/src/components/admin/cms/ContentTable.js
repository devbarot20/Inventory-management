'use client';

export default function ContentTable({ columns, items, renderActions, rowTestId = 'cms-row' }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <table data-testid="cms-table" className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-zinc-800">
        <thead className="bg-slate-50 dark:bg-zinc-950/50">
          <tr>
            {columns.map((col) => (
              <th key={col.name} scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-zinc-400">
                {col.label}
              </th>
            ))}
            {renderActions ? <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-zinc-400">Actions</th> : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
          {items.map((item, index) => (
            <tr key={item._id || item.id || index} data-testid={rowTestId} className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40">
              {columns.map((col) => (
                <td key={col.name} className="px-4 py-3 align-top text-slate-700 dark:text-zinc-200">
                  {col.render ? col.render(item) : (item[col.name] ?? '—')}
                </td>
              ))}
              {renderActions ? <td className="px-4 py-3 text-right">{renderActions(item)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
