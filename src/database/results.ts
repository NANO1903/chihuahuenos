import type { DeleteResult, InsertResult, UpdateResult } from "typeorm";

export async function returnedRows<T>(
  operation: Promise<InsertResult | UpdateResult | DeleteResult>,
): Promise<T[]> {
  const { raw } = await operation;
  if (!Array.isArray(raw)) return [];
  return (Array.isArray(raw[0]) ? raw[0] : raw) as T[];
}

export async function returnedRow<T>(
  operation: Promise<InsertResult | UpdateResult | DeleteResult>,
): Promise<T | undefined> {
  return (await returnedRows<T>(operation))[0];
}

export function multiplyFare(unitPrice: string, count: number): string {
  const total = BigInt(unitPrice.replace(".", "")) * BigInt(count);
  return total / 100n + "." + (total % 100n).toString().padStart(2, "0");
}
