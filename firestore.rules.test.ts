/**
 * Security Rules Verification Spec (Dirty Dozen) for SKM SDN Bendunganjati.
 * Intended for execution with @firebase/rules-unit-testing against Firestore Emulator.
 */
export const DIRTY_DOZEN_CASES = [
  { name: '1. Unauthenticated list read on responses', expected: 'PERMISSION_DENIED' },
  { name: '2. Non-admin authenticated list read on responses', expected: 'PERMISSION_DENIED' },
  { name: '3. Unverified admin email spoof on responses', expected: 'PERMISSION_DENIED' },
  { name: '4. Shadow field injection on response create', expected: 'PERMISSION_DENIED' },
  { name: '5. Client timestamp forgery on response create', expected: 'PERMISSION_DENIED' },
  { name: '6. Sample flag spoofing by public user', expected: 'PERMISSION_DENIED' },
  { name: '7. Resource exhaustion 15k char feedback', expected: 'PERMISSION_DENIED' },
  { name: '8. Invalid score out of bounds (99 / string)', expected: 'PERMISSION_DENIED' },
  { name: '9. Path ID poisoning with illegal characters', expected: 'PERMISSION_DENIED' },
  { name: '10. Non-admin update on response', expected: 'PERMISSION_DENIED' },
  { name: '11. Non-admin delete on response', expected: 'PERMISSION_DENIED' },
  { name: '12. Non-admin overwrite of school settings', expected: 'PERMISSION_DENIED' },
];
