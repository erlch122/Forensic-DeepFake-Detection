// One Case → many Uploads → one Report per Upload
export const CASES = [
  {
    id: "C-10284",
    title: "Ransomware Incident - Northwind HQ",
    opened: "2025-06-03",
    status: "open",
    flagged: true,
    uploads: [
      {
        id: "U-7840",
        at: "2025-09-12 10:22",
        size: "842 MB",
        notes: "Disk image triage",
        report: { id: "R-101", name: "Timeline Correlation", status: "ok" },
      },
      {
        id: "U-7841",
        at: "2025-09-14 16:40",
        size: "2.1 GB",
        notes: "Full memory capture",
        report: { id: "R-112", name: "Anomaly Summary", status: "err" },
      },
    ],
  },
  {
    id: "C-10235",
    title: "Insider Data Exfiltration - APAC",
    opened: "2025-05-20",
    status: "open",
    flagged: false,
    uploads: [
      {
        id: "U-7732",
        at: "2025-08-28 09:11",
        size: "513 MB",
        notes: "Proxy logs window",
        report: { id: "R-090", name: "DLP Match Set", status: "ok" },
      },
    ],
  },
  {
    id: "C-10188",
    title: "BEC Attempt - Finance",
    opened: "2025-03-30",
    status: "closed",
    flagged: false,
    uploads: [],
  },
];
