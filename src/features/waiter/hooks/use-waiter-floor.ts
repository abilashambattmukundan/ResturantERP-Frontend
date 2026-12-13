import { useQuery } from '@tanstack/react-query';
import { diningService } from '../../../shared/services/dining-service';

export type WaiterDiningArea = { id: string; code: string; name: string; floorOrSection?: string; isActive: boolean; displayOrder: number };
export type WaiterDiningTable = { id: string; diningAreaId: string; diningAreaName: string; tableCode: string; seatingCapacity: number; qrIdentifier?: string | null; isActive: boolean; displayOrder: number };

export function useWaiterFloor(branchId: string) {
  const areas = useQuery({
    queryKey: ['waiter', 'dining-areas', branchId],
    queryFn: () => diningService.areas(branchId),
    enabled: Boolean(branchId),
  });
  const tables = useQuery({
    queryKey: ['waiter', 'dining-tables', branchId],
    queryFn: () => diningService.tables(branchId),
    enabled: Boolean(branchId),
  });
  return { areas, tables };
}
