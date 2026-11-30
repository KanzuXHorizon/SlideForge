import { useRef, useState } from 'react';
import { chartImportLimit, parseChartImport, type ChartImportData } from './chart-import';
import { useLocale } from './locale';

const errors = {
  size: 'Chart data must be under 16 KB.',
  empty: 'Enter at least one data row.',
  count: 'This chart accepts up to six data rows.',
  seriesHeader: 'Select the header option to name each series.',
  seriesCount: 'Import up to five series and twelve categories.',
  seriesNames: 'Use a distinct name of 1–24 characters for each series.',
  missingSeriesValues: 'Enter at least one numeric value.',
  columns: 'Row {row} must have a category and a value.',
  category: 'Row {row} needs a category of 1–24 characters.',
  value: 'Row {row} needs a number from −1 billion to 1 billion.',
} as const;

export function ChartImportFields({ apply, acceptsSeries }: { apply: (data: ChartImportData) => void; acceptsSeries: boolean }) {
  const { t } = useLocale();
  const [text, setText] = useState('');
  const [header, setHeader] = useState(false);
  const [fileError, setFileError] = useState('');
  const [reading, setReading] = useState(false);
  const request = useRef(0);
  const disclosure = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const result = parseChartImport(text, header, acceptsSeries);
  const error = result.error;

  async function readFile(file: File) {
    const attempt = ++request.current;
    setFileError('');
    if (file.size > chartImportLimit) {
      setReading(false);
      setFileError(t(errors.size));
      return;
    }
    setReading(true);
    try {
      const input = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      if (attempt === request.current) setText(input);
    } catch {
      if (attempt === request.current) setFileError(t('Could not read the chart file as UTF-8.'));
    } finally {
      if (attempt === request.current) setReading(false);
    }
  }

  return <details ref={disclosure} className="chart-import">
    <summary ref={trigger}>{t('Import chart data')}</summary>
    <div className="motion-fields">
      <label>{t('CSV or TSV file')}<input type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void readFile(file);
          event.target.value = '';
        }} /></label>
      <label>{t('CSV or TSV data')}<textarea rows={5} value={text} aria-describedby="chart-import-format"
        onChange={(event) => {
          request.current++;
          setReading(false);
          setText(event.target.value);
          setFileError('');
        }} /></label>
      <p className="muted" id="chart-import-format">{t(acceptsSeries
        ? 'Put categories first, followed by value columns. Use a tab or semicolon with decimal commas.'
        : 'Use two columns: category and value. Use a tab or semicolon when decimals use commas.')}</p>
      <label className="checkbox"><input type="checkbox" checked={header} onChange={(event) => setHeader(event.target.checked)} />
        {t('First row contains headers')}</label>
      {fileError ? <p className="problem" role="alert">{fileError}</p> : text.trim() && error &&
        <p className="problem" role="alert">{t(errors[error.code], 'row' in error ? { row: error.row } : undefined)}</p>}
      {result.data && !fileError && !reading && <p role="status">{result.data.named
        ? t('{rows} categories and {series} series ready.', { rows: result.data.named.categories.length, series: result.data.named.series.length })
        : t('{count} rows ready to replace the chart draft.', { count: result.data.rows.length })}</p>}
      <button type="button" className="secondary" disabled={!result.data || !!fileError || reading} onClick={() => {
        if (result.data) {
          apply(result.data);
          setText('');
          if (disclosure.current) disclosure.current.open = false;
          trigger.current?.focus();
        }
      }}>{t('Replace data rows')}</button>
    </div>
  </details>;
}
