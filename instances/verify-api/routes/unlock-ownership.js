/**
 * Who is allowed to pay for the unlock of a chain.
 *
 * The unlock charge is bound to the chain, not to the caller: the price was
 * decided when the human answered, and the asset is the one the admission was
 * paid in. Nothing in the current flow checks that the wallet paying the
 * unlock is the wallet that paid the admission, so anyone holding a verify_id
 * could buy the result. On our own traffic that hole has never been exercised
 * (5708 unlock attempts, all of them 402 probes, none with a proven wallet),
 * but that is a fact about the traffic, not about the rule.
 *
 * The rule this module applies: the unlock payer must be the wallet that paid
 * the admission. The payer is read from the x402 EIP-3009 authorization the
 * caller signed, not from a request field, so it is a fact the caller cannot
 * state without also being able to move the funds.
 *
 * Refusing happens with a 4xx before settlement. x402 cancels settlement for
 * a non-2xx handler response, so a refused unlock never takes money.
 */
import { decodePaymentSignatureHeader } from '@x402/core/http';

const lower = (s) => String(s ?? '').toLowerCase();

/** The wallet that signed this x402 payment, or null. Never throws. */
export function payerFromSignature(req) {
  const header = req.get('payment-signature');
  if (!header) return null;
  try {
    const payload = decodePaymentSignatureHeader(String(header));
    const from = payload?.payload?.authorization?.from;
    return typeof from === 'string' && from ? from : null;
  } catch {
    return null;
  }
}

/**
 * Returns { allowed: true, payer } or { allowed: false, payer, reason }.
 *
 * Two refusals, deliberately kept apart:
 *  - 'no payer': the signature did not parse, so we cannot name a payer. This
 *    is not the same as a wrong payer and must not be reported as one.
 *  - 'payer is not the admission payer': the two wallets differ. This is the
 *    case the rule exists for.
 *
 * A chain with no recorded entry payer is treated as unowned and refused: an
 * unknown owner is not an owner.
 */
export function checkUnlockOwnership(chain, payer) {
  const owner = chain?.entry_payer ? lower(chain.entry_payer) : null;
  if (!payer) return { allowed: false, payer: null, reason: 'no payer' };
  if (!owner) return { allowed: false, payer, reason: 'chain has no recorded admission payer' };
  if (lower(payer) !== owner) {
    return { allowed: false, payer, reason: 'payer is not the admission payer' };
  }
  return { allowed: true, payer };
}
