// Payments module (docs/payments.md). Client-safe exports only; server code lives in ./server/*.
export { PaymentsSection } from './components/payments-section';
export { PlanDialog } from './components/plan-dialog';
export { allocate, depositAndBalance, totalsOf, nextPart } from './schedule';
export { codesIn, rgPlanCode, manualPlanCode } from './code';
export * from './types';
