import { resolve } from "path";
import * as XLSX from "xlsx";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Imports the employee directory from an Excel/CSV export with at least
 * `Emp_ID` and `DisplayName` columns; `FullName`, `Designation`,
 * `Department`, `Gender`, `Line_Manager` and `Active` are picked up when
 * present. An `Active` column of yes/no (also y/n, true/false, 1/0) controls
 * whether the employee is listed; rows without the column default to active.
 * Existing employees are matched by Emp_ID and updated; new ones are
 * created. Employees in the DB but missing from the file are left
 * untouched (deactivate leavers manually in the DB).
 *
 * Usage:
 *   npx tsx scripts/import-employees.ts [path/to/file.xlsx|.csv]   (default: Userlis-Final.xlsx)
 * On the Docker server:
 *   docker compose exec app npx tsx scripts/import-employees.ts Userlis-Final.xlsx
 */

// Header names normalized to lowercase without spaces/underscores.
const norm = (s: string) => s.toLowerCase().replace(/[\s_]+/g, "");

function pick(row: Record<string, unknown>, ...aliases: string[]): string | null {
  for (const key of Object.keys(row)) {
    if (aliases.includes(norm(key))) {
      const v = String(row[key] ?? "").trim();
      return v.length > 0 ? v : null;
    }
  }
  return null;
}

// Missing column/value means active, so files without the column keep working.
function parseActive(value: string | null): boolean {
  if (value === null) return true;
  return !["no", "n", "false", "0", "inactive"].includes(value.toLowerCase());
}

async function main() {
  const file = resolve(process.cwd(), process.argv[2] ?? "Userlis-Final.xlsx");
  const wb = XLSX.readFile(file); // handles .xlsx and .csv (BOM included)
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });
  if (rows.length === 0) throw new Error(`No data rows found in ${file}`);

  let created = 0, updated = 0, unchanged = 0, skipped = 0;
  const seen = new Set<string>();

  for (const row of rows) {
    const empId = pick(row, "empid", "employeeid");
    const name = pick(row, "displayname", "name");
    if (!empId || !name) {
      console.warn(`Skipping row (missing Emp_ID or DisplayName): ${JSON.stringify(row)}`);
      skipped++;
      continue;
    }
    if (seen.has(empId)) {
      console.warn(`Skipping duplicate Emp_ID ${empId}`);
      skipped++;
      continue;
    }
    seen.add(empId);

    const data = {
      name,
      fullName: pick(row, "fullname"),
      designation: pick(row, "designation"),
      department: pick(row, "department"),
      gender: pick(row, "gender"),
      lineManager: pick(row, "linemanager", "manager"),
      isActive: parseActive(pick(row, "active", "isactive", "status")),
    };

    const existing = await prisma.employee.findUnique({ where: { empId } });
    if (!existing) {
      await prisma.employee.create({ data: { empId, ...data } });
      created++;
    } else if (
      Object.entries(data).some(([k, v]) => existing[k as keyof typeof data] !== v)
    ) {
      await prisma.employee.update({ where: { empId }, data });
      updated++;
    } else {
      unchanged++;
    }
  }

  const total = await prisma.employee.count({ where: { isActive: true } });
  console.log(
    `Import complete: ${created} created, ${updated} updated, ${unchanged} unchanged, ${skipped} skipped. Active employees: ${total}.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
