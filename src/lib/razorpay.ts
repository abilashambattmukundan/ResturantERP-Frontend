declare global { interface Window { Razorpay?: new (options: Record<string, unknown>) => { open: () => void } } }
export async function openRazorpayCheckout(input:{key:string;orderId:string;amount:number;currency:string;name:string;description:string;customerName?:string;customerPhone?:string;onSuccess:()=>void}):Promise<void>{
 if(!window.Razorpay){
  await new Promise<void>((resolve,reject)=>{const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.async=true;script.onload=()=>resolve();script.onerror=()=>reject(new Error('Razorpay checkout could not be loaded.'));document.head.appendChild(script);});
 }
 if(!window.Razorpay)throw new Error('Razorpay checkout is unavailable.');
 const checkout=new window.Razorpay({key:input.key,amount:Math.round(input.amount*100),currency:input.currency,name:input.name,description:input.description,order_id:input.orderId,prefill:{name:input.customerName??'',contact:input.customerPhone??''},handler:input.onSuccess,theme:{color:'#7b67e8'}});
 checkout.open();
}
