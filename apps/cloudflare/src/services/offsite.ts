// =============================================================================
//  Offsite repairs
//  ---------------------------------------------------------------------------
//  Sometimes a repairer takes an item home to work on, and brings it back at a
//  later session. The repair is then "offsite". It is still open: it does not
//  count as finished, and it stays on the dashboard until someone carries on
//  with it.
//
//  Two things must be true before an item leaves the hall:
//    - someone is taking it, so the cafe knows where it is, and
//    - the cafe can reach the visitor when it is ready. A mistyped phone
//      number is only found out weeks later, when it is too late to ask.
//  The website asks whoever is at the desk to read the details back to the
//  visitor. The server checks that there are details to read.
// =============================================================================

export interface OffsiteProblem {
  error: string;
  code: string;
}

export function offsiteProblem(job: {
  repairerId: string | null | undefined;
  customerContact: string | null | undefined;
}): OffsiteProblem | null {
  if (!job.repairerId) {
    return { error: 'Choose the repairer who is taking the item home.', code: 'offsite/repairer_required' };
  }
  if (!job.customerContact?.trim()) {
    return {
      error: "Add the visitor's phone number or email before the item goes offsite, so you can reach them when it is ready.",
      code: 'offsite/contact_required',
    };
  }
  return null;
}
