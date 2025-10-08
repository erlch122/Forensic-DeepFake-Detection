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
  {
    id: "C-10301",
    title: "Phishing Campaign - Regional Sales",
    opened: "2025-07-09",
    status: "open",
    flagged: true,
    uploads: [
      {
        id: "U-8012",
        at: "2025-09-03 11:05",
        size: "320 MB",
        notes: "Email dump export",
        report: { id: "R-134", name: "Link Analysis", status: "ok" },
      },
    ],
  },
  {
    id: "C-10297",
    title: "Privilege Escalation - DevOps Server",
    opened: "2025-06-28",
    status: "open",
    flagged: false,
    uploads: [
      {
        id: "U-7990",
        at: "2025-09-01 09:58",
        size: "1.7 GB",
        notes: "Sysmon and Event logs",
        report: { id: "R-130", name: "Process Tree Report", status: "err" },
      },
    ],
  },
  {
    id: "C-10312",
    title: "Cloud API Key Leak - GitHub Repository",
    opened: "2025-08-05",
    status: "open",
    flagged: true,
    uploads: [
      {
        id: "U-8120",
        at: "2025-09-19 14:33",
        size: "420 MB",
        notes: "Repo clone archive",
        report: { id: "R-142", name: "Exposure Scan", status: "ok" },
      },
    ],
  },
  {
    id: "C-10245",
    title: "Unauthorized Access - HR System",
    opened: "2025-05-25",
    status: "closed",
    flagged: false,
    uploads: [
      {
        id: "U-7749",
        at: "2025-06-04 12:47",
        size: "230 MB",
        notes: "Access logs export",
        report: { id: "R-095", name: "Session Review", status: "ok" },
      },
    ],
  },
  {
    id: "C-10319",
    title: "Wiper Malware Infection - EMEA",
    opened: "2025-09-02",
    status: "open",
    flagged: true,
    uploads: [
      {
        id: "U-8211",
        at: "2025-09-22 08:41",
        size: "3.6 GB",
        notes: "Disk forensic image",
        report: { id: "R-153", name: "Malware Behavior Trace", status: "err" },
      },
    ],
  },
  {
    id: "C-10322",
    title: "Suspicious Lateral Movement - SOC Alert",
    opened: "2025-09-04",
    status: "open",
    flagged: false,
    uploads: [
      {
        id: "U-8215",
        at: "2025-09-25 11:02",
        size: "280 MB",
        notes: "Network flow export",
        report: { id: "R-156", name: "Pivot Path Graph", status: "ok" },
      },
    ],
  },
  {
    id: "C-10324",
    title: "Credential Stuffing Attack - Web Portal",
    opened: "2025-09-07",
    status: "open",
    flagged: false,
    uploads: [
      {
        id: "U-8221",
        at: "2025-09-27 10:17",
        size: "190 MB",
        notes: "Web access logs",
        report: { id: "R-160", name: "Auth Failure Analysis", status: "ok" },
      },
    ],
  },
  
];

