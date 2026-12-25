/**
 * Returns the appropriate dateCompleted value for a book status transition.
 * Sets an ISO timestamp when entering 'completed' (preserving an existing date
 * if already present) and clears it to null for any other status.
 */
export function dateCompletedForStatus(
  newStatus,
  existingDateCompleted = null,
  now = new Date().toISOString()
) {
  if (newStatus === 'completed') {
    return existingDateCompleted || now;
  }
  return null;
}
