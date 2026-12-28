import type { ExcelApi } from './api';
import * as read from './read';
import * as write from './write';

export const readWorkbook: ExcelApi['readWorkbook'] = read.readWorkbook;
export const buildImport: ExcelApi['buildImport'] = read.buildImport;
export const writeWorkbook: ExcelApi['writeWorkbook'] = write.writeWorkbook;
export const writeTemplate: ExcelApi['writeTemplate'] = write.writeTemplate;
