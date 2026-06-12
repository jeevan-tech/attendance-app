const XLSX = require('xlsx');

const normalizeProjectName = (sheetName) => {
  const name = sheetName.trim().toLowerCase().replace(/[\s\/\-_]/g, '');
  if (name.includes('campaignmanger') || name.includes('campaignmanager')) return 'Campaign Manger';
  if (name.includes('mytech')) return 'My Tech';
  if (name.includes('podspanner')) return 'Podspanner';
  if (name.includes('monarch')) return 'monarch';
  if (name.includes('binfs')) return 'BinFs';
  if (name.includes('buganizer')) return 'Buganizer';
  if (name.includes('taskflow')) return 'Taskflow';
  if (name.includes('rollouts')) return 'Roll Outs';
  if (name.includes('monitoring') || name.includes('monitioring')) return 'Monitoring';
  if (name.includes('pipercitc')) return 'Piper/Citc';
  if (name.includes('bugsall')) return 'All';
  return sheetName.trim();
};

const normalizeRow = (row) => {
  const norm = {};
  for (const key of Object.keys(row)) {
    const cleanKey = key.toLowerCase().trim().replace(/[\s\._\-]/g, '');
    const val = row[key];
    
    if (cleanKey === 'month') {
      norm.month = String(val).trim();
    } else if (cleanKey === 'product') {
      norm.product = String(val).trim();
    } else if (['totalbugs', 'totalnobugs', 'totalbugs/yaqs'].includes(cleanKey)) {
      norm.total_bugs = Number(val) || 0;
    } else if (['totalyaqs', 'totalyaqstriaged'].includes(cleanKey)) {
      norm.total_yaqs = Number(val) || 0;
    } else if (['escalated', 'escalatedtodev', 'escalatedtodevteam', 'escalatedto'].includes(cleanKey)) {
      norm.escalated = Number(val) || 0;
    } else if (['routed', 'routedtodev', 'routedtodevteam'].includes(cleanKey)) {
      norm.routed = Number(val) || 0;
    } else if (['resolvedbypc', 'handledbypc', 'resolvedbypcteam', 'handledbypcteam', 'pcanswered', 'resolvedbypc_team', 'handledbypc_team', 'resovledbypcteam'].includes(cleanKey)) {
      norm.pc_handled = Number(val) || 0;
    } else if (['handledbydevteam', 'handledbydev', 'enganswered', 'engganswered', 'engganswered%'].includes(cleanKey)) {
      norm.dev_handled = Number(val) || 0;
    } else if (cleanKey === 'communityanswered') {
      norm.community_answered = Number(val) || 0;
    } else if (cleanKey === 'csat') {
      norm.csat = Number(val) || 0;
    } else if (cleanKey === 'dsat') {
      norm.dsat = Number(val) || 0;
    } else if (cleanKey === 'csat%') {
      norm.csat_pct = Number(val) || 0;
    } else if (cleanKey === 'pchandled%' || cleanKey === 'pcanswered%') {
      norm.pc_handled_pct = Number(val) || 0;
    } else if (cleanKey === 'devrouted%') {
      norm.dev_routed_pct = Number(val) || 0;
    } else if (cleanKey === 'devhandled%') {
      norm.dev_handled_pct = Number(val) || 0;
    } else if (cleanKey === 'piper') {
      norm.piper_volume = Number(val) || 0;
    } else if (cleanKey === 'citc') {
      norm.citc_volume = Number(val) || 0;
    }
  }
  if (norm.total_bugs === undefined && norm.total_yaqs !== undefined) norm.total_bugs = norm.total_yaqs;
  if (norm.total_yaqs === undefined && norm.total_bugs !== undefined) norm.total_yaqs = norm.total_bugs;
  return norm;
};

