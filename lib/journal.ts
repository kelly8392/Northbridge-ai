import {getPublicContent,postPublicContent} from "./market";
export type JournalTrade={id:string;symbol:string;direction:"buy"|"sell";timeframe:string|null;strategy:string|null;entry_price:number;exit_price:number|null;stop_loss:number|null;take_profit:number|null;quantity:number;fees:number;pnl:number|null;risk_amount:number|null;r_multiple:number|null;opened_at:string;closed_at:string|null;setup_notes:string;execution_notes:string;lesson_learned:string};
export type JournalResponse={trades:JournalTrade[];summary:{total:number;closed:number;open:number;net_pnl:number;win_rate:number|null;average_r:number|null}};
export const getJournal=()=>getPublicContent<JournalResponse>("member-trade-journal");
export const createJournalTrade=(input:Record<string,unknown>)=>postPublicContent<{trade:JournalTrade}>("member-trade-journal",{action:"create",...input});
export const closeJournalTrade=(trade_id:string,exit_price:number)=>postPublicContent<{trade:JournalTrade}>("member-trade-journal",{action:"close",trade_id,exit_price});
export const deleteJournalTrade=(trade_id:string)=>postPublicContent<{deleted:boolean}>("member-trade-journal",{action:"delete",trade_id});