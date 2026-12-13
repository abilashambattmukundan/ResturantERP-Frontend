import { api } from '../../lib/api';
export const diningService = {
  resolveQr: async (branchId:string,qrIdentifier:string) => (await api.get('/branches/'+branchId+'/dining-tables/qr/'+encodeURIComponent(qrIdentifier))).data,
  waiterFloor: async (branchId:string) => (await api.get('/branches/'+branchId+'/waiter/floor')).data,
  areas: async (branchId:string) => (await api.get('/branches/'+branchId+'/dining-areas/')).data,
  createArea: async (branchId:string,body:unknown) => (await api.post('/branches/'+branchId+'/dining-areas/',body)).data,
  updateArea: async (branchId:string,areaId:string,body:unknown) => (await api.put('/branches/'+branchId+'/dining-areas/'+areaId,body)).data,
  setAreaStatus: async (branchId:string,areaId:string,isActive:boolean) => (await api.patch('/branches/'+branchId+'/dining-areas/'+areaId+'/status',{isActive})).data,
  prices: async (branchId:string,areaId:string,productId?:string) => (await api.get('/branches/'+branchId+'/dining-areas/'+areaId+'/prices',{params:{productId}})).data,
  addPrice: async (branchId:string,areaId:string,body:unknown) => (await api.post('/branches/'+branchId+'/dining-areas/'+areaId+'/prices',body)).data,
  tables: async (branchId:string,areaId?:string) => (await api.get('/branches/'+branchId+'/dining-tables/',{params:{areaId}})).data,
  createTable: async (branchId:string,body:unknown) => (await api.post('/branches/'+branchId+'/dining-tables/',body)).data,
  updateTable: async (branchId:string,tableId:string,body:unknown) => (await api.put('/branches/'+branchId+'/dining-tables/'+tableId,body)).data,
  setTableStatus: async (branchId:string,tableId:string,isActive:boolean) => (await api.patch('/branches/'+branchId+'/dining-tables/'+tableId+'/status',{isActive})).data,
};