try {
  const filePath = '/Users/jeevansaisantoshbaliji/Downloads/Bugs & YAQS Progress sheet (1) (1).xlsx';
  const wb = XLSX.readFile(filePath);
  
  const projectMap = {};
  
  for (const sheetName of wb.SheetNames) {
      if (sheetName.toLowerCase().includes('deprecated')) continue;
      if (sheetName === 'Bugs All') continue; // Skip Bugs All overview
      
      const ws = wb.Sheets[sheetName];
      const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1 }) || [];
      if (rawRows.length === 0) continue;
      
      const pName = normalizeProjectName(sheetName);
      
      let headerRowIdx = -1;
      for (let r = 0; r < rawRows.length; r++) {
          const row = rawRows[r];
          if (row && row.length > 0) {
              const rowStr = row.map(c => String(c || '').toLowerCase()).join(' ');
              if (rowStr.includes('month') || rowStr.includes('product')) {
                  headerRowIdx = r;
                  break;
              }
          }
      }
      if (headerRowIdx === -1) headerRowIdx = 0;
      const headers = rawRows[headerRowIdx].map(h => String(h || '').trim());
      
      const table1Rows = [];
      const table2Rows = [];
      const table3Rows = [];
      
      let currentTable = 1;
      let table2Headers = [];
      let table3Headers = [];
      
      for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r];
          if (!row || row.length === 0) continue;
          
          const firstCell = String(row[0] || '').trim();
          const firstCellLower = firstCell.toLowerCase();
          
          if (currentTable === 1) {
              if (firstCellLower.includes('total') || firstCellLower.includes('grand')) {
                  currentTable = 2;
                  continue;
              }
              const rowObj = {};
              headers.forEach((h, idx) => {
                  if (h) rowObj[h] = row[idx];
              });
              const norm = normalizeRow(rowObj);
              if (norm.month || norm.product) {
                  table1Rows.push(norm);
              }
          } 
          else if (currentTable === 2) {
              if (firstCellLower === 'year & month') {
                  table2Headers = row.map(h => String(h || '').trim());
                  continue;
              }
              
              if (table2Headers.length > 0) {
                  if (firstCellLower.includes('total') || firstCellLower.includes('grand')) {
                      currentTable = 3;
                      continue;
                  }
                  
                  const rowObj = {};
                  table2Headers.forEach((h, idx) => {
                      if (h) rowObj[h] = row[idx];
                  });
                  
                  const normObj = {
                      month: String(rowObj['Year & Month'] || rowObj['Month'] || '').trim(),
                      alerts: Number(rowObj['Alerts'] || 0),
                      srcfs_mac: Number(rowObj['SrcFS for Mac'] || 0),
                      piper_quota: Number(rowObj['Piper/CitC Quota'] || 0),
                      throttling: Number(rowObj['Throttling Issues'] || 0),
                      complex_bugs: Number(rowObj['Complex Bugs'] || 0),
                      total_escalated: Number(rowObj['Total Escalated Bugs'] || 0)
                  };
                  if (normObj.month) {
                      table2Rows.push(normObj);
                  }
              }
          }
          else if (currentTable === 3) {
              if (firstCellLower === 'bug id') {
                  table3Headers = row.map(h => String(h || '').trim());
                  continue;
              }
              
              if (table3Headers.length > 0) {
                  const rowObj = {};
                  table3Headers.forEach((h, idx) => {
                      if (h) rowObj[h] = row[idx];
                  });
                  
                  const normObj = {
                      bug_id: String(rowObj['Bug ID'] || '').trim(),
                      bug_type: String(rowObj['Bug Types'] || '').trim(),
                      doc_link: String(rowObj['Document Link Access'] || '').trim(),
                      reason: String(rowObj['Reason for Escalation'] || '').trim(),
                      training: String(rowObj['Training Required'] || '').trim()
                  };
                  if (normObj.bug_id && normObj.bug_id !== 'undefined') {
                      table3Rows.push(normObj);
                  }
              }
          }
      }
      
      if (table1Rows.length > 0) {
          if (!projectMap[pName]) projectMap[pName] = { table1: [], table2: [], table3: [] };
          projectMap[pName].table1 = projectMap[pName].table1.concat(table1Rows);
          projectMap[pName].table2 = projectMap[pName].table2.concat(table2Rows);
          projectMap[pName].table3 = projectMap[pName].table3.concat(table3Rows);
      }
  }

  for (const pName of Object.keys(projectMap)) {
      console.log(`\n========================================`);
      console.log(`PROJECT PAYLOAD FOR: ${pName}`);
      const data = projectMap[pName];
      console.log(`Table 1 (Monthly Stats) Rows: ${data.table1.length}`);
      console.log(`First Table 1 row:`, data.table1[0]);
      
      console.log(`Table 2 (Escalation Categories) Rows: ${data.table2.length}`);
      if (data.table2.length > 0) console.log(`First Table 2 row:`, data.table2[0]);
      
      console.log(`Table 3 (Bug Details) Rows: ${data.table3.length}`);
      if (data.table3.length > 0) console.log(`First Table 3 row:`, data.table3[0]);
  }
} catch (error) {
  console.error("Error running parser test:", error);
}
