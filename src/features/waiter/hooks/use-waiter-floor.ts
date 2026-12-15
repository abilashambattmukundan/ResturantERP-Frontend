import { useQuery } from '@tanstack/react-query';
import { diningService } from '../../../shared/services/dining-service';

export type WaiterDiningArea = { id: string; code: string; name: string; floorOrSection?: string; isActive: boolean; displayOrder: number };
export type WaiterDiningTable = { id: string; diningAreaId: string; diningAreaName: string; tableCode: string; seatingCapacity: number; qrIdentifier?: string | null; isActive: boolean; displayOrder: number; activeOrderCount: number; isOccupied: boolean; assignedWaiterObjectId?: string | null; assignedWaiterDisplayName?: string | null; activeOrderIds: string[]; mergeGroupId?: string | null; isMergedGroupTarget?: boolean; isMergedGroupSource?: boolean; mergeGroupLabel?: string | null; mergedTableCodes?: string[] | null };
export type WaiterFloorData = { areas: WaiterDiningArea[]; tables: WaiterDiningTable[] };

export function useWaiterFloor(branchId: string) {
  return useQuery<WaiterFloorData>({
    queryKey: ['waiter', 'floor', branchId],
    queryFn: () => diningService.waiterFloor(branchId) as Promise<WaiterFloorData>,
    enabled: Boolean(branchId),
    refetchInterval: 15000,
  });
}
