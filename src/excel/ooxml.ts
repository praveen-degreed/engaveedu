import { strToU8, zipSync } from 'fflate';

/** Cell looks. The order must match CELL_STYLES. */
export type Style =
  | 'plain'
  | 'title'
  | 'subtitle'
  | 'header'
  | 'date'
  | 'money'
  | 'paise'
  | 'percent'
  | 'month'
  | 'label'
  | 'big'
  | 'bigPercent'
  | 'bigCount'
  | 'sample'
  | 'sampleDate'
  | 'sampleMoney';
export type Cell = { v: string | number; f?: string /* formula, never text from the user */; s?: Style } | null;
export interface Validation {
  range: string;
  formula: string;
  soft?: boolean /* warn, but allow other words */;
  title: string;
  message: string;
}
export interface Sheet {
  name: string;
  widths: number[];
  rows: Map<number, Cell[]> /* by Excel row number */;
  freezeRow?: number;
  filter?: string;
  validations?: Validation[];
}

const BAD_CHARS =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;
export const escapeXml = (s: string) =>
  s.replace(BAD_CHARS, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Excel reads _x0041_ inside text as a code, so a real one is escaped. A cell holds at most 32767 characters. */
const cellText = (s: string) =>
  escapeXml(
    s
      .replace(/\r\n?/g, '\n')
      .slice(0, 32767)
      .replace(/_(?=x[0-9a-f]{4}_)/gi, '_x005F_'),
  );

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG = 'http://schemas.openxmlformats.org/package/2006';
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

/** Indian grouping: 12,34,567. Excel allows two conditions, which cover lakhs and crores. */
const RUPEE = '[$₹-4009]';
const indian = (end: string) =>
  `[>=10000000]${RUPEE}##\\,##\\,##\\,##0${end};[>=100000]${RUPEE}##\\,##\\,##0${end};${RUPEE}#,##0${end}`;
const FORMATS = { date: 164, money: 165, paise: 166, percent: 167, month: 168 };
const FORMAT_CODES: [number, string][] = [
  [164, 'dd-mmm-yyyy'],
  [165, indian('')],
  [166, indian('.00')],
  [167, '0.0%'],
  [168, 'mmm yyyy'],
];
const FONTS = [
  '<sz val="11"/><color rgb="FF263238"/>',
  '<b/><sz val="18"/><color rgb="FF16324F"/>',
  '<sz val="10"/><color rgb="FF5B6B7A"/>',
  '<b/><sz val="11"/><color rgb="FFFFFFFF"/>',
  '<b/><sz val="11"/><color rgb="FF16324F"/>',
  '<b/><sz val="16"/><color rgb="FF16324F"/>',
  '<i/><sz val="11"/><color rgb="FF7A5B00"/>',
];
const FILLS = ['FF16324F', 'FFE8F4F8', 'FFFFF3CD']; // navy, pale blue, sample yellow; ids start at 2
// [number format, font, fill, extra alignment]
const CELL_STYLES: Record<Style, [number, number, number, string?]> = {
  plain: [0, 0, 0],
  title: [0, 1, 0],
  subtitle: [0, 2, 0],
  header: [0, 3, 2, 'horizontal="center" vertical="center"'],
  date: [FORMATS.date, 0, 0, 'horizontal="center"'],
  money: [FORMATS.money, 0, 0],
  paise: [FORMATS.paise, 0, 0],
  percent: [FORMATS.percent, 0, 0],
  month: [FORMATS.month, 0, 0, 'horizontal="left"'],
  label: [0, 4, 3],
  big: [FORMATS.money, 5, 3, 'horizontal="left"'],
  bigPercent: [FORMATS.percent, 5, 3, 'horizontal="left"'],
  bigCount: [1, 5, 3, 'horizontal="left"'],
  sample: [0, 6, 4],
  sampleDate: [FORMATS.date, 6, 4, 'horizontal="center"'],
  sampleMoney: [FORMATS.money, 6, 4],
};
const STYLE_ID = Object.fromEntries(Object.keys(CELL_STYLES).map((k, i) => [k, i])) as Record<Style, number>;

function stylesXml(): string {
  const xfs = Object.values(CELL_STYLES).map(
    ([n, font, fill, align]) =>
      `<xf numFmtId="${n}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"${align ? ` applyAlignment="1"><alignment ${align}/></xf>` : '/>'}`,
  );
  const fills = [
    '<patternFill patternType="none"/>',
    '<patternFill patternType="gray125"/>',
    ...FILLS.map((c) => `<patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill>`),
  ];
  return (
    `${HEAD}<styleSheet xmlns="${NS}"><numFmts count="${FORMAT_CODES.length}">${FORMAT_CODES.map(([i, c]) => `<numFmt numFmtId="${i}" formatCode="${escapeXml(c)}"/>`).join('')}</numFmts>` +
    `<fonts count="${FONTS.length}">${FONTS.map((f) => `<font>${f}<name val="Calibri"/><family val="2"/></font>`).join('')}</fonts>` +
    `<fills count="${fills.length}">${fills.map((f) => `<fill>${f}</fill>`).join('')}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>` +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
  );
}

/** 0 is A, 26 is AA. */
export const columnName = (i: number): string =>
  (i >= 26 ? columnName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));

