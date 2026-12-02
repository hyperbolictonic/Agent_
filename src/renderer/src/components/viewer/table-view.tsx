import { HintText } from '@/components/common'
import type { ParsedTable } from '@/lib/delimited'

/** A parsed CSV or TSV as a scrollable table with a sticky header.
 * @primitive Table view for parsed delimited files.
 */
export function TableView({ table }: { table: ParsedTable }): React.JSX.Element {
  if (table.header.length === 0) {
    return (
      <div className="p-3">
        <HintText>Empty table.</HintText>
      </div>
    )
  }

  return (
    <div className="min-h-0 overflow-auto">
      <table className="min-w-full border-collapse text-xs">
        <thead className="sticky top-0 z-10 bg-muted">
          <tr>
            {table.header.map((cell, column) => (
              <th
                key={column}
                scope="col"
                className="border-b border-border/60 px-2 py-1 text-left font-medium"
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={index} className={index % 2 === 1 ? 'bg-muted/30' : undefined}>
              {row.map((cell, column) => (
                <td
                  key={column}
                  className="border-b border-border/40 px-2 py-1 align-top whitespace-pre-wrap"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {table.truncated ? (
        <p className="px-2 py-2 meta-copy">
          Showing the first {new Intl.NumberFormat().format(table.rows.length)} rows.
        </p>
      ) : null}
    </div>
  )
}
