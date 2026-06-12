const XLSX = require('xlsx');

try {
  const filePath = '/Users/jeevansaisantoshbaliji/Downloads/Bugs & YAQS Progress sheet (1) (1).xlsx';
  const workbook = XLSX.readFile(filePath);
  
  console.log("Workbook Sheet Names:", workbook.SheetNames);
  
  workbook.SheetNames.forEach(sheetName => {
    const worksheet = workbook.Sheets[sheetName];
    // Read raw rows (array of arrays)
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    
    console.log(`\n========================================`);
    console.log(`Sheet: ${sheetName}`);
    console.log(`Total Rows: ${data.length}`);
    
    if (data.length > 0) {
      console.log("Headers:", data[0]);
      console.log("First 3 data rows:");
      data.slice(1, 4).forEach((row, index) => {
        console.log(`  Row ${index + 1}:`, row);
      });
    } else {
      console.log("Sheet is empty.");
    }
  });
} catch (error) {
  console.error("Error reading Excel file:", error);
}
