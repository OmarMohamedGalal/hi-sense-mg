/** Regenerate test-files/*.xlsx used to verify category-scoped imports. */
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';

const outDir = path.join(process.cwd(), 'test-files');
fs.mkdirSync(outDir, { recursive: true });

const laptopWb = new ExcelJS.Workbook();
const laptopSheet = laptopWb.addWorksheet('Laptops');
laptopSheet.addRows([
    ['Model', 'Specs', 'Price'],
    ['', 'Test Laptops Section', ''],
    ['HP ProBook TEST-1', 'i5 / 8GB / 256GB', 9999],
    ['Dell Latitude TEST-2', 'i7 / 16GB / 512GB', 14999],
]);
await laptopWb.xlsx.writeFile(path.join(outDir, 'test-laptops-only.xlsx'));

const pcWb = new ExcelJS.Workbook();
const pcSheet = pcWb.addWorksheet('PC Parts');
pcSheet.addRows([
    ['Item', 'Price'],
    ['RAM 8GB TEST', 500],
    ['SSD 256GB TEST', 1200],
    ['Mouse USB TEST', 150],
]);
await pcWb.xlsx.writeFile(path.join(outDir, 'test-pcs-only.xlsx'));

console.log('Created test-files/test-laptops-only.xlsx and test-files/test-pcs-only.xlsx');
