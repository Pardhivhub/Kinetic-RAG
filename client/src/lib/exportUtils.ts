/**
 * Export utility functions for data export
 */

export function exportToCSV(
  data: Record<string, unknown>[],
  filename: string = "export.csv"
): void {
  if (!data || data.length === 0) {
    console.warn("No data to export");
    return;
  }

  try {
    // Get headers from first row
    const headers = Object.keys(data[0]);

    // Create CSV content
    const csvContent = [
      // Header row
      headers.map((h) => `"${h}"`).join(","),
      // Data rows
      ...data.map((row) =>
        headers
          .map((header) => {
            const value = row[header];
            // Escape quotes and wrap in quotes
            const stringValue = String(value ?? "");
            return `"${stringValue.replace(/"/g, '""')}"`;
          })
          .join(",")
      ),
    ].join("\n");

    // Create blob and download
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Clean up
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Failed to export CSV:", error);
  }
}

export function findNumericColumn(
  data: Record<string, unknown>[]
): string | null {
  if (!data || data.length === 0) return null;

  const firstRow = data[0];
  for (const [key, value] of Object.entries(firstRow)) {
    if (typeof value === "number") {
      return key;
    }
  }

  return null;
}

export function findStringColumn(
  data: Record<string, unknown>[]
): string | null {
  if (!data || data.length === 0) return null;

  const firstRow = data[0];
  for (const [key, value] of Object.entries(firstRow)) {
    if (typeof value === "string") {
      return key;
    }
  }

  return null;
}
