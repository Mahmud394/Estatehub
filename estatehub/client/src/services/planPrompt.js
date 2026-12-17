// Small helpers shared by api.js, AuthContext and PlanPrompt.
export const PLAN_PROMPT_FLAG = 'eh_plan_prompt'; // set at login/register, read once by PlanPrompt
export const PLAN_SHOWN_KEY = 'eh_plan_shown_for'; // id of the user who already saw the welcome prompt in this browser session
export const PLAN_LIMIT_EVENT = 'eh-plan-limit'; // fired when the API refuses something because of a Free plan limit

export function markPlanPrompt() {
  try { sessionStorage.setItem(PLAN_PROMPT_FLAG, '1'); } catch { /* storage blocked: no welcome prompt */ }
}

// The backend's limit messages: "The Free plan allows N listings / saved searches. ..." and "Alerts are a Premium feature."
export const isPlanLimit = (status, message) => status === 403 && /Free plan allows|is a Premium feature/.test(message || '');

// Fired by the payment forms right after a manual payment request is sent, so PaymentSentDialog can say what happens next.
export const PAYMENT_SENT_EVENT = 'eh-payment-sent';
export function announcePaymentSent(what) {
  window.dispatchEvent(new CustomEvent(PAYMENT_SENT_EVENT, { detail: { what } }));
}