function sheetXml(sheet: Sheet, share: (s: string) => number, first: boolean): string {
  const rows = [...sheet.rows]
    .sort((a, b) => a[0] - b[0])
    .map(([r, cells]) => {
      const xml = cells
        .map((c, i) => {
          if (!c) return '';
          const at = `<c r="${columnName(i)}${r}" s="${STYLE_ID[c.s ?? 'plain']}"`;
          const f = c.f ? `<f>${escapeXml(c.f)}</f>` : '';
          if (typeof c.v === 'number') return `${at}>${f}<v>${isFinite(c.v) ? c.v : 0}</v></c>`;
          if (f) return `${at} t="str">${f}<v>${cellText(c.v)}</v></c>`;
          return c.v === '' ? `${at}/>` : `${at} t="s"><v>${share(c.v)}</v></c>`;
        })
        .join('');
      return `<row r="${r}">${xml}</row>`;
    });
  const top = sheet.freezeRow;
  const pane = top
    ? `<pane ySplit="${top}" topLeftCell="A${top + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${top + 1}" sqref="A${top + 1}"/>`
    : '';
  const checks = (sheet.validations ?? []).map(
    (v) =>
      `<dataValidation type="list" errorStyle="${v.soft ? 'warning' : 'stop'}" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorTitle="${escapeXml(v.title)}" error="${escapeXml(v.message)}" sqref="${v.range}"><formula1>${escapeXml(v.formula)}</formula1></dataValidation>`,
  );
  return (
    `${HEAD}<worksheet xmlns="${NS}"><sheetViews><sheetView showGridLines="${top ? 1 : 0}"${first ? ' tabSelected="1"' : ''} workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>` +
    `<cols>${sheet.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData>` +
    (sheet.filter ? `<autoFilter ref="${sheet.filter}"/>` : '') +
    (checks.length ? `<dataValidations count="${checks.length}">${checks.join('')}</dataValidations>` : '') +
    '<pageMargins left="0.5" right="0.5" top="0.75" bottom="0.75" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape"/></worksheet>'
  );
}

/** Builds the .xlsx bytes. User text only ever goes into the shared text list, so it can never run as a formula. */
export function buildXlsx(sheets: Sheet[]): Uint8Array {
  const strings = new Map<string, number>();
  let uses = 0;
  const share = (s: string) => {
    uses++;
    let i = strings.get(s);
    if (i === undefined) {
      i = strings.size;
      strings.set(s, i);
    }
    return i;
  };
  const files: Record<string, string> = {};
  sheets.forEach((s, i) => {
    files[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(s, share, i === 0);
  });
  const n = sheets.length;
  files['xl/sharedStrings.xml'] =
    `${HEAD}<sst xmlns="${NS}" count="${uses}" uniqueCount="${strings.size}">${[...strings.keys()].map((s) => `<si><t xml:space="preserve">${cellText(s)}</t></si>`).join('')}</sst>`;
  files['xl/styles.xml'] = stylesXml();
  const filters = sheets
    .map((s, i) =>
      s.filter
        ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${s.name}!${s.filter.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}</definedName>`
        : '',
    )
    .join('');
  files['xl/workbook.xml'] =
    `${HEAD}<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${filters ? `<definedNames>${filters}</definedNames>` : ''}</workbook>`;
  files['xl/_rels/workbook.xml.rels'] =
    `${HEAD}<Relationships xmlns="${PKG}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}` +
    `<Relationship Id="rId${n + 1}" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId${n + 2}" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`;
  files['_rels/.rels'] =
    `${HEAD}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  files['[Content_Types].xml'] =
    `${HEAD}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TYPE}.worksheet+xml"/>`).join('')}` +
    `<Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${TYPE}.sharedStrings+xml"/></Types>`;
  const order = ['[Content_Types].xml', '_rels/.rels', ...Object.keys(files).filter((k) => k.startsWith('xl/'))];
  return zipSync(Object.fromEntries(order.map((k) => [k, strToU8(files[k])])), { level: 6 });
}
