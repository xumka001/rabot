// Pure money and state rules for a future server-side integration.
export function splitReward(grossGrosz){
 if(!Number.isSafeInteger(grossGrosz)||grossGrosz<100||grossGrosz>10000000)throw Error('invalid amount');
 // Round the 10% platform share to the nearest grosz, ties upward.
 const feeGrosz=Math.floor((grossGrosz+5)/10);
 return {grossGrosz,feeGrosz,recruiterGrosz:grossGrosz-feeGrosz,currency:'PLN'};
}
export function validRewardTerm(days){return days===14||days===21||days===30}
const transitions={
 funding_pending:['funded','cancelled'], funded:['qualifying','refund_pending','disputed'],
 qualifying:['eligible','refund_pending','disputed'], eligible:['transfer_pending','refund_pending','disputed'],
 transfer_pending:['transferred','eligible','disputed'], transferred:['disputed'],
 refund_pending:['refunded','disputed'], disputed:[], refunded:[],cancelled:[]
};
export function canTransition(from,to){return Object.hasOwn(transitions,from)&&transitions[from].includes(to)}
export function premiumActive(entitlement,nowMs){
 const end=Date.parse(entitlement?.active_until||'');
 return entitlement?.status==='active'&&Number.isFinite(end)&&Number.isFinite(nowMs)&&end>nowMs;
}
