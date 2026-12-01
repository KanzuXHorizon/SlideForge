import { useState } from 'react';
import { resolveTableData, tableLimits, type LocaleTag, type Slide, type TableData } from '@slideforge/contracts';
import { useLocale } from './locale';

export function TableFields({ table, data, locale, change }: {
  table: TableData;
  data: Pick<Slide, 'rows' | 'visualData'>;
  locale: LocaleTag;
  change: (table: TableData) => void;
}) {
  const { t } = useLocale();
  const [column, setColumn] = useState(0);
  const active = Math.min(column, table.headers.length - 1);
  const linked = table.source === 'chart';
  const resolved = resolveTableData({ ...data, visualData: { ...data.visualData, table } }, locale);
  const rowCount = resolved.rows.length;

  function updateCell(row: number, value: string) {
    change({ ...table, rows: table.rows.map((cells, index) => index === row
      ? Array.from({ length: Math.max(cells.length, table.headers.length) },
        (_, cell) => cell === active ? value || null : cells[cell] ?? null)
      : cells) });
  }

  function addColumn() {
    setColumn(table.headers.length);
    change({ ...table, headers: [...table.headers, ''] });
  }

  return <details className="chart-import">
    <summary>{t('Table data')}</summary>
    <div className="motion-fields">
      <label className="checkbox"><input type="checkbox" checked={linked}
        onChange={(event) => change({ ...table, source: event.target.checked ? 'chart' : undefined })} />
      {t('Use chart data for table')}</label>
      {linked ? <p className="muted" role="status">{t('{count} linked rows', { count: rowCount })}</p> : <>
        <label>{t('Table column to edit')}<select value={active} onChange={(event) => setColumn(Number(event.target.value))}>
          {table.headers.map((header, index) => <option key={index} value={index}>{header || t('Column {number}', { number: index + 1 })}</option>)}
        </select></label>
        <label>{t('Table column header')}<input value={table.headers[active]} maxLength={tableLimits.labelLength}
          onChange={(event) => change({ ...table, headers: table.headers.map((header, index) => index === active ? event.target.value : header) })} /></label>
        <label>{t('Table column alignment')}<select value={table.align?.[active] ?? 'left'} onChange={(event) => {
          const value = event.target.value as 'left' | 'right' | 'center';
          change({ ...table, align: table.headers.map((_, index) => index === active ? value : table.align?.[index] ?? 'left') });
        }}>
          <option value="left">{t('Left')}</option><option value="center">{t('Center')}</option><option value="right">{t('Right')}</option>
        </select></label>
        <table className="table-cell-grid">
          <thead><tr><th scope="col">{t('Table cell')}</th><th scope="col"><span className="sr-only">{t('Actions')}</span></th></tr></thead>
          <tbody>{table.rows.map((row, index) => <tr key={index}>
            <td><input value={row[active] ?? ''} maxLength={tableLimits.labelLength} aria-label={t('Table cell {row}', { row: index + 1 })}
              onChange={(event) => updateCell(index, event.target.value)} /></td>
            <td><button type="button" className="remove" aria-label={t('Remove table row {row}', { row: index + 1 })}
              onClick={() => change({ ...table, rows: table.rows.filter((_, rowIndex) => rowIndex !== index),
                highlightRow: table.highlightRow === index ? undefined : table.highlightRow !== undefined && table.highlightRow > index
                  ? table.highlightRow - 1 : table.highlightRow })}>×</button></td>
          </tr>)}</tbody>
        </table>
        <div className="crop-actions">
          <button type="button" className="secondary" disabled={table.rows.length >= tableLimits.rows}
            onClick={() => change({ ...table, rows: [...table.rows, table.headers.map(() => null)] })}>{t('Add table row')}</button>
          <button type="button" className="secondary" disabled={table.headers.length >= tableLimits.columns} onClick={addColumn}>{t('Add table column')}</button>
          <button type="button" className="secondary" disabled={table.headers.length <= 1} onClick={() => {
            const keepColumn = (_: unknown, index: number) => index !== active;
            change({ ...table, headers: table.headers.filter(keepColumn), rows: table.rows.map((row) => row.filter(keepColumn)),
              align: table.align?.filter(keepColumn) });
            setColumn(Math.max(0, active - 1));
          }}>{t('Remove table column')}</button>
        </div>
      </>}
      {rowCount > tableLimits.displayedRows && <p className="muted">{t('Slide shows the first {count} rows.', { count: tableLimits.displayedRows })}</p>}
    </div>
  </details>;
}
