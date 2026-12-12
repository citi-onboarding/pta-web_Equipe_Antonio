import type { Key, MouseEvent, ReactNode } from "react";
import { useNavigate } from "react-router-dom";

export type DataTableColumn<Row> = {
  /** The column title, also above the value when a row becomes a card. */
  header: string;
  cell: (row: Row) => ReactNode;
  /** In a card, `false` shows the value without its title. */
  labelled?: boolean;
  /** In a card, takes the whole width. The first column always does. */
  wide?: boolean;
};

type DataTableProps<Row> = {
  /** Accessible name of the table. */
  label: string;
  /** The first column says what the row is about. */
  columns: readonly DataTableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => Key;
  /** Brightens the bar of a row. A status in the row has to say why. */
  needsAttention?: (row: Row) => boolean;
  /**
   * Makes the whole row (or card) open this page on a click. The row must
   * still hold a real link to it, for the keyboard and screen readers; a click
   * on any control inside the row does only what that control does.
   */
  rowLink?: (row: Row) => { to: string; state?: unknown };
};

const none = () => false;

const controls = "a, button, input, select, textarea, label, summary";

export function DataTable<Row>(props: DataTableProps<Row>) {
  return props.rowLink ? (
    <LinkedRows {...props} rowLink={props.rowLink} />
  ) : (
    <Table {...props} />
  );
}

function LinkedRows<Row>(
  props: DataTableProps<Row> & Required<Pick<DataTableProps<Row>, "rowLink">>,
) {
  const navigate = useNavigate();
  return (
    <Table
      {...props}
      onRowClick={(row, event) => {
        const target = event.target as Element;
        if (target.closest(controls)) return;
        // Selecting text in the row is not a click on it.
        if (window.getSelection()?.toString()) return;
        const { to, state } = props.rowLink(row);
        void navigate(to, { state });
      }}
    />
  );
}

// The table needs 48 rem of its own, not of the window: the menu may be open.
// Without them each row becomes a card, and its cells show their own titles.
// Changing `display` can make a browser drop the table semantics, so every
// part names its role explicitly and the header stays for screen readers.
function Table<Row>({
  label,
  columns,
  rows,
  rowKey,
  needsAttention = none,
  onRowClick,
}: DataTableProps<Row> & {
  onRowClick?: (row: Row, event: MouseEvent<HTMLTableRowElement>) => void;
}) {
  return (
    <div className="@container min-w-0">
      <div className="@3xl:border-line @3xl:bg-surface-raised @3xl:shadow-card @3xl:overflow-hidden @3xl:rounded-lg @3xl:border">
        <table
          role="table"
          aria-label={label}
          className="block w-full border-collapse text-left text-sm font-medium tabular-nums @3xl:table"
        >
          <thead
            role="rowgroup"
            className="sr-only @3xl:not-sr-only @3xl:table-header-group"
          >
            <tr role="row" className="bg-tabela-cabecalho">
              {columns.map(({ header }, index) => (
                <th
                  key={header}
                  scope="col"
                  role="columnheader"
                  className={`font-display text-ink-muted text-caption h-11 px-3 py-2 font-semibold tracking-wider uppercase ${
                    index === 0 ? "pl-4 text-left" : "text-center"
                  }`}
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup" className="grid gap-3 @3xl:table-row-group">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                role="row"
                data-attention={needsAttention(row) || undefined}
                onClick={onRowClick && ((event) => onRowClick(row, event))}
                className={`${onRowClick ? "hover:border-azul @3xl:hover:bg-item-atual cursor-pointer" : ""} ui-list-item ui-row border-line bg-surface-raised shadow-card grid grid-cols-2 gap-3 rounded-lg border p-4 @3xl:table-row @3xl:rounded-none @3xl:border-0 @3xl:border-t @3xl:bg-transparent @3xl:p-0 @3xl:shadow-none`}
              >
                {columns.map(
                  ({ header, cell, labelled = true, wide }, index) => (
                    <td
                      key={header}
                      role="cell"
                      className={`min-w-0 break-words @3xl:h-13.5 @3xl:px-3 @3xl:py-3 ${
                        index === 0
                          ? "font-display text-menu col-span-2 font-bold @3xl:pl-4"
                          : `${wide ? "col-span-2" : ""} @3xl:text-center`
                      }`}
                    >
                      {index > 0 && labelled ? (
                        <span
                          aria-hidden="true"
                          data-mobile-label=""
                          className="font-display text-ink-muted text-caption block font-semibold @3xl:hidden"
                        >
                          {header}
                        </span>
                      ) : null}
                      {cell(row)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
