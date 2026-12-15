export type WaiterTableLookup = {
  tableId: string;
  tableCode: string;
  diningAreaName: string;
  seatingCapacity: number;
};

export type WaiterStaffDirectoryEntry = {
  objectId: string;
  assignedTableCount: number;
  displayName?: string | null;
};
